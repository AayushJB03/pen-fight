import './style.css';
import * as THREE from 'three';
import { PenSim, initPhysics, pullPower, pullFor, other, TUNE, DESK, PENS, STEP } from './sim.js';
import { Match } from './match.js';
import { Teacher } from './teacher.js';
import { RIVALS, TWO_PLAYER_PACE } from './rivals.js';
import { plan, shoot } from './ai.js';
import { createScene } from './scene.js';
import { play, slide, unlockAudio, setMuted } from './sound.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const CHARGE = 0.85;    // seconds of holding to reach full power: strong flicks are riskier
const TURN_TIME = 12;   // seconds to flick, not counting while the teacher watches
const PEN_CARDS = {
  ball: ['Glide-O Fine', 'Slides far and fast'],
  metal: ["Papa's Steel Pen", 'Heavy, hits hard, slower flick'],
  marker: ['Jumbo Marker', 'Short and grippy, tough to push off'],
};

// ---------- saved progress ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const save = { beaten: 0, pen: 'ball', sound: true, motion: !calm, taught: false };
try {
  const old = JSON.parse(localStorage.getItem('pen-fight') ?? '{}');
  if (Number.isInteger(old.beaten)) save.beaten = Math.max(0, Math.min(RIVALS.length, old.beaten));
  if (Object.hasOwn(PENS, old.pen)) save.pen = old.pen;
  for (const key of ['sound', 'motion', 'taught']) if (typeof old[key] === 'boolean') save[key] = old[key];
} catch { /* damaged save: start fresh */ }
function store() {
  try { localStorage.setItem('pen-fight', JSON.stringify(save)); } catch { /* private mode: play on without saving */ }
}

// ---------- game state ----------
// phase: menu | ready (someone may flick) | moving | break (between rounds)
let scene, sim, planner, match, teacher = new Teacher(RIVALS[0].pace);
let phase = 'menu', paused = false, rival = null, rivalIndex = 0;
let hold = null;        // { who, along, pull: {x, z}, held, id } while a pen is being held
let keys = { angle: 0, along: 0, shown: false };
let brain = null;       // the rival's turn: { thinking, shot, wait }
let turnLeft = TURN_TIME, breakLeft = 0, afterBreak = null, moveTime = 0;
let slowmo = 0, freeze = 0, dropping = null, seized = null, angry = false;
const views = {};

const human = (who) => who === 'me' || !rival;
const nameOf = (who) => (rival ? (who === 'me' ? 'You' : rival.name) : who === 'me' ? 'Blue' : 'Red');
const capNow = () => (match.opening ? TUNE.openingCap : 1);

function text(id, value) { if ($(id).textContent !== value) $(id).textContent = value; }
function say(value) { text('msg', value); }

// Between rounds nobody can be caught, so the teacher shows as writing.
const teacherLooks = () => (angry ? 'watching' : phase === 'break' ? 'writing' : teacher.state);

function showTeacher() {
  const state = teacherLooks();
  text('teacher', angry ? 'CAUGHT!' : { writing: 'Teacher is writing', listening: 'Chalk stopped!', watching: 'Teacher is looking!' }[state]);
  $('teacher').className = state;
  $('alarm').className = phase === 'menu' || paused ? '' : state;
}
function showScore() {
  text('nameMe', nameOf('me')); text('nameRival', nameOf('rival'));
  const marks = (n) => '✓'.repeat(n) + '·'.repeat(match.target - n);
  text('talliesMe', marks(match.score.me)); text('talliesRival', marks(match.score.rival));
  $('score').children[0].classList.toggle('turn', match.turn === 'me');
  $('score').children[1].classList.toggle('turn', match.turn === 'rival');
}

