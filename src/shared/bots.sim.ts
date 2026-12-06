/**
 * Simulated players, to measure how hard each kind of day really is. Used by
 * difficulty.test.ts. Two kinds of player take part:
 *  - "smart" works out every tile that fits all the guide's hints so far and walks towards
 *    the middle of them;
 *  - "nearest" does the same sums but checks the nearest possible tile first;
 *  - "naive" walks in one direction, turns now and then, and turns back when the air
 *    gets drier.
 * Both drink at a near well when thirsty, pay the thieves when they can afford it and
 * accept the nomad's tea.
 */
import {
  GRID,
  HINT_CLOSE_DIST,
  HINT_NEAR_DIST,
  OASIS_SIGHT,
  TILE_COUNT,
  applyChoice,
  applyMove,
  chebyshev,
  dirBetween,
  escapesThieves,
  generateMap,
  hashString,
  hintFor,
  isWellDryFor,
  manhattanOf,
  mulberry32,
  neighbours,
  newRun,
  stepCost,
  tierForDay,
  visibleTiles,
} from './puzzle.ts';
import type { DayMap, Run, Tier } from './puzzle.ts';

export type Bot = 'smart' | 'nearest' | 'naive';

export type Tally = { runs: number; wins: number; steps: number };

export type Report = Record<Tier, Record<Bot, Tally>>;

const bandOf = (d: number): string =>
  d <= HINT_CLOSE_DIST ? 'close' : d <= HINT_NEAR_DIST ? 'near' : 'far';

/** The first tile of the cheapest way to `target`, counting unseen tiles as sand. */
const stepToward = (
  map: DayMap,
  from: number,
  seen: ReadonlySet<number>,
  target: number
): number | null => {
  const dist = new Array<number>(TILE_COUNT).fill(Infinity);
  const first = new Array<number>(TILE_COUNT).fill(-1);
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
    if (u < 0) return null;
    if (u === target) return first[u] ?? null;
    done[u] = true;
    for (const n of neighbours(u)) {
      const cost = seen.has(n) ? stepCost(map.tiles[n] ?? 'sand') : 1;
      if (best + cost < (dist[n] ?? Infinity)) {
        dist[n] = best + cost;
        first[n] = u === from ? n : (first[u] ?? -1);
      }
    }
  }
};

/** One simulated journey. Returns the finished run. */
export const play = (map: DayMap, bot: Bot, userKey: string): Run => {
  const rng = mulberry32(hashString(`bot:${map.day}:${userKey}:${bot}`));
  let run = newRun(map);
  const history = new Map<number, string>();
  let heading = Math.floor(rng() * 4);
  const deltas = [-GRID, 1, GRID, -1]; // up, right, down, left
  let lastHint = '';

  for (let turn = 0; turn < 160 && run.status === 'walking'; turn++) {
    if (run.pending) {
      const { kind, tile } = run.pending;
      const escapes = escapesThieves(map, userKey, tile);
      const wanted = kind === 'tent' ? 'tea' : run.water >= 10 ? 'pay' : 'run';
      const first = applyChoice(map, run, wanted, escapes);
      const settled = first.ok ? first : applyChoice(map, run, 'run', escapes);
      if (!settled.ok) break;
      run = settled.run;
      continue;
    }

    const seen = new Set(visibleTiles(map, run));
    const hint = hintFor(map, run.pos);
    history.set(run.pos, hint);
    let target: number | null = null;

    if (seen.has(map.oasis)) {
      target = map.oasis;
    } else if (run.water <= 9) {
      const near = map.wells
        .filter(
          (w) => !run.wellsVisited.includes(w) && manhattanOf(w, run.pos) <= 6
        )
        .sort((a, b) => manhattanOf(a, run.pos) - manhattanOf(b, run.pos));
      target = near[0] ?? null;
    }

    if (target === null && bot !== 'naive') {
      const candidates: number[] = [];
      for (let t = 0; t < TILE_COUNT; t++) {
        if (map.tiles[t] === 'well' || seen.has(t)) continue;
        if (run.path.some((p) => chebyshev(p, t) <= OASIS_SIGHT)) continue;
        let fits = true;
        for (const [pos, h] of history) {
          if (bandOf(manhattanOf(pos, t)) !== h) {
            fits = false;
            break;
          }
        }
        if (fits) candidates.push(t);
      }
      if (bot === 'nearest') {
        let bestDist = Infinity;
        for (const c of candidates) {
          const d = manhattanOf(c, run.pos);
          if (d < bestDist) {
            bestDist = d;
            target = c;
          }
        }
      } else {
        // Walk towards the middle of what is left: the tile closest to all the others.
        // Each new hint then rules out as many tiles as possible.
        let bestSum = Infinity;
        for (const c of candidates) {
          let sum = manhattanOf(c, run.pos) * 0.5;
          for (const o of candidates) sum += manhattanOf(c, o);
          if (sum < bestSum) {
            bestSum = sum;
            target = c;
          }
        }
      }
    }

    let next: number | null =
      target === null ? null : stepToward(map, run.pos, seen, target);
    if (next === null) {
      if (lastHint === 'near' && hint === 'far') heading = (heading + 2) % 4;
      else if (rng() < 0.25) heading = (heading + (rng() < 0.5 ? 1 : 3)) % 4;
      for (let k = 0; k < 4; k++) {
        const d = deltas[(heading + k) % 4] ?? 0;
        const c = run.pos + d;
        const wraps =
          (d === 1 && run.pos % GRID === GRID - 1) ||
          (d === -1 && run.pos % GRID === 0);
        if (c < 0 || c >= TILE_COUNT || wraps) {
          heading = (heading + 1) % 4;
          continue;
        }
        if (seen.has(c) && map.tiles[c] === 'dune' && k < 3) continue;
        next = c;
        break;
      }
    }
    lastHint = hint;
    const dir = next === null ? null : dirBetween(run.pos, next);
    if (!dir) break;
    const moved = applyMove(map, run, dir, (t) =>
      isWellDryFor(map, userKey, t)
    );
    if (!moved.ok) {
      heading = (heading + 1) % 4;
      continue;
    }
    run = moved.run;
  }
  return run;
};

const empty = (): Record<Bot, Tally> => ({
  smart: { runs: 0, wins: 0, steps: 0 },
  nearest: { runs: 0, wins: 0, steps: 0 },
  naive: { runs: 0, wins: 0, steps: 0 },
});

/** Play each day with `players` simulated players of each kind. */
export const evaluate = (days: number[], players: number): Report => {
  const report: Report = { easy: empty(), normal: empty(), hard: empty() };
  for (const day of days) {
    const map = generateMap(day);
    const tier = tierForDay(day);
    for (const bot of ['smart', 'nearest', 'naive'] as const) {
      for (let u = 0; u < players; u++) {
        const run = play(map, bot, `p${u}`);
        const tally = report[tier][bot];
        tally.runs++;
        tally.steps += run.steps;
        if (run.status === 'won') tally.wins++;
      }
    }
  }
  return report;
};

export const winRate = (t: Tally): number =>
  t.runs === 0 ? 0 : t.wins / t.runs;
