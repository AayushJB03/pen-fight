// Do the classmates get harder?
import assert from 'node:assert/strict';
import { initPhysics } from '../src/sim.js';
import { RIVALS } from '../src/rivals.js';
import { seeded, player, duel } from './helpers.mjs';

await initPhysics();
const wins = RIVALS.map((rival) => {
  const r = duel(player, rival, { me: 'ball', rival: rival.pen }, 30, seeded(7));
  console.log(`${rival.name.padEnd(13)} average player wins ${Math.round(r.win * 100)}% of rounds, ${r.turns.toFixed(1)} flicks a round`);
  return r.win;
});
assert.ok(wins[0] > 0.6, 'the first classmate should be beatable');
assert.ok(wins[4] > 0.2 && wins[4] < wins[0] - 0.15, 'the last should be clearly harder, but possible');
