import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, play, winRate } from './bots.sim.ts';
import {
  TIER_RULES,
  generateMap,
  manhattanOf,
  rulesForDay,
  tierForDay,
} from './puzzle.ts';

/**
 * Not just "is there a route": can simulated players really find the hidden oasis?
 * The numbers are deterministic. If you change the rules and these fail, play the days
 * again (see .preview notes in CLAUDE.md) before relaxing a limit.
 */
describe('how hard the days really are', () => {
  const days = Array.from({ length: 150 }, (_, i) => i + 1);
  const report = evaluate(days, 3);
  const pct = (
    tier: 'easy' | 'normal' | 'hard',
    bot: 'smart' | 'nearest' | 'naive'
  ) => Math.round(winRate(report[tier][bot]) * 100);

  it('easy days: most players win, even a careless one', () => {
    assert.ok(pct('easy', 'smart') >= 85, `smart ${pct('easy', 'smart')}%`);
    assert.ok(
      pct('easy', 'nearest') >= 90,
      `nearest ${pct('easy', 'nearest')}%`
    );
    assert.ok(pct('easy', 'naive') >= 45, `naive ${pct('easy', 'naive')}%`);
  });

  it('normal days are fair', () => {
    assert.ok(pct('normal', 'smart') >= 65, `smart ${pct('normal', 'smart')}%`);
    assert.ok(
      pct('normal', 'nearest') >= 55,
      `nearest ${pct('normal', 'nearest')}%`
    );
    assert.ok(pct('normal', 'naive') >= 25, `naive ${pct('normal', 'naive')}%`);
  });

  it('hard days are hard but can be won', () => {
    assert.ok(pct('hard', 'smart') >= 50, `smart ${pct('hard', 'smart')}%`);
    assert.ok(
      pct('hard', 'nearest') >= 50,
      `nearest ${pct('hard', 'nearest')}%`
    );
    assert.ok(pct('hard', 'naive') >= 12, `naive ${pct('hard', 'naive')}%`);
  });

  it('each step up in difficulty lowers the win rate of a careless player', () => {
    assert.ok(pct('easy', 'naive') > pct('normal', 'naive'));
    assert.ok(pct('normal', 'naive') > pct('hard', 'naive'));
  });

  it('Day #1 is the gentlest: close oasis, away from the edges, easy to win', () => {
    const map = generateMap(1);
    const rules = rulesForDay(1);
    assert.ok(manhattanOf(map.camp, map.oasis) <= 7);
    assert.ok(rules.minEdge >= 3);
    for (const bot of ['smart', 'nearest', 'naive'] as const) {
      let wins = 0;
      for (let u = 0; u < 60; u++) {
        if (play(map, bot, `d1-${u}`).status === 'won') wins++;
      }
      assert.ok(wins / 60 >= 0.5, `${bot} won only ${wins} of 60 on Day #1`);
      if (bot === 'smart') assert.ok(wins === 60, `smart won ${wins} of 60`);
    }
  });

  it('no easy day is unfair: a sensible strategy wins it almost every time', () => {
    for (let day = 1; day <= 200; day++) {
      if (tierForDay(day) !== 'easy') continue;
      const map = generateMap(day);
      let smart = 0;
      let nearest = 0;
      for (let u = 0; u < 8; u++) {
        if (play(map, 'smart', `e${u}`).status === 'won') smart++;
        if (play(map, 'nearest', `e${u}`).status === 'won') nearest++;
      }
      assert.ok(
        Math.max(smart, nearest) >= 6,
        `easy day #${day}: smart ${smart}/8, nearest ${nearest}/8`
      );
    }
  });

  it('the tier settings are ordered from easy to hard', () => {
    assert.ok(TIER_RULES.easy.maxDist < TIER_RULES.normal.minDist);
    assert.ok(TIER_RULES.normal.maxDist <= TIER_RULES.hard.minDist);
  });
});
