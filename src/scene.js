// The classroom, seen from the last bench. Everything is built in code.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DESK, PENS } from './sim.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HAND = 'Kalam, "Comic Sans MS", cursive';
const BOARD = { z: -17, w: 18, h: 7.2, y: 2 };
const TEACHER_Z = -14.5;
const INK = { me: 0x1f45c4, rival: 0xc9202b };

function texture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const pen = canvas.getContext('2d');
  draw(pen, w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { map, pen };
}

// ---------- the desk, with years of scribbles ----------
function deskTop(pen, w, h) {
  pen.fillStyle = '#a8692f';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * h, sway = 4 + Math.random() * 14;
    pen.strokeStyle = `rgba(${Math.random() < 0.5 ? '70,34,10' : '214,150,84'},${0.05 + Math.random() * 0.13})`;
    pen.lineWidth = 0.8 + Math.random() * 3;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.bezierCurveTo(w * 0.3, y + sway, w * 0.6, y - sway, w, y + sway * 0.4);
    pen.stroke();
  }
  const write = (text, x, y, size, turn, color) => {
    pen.save();
    pen.translate(x * w, y * h);
    pen.rotate(turn);
    pen.fillStyle = color;
    pen.font = `700 ${size * 1.35}px ${HAND}`;
    pen.fillText(text, 0, 0);
    pen.restore();
  };
  const carved = 'rgba(58,26,6,.62)', blue = 'rgba(24,42,120,.55)', white = 'rgba(255,244,224,.5)';
  write('F L A M E S', 0.04, 0.13, 58, -0.05, blue);
  pen.strokeStyle = blue; pen.lineWidth = 5;
  pen.beginPath(); pen.moveTo(w * 0.04, h * 0.1); pen.lineTo(w * 0.18, h * 0.085); pen.stroke();
  write('LAST BENCH', 0.64, 0.94, 62, -0.03, carved);
  write('Raja 1000', 0.81, 0.12, 40, 0.06, blue);
  write('Mantri 800', 0.81, 0.19, 40, 0.06, blue);
  write('Sipahi 500', 0.81, 0.26, 40, 0.06, blue);
  write('Chor 0', 0.81, 0.33, 40, 0.06, blue);
  write('Book cricket: 47/3', 0.03, 0.93, 44, 0.04, blue);
  write('Maths = ZzZ', 0.05, 0.52, 46, -0.22, white);
  write('Exam in 2 days!!', 0.72, 0.6, 38, 0.12, white);
  // Noughts and crosses.
  pen.strokeStyle = carved; pen.lineWidth = 6; pen.lineCap = 'round';
  const s = 46, ox = w * 0.4, oy = h * 0.82;
  for (const i of [1, 2]) {
    pen.beginPath(); pen.moveTo(ox + i * s, oy); pen.lineTo(ox + i * s, oy + 3 * s);
    pen.moveTo(ox, oy + i * s); pen.lineTo(ox + 3 * s, oy + i * s); pen.stroke();
  }
  pen.font = `700 44px ${HAND}`; pen.fillStyle = carved;
  ['X', 'O', 'X', '', 'X', 'O', 'O', '', 'X'].forEach((mark, i) => pen.fillText(mark, ox + 10 + (i % 3) * s, oy + 38 + Math.floor(i / 3) * s));
}

