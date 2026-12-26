// Pen physics and flick rules. No graphics in here, so Node can test it.
import RAPIER from '@dimforge/rapier3d-compat';

// 1 unit = 10 cm. These are the feel knobs.
export const TUNE = {
  gravity: 30,        // stronger than life-size, or falls look floaty at this scale
  friction: 0.35,     // pen on desk: higher = flicks stop sooner
  bounce: 0.9,        // pen on pen
  spinDamping: 1.2,
  minPull: 0.15,      // shorter drags cancel the flick
  maxPull: 1.6,
  minSpeed: 3,
  maxSpeed: 14,
  openingCap: 0.6,    // each round's first flick is gentler, or going first wins 85% of the time
  spread: 0.9,        // how scattered the pens start
  curve: 1.3,        // >1 gives finer control of soft flicks
  spin: 0.6,          // how much an off-centre grab spins the pen
  maxSpin: 16,
};
export const DESK = { halfX: 2.9, halfZ: 2.2, thick: 0.12, floorY: -6 };
// Same trade-offs as real pens: light ones fly further, heavy ones are hard to shift.
export const PENS = {
  ball: { half: 0.75, r: 0.07, mass: 0.95, friction: 0.34, speed: 1.05 },
  metal: { half: 0.72, r: 0.075, mass: 1.1, friction: 0.38, speed: 0.95 },
  marker: { half: 0.62, r: 0.11, mass: 1.02, friction: 0.43, speed: 1.0 },
};
export const STEP = 1 / 120;
export const START_Z = { me: 1.2, rival: -1.2 };
export const other = (who) => (who === 'me' ? 'rival' : 'me');

// Pens rest on the desk with a thin collider, but hit each other with a tall
// invisible one, so a fast pen can't ride up and hop over its rival.
const groups = (member, filter) => (member << 16) | filter;
const SURFACE = groups(1, 2), BODY = groups(2, 1), BUMPER = groups(4, 4);

export const initPhysics = () => RAPIER.init();

export function pullPower(pull) {
  if (pull < TUNE.minPull) return 0;
  return Math.min(1, (pull - TUNE.minPull) / (TUNE.maxPull - TUNE.minPull)) || 0.001;
}

export const pullFor = (power) => TUNE.minPull + power * (TUNE.maxPull - TUNE.minPull);

export function flickVelocity(pullX, pullZ, grab, spec = PENS.ball) {
  const pull = Math.hypot(pullX, pullZ);
  const power = pullPower(pull);
  if (!power) return null;
  const speed = (TUNE.minSpeed + (TUNE.maxSpeed - TUNE.minSpeed) * power ** TUNE.curve) * spec.speed;
  const x = (-pullX / pull) * speed, z = (-pullZ / pull) * speed;
  const spin = (grab.z * x - grab.x * z) * TUNE.spin; // r × v, about the vertical
  return { x, z, spin: Math.max(-TUNE.maxSpin, Math.min(TUNE.maxSpin, spin)), power };
}

export class PenSim {
  constructor(kinds = { me: 'ball', rival: 'ball' }) {
    this.specs = { me: PENS[kinds.me], rival: PENS[kinds.rival] };
    this.world = new RAPIER.World({ x: 0, y: -TUNE.gravity, z: 0 });
    this.world.timestep = STEP;
    this.events = new RAPIER.EventQueue(true);
    const { halfX, halfZ, thick, floorY } = DESK;
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(halfX, thick, halfZ)
      .setTranslation(0, -thick, 0).setFriction(TUNE.friction).setCollisionGroups(SURFACE));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(40, 0.5, 40)
      .setTranslation(0, floorY - 0.5, 0).setFriction(0.8).setCollisionGroups(SURFACE));
    this.pens = { me: this.#makePen(this.specs.me), rival: this.#makePen(this.specs.rival) };
    this.reset();
  }

  #makePen({ half, r, mass, friction }) {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setCcdEnabled(true).setAngularDamping(TUNE.spinDamping));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(half, r, r)
      .setMass(mass).setFriction(friction).setRestitution(0).setCollisionGroups(BODY), body);
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(half, 0.4, r)
      .setMass(0).setFriction(0.1).setRestitution(TUNE.bounce).setCollisionGroups(BUMPER)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    return body;
  }

  // spread 0 lines the pens up; higher drops them at random but mirrored, so it stays fair.
  reset(spread = 0, rng = Math.random) {
    const x = (rng() * 2 - 1) * spread, yaw = (rng() * 2 - 1) * spread * 0.7;
    this.place('me', { x, yaw });
    this.place('rival', { x: -x, yaw });
  }

  place(who, { x = 0, z = START_Z[who], yaw = 0 } = {}) {
    const body = this.pens[who];
    body.setTranslation({ x, y: this.specs[who].r, z }, true);
    body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  // Where a pen lies on the desk, flattened to what matters for aiming.
  pose(who) {
    const p = this.pens[who].translation(), q = this.pens[who].rotation();
    return { x: p.x, z: p.z, yaw: Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)) };
  }

  // The spot `along` the pen from its centre, in world directions.
  grabPoint(who, along) {
    const { yaw } = this.pose(who);
    return { x: Math.cos(yaw) * along, z: -Math.sin(yaw) * along };
  }

  dispose() { this.world.free(); this.events.free(); }

  // grab: where the pen was held, relative to its centre, in world directions.
  flick(who, pullX, pullZ, grab) {
    const v = flickVelocity(pullX, pullZ, grab, this.specs[who]);
    if (!v) return null;
    this.pens[who].setLinvel({ x: v.x, y: 0, z: v.z }, true);
    this.pens[who].setAngvel({ x: 0, y: v.spin, z: 0 }, true);
    return v;
  }

  // Advances one tick. Returns how hard the pens hit each other, or 0.
  step() {
    const a = this.pens.me.linvel(), b = this.pens.rival.linvel();
    const closing = Math.hypot(a.x - b.x, a.z - b.z);
    this.world.step(this.events);
    let hit = 0;
    this.events.drainCollisionEvents((_1, _2, started) => { if (started) hit = closing; });
    return hit;
  }

  fallen(who) { return this.pens[who].translation().y < -1; }

  settled() {
    return Object.keys(this.pens).every((who) => {
      if (this.fallen(who)) return true;
      const v = this.pens[who].linvel(), w = this.pens[who].angvel();
      return Math.hypot(v.x, v.y, v.z) < 0.05 && Math.hypot(w.x, w.y, w.z) < 0.1;
    });
  }
}
