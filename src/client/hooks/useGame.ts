import { useCallback, useEffect, useRef, useState } from 'react';
import { showToast } from '@devvit/web/client';
import type {
  ChooseResponse,
  CommentResponse,
  ErrorResponse,
  GameResponse,
  MoveResponse,
  ResetResponse,
  SignResponse,
} from '../../shared/api';
import {
  CAMEL_WATER,
  COMPASS_TEXT,
  MANUSCRIPT_STEPS,
  THIEVES_PAY,
  THIEVES_STEAL,
  TEA_GAIN,
  STORM_PUSH,
} from '../../shared/puzzle';
import type {
  Choice,
  ChoiceEvent,
  Dir,
  MoveEvent,
  SignKind,
} from '../../shared/puzzle';

/** A short message over the board. `icon` picks the little picture next to the text. */
export type NoteIcon =
  'water' | 'thieves' | 'storm' | 'mirage' | 'tea' | 'scorpion' | 'ruins';
export type Note = { text: string; id: number; icon: NoteIcon };

type Say = { text: string; icon: NoteIcon } | null;

const MOVE_NOTES: Record<MoveEvent, Say> = {
  step: null,
  'well-water': { text: '+4 water!', icon: 'water' },
  'well-dry': { text: 'Dry well...', icon: 'water' },
  'well-empty': { text: 'You drank here before', icon: 'water' },
  encounter: null,
  storm: {
    text: `Sandstorm! Blown ${STORM_PUSH} tiles. Your footprints are gone`,
    icon: 'storm',
  },
  mirage: { text: 'A mirage! It was not the oasis', icon: 'mirage' },
  scorpion: {
    text: `A scorpion! A camel is lost. Max water −${CAMEL_WATER}`,
    icon: 'scorpion',
  },
  ruins: {
    text: `Ancient ruins! The manuscript shows the way for ${MANUSCRIPT_STEPS} steps`,
    icon: 'ruins',
  },
  won: null,
  died: null,
};

const choiceNote = (event: ChoiceEvent, game: GameResponse): Say => {
  switch (event) {
    case 'paid':
      return { text: `Paid ${THIEVES_PAY} water`, icon: 'thieves' };
    case 'escaped':
      return { text: 'You escaped!', icon: 'thieves' };
    case 'robbed':
      return { text: `They took ${THIEVES_STEAL} water!`, icon: 'thieves' };
    case 'tea': {
      const dir = game.run.nomad;
      return {
        text: dir
          ? `+${TEA_GAIN} water. The oasis lies ${COMPASS_TEXT[dir]}`
          : `+${TEA_GAIN} water`,
        icon: 'tea',
      };
    }
    default:
      return null;
  }
};

const errorText = async (res: Response): Promise<string> => {
  try {
    const body: ErrorResponse = await res.json();
    return body.message;
  } catch {
    return `Error ${res.status}`;
  }
};

export const useGame = () => {
  const [game, setGame] = useState<GameResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const busyRef = useRef(false);
  const noteId = useRef(0);
  const manuscriptLeft = useRef(0);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/game');
        if (!res.ok) throw new Error(await errorText(res));
        const data: GameResponse = await res.json();
        setGame(data);
      } catch (err) {
        console.error('Failed to load game', err);
        setError(
          err instanceof Error ? err.message : 'Could not load the game'
        );
      }
    };
    void load();
  }, []);

  // Fade the note after a moment.
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2600);
    return () => clearTimeout(t);
  }, [note]);

  const move = useCallback(async (dir: Dir) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch('/api/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dir }),
      });
      if (!res.ok) throw new Error(await errorText(res));
      const data: MoveResponse = await res.json();
      setGame(data.game);
      const say = MOVE_NOTES[data.event];
      const left = data.game.manuscript?.stepsLeft ?? 0;
      const faded = manuscriptLeft.current > 0 && left === 0;
      manuscriptLeft.current = left;
      if (say) setNote({ ...say, id: ++noteId.current });
      else if (faded) {
        setNote({
          text: 'The manuscript has faded...',
          icon: 'ruins',
          id: ++noteId.current,
        });
      }
    } catch (err) {
      console.error('Move failed', err);
      setNote({
        text: err instanceof Error ? err.message : 'Move failed',
        id: ++noteId.current,
        icon: 'water',
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  /** Settle the encounter we stand on: pay or run, drink tea or keep walking. */
  const choose = useCallback(async (choice: Choice) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch('/api/choose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice }),
      });
      if (!res.ok) throw new Error(await errorText(res));
      const data: ChooseResponse = await res.json();
      setGame(data.game);
      const say = choiceNote(data.event, data.game);
      if (say) setNote({ ...say, id: ++noteId.current });
    } catch (err) {
      console.error('Choice failed', err);
      setNote({
        text: err instanceof Error ? err.message : 'Choice failed',
        id: ++noteId.current,
        icon: 'water',
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const reset = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (!res.ok) throw new Error(await errorText(res));
      const data: ResetResponse = await res.json();
      setGame(data.game);
    } catch (err) {
      console.error('Reset failed', err);
      setNote({
        text: err instanceof Error ? err.message : 'Reset failed',
        id: ++noteId.current,
        icon: 'water',
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  /** Post my result as a comment (the server builds the spoilered text). */
  const post = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch('/api/comment', { method: 'POST' });
      if (!res.ok) throw new Error(await errorText(res));
      const data: CommentResponse = await res.json();
      if (data.commented) {
        setGame((prev) => (prev ? { ...prev, commented: true } : prev));
      }
      showToast('Journey posted!');
    } catch (err) {
      console.error('Post failed', err);
      showToast(err instanceof Error ? err.message : 'Could not post');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  /** Leave my one sign for other travelers (preset messages only). */
  const leaveSign = useCallback(async (sign: SignKind) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch('/api/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sign }),
      });
      if (!res.ok) throw new Error(await errorText(res));
      const data: SignResponse = await res.json();
      setGame(data.game);
      showToast('Sign left for other travelers!');
    } catch (err) {
      console.error('Sign failed', err);
      showToast(
        err instanceof Error ? err.message : 'Could not leave the sign'
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  /** One tap to join the subreddit. Returns true when it worked. */
  const join = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/join', { method: 'POST' });
      if (!res.ok) throw new Error(await errorText(res));
      showToast('Welcome to the community!');
      return true;
    } catch (err) {
      console.error('Join failed', err);
      showToast(err instanceof Error ? err.message : 'Could not join');
      return false;
    }
  }, []);

  return {
    game,
    error,
    busy,
    note,
    move,
    choose,
    reset,
    post,
    leaveSign,
    join,
  } as const;
};
