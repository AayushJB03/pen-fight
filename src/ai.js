// The rival imagines a set of flicks in a private copy of the desk, picks the best,
// then gets it slightly wrong according to how good that classmate is.
import { DESK, pullFor, other } from './sim.js';

const nearEdge = ({ x, z }) => Math.max(Math.abs(x) / DESK.halfX, Math.abs(z) / DESK.halfZ);
const gauss = (rng) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

export function shoot(sim, who, { angle, power, along }) {
  const pull = pullFor(power);
  return sim.flick(who, -Math.cos(angle) * pull, -Math.sin(angle) * pull, sim.grabPoint(who, along));
}

export function settle(sim) {
  let ticks = 0;
  do sim.step(); while (++ticks < 960 && !(ticks > 5 && sim.settled()));
}

// A generator so the game can spread the thinking over several frames.
export function* plan(planner, poses, who, rival, cap = 1, rng = Math.random) {
  const foe = other(who), from = poses[who], to = poses[foe];
  const straight = Math.atan2(to.z - from.z, to.x - from.x);
  let best = null;
  for (const lean of [0, -0.14, 0.14])
    for (const along of [0, -0.35, 0.35])
      for (const power of [0.4, 0.55, 0.68, 0.8, 0.93]) {
        if (power > cap) continue;
        planner.place('me', poses.me);
        planner.place('rival', poses.rival);
        const shot = { angle: straight + lean, power, along };
        shoot(planner, who, shot);
        settle(planner);
        const lost = planner.fallen(who), won = planner.fallen(foe);
        let score = won && lost ? -15 : won ? 100 : lost ? -100
          : 30 * nearEdge(planner.pose(foe)) - 18 * nearEdge(planner.pose(who));
        if (rival.favourite !== null) score -= Math.abs(power - Math.min(cap, rival.favourite)) * 160;
        if (!best || score > best.score) best = { ...shot, score };
        yield null;
      }
  return {
    angle: best.angle + gauss(rng) * rival.aimError,
    power: clamp(best.power + gauss(rng) * rival.powerError, 0.05, cap),
    along: best.along,
  };
}
