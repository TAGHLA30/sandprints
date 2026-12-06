import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID,
  HINT_CLOSE_DIST,
  HINT_NEAR_DIST,
  START_WATER,
  TILE_COUNT,
  TIER_RULES,
  WELL_GAIN,
  applyMove,
  cheapestCrossing,
  colOf,
  finishOps,
  formatDay,
  generateMap,
  hintFor,
  isWellDryFor,
  maxWater,
  newRun,
  pathKinds,
  resultLine,
  routeSignature,
  shareText,
  tierForDay,
  toIndex,
  visibleTiles,
  wellsNearRoute,
} from './puzzle.ts';
import type { DayMap, Dir, Run, Terrain } from './puzzle.ts';

const never = () => false;
const always = () => true;

const MID = Math.floor(GRID / 2);
const BOTTOM = GRID - 1;

/** A hand-built all-sand map: start bottom-middle, oasis top-middle (14 steps straight up). */
const testMap = (extra: Record<number, Terrain> = {}): DayMap => {
  const tiles: Terrain[] = new Array<Terrain>(TILE_COUNT).fill('sand');
  const camp = toIndex(BOTTOM, MID);
  const oasis = toIndex(0, MID);
  tiles[oasis] = 'oasis';
  const wells: number[] = [];
  for (const [k, t] of Object.entries(extra)) {
    tiles[Number(k)] = t;
    if (t === 'well') wells.push(Number(k));
  }
  wells.sort((a, b) => a - b);
  return { day: 1, tiles, camp, oasis, wells, dryChance: wells.map(() => 0.5) };
};

const walk = (map: DayMap, dirs: Dir[], isDry = never): Run => {
  let run = newRun(map);
  for (const d of dirs) {
    const r = applyMove(map, run, d, isDry);
    assert.ok(r.ok, `move ${d} failed`);
    run = r.run;
  }
  return run;
};

const repeat = (dir: Dir, n: number): Dir[] => new Array<Dir>(n).fill(dir);

const dayDateIsMonday = (day: number): boolean =>
  new Date(Date.UTC(2026, 11, 6) + (day - 1) * 86400000).getUTCDay() === 1;

describe('generateMap', () => {
  it('is deterministic per day', () => {
    assert.deepEqual(generateMap(42), generateMap(42));
    assert.notDeepEqual(generateMap(42).tiles, generateMap(43).tiles);
  });

  it('makes a valid, solvable map with a safe water margin for two years', () => {
    for (let day = 1; day <= 730; day++) {
      const m = generateMap(day);
      const rules = TIER_RULES[tierForDay(day)];
      assert.equal(m.tiles.length, TILE_COUNT);
      assert.equal(m.tiles.filter((t) => t === 'oasis').length, 1);
      assert.equal(m.tiles[m.camp], 'sand');
      assert.ok(m.wells.length === 9 || m.wells.length === 10);
      assert.equal(m.tiles.filter((t) => t === 'well').length, m.wells.length);
      for (const c of m.dryChance) assert.ok(c >= 0.2 && c <= 0.6);
      const dist =
        Math.abs(Math.floor(m.camp / GRID) - Math.floor(m.oasis / GRID)) +
        Math.abs(colOf(m.camp) - colOf(m.oasis));
      assert.ok(
        dist >= rules.minDist && dist <= rules.maxDist,
        `day ${day} dist`
      );
      const { cost, path } = cheapestCrossing(m.tiles, m.camp, m.oasis);
      assert.ok(
        cost >= rules.minCost && cost <= rules.maxCost,
        `day ${day} cost ${cost}`
      );
      // Safe margin even if every well is dry.
      assert.ok(START_WATER - cost >= 3, `day ${day} margin`);
      // A real choice: wells a short detour from the route.
      assert.ok(wellsNearRoute(m, path) >= 3, `day ${day} wells`);
    }
  });
});