const LESSONS = [
  ['Chapter 7: Motion', 'Force = mass x acceleration', 'Every action has an equal', 'and opposite reaction'],
  ['Friction', 'f = u x N', 'Smooth desk = less friction', 'Q. Why does a pen slide?'],
  ['Homework', 'Ex 4.2, Q 1 to 15', 'Show all steps!', 'No talking at the back'],
  ['Momentum', 'p = m x v', 'Heavy things are', 'harder to stop'],
];

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const phone = matchMedia('(pointer: coarse)').matches;
  let ratio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9dfc4);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 120);

  // Only metal gets the costly reflective material; matte things fill most of the screen.
  const mat = (color, roughness = 0.75, more) => (more?.metalness
    ? new THREE.MeshStandardMaterial({ color, roughness, ...more })
    : new THREE.MeshLambertMaterial({ color, ...more }));
  const add = (geometry, material, at, parent = scene, cast = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(at);
    mesh.castShadow = cast;
    mesh.receiveShadow = cast; // the sun only reaches our desk and the floor round it
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, material, at, parent, cast) => add(new THREE.BoxGeometry(w, h, d), material, at, parent, cast);

  // ---------- light: late-morning sun through barred windows ----------
  scene.add(new THREE.HemisphereLight(0xfff6e4, 0xa08c70, 1.75));
  const sun = new THREE.DirectionalLight(0xffe2b0, 3.1);
  sun.position.set(-8, 11, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 1536);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 32 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 5;
  scene.add(sun);
  // Unseen bars just inside the light: they only cast the window's shadow.
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const bars = new THREE.Group();
  for (let i = -3; i <= 3; i++) box(0.09, 9, 0.09, unseen, V(i * 1.7, 0, 0), bars).receiveShadow = false;
  for (const y of [-1.6, 1.9]) box(13, 0.13, 0.09, unseen, V(0, y, 0), bars).receiveShadow = false;
  bars.position.copy(sun.position).multiplyScalar(0.75);
  bars.lookAt(sun.position);
  scene.add(bars);

  // ---------- room ----------
  const floorY = DESK.floorY;
  const floor = texture(512, 512, (pen, w) => {
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
      pen.fillStyle = (x + y) % 2 ? '#a9a08c' : '#b8af9a';
      pen.fillRect(x * w / 4, y * w / 4, w / 4 - 2, w / 4 - 2);
    }
  }).map;
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
  floor.repeat.set(5, 5);
  box(60, 0.1, 60, mat(0xffffff, 0.6, { map: floor }), V(0, floorY - 0.05, -2), scene, false).receiveShadow = true;
  const cream = mat(0xf0e3bf, 0.95), green = mat(0x5f8f79, 0.8);
  for (const [w, d, x, z] of [[60, 0.4, 0, BOARD.z - 0.5], [0.4, 60, -16, 0], [0.4, 60, 16, 0]]) {
    box(w, 22, d, cream, V(x, 10, z), scene, false);
    box(w + 0.1, 7, d + 0.1, green, V(x, floorY + 3.5, z), scene, false);
  }
  const wood = mat(0x7b4a24, 0.6);
  const board = texture(1280, 540, () => {});
  box(BOARD.w + 0.7, BOARD.h + 0.7, 0.2, wood, V(0, BOARD.y, BOARD.z - 0.15), scene, false);
  add(new THREE.PlaneGeometry(BOARD.w, BOARD.h), mat(0xffffff, 0.95, { map: board.map }), V(0, BOARD.y, BOARD.z), scene, false);
  box(BOARD.w, 0.15, 0.6, wood, V(0, BOARD.y - BOARD.h / 2 - 0.3, BOARD.z + 0.2), scene, false);
  box(9, 0.6, 4.4, mat(0x8d7a5e), V(0, floorY + 0.3, TEACHER_Z), scene, false);
  for (const z of [-11, -2]) { // windows
    box(0.3, 9, 6.5, mat(0xeaf6ff, 0.4, { emissive: 0xd8efff, emissiveIntensity: 0.9 }), V(-15.8, 4.5, z), scene, false);
    for (let i = -2; i <= 2; i++) box(0.4, 9, 0.14, wood, V(-15.6, 4.5, z + i * 1.5), scene, false);
  }
  const posters = [['#f4c84a', 'KNOWLEDGE', 'IS POWER', 13.2], ['#8cc7de', 'KEEP', 'SILENCE', -13.2]];
  for (const [color, a, b, x] of posters) {
    const art = texture(256, 320, (pen, w, h) => {
      pen.fillStyle = color; pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#22302a'; pen.lineWidth = 8; pen.strokeRect(12, 12, w - 24, h - 24);
      pen.fillStyle = '#22302a'; pen.textAlign = 'center'; pen.font = `700 38px ${HAND}`;
      pen.fillText(a, w / 2, h * 0.48); pen.fillText(b, w / 2, h * 0.65);
    }).map;
    add(new THREE.PlaneGeometry(3.4, 4.2), mat(0xffffff, 0.9, { map: art }), V(x, 3, BOARD.z - 0.25), scene, false);
  }

  // ---------- our desk ----------
  const top = texture(2048, 1554, deskTop);
  const varnish = new THREE.MeshStandardMaterial({ map: top.map, roughness: 0.5 });
  const edge = mat(0x7a4820, 0.6);
  add(new THREE.BoxGeometry(DESK.halfX * 2, DESK.thick * 2, DESK.halfZ * 2), [edge, edge, varnish, edge, edge, edge], V(0, -DESK.thick, 0));
  const iron = mat(0x4c5a52, 0.5, { metalness: 0.5 });
  for (const x of [-1, 1]) for (const z of [-1, 1])
    box(0.2, -floorY, 0.2, iron, V(x * (DESK.halfX - 0.3), floorY / 2 - DESK.thick, z * (DESK.halfZ - 0.3)));

  // ---------- classmates in front ----------
  const skin = [0xc98d5f, 0xa86f45, 0xd9a273, 0x8a5a38].map((c) => mat(c, 0.7));
  const hair = mat(0x17120f, 0.6), shirt = mat(0xf4f6f8, 0.85), bench = mat(0x96602f, 0.6);
  const students = [];
  [[-8.6, -6], [8.6, -6], [-6.2, -11], [6.2, -11], [-11.4, -11], [11.4, -11]].forEach(([x, z], i) => {
    box(4.4, 0.25, 2.6, bench, V(x, -1.9, z - 2.2), scene, false);
    const body = new THREE.Group();
    body.position.set(x, -1.3, z);
    body.scale.setScalar(0.86);
    add(new THREE.CapsuleGeometry(1.15, 2.2, 6, 16), shirt, V(0, -2.2, 0), body, false).scale.z = 0.7;
    const head = new THREE.Group();
    head.position.y = 1;
    add(new THREE.SphereGeometry(0.85, 24, 16), skin[i % 4], V(0, 0, 0), head, false);
    add(new THREE.SphereGeometry(0.92, 24, 16, 0, Math.PI * 2, 0, 1.9), hair, V(0, 0.05, 0.1), head, false);
    if (i % 2) for (const side of [-1, 1]) add(new THREE.CapsuleGeometry(0.16, 0.8, 4, 10), hair, V(side * 0.85, -0.6, 0.2), head, false);
    body.add(head);
    scene.add(body);
    students.push(head);
  });

  // ---------- the teacher ----------
  const teacher = new THREE.Group();
  const cloth = mat(0x8c2f4f, 0.8), border = mat(0xe0a93b, 0.6), face = mat(0xb87b4e, 0.65);
  teacher.position.set(0, floorY + 0.6, TEACHER_Z);
  teacher.scale.setScalar(0.72);
  add(new THREE.CylinderGeometry(1.35, 1.9, 7, 28), cloth, V(0, 3.5, 0), teacher, false);
  add(new THREE.CylinderGeometry(1.91, 1.95, 0.4, 28), border, V(0, 0.2, 0), teacher, false);
  add(new THREE.CapsuleGeometry(1.35, 2.2, 8, 24), cloth, V(0, 8, 0), teacher, false).scale.z = 0.75;
  const sash = add(new THREE.TorusGeometry(1.42, 0.16, 8, 40), border, V(0, 8, 0), teacher, false);
  sash.scale.set(0.95, 1.1, 1.2); sash.rotation.set(0.1, 0, 0.75); sash.scale.z = 3;
  const head = new THREE.Group();
  head.position.y = 11.5;
  teacher.add(head);
  add(new THREE.SphereGeometry(1.15, 32, 24), face, V(0, 0, 0), head, false);
  add(new THREE.SphereGeometry(1.24, 32, 20, 0, Math.PI * 2, 0, 1.75), hair, V(0, 0.12, -0.16), head, false).rotation.x = -0.35;
  add(new THREE.SphereGeometry(0.62, 20, 16), hair, V(0, 0.35, -1.25), head, false);
  add(new THREE.SphereGeometry(0.16, 12, 10), face, V(0, -0.12, 1.16), head, false);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), black = new THREE.MeshBasicMaterial({ color: 0x120c0a });
  const brows = [];
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(0.23, 16, 12), white, V(side * 0.42, 0.12, 0.98), head, false);
    add(new THREE.SphereGeometry(0.11, 12, 10), black, V(side * 0.4, 0.08, 1.19), head, false);
    add(new THREE.TorusGeometry(0.33, 0.045, 8, 28), black, V(side * 0.42, 0.12, 1.12), head, false);
    const brow = box(0.52, 0.11, 0.1, hair, V(side * 0.42, 0.56, 1.1), head, false);
    brows.push([brow, side]);
  }
  add(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xa3122a }), V(0, 0.55, 1.05), head, false);
  const mouth = box(0.46, 0.08, 0.08, new THREE.MeshBasicMaterial({ color: 0x5b1f1c }), V(0, -0.52, 1.03), head, false);
  const arm = (side) => {
    const joint = new THREE.Group();
    joint.position.set(side * 1.5, 9, 0);
    add(new THREE.CapsuleGeometry(0.36, 2.6, 6, 14), cloth, V(0, -1.5, 0), joint, false);
    add(new THREE.CapsuleGeometry(0.25, 0.9, 6, 12), face, V(0, -3.4, 0), joint, false);
    teacher.add(joint);
    return joint;
  };
  const writingArm = arm(-1), otherArm = arm(1); // faces the board, so -1 is on our right
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 8), white, V(0, -4.2, 0), writingArm, false);
  scene.add(teacher);

  // ---------- writing on the board ----------
  const chalk = { lesson: Math.floor(Math.random() * LESSONS.length), line: 0, letter: 0, x: 0 };
  function wipe() {
    const { pen } = board;
    pen.fillStyle = '#24463a'; pen.fillRect(0, 0, 1280, 540);
    for (let i = 0; i < 26; i++) {
      pen.fillStyle = `rgba(210,230,215,${Math.random() * 0.035})`;
      pen.fillRect(Math.random() * 1100, Math.random() * 480, 200 + Math.random() * 300, 20 + Math.random() * 50);
    }
    pen.fillStyle = 'rgba(240,244,236,.75)'; pen.font = `400 32px ${HAND}`;
    pen.fillText('Date: 14/07/2008', 28, 48);
    pen.fillText('Present: 41', 1080, 48);
    chalk.line = chalk.letter = chalk.x = 0;
    board.map.needsUpdate = true;
  }
  // Writes one letter and returns true if chalk touched the board.
  function writeLetter() {
    const lines = LESSONS[chalk.lesson], text = lines[chalk.line], { pen } = board;
    pen.font = `700 ${chalk.line ? 54 : 66}px ${HAND}`;
    const letter = text[chalk.letter++];
    pen.fillStyle = chalk.line ? 'rgba(245,247,240,.92)' : 'rgba(255,226,130,.95)';
    pen.fillText(letter, 330 + chalk.x, 150 + chalk.line * 98);
    chalk.x += pen.measureText(letter).width;
    board.map.needsUpdate = true;
    if (chalk.letter >= text.length) {
      chalk.letter = chalk.x = 0;
      if (++chalk.line >= lines.length) { chalk.lesson = (chalk.lesson + 1) % LESSONS.length; chalk.done = true; }
    }
    return letter !== ' ';
  }
  let turn = Math.PI, mood = 0, nextLetter = 0, time = 0;

  // Returns true on ticks when chalk hits the board.
  function moveTeacher(dt, state, angry) {
    time += dt;
    let tapped = false;
    const writing = state === 'writing';
    if (writing && (nextLetter -= dt) <= 0) {
      if (chalk.done) { wipe(); chalk.done = false; }
      tapped = writeLetter();
      nextLetter = 0.1 + Math.random() * 0.07;
    }
    const x = ((330 + chalk.x) / 1280 - 0.5) * BOARD.w - 1.6;
    teacher.position.x += (THREE.MathUtils.clamp(x, -4.2, 4.2) - teacher.position.x) * Math.min(1, dt * (writing ? 3 : 0));
    // Listening: the head tilts back a little, so the warning can be seen as well as heard.
    const facing = state === 'watching' ? 0.0 : state === 'listening' ? Math.PI * 0.86 : Math.PI;
    turn += (facing - turn) * Math.min(1, dt * (state === 'watching' ? 14 : 7));
    teacher.rotation.y = turn;
    head.rotation.y = state === 'listening' ? -0.5 : 0;
    head.rotation.x = state === 'watching' ? 0.18 : writing ? -0.12 : 0;
    const raise = writing ? -2.35 + Math.sin(time * 19) * 0.09 - chalk.line * -0.12 : state === 'listening' ? -1.7 : angry ? -1.75 : -0.25;
    writingArm.rotation.x += (raise - writingArm.rotation.x) * Math.min(1, dt * 12);
    otherArm.rotation.z += ((state === 'watching' ? 0.75 : 0.1) - otherArm.rotation.z) * Math.min(1, dt * 10);
    mood += ((angry ? 1 : state === 'watching' ? 0.55 : 0) - mood) * Math.min(1, dt * 12);
    for (const [brow, side] of brows) brow.rotation.z = side * mood * 0.6;
    mouth.scale.y = 1 + (angry ? 3 + Math.sin(time * 30) * 2 : 0);
    students.forEach((student, i) => {
      const busy = state === 'watching';
      student.rotation.x += ((busy ? -0.5 : -0.08 + Math.sin(time * 0.9 + i * 2) * 0.05) - student.rotation.x) * Math.min(1, dt * 9);
      student.rotation.y += ((busy ? 0 : Math.sin(time * 0.5 + i * 1.7) * 0.5) - student.rotation.y) * Math.min(1, dt * 5);
    });
    return tapped;
  }

  // ---------- pens ----------
  const metal = mat(0xd4d8dc, 0.22, { metalness: 1 });
  function buildPen(kind, ink) {
    const { half: h, r } = PENS[kind], pen = new THREE.Group();
    const plastic = new THREE.MeshPhysicalMaterial({ color: ink, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const tube = (from, to, x0, x1, material, sides = 28) => {
      const mesh = add(new THREE.CylinderGeometry(to, from, x1 - x0, sides).rotateZ(-Math.PI / 2), material, V((x0 + x1) / 2, 0, 0), pen);
      return mesh;
    };
    if (kind === 'ball') {
      const clear = new THREE.MeshPhysicalMaterial({ color: 0xf3f0e6, roughness: 0.2, clearcoat: 1 });
      tube(r * 0.95, r * 0.95, -h + 0.5, h - 0.24, clear, 6);
      tube(r * 0.97, r * 0.97, -0.1, h - 0.36, plastic, 6);
      tube(r * 0.8, 0.02, h - 0.24, h - 0.04, metal);
      tube(0.02, 0.012, h - 0.04, h, metal);
      tube(r * 1.12, r * 1.12, -h + 0.04, -h + 0.58, plastic);
      tube(r * 0.8, r * 1.12, -h, -h + 0.04, plastic);
      box(0.44, 0.025, 0.05, plastic, V(-h + 0.32, r * 1.45, 0), pen);
    } else if (kind === 'metal') {
      const steel = mat(0xaeb6be, 0.25, { metalness: 1 }), gold = mat(0xd9a441, 0.25, { metalness: 1 });
      tube(r, r, -h + 0.06, h - 0.3, steel);
      tube(r * 1.06, r * 1.06, -0.12, 0.42, plastic);
      tube(r * 1.12, r * 1.12, -0.16, -0.12, gold);
      tube(r * 1.12, r * 1.12, 0.42, 0.46, gold);
      tube(r, 0.022, h - 0.3, h - 0.03, gold);
      tube(0.022, 0.012, h - 0.03, h, metal);
      tube(r * 0.5, r * 0.5, -h, -h + 0.06, gold);
      box(0.5, 0.025, 0.05, gold, V(-h + 0.36, r * 1.3, 0), pen);
    } else {
      const shell = new THREE.MeshPhysicalMaterial({ color: 0xf7f4ec, roughness: 0.4, clearcoat: 0.6 });
      tube(r, r, -h + 0.42, h - 0.2, shell);
      tube(r * 1.01, r * 1.01, -0.02, 0.3, plastic);
      tube(r, r * 0.45, h - 0.2, h - 0.08, plastic);
      tube(r * 0.4, r * 0.2, h - 0.08, h, mat(0x1b1b1f, 0.9));
      tube(r * 1.1, r * 1.1, -h, -h + 0.44, plastic);
    }
    scene.add(pen);
    return pen;
  }
  const pens = {};
  function setPens(kinds) {
    for (const who of ['me', 'rival']) {
      if (pens[who]) {
        scene.remove(pens[who]);
        pens[who].traverse((part) => part.geometry?.dispose());
      }
      pens[who] = buildPen(kinds[who], INK[who]);
    }
  }

  // ---------- aiming arrow ----------
  const arrow = new THREE.Group();
  const arrowMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const shaft = add(new THREE.BoxGeometry(1, 0.012, 0.09).translate(0.5, 0, 0), arrowMat, V(0, 0, 0), arrow, false);
  const tip = add(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 3), arrowMat, V(0, 0, 0), arrow, false);
  const dot = add(new THREE.SphereGeometry(0.085, 16, 12), arrowMat, V(0, 0, 0), arrow, false);
  tip.rotation.y = Math.PI / 2;
  for (const part of [shaft, tip, dot]) part.receiveShadow = false;
  scene.add(arrow);
  const soft = new THREE.Color(0xfff7e0), hard = new THREE.Color(0xd8121f);
  function drawArrow(aim) {
    arrow.visible = !!aim;
    if (!aim) return;
    arrow.position.set(aim.x, 0.24, aim.z);
    shaft.visible = tip.visible = aim.power > 0;
    arrowMat.color.lerpColors(soft, hard, aim.power);
    arrow.rotation.y = -aim.angle;
    shaft.scale.x = tip.position.x = 0.35 + aim.power * 1.6;
  }

  // ---------- flecks of plastic ----------
  const flecks = Array.from({ length: 36 }, () => {
    const mesh = add(new THREE.BoxGeometry(0.05, 0.02, 0.05), mat(0xffffff, 0.5), V(0, -50, 0), scene, false);
    return { mesh, v: V(0, 0, 0), life: 0 };
  });
  function burst(at, count, colors) {
    for (const fleck of flecks) {
      if (fleck.life > 0) continue;
      if (count-- <= 0) break;
      fleck.life = 0.4 + Math.random() * 0.5;
      fleck.mesh.position.copy(at);
      fleck.mesh.material.color.set(colors[count % colors.length]);
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 4;
      fleck.v.set(Math.cos(a) * s, 2.5 + Math.random() * 4, Math.sin(a) * s);
    }
  }
  function moveFlecks(dt) {
    for (const fleck of flecks) {
      if (fleck.life <= 0) continue;
      fleck.life -= dt;
      fleck.v.y -= 22 * dt;
      fleck.mesh.position.addScaledVector(fleck.v, dt);
      fleck.mesh.rotation.x += dt * 14; fleck.mesh.rotation.z += dt * 9;
      if (fleck.life <= 0) fleck.mesh.position.y = -50;
    }
  }

  // ---------- camera ----------
  const base = { at: V(0, 9, 8), look: V(0, 0, 0) };
  function frame() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Back off until the desk, the room to pull back, and the teacher all fit.
    const must = [];
    for (const x of [-DESK.halfX - 0.1, DESK.halfX + 0.1]) must.push(V(x, 0, -DESK.halfZ), V(x, 0, DESK.halfZ + 0.45));
    must.push(V(0, 3.4, TEACHER_Z));
    const point = V(0, 0, 0);
    for (let d = 5; d < 26; d += 0.25) {
      base.at.set(0, d * 0.67, 0.4 + d * 0.74);
      const pitch = must.map((p) => Math.atan2(p.y - base.at.y, Math.hypot(p.x, base.at.z - p.z)));
      const mid = (Math.min(...pitch) + Math.max(...pitch)) / 2;
      base.look.set(0, base.at.y + Math.tan(mid) * 10, base.at.z - 10);
      camera.position.copy(base.at);
      camera.lookAt(base.look);
      camera.updateMatrixWorld();
      if (must.every((p) => { point.copy(p).project(camera); return Math.abs(point.x) < 0.96 && point.y < 0.84 && point.y > -0.8; })) break;
    }
  }
  addEventListener('resize', frame);
  frame();

  let trauma = 0, close = 0;
  const focus = V(0, 0, 0), at = V(0, 0, 0), look = V(0, 0, 0);
  // `watch` is a falling pen to lean towards, or null. `motion` 0..1 scales shake and movement.
  function moveCamera(dt, watch, motion) {
    if (watch) focus.copy(watch);
    close += ((watch ? 1 : 0) - close) * Math.min(1, dt * (watch ? 5 : 3.5));
    const k = close * motion;
    at.copy(focus).setY(3.2).addScaledVector(V(0, 0, 1), 3.4);
    camera.position.lerpVectors(base.at, at, k * 0.62);
    look.lerpVectors(base.look, focus, k * 0.85);
    camera.lookAt(look);
    trauma = Math.max(0, trauma - dt * 1.8);
    const shake = trauma * trauma * motion, t = performance.now() / 33;
    camera.position.x += Math.sin(t * 1.7) * 0.22 * shake;
    camera.position.y += Math.sin(t * 2.3) * 0.18 * shake;
    camera.rotation.z += Math.sin(t * 1.1) * 0.025 * shake;
  }

  // Drop the resolution once or twice if this device can't keep up.
  let slow = 0;
  function watchSpeed(dt) {
    slow = dt > 0.024 ? slow + dt : Math.max(0, slow - dt * 2);
    if (slow < 2.5 || ratio <= 1) return;
    slow = 0;
    ratio = Math.max(1, ratio * 0.75);
    renderer.setPixelRatio(ratio);
    frame();
  }

  wipe();
  return {
    camera, pens, teacher, setPens, moveTeacher, drawArrow, burst, moveFlecks, moveCamera, watchSpeed,
    shake: (amount) => { trauma = Math.min(1, trauma + amount); },
    hand: (out) => writingArm.localToWorld(out.set(0, -4.1, 0)),
    render: () => renderer.render(scene, camera),
    info: () => ({ ...renderer.info.render, ratio }),
  };
}
