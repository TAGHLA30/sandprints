import { context, reddit, redis } from '@devvit/web/server';
import { getDayNumber } from '../../shared/api';
import type {
  Community,
  EncounterView,
  GameResponse,
  SignView,
  ResultView,
  RunView,
  WellStat,
} from '../../shared/api';
import {
  TILE_COUNT,
  finishOps,
  SIGN_KINDS,
  SIGN_SIGHT,
  bearingDegrees,
  chebyshev,
  closeCallSteps,
  choiceOps,
  compass8,
  generateMap,
  parseSignField,
  signChoices,
  signField,
  signTile,
  hintFor,
  maxWater,
  pathKinds,
  resultLine,
  routeSignature,
  shareText,
  visibleTiles,
} from '../../shared/puzzle';
import type {
  ChoiceRecord,
  EncounterStats,
  Compass8,
  DayMap,
  Pending,
  Run,
  RunStatus,
  Sign,
  SignKind,
} from '../../shared/puzzle';

const KEEP_SECONDS = 30 * 24 * 60 * 60;

/** Bump the prefix when the rules change so old data cannot mix with new runs. */
const V = 's7';

const key = {
  run: (day: number, userId: string) => `${V}:d:${day}:run:${userId}`,
  steps: (day: number) => `${V}:d:${day}:steps`,
  deaths: (day: number) => `${V}:d:${day}:deaths`,
  wells: (day: number) => `${V}:d:${day}:wells`,
  routes: (day: number) => `${V}:d:${day}:routes`,
  stats: (day: number) => `${V}:d:${day}:stats`,
  done: (day: number) => `${V}:d:${day}:done`,
  commented: (day: number) => `${V}:d:${day}:commented`,
  enc: (day: number) => `${V}:d:${day}:enc`,
  signs: (day: number) => `${V}:d:${day}:signs`,
  signed: (day: number) => `${V}:d:${day}:signed`,
  postDay: (postId: string) => `${V}:post:${postId}:day`,
  posted: (day: number) => `${V}:d:${day}:posted`,
};

// ---------- which day does this post play? ----------

export const dayForPost = async (): Promise<number> => {
  const { postId } = context;
  if (postId) {
    const stored = await redis.get(key.postDay(postId));
    const day = stored ? Number.parseInt(stored, 10) : NaN;
    if (Number.isInteger(day) && day >= 1) return day;
  }
  return getDayNumber();
};

export const rememberPostDay = async (postId: string, day: number) => {
  await redis.set(key.postDay(postId), String(day));
};

/** True the first time it is called for a day (used to avoid duplicate daily posts). */
export const claimDailyPost = async (day: number): Promise<boolean> => {
  const claimed = await redis.hSetNX(key.posted(day), 'post', '1');
  await redis.expire(key.posted(day), KEEP_SECONDS);
  return claimed === 1;
};

// ---------- reading and writing a run ----------

const isNumberArray = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((n) => typeof n === 'number');

const isStatus = (v: unknown): v is RunStatus =>
  v === 'walking' || v === 'won' || v === 'dead';

