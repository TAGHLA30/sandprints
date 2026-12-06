import { memo } from 'react';
import type { GameResponse } from '../shared/api';
import {
  GRID,
  SIGN_TEXT,
  chebyshev,
  colOf,
  neighbours,
  rowOf,
  stepCost,
  toIndex,
} from '../shared/puzzle';
import type { Terrain } from '../shared/puzzle';
import {
  ArtDefs,
  BoneMark,
  CamelTop,
  CrowdPrints,
  DuneArt,
  GuideTop,
  HoofMarks,
  MirageBeacon,
  MirageDoneArt,
  NightFog,
  OasisArt,
  RuinsArt,
  SandArt,
  ScorpionMark,
  SignPost,
  StormMark,
  TentArt,
  ThiefMark,
  WellArt,
  WellBeacon,
} from './art';
import { cameraFor } from './camera';
import type { BoardView } from './camera';

const S = 100; // tiles are always square
const WORLD = GRID * S;
const CAMEL_SCALE = 1.25;
const GUIDE_SCALE = 1.6;

const centre = (i: number) => ({
  x: (colOf(i) + 0.5) * S,
  y: (rowOf(i) + 0.5) * S,
});

/** Heading in degrees for a step from one tile to the next. Up = 0, right = 90. */
const headingOf = (from: number, to: number): number =>
  (Math.atan2(colOf(to) - colOf(from), rowOf(from) - rowOf(to)) * 180) /
  Math.PI;

/** Heading of each path entry, unwrapped so rotations always take the short way. */
const headings = (path: number[]): number[] => {
  const out: number[] = [0];
  for (let j = 1; j < path.length; j++) {
    const prev = out[j - 1] ?? 0;
    const from = path[j - 1] ?? 0;
    const to = path[j] ?? 0;
    const delta = ((headingOf(from, to) - prev + 540) % 360) - 180;
    out.push(prev + delta);
  }
  return out;
};

type Spot = { x: number; y: number; angle: number };

/** Where the guide (0) and each camel (1..3) stand: the leader, then the tiles behind it. */
const caravanSpots = (path: number[], size: number): Spot[] => {
  const angles = headings(path);
  const start = path[0] ?? 0;
  const side = colOf(start) <= Math.floor(GRID / 2) ? 1 : -1;
  return Array.from({ length: size }, (_, k) => {
    const j = path.length - 1 - k;
    if (j >= 0) {
      const tile = path[j] ?? start;
      return { ...centre(tile), angle: angles[j] ?? 0 };
    }
    // Not walked yet: wait in a line beside the start, facing it.
    const base = centre(start);
    return {
      x: base.x + side * -j * S * 0.95,
      y: base.y,
      angle: side > 0 ? -90 : 90,
    };
  });
};

/** 0 = nobody, 1..4 = how much of today's crowd walked here. */
const crowdLevel = (count: number, finished: number): number => {
  if (count <= 0) return 0;
  const share = count / Math.max(1, finished);
  return Math.min(4, Math.max(1, Math.ceil(share * 4)));
};

type TileArtProps = {
  terrain: Terrain;
  seed: number;
  dry: boolean;
  visited: boolean;
  crowd: number;
  bones: number;
};

const TileArt = memo(
  ({ terrain, seed, dry, visited, crowd, bones }: TileArtProps) => (
    <g>
      {terrain === 'dune' ? <DuneArt seed={seed} /> : <SandArt seed={seed} />}
      {crowd > 0 && (
        <g>
          <rect
            x="3"
            y="3"
            width="94"
            height="94"
            rx="14"
            fill="#6a2f12"
            opacity={0.06 + crowd * 0.09}
          />
          <CrowdPrints level={crowd} glow={false} />
        </g>
      )}
      {visited && terrain === 'sand' && <HoofMarks seed={seed} />}
      {terrain === 'well' && <WellArt dry={dry} />}
      {bones > 0 && <BoneMark count={bones} />}
    </g>
  )
);
TileArt.displayName = 'TileArt';

type BoardProps = {
  game: GameResponse;
  view: BoardView;
  onPick: (index: number) => void;
};

const at = (i: number) => `translate(${colOf(i) * S},${rowOf(i) * S})`;