// ---------- match flow ----------
function startMatch(index) {
  unlockAudio();
  rivalIndex = index;
  rival = index === null ? null : RIVALS[index];
  // Two players both use the chosen pen, so neither has an edge.
  const kinds = { me: save.pen, rival: rival ? rival.pen : save.pen };
  sim?.dispose(); planner?.dispose();
  sim = new PenSim(kinds);
  planner = new PenSim(kinds);
  scene.setPens(kinds);
  for (const who of ['me', 'rival']) views[who].mesh = scene.pens[who];
  match = new Match();
  teacher = new Teacher(rival ? rival.pace : TWO_PLAYER_PACE);
  $('menu').hidden = $('card').hidden = true;
  $('hud').hidden = $('msg').hidden = false;
  paused = false;
  play('bell', 0.7);
  startRound();
  canvas.focus({ preventScroll: true });
}

function startRound() {
  match.startRound();
  if (seized) scene.pens[seized.who].scale.setScalar(1);
  seized = dropping = null; angry = false; slowmo = freeze = 0;
  sim.reset(TUNE.spread);
  snapshot(); snapshot();
  if (teacher.state !== 'writing') teacher.enter('writing');
  startTurn();
}

function startTurn() {
  phase = 'ready';
  hold = null; brain = null; turnLeft = TURN_TIME;
  keys = { angle: 0, along: 0, shown: false };
  showScore();
  if (!human(match.turn)) {
    const poses = { me: sim.pose('me'), rival: sim.pose('rival') };
    brain = { thinking: plan(planner, poses, 'rival', rival, capNow()), shot: null, wait: 0.5 + Math.random() * 0.6 };
    say(match.opening ? `${rival.name}: "${rival.line}"` : `${rival.name}'s turn`);
  } else if (rival && !save.taught) say('Drag back from your blue pen, then let go');
  else if (match.opening) say(`${rival ? 'You go' : `${nameOf(match.turn)} goes`} first. Opening flicks are gentle`);
  else say(rival ? 'Your turn' : `${nameOf(match.turn)}'s turn`);
}

function flicked(who) {
  phase = 'moving'; moveTime = 0; hold = null; brain = null;
  if (who === 'me' && !save.taught) { save.taught = true; store(); }
  say('');
  play('flick');
}

function rest(seconds, then) { phase = 'break'; breakLeft = seconds; afterBreak = then; }

function settled() {
  dropping = null;
  const off = { me: sim.fallen('me'), rival: sim.fallen('rival') };
  conclude(match.flicked(off), off.me && off.rival ? 'Both pens fell! Play it again' : off.me || off.rival
    ? (rival ? (off.rival ? `${rival.name}'s pen is down!` : 'Your pen fell off!') : `${nameOf(off.me ? 'me' : 'rival')}'s pen is down!`) : '');
}

function conclude(result, message) {
  if (result.type === 'next') return startTurn();
  showScore();
  say(message);
  if (result.winner) play(rival && result.winner === 'rival' ? 'groan' : 'cheer');
  rest(result.type === 'replay' ? 1.5 : 2.1, result.type === 'match' ? endMatch : startRound);
}

function caught(who) {
  hold = null; brain = null; angry = true;
  seized = { who, t: 0, from: scene.pens[who].position.clone() };
  play('caught');
  scene.shake(0.6);
  slowmo = 0;
  showTeacher();
  conclude(match.caught(who), rival ? (who === 'me' ? 'Caught! Your pen is confiscated' : `${rival.name} got caught!`) : `${nameOf(who)} got caught!`);
}

function endMatch() {
  phase = 'break'; breakLeft = Infinity;
  play('bell', 1.4);
  const won = match.winner === 'me', final = `${Math.max(...Object.values(match.score))}–${Math.min(...Object.values(match.score))}`;
  if (!rival) return card(`${nameOf(match.winner)} wins ${final}`, '<p>Same bench tomorrow?</p>', [['Rematch', () => startMatch(null)], ['Menu', openMenu]]);
  if (!won) return card(`${rival.name} wins ${final}`, '<p>Lunch break is long. Go again?</p>', [['Rematch', () => startMatch(rivalIndex)], ['Menu', openMenu]]);
  const first = rivalIndex >= save.beaten;
  save.beaten = Math.max(save.beaten, rivalIndex + 1);
  store();
  if (rivalIndex === RIVALS.length - 1) {
    return card('Legend of the last bench', `<p>You beat ${rival.name} ${final}${first ? ' and the whole class' : ''}. The good seat is yours.</p>`, [['Play again', () => startMatch(rivalIndex)], ['Menu', openMenu]]);
  }
  const next = RIVALS[rivalIndex + 1];
  card(`You beat ${rival.name} ${final}`, `<p>${next.name} slides into the next seat: "${next.line}"</p>`, [[`Play ${next.name}`, () => startMatch(rivalIndex + 1)], ['Rematch', () => startMatch(rivalIndex)], ['Menu', openMenu]]);
}

