import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type {
  ChooseResponse,
  CommentResponse,
  SignResponse,
  JoinResponse,
  ErrorResponse,
  GameResponse,
  MoveResponse,
  ResetResponse,
  SplashResponse,
} from '../../shared/api';
import {
  DIRS,
  applyChoice,
  applyMove,
  escapesThieves,
  generateMap,
  isWellDryFor,
  newRun,
} from '../../shared/puzzle';
import { SIGN_KINDS } from '../../shared/puzzle';
import type { Choice } from '../../shared/puzzle';
import {
  buildGame,
  buildResult,
  dayForPost,
  getCommunity,
  isModerator,
  leaveSign,
  loadRun,
  markCommented,
  recordChoice,
  recordFinish,
  resetRun,
  saveRun,
  unmarkCommented,
} from '../core/game';

export const api = new Hono();

const CHOICES: Choice[] = ['pay', 'run', 'tea', 'skip'];

const fail = (message: string): ErrorResponse => ({ status: 'error', message });

/** The logged-in player, or null (logged-out viewers can only see the splash). */
const getPlayer = async () => {
  const { userId } = context;
  const username = await reddit.getCurrentUsername();
  if (!userId || !username) return null;
  return { userId, username };
};

api.get('/splash', async (c) => {
  const day = await dayForPost();
  try {
    const { crossed } = await getCommunity(day);
    return c.json<SplashResponse>({
      type: 'splash',
      day,
      crossedToday: crossed,
    });
  } catch (error) {
    console.error('API splash error:', error);
    // The splash is decorative: show zero instead of an error.
    return c.json<SplashResponse>({ type: 'splash', day, crossedToday: 0 });
  }
});

api.get('/game', async (c) => {
  try {
    const player = await getPlayer();
    if (!player) return c.json<ErrorResponse>(fail('Log in to play'), 401);
    const day = await dayForPost();
    const map = generateMap(day);
    const run = (await loadRun(day, player.userId)) ?? newRun(map);
    return c.json<GameResponse>(
      await buildGame(day, player.userId, player.username, run)
    );
  } catch (error) {
    console.error('API game error:', error);
    return c.json<ErrorResponse>(fail('Could not load the game'), 500);
  }
});

api.post('/move', async (c) => {
  try {
    const player = await getPlayer();
    if (!player) return c.json<ErrorResponse>(fail('Log in to play'), 401);

    const body: unknown = await c.req.json().catch(() => null);
    const wanted =
      typeof body === 'object' && body !== null
        ? Reflect.get(body, 'dir')
        : null;
    const dir = DIRS.find((d) => d === wanted);
    if (!dir) return c.json<ErrorResponse>(fail('Bad direction'), 400);

    const day = await dayForPost();
    const map = generateMap(day);
    const run = (await loadRun(day, player.userId)) ?? newRun(map);

    const result = applyMove(map, run, dir, (tile) =>
      isWellDryFor(map, player.userId, tile)
    );
    if (!result.ok) return c.json<ErrorResponse>(fail(result.reason), 400);

    await saveRun(player.userId, result.run);
    if (result.run.status !== 'walking') {
      await recordFinish(map, player.userId, result.run);
    }
    const game = await buildGame(
      day,
      player.userId,
      player.username,
      result.run
    );
    return c.json<MoveResponse>({ type: 'move', event: result.event, game });
  } catch (error) {
    console.error('API move error:', error);
    return c.json<ErrorResponse>(fail('Move failed'), 500);
  }
});

/** Settle the encounter the caravan stands on (pay or run, drink tea or keep walking). */
api.post('/choose', async (c) => {
  try {
    const player = await getPlayer();
    if (!player) return c.json<ErrorResponse>(fail('Log in to play'), 401);

    const body: unknown = await c.req.json().catch(() => null);
    const wanted =
      typeof body === 'object' && body !== null
        ? Reflect.get(body, 'choice')
        : null;
    const choice = CHOICES.find((x) => x === wanted);
    if (!choice) return c.json<ErrorResponse>(fail('Bad choice'), 400);

    const day = await dayForPost();
    const map = generateMap(day);
    const run = await loadRun(day, player.userId);
    if (!run) return c.json<ErrorResponse>(fail('Nothing to decide'), 400);

    const result = applyChoice(
      map,
      run,
      choice,
      escapesThieves(map, player.userId, run.pending?.tile ?? run.pos)
    );
    if (!result.ok) return c.json<ErrorResponse>(fail(result.reason), 400);

    await saveRun(player.userId, result.run);
    // Count what this player decided, for the stats on later choice cards.
    const made = result.run.choices[result.run.choices.length - 1];
    if (made) await recordChoice(day, made);
    if (result.run.status !== 'walking') {
      await recordFinish(map, player.userId, result.run);
    }
    const game = await buildGame(
      day,
      player.userId,
      player.username,
      result.run
    );
    return c.json<ChooseResponse>({
      type: 'choose',
      event: result.event,
      game,
    });
  } catch (error) {
    console.error('API choose error:', error);
    return c.json<ErrorResponse>(fail('Choice failed'), 500);
  }
});

