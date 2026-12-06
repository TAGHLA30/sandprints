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
  THIEVES_PAY,
  THIEVES_STEAL,
  TEA_GAIN,
  STORM_PUSH,
  CAMEL_COUNT,
  CAMEL_WATER,
  MANUSCRIPT_STEPS,
  SIGN_KINDS,
  SIGN_TEXT,
  applyChoice,
  choiceOps,
  parseSignField,
  signChoices,
  signField,
  signTile,
  bearingDegrees,
  closeCallSteps,
  applyMove,
  avoidCostLimit,
  compass8,
  stormDirection,
  stepFrom,
  manhattanOf,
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
import type { DayMap, Dir, Encounter, Run, Terrain } from './puzzle.ts';

const never = () => false;
const always = () => true;

const MID = Math.floor(GRID / 2);
const BOTTOM = GRID - 1;

/** A hand-built all-sand map: start bottom-middle, oasis top-middle (14 steps straight up). */
const testMap = (
  extra: Record<number, Terrain> = {},
  encounters: Encounter[] = []
): DayMap => {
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
  return {
    day: 1,
    tiles,
    camp,
    oasis,
    wells,
    dryChance: wells.map(() => 0.5),
    encounters,
  };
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
  it('Day #1 and every Monday are easy with a margin of 13+ water', () => {
    assert.equal(tierForDay(1), 'easy');
    let mondays = 0;
    for (let day = 2; day <= 400; day++) {
      if (!dayDateIsMonday(day)) continue;
      mondays++;
      assert.equal(tierForDay(day), 'easy');
      const m = generateMap(day);
      const { cost } = cheapestCrossing(m.tiles, m.camp, m.oasis);
      assert.ok(START_WATER - cost >= 13, `monday ${day} margin`);
    }
    assert.ok(mondays > 50);
    const day1 = generateMap(1);
    assert.ok(
      START_WATER - cheapestCrossing(day1.tiles, day1.camp, day1.oasis).cost >=
        9
    );
  });

  it('Fridays and Saturdays are hard: the cheapest crossing leaves 8 to 13 water', () => {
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
      assert.ok(
        margin >= 8 && margin <= 13,
        `hard day ${day} margin ${margin}`
      );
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
  it('the oasis stays hidden until the caravan is 2 tiles away, then it is remembered', () => {
    const map = testMap();
    const far = walk(map, repeat('up', 5));
    assert.ok(!visibleTiles(map, far).includes(map.oasis));
    const three = walk(map, repeat('up', 11)); // 3 tiles away
    assert.ok(!visibleTiles(map, three).includes(map.oasis));
    const two = walk(map, repeat('up', 12)); // 2 tiles away
    assert.ok(visibleTiles(map, two).includes(map.oasis));
    const back = walk(map, [...repeat('up', 12), ...repeat('down', 4)]);
    assert.ok(visibleTiles(map, back).includes(map.oasis));
  });

  it('a lost caravan 1 or 2 steps from the oasis is told so', () => {
    const map = testMap();
    const at = (rowsFromOasis: number): Run => ({
      ...newRun(map),
      status: 'dead',
      pos: toIndex(rowsFromOasis, MID),
    });
    assert.equal(closeCallSteps(map, at(1)), 1);
    assert.equal(closeCallSteps(map, at(2)), 2);
    assert.equal(closeCallSteps(map, at(3)), null);
    assert.equal(closeCallSteps(map, { ...at(1), status: 'walking' }), null);
    assert.equal(closeCallSteps(map, { ...at(2), status: 'won' }), null);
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

const stood = (map: DayMap, dirs: Dir[], isDry = never): Run =>
  walk(map, dirs, isDry);

describe('encounters on the map', () => {
  it('are placed fairly and every map stays solvable around them', () => {
    const counts = { easy: 8, normal: 11, hard: 12 };
    for (let day = 1; day <= 730; day++) {
      const m = generateMap(day);
      const tier = tierForDay(day);
      assert.equal(m.encounters.length, counts[tier], `day ${day} count`);
      for (const e of m.encounters) {
        assert.ok(m.tiles[e.tile] === 'sand' || m.tiles[e.tile] === 'dune');
        assert.ok(manhattanOf(e.tile, m.camp) >= 4, `day ${day} near start`);
        assert.ok(manhattanOf(e.tile, m.oasis) >= 3, `day ${day} near oasis`);
      }
      for (const a of m.encounters) {
        for (const b of m.encounters) {
          if (a !== b) assert.ok(manhattanOf(a.tile, b.tile) >= 3);
        }
      }
      // A route that meets no encounter at all still leaves water to spare.
      const around = cheapestCrossing(
        m.tiles,
        m.camp,
        m.oasis,
        new Set(m.encounters.map((e) => e.tile))
      );
      assert.ok(around.cost <= avoidCostLimit(tier), `day ${day} avoid cost`);
      assert.ok(START_WATER - around.cost >= 2, `day ${day} avoid margin`);
    }
  });

  it('are the same for everyone and different from day to day', () => {
    assert.deepEqual(generateMap(9).encounters, generateMap(9).encounters);
    assert.notDeepEqual(generateMap(9).encounters, generateMap(10).encounters);
  });

  it('every kind shows up on a normal day', () => {
    const kinds = new Set(generateMap(3).encounters.map((e) => e.kind));
    assert.deepEqual([...kinds].sort(), [
      'mirage',
      'ruins',
      'scorpion',
      'storm',
      'tent',
      'thieves',
    ]);
  });
});

describe('thieves', () => {
  const tile = toIndex(BOTTOM - 4, MID);
  const map = () => testMap({}, [{ tile, kind: 'thieves' }]);

  it('block the way until you choose', () => {
    const run = stood(map(), repeat('up', 4));
    assert.deepEqual(run.pending, { tile, kind: 'thieves' });
    assert.equal(applyMove(map(), run, 'up', never).ok, false);
  });

  it('paying costs 3 water', () => {
    const run = stood(map(), repeat('up', 4));
    const r = applyChoice(map(), run, 'pay', false);
    assert.ok(r.ok && r.event === 'paid');
    if (r.ok) {
      assert.equal(r.run.water, START_WATER - 4 - THIEVES_PAY);
      assert.equal(r.run.pending, null);
      assert.equal(applyMove(map(), r.run, 'up', never).ok, true);
    }
  });

  it('you cannot pay with 3 water or less', () => {
    const run = { ...stood(map(), repeat('up', 4)), water: THIEVES_PAY };
    assert.equal(applyChoice(map(), run, 'pay', false).ok, false);
  });

  it('running either escapes or loses 5 water', () => {
    const run = stood(map(), repeat('up', 4));
    const away = applyChoice(map(), run, 'run', true);
    assert.ok(away.ok && away.event === 'escaped');
    if (away.ok) assert.equal(away.run.water, run.water);
    const robbed = applyChoice(map(), run, 'run', false);
    assert.ok(robbed.ok && robbed.event === 'robbed');
    if (robbed.ok) assert.equal(robbed.run.water, run.water - THIEVES_STEAL);
  });

  it('thieves can take your last drop', () => {
    const run = { ...stood(map(), repeat('up', 4)), water: 4 };
    const r = applyChoice(map(), run, 'run', false);
    assert.ok(r.ok && r.event === 'died');
    if (r.ok) assert.equal(r.run.status, 'dead');
  });

  it('only trigger once', () => {
    const run = stood(map(), repeat('up', 4));
    const r = applyChoice(map(), run, 'pay', false);
    assert.ok(r.ok);
    if (r.ok) {
      const back = walk2(map(), r.run, ['down', 'up']);
      assert.equal(back.pending, null);
    }
  });
});

const walk2 = (map: DayMap, from: Run, dirs: Dir[]): Run => {
  let run = from;
  for (const d of dirs) {
    const r = applyMove(map, run, d, never);
    assert.ok(r.ok, `move ${d} failed`);
    run = r.run;
  }
  return run;
};

describe('sandstorm (irifi)', () => {
  const tile = toIndex(BOTTOM - 4, MID);
  const map = () => testMap({}, [{ tile, kind: 'storm' }]);

  it('pushes the caravan 2 tiles the same way for everyone, free of charge', () => {
    const m = map();
    const dir = stormDirection(m, tile);
    assert.equal(dir, stormDirection(m, tile));
    const run = stood(m, repeat('up', 4));
    const first = stepFrom(tile, dir);
    const second = first === null ? null : stepFrom(first, dir);
    assert.equal(run.pos, second);
    assert.equal(run.water, START_WATER - 4);
    assert.equal(run.steps, 4);
    assert.equal(run.path.slice(-STORM_PUSH - 1)[0], tile);
    assert.equal(run.pending, null);
  });

  it('erases your footprints, so they do not count for the community', () => {
    const run = stood(map(), repeat('up', 4));
    assert.ok(run.erased.includes(toIndex(BOTTOM - 1, MID)));
    const ops = finishOps(map(), { ...run, status: 'dead' });
    assert.equal(
      ops.filter(
        (o) =>
          o.hash === 'steps' && o.field === String(toIndex(BOTTOM - 1, MID))
      ).length,
      0
    );
  });

  it('always has room to blow two tiles', () => {
    for (let day = 1; day <= 60; day++) {
      const m = generateMap(day);
      for (const e of m.encounters.filter((x) => x.kind === 'storm')) {
        const dir = stormDirection(m, e.tile);
        const first = stepFrom(e.tile, dir);
        assert.ok(first !== null && stepFrom(first, dir) !== null);
      }
    }
  });
});

describe('nomad tent', () => {
  const tile = toIndex(BOTTOM - 3, MID);
  const map = () => testMap({}, [{ tile, kind: 'tent' }]);

  it('tea gives water (up to the max) and the direction of the oasis', () => {
    const run = stood(map(), repeat('up', 3));
    assert.deepEqual(run.pending, { tile, kind: 'tent' });
    const r = applyChoice(map(), run, 'tea', false);
    assert.ok(r.ok && r.event === 'tea');
    if (r.ok) {
      assert.equal(r.run.water, Math.min(maxWater(3), run.water + TEA_GAIN));
      assert.equal(r.run.nomad, 'N');
    }
  });

  it('you can keep walking without tea', () => {
    const run = stood(map(), repeat('up', 3));
    const r = applyChoice(map(), run, 'skip', false);
    assert.ok(r.ok && r.event === 'skipped');
    if (r.ok) {
      assert.equal(r.run.water, run.water);
      assert.equal(r.run.nomad, null);
    }
  });

  it('thieves choices do not work at a tent', () => {
    const run = stood(map(), repeat('up', 3));
    assert.equal(applyChoice(map(), run, 'pay', false).ok, false);
  });
});

describe('mirage', () => {
  it('is a fake oasis: arriving is no win and costs nothing extra', () => {
    const tile = toIndex(BOTTOM - 5, MID);
    const m = testMap({}, [{ tile, kind: 'mirage' }]);
    const run = stood(m, repeat('up', 5));
    assert.equal(run.status, 'walking');
    assert.equal(run.pending, null);
    assert.equal(run.water, START_WATER - 5);
    assert.ok(run.done.includes(tile));
    const r = applyMove(m, stood(m, repeat('up', 4)), 'up', never);
    assert.ok(r.ok && r.event === 'mirage');
  });
});

describe('compass', () => {
  it('names 8 directions, north is up the map', () => {
    const at = (r: number, c: number) => toIndex(r, c);
    assert.equal(compass8(at(7, 7), at(0, 7)), 'N');
    assert.equal(compass8(at(7, 7), at(0, 14)), 'NE');
    assert.equal(compass8(at(7, 7), at(7, 14)), 'E');
    assert.equal(compass8(at(7, 7), at(14, 14)), 'SE');
    assert.equal(compass8(at(7, 7), at(14, 7)), 'S');
    assert.equal(compass8(at(7, 7), at(14, 0)), 'SW');
    assert.equal(compass8(at(7, 7), at(7, 0)), 'W');
    assert.equal(compass8(at(7, 7), at(0, 0)), 'NW');
  });
});

describe('scorpion: camels are lives', () => {
  const tile = toIndex(BOTTOM - 4, MID);
  const map = () => testMap({}, [{ tile, kind: 'scorpion' }]);

  it('costs a camel and lowers the max water, no choice, no water cost', () => {
    const run = stood(map(), repeat('up', 4));
    assert.equal(run.camels, CAMEL_COUNT - 1);
    assert.equal(maxWater(run.camels), (CAMEL_COUNT - 1) * CAMEL_WATER);
    assert.equal(run.pending, null);
    assert.equal(run.status, 'walking');
    assert.ok(run.done.includes(tile));
  });

  it('water above the new max is lost with the camel', () => {
    const before = stood(testMap(), repeat('up', 3));
    assert.equal(before.water, START_WATER - 3);
    const after = stood(map(), repeat('up', 4));
    assert.equal(after.water, Math.min(START_WATER - 4, maxWater(2)));
    assert.ok(after.water <= maxWater(2));
  });

  it('wells now fill only up to the smaller max', () => {
    const well = toIndex(BOTTOM - 5, MID);
    const m = testMap({ [well]: 'well' }, [{ tile, kind: 'scorpion' }]);
    const run = stood(m, repeat('up', 5));
    assert.equal(run.water, maxWater(2));
    assert.ok(run.water < START_WATER);
  });

  it('losing the last camel ends the journey', () => {
    const m = map();
    const start = { ...newRun(m), camels: 1 };
    let run = start;
    for (let i = 0; i < 4; i++) {
      const r = applyMove(m, run, 'up', never);
      assert.ok(r.ok);
      if (r.ok) run = r.run;
    }
    assert.equal(run.status, 'dead');
    assert.equal(run.camels, 0);
  });

  it('only triggers once', () => {
    const run = walk2(map(), stood(map(), repeat('up', 4)), ['down', 'up']);
    assert.equal(run.camels, CAMEL_COUNT - 1);
  });
});

describe('ancient ruins', () => {
  const tile = toIndex(BOTTOM - 3, MID);
  const map = () => testMap({}, [{ tile, kind: 'ruins' }]);

  it('give the Chinguetti manuscript, no choice and no cost', () => {
    const run = stood(map(), repeat('up', 3));
    assert.equal(run.manuscript, MANUSCRIPT_STEPS);
    assert.equal(run.pending, null);
    assert.equal(run.water, START_WATER - 3);
    assert.equal(stood(testMap(), repeat('up', 3)).manuscript, 0);
  });

  it('the compass fades after 10 steps', () => {
    const m = map();
    let run = stood(m, repeat('up', 3));
    const lefts: number[] = [];
    for (let i = 0; i < MANUSCRIPT_STEPS + 1; i++) {
      run = walk2(m, run, [i % 2 === 0 ? 'left' : 'right']);
      lefts.push(run.manuscript);
    }
    assert.deepEqual(lefts, [9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0]);
  });

  it('the manuscript direction is exact degrees (0 = north, clockwise)', () => {
    const at = (r: number, c: number) => toIndex(r, c);
    assert.equal(bearingDegrees(at(7, 7), at(0, 7)), 0);
    assert.equal(bearingDegrees(at(7, 7), at(7, 14)), 90);
    assert.equal(bearingDegrees(at(7, 7), at(14, 7)), 180);
    assert.equal(bearingDegrees(at(7, 7), at(7, 0)), 270);
    assert.equal(bearingDegrees(at(7, 7), at(0, 14)), 45);
    assert.equal(bearingDegrees(at(10, 7), at(0, 8)), 6);
  });
});

describe('share text with lost camels', () => {
  it('mentions the camels left only when some were lost', () => {
    const m = testMap();
    const won = walk(m, repeat('up', 14));
    assert.ok(!shareText(m, won, 50).includes('🐪2'));
    assert.ok(shareText(m, { ...won, camels: 2 }, 50).includes('🐪2 left'));
  });
});

describe('encounter stats for the choice cards', () => {
  const tile = toIndex(BOTTOM - 4, MID);

  it('every choice is recorded, with whether the run got away', () => {
    const m = testMap({}, [{ tile, kind: 'thieves' }]);
    const at = stood(m, repeat('up', 4));
    const away = applyChoice(m, at, 'run', true);
    const robbed = applyChoice(m, at, 'run', false);
    const paid = applyChoice(m, at, 'pay', false);
    assert.ok(away.ok && robbed.ok && paid.ok);
    if (away.ok && robbed.ok && paid.ok) {
      assert.deepEqual(away.run.choices, [
        { kind: 'thieves', choice: 'run', escaped: true },
      ]);
      assert.deepEqual(robbed.run.choices, [
        { kind: 'thieves', choice: 'run', escaped: false },
      ]);
      assert.deepEqual(paid.run.choices, [
        { kind: 'thieves', choice: 'pay', escaped: false },
      ]);
    }
  });

  it('turns choices into counters, and the same list undoes them', () => {
    const fields = (rec: Parameters<typeof choiceOps>[0]) =>
      choiceOps(rec).map((o) => o.field);
    assert.deepEqual(
      fields({ kind: 'thieves', choice: 'pay', escaped: false }),
      ['thieves:pay']
    );
    assert.deepEqual(
      fields({ kind: 'thieves', choice: 'run', escaped: true }),
      ['thieves:run', 'thieves:escaped']
    );
    assert.deepEqual(
      fields({ kind: 'thieves', choice: 'run', escaped: false }),
      ['thieves:run']
    );
    assert.deepEqual(fields({ kind: 'tent', choice: 'tea', escaped: false }), [
      'tent:tea',
    ]);
    assert.deepEqual(fields({ kind: 'tent', choice: 'skip', escaped: false }), [
      'tent:skip',
    ]);
  });
});

describe("travelers' signs", () => {
  const thieves = toIndex(BOTTOM - 3, MID);
  const well = toIndex(BOTTOM - 1, MID);
  const scorpion = toIndex(BOTTOM - 6, MID);
  const map = () =>
    testMap({ [well]: 'well' }, [
      { tile: thieves, kind: 'thieves' },
      { tile: scorpion, kind: 'scorpion' },
    ]);

  const pay = (m: DayMap, run: Run): Run => {
    const r = applyChoice(m, run, 'pay', false);
    assert.ok(r.ok);
    return r.ok ? r.run : run;
  };

  it('only exist after the journey and only for something that happened', () => {
    const m = map();
    const walking = walk(m, ['up']);
    assert.deepEqual(signChoices(m, walking), []);
    const won = walk(testMap(), repeat('up', 14));
    assert.deepEqual(signChoices(testMap(), won), ['oasis']);
  });

  it('thieves, good well and danger go where they happened', () => {
    const m = map();
    let run = walk2(m, newRun(m), repeat('up', 3)); // meets the thieves
    run = pay(m, run);
    assert.equal(run.pending, null);
    run = walk2(m, run, repeat('down', 2)); // back onto the well
    const dead = { ...run, status: 'dead' as const, pos: scorpion };
    assert.equal(signTile(m, dead, 'thieves'), thieves);
    assert.equal(signTile(m, dead, 'well'), well);
    assert.equal(signTile(m, dead, 'danger'), scorpion);
    assert.equal(signTile(m, dead, 'oasis'), null);
    assert.deepEqual(signChoices(m, dead), ['thieves', 'well', 'danger']);
  });

  it('a dry well is not a good well', () => {
    const m = map();
    const run = walk(m, ['up'], always);
    assert.equal(run.dryWells.length, 1);
    assert.equal(signTile(m, { ...run, status: 'dead' }, 'well'), null);
  });

  it('a scorpion or a storm earns a danger sign even if you won', () => {
    const m = testMap({}, [{ tile: scorpion, kind: 'scorpion' }]);
    const run = stood(m, repeat('up', 14));
    assert.equal(run.status, 'won');
    assert.equal(signTile(m, run, 'danger'), scorpion);
  });

  it('Oasis this way sits 6 steps before the end of a winning run', () => {
    const m = testMap();
    const run = walk(m, repeat('up', 14));
    assert.equal(signTile(m, run, 'oasis'), run.path[run.path.length - 7]);
    assert.notEqual(signTile(m, run, 'oasis'), m.oasis);
  });

  it('has four preset messages and a field format that round-trips', () => {
    assert.deepEqual(
      SIGN_KINDS.map((k) => SIGN_TEXT[k]),
      ['Thieves here!', 'Good well', 'Oasis this way', 'Danger!']
    );
    for (const kind of SIGN_KINDS) {
      assert.deepEqual(parseSignField(signField({ tile: 42, kind })), {
        tile: 42,
        kind,
      });
    }
    assert.equal(parseSignField('nonsense'), null);
    assert.equal(parseSignField('9999:oasis'), null);
    assert.equal(parseSignField('5:rude'), null);
  });
});
