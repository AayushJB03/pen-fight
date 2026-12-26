// No pen should be a must-pick.
import assert from 'node:assert/strict';
import { initPhysics } from '../src/sim.js';
import { seeded, player, duel } from './helpers.mjs';

await initPhysics();
for (const [me, rival] of [['ball', 'ball'], ['metal', 'ball'], ['marker', 'ball'], ['marker', 'metal']]) {
  const r = duel(player, player, { me, rival }, 40, seeded(11));
  console.log(`${me} wins ${Math.round(r.win * 100)}% against ${rival}`);
  assert.ok(r.win > 0.27 && r.win < 0.73, `${me} v ${rival} is unbalanced`);
}