const COMPASS: Compass8[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const isNomad = (v: unknown): v is Compass8 | null =>
  v === null || COMPASS.some((c) => c === v);

const isPending = (v: unknown): v is Pending | null => {
  if (v === null) return true;
  if (typeof v !== 'object') return false;
  const kind = Reflect.get(v, 'kind');
  return (
    typeof Reflect.get(v, 'tile') === 'number' &&
    (kind === 'thieves' || kind === 'tent')
  );
};

const isChoiceRecord = (v: unknown): v is ChoiceRecord => {
  if (typeof v !== 'object' || v === null) return false;
  const kind = Reflect.get(v, 'kind');
  const choice = Reflect.get(v, 'choice');
  return (
    (kind === 'thieves' || kind === 'tent') &&
    (choice === 'pay' ||
      choice === 'run' ||
      choice === 'tea' ||
      choice === 'skip') &&
    typeof Reflect.get(v, 'escaped') === 'boolean'
  );
};

const isChoiceList = (v: unknown): v is ChoiceRecord[] =>
  Array.isArray(v) && v.every(isChoiceRecord);

const isSign = (v: unknown): v is Sign | null => {
  if (v === null) return true;
  if (typeof v !== 'object') return false;
  const kind = Reflect.get(v, 'kind');
  return (
    typeof Reflect.get(v, 'tile') === 'number' &&
    SIGN_KINDS.some((k) => k === kind)
  );
};

/** Parses a stored run. Returns null if the data is missing or malformed. */
const parseRun = (raw: string | undefined): Run | null => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return null;
    const {
      day,
      pos,
      water,
      steps,
      camels,
      path,
      wellsVisited,
      dryWells,
      pending,
      done,
      erased,
      nomad,
      manuscript,
      choices,
      sign,
      status,
    } = {
      day: Reflect.get(v, 'day'),
      pos: Reflect.get(v, 'pos'),
      water: Reflect.get(v, 'water'),
      steps: Reflect.get(v, 'steps'),
      camels: Reflect.get(v, 'camels'),
      path: Reflect.get(v, 'path'),
      wellsVisited: Reflect.get(v, 'wellsVisited'),
      dryWells: Reflect.get(v, 'dryWells'),
      pending: Reflect.get(v, 'pending'),
      done: Reflect.get(v, 'done'),
      erased: Reflect.get(v, 'erased'),
      nomad: Reflect.get(v, 'nomad'),
      manuscript: Reflect.get(v, 'manuscript'),
      choices: Reflect.get(v, 'choices'),
      sign: Reflect.get(v, 'sign'),
      status: Reflect.get(v, 'status'),
    };
    if (
      typeof day === 'number' &&
      typeof pos === 'number' &&
      typeof water === 'number' &&
      typeof steps === 'number' &&
      typeof camels === 'number' &&
      isNumberArray(path) &&
      isNumberArray(wellsVisited) &&
      isNumberArray(dryWells) &&
      isNumberArray(done) &&
      isNumberArray(erased) &&
      isPending(pending) &&
      isNomad(nomad) &&
      typeof manuscript === 'number' &&
      isChoiceList(choices) &&
      isSign(sign) &&
      isStatus(status)
    ) {
      return {
        day,
        pos,
        water,
        steps,
        camels,
        path,
        wellsVisited,
        dryWells,
        pending,
        done,
        erased,
        nomad,
        manuscript,
        choices,
        sign,
        status,
      };
    }
  } catch {
    // fall through
  }
  return null;
};

export const loadRun = async (day: number, userId: string) =>
  parseRun(await redis.get(key.run(day, userId)));

export const saveRun = async (userId: string, run: Run) => {
  const k = key.run(run.day, userId);
  await redis.set(k, JSON.stringify(run));
  await redis.expire(k, KEEP_SECONDS);
};

// ---------- community aggregates ----------

/**
 * Add (+1) or remove (-1) a finished run from the community numbers.
 * Used when a run ends and when a moderator resets their day.
 */
const applyAggregates = async (map: DayMap, run: Run, sign: 1 | -1) => {
  const day = run.day;
  await Promise.all(
    finishOps(map, run).map((op) =>
      redis.hIncrBy(key[op.hash](day), op.field, sign)
    )
  );
  await Promise.all(
    [key.steps, key.wells, key.routes, key.stats, key.deaths].map((k) =>
      redis.expire(k(day), KEEP_SECONDS)
    )
  );
};

/** Count a finished run once. Safe if two requests finish the same run together. */
export const recordFinish = async (map: DayMap, userId: string, run: Run) => {
  const first = await redis.hSetNX(key.done(run.day), userId, '1');
  if (first !== 1) return;
  await applyAggregates(map, run, 1);
  await redis.expire(key.done(run.day), KEEP_SECONDS);
};