export const Board = ({ game, view, onPick }: BoardProps) => {
  const { run, tiles, footprints, deaths, wells, community } = game;
  const walking = run.status === 'walking';
  const near = walking ? neighbours(run.pos) : [];
  const spots = caravanSpots(run.path, 1 + run.camels); // the guide and each living camel
  const visited = new Set(run.path);
  const erased = new Set(run.erased);
  const wellTiles = new Set(wells.map((w) => w.tile));
  const cam = cameraFor(run.pos, view);

  // Only draw tiles in (or just outside) the window.
  const r0 = Math.max(0, cam.y - 1);
  const r1 = Math.min(GRID - 1, cam.y + view.rows);
  const c0 = Math.max(0, cam.x - 1);
  const c1 = Math.min(GRID - 1, cam.x + view.cols);
  const inView: number[] = [];
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) inView.push(toIndex(r, c));
  }

  return (
    <svg
      viewBox={`0 0 ${view.cols * S} ${view.rows * S}`}
      className="block h-full w-full"
      style={{ touchAction: 'none' }}
      role="img"
      aria-label="Desert map"
    >
      <ArtDefs />
      <g
        className="world"
        style={{ transform: `translate(${-cam.x * S}px, ${-cam.y * S}px)` }}
      >
        <NightFog width={WORLD} height={WORLD} />

        {/* what the fog still shows: wells from afar, crowd footprints, bones */}
        {inView.map((i) => {
          if (tiles[i]) return null;
          const crowd = crowdLevel(footprints[i] ?? 0, community.finished);
          const bones = deaths[i] ?? 0;
          if (!crowd && !bones && !wellTiles.has(i)) return null;
          return (
            <g key={`f${i}`} transform={at(i)} pointerEvents="none">
              {crowd > 0 && <CrowdPrints level={crowd} glow />}
              {bones > 0 && <BoneMark count={bones} />}
              {wellTiles.has(i) && <WellBeacon />}
            </g>
          );
        })}

        {inView.map((i) => {
          const terrain = tiles[i];
          if (!terrain) return null;
          return (
            <g key={i} transform={at(i)} onClick={() => onPick(i)}>
              <TileArt
                terrain={terrain}
                seed={i + 11}
                dry={run.dryWells.includes(i)}
                visited={visited.has(i) && !erased.has(i)}
                crowd={crowdLevel(footprints[i] ?? 0, community.finished)}
                bones={deaths[i] ?? 0}
              />
              {terrain === 'oasis' && (
                <g transform="translate(-15,-15) scale(1.3)">
                  <OasisArt shine />
                </g>
              )}
            </g>
          );
        })}

        {/* tents, mirages (they glow from afar) and encounters already met */}
        {game.encounters.map((e) => {
          if (!inView.includes(e.tile)) return null;
          const seen = Boolean(tiles[e.tile]);
          return (
            <g
              key={`e${e.tile}`}
              transform={at(e.tile)}
              pointerEvents="none"
              opacity={e.done && e.kind !== 'mirage' ? 0.65 : 1}
            >
              {e.kind === 'mirage' &&
                !e.done &&
                (seen ? (
                  <g transform="translate(-15,-15) scale(1.3)">
                    <OasisArt shine />
                  </g>
                ) : (
                  <MirageBeacon />
                ))}
              {e.kind === 'mirage' && e.done && <MirageDoneArt />}
              {e.kind === 'tent' && <TentArt />}
              {e.kind === 'ruins' && <RuinsArt />}
              {e.kind === 'scorpion' && <ScorpionMark />}
              {e.kind === 'thieves' && <ThiefMark />}
              {e.kind === 'storm' && <StormMark />}
            </g>
          );
        })}

        {/* signs other travelers left. The words show when you are next to one. */}
        {game.signs.map((sign) => {
          if (!inView.includes(sign.tile)) return null;
          const close = chebyshev(sign.tile, run.pos) <= 1;
          return (
            <g
              key={`s${sign.tile}${sign.kind}`}
              transform={at(sign.tile)}
              pointerEvents="none"
            >
              <g transform="translate(20,8) scale(0.78)">
                <SignPost kind={sign.kind} dir={sign.dir} count={sign.count} />
              </g>
              {close && (
                <g>
                  <rect
                    x="-4"
                    y="-18"
                    width="108"
                    height="26"
                    rx="13"
                    fill="#0f1a3a"
                    fillOpacity="0.92"
                    stroke="#f2c36b"
                    strokeWidth="2.4"
                  />
                  <text
                    x="50"
                    y="-4.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="17"
                    fontWeight="800"
                    fill="#fff1cf"
                  >
                    {SIGN_TEXT[sign.kind]}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* what earlier players found: how often each well was dry */}
        {wells.map((w) =>
          w.dryPct === null || !inView.includes(w.tile) ? null : (
            <g key={`w${w.tile}`} transform={at(w.tile)} pointerEvents="none">
              <rect
                x="14"
                y="4"
                width="72"
                height="30"
                rx="15"
                fill="#0f1a3a"
                fillOpacity="0.9"
                stroke={w.dryPct >= 50 ? '#e0662b' : '#5fcf80'}
                strokeWidth="3"
              />
              <text
                x="50"
                y="19.5"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="22"
                fontWeight="800"
                fill="#fff1cf"
              >
                {w.dryPct}% dry
              </text>
            </g>
          )
        )}

        {near.map((i) => {
          const terrain = tiles[i];
          if (!terrain) return null;
          return (
            <g
              key={`r${i}`}
              transform={at(i)}
              style={{ cursor: 'pointer' }}
              onClick={() => onPick(i)}
            >
              <rect
                className="reach-ring"
                x="7"
                y="7"
                width="86"
                height="86"
                rx="16"
                fill="#ff9a1f"
                fillOpacity="0.3"
                stroke="#ff8a00"
                strokeWidth="6"
              />
              <rect
                x="26"
                y="62"
                width="48"
                height="28"
                rx="14"
                fill="#0f1a3a"
                fillOpacity="0.88"
              />
              <text
                x="50"
                y="76.5"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="24"
                fontWeight="800"
                fill="#ffe7b0"
              >
                −{stepCost(terrain)}
              </text>
            </g>
          );
        })}

        <g pointerEvents="none">
          {[...spots].reverse().map((spot, r) => {
            const k = spots.length - 1 - r;
            const scale = k === 0 ? GUIDE_SCALE : CAMEL_SCALE;
            return (
              <g
                key={k}
                className="sprite"
                style={{
                  transform: `translate(${spot.x}px, ${spot.y}px) rotate(${spot.angle}deg) scale(${scale})`,
                  transitionDelay: `${k * 70}ms`,
                }}
              >
                <g
                  key={run.steps}
                  className="walk"
                  style={{ animationDelay: `${k * 70}ms` }}
                >
                  {k === 0 ? <GuideTop /> : <CamelTop variant={k - 1} />}
                </g>
              </g>
            );
          })}
        </g>

        <rect
          x="1.5"
          y="1.5"
          width={WORLD - 3}
          height={WORLD - 3}
          rx="26"
          fill="none"
          stroke="#f2c36b"
          strokeOpacity="0.55"
          strokeWidth="3"
        />
      </g>
    </svg>
  );
};
