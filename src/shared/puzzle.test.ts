import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID,
  START_WATER,
  TIER_RULES,
  TILE_COUNT,
  WELL_GAIN,
  applyMove,
  cheapestCrossing,
  generateMap,
  formatDay,
  isWellDryFor,
  pathKinds,
  shareText,
  tierForDay,
  wellsNearRoute,
  newRun,
  resultLine,
  routeSignature,
  rowOf,
  toIndex,
  visibleTiles,
} from './puzzle.ts';
import type { DayMap, Dir, Run, Terrain } from './puzzle.ts';

const dayDateIsMonday = (day: number): boolean =>
  new Date(Date.UTC(2026, 11, 6) + (day - 1) * 86400000).getUTCDay() === 1;

const never = () => false;
const always = () => true;

/** A hand-built all-sand map: camp bottom-middle, oasis top-middle. */
const testMap = (extra: Record<number, Terrain> = {}): DayMap => {
  const tiles: Terrain[] = new Array<Terrain>(TILE_COUNT).fill('sand');
  const camp = toIndex(8, 4);
  const oasis = toIndex(0, 4);
  tiles[camp] = 'camp';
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

describe('generateMap', () => {
  it('is deterministic per day', () => {
    assert.deepEqual(generateMap(42), generateMap(42));
    assert.notDeepEqual(generateMap(42).tiles, generateMap(43).tiles);
  });

  it('makes a valid map with a safe water margin for two years of days', () => {
    for (let day = 1; day <= 730; day++) {
      const m = generateMap(day);
      const rules = TIER_RULES[tierForDay(day)];
      assert.equal(m.tiles.length, GRID * GRID);
      assert.equal(m.tiles.filter((t) => t === 'camp').length, 1);
      assert.equal(m.tiles.filter((t) => t === 'oasis').length, 1);
      assert.equal(rowOf(m.camp), GRID - 1);
      assert.ok(rowOf(m.oasis) <= 1);
      assert.ok(m.wells.length === 5 || m.wells.length === 6);
      assert.equal(m.tiles.filter((t) => t === 'well').length, m.wells.length);
      for (const c of m.dryChance) assert.ok(c >= 0.2 && c <= 0.8);
      const { cost, path } = cheapestCrossing(m.tiles, m.camp, m.oasis);
      assert.ok(
        cost >= rules.minCost && cost <= rules.maxCost,
        `day ${day} cost ${cost}`
      );
      // Safe margin even if every well is dry.
      assert.ok(START_WATER - cost >= 1, `day ${day} margin`);
      // There is a real choice: at least two wells a short detour from the route.
      assert.ok(wellsNearRoute(m, path) >= 2, `day ${day} wells`);
    }
  });
});

describe('difficulty', () => {
  it('Day #1 and every Monday are easy with a margin of 3+ water', () => {
    assert.equal(tierForDay(1), 'easy');
    let mondays = 0;
    for (let day = 2; day <= 400; day++) {
      if (dayDateIsMonday(day)) {
        mondays++;
        assert.equal(tierForDay(day), 'easy');
        const m = generateMap(day);
        const { cost } = cheapestCrossing(m.tiles, m.camp, m.oasis);
        assert.ok(START_WATER - cost >= 3, `monday ${day} margin`);
      }
    }
    assert.ok(mondays > 50);
    const day1 = generateMap(1);
    assert.ok(
      START_WATER - cheapestCrossing(day1.tiles, day1.camp, day1.oasis).cost >=
        3
    );
  });

  it('formats dates for titles', () => {
    assert.equal(formatDay(1), 'Dec 06');
    assert.equal(formatDay(27), 'Jan 01');
  });
});

describe('applyMove', () => {
  it('sand costs 1, dune costs 2', () => {
    const map = testMap({ [toIndex(6, 4)]: 'dune' });
    const run = walk(map, ['up', 'up']);
    assert.equal(run.water, START_WATER - 3);
    assert.equal(run.steps, 2);
    assert.deepEqual(run.path, [toIndex(8, 4), toIndex(7, 4), toIndex(6, 4)]);
  });

  it('rejects moves off the map', () => {
    const r = applyMove(testMap(), newRun(testMap()), 'down', never);
    assert.equal(r.ok, false);
  });

  it('a live well gives water once, a dry well gives none', () => {
    const well = toIndex(7, 4);
    const map = testMap({ [well]: 'well' });
    const live = walk(map, ['up', 'down', 'up']);
    assert.equal(live.water, START_WATER - 3 + WELL_GAIN);
    assert.deepEqual(live.wellsVisited, [well]);
    const dry = walk(map, ['up'], always);
    assert.equal(dry.water, START_WATER - 1);
    assert.deepEqual(dry.dryWells, [well]);
  });

  it('reaching the oasis wins and ends the run', () => {
    const map = testMap();
    const run = walk(map, ['up', 'up', 'up', 'up', 'up', 'up', 'up', 'up']);
    assert.equal(run.status, 'won');
    assert.equal(run.water, START_WATER - 8);
    assert.equal(applyMove(map, run, 'left', never).ok, false);
  });

  it('running out of water kills the caravan', () => {
    const map = testMap();
    const dirs: Dir[] = [];
    for (let i = 0; i < 6; i++) dirs.push('left', 'right');
    const run = walk(map, dirs);
    assert.equal(run.status, 'dead');
    assert.equal(run.water, 0);
    assert.equal(run.steps, START_WATER);
  });

  it('a live well reached with the last drop saves you', () => {
    const map = testMap({ [toIndex(7, 5)]: 'well' });
    const dirs: Dir[] = [];
    for (let i = 0; i < 5; i++) dirs.push('left', 'right');
    dirs.push('up', 'right'); // step 11 leaves 1 water, step 12 lands on the well with 0
    const run = walk(map, dirs);
    assert.equal(run.status, 'walking');
    assert.equal(run.water, WELL_GAIN);
  });
});

describe('helpers', () => {
  it('visible tiles = path + neighbours + camp + oasis', () => {
    const map = testMap();
    const run = walk(map, ['up']);
    const v = visibleTiles(map, run);
    for (const t of [
      map.camp,
      map.oasis,
      toIndex(7, 4),
      toIndex(6, 4),
      toIndex(7, 3),
      toIndex(7, 5),
    ]) {
      assert.ok(v.includes(t));
    }
    assert.ok(!v.includes(toIndex(5, 4)));
  });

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
    const map = testMap({ [toIndex(7, 4)]: 'well', [toIndex(5, 4)]: 'well' });
    const run = walk(map, ['up', 'up', 'up']);
    assert.equal(routeSignature(map, run), 'B-A');
    assert.equal(routeSignature(map, newRun(map)), 'direct');
    const won = walk(testMap(), [
      'up',
      'up',
      'up',
      'up',
      'up',
      'up',
      'up',
      'up',
    ]);
    assert.equal(resultLine(won), '🐪 Sandprints #1 · 💧4 left · 8 steps');
  });
});

