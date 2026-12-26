import assert from 'node:assert/strict';
import { PenSim, TUNE } from '../src/sim.js';
import { plan, shoot, settle } from '../src/ai.js';

export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Whole rounds of rival against a steady, average player.
export const player = { aimError: 0.08, powerError: 0.09, favourite: null };
const run = (gen) => { let r; do r = gen.next(); while (!r.done); return r.value; };
export function duel(mine, theirs, kinds, rounds, rng) {
  const sim = new PenSim(kinds), planner = new PenSim(kinds);
  let wins = 0, turns = 0, played = 0;
  for (let i = 0; played < rounds; i++) {
    let turn = i % 2 ? 'me' : 'rival', off;
    sim.reset(TUNE.spread, rng);
    for (let n = 0; ; n++) {
      assert.ok(n < 60, 'a round went on forever');
      const poses = { me: sim.pose('me'), rival: sim.pose('rival') };
      shoot(sim, turn, run(plan(planner, poses, turn, turn === 'me' ? mine : theirs, n ? 1 : TUNE.openingCap, rng)));
      settle(sim); turns++;
      off = { me: sim.fallen('me'), rival: sim.fallen('rival') };
      if (off.me || off.rival) break;
      turn = turn === 'me' ? 'rival' : 'me';
    }
    if (off.me && off.rival) continue;
    played++; wins += off.rival;
  }
  sim.dispose(); planner.dispose();
  return { win: wins / rounds, turns: turns / rounds };
}
