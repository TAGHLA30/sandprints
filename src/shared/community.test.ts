import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, finishOps, newRun, toIndex } from './puzzle.ts';
import type { DayMap, Dir, Run, Terrain } from './puzzle.ts';

const map = (): DayMap => {
  const tiles: Terrain[] = new Array<Terrain>(81).fill('sand');
  const camp = toIndex(8, 4);
  const oasis = toIndex(0, 4);
  tiles[camp] = 'camp';
  tiles[oasis] = 'oasis';
  tiles[toIndex(7, 4)] = 'well';
  return {
    day: 3,
    tiles,
    camp,
    oasis,
    wells: [toIndex(7, 4)],
    dryChance: [0.5],
  };
};

const walk = (m: DayMap, dirs: Dir[], dry: boolean): Run => {
  let run = newRun(m);
  for (const d of dirs) {
    const r = applyMove(m, run, d, () => dry);
    assert.ok(r.ok);
    run = r.run;
  }
  return run;
};

const count = (
  ops: ReturnType<typeof finishOps>,
  hash: string,
  field: string
) => ops.filter((o) => o.hash === hash && o.field === field).length;

describe('finishOps', () => {
  it('counts each tile once per player, even if walked twice', () => {
    const m = map();
    const run = walk(m, ['up', 'down', 'up'], false);
    const ops = finishOps(m, run);
    assert.equal(count(ops, 'steps', String(toIndex(7, 4))), 1);
    assert.equal(count(ops, 'steps', String(m.camp)), 1);
  });

  it('a win counts as crossed with its route and well visit', () => {
    const m = map();
    const run = walk(
      m,
      ['up', 'up', 'up', 'up', 'up', 'up', 'up', 'up'],
      false
    );
    const ops = finishOps(m, run);
    assert.equal(count(ops, 'stats', 'finished'), 1);
    assert.equal(count(ops, 'stats', 'crossed'), 1);
    assert.equal(count(ops, 'stats', 'died'), 0);
    assert.equal(count(ops, 'routes', 'A'), 1);
    assert.equal(count(ops, 'wells', `${toIndex(7, 4)}:visits`), 1);
    assert.equal(count(ops, 'wells', `${toIndex(7, 4)}:dry`), 0);
    assert.equal(ops.filter((o) => o.hash === 'deaths').length, 0);
  });

  it('a death counts the death tile and dry wells', () => {
    const m = map();
    const dirs: Dir[] = ['up'];
    for (let i = 0; i < 5; i++) dirs.push('left', 'right');
    dirs.push('left'); // 12th step: water hits 0 away from the oasis
    const run = walk(m, dirs, true);
    assert.equal(run.status, 'dead');
    const ops = finishOps(m, run);
    assert.equal(count(ops, 'stats', 'died'), 1);
    assert.equal(count(ops, 'deaths', String(run.pos)), 1);
    assert.equal(count(ops, 'wells', `${toIndex(7, 4)}:dry`), 1);
  });
});
