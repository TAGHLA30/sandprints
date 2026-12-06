import { memo } from 'react';
import type { GameResponse } from '../shared/api';
import { GRID, colOf, neighbours, rowOf, stepCost } from '../shared/puzzle';
import type { Terrain } from '../shared/puzzle';
import {
  ArtDefs,
  BoneMark,
  CampArt,
  CamelTop,
  CrowdPrints,
  DuneArt,
  GuideTop,
  HoofMarks,
  NightFog,
  OasisArt,
  SandArt,
  WellArt,
  WellBeacon,
} from './art';

const S = 100; // tiles are always square
const SIZE = GRID * S;
const CARAVAN = 4; // guide + 3 camels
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
      {terrain === 'camp' && <CampArt />}
      {terrain === 'well' && <WellArt dry={dry} />}
      {bones > 0 && <BoneMark count={bones} />}
    </g>
  )
);
TileArt.displayName = 'TileArt';

type BoardProps = {
  game: GameResponse;
  onPick: (index: number) => void;
};

const at = (i: number) => `translate(${colOf(i) * S},${rowOf(i) * S})`;

export const Board = ({ game, onPick }: BoardProps) => {
  const { run, tiles, footprints, deaths, wells, community } = game;
  const walking = run.status === 'walking';
  const near = walking ? neighbours(run.pos) : [];
  const spots = caravanSpots(run.path);
  const visited = new Set(run.path);
  const oasis = tiles.findIndex((t) => t === 'oasis');
  const wellTiles = new Set(wells.map((w) => w.tile));

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="block h-full w-full overflow-visible"
      style={{ touchAction: 'none' }}
      role="img"
      aria-label="Desert map"
    >
      <ArtDefs />
      <NightFog width={SIZE} height={SIZE} />

      {/* what the fog still shows: wells from afar, crowd footprints, bones */}
      {tiles.map((terrain, i) => {
        if (terrain) return null;
        const crowd = crowdLevel(footprints[i] ?? 0, community.finished);
        const bones = deaths[i] ?? 0;
        return (
          <g key={`f${i}`} transform={at(i)} pointerEvents="none">
            {crowd > 0 && <CrowdPrints level={crowd} glow />}
            {bones > 0 && <BoneMark count={bones} />}
            {wellTiles.has(i) && <WellBeacon />}
          </g>
        );
      })}

      {tiles.map((terrain, i) =>
        terrain ? (
          <g key={i} transform={at(i)} onClick={() => onPick(i)}>
            <TileArt
              terrain={terrain}
              seed={i + 11}
              dry={run.dryWells.includes(i)}
              visited={visited.has(i)}
              crowd={crowdLevel(footprints[i] ?? 0, community.finished)}
              bones={deaths[i] ?? 0}
            />
          </g>
        ) : null
      )}

      {oasis >= 0 && (
        <g transform={at(oasis)} onClick={() => onPick(oasis)}>
          <g transform="translate(-15,-4) scale(1.3)">
            <OasisArt shine />
          </g>
        </g>
      )}

      {/* what earlier players found: how often each well was dry */}
      {wells.map((w) =>
        w.dryPct === null ? null : (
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
        width={SIZE - 3}
        height={SIZE - 3}
        rx="26"
        fill="none"
        stroke="#f2c36b"
        strokeOpacity="0.55"
        strokeWidth="3"
      />
    </svg>
  );
};
