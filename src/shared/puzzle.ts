/**
 * Sandprints game rules. Pure functions only: no I/O, no Date.now(), no Math.random().
 * The server is the source of truth and runs these; the client only renders results.
 * See CLAUDE.md for the design.
 */

export const GRID = 9;
export const TILE_COUNT = GRID * GRID;
export const START_WATER = 12;
export const WELL_GAIN = 4;
/** The cheapest well-free crossing must cost between these (inclusive). */
export const MIN_CROSSING_COST = 9;
export const MAX_CROSSING_COST = START_WATER;

export type Terrain = 'sand' | 'dune' | 'well' | 'camp' | 'oasis';
export type Dir = 'up' | 'down' | 'left' | 'right';
export type RunStatus = 'walking' | 'won' | 'dead';

export type DayMap = {
  day: number;
  /** Row-major, index = row * GRID + col. Row 0 is the top (north). */
  tiles: Terrain[];
  camp: number;
  oasis: number;
  /** Well tile indices, ascending. Well "letter" = position in this array. */
  wells: number[];
  /** Probability (0..1) that a given player finds wells[i] dry. */
  dryChance: number[];
};

export type Run = {
  day: number;
  pos: number;
  water: number;
  steps: number;
  /** Every tile entered, starting with the camp. Revisits repeat. */
  path: number[];
  /** Wells this player has stepped on, in order of first visit. */
  wellsVisited: number[];
  /** Subset of wellsVisited that were dry for this player. */
  dryWells: number[];
  status: RunStatus;
};

export type MoveResult =
  { ok: true; run: Run; event: MoveEvent } | { ok: false; reason: string };

export type MoveEvent =
  'step' | 'well-water' | 'well-dry' | 'well-empty' | 'won' | 'died';

// ---------- grid helpers ----------

export const toIndex = (row: number, col: number): number => row * GRID + col;
export const rowOf = (i: number): number => Math.floor(i / GRID);
export const colOf = (i: number): number => i % GRID;

export const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

const DELTAS: Record<Dir, [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

/** The tile one step from `i` in `dir`, or null if it leaves the grid. */
export const stepFrom = (i: number, dir: Dir): number | null => {
  const [dr, dc] = DELTAS[dir];
  const r = rowOf(i) + dr;
  const c = colOf(i) + dc;
  if (r < 0 || r >= GRID || c < 0 || c >= GRID) return null;
  return toIndex(r, c);
};

export const neighbours = (i: number): number[] => {
  const out: number[] = [];
  for (const dir of DIRS) {
    const n = stepFrom(i, dir);
    if (n !== null) out.push(n);
  }
  return out;
};

/** Direction from `from` to an adjacent tile `to`, or null if not adjacent. */
export const dirBetween = (from: number, to: number): Dir | null => {
  for (const dir of DIRS) {
    if (stepFrom(from, dir) === to) return dir;
  }
  return null;
};

const manhattan = (a: number, b: number): number =>
  Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b));

/** Water it costs to step onto a tile. */
export const stepCost = (t: Terrain): number => (t === 'dune' ? 2 : 1);

// ---------- seeded randomness ----------

/** FNV-1a 32-bit string hash. */
export const hashString = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/** mulberry32 PRNG: returns a function yielding floats in [0, 1). */
export const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const randInt = (rng: () => number, maxExclusive: number): number =>
  Math.floor(rng() * maxExclusive);

// ---------- map generation ----------

/** Cheapest water cost from `from` to `to`, ignoring wells (they may be dry). */
export const cheapestCrossing = (
  tiles: Terrain[],
  from: number,
  to: number
): { cost: number; path: number[] } => {
  const dist = new Array<number>(TILE_COUNT).fill(Infinity);
  const prev = new Array<number>(TILE_COUNT).fill(-1);
  const done = new Array<boolean>(TILE_COUNT).fill(false);
  dist[from] = 0;
  for (;;) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < TILE_COUNT; i++) {
      const d = dist[i] ?? Infinity;
      if (!done[i] && d < best) {
        best = d;
        u = i;
      }
    }
    if (u === -1 || u === to) break;
    done[u] = true;
    for (const n of neighbours(u)) {
      const alt = best + stepCost(tiles[n] ?? 'sand');
      if (alt < (dist[n] ?? Infinity)) {
        dist[n] = alt;
        prev[n] = u;
      }
    }
  }
  const path: number[] = [];
  for (let at = to; at !== -1; at = prev[at] ?? -1) path.unshift(at);
  return { cost: dist[to] ?? Infinity, path };
};

