/**
 * Sandprints game rules. Pure functions only: no I/O, no Date.now(), no Math.random().
 * The server is the source of truth and runs these; the client only renders results.
 * See CLAUDE.md for the design.
 */

export const GRID = 15;
export const TILE_COUNT = GRID * GRID;
export const CAMEL_COUNT = 3;
/** Each camel carries this much water, so max water depends on how many camels live. */
export const CAMEL_WATER = 8;
export const maxWater = (camels: number): number => camels * CAMEL_WATER;
export const START_WATER = maxWater(CAMEL_COUNT);
export const WELL_GAIN = 4;
/** UTC midnight of Day #1 (a Sunday). Every following UTC day adds one. */
export const DAY_ONE_UTC = Date.UTC(2026, 11, 6);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type Terrain = 'sand' | 'dune' | 'well' | 'oasis';
export type Dir = 'up' | 'down' | 'left' | 'right';
export type RunStatus = 'walking' | 'won' | 'dead';

export type EncounterKind =
  'thieves' | 'storm' | 'tent' | 'mirage' | 'scorpion' | 'ruins';

/** Something hidden on a tile. Same for every player on a given day. */
export type Encounter = { tile: number; kind: EncounterKind };

/** An encounter that waits for the player's choice. */
export type Pending = { tile: number; kind: 'thieves' | 'tent' };

export type Compass8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export const THIEVES_PAY = 3;
export const THIEVES_STEAL = 5;
export const TEA_GAIN = 2;
/** The manuscript's compass works for this many steps, then it fades. */
export const MANUSCRIPT_STEPS = 10;
/** The caravan is pushed this many tiles by a sandstorm. */
export const STORM_PUSH = 2;

export type DayMap = {
  day: number;
  /** Row-major, index = row * GRID + col. Row 0 is the top (north). */
  tiles: Terrain[];
  /** Where the caravan starts. It looks like plain sand on the map. */
  camp: number;
  oasis: number;
  /** Well tile indices, ascending. Well "letter" = position in this array. */
  wells: number[];
  /** Probability (0..1) that a given player finds wells[i] dry. */
  dryChance: number[];
  /** Hidden encounters, sorted by tile. */
  encounters: Encounter[];
};

export type Run = {
  day: number;
  pos: number;
  water: number;
  steps: number;
  /** Camels still alive. Max water = camels * CAMEL_WATER. */
  camels: number;
  /** Every tile entered, starting with the camp. Revisits repeat. */
  path: number[];
  /** Wells this player has stepped on, in order of first visit. */
  wellsVisited: number[];
  /** Subset of wellsVisited that were dry for this player. */
  dryWells: number[];
  /** An encounter waiting for a choice. The caravan cannot move until it is settled. */
  pending: Pending | null;
  /** Encounter tiles already met (they do not trigger twice). */
  done: number[];
  /** Tiles whose footprints a sandstorm erased. They do not count for the community. */
  erased: number[];
  /** What the nomad's tea told you: the direction of the oasis at that moment. */
  nomad: Compass8 | null;
  /** Steps left on the Chinguetti manuscript's exact compass (0 = none or faded). */
  manuscript: number;
  /** Every choice made at an encounter, for the community stats. */
  choices: ChoiceRecord[];
  /** The one sign this player left after the journey. */
  sign: Sign | null;
  status: RunStatus;
};

export type MoveResult =
  { ok: true; run: Run; event: MoveEvent } | { ok: false; reason: string };

export type MoveEvent =
  | 'step'
  | 'well-water'
  | 'well-dry'
  | 'well-empty'
  | 'encounter'
  | 'storm'
  | 'mirage'
  | 'scorpion'
  | 'ruins'
  | 'won'
  | 'died';

export type Choice = 'pay' | 'run' | 'tea' | 'skip';

export type ChoiceEvent =
  'paid' | 'escaped' | 'robbed' | 'tea' | 'skipped' | 'died';