/** Moderator reset: forget my run and take it out of the community numbers. */
export const resetRun = async (map: DayMap, userId: string) => {
  const day = map.day;
  const run = await loadRun(day, userId);
  const wasCounted = await redis.hDel(key.done(day), [userId]);
  if (run && wasCounted > 0) await applyAggregates(map, run, -1);
  await redis.hDel(key.commented(day), [userId]);
  if (run) {
    // Take back this player's encounter choices and sign too.
    await Promise.all(
      run.choices.flatMap((rec) =>
        choiceOps(rec).map((op) =>
          redis.hIncrBy(key[op.hash](day), op.field, -1)
        )
      )
    );
    if (run.sign) {
      await redis.hIncrBy(key.signs(day), signField(run.sign), -1);
    }
  }
  await redis.hDel(key.signed(day), [userId]);
  await redis.del(key.run(day, userId));
};

/** Count one encounter choice for the community. */
export const recordChoice = async (day: number, rec: ChoiceRecord) => {
  await Promise.all(
    choiceOps(rec).map((op) => redis.hIncrBy(key[op.hash](day), op.field, 1))
  );
  await redis.expire(key.enc(day), KEEP_SECONDS);
};

export const getEncounterStats = async (
  day: number
): Promise<EncounterStats> => {
  const h = await redis.hGetAll(key.enc(day));
  return {
    thieves: {
      pay: num(h['thieves:pay']),
      run: num(h['thieves:run']),
      escaped: num(h['thieves:escaped']),
    },
    tent: { tea: num(h['tent:tea']), skip: num(h['tent:skip']) },
  };
};

export type SignResult =
  { ok: true; run: Run } | { ok: false; reason: string; status: 400 | 409 };

/** Leave this player's one sign, from the preset messages only. */
export const leaveSign = async (
  map: DayMap,
  userId: string,
  run: Run,
  kind: SignKind
): Promise<SignResult> => {
  if (run.status === 'walking') {
    return { ok: false, reason: 'Finish your journey first', status: 400 };
  }
  const tile = signTile(map, run, kind);
  if (tile === null) {
    return {
      ok: false,
      reason: 'You have no reason for this sign',
      status: 400,
    };
  }
  const first = await redis.hSetNX(key.signed(map.day), userId, kind);
  if (first !== 1) {
    return { ok: false, reason: 'You already left a sign', status: 409 };
  }
  const sign: Sign = { tile, kind };
  await redis.hIncrBy(key.signs(map.day), signField(sign), 1);
  await redis.expire(key.signs(map.day), KEEP_SECONDS);
  await redis.expire(key.signed(map.day), KEEP_SECONDS);
  const withSign: Run = { ...run, sign };
  await saveRun(userId, withSign);
  return { ok: true, run: withSign };
};

export const markCommented = async (day: number, userId: string) => {
  const first = await redis.hSetNX(key.commented(day), userId, '1');
  await redis.expire(key.commented(day), KEEP_SECONDS);
  return first === 1;
};

export const unmarkCommented = async (day: number, userId: string) => {
  await redis.hDel(key.commented(day), [userId]);
};

// ---------- building the answer for the client ----------

const toCounts = (hash: Record<string, string>): number[] => {
  const out = new Array<number>(TILE_COUNT).fill(0);
  for (const [k, v] of Object.entries(hash)) {
    const i = Number.parseInt(k, 10);
    const n = Number.parseInt(v, 10);
    if (Number.isInteger(i) && i >= 0 && i < TILE_COUNT && n > 0) out[i] = n;
  }
  return out;
};

