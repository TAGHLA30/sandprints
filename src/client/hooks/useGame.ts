import { useCallback, useEffect, useRef, useState } from 'react';
import { showToast } from '@devvit/web/client';
import type {
  CommentResponse,
  ErrorResponse,
  GameResponse,
  MoveResponse,
  ResetResponse,
} from '../../shared/api';
import type { Dir } from '../../shared/puzzle';

type Note = { text: string; id: number };

const NOTES: Record<MoveResponse['event'], string | null> = {
  step: null,
  'well-water': '+4 water!',
  'well-dry': 'Dry well...',
  'well-empty': 'You drank here before',
  won: null,
  died: null,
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
    const t = setTimeout(() => setNote(null), 1800);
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
      const text = NOTES[data.event];
      if (text) setNote({ text, id: ++noteId.current });
    } catch (err) {
      console.error('Move failed', err);
      setNote({
        text: err instanceof Error ? err.message : 'Move failed',
        id: ++noteId.current,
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

  return { game, error, busy, note, move, reset, post, join } as const;
};