/** What one player decided at one encounter. Counted for the community. */
export type ChoiceRecord = {
  kind: 'thieves' | 'tent';
  choice: Choice;
  /** Only for "run": did this player get away? */
  escaped: boolean;
};

export type SignKind = 'thieves' | 'well' | 'oasis' | 'danger';

/** A traveler's sign left on a tile for later players. */
export type Sign = { tile: number; kind: SignKind };

export type ChoiceResult =
  { ok: true; run: Run; event: ChoiceEvent } | { ok: false; reason: string };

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

/** Straight-line distance in tiles (rows plus columns). */
export const manhattanOf = (a: number, b: number): number =>
  Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b));

const manhattan = manhattanOf;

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

/**
 * Cheapest water cost from `from` to `to`, ignoring wells (they may be dry).
 * Step costs are 1 or 2, so a bucket queue (Dial's algorithm) is fast and exact.
 */
export const cheapestCrossing = (
  tiles: Terrain[],
  from: number,
  to: number,
  blocked?: ReadonlySet<number>
): { cost: number; path: number[] } => {
  const dist = new Array<number>(TILE_COUNT).fill(Infinity);
  const prev = new Array<number>(TILE_COUNT).fill(-1);
  dist[from] = 0;
  const buckets: number[][] = [[from]];
  for (let d = 0; d < buckets.length; d++) {
    for (const u of buckets[d] ?? []) {
      if (dist[u] !== d) continue; // stale entry
      if (u === to) {
        const path: number[] = [];
        for (let at = to; at !== -1; at = prev[at] ?? -1) path.unshift(at);
        return { cost: d, path };
      }
      for (const n of neighbours(u)) {
        if (blocked?.has(n)) continue;
        const alt = d + stepCost(tiles[n] ?? 'sand');
        if (alt < (dist[n] ?? Infinity)) {
          dist[n] = alt;
          prev[n] = u;
          const bucket = buckets[alt] ?? [];
          bucket.push(n);
          buckets[alt] = bucket;
        }
      }
    }
  }
  return { cost: Infinity, path: [] };
};

// ---------- difficulty ----------

export type Tier = 'easy' | 'normal' | 'hard';

type TierRules = {
  /** Straight-line (Manhattan) distance from the start to the oasis. */
  minDist: number;
  maxDist: number;
  /** The cheapest crossing that ignores wells must cost between these (inclusive). */
  minCost: number;
  maxCost: number;
  /** Share of tiles that are dunes. */
  dunes: number;
  /** The oasis is at least this many tiles from every edge of the map. */
  minEdge: number;
};

/**
 * Tuned with simulated players (see CLAUDE.md): a hidden oasis is hard to find, so even the
 * easy days put it close. Win rates of a clever and a careless simulated player:
 * easy about 94% / 60%, normal about 68% / 35%, hard about 57% / 21%.
 * The water margin (START_WATER - maxCost) is 13 / 11 / 8 before any well.
 */
export const TIER_RULES: Record<Tier, TierRules> = {
  easy: {
    minDist: 6,
    maxDist: 8,
    minCost: 6,
    maxCost: 11,
    dunes: 0.12,
    minEdge: 2,
  },
  normal: {
    minDist: 9,
    maxDist: 11,
    minCost: 9,
    maxCost: 13,
    dunes: 0.2,
    minEdge: 1,
  },
  hard: {
    minDist: 11,
    maxDist: 13,
    minCost: 11,
    maxCost: 16,
    dunes: 0.24,
    minEdge: 0,
  },
};

/** The rules for one day. Day #1 is the tutorial: even closer, and away from the edges. */
export const rulesForDay = (day: number): TierRules =>
  day === 1
    ? { ...TIER_RULES.easy, minDist: 6, maxDist: 7, minEdge: 3 }
    : TIER_RULES[tierForDay(day)];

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

