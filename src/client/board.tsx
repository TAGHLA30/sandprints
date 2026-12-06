import { memo } from 'react';
import type { GameResponse } from '../shared/api';
import { GRID, colOf, neighbours, rowOf, stepCost } from '../shared/puzzle';
import type { Terrain } from '../shared/puzzle';
import {
  ArtDefs,
  CampArt,
  CamelTop,
  DuneArt,
  GuideTop,
  HoofMarks,
  NightFog,
  OasisArt,
  SandArt,
  WellArt,
} from './art';

const S = 100; // tile width
const SH = 148; // tile height (tall cells fill a phone screen)
const W = GRID * S;
const H = GRID * SH;
const LIFT = (SH - 100) / 2; // centres 100×100 icons in a tall cell
const CARAVAN = 4; // guide + 3 camels

const centre = (i: number) => ({
  x: (colOf(i) + 0.5) * S,
  y: (rowOf(i) + 0.5) * SH,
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
const caravanSpots = (path: number[]): Spot[] => {
  const angles = headings(path);
  const camp = path[0] ?? 0;
  const side = colOf(camp) <= 4 ? 1 : -1;
  return Array.from({ length: CARAVAN }, (_, k) => {
    const j = path.length - 1 - k;
    if (j >= 0) {
      const tile = path[j] ?? camp;
      return { ...centre(tile), angle: angles[j] ?? 0 };
    }
    // Not walked yet: wait in a line beside the camp, facing it.
    const base = centre(camp);
    return {
      x: base.x + side * -j * S * 0.9,
      y: base.y,
      angle: side > 0 ? -90 : 90,
    };
  });
};

type TileArtProps = {
  terrain: Terrain;
  seed: number;
  dry: boolean;
  visited: boolean;
};

const TileArt = memo(({ terrain, seed, dry, visited }: TileArtProps) => (
  <g>
    <g transform={`scale(1,${SH / 100})`}>
      {terrain === 'dune' ? <DuneArt seed={seed} /> : <SandArt seed={seed} />}
      {visited &&
        terrain !== 'dune' &&
        terrain !== 'camp' &&
        terrain !== 'oasis' && <HoofMarks seed={seed} />}
    </g>
    <g transform={`translate(0,${LIFT})`}>
      {terrain === 'camp' && <CampArt />}
      {terrain === 'well' && <WellArt dry={dry} />}
    </g>
  </g>
));
TileArt.displayName = 'TileArt';

type BoardProps = {
  game: GameResponse;
  onPick: (index: number) => void;
};

export const Board = ({ game, onPick }: BoardProps) => {
  const { run, tiles } = game;
  const walking = run.status === 'walking';
  const near = walking ? neighbours(run.pos) : [];
  const spots = caravanSpots(run.path);
  const visited = new Set(run.path);
  const oasis = tiles.findIndex((t) => t === 'oasis');

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block h-full w-full"
      style={{ touchAction: 'none' }}
      role="img"
      aria-label="Desert map"
    >
      <ArtDefs />
      <NightFog width={W} height={H} />

      {tiles.map((terrain, i) =>
        terrain ? (
          <g
            key={i}
            transform={`translate(${colOf(i) * S},${rowOf(i) * SH})`}
            onClick={() => onPick(i)}
          >
            <TileArt
              terrain={terrain}
              seed={i + 11}
              dry={run.dryWells.includes(i)}
              visited={visited.has(i)}
            />
          </g>
        ) : null
      )}

      {oasis >= 0 && (
        <g
          transform={`translate(${colOf(oasis) * S},${rowOf(oasis) * SH})`}
          onClick={() => onPick(oasis)}
        >
          <g transform={`translate(-15,${LIFT - 14}) scale(1.3)`}>
            <OasisArt shine />
          </g>
        </g>
      )}

      {near.map((i) => {
        const terrain = tiles[i];
        if (!terrain) return null;
        return (
          <g
            key={`r${i}`}
            transform={`translate(${colOf(i) * S},${rowOf(i) * SH})`}
            style={{ cursor: 'pointer' }}
            onClick={() => onPick(i)}
          >
            <rect
              className="reach-ring"
              x="7"
              y="7"
              width="86"
              height={SH - 14}
              rx="18"
              fill="#ff9a1f"
              fillOpacity="0.3"
              stroke="#ff8a00"
              strokeWidth="6"
            />
            <rect
              x="28"
              y={SH - 38}
              width="44"
              height="24"
              rx="12"
              fill="#0f1a3a"
              fillOpacity="0.82"
            />
            <text
              x="50"
              y={SH - 23.5}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="19"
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
          return (
            <g
              key={k}
              className="sprite"
              style={{
                transform: `translate(${spot.x}px, ${spot.y}px) rotate(${spot.angle}deg) scale(${k === 0 ? 1.3 : 1.0})`,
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
        width={W - 3}
        height={H - 3}
        rx="26"
        fill="none"
        stroke="#f2c36b"
        strokeOpacity="0.55"
        strokeWidth="3"
      />
    </svg>
  );
};
