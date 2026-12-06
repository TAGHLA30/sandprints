import './index.css';

import { navigateTo, showToast } from '@devvit/web/client';
import { StrictMode, useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { GameResponse } from '../shared/api';
import {
  CAMEL_COUNT,
  GRID,
  SIGN_TEXT,
  HINT_TEXT,
  START_WATER,
  TEA_GAIN,
  THIEVES_PAY,
  THIEVES_STEAL,
  colOf,
  dirBetween,
  formatDay,
  neighbours,
  rowOf,
  stepCost,
} from '../shared/puzzle';
import type {
  Choice,
  Dir,
  EncounterStats,
  Pending,
  SignKind,
  StepKind,
} from '../shared/puzzle';
import type { Note } from './hooks/useGame';
import {
  BoneIcon,
  CheckIcon,
  ChevronIcon,
  CamelPip,
  CompassIcon,
  DropIcon,
  EncounterIcon,
  DuneArt,
  HandIcon,
  HoofprintsIcon,
  ManuscriptIcon,
  OasisIcon,
  SignIcon,
  SandArt,
  SkullIcon,
  TeaIcon,
  WaterSkinIcon,
  WellArt,
} from './art';
import { Backdrop } from './backdrop';
import { Board } from './board';
import { cameraFor, screenPercent } from './camera';
import type { BoardView, Camera } from './camera';
import { useBoardView } from './hooks/useBoardView';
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

// ---------- chunky buttons ----------

type Tone = 'green' | 'blue' | 'orange' | 'red';

const TONES: Record<Tone, string> = {
  green: 'bg-[#3fc15f] border-[#23893c]',
  blue: 'bg-[#3e92e6] border-[#2563ab]',
  orange: 'bg-[#f39a2e] border-[#b8610f]',
  red: 'bg-[#e0503a] border-[#a02a1a]',
};

type ChunkyProps = {
  tone: Tone;
  big?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
};

const Chunky = ({ tone, big, disabled, onClick, children }: ChunkyProps) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-b-[6px] px-4 font-extrabold text-white shadow-lg transition active:translate-y-[3px] active:border-b-[3px] disabled:cursor-default disabled:opacity-70 ${TONES[tone]} ${big ? 'min-h-[68px] text-2xl' : 'min-h-[54px] text-lg'}`}
    style={{ textShadow: '0 2px 0 rgba(0,0,0,0.25)' }}
  >
    {children}
  </button>
);

// ---------- top bar and footer ----------

const TopBar = ({ game }: { game: GameResponse }) => {
  const { run } = game;
  // The bar is scaled to the full caravan, so a lost camel shows as lost capacity.
  const pct = Math.max(3, Math.min(100, (run.water / START_WATER) * 100));
  const lostPct = Math.max(0, (1 - run.maxWater / START_WATER) * 100);
  const low = run.water <= 5;
  return (
    <header
      className="relative z-10 mx-auto w-full max-w-[640px] px-3 pb-2 pt-3"
      style={{ gridArea: 'h' }}
    >
      <div className="flex items-end justify-between">
        <div className="leading-none">
          <span className="block text-[10px] font-bold uppercase tracking-[0.3em] text-[#f2c36b]/80">
            Sandprints
          </span>
          <span className="mt-1 block text-2xl font-extrabold text-[#fff1cf]">
            Day #{game.day}{' '}
            <span className="text-base font-bold text-[#f2c36b]">
              ({formatDay(game.day)})
            </span>
          </span>
        </div>
        <div className="flex items-center gap-3 text-[#f2c36b]">
          {game.manuscript ? (
            <span
              className="flex items-center gap-1 rounded-full bg-[#0b1230]/80 py-0.5 pl-1.5 pr-1.5 transition-opacity duration-500"
              style={{
                // The manuscript fades in its last steps.
                opacity: Math.min(1, 0.25 + game.manuscript.stepsLeft / 4),
              }}
              title="The Chinguetti manuscript points to the oasis for a few more steps"
            >
              <ManuscriptIcon size={24} />
              <CompassIcon degrees={game.manuscript.bearing} size={34} />
              <span className="text-sm font-extrabold text-[#fff1cf]">
                {game.manuscript.stepsLeft}
              </span>
            </span>
          ) : (
            run.nomad && (
              <span
                className="flex items-center gap-1 rounded-full bg-[#0b1230]/80 py-0.5 pl-0.5 pr-2 text-sm font-extrabold text-[#fff1cf]"
                title="The nomad's hint"
              >
                <CompassIcon dir={run.nomad} size={30} />
                {run.nomad}
              </span>
            )
          )}
          <HoofprintsIcon size={28} />
          <span className="min-w-7 text-2xl font-extrabold text-[#fff1cf]">
            {run.steps}
          </span>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <WaterSkinIcon
          size={52}
          className={`shrink-0 drop-shadow-md ${low ? 'skin-low' : ''}`}
        />
        <div className="relative h-9 min-w-0 flex-1 overflow-hidden rounded-full border-[3px] border-[#f2c36b]/80 bg-[#0b1230]/85 shadow-inner">
          <div
            className={`water-fill h-full rounded-full transition-all duration-500 ${low ? 'water-low' : ''}`}
            style={{ width: `${pct}%` }}
          />
          {lostPct > 0 && (
            <div
              className="absolute inset-y-0 right-0 border-l-2 border-[#f2c36b]/70"
              style={{
                width: `${lostPct}%`,
                background:
                  'repeating-linear-gradient(45deg, #1a1030 0 6px, #34285e 6px 12px)',
              }}
            />
          )}
          <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold text-white drop-shadow">
            {run.water}
          </span>
        </div>
        <div
          className="flex shrink-0 items-center"
          role="img"
          aria-label={`${run.camels} camels left`}
        >
          {Array.from({ length: CAMEL_COUNT }, (_, i) => (
            <CamelPip key={i} alive={i < run.camels} size={30} />
          ))}
        </div>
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
  <div className="flex items-center gap-1.5 rounded-full bg-[#0b1230]/80 py-1 pl-1 pr-3 text-base font-extrabold text-[#fff1cf] shadow">
    <svg viewBox="0 0 100 100" width="30" height="30" aria-hidden="true">
      {children}
    </svg>
    {label}
  </div>
);

const Footer = ({
  game,
  busy,
  sheetOpen,
  onReset,
  onOpenSheet,
}: {
  game: GameResponse;
  busy: boolean;
  sheetOpen: boolean;
  onReset: () => void;
  onOpenSheet: () => void;
}) => {
  const over = game.run.status !== 'walking';
  const { community } = game;
  return (
    <footer
      className="relative z-10 flex min-h-[72px] flex-col items-center justify-center gap-2 px-3 pb-3 pt-2"
      style={{ gridArea: 'f' }}
    >
      {over ? (
        !sheetOpen && (
          <div className="w-full max-w-sm">
            <Chunky tone="blue" onClick={onOpenSheet}>
              Your journey
              <ChevronIcon size={26} up />
            </Chunky>
          </div>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2">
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
          {community.finished > 0 && (
            <p className="flex items-center gap-3 text-sm font-bold text-[#fff1cf]">
              <span className="flex items-center gap-1">
                <OasisIcon size={22} /> {community.crossed} crossed
              </span>
              <span className="flex items-center gap-1">
                <BoneIcon size={22} /> {community.died} lost
              </span>
            </p>
          )}
        </>
      )}
      {game.isMod && !over && (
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

// ---------- end of journey ----------

const SQUARE_COLOR: Record<StepKind, string> = {
  sand: '#f0cf93',
  dune: '#e07b2f',
  well: '#3b9fd6',
  dry: '#8a5a3a',
  oasis: '#3fbf5a',
};

const PathSquares = ({ steps }: { steps: StepKind[] }) => (
  <div className="flex flex-wrap justify-center gap-1" aria-label="Your path">
    {steps.map((kind, i) => (
      <span
        key={i}
        className="h-[22px] w-[22px] rounded-md border border-black/25 shadow-sm"
        style={{ background: SQUARE_COLOR[kind] }}
      />
    ))}
  </div>
);

type EndSheetProps = {
  game: GameResponse;
  busy: boolean;
  onPost: () => void;
  onCopy: () => void;
  onSign: (kind: SignKind) => void;
  onOpenCommunity: () => void;
  onReset: () => void;
  onClose: () => void;
};

const EndSheet = ({
  game,
  busy,
  onPost,
  onCopy,
  onSign,
  onOpenCommunity,
  onReset,
  onClose,
}: EndSheetProps) => {
  const { run, result, community } = game;
  const won = run.status === 'won';
  const pct = result?.routePct ?? 0;
  const alone = community.finished <= 1;
  return (
    <section
      className="absolute bottom-0 left-1/2 z-40 flex max-h-[84%] w-full max-w-md -translate-x-1/2 flex-col gap-3 overflow-y-auto rounded-t-[28px] border-t-4 border-[#f2c36b] px-4 pb-4 pt-3 shadow-[0_-14px_40px_rgba(0,0,0,0.65)]"
      style={{
        background: 'linear-gradient(180deg, #1d2455 0%, #0b1230 100%)',
      }}
    >
      <div className="flex items-center gap-3">
        {won ? <OasisIcon size={56} /> : <SkullIcon size={56} />}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-2xl font-extrabold text-[#fff1cf]">
            {won ? 'You made it!' : 'Lost in the sand'}
          </p>
          <p className="flex items-center gap-3 text-base font-bold text-[#f2c36b]">
            {won && (
              <span className="flex items-center gap-1">
                <DropIcon size={20} /> {run.water} left
              </span>
            )}
            <span className="flex items-center gap-1">
              <HoofprintsIcon size={22} /> {run.steps} steps
            </span>
            {run.camels < CAMEL_COUNT && (
              <span className="flex items-center gap-1">
                <CamelPip alive size={26} /> {run.camels}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          aria-label="Show the map"
          onClick={onClose}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-[#fff1cf]"
        >
          <ChevronIcon size={26} />
        </button>
      </div>

      {result?.closeCall != null && (
        <p className="rounded-xl bg-[#e0662b]/25 px-3 py-2 text-center text-base font-extrabold text-[#ffd9a0]">
          So close! The oasis was only {result.closeCall}{' '}
          {result.closeCall === 1 ? 'step' : 'steps'} away
        </p>
      )}

      {result && <PathSquares steps={result.steps} />}

      <p className="text-center text-base font-bold text-[#fff1cf]">
        {alone
          ? 'You are the first to try today!'
          : pct < 50
            ? `Only ${pct}% of players took your path`
            : `${pct}% of players took your path`}
      </p>

      <Chunky
        tone="green"
        big
        disabled={busy || game.commented}
        onClick={onPost}
      >
        {game.commented ? (
          <>
            <CheckIcon size={30} /> Journey posted
          </>
        ) : (
          'Post my journey'
        )}
      </Chunky>

      {(game.signChoices.length > 0 || game.mySign) && (
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-[#f2c36b]/60 bg-[#3a2a1a]/70 p-3">
          <p className="text-lg font-extrabold leading-tight text-[#fff1cf]">
            Leave a sign for other travelers
          </p>
          {game.mySign ? (
            <p className="flex items-center gap-2 text-base font-extrabold text-[#9be37a]">
              <CheckIcon size={24} /> Your sign: {SIGN_TEXT[game.mySign]}
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold text-[#f2c36b]">
                One sign. Later players will see it on the map.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {game.signChoices.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={busy}
                    onClick={() => onSign(kind)}
                    className="flex min-h-[56px] cursor-pointer items-center gap-2 rounded-xl border-b-4 border-[#5a3a1a] bg-[#b57a3e] px-2 py-1 text-left text-sm font-extrabold leading-tight text-white shadow-md transition active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
                  >
                    <SignIcon kind={kind} size={38} className="shrink-0" />
                    {SIGN_TEXT[kind]}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <Chunky tone="blue" onClick={onCopy}>
        Copy my result
      </Chunky>

      {game.subreddit && (
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-[#f2c36b]/60 bg-[#2a1f4e] p-3">
          <p className="text-lg font-extrabold leading-tight text-[#fff1cf]">
            Join the community
          </p>
          <p className="text-sm font-semibold text-[#f2c36b]">
            r/{game.subreddit}: a new desert every day. Tap Join on the page.
          </p>
          <Chunky tone="orange" onClick={onOpenCommunity}>
            Open r/{game.subreddit}
          </Chunky>
        </div>
      )}

      <p className="flex items-center justify-center gap-4 text-sm font-bold text-[#fff1cf]/90">
        <span className="flex items-center gap-1">
          <OasisIcon size={22} /> {community.crossed} crossed
        </span>
        <span className="flex items-center gap-1">
          <BoneIcon size={22} /> {community.died} lost
        </span>
      </p>

      {game.isMod && (
        <button
          type="button"
          disabled={busy}
          onClick={onReset}
          className="cursor-pointer self-center rounded-full border border-[#ffb02e] px-4 py-1.5 text-xs font-semibold text-[#ffb02e] disabled:opacity-50"
        >
          Reset my day (mod)
        </button>
      )}
    </section>
  );
};

// ---------- onboarding ----------

/**
 * The tile we point at: a free neighbour above or below the caravan (the camels wait
 * on one side of the start), the one that leads towards the middle of the map.
 */
const hintTile = (game: GameResponse): number | null => {
  const mid = Math.floor(GRID / 2);
  const pos = game.run.pos;
  const candidates = neighbours(pos).filter(
    (i) => game.tiles[i] && colOf(i) === colOf(pos)
  );
  const pool = candidates.length > 0 ? candidates : neighbours(pos);
  let best: number | null = null;
  let bestScore = Infinity;
  for (const i of pool) {
    const terrain = game.tiles[i];
    if (!terrain) continue;
    const score = Math.abs(rowOf(i) - mid) * 10 + stepCost(terrain);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
};

const Hint = ({
  tile,
  cam,
  view,
}: {
  tile: number;
  cam: Camera;
  view: BoardView;
}) => {
  const { x, y } = screenPercent(tile, cam, view);
  const tileW = 100 / view.cols;
  const tileH = 100 / view.rows;
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div
        className="tap-ripple absolute rounded-full border-4 border-white/90"
        style={{
          left: `${x}%`,
          top: `${y}%`,
          width: `${tileW}%`,
          aspectRatio: '1',
        }}
      />
      <div
        className="hand-tap absolute"
        style={{
          left: `${x}%`,
          top: `${y}%`,
          width: `${tileW * 1.7}%`,
          transform: 'translate(-43%, -6%)',
        }}
      >
        <HandIcon className="h-auto w-full drop-shadow-lg" />
      </div>
      <div
        className="absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-[#fff1cf] px-4 py-1.5 text-base font-extrabold text-[#5a2d12] shadow-lg"
        style={{
          left: `${Math.min(76, Math.max(24, x - 6))}%`,
          top: `${y - tileH * 2.6}%`,
        }}
      >
        Tap to walk
      </div>
    </div>
  );
};

/** What the guide senses, as a small speech bubble above the guide after each step. */
const GuideBubble = ({
  game,
  cam,
  view,
}: {
  game: GameResponse;
  cam: Camera;
  view: BoardView;
}) => {
  const { x, y } = screenPercent(game.run.pos, cam, view);
  return (
    <div
      key={game.run.steps}
      className="guide-bubble pointer-events-none absolute z-30 w-max max-w-[80%] rounded-2xl bg-[#fff1cf] px-3 py-1.5 text-center text-[15px] font-extrabold leading-tight text-[#5a2d12] shadow-xl"
      style={{
        left: `${Math.min(78, Math.max(22, x))}%`,
        top: `${y - (100 / view.rows) * 1.55}%`,
      }}
    >
      {HINT_TEXT[game.hint]}
      <span className="absolute left-1/2 top-full -mt-1.5 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#fff1cf]" />
    </div>
  );
};

const IntroCard = () => (
  <div className="pointer-events-none absolute inset-x-[6%] top-[14%] z-20 flex items-center gap-3 rounded-2xl border-2 border-[#f2c36b]/70 bg-[#0b1230]/90 px-3 py-3 text-[#fff1cf] shadow-2xl">
    <OasisIcon size={50} className="shrink-0" />
    <p className="text-base font-extrabold leading-snug">
      Find the oasis before your water runs out
    </p>
    <WaterSkinIcon size={44} className="shrink-0" />
  </div>
);

// ---------- encounters ----------

/** The small picture next to a message over the board. */
const NoteGlyph = ({ icon }: { icon: Note['icon'] }) => {
  if (icon === 'water') return <DropIcon size={24} />;
  if (icon === 'tea') return <TeaIcon size={28} />;
  return <EncounterIcon kind={icon} size={30} />;
};

const percent = (part: number, whole: number): number =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

/** What earlier travelers did here today, as short lines under the buttons. */
const CrowdLines = ({
  pending,
  stats,
}: {
  pending: Pending;
  stats: EncounterStats;
}) => {
  const lines: { pct: number; text: string }[] = [];
  let travelers: number;
  if (pending.kind === 'thieves') {
    const { pay, run, escaped } = stats.thieves;
    travelers = pay + run;
    if (travelers > 0) {
      lines.push({ pct: percent(pay, travelers), text: 'paid the thieves' });
    }
    if (run > 0) {
      lines.push({ pct: percent(escaped, run), text: 'of runners escaped' });
    }
  } else {
    const { tea, skip } = stats.tent;
    travelers = tea + skip;
    if (travelers > 0) {
      lines.push({ pct: percent(tea, travelers), text: 'drank the tea' });
    }
  }
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-white/10 px-3 py-2 text-left">
      {lines.length === 0 ? (
        <p className="text-center text-sm font-bold text-[#fff1cf]">
          You are the first to meet them today
        </p>
      ) : (
        <>
          {lines.map((l) => (
            <p key={l.text} className="text-sm font-bold text-[#fff1cf]">
              <span className="text-lg font-extrabold text-[#f2c36b]">
                {l.pct}%
              </span>{' '}
              {l.text}
            </p>
          ))}
          <p className="text-xs font-semibold text-[#fff1cf]/70">
            {travelers} {travelers === 1 ? 'traveler' : 'travelers'} today
          </p>
        </>
      )}
    </div>
  );
};

type EncounterCardProps = {
  pending: Pending;
  stats: EncounterStats;
  water: number;
  busy: boolean;
  onChoose: (choice: Choice) => void;
};

/** The choice card: the caravan stands still until the player decides. */
const EncounterCard = ({
  pending,
  stats,
  water,
  busy,
  onChoose,
}: EncounterCardProps) => {
  const thieves = pending.kind === 'thieves';
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center rounded-[22px] bg-[#0b1230]/60 p-3">
      <div
        className="flex w-full max-w-sm flex-col gap-3 rounded-3xl border-4 border-[#f2c36b] p-4 text-center shadow-2xl"
        style={{
          background: 'linear-gradient(180deg, #2a2260 0%, #0b1230 100%)',
        }}
      >
        <EncounterIcon kind={pending.kind} size={84} className="mx-auto" />
        <p className="text-2xl font-extrabold leading-tight text-[#fff1cf]">
          {thieves ? 'Desert thieves!' : 'Nomad tent'}
        </p>
        <p className="text-base font-semibold text-[#f2c36b]">
          {thieves
            ? 'They block your way.'
            : 'A nomad invites you to share atay (tea).'}
        </p>
        <CrowdLines pending={pending} stats={stats} />
        {thieves ? (
          <>
            <Chunky
              tone="orange"
              disabled={busy || water <= THIEVES_PAY}
              onClick={() => onChoose('pay')}
            >
              Pay {THIEVES_PAY} water
            </Chunky>
            <Chunky tone="red" disabled={busy} onClick={() => onChoose('run')}>
              Run!
            </Chunky>
            <p className="text-sm font-bold text-[#fff1cf]/80">
              Run: 50% you escape, 50% they take {THIEVES_STEAL} water
            </p>
          </>
        ) : (
          <>
            <Chunky
              tone="green"
              disabled={busy}
              onClick={() => onChoose('tea')}
            >
              <TeaIcon size={30} /> Drink atay (tea)
            </Chunky>
            <p className="text-sm font-bold text-[#fff1cf]/80">
              +{TEA_GAIN} water and a hint where the oasis lies
            </p>
            <Chunky
              tone="blue"
              disabled={busy}
              onClick={() => onChoose('skip')}
            >
              Keep walking
            </Chunky>
          </>
        )}
      </div>
    </div>
  );
};

// ---------- app ----------

export const App = () => {
  const { game, error, busy, note, move, choose, reset, post, leaveSign } =
    useGame();
  const { ref: mainRef, view } = useBoardView();
  const swiped = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [introSeen] = useState(readSeen);
  const [sheetOpen, setSheetOpen] = useState(true);
  const steps = game?.run.steps ?? 0;
  const blocked = Boolean(game?.run.pending);

  useEffect(() => {
    if (steps > 0) writeSeen();
  }, [steps]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_DIRS[e.key];
      if (dir) {
        e.preventDefault();
        if (!blocked) void move(dir);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, blocked]);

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
  const showIntro = atStart && !introSeen;
  const cam = view ? cameraFor(game.run.pos, view) : null;
  const showSheet = !walking && sheetOpen;

  const pick = (index: number) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (!walking || game.run.pending) return;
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
    if (game.run.pending) return;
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

  const copy = async () => {
    if (!game.result) return;
    try {
      await navigator.clipboard.writeText(game.result.share);
      showToast('Result copied');
    } catch {
      showToast('Could not copy');
    }
  };

  // Reddit's own Join button is on the subreddit page, so we just open it.
  const openCommunity = () => {
    if (game.subreddit) {
      navigateTo(`https://www.reddit.com/r/${game.subreddit}`);
    }
  };

  return (
    <div
      className="game-root relative h-dvh select-none overflow-hidden"
      style={{ touchAction: 'none' }}
    >
      <Backdrop />
      <TopBar game={game} />
      <main
        ref={mainRef}
        className="relative z-10 flex min-h-0 items-center justify-center px-1.5"
        style={{ gridArea: 'm' }}
      >
        {view && cam && (
          <div
            className="relative"
            style={{
              width: view.cols * view.px,
              height: view.rows * view.px,
              filter: 'drop-shadow(0 10px 22px rgba(0,0,0,0.55))',
            }}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
          >
            <div className="absolute inset-0 overflow-hidden rounded-[22px]">
              <Board game={game} view={view} onPick={pick} />
            </div>
            {hint !== null && <Hint tile={hint} cam={cam} view={view} />}
            {showIntro && <IntroCard />}
            {walking && !atStart && !game.run.pending && (
              <GuideBubble game={game} cam={cam} view={view} />
            )}
            {note?.icon === 'storm' && (
              <div
                key={`storm${note.id}`}
                className="storm-flash pointer-events-none absolute inset-0 z-30 rounded-[22px]"
              />
            )}
            {game.run.pending && (
              <EncounterCard
                pending={game.run.pending}
                stats={game.encounterStats}
                water={game.run.water}
                busy={busy}
                onChoose={(c) => void choose(c)}
              />
            )}
            {note && (
              <div
                key={note.id}
                className="note-pop pointer-events-none absolute left-1/2 top-[22%] z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#fff1cf] px-4 py-2 text-lg font-extrabold text-[#5a2d12] shadow-xl"
              >
                <NoteGlyph icon={note.icon} />
                {note.text}
              </div>
            )}
          </div>
        )}
      </main>
      <Footer
        game={game}
        busy={busy}
        sheetOpen={sheetOpen}
        onReset={() => void reset()}
        onOpenSheet={() => setSheetOpen(true)}
      />
      {showSheet && (
        <EndSheet
          game={game}
          busy={busy}
          onPost={() => void post()}
          onCopy={() => void copy()}
          onSign={(kind) => void leaveSign(kind)}
          onOpenCommunity={openCommunity}
          onReset={() => {
            setSheetOpen(true);
            void reset();
          }}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