const buildCandidate = (day: number, attempt: number): DayMap => {
  const rng = mulberry32(hashString(`sandprints:${day}:${attempt}`));

  const camp = toIndex(GRID - 1, randInt(rng, GRID));
  let oasis = camp;
  while (manhattan(camp, oasis) < GRID - 1) {
    oasis = toIndex(randInt(rng, 2), randInt(rng, GRID));
  }

  // Dunes come in clusters: smooth random noise, then keep the top ~32%.
  const noise = Array.from({ length: TILE_COUNT }, () => rng());
  const smooth = noise.map((v, i) => {
    const ns = neighbours(i);
    return (
      (v + ns.reduce((sum, n) => sum + (noise[n] ?? 0), 0)) / (ns.length + 1)
    );
  });
  const threshold =
    [...smooth].sort((a, b) => b - a)[Math.floor(TILE_COUNT * 0.32)] ?? 1;
  const tiles: Terrain[] = smooth.map((v) => (v > threshold ? 'dune' : 'sand'));
  tiles[camp] = 'camp';
  tiles[oasis] = 'oasis';

  // Wells: 5 or 6, never on/next to the camp or the oasis.
  const wellCount = 5 + randInt(rng, 2);
  const wells: number[] = [];
  while (wells.length < wellCount) {
    const i = randInt(rng, TILE_COUNT);
    if (
      tiles[i] === 'camp' ||
      tiles[i] === 'oasis' ||
      tiles[i] === 'well' ||
      manhattan(i, camp) < 2 ||
      manhattan(i, oasis) < 2
    ) {
      continue;
    }
    tiles[i] = 'well';
    wells.push(i);
  }
  wells.sort((a, b) => a - b);
  const dryChance = wells.map(
    () => Math.round((0.2 + rng() * 0.6) * 100) / 100
  );

  return { day, tiles, camp, oasis, wells, dryChance };
};

/** The map for a day. Same input, same map, for every player. */
export const generateMap = (day: number): DayMap => {
  for (let attempt = 0; attempt < 500; attempt++) {
    const map = buildCandidate(day, attempt);
    const { cost } = cheapestCrossing(map.tiles, map.camp, map.oasis);
    if (cost >= MIN_CROSSING_COST && cost <= MAX_CROSSING_COST) return map;
  }
  // Practically unreachable: flatten dunes on the cheapest route until it fits.
  const map = buildCandidate(day, 0);
  for (;;) {
    const { cost, path } = cheapestCrossing(map.tiles, map.camp, map.oasis);
    if (cost <= MAX_CROSSING_COST) return map;
    const dune = path.find((i) => map.tiles[i] === 'dune');
    if (dune === undefined) return map;
    map.tiles[dune] = 'sand';
  }
};

// ---------- playing ----------

/** Is this well dry for this player today? Stable across restarts. */
export const isWellDryFor = (
  map: DayMap,
  userKey: string,
  wellTile: number
): boolean => {
  const w = map.wells.indexOf(wellTile);
  if (w === -1) return false;
  const roll = mulberry32(
    hashString(`dry:${map.day}:${userKey}:${wellTile}`)
  )();
  return roll < (map.dryChance[w] ?? 0);
};

export const newRun = (map: DayMap): Run => ({
  day: map.day,
  pos: map.camp,
  water: START_WATER,
  steps: 0,
  path: [map.camp],
  wellsVisited: [],
  dryWells: [],
  status: 'walking',
});

/**
 * Move one tile. Order: pay the step, drink from a fresh live well, then
 * check the oasis (win) and water (death). A well reached with the last drop saves you.
 */
export const applyMove = (
  map: DayMap,
  run: Run,
  dir: Dir,
  isDry: (wellTile: number) => boolean
): MoveResult => {
  if (run.status !== 'walking')
    return { ok: false, reason: 'The journey is over' };
  const next = stepFrom(run.pos, dir);
  if (next === null) return { ok: false, reason: 'Edge of the map' };
  const terrain = map.tiles[next] ?? 'sand';

  const moved: Run = {
    ...run,
    pos: next,
    steps: run.steps + 1,
    water: run.water - stepCost(terrain),
    path: [...run.path, next],
    wellsVisited: [...run.wellsVisited],
    dryWells: [...run.dryWells],
  };

  let event: MoveEvent = 'step';
  if (terrain === 'well') {
    if (moved.wellsVisited.includes(next)) {
      event = 'well-empty';
    } else {
      moved.wellsVisited.push(next);
      if (isDry(next)) {
        moved.dryWells.push(next);
        event = 'well-dry';
      } else {
        moved.water += WELL_GAIN;
        event = 'well-water';
      }
    }
  }

  if (terrain === 'oasis') {
    moved.water = Math.max(0, moved.water);
    moved.status = 'won';
    event = 'won';
  } else if (moved.water <= 0) {
    moved.water = 0;
    moved.status = 'dead';
    event = 'died';
  }
  return { ok: true, run: moved, event };
};

/** Tiles the player can see: visited, next to the camel, plus camp and oasis. */
export const visibleTiles = (map: DayMap, run: Run): number[] => {
  const seen = new Set<number>([
    ...run.path,
    ...neighbours(run.pos),
    map.camp,
    map.oasis,
  ]);
  return [...seen].sort((a, b) => a - b);
};

/** Well letter for display: wells[0] = "A", wells[1] = "B", ... */
export const wellLetter = (map: DayMap, wellTile: number): string =>
  String.fromCharCode(65 + Math.max(0, map.wells.indexOf(wellTile)));

/** Route = wells visited in order, e.g. "B-D", or "direct". Used for "X% took your path". */
export const routeSignature = (map: DayMap, run: Run): string =>
  run.wellsVisited.length === 0
    ? 'direct'
    : run.wellsVisited.map((w) => wellLetter(map, w)).join('-');

/** The shareable one-liner, e.g. "🐪 Sandprints #12 · 💧5 left · 14 steps". */
export const resultLine = (run: Run): string =>
  run.status === 'won'
    ? `🐪 Sandprints #${run.day} · 💧${run.water} left · ${run.steps} steps`
    : `☠️ Sandprints #${run.day} · lost in the sand at step ${run.steps}`;