// ---------- pages ----------
let cardClose = null;
function card(title, body, buttons, close = null) {
  cardClose = close;
  hold = null;
  $('msg').hidden = $('clock').hidden = true;
  $('cardTitle').textContent = title;
  $('cardBody').innerHTML = body; // only ever our own fixed text
  $('cardButtons').replaceChildren(...buttons.map(([label, action], i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (!i) button.className = 'go';
    button.onclick = () => { unlockAudio(); play('tap'); action(); };
    return button;
  }));
  $('card').hidden = false;
  $('cardButtons').firstChild.focus();
}

const HELP = `<ol>
<li>Drag back from your pen and let go to flick it. Hold longer for more power.</li>
<li>Knock their pen off the desk. If yours falls, you lose the round.</li>
<li>Grab near an end to spin it.</li>
<li>When the chalk stops, the teacher may turn. Let go, or drag back to the pen to cancel. Get caught holding it and it's confiscated.</li>
<li>First to 2 rounds wins.</li></ol>
<p>Keyboard: ← → aim, ↑ ↓ pick the spot, hold Space and let go.</p>`;

function pause() {
  if (phase === 'menu' || paused || !$('card').hidden) return;
  paused = true;
  slide(0);
  showTeacher();
  card('Paused', '', [
    ['Keep playing', resume],
    [save.sound ? 'Sound: on' : 'Sound: off', () => { toggleSound(); $('card').hidden = true; paused = false; pause(); }],
    ['Menu', openMenu],
  ], resume);
}
function resume() {
  $('card').hidden = true;
  $('msg').hidden = false;
  paused = false;
  cardClose = null;
  canvas.focus({ preventScroll: true });
}

function toggleSound() { save.sound = !save.sound; setMuted(!save.sound); store(); }

function openMenu() {
  phase = 'menu'; paused = false; angry = false; hold = null; brain = null; seized = dropping = null; rival = RIVALS[0];
  cardClose = null;
  $('card').hidden = $('hud').hidden = $('msg').hidden = $('clock').hidden = true;
  sim.reset(0.5); snapshot(); snapshot();
  drawMenu();
  $('menu').hidden = false;
  $('menu').scrollTop = 0;
  showTeacher();
  $('start').focus({ preventScroll: true });
}

function drawMenu() {
  const next = Math.min(save.beaten, RIVALS.length - 1);
  $('start').textContent = `Play ${RIVALS[next].name}`;
  $('start').onclick = () => startMatch(next);
  $('ladder').replaceChildren(...RIVALS.map((r, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = i > save.beaten;
    button.innerHTML = `<b>${r.name}</b><span class="state">${i < save.beaten ? 'Beaten ✓' : i > save.beaten ? 'Locked' : 'Up next'}</span><small>${i > save.beaten ? `Beat ${RIVALS[i - 1].name} first` : r.line}</small>`;
    button.onclick = () => startMatch(i);
    return button;
  }));
  $('cases').replaceChildren(...Object.entries(PEN_CARDS).map(([kind, [name, about]]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(save.pen === kind));
    button.innerHTML = `<b>${name}</b><small>${about}</small>`;
    button.onclick = () => {
      save.pen = kind; store(); unlockAudio(); play('tap');
      scene.setPens({ me: kind, rival: 'ball' });
      for (const who of ['me', 'rival']) views[who].mesh = scene.pens[who];
      for (const each of $('cases').children) each.setAttribute('aria-checked', String(each === button));
    };
    return button;
  }));
  text('sound', `Sound: ${save.sound ? 'on' : 'off'}`);
  text('motion', `Camera shake: ${save.motion ? 'on' : 'off'}`);
}
$('two').onclick = () => startMatch(null);
$('how').onclick = () => { $('menu').hidden = true; card('How to play', HELP, [['Got it', openMenu]], openMenu); };
$('sound').onclick = () => { unlockAudio(); toggleSound(); drawMenu(); };
$('motion').onclick = () => { save.motion = !save.motion; store(); drawMenu(); };
$('pause').onclick = pause;