const buildCandidate = (
  day: number,
  attempt: number,
  rules: TierRules
): DayMap | null => {
  const rng = mulberry32(hashString(`sandprints:${day}:${attempt}`));

  const camp = randInt(rng, TILE_COUNT);
  // The oasis is a random tile at the right distance, in any direction.
  const farEnough: number[] = [];
  for (let i = 0; i < TILE_COUNT; i++) {
    const d = manhattan(camp, i);
    const edge = Math.min(
      rowOf(i),
      colOf(i),
      GRID - 1 - rowOf(i),
      GRID - 1 - colOf(i)
    );
    if (d >= rules.minDist && d <= rules.maxDist && edge >= rules.minEdge) {
      farEnough.push(i);
    }
  }
  if (farEnough.length === 0) return null;
  const oasis = farEnough[randInt(rng, farEnough.length)] ?? camp;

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
  tiles[camp] = 'sand';
  tiles[oasis] = 'oasis';

  // Wells: 9 or 10, never near the start or the oasis. Only wells glow from afar.
  const wellCount = 9 + randInt(rng, 2);
  const wells: number[] = [];
  while (wells.length < wellCount) {
    const i = randInt(rng, TILE_COUNT);
    if (
      tiles[i] === 'oasis' ||
      tiles[i] === 'well' ||
      manhattan(i, camp) < 3 ||
      manhattan(i, oasis) < 3
    ) {
      continue;
    }
    tiles[i] = 'well';
    wells.push(i);
  }
  wells.sort((a, b) => a - b);
  const dryChance = wells.map(
    () => Math.round((0.2 + rng() * 0.4) * 100) / 100
  );

  return { day, tiles, camp, oasis, wells, dryChance, encounters: [] };
};

// ---------- encounters ----------

const ENCOUNTER_COUNTS: Record<Tier, Record<EncounterKind, number>> = {
  easy: { thieves: 1, storm: 1, tent: 3, mirage: 1, scorpion: 1, ruins: 1 },
  normal: { thieves: 3, storm: 2, tent: 2, mirage: 1, scorpion: 2, ruins: 1 },
  hard: { thieves: 4, storm: 2, tent: 1, mirage: 2, scorpion: 2, ruins: 1 },
};

const KINDS: EncounterKind[] = [
  'thieves',
  'storm',
  'tent',
  'mirage',
  'scorpion',
  'ruins',
];

/** With the encounter tiles blocked there must still be a route no dearer than this. */
export const avoidCostLimit = (tier: Tier): number =>
  TIER_RULES[tier].maxCost + 1;

/**
 * Hide encounters on the map. Most sit near the cheapest route so they matter; none are
 * near the start or the oasis, and they keep apart. Returns null if they do not fit, or
 * if they would block every reasonable route (the map must stay solvable).
 */
const withEncounters = (
  map: DayMap,
  route: number[],
  attempt: number,
  tier: Tier
): DayMap | null => {
  const rng = mulberry32(hashString(`encounters:${map.day}:${attempt}`));
  const routeDist = Array.from({ length: TILE_COUNT }, (_, i) =>
    route.reduce((best, t) => Math.min(best, manhattan(i, t)), Infinity)
  );
  const placed: Encounter[] = [];
  const free = (i: number): boolean =>
    (map.tiles[i] === 'sand' || map.tiles[i] === 'dune') &&
    manhattan(i, map.camp) >= 4 &&
    manhattan(i, map.oasis) >= 3 &&
    placed.every((e) => manhattan(e.tile, i) >= 3);

  for (const kind of KINDS) {
    for (let n = 0; n < ENCOUNTER_COUNTS[tier][kind]; n++) {
      let tile = -1;
      for (let tries = 0; tries < 80 && tile < 0; tries++) {
        const i = randInt(rng, TILE_COUNT);
        if (!free(i)) continue;
        const d = routeDist[i] ?? Infinity;
        if (kind === 'mirage') {
          // A lure: off the route but not too far, never close to the real oasis.
          if (d >= 2 && d <= 6 && manhattan(i, map.oasis) >= 5) tile = i;
        } else if (tries < 50 ? d <= 1 : true) {
          tile = i;
        }
      }
      if (tile < 0) return null;
      placed.push({ tile, kind });
    }
  }
  placed.sort((a, b) => a.tile - b.tile);

  const blocked = new Set(placed.map((e) => e.tile));
  const around = cheapestCrossing(map.tiles, map.camp, map.oasis, blocked);
  if (around.cost > avoidCostLimit(tier)) return null;
  return { ...map, encounters: placed };
};

