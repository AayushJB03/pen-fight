// Match rules and teacher fairness.
import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
import { Teacher } from '../src/teacher.js';
import { RIVALS } from '../src/rivals.js';
import { seeded } from './helpers.mjs';

// Rules.
let m = new Match();
assert.equal(m.flicked({ me: false, rival: false }).type, 'next');
assert.equal(m.turn, 'rival');
assert.equal(m.opening, false);
assert.equal(m.flicked({ me: true, rival: true }).type, 'replay');
assert.deepEqual(m.score, { me: 0, rival: 0 });
assert.deepEqual(m.flicked({ me: false, rival: true }), { type: 'round', winner: 'me' });
m.startRound();
assert.equal(m.opening, true);
assert.equal(m.turn, 'rival', 'the other player starts the next round');
assert.deepEqual(m.caught('rival'), { type: 'match', winner: 'me' });
assert.equal(m.winner, 'me');

// The teacher never watches without the full warning first.
for (const { name, pace } of RIVALS) {
  const teacher = new Teacher(pace, seeded(1));
  let listened = 0, watched = 0, before = teacher.state;
  for (let i = 0; i < 60 * 600; i++) {
    const changed = teacher.update(1 / 60);
    if (changed === 'watching') { watched++; assert.equal(before, 'listening'); assert.ok(listened >= pace.warn - 1e-6, `${name}: short warning`); }
    listened = teacher.state === 'listening' ? listened + 1 / 60 : 0;
    before = teacher.state;
  }
  assert.ok(watched > 50, `${name}: teacher hardly ever looks`);
}
