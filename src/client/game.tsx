import './index.css';

import { StrictMode, useEffect, useRef } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { GameResponse } from '../shared/api';
import {
  GRID,
  TILE_COUNT,
  dirBetween,
  neighbours,
  stepCost,
} from '../shared/puzzle';
import type { Dir, Terrain } from '../shared/puzzle';
import { useGame } from './hooks/useGame';

const SWIPE_PX = 24;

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

const TERRAIN_STYLE: Record<Terrain, CSSProperties> = {
  sand: { background: '#e9c48a' },
  camp: { background: '#e9c48a' },
  oasis: { background: '#8fd0a0' },
  well: { background: '#e9c48a' },
  dune: {
    background:
      'repeating-linear-gradient(160deg, #d98b4a 0 6px, #cf7d3d 6px 9px)',
  },
};

const FOG_STYLE: CSSProperties = {
  background: 'linear-gradient(160deg, #16224a, #0f1a3a)',
};

type TileProps = {
  index: number;
  game: GameResponse;
  reachable: boolean;
  onPick: (index: number) => void;
};

const Tile = ({ index, game, reachable, onPick }: TileProps) => {
  const terrain = game.tiles[index] ?? null;
  const { run } = game;
  const isCamel = run.pos === index;
  const visited = run.path.includes(index);

  let icon = '';
  if (terrain === 'camp') icon = '⛺';
  if (terrain === 'oasis') icon = '🌴';
  if (terrain === 'well') icon = run.dryWells.includes(index) ? '🕳️' : '💧';
  if (isCamel) icon = '🐪';

  return (
    <button
      type="button"
      aria-label={terrain ?? 'unknown'}
      onClick={() => onPick(index)}
      className="relative flex items-center justify-center overflow-hidden rounded-[10%] leading-none"
      style={{
        ...(terrain ? TERRAIN_STYLE[terrain] : FOG_STYLE),
        fontSize: '6cqw',
        boxShadow: reachable
          ? 'inset 0 0 0 2px #e0662b, 0 0 8px #e0662b88'
          : 'inset 0 0 0 1px #0000001a',
        transition: 'box-shadow 150ms',
      }}
    >
      {visited && !isCamel && (
        <span className="absolute inset-0 bg-[#5a2d12]/15" />
      )}
      <span
        className="relative"
        style={isCamel ? { filter: 'drop-shadow(0 2px 2px #0006)' } : undefined}
      >
        {icon}
      </span>
      {reachable && terrain && (
        <span
          className="absolute bottom-[4%] right-[8%] font-bold text-[#5a2d12]"
          style={{ fontSize: '2.6cqw' }}
        >
          −{stepCost(terrain)}
        </span>
      )}
    </button>
  );
};

const TopBar = ({ game }: { game: GameResponse }) => {
  const { run } = game;
  const pct = Math.max(0, Math.min(100, (run.water / 16) * 100));
  return (
    <header className="flex items-center gap-3 px-3 pb-2 pt-3">
      <span className="text-sm font-bold tracking-wide text-[#e9c48a]">
        Day #{game.day}
      </span>
      <div className="flex flex-1 items-center gap-2">
        <span className="text-lg leading-none">💧</span>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#ffffff1a]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: run.water <= 3 ? '#e0662b' : '#5bc0eb',
            }}
          />
        </div>
        <span className="w-6 text-right text-base font-bold text-white">
          {run.water}
        </span>
      </div>
      <span className="text-sm text-[#e9c48a]">👣 {run.steps}</span>
    </header>
  );
};

const Footer = ({
  game,
  note,
  busy,
  onReset,
}: {
  game: GameResponse;
  note: string | null;
  busy: boolean;
  onReset: () => void;
}) => {
  const { run } = game;
  const over = run.status !== 'walking';
  return (
    <footer className="flex min-h-[72px] flex-col items-center justify-center gap-2 px-3 pb-3 pt-2 text-center">
      {over ? (
        <p className="text-lg font-bold text-[#e9c48a]">
          {game.result?.line ??
            (run.status === 'won' ? '🐪 You made it!' : '☠️')}
        </p>
      ) : (
        <p className="min-h-[1.5rem] text-base text-white">
          {note ?? (run.steps === 0 ? 'Tap next to 🐪' : '')}
        </p>
      )}
      {game.isMod && (
        <button
          type="button"
          disabled={busy}
          onClick={onReset}
          className="cursor-pointer rounded-full border border-[#e0662b] px-3 py-1 text-xs text-[#e0662b] disabled:opacity-50"
        >
          Reset my day (mod)
        </button>
      )}
    </footer>
  );
};

export const App = () => {
  const { game, error, busy, note, move, reset } = useGame();
  const swiped = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);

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
      <div className="flex min-h-screen items-center justify-center bg-[#0f1a3a] p-6 text-center text-[#e9c48a]">
        {error}
      </div>
    );
  }
  if (!game) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1a3a] text-4xl">
        🐪
      </div>
    );
  }

  const walking = game.run.status === 'walking';
  const near = new Set(walking ? neighbours(game.run.pos) : []);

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
      className="flex h-dvh select-none flex-col"
      style={{
        background:
          'linear-gradient(180deg, #0f1a3a 0%, #1d2a5c 60%, #3a2a4a 100%)',
        touchAction: 'none',
      }}
    >
      <TopBar game={game} />
      <main
        className="flex min-h-0 flex-1 items-center justify-center px-2"
        style={{ containerType: 'size' }}
      >
        <div
          className="grid gap-[3px] rounded-xl bg-[#0b1230] p-[3px] shadow-[0_8px_30px_#0008]"
          style={{
            width: 'min(100cqw, 100cqh)',
            aspectRatio: '1',
            gridTemplateColumns: `repeat(${GRID}, 1fr)`,
            gridTemplateRows: `repeat(${GRID}, 1fr)`,
            containerType: 'inline-size',
            opacity: busy ? 0.92 : 1,
          }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
        >
          {Array.from({ length: TILE_COUNT }, (_, i) => (
            <Tile
              key={i}
              index={i}
              game={game}
              reachable={near.has(i)}
              onPick={pick}
            />
          ))}
        </div>
      </main>
      <Footer
        game={game}
        note={note?.text ?? null}
        busy={busy}
        onReset={() => void reset()}
      />
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
