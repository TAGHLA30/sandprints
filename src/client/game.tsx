import './index.css';

import { StrictMode, useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { GameResponse } from '../shared/api';
import {
  colOf,
  dirBetween,
  neighbours,
  rowOf,
  stepCost,
} from '../shared/puzzle';
import type { Dir } from '../shared/puzzle';
import {
  DropIcon,
  DuneArt,
  HandIcon,
  HoofprintsIcon,
  OasisIcon,
  SandArt,
  SkullIcon,
  WaterSkinIcon,
  WellArt,
} from './art';
import { Backdrop } from './backdrop';
import { Board } from './board';
import { useGame } from './hooks/useGame';

const SWIPE_PX = 24;
const INTRO_KEY = 'sandprints:intro-seen';

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
};

const readSeen = (): boolean => {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
};

const writeSeen = () => {
  try {
    localStorage.setItem(INTRO_KEY, '1');
  } catch {
    // Storage can be blocked inside the Reddit frame. Not important.
  }
};

const TopBar = ({ game }: { game: GameResponse }) => {
  const { run } = game;
  const pct = Math.max(
    4,
    Math.min(100, (run.water / Math.max(12, run.water)) * 100)
  );
  const low = run.water <= 3;
  return (
    <header className="relative z-10 flex items-center gap-2 px-3 pb-2 pt-3">
      <div className="flex flex-col leading-none">
        <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#f2c36b]/80">
          Sandprints
        </span>
        <span className="mt-1 text-xl font-extrabold text-[#fff1cf]">
          Day #{game.day}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 pl-1">
        <WaterSkinIcon
          size={44}
          className={`shrink-0 drop-shadow-md ${low ? 'skin-low' : ''}`}
        />
        <div className="relative h-7 min-w-0 flex-1 overflow-hidden rounded-full border-2 border-[#f2c36b]/70 bg-[#0b1230]/80 shadow-inner">
          <div
            className={`water-fill h-full rounded-full transition-all duration-500 ${low ? 'water-low' : ''}`}
            style={{ width: `${pct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-white drop-shadow">
            {run.water}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1 text-[#f2c36b]">
        <HoofprintsIcon size={26} />
        <span className="w-6 text-lg font-extrabold text-[#fff1cf]">
          {run.steps}
        </span>
      </div>
    </header>
  );
};

const LegendChip = ({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) => (
  <div className="flex items-center gap-1.5 rounded-full bg-[#0b1230]/75 py-1 pl-1 pr-3 text-sm font-bold text-[#fff1cf] shadow">
    <svg viewBox="0 0 100 100" width="26" height="26" aria-hidden="true">
      {children}
    </svg>
    {label}
  </div>
);

const Footer = ({
  game,
  busy,
  onReset,
}: {
  game: GameResponse;
  busy: boolean;
  onReset: () => void;
}) => {
  const { run } = game;
  const over = run.status !== 'walking';
  return (
    <footer className="relative z-10 flex min-h-[64px] flex-col items-center justify-center gap-2 px-3 pb-3 pt-2">
      {over ? (
        <div className="flex items-center gap-3 rounded-2xl bg-[#0b1230]/80 px-4 py-2 text-[#fff1cf] shadow-lg">
          {run.status === 'won' ? (
            <OasisIcon size={44} />
          ) : (
            <SkullIcon size={44} />
          )}
          <div className="leading-tight">
            <p className="text-lg font-extrabold">
              {run.status === 'won'
                ? 'You reached the oasis!'
                : 'Lost in the sand'}
            </p>
            <p className="flex items-center gap-2 text-sm font-semibold text-[#f2c36b]">
              <DropIcon size={16} /> {run.water} left
              <HoofprintsIcon size={18} /> {run.steps} steps
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <LegendChip label="−1">
            <SandArt seed={3} />
          </LegendChip>
          <LegendChip label="−2">
            <DuneArt seed={5} />
          </LegendChip>
          <LegendChip label="+4?">
            <SandArt seed={7} />
            <WellArt dry={false} />
          </LegendChip>
        </div>
      )}
      {game.isMod && (
        <button
          type="button"
          disabled={busy}
          onClick={onReset}
          className="cursor-pointer rounded-full border border-[#ffb02e] bg-[#0b1230]/70 px-3 py-1 text-xs font-semibold text-[#ffb02e] disabled:opacity-50"
        >
          Reset my day (mod)
        </button>
      )}
    </footer>
  );
};

/** The tile we point at: the open neighbour that is closest to the oasis. */
const hintTile = (game: GameResponse): number | null => {
  const oasis = game.tiles.findIndex((t) => t === 'oasis');
  if (oasis < 0) return null;
  let best: number | null = null;
  let bestScore = Infinity;
  for (const i of neighbours(game.run.pos)) {
    const terrain = game.tiles[i];
    if (!terrain) continue;
    const dist =
      Math.abs(rowOf(i) - rowOf(oasis)) + Math.abs(colOf(i) - colOf(oasis));
    const score = dist * 10 + stepCost(terrain);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
};

const Hint = ({ tile }: { tile: number }) => {
  const x = ((colOf(tile) + 0.5) / 9) * 100;
  const y = ((rowOf(tile) + 0.5) / 9) * 100;
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div
        className="tap-ripple absolute rounded-full border-4 border-white/90"
        style={{ left: `${x}%`, top: `${y}%`, width: '9%', aspectRatio: '1' }}
      />
      <div
        className="hand-tap absolute"
        style={{
          left: `${x}%`,
          top: `${y}%`,
          width: '14%',
          transform: 'translate(-43%, -6%)',
        }}
      >
        <HandIcon className="h-auto w-full drop-shadow-lg" />
      </div>
      <div
        className="absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-[#fff1cf] px-3 py-1 text-sm font-extrabold text-[#5a2d12] shadow-lg"
        style={{
          left: `${Math.min(76, Math.max(24, x - 8))}%`,
          top: `${y - 15}%`,
        }}
      >
        Tap to walk
      </div>
    </div>
  );
};

const IntroCard = () => (
  <div className="pointer-events-none absolute inset-x-[6%] top-[34%] z-20 flex items-center gap-3 rounded-2xl border-2 border-[#f2c36b]/70 bg-[#0b1230]/90 px-3 py-3 text-[#fff1cf] shadow-2xl">
    <OasisIcon size={46} className="shrink-0" />
    <p className="text-[15px] font-extrabold leading-snug">
      Reach the oasis before your water runs out
    </p>
    <WaterSkinIcon size={40} className="shrink-0" />
  </div>
);

export const App = () => {
  const { game, error, busy, note, move, reset } = useGame();
  const swiped = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [introSeen] = useState(readSeen);
  const steps = game?.run.steps ?? 0;

  useEffect(() => {
    if (steps > 0) writeSeen();
  }, [steps]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_DIRS[e.key];
      if (dir) {
        e.preventDefault();
        void move(dir);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1a3a] p-6 text-center font-bold text-[#f2c36b]">
        {error}
      </div>
    );
  }
  if (!game) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1a3a]">
        <div className="loading-camel text-[#f2c36b]">
          <HoofprintsIcon size={56} />
        </div>
      </div>
    );
  }

  const walking = game.run.status === 'walking';
  const atStart = walking && game.run.steps === 0;
  const hint = atStart ? hintTile(game) : null;

  const pick = (index: number) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (!walking) return;
    const dir = dirBetween(game.run.pos, index);
    if (dir) void move(dir);
  };

  const onPointerDown = (e: PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
    swiped.current = false;
  };
  const onPointerUp = (e: PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    swiped.current = true;
    const dir: Dir =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 'right'
          : 'left'
        : dy > 0
          ? 'down'
          : 'up';
    void move(dir);
  };

  return (
    <div
      className="relative flex h-dvh select-none flex-col overflow-hidden"
      style={{ touchAction: 'none' }}
    >
      <Backdrop />
      <TopBar game={game} />
      <main
        className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2"
        style={{ containerType: 'size' }}
      >
        <div
          className="relative"
          style={{
            width: 'min(100cqw, calc(100cqh * 0.6757))',
            aspectRatio: '900 / 1332',
            filter: 'drop-shadow(0 10px 22px rgba(0,0,0,0.55))',
          }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        >
          <Board game={game} onPick={pick} />
          {hint !== null && <Hint tile={hint} />}
          {atStart && !introSeen && <IntroCard />}
          {note && (
            <div
              key={note.id}
              className="note-pop pointer-events-none absolute left-1/2 top-[40%] z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#fff1cf] px-4 py-2 text-base font-extrabold text-[#5a2d12] shadow-xl"
            >
              <DropIcon size={22} />
              {note.text}
            </div>
          )}
        </div>
      </main>
      <Footer game={game} busy={busy} onReset={() => void reset()} />
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