/** Moderators only: forget my run today so I can test again. */
api.post('/reset', async (c) => {
  try {
    const player = await getPlayer();
    if (!player) return c.json<ErrorResponse>(fail('Log in to play'), 401);
    if (!(await isModerator(true))) {
      return c.json<ErrorResponse>(fail('Moderators only'), 403);
    }
    const day = await dayForPost();
    const map = generateMap(day);
    await resetRun(map, player.userId);
    const game = await buildGame(
      day,
      player.userId,
      player.username,
      newRun(map)
    );
    return c.json<ResetResponse>({ type: 'reset', game });
  } catch (error) {
    console.error('API reset error:', error);
    return c.json<ErrorResponse>(fail('Reset failed'), 500);
  }
});

/** Post my result as a comment. The text is built here, never taken from the client. */
api.post('/comment', async (c) => {
  const { postId } = context;
  let claimed: { day: number; userId: string } | null = null;
  try {
    const player = await getPlayer();
    if (!player) return c.json<ErrorResponse>(fail('Log in to play'), 401);
    if (!postId) return c.json<ErrorResponse>(fail('No post'), 400);

    const day = await dayForPost();
    const map = generateMap(day);
    const run = await loadRun(day, player.userId);
    if (!run || run.status === 'walking') {
      return c.json<ErrorResponse>(fail('Finish your journey first'), 400);
    }
    const result = await buildResult(map, run, await getCommunity(day));
    if (!result)
      return c.json<ErrorResponse>(fail('Finish your journey first'), 400);

    if (!(await markCommented(day, player.userId))) {
      return c.json<ErrorResponse>(fail('You already shared today'), 409);
    }
    claimed = { day, userId: player.userId };

    const text = result.share;
    await reddit.submitComment({ id: postId, text, runAs: 'USER' });
    return c.json<CommentResponse>({ type: 'comment', commented: true });
  } catch (error) {
    console.error('API comment error:', error);
    // Let the player try again if Reddit refused the comment.
    if (claimed) await unmarkCommented(claimed.day, claimed.userId);
    return c.json<ErrorResponse>(fail('Could not post the comment'), 500);
  }
});

/** One tap to join the subreddit (needs the SUBSCRIBE_TO_SUBREDDIT permission). */
api.post('/join', async (c) => {
  try {
    const player = await getPlayer();
    if (!player) return c.json<ErrorResponse>(fail('Log in to play'), 401);
    await reddit.subscribeToCurrentSubreddit();
    return c.json<JoinResponse>({ type: 'join', joined: true });
  } catch (error) {
    console.error('API join error:', error);
    return c.json<ErrorResponse>(fail('Could not join'), 500);
  }
});

/** After the journey: leave one sign for other travelers, from the preset messages. */
api.post('/sign', async (c) => {
  try {
    const player = await getPlayer();
    if (!player) return c.json<ErrorResponse>(fail('Log in to play'), 401);

    const body: unknown = await c.req.json().catch(() => null);
    const wanted =
      typeof body === 'object' && body !== null
        ? Reflect.get(body, 'sign')
        : null;
    const kind = SIGN_KINDS.find((k) => k === wanted);
    if (!kind) return c.json<ErrorResponse>(fail('Bad sign'), 400);

    const day = await dayForPost();
    const map = generateMap(day);
    const run = await loadRun(day, player.userId);
    if (!run)
      return c.json<ErrorResponse>(fail('Finish your journey first'), 400);

    const result = await leaveSign(map, player.userId, run, kind);
    if (!result.ok) {
      return c.json<ErrorResponse>(fail(result.reason), result.status);
    }
    const game = await buildGame(
      day,
      player.userId,
      player.username,
      result.run
    );
    return c.json<SignResponse>({ type: 'sign', game });
  } catch (error) {
    console.error('API sign error:', error);
    return c.json<ErrorResponse>(fail('Could not leave the sign'), 500);
  }
});