// ---------- picking up and flicking ----------
const ray = new THREE.Raycaster(), deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function deskPoint(event) {
  const ndc = new THREE.Vector2((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
  ray.setFromCamera(ndc, scene.camera);
  return ray.ray.intersectPlane(deskPlane, new THREE.Vector3());
}
function mayHold() {
  if (phase !== 'ready' || paused || hold || !human(match.turn)) return false;
  if (teacher.state !== 'watching') return true;
  say('Hands off! Wait for the teacher to turn');
  return false;
}
const reach = (h) => Math.min(Math.hypot(h.pull.x, h.pull.z), pullFor(Math.min(capNow(), h.held / CHARGE)));

function release() {
  const h = hold, full = Math.hypot(h.pull.x, h.pull.z), scale = full ? reach(h) / full : 0;
  hold = null;
  if (sim.flick(h.who, h.pull.x * scale, h.pull.z * scale, sim.grabPoint(h.who, h.along))) flicked(h.who);
}

canvas.addEventListener('pointerdown', (event) => {
  if (!scene || !match || phase === 'menu' || event.button !== 0) return;
  unlockAudio();
  const who = match.turn, at = deskPoint(event);
  if (!at || !human(who)) return;
  const { x, z, yaw } = sim.pose(who), dx = at.x - x, dz = at.z - z, { half } = PENS[save.pen];
  const along = Math.max(-half, Math.min(half, dx * Math.cos(yaw) - dz * Math.sin(yaw)));
  const miss = Math.hypot(dx - Math.cos(yaw) * along, dz + Math.sin(yaw) * along);
  if (miss > (event.pointerType === 'touch' ? 0.75 : 0.45) || !mayHold()) return;
  canvas.setPointerCapture(event.pointerId);
  hold = { who, along, pull: { x: 0, z: 0 }, held: 0, id: event.pointerId, from: at };
});
canvas.addEventListener('pointermove', (event) => {
  if (hold?.id !== event.pointerId) return;
  const at = deskPoint(event);
  if (!at) return;
  const pull = at.sub(hold.from).setY(0).clampLength(0, TUNE.maxPull);
  hold.pull = { x: pull.x, z: pull.z };
});
canvas.addEventListener('pointerup', (event) => { if (hold?.id === event.pointerId) release(); });
canvas.addEventListener('pointercancel', (event) => { if (hold?.id === event.pointerId) hold = null; });
addEventListener('blur', () => { if (human(match?.turn ?? 'me')) hold = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

const down = new Set();
function keyAngle() { // 0 aims straight at the other pen
  const a = sim.pose(match.turn), b = sim.pose(other(match.turn));
  return Math.atan2(b.z - a.z, b.x - a.x) + keys.angle;
}
addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { if (cardClose) cardClose(); else pause(); return; }
  if (phase === 'menu' || paused || document.activeElement !== canvas) return;
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) return;
  event.preventDefault();
  unlockAudio();
  down.add(event.key);
  if (event.key === ' ' && !event.repeat && mayHold()) hold = { who: match.turn, along: keys.along, pull: { x: 0, z: 0 }, held: 0, id: 'key' };
  keys.shown = true;
});
addEventListener('keyup', (event) => {
  down.delete(event.key);
  if (event.key === ' ' && hold?.id === 'key') release();
});
function steer(dt) {
  if (phase !== 'ready' || !human(match.turn)) return;
  const turnBy = (down.has('ArrowRight') - down.has('ArrowLeft')) * (match.turn === 'me' ? 1 : -1);
  keys.angle += turnBy * dt * 0.9;
  const { half } = sim.specs[match.turn];
  if (!hold) keys.along = Math.max(-half, Math.min(half, keys.along + (down.has('ArrowUp') - down.has('ArrowDown')) * dt * 0.9));
  if (hold?.id === 'key') {
    const angle = keyAngle();
    hold.pull = { x: -Math.cos(angle) * TUNE.maxPull, z: -Math.sin(angle) * TUNE.maxPull };
  }
}

function aimNow() {
  if (phase !== 'ready') return null;
  const who = hold?.who ?? match.turn;
  if (!hold && !(keys.shown && human(who))) return null;
  const p = sim.pose(who), grab = sim.grabPoint(who, hold ? hold.along : keys.along);
  const at = { x: p.x + grab.x, z: p.z + grab.z };
  if (!hold) return { ...at, angle: keyAngle(), power: 0.001 };
  return { ...at, angle: Math.atan2(-hold.pull.z, -hold.pull.x), power: pullPower(reach(hold)) };
}

// ---------- the rival's turn ----------
function rivalTurn(dt) {
  if (!brain.shot) {
    // Think for a few milliseconds a frame, so slower phones stay smooth.
    for (const start = performance.now(); performance.now() - start < 4;) {
      const step = brain.thinking.next();
      if (step.done) { brain.shot = step.value; break; }
    }
    return;
  }
  if (hold) {
    // Each classmate decides once, when the chalk stops, whether to be sensible.
    if (teacher.state === 'listening' && brain.brave === undefined) {
      brain.brave = Math.random() < rival.careless;
      if (!brain.brave) { hold = null; brain.wait = 0.4; return; }
    }
    if (hold.held >= brain.until) {
      hold = null;
      if (shoot(sim, 'rival', brain.shot)) flicked('rival');
    }
    return;
  }
  const dares = teacher.state === 'writing' || (teacher.state === 'listening' && rival.careless > 0.6);
  if (!dares || (brain.wait -= dt) > 0) return;
  const { angle, power, along } = brain.shot, pull = pullFor(power);
  hold = { who: 'rival', along, pull: { x: -Math.cos(angle) * pull, z: -Math.sin(angle) * pull }, held: 0, id: 'rival' };
  brain.until = power * CHARGE + 0.25 + Math.random() * 0.5;
  brain.brave = undefined;
}

// ---------- each frame ----------
function snapshot() {
  for (const [who, view] of Object.entries(views)) {
    view.fromP.copy(view.toP); view.fromQ.copy(view.toQ);
    view.toP.copy(sim.pens[who].translation()); view.toQ.copy(sim.pens[who].rotation());
  }
}
const landed = { me: false, rival: false };
const midpoint = new THREE.Vector3(), palm = new THREE.Vector3();

function physicsTick() {
  const hit = sim.step();
  if (hit > 0.6) {
    const strength = Math.min(1, hit / TUNE.maxSpeed);
    play('clack', strength);
    midpoint.copy(sim.pens.me.translation()).add(palm.copy(sim.pens.rival.translation())).multiplyScalar(0.5).setY(0.15);
    if (strength > 0.25) {
      scene.burst(midpoint, Math.round(strength * 16), [0x1f45c4, 0xc9202b, 0xf3f0e6]);
      scene.shake(strength * 0.55);
      if (save.motion) freeze = 0.03 + strength * 0.06;
    }
  }
  snapshot();
  for (const who of ['me', 'rival']) {
    const p = sim.pens[who].translation();
    if (p.y > -0.5) landed[who] = false;
    else if (p.y < DESK.floorY + 0.4 && !landed[who]) { landed[who] = true; play('floor'); }
    // The moment a pen starts to go over the edge.
    if (phase === 'moving' && !dropping && p.y < 0.02 && p.y > -1 && (Math.abs(p.x) > DESK.halfX * 0.97 || Math.abs(p.z) > DESK.halfZ * 0.97)) {
      dropping = who;
      if (save.motion) slowmo = 0.75;
    }
  }
}

let last = 0, owed = 0;
function tick(now) {
  const real = Math.min((now - last) / 1000, 0.1);
  last = now;
  scene.watchSpeed(real);
  if (paused) return scene.render();

  const tapped = scene.moveTeacher(real, teacherLooks(), angry);
  if (tapped && phase !== 'menu' && !document.hidden) play('chalk');

  if (phase !== 'break') {
    const changed = teacher.update(real);
    if (changed === 'listening' && phase !== 'menu') play('listen');
    if (changed === 'writing' && phase === 'ready' && human(match.turn)) say(rival ? 'Your turn' : `${nameOf(match.turn)}'s turn`);
  }
  showTeacher();

  if (phase === 'ready') {
    if (hold && teacher.state === 'watching') caught(hold.who);
    else {
      if (hold) hold.held += real;
      steer(real);
      if (brain) rivalTurn(real);
      else if (teacher.state !== 'watching' && (turnLeft -= real) <= 0) {
        hold = null;
        play('tap');
        match.skip();
        startTurn();
      }
    }
  } else if (phase === 'break' && (breakLeft -= real) <= 0) afterBreak();

  freeze = Math.max(0, freeze - real);
  slowmo = Math.max(0, slowmo - real);
  owed += real * (freeze > 0 ? 0.03 : slowmo > 0 ? 0.22 : 1);
  for (; owed >= STEP; owed -= STEP) {
    physicsTick();
    if (phase === 'moving') {
      moveTime += STEP;
      if (moveTime > 0.05 && (sim.settled() || moveTime > 7)) settled();
    }
  }
  const v = phase === 'moving' ? Math.max(...['me', 'rival'].map((who) => {
    const s = sim.pens[who].linvel();
    return sim.pens[who].translation().y > 0 ? Math.hypot(s.x, s.z) : 0;
  })) : 0;
  slide(v > 0.3 ? 0.04 + v * 0.016 : 0);

  for (const { mesh, fromP, toP, fromQ, toQ } of Object.values(views)) {
    mesh.position.lerpVectors(fromP, toP, owed / STEP);
    mesh.quaternion.slerpQuaternions(fromQ, toQ, owed / STEP);
  }
  if (seized) { // straight into the teacher's hand
    seized.t = Math.min(1, seized.t + real * 1.7);
    const mesh = scene.pens[seized.who], ease = 1 - (1 - seized.t) ** 3;
    scene.teacher.updateWorldMatrix(true, true);
    mesh.position.lerpVectors(seized.from, scene.hand(palm), ease);
    mesh.position.y += Math.sin(ease * Math.PI) * 4;
    mesh.rotation.set(ease * 9, ease * 7, 1.2);
    mesh.scale.setScalar(1 + ease * 1.6);
  }

  const showClock = phase === 'ready' && human(match.turn) && turnLeft < 6;
  $('clock').hidden = !showClock;
  if (showClock) $('clock').firstElementChild.style.transform = `scaleX(${turnLeft / 6})`;
  scene.drawArrow(phase === 'menu' ? null : aimNow());
  scene.moveFlecks(real);
  scene.moveCamera(real, dropping ? views[dropping].mesh.position : null, save.motion ? 1 : 0);
  scene.render();
}

try {
  await Promise.all([initPhysics(), document.fonts.load('700 40px Kalam'), document.fonts.load('400 40px Kalam')]);
  scene = createScene(canvas);
  sim = new PenSim();
  scene.setPens({ me: save.pen, rival: 'ball' });
  for (const who of ['me', 'rival']) views[who] = { mesh: scene.pens[who], fromP: new THREE.Vector3(), toP: new THREE.Vector3(), fromQ: new THREE.Quaternion(), toQ: new THREE.Quaternion() };
  setMuted(!save.sound);
  openMenu();
  if (import.meta.env.DEV) window.game = { scene, save, get sim() { return sim; }, get match() { return match; }, get teacher() { return teacher; }, state: () => ({ phase, hold, brain, paused, turnLeft, dropping, owed }) };
  scene.render();
  $('loading').remove();
  requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); tick(now); });
} catch (error) {
  console.error(error);
  $('loading').textContent = 'The game could not start. It needs WebGL: try updating your browser, or reload.';
}