/** Direction of one point from another, in 8 compass points (up on the map = north). */
export const compass8 = (from: number, to: number): Compass8 => {
  const dx = colOf(to) - colOf(from);
  const dy = rowOf(from) - rowOf(to); // north is positive
  const angle = (Math.atan2(dx, dy) * 180) / Math.PI; // 0 = north, 90 = east
  const points: Compass8[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[((Math.round(angle / 45) % 8) + 8) % 8] ?? 'N';
};

/** Exact direction of one point from another, in degrees: 0 = north (up), 90 = east. */
export const bearingDegrees = (from: number, to: number): number => {
  const dx = colOf(to) - colOf(from);
  const dy = rowOf(from) - rowOf(to);
  return Math.round(((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360);
};

export const COMPASS_TEXT: Record<Compass8, string> = {
  N: 'north',
  NE: 'north-east',
  E: 'east',
  SE: 'south-east',
  S: 'south',
  SW: 'south-west',
  W: 'west',
  NW: 'north-west',
};

/** Which way a sandstorm on this tile blows: the same for every player, every time. */
export const stormDirection = (map: DayMap, tile: number): Dir => {
  const roomy = DIRS.filter((d) => {
    const first = stepFrom(tile, d);
    return first !== null && stepFrom(first, d) !== null;
  });
  const pool = roomy.length > 0 ? roomy : DIRS;
  return pool[hashString(`storm:${map.day}:${tile}`) % pool.length] ?? 'up';
};

/** Does this player escape the thieves here? Stable across restarts. */
export const escapesThieves = (
  map: DayMap,
  userKey: string,
  tile: number
): boolean =>
  mulberry32(hashString(`run:${map.day}:${userKey}:${tile}`))() < 0.5;

/** Wells within a short detour of the cheapest route: the "detour or not?" choice. */
export const wellsNearRoute = (map: DayMap, route: number[]): number =>
  map.wells.filter((w) => route.some((t) => manhattan(w, t) <= 3)).length;

const cache = new Map<number, DayMap>();

/** The map for a day. Same input, same map, for every player. */
export const generateMap = (day: number): DayMap => {
  const cached = cache.get(day);
  if (cached) return cached;
  const tier = tierForDay(day);
  const rules = rulesForDay(day);
  let found: DayMap | null = null;
  for (let attempt = 0; attempt < 6000 && !found; attempt++) {
    const map = buildCandidate(day, attempt, rules);
    if (!map) continue;
    const { cost, path } = cheapestCrossing(map.tiles, map.camp, map.oasis);
    if (
      cost >= rules.minCost &&
      cost <= rules.maxCost &&
      wellsNearRoute(map, path) >= 3
    ) {
      found = withEncounters(map, path, attempt, tier);
    }
  }
  if (!found) {
    // Practically unreachable: flatten dunes on the cheapest route until it fits.
    found = buildCandidate(day, 0, rules) ?? buildCandidate(day, 1, rules);
    if (!found) throw new Error('Could not build a map');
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
  camels: CAMEL_COUNT,
  path: [map.camp],
  wellsVisited: [],
  dryWells: [],
  pending: null,
  done: [],
  erased: [],
  nomad: null,
  manuscript: 0,
  choices: [],
  sign: null,
  status: 'walking',
});

/**
 * Move one tile. Order: pay the step, drink from a fresh live well, check the oasis (win)
 * and water (death), then meet whatever is hidden on the tile. A well reached with the
 * last drop saves you. While an encounter waits for a choice, the caravan cannot move.
 */
export const applyMove = (
  map: DayMap,
  run: Run,
  dir: Dir,
  isDry: (wellTile: number) => boolean
): MoveResult => {
  if (run.status !== 'walking')
    return { ok: false, reason: 'The journey is over' };
  if (run.pending) return { ok: false, reason: 'Make your choice first' };
  const next = stepFrom(run.pos, dir);
  if (next === null) return { ok: false, reason: 'Edge of the map' };
  const terrain = map.tiles[next] ?? 'sand';

  const moved: Run = {
    ...run,
    pos: next,
    steps: run.steps + 1,
    manuscript: Math.max(0, run.manuscript - 1),
    water: run.water - stepCost(terrain),
    path: [...run.path, next],
    wellsVisited: [...run.wellsVisited],
    dryWells: [...run.dryWells],
    done: [...run.done],
    erased: [...run.erased],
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
        moved.water = Math.min(maxWater(moved.camels), moved.water + WELL_GAIN);
        event = 'well-water';
      }
    }
  }

  if (terrain === 'oasis') {
    moved.water = Math.max(0, moved.water);
    moved.status = 'won';
    return { ok: true, run: moved, event: 'won' };
  }
  if (moved.water <= 0) {
    moved.water = 0;
    moved.status = 'dead';
    return { ok: true, run: moved, event: 'died' };
  }

  const found = map.encounters.find((e) => e.tile === next);
  if (found && !moved.done.includes(next)) {
    moved.done.push(next);
    if (found.kind === 'thieves' || found.kind === 'tent') {
      moved.pending = { tile: next, kind: found.kind };
      event = 'encounter';
    } else if (found.kind === 'mirage') {
      event = 'mirage';
    } else if (found.kind === 'scorpion') {
      // A scorpion sting: a camel is lost, and with it the water it carried.
      moved.camels = Math.max(0, moved.camels - 1);
      moved.water = Math.min(moved.water, maxWater(moved.camels));
      event = 'scorpion';
      if (moved.camels === 0) {
        moved.water = 0;
        moved.status = 'dead';
        event = 'died';
      }
    } else if (found.kind === 'ruins') {
      // An ancient Chinguetti manuscript: the exact way to the oasis, for a while.
      moved.manuscript = MANUSCRIPT_STEPS;
      event = 'ruins';
    } else {
      // Sandstorm (irifi): erase the footprints so far and blow the caravan along.
      moved.erased = [...new Set([...run.path, next])];
      const dirOfStorm = stormDirection(map, next);
      for (let k = 0; k < STORM_PUSH; k++) {
        const ahead = stepFrom(moved.pos, dirOfStorm);
        if (ahead === null) break;
        moved.pos = ahead;
        moved.path.push(ahead);
      }
      event = 'storm';
      if (map.tiles[moved.pos] === 'oasis') {
        moved.status = 'won';
        event = 'won';
      }
    }
  }
  return { ok: true, run: moved, event };
};

/**
 * Settle the encounter the caravan stands on. Thieves: pay or run (`escapes` says whether
 * this player's run succeeds). Tent: drink tea (+water and a direction) or keep walking.
 */
export const applyChoice = (
  map: DayMap,
  run: Run,
  choice: Choice,
  escapes: boolean
): ChoiceResult => {
  const { pending } = run;
  if (run.status !== 'walking' || !pending) {
    return { ok: false, reason: 'Nothing to decide' };
  }
  const moved: Run = { ...run, pending: null, choices: [...run.choices] };
  const record = (c: Choice, escaped = false) =>
    moved.choices.push({ kind: pending.kind, choice: c, escaped });

  if (pending.kind === 'thieves') {
    if (choice === 'pay') {
      if (run.water <= THIEVES_PAY)
        return { ok: false, reason: 'Not enough water to pay' };
      moved.water = run.water - THIEVES_PAY;
      record('pay');
      return { ok: true, run: moved, event: 'paid' };
    }
    if (choice === 'run') {
      if (escapes) {
        record('run', true);
        return { ok: true, run: moved, event: 'escaped' };
      }
      record('run', false);
      moved.water = Math.max(0, run.water - THIEVES_STEAL);
      if (moved.water === 0) {
        moved.status = 'dead';
        return { ok: true, run: moved, event: 'died' };
      }
      return { ok: true, run: moved, event: 'robbed' };
    }
    return { ok: false, reason: 'Pay or run' };
  }

  if (choice === 'tea') {
    moved.water = Math.min(maxWater(run.camels), run.water + TEA_GAIN);
    moved.nomad = compass8(run.pos, map.oasis);
    record('tea');
    return { ok: true, run: moved, event: 'tea' };
  }
  if (choice === 'skip') {
    record('skip');
    return { ok: true, run: moved, event: 'skipped' };
  }
  return { ok: false, reason: 'Drink tea or keep walking' };
};

/** The eight tiles around a tile, plus the tile itself, kept inside the grid. */
export const surround = (i: number): number[] => {
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = rowOf(i) + dr;
      const c = colOf(i) + dc;
      if (r >= 0 && r < GRID && c >= 0 && c < GRID) out.push(toIndex(r, c));
    }
  }
  return out;
};

