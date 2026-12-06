/**
 * Sandprints game rules. Pure functions only: no I/O, no Date.now(), no Math.random().
 * The server is the source of truth and runs these; the client only renders results.
 * See CLAUDE.md for the design.
 */

export const GRID = 9;
export const TILE_COUNT = GRID * GRID;
export const START_WATER = 12;
export const WELL_GAIN = 4;
/** UTC midnight of Day #1 (a Sunday). Every following UTC day adds one. */
export const DAY_ONE_UTC = Date.UTC(2026, 11, 6);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

// ---------- difficulty ----------

export type Tier = 'easy' | 'normal' | 'hard';

type TierRules = {
  /** The cheapest crossing that ignores wells must cost between these (inclusive). */
  minCost: number;
  maxCost: number;
  /** Share of tiles that are dunes. */
  dunes: number;
  /** How far (columns) the oasis may sit from the camp's column. */
  spread: number;
};

/** Water margin = START_WATER - maxCost: easy 3+, normal 2+, hard 1+, before any well. */
export const TIER_RULES: Record<Tier, TierRules> = {
  easy: { minCost: 8, maxCost: 9, dunes: 0.18, spread: 1 },
  normal: { minCost: 9, maxCost: 10, dunes: 0.26, spread: 2 },
  hard: { minCost: 10, maxCost: 11, dunes: 0.32, spread: 3 },
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** The UTC date a day number plays on. */
export const dayDate = (day: number): Date =>
  new Date(DAY_ONE_UTC + (day - 1) * MS_PER_DAY);

/** "Dec 06": month and day, for post titles and share text. */
export const formatDay = (day: number): string => {
  const d = dayDate(day);
  return `${MONTHS[d.getUTCMonth()] ?? ''} ${String(d.getUTCDate()).padStart(2, '0')}`;
};

/** Day #1 and every Monday are easy; Friday and Saturday are hard. */
export const tierForDay = (day: number): Tier => {
  if (day === 1) return 'easy';
  const weekday = dayDate(day).getUTCDay(); // 0 = Sunday
  if (weekday === 1) return 'easy';
  if (weekday === 5 || weekday === 6) return 'hard';
  return 'normal';
};

// ---------- map generation ----------

const buildCandidate = (
  day: number,
  attempt: number,
  rules: TierRules
): DayMap => {
  const rng = mulberry32(hashString(`sandprints:${day}:${attempt}`));

  const campCol = randInt(rng, GRID);
  const camp = toIndex(GRID - 1, campCol);
  const oasisCol = Math.max(
    0,
    Math.min(
      GRID - 1,
      campCol + randInt(rng, rules.spread * 2 + 1) - rules.spread
    )
  );
  // Always at least GRID-1 steps away: straight up needs row 0, a sidestep allows row 1.
  const oasisRow = oasisCol === campCol ? 0 : randInt(rng, 2);
  const oasis = toIndex(oasisRow, oasisCol);

  // Dunes come in clusters: smooth random noise, then keep the top share.
  const noise = Array.from({ length: TILE_COUNT }, () => rng());
  const smooth = noise.map((v, i) => {
    const ns = neighbours(i);
    return (
      (v + ns.reduce((sum, n) => sum + (noise[n] ?? 0), 0)) / (ns.length + 1)
    );
  });
  const threshold =
    [...smooth].sort((a, b) => b - a)[Math.floor(TILE_COUNT * rules.dunes)] ??
    1;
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

/** Wells within a short detour of the cheapest route: the "detour or not?" choice. */
export const wellsNearRoute = (map: DayMap, route: number[]): number =>
  map.wells.filter((w) => route.some((t) => manhattan(w, t) <= 3)).length;

const cache = new Map<number, DayMap>();

/** The map for a day. Same input, same map, for every player. */
export const generateMap = (day: number): DayMap => {
  const cached = cache.get(day);
  if (cached) return cached;
  const rules = TIER_RULES[tierForDay(day)];
  let found: DayMap | null = null;
  for (let attempt = 0; attempt < 4000 && !found; attempt++) {
    const map = buildCandidate(day, attempt, rules);
    const { cost, path } = cheapestCrossing(map.tiles, map.camp, map.oasis);
    if (
      cost >= rules.minCost &&
      cost <= rules.maxCost &&
      wellsNearRoute(map, path) >= 2
    ) {
      found = map;
    }
  }
  if (!found) {
    // Practically unreachable: flatten dunes on the cheapest route until it fits.
    found = buildCandidate(day, 0, rules);
    for (;;) {
      const { cost, path } = cheapestCrossing(
        found.tiles,
        found.camp,
        found.oasis
      );
      if (cost <= rules.maxCost) break;
      const dune = path.find((i) => found?.tiles[i] === 'dune');
      if (dune === undefined) break;
      found.tiles[dune] = 'sand';
    }
  }
  cache.set(day, found);
  return found;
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

/** What each step looked like, for the path squares. */
export type StepKind = 'sand' | 'dune' | 'well' | 'dry' | 'oasis';

/** One entry per step taken (the camp you start on is not a step). */
export const pathKinds = (map: DayMap, run: Run): StepKind[] =>
  run.path.slice(1).map((tile) => {
    const t = map.tiles[tile];
    if (t === 'dune') return 'dune';
    if (t === 'oasis') return 'oasis';
    if (t === 'well') return run.dryWells.includes(tile) ? 'dry' : 'well';
    return 'sand';
  });

const SQUARE_EMOJI: Record<StepKind, string> = {
  sand: '🟨',
  dune: '🟧',
  well: '🟦',
  dry: '🟫',
  oasis: '🟩',
};

/** The comment text. Only the score is open; the path hides behind a spoiler. */
export const shareText = (map: DayMap, run: Run, routePct: number): string => {
  const head = `🐪 Sandprints · Day #${run.day} (${formatDay(run.day)})`;
  const score =
    run.status === 'won'
      ? `💧${run.water} left · ${run.steps} steps`
      : `☠️ Lost in the sand · ${run.steps} steps`;
  const squares = pathKinds(map, run)
    .map((k) => SQUARE_EMOJI[k])
    .join('');
  return `${head}\n\n${score}\n\n>!${squares}!<\n\n>!Only ${routePct}% took my path!<`;
};

// ---------- community counters ----------

/** The Redis hashes that hold a day's community numbers. */
export type HashName = 'steps' | 'deaths' | 'wells' | 'routes' | 'stats';

/** One counter to change: hash + field. The server adds +1 (or -1 to undo). */
export type CounterOp = { hash: HashName; field: string };

/**
 * Everything a finished run adds to the community numbers. Pure, so a moderator
 * reset can undo it exactly by applying the same list with -1.
 */
export const finishOps = (map: DayMap, run: Run): CounterOp[] => [
  ...[...new Set(run.path)].map((t) => ({
    hash: 'steps' as const,
    field: String(t),
  })),
  ...run.wellsVisited.map((t) => ({
    hash: 'wells' as const,
    field: `${t}:visits`,
  })),
  ...run.dryWells.map((t) => ({ hash: 'wells' as const, field: `${t}:dry` })),
  { hash: 'routes', field: routeSignature(map, run) },
  { hash: 'stats', field: 'finished' },
  { hash: 'stats', field: run.status === 'won' ? 'crossed' : 'died' },
  ...(run.status === 'dead'
    ? [{ hash: 'deaths' as const, field: String(run.pos) }]
    : []),
];