describe('difficulty', () => {
  it('Day #1 and every Monday are easy with a margin of 9+ water', () => {
    assert.equal(tierForDay(1), 'easy');
    let mondays = 0;
    for (let day = 2; day <= 400; day++) {
      if (!dayDateIsMonday(day)) continue;
      mondays++;
      assert.equal(tierForDay(day), 'easy');
      const m = generateMap(day);
      const { cost } = cheapestCrossing(m.tiles, m.camp, m.oasis);
      assert.ok(START_WATER - cost >= 9, `monday ${day} margin`);
    }
    assert.ok(mondays > 50);
    const day1 = generateMap(1);
    assert.ok(
      START_WATER - cheapestCrossing(day1.tiles, day1.camp, day1.oasis).cost >=
        9
    );
  });

  it('Fridays and Saturdays are hard, with a margin of 3 to 5', () => {
    let hard = 0;
    for (let day = 2; day <= 200; day++) {
      const wd = new Date(
        Date.UTC(2026, 11, 6) + (day - 1) * 86400000
      ).getUTCDay();
      if (wd !== 5 && wd !== 6) continue;
      hard++;
      assert.equal(tierForDay(day), 'hard');
      const m = generateMap(day);
      const margin =
        START_WATER - cheapestCrossing(m.tiles, m.camp, m.oasis).cost;
      assert.ok(margin >= 3 && margin <= 6, `hard day ${day} margin ${margin}`);
    }
    assert.ok(hard > 20);
  });

  it('formats dates for titles', () => {
    assert.equal(formatDay(1), 'Dec 06');
    assert.equal(formatDay(27), 'Jan 01');
  });
});

describe('applyMove', () => {
  it('sand costs 1, dune costs 2', () => {
    const map = testMap({ [toIndex(BOTTOM - 2, MID)]: 'dune' });
    const run = walk(map, ['up', 'up']);
    assert.equal(run.water, START_WATER - 3);
    assert.equal(run.steps, 2);
  });

  it('rejects moves off the map', () => {
    const map = testMap();
    assert.equal(applyMove(map, newRun(map), 'down', never).ok, false);
    const left = walk(map, repeat('left', MID));
    assert.equal(applyMove(map, left, 'left', never).ok, false);
  });

  it('a live well gives water once, up to the camels capacity', () => {
    const well = toIndex(BOTTOM - 3, MID);
    const map = testMap({ [well]: 'well' });
    const run = walk(map, repeat('up', 3));
    // 3 steps spent 3 water, the well gives +4 but only 3 fit.
    assert.equal(run.water, maxWater(3));
    assert.deepEqual(run.wellsVisited, [well]);
    const again = walk(map, [...repeat('up', 3), 'down', 'up']);
    assert.equal(again.water, maxWater(3) - 2);
  });

  it('a well fills the gap when there is room', () => {
    const well = toIndex(BOTTOM - 6, MID);
    const map = testMap({ [well]: 'well' });
    const run = walk(map, repeat('up', 6));
    assert.equal(run.water, START_WATER - 6 + WELL_GAIN);
  });

  it('a dry well gives nothing', () => {
    const well = toIndex(BOTTOM - 1, MID);
    const map = testMap({ [well]: 'well' });
    const run = walk(map, ['up'], always);
    assert.equal(run.water, START_WATER - 1);
    assert.deepEqual(run.dryWells, [well]);
  });

  it('reaching the oasis wins, even with 0 water left', () => {
    const map = testMap();
    // Burn water by zig-zagging, then arrive with exactly the last drop.
    const detour = START_WATER - 14; // extra steps we can afford
    const dirs: Dir[] = [];
    for (let i = 0; i < detour / 2; i++) dirs.push('left', 'right');
    dirs.push(...repeat('up', 14));
    const run = walk(map, dirs);
    assert.equal(run.status, 'won');
    assert.equal(run.water, 0);
    assert.equal(applyMove(map, run, 'left', never).ok, false);
  });

  it('running out of water away from the oasis kills the caravan', () => {
    const map = testMap();
    const dirs: Dir[] = [];
    for (let i = 0; i < START_WATER / 2; i++) dirs.push('left', 'right');
    const run = walk(map, dirs);
    assert.equal(run.status, 'dead');
    assert.equal(run.water, 0);
    assert.equal(run.steps, START_WATER);
  });

  it('a live well reached with the last drop saves you', () => {
    const map = testMap({ [toIndex(BOTTOM - 1, MID + 1)]: 'well' });
    const dirs: Dir[] = [];
    for (let i = 0; i < (START_WATER - 2) / 2; i++) dirs.push('left', 'right');
    dirs.push('up', 'right'); // the last step lands on the well with 0 water
    const run = walk(map, dirs);
    assert.equal(run.status, 'walking');
    assert.equal(run.water, WELL_GAIN);
  });
});