/** The oasis shows up once the caravan has been this close to it (counting diagonals). */
export const OASIS_SIGHT = 2;

/** "So close!": a death this many steps (or fewer) from the oasis gets a special message. */
export const CLOSE_CALL_STEPS = 2;

/**
 * Tiles the player has seen: everything within one tile of where the caravan has been,
 * and the oasis itself once the caravan has been within OASIS_SIGHT tiles of it.
 */
export const visibleTiles = (map: DayMap, run: Run): number[] => {
  const seen = new Set<number>();
  for (const tile of run.path) {
    for (const t of surround(tile)) seen.add(t);
    if (chebyshev(tile, map.oasis) <= OASIS_SIGHT) seen.add(map.oasis);
  }
  return [...seen].sort((a, b) => a - b);
};

/** How many steps from the oasis a lost caravan was, if it was close enough to say so. */
export const closeCallSteps = (map: DayMap, run: Run): number | null => {
  if (run.status !== 'dead') return null;
  const d = manhattanOf(run.pos, map.oasis);
  return d >= 1 && d <= CLOSE_CALL_STEPS ? d : null;
};

// ---------- the guide's hints ----------

/** How close the oasis is, from the guide's senses. Based on straight-line distance. */
export type Hint = 'far' | 'near' | 'close';

