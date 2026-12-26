// Simulates flicks and checks the feel rules. Run: npm test
import assert from 'node:assert/strict';
import { PenSim, initPhysics, pullPower, TUNE, DESK, PENS } from '../src/sim.js';

await initPhysics();
const sim = new PenSim();

function play(power, angle = 0, grabX = 0) {
  sim.reset();
  const pull = TUNE.minPull + power * (TUNE.maxPull - TUNE.minPull);
  sim.flick('me', Math.sin(angle) * pull, Math.cos(angle) * pull, { x: grabX, z: 0 });
  let highest = 0, hit = 0, ticks = 0;
  do {
    hit = Math.max(hit, sim.step());
    for (const body of Object.values(sim.pens)) {
      const p = body.translation();
      if (Math.abs(p.x) < DESK.halfX && Math.abs(p.z) < DESK.halfZ) highest = Math.max(highest, p.y);
    }
  } while (++ticks < 1200 && !(ticks > 5 && sim.settled()));
  return {
    highest, hit, ticks,
    meZ: sim.pens.me.translation().z, rivalZ: sim.pens.rival.translation().z,
    meOff: sim.fallen('me'), rivalOff: sim.fallen('rival'),
  };
}

// Tiny drags cancel.
assert.equal(pullPower(TUNE.minPull * 0.9), 0);
sim.reset();
assert.equal(sim.flick('me', 0, 0.05, { x: 0, z: 0 }), null);

// Soft, medium and hard are different shots.
const soft = play(0.15), medium = play(0.55), hard = play(0.78), wild = play(1);
assert.ok(soft.hit === 0 && !soft.meOff, 'soft flick only nudges your own pen');
assert.ok(medium.hit > 0 && medium.rivalZ < -1.3 && !medium.rivalOff, 'medium flick shoves the rival but not off');
assert.ok(hard.rivalOff && !hard.meOff, 'hard flick knocks the rival off and keeps your pen on');
assert.ok(wild.rivalOff && wild.meOff, 'a full-power flick takes both pens off');

// Off-centre grabs spin the pen, in opposite directions for opposite ends.
sim.reset(); const left = sim.flick('me', 0, 1, { x: -0.6, z: 0 }).spin;
sim.reset(); const right = sim.flick('me', 0, 1, { x: 0.6, z: 0 }).spin;
assert.ok(Math.abs(left) > 1 && Math.abs(left + right) < 1e-9);

// Across every kind of shot: no hopping over, always settles, varied results.
const tally = {};
for (let p = 0.1; p <= 1.001; p += 0.1)
  for (const angle of [-0.5, -0.25, 0, 0.25, 0.5])
    for (const grab of [-0.7, -0.35, 0, 0.35, 0.7]) {
      const r = play(p, angle, grab), shot = `power ${p.toFixed(1)} angle ${angle} grab ${grab}`;
      assert.ok(r.highest < PENS.ball.r * 2.5, `${shot}: a pen hopped to ${r.highest.toFixed(2)}`);
      assert.ok(r.ticks < 1200, `${shot}: never settled`);
      const key = r.rivalOff ? (r.meOff ? 'both off' : 'rival off') : r.meOff ? 'you off' : 'both stay';
      tally[key] = (tally[key] ?? 0) + 1;
    }
console.log('250 flicks:', tally);
assert.equal(Object.keys(tally).length, 4, 'all four outcomes should be possible');
console.log('flick ok');