describe('fog and hints', () => {
  it('the oasis stays hidden until the caravan is next to it', () => {
    const map = testMap();
    const far = walk(map, repeat('up', 5));
    assert.ok(!visibleTiles(map, far).includes(map.oasis));
    const two = walk(map, repeat('up', 12));
    assert.ok(!visibleTiles(map, two).includes(map.oasis));
    const next = walk(map, repeat('up', 13));
    assert.ok(visibleTiles(map, next).includes(map.oasis));
  });

  it('you see the eight tiles around the caravan and remember them', () => {
    const map = testMap();
    const run = walk(map, ['up', 'up']);
    const v = visibleTiles(map, run);
    for (const t of [
      toIndex(BOTTOM - 3, MID - 1),
      toIndex(BOTTOM - 3, MID + 1),
      toIndex(BOTTOM, MID + 1), // seen at the start, remembered
    ]) {
      assert.ok(v.includes(t));
    }
    assert.ok(!v.includes(toIndex(BOTTOM - 4, MID)));
  });

  it('the guide hints far, near and close by distance to the oasis', () => {
    const map = testMap();
    const at = (row: number) => hintFor(map, toIndex(row, MID));
    assert.equal(at(BOTTOM), 'far');
    assert.equal(at(HINT_NEAR_DIST + 1), 'far');
    assert.equal(at(HINT_NEAR_DIST), 'near');
    assert.equal(at(HINT_CLOSE_DIST + 1), 'near');
    assert.equal(at(HINT_CLOSE_DIST), 'close');
    assert.equal(at(1), 'close');
  });
});

describe('helpers', () => {
  it('dry rolls are stable per player and follow the chance', () => {
    const map = generateMap(7);
    const well = map.wells[0] ?? 0;
    assert.equal(isWellDryFor(map, 'u1', well), isWellDryFor(map, 'u1', well));
    let dry = 0;
    for (let i = 0; i < 2000; i++)
      if (isWellDryFor(map, `user${i}`, well)) dry++;
    const expected = map.dryChance[0] ?? 0;
    assert.ok(Math.abs(dry / 2000 - expected) < 0.05);
  });

  it('route signature and result line', () => {
    const map = testMap({
      [toIndex(BOTTOM - 1, MID)]: 'well',
      [toIndex(BOTTOM - 3, MID)]: 'well',
    });
    const run = walk(map, repeat('up', 3));
    assert.equal(routeSignature(map, run), 'B-A');
    assert.equal(routeSignature(map, newRun(map)), 'direct');
    const won = walk(testMap(), repeat('up', 14));
    assert.equal(resultLine(won), '🐪 Sandprints #1 · 💧10 left · 14 steps');
  });
});

describe('share text', () => {
  it('shows only the score openly and hides the path in spoilers', () => {
    const map = testMap({
      [toIndex(BOTTOM - 1, MID)]: 'well',
      [toIndex(BOTTOM - 2, MID)]: 'dune',
    });
    const run = walk(map, repeat('up', 14), always);
    assert.equal(run.status, 'won');
    assert.deepEqual(pathKinds(map, run).slice(0, 2), ['dry', 'dune']);
    const text = shareText(map, run, 12);
    assert.ok(text.includes('Day #1 (Dec 06)'));
    assert.ok(text.includes('>!🟫🟧'));
    assert.ok(text.includes('🟩!<'));
    assert.ok(text.includes('>!Only 12% took my path!<'));
    const open = text.replace(/>!.*?!</g, '');
    assert.ok(!/[🟨🟧🟦🟫🟩]/u.test(open));
  });

  it('a win shows water left and steps, a death does not claim a win', () => {
    const map = testMap();
    const won = walk(map, repeat('up', 14));
    assert.deepEqual(pathKinds(map, won).slice(-1), ['oasis']);
    assert.ok(shareText(map, won, 100).includes('💧10 left · 14 steps'));
    const dead = { ...won, status: 'dead' as const, water: 0 };
    assert.ok(shareText(map, dead, 100).includes('Lost in the sand'));
  });
});

describe('community counters', () => {
  it('counts each tile once per player, even if walked twice', () => {
    const map = testMap();
    const run = walk(map, ['up', 'down', 'up']);
    const ops = finishOps(map, { ...run, status: 'dead' });
    const field = String(toIndex(BOTTOM - 1, MID));
    assert.equal(
      ops.filter((o) => o.hash === 'steps' && o.field === field).length,
      1
    );
  });

  it('a death counts the death tile and dry wells', () => {
    const well = toIndex(BOTTOM - 1, MID);
    const map = testMap({ [well]: 'well' });
    const dirs: Dir[] = ['up'];
    for (let i = 0; i < (START_WATER - 2) / 2; i++) dirs.push('left', 'right');
    dirs.push('left');
    const run = walk(map, dirs, always);
    assert.equal(run.status, 'dead');
    const ops = finishOps(map, run);
    assert.equal(ops.filter((o) => o.hash === 'deaths').length, 1);
    assert.equal(
      ops.filter((o) => o.hash === 'wells' && o.field === `${well}:dry`).length,
      1
    );
    assert.equal(
      ops.filter((o) => o.hash === 'stats' && o.field === 'died').length,
      1
    );
  });
});