export const HINT_NEAR_DIST = 9;
export const HINT_CLOSE_DIST = 4;

export const HINT_TEXT: Record<Hint, string> = {
  far: 'The air is dry and burning...',
  near: 'I smell humidity...',
  close: 'I hear birds!',
};

export const hintFor = (map: DayMap, pos: number): Hint => {
  const d = manhattan(pos, map.oasis);
  if (d <= HINT_CLOSE_DIST) return 'close';
  if (d <= HINT_NEAR_DIST) return 'near';
  return 'far';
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
  const camels = run.camels < CAMEL_COUNT ? ` · 🐪${run.camels} left` : '';
  const score =
    run.status === 'won'
      ? `💧${run.water} left · ${run.steps} steps${camels}`
      : `☠️ Lost in the sand · ${run.steps} steps${camels}`;
  const squares = pathKinds(map, run)
    .map((k) => SQUARE_EMOJI[k])
    .join('');
  return `${head}\n\n${score}\n\n>!${squares}!<\n\n>!Only ${routePct}% took my path!<`;
};

// ---------- community counters ----------

/** The Redis hashes that hold a day's community numbers. */
export type HashName =
  'steps' | 'deaths' | 'wells' | 'routes' | 'stats' | 'enc' | 'signs';

/** One counter to change: hash + field. The server adds +1 (or -1 to undo). */
export type CounterOp = { hash: HashName; field: string };