describe('share text', () => {
  it('shows only the score openly and hides the path in spoilers', () => {
    const map = testMap({ [toIndex(7, 4)]: 'well', [toIndex(6, 4)]: 'dune' });
    const run = walk(
      map,
      ['up', 'up', 'up', 'up', 'up', 'up', 'up', 'up'],
      always
    );
    assert.deepEqual(pathKinds(map, run).slice(0, 2), ['dry', 'dune']);
    const text = shareText(map, run, 12);
    assert.ok(text.includes('Day #1 (Dec 06)'));
    assert.ok(text.includes('💧'));
    assert.ok(text.includes('>!🟫🟧🟨🟨🟨🟨🟨🟩!<'));
    assert.ok(text.includes('💧3 left · 8 steps'));
    assert.ok(text.includes('>!Only 12% took my path!<'));
    const open = text.replace(/>!.*?!</g, '');
    assert.ok(!/[🟨🟧🟦🟫🟩]/u.test(open));
  });

  it('a win shows water left and steps, a death does not claim a win', () => {
    const map = testMap();
    const won = walk(map, ['up', 'up', 'up', 'up', 'up', 'up', 'up', 'up']);
    assert.deepEqual(pathKinds(map, won).slice(-1), ['oasis']);
    assert.ok(shareText(map, won, 100).includes('💧4 left · 8 steps'));
    const dead = { ...won, status: 'dead' as const, water: 0 };
    assert.ok(shareText(map, dead, 100).includes('Lost in the sand'));
  });
});