const num = (v: string | undefined): number => {
  const n = v ? Number.parseInt(v, 10) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export const getCommunity = async (day: number): Promise<Community> => {
  const stats = await redis.hGetAll(key.stats(day));
  return {
    finished: num(stats.finished),
    crossed: num(stats.crossed),
    died: num(stats.died),
  };
};

/**
 * Is the current user a moderator of this subreddit? The answer is cached for a few
 * minutes so we do not call Reddit on every move. Pass `fresh` for security checks.
 */
export const isModerator = async (fresh = false): Promise<boolean> => {
  const { subredditName, userId } = context;
  if (!subredditName || !userId) return false;
  const cacheKey = `mod:${subredditName}:${userId}`;
  if (!fresh) {
    const cached = await redis.get(cacheKey);
    if (cached === '1') return true;
    if (cached === '0') return false;
  }
  const user = await reddit.getCurrentUser();
  if (!user) return false;
  const perms = await user.getModPermissionsForSubreddit(subredditName);
  const mod = perms.length > 0;
  await redis.set(cacheKey, mod ? '1' : '0');
  await redis.expire(cacheKey, 300);
  return mod;
};

export const buildResult = async (
  map: DayMap,
  run: Run,
  community: Community
): Promise<ResultView | null> => {
  if (run.status === 'walking') return null;
  const route = routeSignature(map, run);
  const routes = await redis.hGetAll(key.routes(run.day));
  const same = Math.max(1, num(routes[route]));
  const total = Math.max(same, community.finished);
  const routePct = Math.round((same / total) * 100);
  return {
    line: resultLine(run),
    route,
    routePct,
    steps: pathKinds(map, run),
    share: shareText(map, run, routePct),
    closeCall: closeCallSteps(map, run),
  };
};

export const buildGame = async (
  day: number,
  userId: string,
  username: string,
  run: Run
): Promise<GameResponse> => {
  const map = generateMap(day);
  const visible = new Set(visibleTiles(map, run));
  const [
    steps,
    deaths,
    wellHash,
    community,
    mod,
    commented,
    encStats,
    signHash,
  ] = await Promise.all([
    redis.hGetAll(key.steps(day)),
    redis.hGetAll(key.deaths(day)),
    redis.hGetAll(key.wells(day)),
    getCommunity(day),
    isModerator(),
    redis.hGet(key.commented(day), userId),
    getEncounterStats(day),
    redis.hGetAll(key.signs(day)),
  ]);

  // Signs you can spot: on tiles you have seen, or within a few tiles of the caravan.
  const signs: SignView[] = [];
  for (const [field, value] of Object.entries(signHash)) {
    const sign = parseSignField(field);
    const count = num(value);
    if (!sign || count <= 0) continue;
    if (!visible.has(sign.tile) && chebyshev(sign.tile, run.pos) > SIGN_SIGHT) {
      continue;
    }
    signs.push({
      tile: sign.tile,
      kind: sign.kind,
      count,
      dir: sign.kind === 'oasis' ? compass8(sign.tile, map.oasis) : null,
    });
  }

  const wells: WellStat[] = map.wells.map((tile) => {
    const visits = num(wellHash[`${tile}:visits`]);
    const dry = num(wellHash[`${tile}:dry`]);
    return {
      tile,
      visits,
      dryPct:
        visits > 0 ? Math.round((Math.min(dry, visits) / visits) * 100) : null,
    };
  });

  // Thieves, storms and scorpions stay hidden until met. Tents and ruins show when seen,
  // mirages glow from afar.
  const encounters: EncounterView[] = map.encounters
    .filter(
      (e) =>
        e.kind === 'mirage' ||
        run.done.includes(e.tile) ||
        ((e.kind === 'tent' || e.kind === 'ruins') && visible.has(e.tile))
    )
    .map((e) => ({
      tile: e.tile,
      kind: e.kind,
      done: run.done.includes(e.tile),
    }));

  const runView: RunView = {
    pos: run.pos,
    water: run.water,
    maxWater: maxWater(run.camels),
    camels: run.camels,
    steps: run.steps,
    status: run.status,
    path: run.path,
    dryWells: run.dryWells,
    pending: run.pending,
    erased: run.erased,
    nomad: run.nomad,
  };

  const finished = run.status !== 'walking';

  return {
    type: 'game',
    day,
    username,
    isMod: mod,
    tiles: map.tiles.map((t, i) => (visible.has(i) ? t : null)),
    run: runView,
    hint: hintFor(map, run.pos),
    footprints: toCounts(steps),
    deaths: toCounts(deaths),
    encounters,
    manuscript:
      run.manuscript > 0
        ? {
            bearing: bearingDegrees(run.pos, map.oasis),
            stepsLeft: run.manuscript,
          }
        : null,
    encounterStats: encStats,
    signs,
    signChoices: finished && !run.sign ? signChoices(map, run) : [],
    mySign: run.sign?.kind ?? null,
    wells,
    subreddit: context.subredditName ?? '',
    community,
    result: await buildResult(map, run, community),
    commented: commented === '1',
  };
};