/**
 * Everything a finished run adds to the community numbers. Pure, so a moderator
 * reset can undo it exactly by applying the same list with -1.
 */
export const finishOps = (map: DayMap, run: Run): CounterOp[] => [
  ...[...new Set(run.path)]
    .filter((t) => !run.erased.includes(t))
    .map((t) => ({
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

/** The counters one encounter choice adds (apply with -1 to undo, for a moderator reset). */
export const choiceOps = (rec: ChoiceRecord): CounterOp[] => {
  if (rec.kind === 'tent') {
    return [
      { hash: 'enc', field: rec.choice === 'tea' ? 'tent:tea' : 'tent:skip' },
    ];
  }
  if (rec.choice === 'pay') return [{ hash: 'enc', field: 'thieves:pay' }];
  return [
    { hash: 'enc', field: 'thieves:run' },
    ...(rec.escaped
      ? [{ hash: 'enc' as const, field: 'thieves:escaped' }]
      : []),
  ];
};

/** Today's choices at encounters, as counts (the choice cards show these as percentages). */
export type EncounterStats = {
  thieves: { pay: number; run: number; escaped: number };
  tent: { tea: number; skip: number };
};

// ---------- travelers' signs ----------

export const SIGN_KINDS: SignKind[] = ['thieves', 'well', 'oasis', 'danger'];

/** The preset messages. Players can only pick from these. */
export const SIGN_TEXT: Record<SignKind, string> = {
  thieves: 'Thieves here!',
  well: 'Good well',
  oasis: 'Oasis this way',
  danger: 'Danger!',
};

/** Largest number of tiles (any direction) from which a sign can be spotted. */
export const SIGN_SIGHT = 3;

/** Straight-line distance counting diagonals as one step. */
export const chebyshev = (a: number, b: number): number =>
  Math.max(Math.abs(rowOf(a) - rowOf(b)), Math.abs(colOf(a) - colOf(b)));

const lastWhere = (tiles: number[], test: (tile: number) => boolean) =>
  [...tiles].reverse().find(test) ?? null;

/**
 * Where a sign of this kind goes for this finished run, or null if the run gives no reason
 * for it. Thieves: where you met them. Good well: the last live well you drank from.
 * Oasis: 6 steps before the end of a winning run (the sign points to the oasis). Danger:
 * where you died, or where a scorpion or sandstorm hit.
 */
export const signTile = (
  map: DayMap,
  run: Run,
  kind: SignKind
): number | null => {
  if (run.status === 'walking') return null;
  const metKind = (tile: number, ...kinds: EncounterKind[]) =>
    map.encounters.some((e) => e.tile === tile && kinds.includes(e.kind));
  switch (kind) {
    case 'thieves':
      return lastWhere(run.done, (t) => metKind(t, 'thieves'));
    case 'well':
      return lastWhere(run.wellsVisited, (t) => !run.dryWells.includes(t));
    case 'oasis': {
      if (run.status !== 'won') return null;
      const tile = run.path[Math.max(0, run.path.length - 7)];
      return tile !== undefined && tile !== map.oasis ? tile : null;
    }
    case 'danger':
      return run.status === 'dead'
        ? run.pos
        : lastWhere(run.done, (t) => metKind(t, 'scorpion', 'storm'));
  }
};

/** The signs this player may leave. */
export const signChoices = (map: DayMap, run: Run): SignKind[] =>
  SIGN_KINDS.filter((k) => signTile(map, run, k) !== null);

/** Redis field for a sign: the tile and the kind. The value is how many travelers left it. */
export const signField = (sign: Sign): string => `${sign.tile}:${sign.kind}`;

export const parseSignField = (field: string): Sign | null => {
  const [tile, kind] = field.split(':');
  const t = Number.parseInt(tile ?? '', 10);
  const k = SIGN_KINDS.find((x) => x === kind);
  return Number.isInteger(t) && t >= 0 && t < TILE_COUNT && k
    ? { tile: t, kind: k }
    : null;
};
