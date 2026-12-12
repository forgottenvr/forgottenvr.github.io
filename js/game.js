// Elements of the Forgotten VR — game idea and design by Greyson.
// WebXR game for Meta Quest (also plays on a normal screen). Built 12/11/26.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (id) => document.getElementById(id);
const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);
const now = () => performance.now() / 1000;

// ============================================================ settings (tune here)
const TUNE = {
  punchSpeed: 2.3,      // m/s forward for a punch (raise if powers fire by accident)
  pushSpeed: 1.8,       // both hands forward for power 3
  swingStart: 1.0,      // arm-run: both hands moving this fast (m/s) starts running
  swingFull: 2.6,       // arm-run: full speed
  walkSpeed: 4.2,       // m/s
  clapGap: 0.13,        // hands closer than this (m) = clap
  titanHold: 0.5,       // seconds both hands above head for Titan
  flapSpeed: 1.8,       // creature form: both hands moving down this fast = flap up
};
const ADMIN_HASH = '9c8867a76510ac71d6b25d3b3091aa0d90d3871f1207416053b6b49aa8c69f91';
const PEER_PREFIX = 'eotf-gv-';
const MAX_PLAYERS = 8;
const ROLL_COST = 50;
// Bundles in the shop. Tonight they cost coins earned in the game; when the game goes on the Meta store,
// 'usd' becomes the real-money price through Meta's in-app purchases (Digital Goods API).
const BUNDLES = [
  { id: 'starter', name: 'Starter Bundle', price: 300, usd: 1.99, coins: 200, cores: ['Water Core', 'Fire Core', 'Earth Core'] },
  { id: 'storm', name: 'Storm Bundle', price: 900, usd: 2.99, coins: 0, cores: ['Electric Core', 'Spider Core'] },
  { id: 'void', name: 'Void Bundle', price: 1600, usd: 3.99, coins: 300, cores: ['Dimension Core', 'Gravity Core'] },
  { id: 'mythic', name: 'Mythic Bundle', price: 3000, usd: 4.99, coins: 500, cores: ['Gravity Core', 'Teleport Core', 'Dimension Core'] },
];

// ============================================================ cores (same family as the Roblox game)
const CORES = {
  'Water Core':    { color: 0x0096ff, rarity: 'Common',    odds: 30, dmg: 16, p2: 'Heal',          creature: 'Mega Shark' },
  'Fire Core':     { color: 0xff5a00, rarity: 'Rare',      odds: 25, dmg: 20, p2: 'Flame Dash',    creature: 'Fire Dragon' },
  'Earth Core':    { color: 0x8a5a2b, rarity: 'Epic',      odds: 15, dmg: 22, p2: 'Rock Wall',     creature: 'Rock Golem' },
  'Spider Core':   { color: 0x7a1fbf, rarity: 'Epic',      odds: 12, dmg: 18, p2: 'Web Shot',      creature: 'Giant Spider' },
  'Electric Core': { color: 0xffe600, rarity: 'Legendary', odds: 8,  dmg: 22, p2: 'Chain Lightning', creature: 'Thunder Wolf' },
  'Dimension Core':{ color: 0xb400ff, rarity: 'Legendary', odds: 5,  dmg: 24, p2: 'Blink',         creature: 'Void Wraith' },
  'Gravity Core':  { color: 0x5050ff, rarity: 'Mythic',    odds: 3,  dmg: 26, p2: 'Gravity Pull',  creature: 'Star Whale' },
  'Teleport Core': { color: 0x00ffc8, rarity: 'Mythic',    odds: 2,  dmg: 26, p2: 'Teleport',      creature: 'Phase Fox' },
  'Admin Core':    { color: 0xffffff, rarity: 'OP',        odds: 0,  dmg: 50, p2: 'Meteor Shower', creature: 'Golden Phoenix', admin: true },
};
const CORE_NAMES = Object.keys(CORES);
const PLAYABLE = CORE_NAMES.filter((n) => !CORES[n].admin);
const short = (n) => n.replace(' Core', '');

// ============================================================ save (on this headset / computer)
const SAVE_KEY = 'eotf-vr-save-v1';
const ADJ = ['Swift', 'Mighty', 'Blazing', 'Frosty', 'Shadow', 'Thunder', 'Cosmic', 'Wild', 'Lucky', 'Brave'];
const NOUN = ['Dragon', 'Wolf', 'Titan', 'Phoenix', 'Shark', 'Golem', 'Fox', 'Wraith', 'Comet', 'Knight'];
const makeName = () => ADJ[(Math.random() * ADJ.length) | 0] + NOUN[(Math.random() * NOUN.length) | 0] + ((Math.random() * 90 + 10) | 0);
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && Array.isArray(s.owned)) return s;
  } catch (e) { /* new save */ }
  const starter = Math.random() < 0.5 ? 'Water Core' : 'Fire Core';
  return { name: makeName(), owned: [starter], core: starter, coins: 100, admin: false };
}
const save = loadSave();
function persist() {
  save.owned = [...me.owned];
  save.core = me.core;
  save.coins = me.coins;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* storage off */ }
}

// ============================================================ renderer, scene, camera rig
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation?.(1);
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 600);
camera.position.set(0, 1.6, 0);
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);
const listener = new THREE.AudioListener();
camera.add(listener);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- sky, light, fog (time of day)
const TIMES = {
  day:     { top: 0x3f7fe0, bottom: 0xbfe3ff, fog: 0xbfe3ff, sun: 1.6, amb: 0.9, sunColor: 0xfff2d6 },
  sunset:  { top: 0x2b2a6b, bottom: 0xff9a52, fog: 0xffb37a, sun: 1.1, amb: 0.6, sunColor: 0xffa060 },
  night:   { top: 0x05061a, bottom: 0x1b1f4a, fog: 0x141836, sun: 0.35, amb: 0.35, sunColor: 0x8fa0ff },
};
const skyUniforms = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(450, 24, 12),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float vY; void main(){ float t = clamp(vY*1.6+0.25,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, t),1.0); }',
  }),
);
scene.add(sky);
scene.fog = new THREE.Fog(0xbfe3ff, 70, 260);
const hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 1.6);
sun.position.set(40, 80, 20);
scene.add(sun);
let timeName = 'day';
function setTime(name) {
  const t = TIMES[name] || TIMES.day;
  timeName = name;
  skyUniforms.top.value.set(t.top);
  skyUniforms.bottom.value.set(t.bottom);
  scene.fog.color.set(t.fog);
  sun.intensity = t.sun;
  sun.color.set(t.sunColor);
  hemi.intensity = t.amb;
  for (const l of nightLights) l.visible = name !== 'day';
}
const nightLights = [];

// ============================================================ world: shrine + 4 element islands + bridges
const ISLANDS = [
  { name: 'Shrine', x: 0, z: 0, r: 14, top: 0x5fae4a, rock: 0x6d6a60 },
  { name: 'Fire Island', x: 0, z: -52, r: 17, top: 0x4a2418, rock: 0x3a2a24, theme: 'fire', rail: 0xff5a00 },
  { name: 'Water Island', x: 52, z: 0, r: 17, top: 0xd9c38a, rock: 0x5e6b6e, theme: 'water', rail: 0x0096ff },
  { name: 'Earth Island', x: 0, z: 52, r: 17, top: 0x4f8a35, rock: 0x6e5536, theme: 'earth', rail: 0x8a5a2b },
  { name: 'Storm Island', x: -52, z: 0, r: 17, top: 0x55607a, rock: 0x3d4152, theme: 'storm', rail: 0xffe600 },
  { name: 'Void Isle', x: 40, z: -40, r: 17, top: 0x2a1f3d, rock: 0x1c1428, theme: 'void', rail: 0xb04dff },
  { name: 'Titan Arena', x: -40, z: 40, r: 21, top: 0x8c7d6a, rock: 0x4e463c, theme: 'arena', rail: 0xff3df0 },
];
const floaters = [];
const BRIDGES = [];
const world = new THREE.Group();
scene.add(world);
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...extra });
const glowMat = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.4, roughness: 0.4 });

function addTree(parent, x, z, s = 1, leaf = 0x2f7d32) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 1.6 * s, 6), mat(0x6b4423));
  trunk.position.set(x, 0.8 * s, z);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.1 * s, 2.6 * s, 7), mat(leaf));
  top.position.set(x, 2.6 * s, z);
  parent.add(trunk, top);
}
function addRock(parent, x, z, s, color) {
  const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat(color));
  r.position.set(x, s * 0.4, z);
  r.rotation.set(Math.random() * 3, Math.random() * 3, 0);
  parent.add(r);
}

for (const isl of ISLANDS) {
  const g = new THREE.Group();
  g.position.set(isl.x, 0, isl.z);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(isl.r, isl.r * 0.96, 1.2, 40), mat(isl.top));
  top.position.y = -0.6;
  const under = new THREE.Mesh(new THREE.ConeGeometry(isl.r * 0.96, isl.r * 1.1, 14), mat(isl.rock, { flatShading: true }));
  under.position.y = -1.2 - isl.r * 0.55;
  under.rotation.x = Math.PI;
  g.add(top, under);
  if (isl.name === 'Shrine') {
    // the Core Altar
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.6, 8), mat(0xd8d2c0));
    base.position.y = 0.3;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.08, 8, 40), glowMat(0xaa78ff));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.65;
    g.add(base, ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.5, 0.8), mat(0xe8e2d0));
      pillar.position.set(Math.cos(a) * 10.5, 2.25, Math.sin(a) * 10.5);
      g.add(pillar);
    }
    for (let i = 0; i < 5; i++) addTree(g, Math.cos(i * 1.3 + 0.4) * 7.5, Math.sin(i * 1.3 + 0.4) * 7.5, 0.9);
  }
  if (isl.theme === 'fire') {
    const volcano = new THREE.Mesh(new THREE.ConeGeometry(6, 9, 12), mat(0x2b1a14, { flatShading: true }));
    volcano.position.set(-9, 4.5, -8);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 12), glowMat(0xff4a00));
    lava.position.set(-9, 8.9, -8);
    const glow = new THREE.PointLight(0xff5500, 3, 30);
    glow.position.set(-9, 10, -8);
    g.add(volcano, lava, glow);
    for (let i = 0; i < 8; i++) addRock(g, rand(-14, 14), rand(-14, 14), rand(0.5, 1.2), 0x3a2a24);
  }
  if (isl.theme === 'water') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.4, 9, 10), mat(0xf2f2f2));
    tower.position.set(10, 4.5, 6);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, 1.2, 10), mat(0xd63a3a));
    stripe.position.set(10, 4, 6);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), glowMat(0xfff2a0));
    lamp.position.set(10, 9.6, 6);
    const light = new THREE.PointLight(0xfff2a0, 3, 40);
    light.position.set(10, 10, 6);
    nightLights.push(light);
    g.add(tower, stripe, lamp, light);
    const lagoon = new THREE.Mesh(new THREE.CircleGeometry(5, 24), mat(0x1fa3c9, { roughness: 0.2, metalness: 0.3 }));
    lagoon.rotation.x = -Math.PI / 2;
    lagoon.position.set(-6, 0.02, -5);
    g.add(lagoon);
    for (let i = 0; i < 4; i++) addTree(g, rand(-12, 12), rand(4, 13), 0.8, 0x3c9a46);
  }
  if (isl.theme === 'earth') {
    for (let i = 0; i < 9; i++) addTree(g, rand(-14, 14), rand(-14, 14), rand(0.8, 1.3));
    for (let i = 0; i < 4; i++) {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(1.4, rand(3, 6), 1.4), mat(0x8f8a7a, { flatShading: true }));
      const a = i * Math.PI / 2 + 0.4;
      stone.position.set(Math.cos(a) * 5, stone.geometry.parameters.height / 2, Math.sin(a) * 5);
      g.add(stone);
    }
  }
  if (isl.theme === 'void') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const ob = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.5, 1.1), mat(0x120c1c, { flatShading: true }));
      ob.position.set(Math.cos(a) * 12, 3.25, Math.sin(a) * 12);
      ob.rotation.y = a;
      const rune = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.5, 0.15), glowMat(0xb04dff));
      rune.position.copy(ob.position);
      rune.rotation.y = a;
      g.add(ob, rune);
    }
    for (let i = 0; i < 7; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.7, 1.6), 0), mat(0x2a1f3d, { flatShading: true }));
      rock.position.set(rand(-13, 13), rand(6, 12), rand(-13, 13));
      rock.userData.baseY = rock.position.y;
      rock.userData.ph = rand(0, 6);
      floaters.push(rock);
      g.add(rock);
    }
  }
  if (isl.theme === 'arena') {
    const circle = new THREE.Mesh(new THREE.TorusGeometry(15, 0.18, 8, 64), glowMat(0xff3df0));
    circle.rotation.x = Math.PI / 2;
    circle.position.y = 0.05;
    const inner = new THREE.Mesh(new THREE.TorusGeometry(6, 0.12, 8, 48), glowMat(0xffcd3c));
    inner.rotation.x = Math.PI / 2;
    inner.position.y = 0.05;
    g.add(circle, inner);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 7, 8), mat(0xb8ab92));
      pillar.position.set(Math.cos(a) * 18.5, 3.5, Math.sin(a) * 18.5);
      const fire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), glowMat(0xff8a2a));
      fire.position.set(Math.cos(a) * 18.5, 7.5, Math.sin(a) * 18.5);
      fire.userData.spin = true;
      g.add(pillar, fire);
    }
  }
  if (isl.theme === 'storm') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, 14, 6), mat(0x2e3244, { flatShading: true }));
    tower.position.set(8, 7, -6);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), glowMat(0x8fd8ff));
    orb.position.set(8, 15, -6);
    orb.userData.spin = true;
    const light = new THREE.PointLight(0x8fd8ff, 3, 40);
    light.position.set(8, 15, -6);
    g.add(tower, orb, light);
    for (let i = 0; i < 6; i++) addRock(g, rand(-14, 14), rand(-14, 14), rand(0.6, 1.4), 0x3d4152);
  }
  world.add(g);
}
// bridges from the shrine to each island
for (const isl of ISLANDS.slice(1)) {
  const dir = new V3(isl.x, 0, isl.z).normalize();
  const a = dir.clone().multiplyScalar(ISLANDS[0].r - 1);
  const b = new V3(isl.x, 0, isl.z).sub(dir.clone().multiplyScalar(isl.r - 1));
  const len = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, len), mat(0x9b7a4e));
  deck.position.set(mid.x, -0.15, mid.z);
  deck.lookAt(b.x, -0.15, b.z);
  world.add(deck);
  const railColor = isl.rail;
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), glowMat(railColor));
    rail.position.copy(deck.position);
    rail.quaternion.copy(deck.quaternion);
    rail.translateX(side * 1.75);
    rail.translateY(0.9);
    world.add(rail);
  }
  BRIDGES.push({ a, b, half: 1.8 });
}
// ocean
const oceanGeo = new THREE.PlaneGeometry(900, 900, 48, 48);
oceanGeo.rotateX(-Math.PI / 2);
const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({ color: 0x1e6fa8, roughness: 0.35, metalness: 0.2, flatShading: true }));
ocean.position.y = -14;
scene.add(ocean);
const oceanBase = oceanGeo.attributes.position.array.slice();

function groundAt(x, z) {
  for (const isl of ISLANDS) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    if (dx * dx + dz * dz <= isl.r * isl.r) return 0;
  }
  const p = new V3(x, 0, z);
  for (const br of BRIDGES) {
    const ab = br.b.clone().sub(br.a);
    const t = clamp(p.clone().sub(br.a).dot(ab) / ab.lengthSq(), 0, 1);
    const closest = br.a.clone().add(ab.multiplyScalar(t));
    if (closest.distanceTo(p) <= br.half) return 0;
  }
  return null;
}
function islandAt(x, z) {
  for (const isl of ISLANDS) if ((x - isl.x) ** 2 + (z - isl.z) ** 2 <= isl.r * isl.r) return isl;
  return null;
}

// ============================================================ Core Altar orbs (touch to roll)
const altarOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 2), glowMat(0xaa78ff));
altarOrb.position.set(0, 1.5, 0);
scene.add(altarOrb);

// ============================================================ sounds (made in code, no files)
let audioCtx = null;
function ac() {
  if (!audioCtx) audioCtx = listener.context;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function sfx(kind) {
  try {
    const ctx = ac();
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.connect(gain);
    const set = {
      shot: ['sawtooth', 520, 120, 0.18, 0.15],
      hit: ['square', 220, 80, 0.12, 0.12],
      boom: ['sawtooth', 90, 30, 0.6, 0.3],
      coin: ['sine', 880, 1320, 0.15, 0.12],
      power: ['triangle', 300, 900, 0.35, 0.18],
      hurt: ['square', 140, 60, 0.25, 0.18],
      click: ['sine', 660, 660, 0.06, 0.1],
      stomp: ['sine', 75, 32, 0.25, 0.28],
      roar: ['sawtooth', 170, 55, 1.1, 0.28],
      charge: ['sawtooth', 90, 420, 1.2, 0.16],
      rise: ['triangle', 110, 440, 1.6, 0.2],
      zap: ['square', 1200, 120, 0.25, 0.14],
      wave: ['triangle', 220, 60, 1.4, 0.22],
      void: ['sine', 300, 40, 2.6, 0.25],
    }[kind] || ['sine', 440, 440, 0.1, 0.1];
    osc.type = set[0];
    osc.frequency.setValueAtTime(set[1], t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, set[2]), t + set[3]);
    gain.gain.setValueAtTime(set[4], t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + set[3]);
    osc.start(t);
    osc.stop(t + set[3] + 0.02);
  } catch (e) { /* audio not ready */ }
}

// ============================================================ the local player
const me = {
  id: 'local', name: save.name, hp: 100, maxHp: 100, coins: save.coins, core: save.core,
  owned: new Set(save.owned), vy: 0, flying: false, titanUntil: 0, creatureUntil: 0,
  cd: { p1: 0, p2: 0, p3: 0, titan: 0, creature: 0 },
  admin: !!save.admin, unlimited: false, god: false, speedy: false,
  handPowers: true, armRun: true, mic: true, deadUntil: 0, scale: 1,
};
if (!me.owned.has(me.core)) me.core = [...me.owned][0];
if (me.admin) for (const n of CORE_NAMES) me.owned.add(n);
const coreInfo = () => CORES[me.core] || CORES['Water Core'];

// ============================================================ toasts
let toastText = '';
let toastUntil = 0;
const toastSprite = makeTextSprite(1.4, 0.22);
camera.add(toastSprite.sprite);
toastSprite.sprite.position.set(0, -0.28, -1.3);
function toast(text, secs = 3) {
  toastText = text;
  toastUntil = now() + secs;
  drawTextSprite(toastSprite, text, '#ffffff', 'rgba(20,10,50,0.75)');
  toastSprite.sprite.visible = true;
  if (!renderer.xr.isPresenting) $('hud').dataset.toast = text;
}
function makeTextSprite(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(1024 * (h / w));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  sprite.scale.set(w, h, 1);
  sprite.renderOrder = 999;
  sprite.visible = false;
  return { canvas, tex, sprite };
}
function drawTextSprite(s, text, color, bg) {
  const c = s.canvas.getContext('2d');
  c.clearRect(0, 0, s.canvas.width, s.canvas.height);
  if (bg) {
    c.fillStyle = bg;
    roundRect(c, 4, 4, s.canvas.width - 8, s.canvas.height - 8, 30);
    c.fill();
  }
  c.fillStyle = color;
  c.font = `bold ${Math.round(s.canvas.height * 0.42)}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, s.canvas.width / 2, s.canvas.height / 2, s.canvas.width - 40);
  s.tex.needsUpdate = true;
}
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// ============================================================ hands (VR controllers or tracked hands)
const hands = { left: null, right: null };
const handMat = { left: glowMat(coreInfo().color), right: glowMat(coreInfo().color) };
for (let i = 0; i < 2; i++) {
  const grip = renderer.xr.getControllerGrip(i);
  const ray = renderer.xr.getController(i);
  rig.add(grip, ray);
  grip.addEventListener('connected', (e) => {
    const side = e.data.handedness === 'left' ? 'left' : 'right';
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), handMat[side]);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.12), mat(0x24183f));
    glove.position.z = 0.03;
    orb.position.z = -0.02;
    grip.add(orb, glove);
    hands[side] = { grip, ray, source: e.data, orb, glove, local: new V3(), last: null, vel: new V3(), btn: [] };
    if (side === 'left') grip.add(wrist.mesh);
  });
  grip.addEventListener('disconnected', (e) => {
    const side = e.data && e.data.handedness === 'left' ? 'left' : 'right';
    const h = hands[side];
    if (h) {
      h.grip.remove(h.orb, h.glove);
      if (side === 'left') h.grip.remove(wrist.mesh);
    }
    hands[side] = null;
  });
}
function setHandColor() {
  for (const side of ['left', 'right']) {
    handMat[side].color.set(coreInfo().color);
    handMat[side].emissive.set(coreInfo().color);
  }
}
function buzz(side, strength = 0.6, ms = 60) {
  const h = hands[side];
  const act = h && h.source && h.source.gamepad && h.source.gamepad.hapticActuators && h.source.gamepad.hapticActuators[0];
  if (act && act.pulse) act.pulse(strength, ms).catch(() => {});
}

// ============================================================ wrist menu (left wrist; poke with right hand)
const wrist = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.25), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, fog: false }));
  mesh.position.set(0, 0.06, 0.05);
  mesh.rotation.set(-Math.PI / 3, 0, 0);
  mesh.renderOrder = 10;
  return { canvas, tex, mesh, page: 'home', buttons: [], data: {}, lastPoke: 0 };
})();
function menu(page, data = {}) {
  wrist.page = page;
  wrist.data = data;
  drawWrist();
  if (desktopMenuOpen) drawDesktopMenu();
}
function btns(list) {
  // 2 columns of buttons under the header
  const out = [];
  list.forEach((b, i) => {
    const col = b.full ? 0 : i % 2;
    out.push({ ...b, x: b.full ? 20 : 20 + col * 241, y: 190 + Math.floor(i / 2) * 86, w: b.full ? 472 : 231, h: 74 });
  });
  return out;
}
function pageButtons() {
  const d = wrist.data;
  const inFriends = net.mode === 'friends';
  switch (wrist.page) {
    case 'home': {
      const list = [
        { t: 'CORES', go: () => menu('cores') },
        { t: 'TRADE', go: () => (net.players.size ? menu('tradePlayer') : toast('No one else here to trade with')) },
        { t: me.handPowers ? 'HAND POWERS: ON' : 'HAND POWERS: OFF', go: () => { me.handPowers = !me.handPowers; menu('home'); } },
        { t: me.armRun ? 'ARM RUN: ON' : 'ARM RUN: OFF', go: () => { me.armRun = !me.armRun; menu('home'); } },
        { t: inFriends ? (me.mic ? '🎤 MIC: ON' : '🔇 MIC: OFF') : 'NO VOICE HERE', go: () => { if (inFriends) setMic(!me.mic); } },
        { t: 'GO HOME', go: () => teleportHome() },
        { t: music.on ? '🎵 MUSIC: ON' : '🎵 MUSIC: OFF', go: () => { music.on = !music.on; save.music = music.on; persist(); if (!music.on) music.set(null); menu('home'); } },
      ];
      if (me.admin) list.push({ t: '👑 ADMIN', go: () => menu('admin') });
      list.push({ t: '🛒 SHOP', go: () => menu('shop') });
      list.push({ t: 'LEAVE GAME', go: () => location.reload() });
      return btns(list);
    }
    case 'shop': {
      const list = BUNDLES.map((b) => {
        const have = b.cores.every((n) => me.owned.has(n));
        return { t: `${b.name} · ${b.price}🪙${have ? ' ✓' : ''}`, color: CORES[b.cores[b.cores.length - 1]].color, full: true, go: () => menu('bundle', { id: b.id }) };
      });
      list.push({ t: '◀ BACK', full: true, go: () => menu('home') });
      return list.map((b, i) => ({ ...b, x: 20, y: 190 + i * 86, w: 472, h: 74 }));
    }
    case 'bundle': {
      const b = BUNDLES.find((x) => x.id === d.id);
      return btns([
        { t: `BUY · ${b.price} coins`, go: () => buyBundle(b) },
        { t: '◀ BACK', go: () => menu('shop') },
      ]).map((x) => ({ ...x, y: x.y + 260 }));
    }
    case 'cores': {
      const owned = CORE_NAMES.filter((n) => me.owned.has(n));
      const page = d.p || 0;
      const shown = owned.slice(page * 4, page * 4 + 4);
      const list = shown.map((n) => ({ t: (n === me.core ? '★ ' : '') + short(n), color: CORES[n].color, go: () => equip(n) }));
      while (list.length < 4) list.push({ t: '', go: null });
      list.push({ t: `ROLL (${ROLL_COST} coins)`, go: () => roll() });
      list.push({ t: owned.length > (page + 1) * 4 ? 'MORE ▶' : '', go: owned.length > (page + 1) * 4 ? () => menu('cores', { p: page + 1 }) : null });
      list.push({ t: '◀ BACK', full: true, go: () => (page ? menu('cores', { p: page - 1 }) : menu('home')) });
      return btns(list);
    }
    case 'tradePlayer':
    case 'givePlayer': {
      const list = [...net.players.values()].slice(0, 6).map((p) => ({ t: p.name, go: () => menu(wrist.page === 'givePlayer' ? 'giveCore' : 'tradeGive', { to: p.id, toName: p.name, p: 0 }) }));
      list.push({ t: '◀ BACK', full: true, go: () => menu(wrist.page === 'givePlayer' ? 'admin' : 'home') });
      return btns(list);
    }
    case 'tradeGive': {
      const mine = CORE_NAMES.filter((n) => me.owned.has(n) && !CORES[n].admin);
      const list = mine.slice(0, 6).map((n) => ({ t: 'Give ' + short(n), color: CORES[n].color, go: () => menu('tradeWant', { ...d, give: n }) }));
      list.push({ t: '◀ BACK', full: true, go: () => menu('tradePlayer') });
      return btns(list);
    }
    case 'tradeWant': {
      const them = net.players.get(d.to);
      const theirs = (them ? them.owned : []).filter((n) => CORES[n] && !CORES[n].admin);
      const list = theirs.slice(0, 6).map((n) => ({ t: 'Want ' + short(n), color: CORES[n].color, go: () => sendTrade(d.to, d.give, n) }));
      if (!theirs.length) list.push({ t: 'They have no cores to trade', go: null });
      list.push({ t: '◀ BACK', full: true, go: () => menu('tradeGive', d) });
      return btns(list);
    }
    case 'tradeAsk':
      return btns([
        { t: '✅ ACCEPT', go: () => answerTrade(true) },
        { t: '❌ NO THANKS', go: () => answerTrade(false) },
      ]);
    case 'admin': {
      const list = [
        { t: me.unlimited ? '♾ UNLIMITED: ON' : '♾ UNLIMITED: OFF', go: () => { me.unlimited = !me.unlimited; menu('admin'); } },
        { t: me.god ? '🛡 GOD: ON' : '🛡 GOD: OFF', go: () => { me.god = !me.god; menu('admin'); } },
        { t: me.speedy ? '⚡ SPEED: ON' : '⚡ SPEED: OFF', go: () => { me.speedy = !me.speedy; menu('admin'); } },
        { t: '❤ HEAL', go: () => { me.hp = me.maxHp; toast('Healed!'); } },
        { t: '👹 SPAWN BOSS', go: () => menu('spawnBoss') },
        { t: '🧹 CLEAR BOSSES', go: () => adminClearBosses() },
        { t: '🎁 GIVE CORE', go: () => (net.players.size ? menu('givePlayer') : toast('No one else here')) },
        { t: '🌗 TIME: ' + timeName.toUpperCase(), go: () => adminTime() },
        { t: '+1000 COINS', go: () => { me.coins += 1000; persist(); menu('admin'); } },
        { t: '◀ BACK', go: () => menu('home') },
      ];
      return btns(list);
    }
    case 'spawnBoss': {
      const list = BOSS_ORDER.map((k) => ({ t: BOSSES[k].name, color: BOSSES[k].color, go: () => adminSpawnBoss(k) }));
      list.push({ t: '⚔ START RAID', go: () => { adminStartRaid(); menu('admin'); } });
      list.push({ t: '◀ BACK', go: () => menu('admin') });
      return btns(list);
    }
    case 'giveCore': {
      const list = PLAYABLE.slice(d.p * 6, d.p * 6 + 6).map((n) => ({ t: 'Give ' + short(n), color: CORES[n].color, go: () => adminGive(d.to, n) }));
      list.push({ t: d.p ? '◀ PREV' : '◀ BACK', go: () => (d.p ? menu('giveCore', { ...d, p: d.p - 1 }) : menu('givePlayer')) });
      list.push({ t: PLAYABLE.length > (d.p + 1) * 6 ? 'MORE ▶' : '', go: PLAYABLE.length > (d.p + 1) * 6 ? () => menu('giveCore', { ...d, p: d.p + 1 }) : null });
      return btns(list);
    }
    default:
      return [];
  }
}
function drawWrist(target = wrist.canvas) {
  const c = target.getContext('2d');
  const W = target.width;
  const H = target.height;
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(16,10,40,0.92)';
  roundRect(c, 4, 4, W - 8, H - 8, 34);
  c.fill();
  c.strokeStyle = '#' + new THREE.Color(coreInfo().color).getHexString();
  c.lineWidth = 6;
  c.stroke();
  // header: core, HP, coins, room
  c.fillStyle = '#ffffff';
  c.font = 'bold 40px system-ui, sans-serif';
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(short(me.core) + (me.admin ? '  👑' : ''), 26, 58);
  c.font = 'bold 28px system-ui, sans-serif';
  c.fillStyle = '#ffcd3c';
  c.textAlign = 'right';
  c.fillText('🪙 ' + me.coins, W - 26, 56);
  c.fillStyle = '#3a2a6a';
  roundRect(c, 26, 76, W - 52, 26, 13);
  c.fill();
  c.fillStyle = me.hp > 40 ? '#4cff7a' : '#ff4c4c';
  roundRect(c, 26, 76, Math.max(26, (W - 52) * (me.hp / me.maxHp)), 26, 13);
  c.fill();
  c.textAlign = 'left';
  c.fillStyle = '#b9acd9';
  c.font = '24px system-ui, sans-serif';
  const where = net.mode === 'friends' ? 'Room ' + net.code : net.mode === 'public' ? 'Public lobby' : 'Solo';
  c.fillText(`${where} · ${net.players.size + 1} playing`, 26, 140);
  if (wrist.page === 'tradeAsk') {
    const d = wrist.data;
    c.fillStyle = '#ffffff';
    c.font = 'bold 26px system-ui, sans-serif';
    c.fillText(`${d.fromName} wants to trade:`, 26, 176);
  } else if (toastText && now() < toastUntil) {
    c.fillStyle = '#ffcd3c';
    c.font = 'bold 24px system-ui, sans-serif';
    c.fillText(toastText.slice(0, 34), 26, 176);
  }
  wrist.buttons = pageButtons();
  if (wrist.page === 'bundle') {
    const b = BUNDLES.find((x) => x.id === wrist.data.id);
    c.fillStyle = '#ffffff';
    c.font = 'bold 30px system-ui, sans-serif';
    c.fillText(b.name, 26, 220);
    c.font = '25px system-ui, sans-serif';
    b.cores.forEach((n, i) => {
      c.fillStyle = '#' + new THREE.Color(CORES[n].color).getHexString();
      c.fillText(`• ${n} (${CORES[n].rarity})${me.owned.has(n) ? '  ✓ have' : ''}`, 26, 262 + i * 36);
    });
    c.fillStyle = '#ffcd3c';
    if (b.coins) c.fillText(`• +${b.coins} bonus coins`, 26, 262 + b.cores.length * 36);
  }
  if (wrist.page === 'tradeAsk') {
    const d = wrist.data;
    c.fillStyle = '#ffffff';
    c.font = '26px system-ui, sans-serif';
    c.fillText(`They give you ${short(d.give)}`, 26, 300);
    c.fillText(`You give them ${short(d.want)}`, 26, 340);
    wrist.buttons.forEach((b) => { b.y += 200; });
  }
  for (const b of wrist.buttons) {
    if (!b.t) continue;
    c.fillStyle = b.go ? 'rgba(60,40,120,0.95)' : 'rgba(40,30,70,0.6)';
    roundRect(c, b.x, b.y, b.w, b.h, 16);
    c.fill();
    c.strokeStyle = b.color !== undefined ? '#' + new THREE.Color(b.color).getHexString() : '#7a5fd0';
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = 'bold 26px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(b.t, b.x + b.w / 2, b.y + b.h / 2, b.w - 16);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
  }
  if (target === wrist.canvas) wrist.tex.needsUpdate = true;
}
function pressAt(px, py) {
  for (const b of wrist.buttons) {
    if (b.go && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      sfx('click');
      buzz('right', 0.4, 30);
      b.go();
      drawWrist();
      if (desktopMenuOpen) drawDesktopMenu();
      return true;
    }
  }
  return false;
}
// desktop: the same menu on screen with Tab
let desktopMenuOpen = false;
const deskCanvas = document.createElement('canvas');
deskCanvas.width = 512;
deskCanvas.height = 640;
Object.assign(deskCanvas.style, { position: 'fixed', right: '16px', top: '16px', width: '384px', height: '480px', zIndex: 4, display: 'none', cursor: 'pointer' });
document.body.appendChild(deskCanvas);
deskCanvas.addEventListener('mousedown', (e) => {
  const r = deskCanvas.getBoundingClientRect();
  pressAt((e.clientX - r.left) * (512 / r.width), (e.clientY - r.top) * (640 / r.height));
  e.stopPropagation();
});
function drawDesktopMenu() { drawWrist(deskCanvas); }
function toggleDesktopMenu(open = !desktopMenuOpen) {
  desktopMenuOpen = open;
  deskCanvas.style.display = open ? 'block' : 'none';
  if (open) {
    document.exitPointerLock?.();
    drawDesktopMenu();
  }
}

// ============================================================ cores: equip, roll, trade, give
function equip(name) {
  if (!me.owned.has(name)) return;
  me.core = name;
  setHandColor();
  persist();
  toast('Now using ' + name);
  menu(wrist.page, wrist.data);
}
function roll() {
  if (me.coins < ROLL_COST) return toast(`Need ${ROLL_COST} coins. Beat wisps and bosses!`);
  me.coins -= ROLL_COST;
  let pick = Math.random() * PLAYABLE.reduce((s, n) => s + CORES[n].odds, 0);
  let got = PLAYABLE[0];
  for (const n of PLAYABLE) {
    pick -= CORES[n].odds;
    if (pick <= 0) { got = n; break; }
  }
  if (me.owned.has(got)) {
    me.coins += 20;
    toast(`${short(got)} again! +20 coins back`);
  } else {
    me.owned.add(got);
    toast(`NEW CORE! ${got} (${CORES[got].rarity})`, 4);
    sfx('coin');
  }
  persist();
  menu('cores');
}
function buyBundle(b) {
  if (b.cores.every((n) => me.owned.has(n))) return toast('You already have everything in this bundle');
  if (me.coins < b.price) return toast(`Need ${b.price - me.coins} more coins`);
  me.coins -= b.price;
  me.coins += b.coins;
  for (const n of b.cores) me.owned.add(n);
  persist();
  sfx('coin');
  burst(headWorld(), CORES[b.cores[b.cores.length - 1]].color, 40, 5);
  toast(`🎉 Got the ${b.name}!`, 4);
  menu('cores');
}
let pendingTrade = null;
function sendTrade(to, give, want) {
  const tid = Math.random().toString(36).slice(2, 9);
  pendingTrade = { tid, to, give, want };
  net.send({ t: 'tradeOffer', tid, to, from: net.myId, fromName: me.name, give, want });
  toast('Trade sent. Waiting...');
  menu('home');
}
function answerTrade(ok) {
  const d = wrist.data;
  if (ok && !me.owned.has(d.want)) { ok = false; toast(`You don't have ${short(d.want)} anymore`); }
  if (ok) {
    me.owned.delete(d.want);
    me.owned.add(d.give);
    if (!me.owned.has(me.core)) me.core = d.give;
    setHandColor();
    persist();
    toast(`Traded! You got ${d.give}`, 4);
    sfx('coin');
  }
  net.send({ t: 'tradeReply', tid: d.tid, to: d.from, from: net.myId, ok });
  menu('home');
}
function onTradeReply(m) {
  if (!pendingTrade || pendingTrade.tid !== m.tid) return;
  const tr = pendingTrade;
  pendingTrade = null;
  if (!m.ok) return toast('They said no thanks');
  if (!me.owned.has(tr.give)) return toast('Trade failed: core missing');
  me.owned.delete(tr.give);
  me.owned.add(tr.want);
  if (!me.owned.has(me.core)) me.core = tr.want;
  setHandColor();
  persist();
  toast(`Traded! You got ${tr.want}`, 4);
  sfx('coin');
  menu('home');
}
function adminGive(to, core) {
  net.send({ t: 'give', to, core, fromName: me.name });
  toast(`Gave ${short(core)}!`);
  menu('admin');
}
function adminSpawnBoss(type) {
  const p = headWorld();
  const f = forwardFlat();
  const dist = type === 'titan' ? 24 : 15;
  const at = { x: r1(p.x + f.x * dist), z: r1(p.z + f.z * dist) };
  if (net.isHost) spawnBoss(type, at.x, at.z, { summoned: true, rise: true });
  else net.send({ t: 'adminSpawn', k: type, x: at.x, z: at.z });
  toast(`👹 ${BOSSES[type].name.toUpperCase()} SUMMONED!`);
  menu('admin');
}
function adminClearBosses() {
  if (net.isHost) clearSummoned();
  else net.send({ t: 'adminClear' });
  toast('Summoned bosses cleared');
}
function adminTime() {
  const order = ['day', 'sunset', 'night'];
  const next = order[(order.indexOf(timeName) + 1) % 3];
  setTime(next);
  if (net.isHost) net.send({ t: 'time', v: next });
  else net.send({ t: 'adminTime', v: next });
  menu('admin');
}

// ============================================================ bosses: the same 6 Meshy 3D bosses as the Roblox game
// Each boss: rage at half health (faster, glowing), its own big move, never heals, dissolves into embers
// when beaten and rises back out of the ground in a light beam. The Forgotten Titan comes as a raid.
const BOSSES = {
  inferno: { name: 'Inferno Golem', file: 'inferno-golem', island: 'Fire Island', color: 0xff5a14, hp: 900, h: 8, speed: 2.3, ult: 'METEOR RAIN', proj: 'meteor', reward: 250, root: 55.0 },
  tide: { name: 'Tide Warden', file: 'tide-warden', island: 'Water Island', color: 0x2fb7ff, hp: 850, h: 8.2, speed: 2.5, ult: 'TSUNAMI', proj: 'water', reward: 250, root: 61.74 },
  stone: { name: 'Stone Colossus', file: 'stone-colossus', island: 'Earth Island', color: 0x6dff8a, hp: 1150, h: 9.5, speed: 1.8, ult: 'ROCK SPIKES', proj: 'boulder', reward: 275, root: 49.0 },
  storm: { name: 'Storm King', file: 'storm-king', island: 'Storm Island', color: 0x9fe4ff, hp: 900, h: 8.6, speed: 2.4, ult: 'THUNDERSTORM', proj: 'bolt', reward: 250, root: 58.27 },
  void: { name: 'Void Wraith', file: 'void-wraith', island: 'Void Isle', color: 0xb04dff, hp: 950, h: 8.2, speed: 2.6, ult: 'VOID PULL', proj: 'void', reward: 275, root: 46.25, hover: 1.4 },
  titan: { name: 'Forgotten Titan', file: 'forgotten-titan', island: 'Titan Arena', color: 0xff3df0, hp: 4200, h: 16, speed: 2.0, ult: 'ALL', proj: 'meteor', reward: 1000, root: 41.2 },
};
const BOSS_ORDER = ['inferno', 'tide', 'stone', 'storm', 'void', 'titan'];
const ULTS = ['METEOR RAIN', 'TSUNAMI', 'ROCK SPIKES', 'THUNDERSTORM', 'VOID PULL'];
const RAID = { first: 240, every: 600, lasts: 300 }; // seconds: first raid, time between raids, how long the Titan stays
const raid = { nextAt: 0, id: null, endsAt: 0 };
const easeOut = (k) => 1 - (1 - k) * (1 - k);
const r1 = (v) => Math.round(v * 10) / 10;
function bossHome(type) {
  const B = BOSSES[type];
  const isl = ISLANDS.find((i) => i.name === B.island) || ISLANDS[1];
  if (type === 'titan') return { x: isl.x, z: isl.z };
  const d = new V3(isl.x, 0, isl.z).normalize();
  return { x: isl.x + d.x * 5, z: isl.z + d.z * 5 };
}

// ---------- shared textures (made in code)
function radialTex(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const dotTex = radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
const shadowTex = radialTex('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');

// ---------- 3D models (loaded once, copied for each boss)
const gltfLoader = new GLTFLoader();
// soft studio reflections so the metal, armor and lava on the 3D bosses read clearly (bosses only)
let bossEnv = null;
function getBossEnv() {
  if (!bossEnv) {
    const pm = new THREE.PMREMGenerator(renderer);
    bossEnv = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  return bossEnv;
}
const bossModels = {};
function loadBossModel(type) {
  if (!bossModels[type]) {
    bossModels[type] = gltfLoader.loadAsync(`models/${BOSSES[type].file}.glb`)
      .then((g) => ({ root: g.scene, box: new THREE.Box3().setFromObject(g.scene) }))
      .catch((err) => { console.warn('boss model did not load', type, err); return null; });
  }
  return bossModels[type];
}
// Dissolve: the boss burns away into embers when beaten (glowing edge in its color).
function dissolveMaterial(src, u) {
  const m = src.clone();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDis = u.uDis;
    sh.uniforms.uEdge = u.uEdge;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDisPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDisPos = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDisPos; uniform float uDis; uniform vec3 uEdge;
float dh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dn(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh(i), dh(i + vec3(1.0, 0.0, 0.0)), f.x), mix(dh(i + vec3(0.0, 1.0, 0.0)), dh(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(dh(i + vec3(0.0, 0.0, 1.0)), dh(i + vec3(1.0, 0.0, 1.0)), f.x), mix(dh(i + vec3(0.0, 1.0, 1.0)), dh(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float dnv = dn(vDisPos * 9.0) * 0.75 + (1.0 - (vDisPos.y + 1.0) * 0.5) * 0.25;
  if (dnv < uDis) discard;
  if (uDis > 0.001 && dnv < uDis + 0.06) totalEmissiveRadiance += uEdge * 4.0;`);
  };
  m.customProgramCacheKey = () => 'eotf-dissolve';
  return m;
}
// stand-in shape shown for a moment while the 3D model loads (or if it can't load)
function makeStandIn(B) {
  const g = new THREE.Group();
  const s = B.h / 8;
  const rock = mat(0x2a2236, { flatShading: true });
  const glow = glowMat(B.color);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(3.2 * s, 3.4 * s, 2 * s), rock);
  torso.position.y = 4.4 * s;
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5 * s, 1.4 * s, 1.3 * s), rock);
  head.position.y = 6.9 * s;
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(1.0 * s, 0.2 * s, 0.1 * s), glow);
  eyes.position.set(0, 7.0 * s, 0.68 * s);
  const core = new THREE.Mesh(new THREE.BoxGeometry(1.4 * s, 1.2 * s, 0.2 * s), glow);
  core.position.set(0, 4.4 * s, 1.05 * s);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(2.6 * s, 2.7 * s, 1.2 * s), rock);
  legs.position.y = 1.35 * s;
  const arms = new THREE.Mesh(new THREE.BoxGeometry(5.4 * s, 1 * s, 1 * s), rock);
  arms.position.y = 5.6 * s;
  g.add(torso, head, eyes, core, legs, arms);
  return g;
}

function makeBossVisual(e) {
  const B = BOSSES[e.type];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const u = { uDis: { value: 0 }, uEdge: { value: new THREE.Color(B.color) } };
  const v = { B, body, u, mats: [], lastPos: new V3(e.x, e.y, e.z), speed: 0, phase: 0, stepSign: 1, anim: null, yaw: e.face || 0, hp: -1, rage: null, glowSet: -1 };
  v.stand = makeStandIn(B);
  body.add(v.stand);
  loadBossModel(e.type).then((m) => {
    if (!m || v.gone) return;
    const model = m.root.clone(true);
    const s = B.h / (m.box.max.y - m.box.min.y);
    model.scale.setScalar(s);
    model.position.set(-(m.box.min.x + m.box.max.x) / 2 * s, -m.box.min.y * s, -(m.box.min.z + m.box.max.z) / 2 * s);
    model.traverse((o) => {
      if (o.isMesh) {
        o.material = dissolveMaterial(o.material, u);
        o.material.envMap = getBossEnv();
        o.material.envMapIntensity = 0.9;
        v.mats.push(o.material);
      }
    });
    body.remove(v.stand);
    body.add(model);
    v.model = model;
    v.glowSet = -1;
  });
  // soft shadow on the ground
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(B.h * 0.75, B.h * 0.75), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);
  v.shadow = shadow;
  // floating element sparks around the boss
  const N = e.type === 'titan' ? 70 : 40;
  const pos = new Float32Array(N * 3);
  const seed = [];
  for (let i = 0; i < N; i++) seed.push({ a: Math.random() * Math.PI * 2, r: B.h * rand(0.25, 0.5), y: Math.random() * B.h, s: rand(0.4, 1.2) });
  const aGeo = new THREE.BufferGeometry();
  aGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const aura = new THREE.Points(aGeo, new THREE.PointsMaterial({ color: B.color, size: 0.32 * (B.h / 8), map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  aura.frustumCulled = false;
  root.add(aura);
  v.aura = { pts: aura, pos, seed, N };
  // glow behind the boss's chest
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: B.color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(B.h * 0.9);
  halo.position.y = B.h * 0.55;
  body.add(halo);
  v.halo = halo;
  // light beam used when the boss rises back
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(B.h * 0.22, B.h * 0.32, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: B.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.y = 30;
  beam.visible = false;
  root.add(beam);
  v.beam = beam;
  // health bar
  e.bar = makeHpBar(Math.max(5, B.h * 0.65));
  e.bar.sprite.position.set(0, B.h + 1.4 + (B.hover || 0), 0);
  root.add(e.bar.sprite);
  root.userData.boss = v;
  return root;
}
function bossLabel(e) {
  return (e.summoned ? 'SUMMONED ' : '') + BOSSES[e.type].name.toUpperCase() + (e.rage ? ' · RAGE' : '');
}
function startBossAnim(e, k, dur) {
  const v = e.mesh && e.mesh.userData.boss;
  if (v) v.anim = { k, t0: now(), dur };
}
function nearMe(e, d) {
  return headWorld().distanceTo(e.mesh.position) < d;
}
function bossStep(e, v) {
  const p = e.mesh.position;
  const big = v.B.h / 8;
  const dist = headWorld().distanceTo(p);
  if (dist > 40) return;
  burst(new V3(p.x + rand(-1, 1) * big, 0.2, p.z + rand(-1, 1) * big), 0x9a8a70, 5, 2.2);
  if (dist < 25) sfx('stomp');
  if (dist < 16) {
    const s = Math.min(0.8, (1 - dist / 16) * 0.5 * big);
    buzz('left', s, 40);
    buzz('right', s, 40);
  }
}
function updateBossVisual(e, dt, t) {
  const v = e.mesh.userData.boss;
  const B = v.B;
  const root = e.mesh;
  const p = root.position;
  const moved = Math.hypot(p.x - v.lastPos.x, p.z - v.lastPos.z);
  v.lastPos.copy(p);
  v.speed += (moved / Math.max(dt, 1e-3) - v.speed) * Math.min(1, dt * 5);
  const walking = e.alive && v.speed > 0.35;
  const big = B.h / 8;
  let lean = 0;
  let lift = 0;
  let sx = 1;
  let sy = 1;
  let roll = 0;
  let wob = 0;
  let glow = 0;
  if (walking && !B.hover) {
    v.phase += dt * (2.0 + v.speed * 0.8) / Math.sqrt(big);
    const s = Math.sin(v.phase);
    lift = Math.abs(s) * 0.14 * big;
    roll = s * 0.05;
    lean = 0.07;
    const sign = s >= 0 ? 1 : -1;
    if (sign !== v.stepSign) {
      v.stepSign = sign;
      bossStep(e, v);
    }
  } else {
    const br = Math.sin(t * 1.6 + e.hx);
    sy = 1 + br * 0.014;
    sx = 1 - br * 0.007;
    wob = Math.sin(t * 0.6 + e.hz) * 0.12;
    roll = Math.sin(t * 0.9) * 0.015;
  }
  if (B.hover) {
    lift += B.hover + Math.sin(t * 1.3) * 0.35;
    roll = Math.sin(t * 0.8) * 0.05;
    lean = walking ? 0.16 : 0;
  }
  if (e.rage) glow = 0.35 + 0.25 * Math.sin(t * 7);
  const a = v.anim;
  if (a) {
    const k = clamp((t - a.t0) / a.dur, 0, 1);
    if (a.k === 'windup') { lean = -0.3 * easeOut(k); lift += 0.5 * big * k; glow += k; }
    else if (a.k === 'slam') { lean = k < 0.3 ? THREE.MathUtils.lerp(-0.3, 0.4, k / 0.3) : 0.4 * (1 - (k - 0.3) / 0.7); }
    else if (a.k === 'ult') { lean = -0.4 * Math.sin(Math.min(1, k * 1.25) * Math.PI / 2); lift += 1.8 * big * Math.sin(k * Math.PI * 0.5); glow += 2 * k; sx = sy = 1 + 0.06 * k; }
    else if (a.k === 'release') { lean = 0.32 * (1 - k); lift += 1.8 * big * (1 - easeOut(k)); glow += 2 * (1 - k); }
    else if (a.k === 'roar') { const w = Math.sin(k * Math.PI); sx = sy = 1 + 0.1 * w; lean = -0.22 * w; wob = Math.sin(t * 34) * 0.06 * w; glow += 3 * w; }
    else if (a.k === 'die') {
      v.u.uDis.value = k;
      lean = 0.25 * k;
      lift -= 0.8 * big * k;
      if (Math.random() < 0.7) burst(new V3(p.x + rand(-1.5, 1.5) * big, rand(1, B.h), p.z + rand(-1.5, 1.5) * big), B.color, 2, 2.5);
    } else if (a.k === 'rise' || a.k === 'sink') {
      const kk = a.k === 'rise' ? easeOut(k) : 1 - easeOut(k);
      lift -= B.h * 1.05 * (1 - kk);
      v.u.uDis.value = 0;
      v.beam.visible = true;
      v.beam.material.opacity = 0.55 * Math.sin(k * Math.PI);
      v.beam.rotation.y += dt * 2;
      if (Math.random() < 0.8) burst(new V3(p.x + rand(-2, 2) * big, 0.3, p.z + rand(-2, 2) * big), B.color, 3, 4);
      glow += 1.5 * Math.sin(k * Math.PI);
    }
    if (k >= 1) {
      if (a.k === 'rise' || a.k === 'sink') v.beam.visible = false;
      if (a.k === 'ult') v.anim = { k: 'ultHold', t0: t, dur: 2.5 };
      else if (a.k === 'windup') v.anim = { k: 'windHold', t0: t, dur: 1 };
      else if (a.k === 'die') { v.dead = true; v.anim = null; }
      else v.anim = null;
    } else if (a.k === 'ultHold') { lean = -0.4; lift += 1.8 * big; glow += 2; }
    else if (a.k === 'windHold') { lean = -0.3; lift += 0.5 * big; glow += 1; }
  }
  if (e.alive) { v.dead = false; if (!a || (a.k !== 'die')) v.u.uDis.value = 0; }
  root.visible = e.alive || !!(v.anim && (v.anim.k === 'die' || v.anim.k === 'sink'));
  // face the target smoothly
  if (e.face !== undefined) {
    let d = e.face - v.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    v.yaw += d * Math.min(1, dt * 4);
  }
  root.rotation.y = v.yaw;
  v.body.rotation.set(lean, wob, roll);
  v.body.position.y = lift;
  v.body.scale.set(sx, sy, sx);
  v.shadow.material.opacity = clamp(1 - Math.max(0, lift) / (B.h * 0.6), 0.2, 1);
  // hit flash and rage glow
  e.flash = e.flash || 0;
  const g = e.flash > 0 ? 0.7 : glow * 0.22;
  if (Math.abs(g - v.glowSet) > 0.02) {
    v.glowSet = g;
    const col = e.flash > 0 ? 0xffffff : (e.rage ? 0xff2a1a : B.color);
    for (const m of v.mats) { m.emissive.setHex(col); m.emissiveIntensity = g; }
  }
  v.halo.material.opacity = 0.25 + glow * 0.18 + (e.flash > 0 ? 0.3 : 0);
  // sparks drift upward around the boss
  const A = v.aura;
  const spd = e.rage ? 2.2 : 1;
  for (let i = 0; i < A.N; i++) {
    const s = A.seed[i];
    s.y += dt * s.s * spd * (B.hover ? 0.6 : 1.1);
    s.a += dt * 0.4 * s.s * spd;
    if (s.y > B.h * 1.1) s.y = 0;
    A.pos[i * 3] = Math.cos(s.a) * s.r;
    A.pos[i * 3 + 1] = s.y + lift * 0.5;
    A.pos[i * 3 + 2] = Math.sin(s.a) * s.r;
  }
  A.pts.geometry.attributes.position.needsUpdate = true;
  A.pts.visible = root.visible && !v.dead;
  if (v.hp !== e.hp || v.rage !== !!e.rage) {
    v.hp = e.hp;
    v.rage = !!e.rage;
    drawHpBar(e.bar, e.hp / e.maxHp, bossLabel(e));
  }
}

function makeHpBar(width) {
  const s = makeTextSprite(width, width * 0.12);
  s.sprite.visible = true;
  return s;
}
function drawHpBar(bar, frac, label) {
  const c = bar.canvas.getContext('2d');
  const W = bar.canvas.width;
  const H = bar.canvas.height;
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(c, 0, 0, W, H, H / 2);
  c.fill();
  c.fillStyle = frac > 0.5 ? '#ff7a1a' : '#ff2a2a';
  roundRect(c, 6, 6, Math.max(H, (W - 12) * frac), H - 12, (H - 12) / 2);
  c.fill();
  if (label) {
    c.fillStyle = '#fff';
    c.font = `bold ${Math.round(H * 0.56)}px system-ui`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(label, W / 2, H / 2, W - 30);
  }
  bar.tex.needsUpdate = true;
}

// ---------- enemies list (wisps + bosses). The host runs them; everyone sees them.
const enemies = new Map();
let enemySeq = 0;
function makeWispMesh(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), glowMat(color));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.18, 0.12, 0.45);
  eyeR.position.set(0.18, 0.12, 0.45);
  g.add(body, core, eyeL, eyeR);
  g.userData.body = body;
  return g;
}
function addEnemy(e) {
  if (e.kind === 'boss') e.type = BOSSES[e.type] ? e.type : 'inferno';
  const mesh = e.kind === 'boss' ? makeBossVisual(e) : makeWispMesh(e.color);
  mesh.position.set(e.x, e.y, e.z);
  scene.add(mesh);
  e.mesh = mesh;
  e.target = new V3(e.x, e.y, e.z);
  e.flash = 0;
  enemies.set(e.id, e);
  return e;
}
function spawnWisps() {
  const colors = { 'Fire Island': 0xff5a00, 'Water Island': 0x0096ff, 'Earth Island': 0x7bd34a, 'Storm Island': 0xffe600, 'Void Isle': 0xb400ff };
  for (const isl of ISLANDS.slice(1)) {
    if (!colors[isl.name]) continue;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const hx = isl.x + Math.cos(a) * 8;
      const hz = isl.z + Math.sin(a) * 8;
      addEnemy({ id: 'w' + enemySeq++, kind: 'wisp', color: colors[isl.name], x: hx, y: 1.5, z: hz, hx, hz, hp: 40, maxHp: 40, alive: true, respawnAt: 0, island: isl.name, reward: 10 });
    }
  }
}
function spawnBoss(type, x, z, opts = {}) {
  const B = BOSSES[type];
  const t = now();
  const e = addEnemy({
    id: 'b' + enemySeq++, kind: 'boss', type, x, y: 0, z, hx: x, hz: z, hp: B.hp, maxHp: B.hp, alive: true, respawnAt: 0,
    reward: B.reward, summoned: !!opts.summoned, raid: !!opts.raid, rage: false, engaged: false, face: 0,
    state: 'idle', stateUntil: 0, nextProj: t + 3, nextSlam: t + 2, nextUlt: t + 14, ultIx: 0, hitters: new Set(),
  });
  if (opts.rise) {
    e.state = 'rise';
    e.stateUntil = t + 2.6;
    startBossAnim(e, 'rise', 2.6);
  }
  if (net.isHost) {
    net.send({ t: 'enemyNew', e: packEnemyFull(e) });
    if (opts.rise) net.send({ t: 'bfx', id: e.id, k: 'rise', raid: !!opts.raid });
  }
  if (opts.rise) onBossFx({ id: e.id, k: 'rise', raid: !!opts.raid }, true);
  return e;
}
function spawnIslandBosses() {
  for (const type of BOSS_ORDER) {
    if (type === 'titan') continue;
    const h = bossHome(type);
    spawnBoss(type, h.x, h.z);
  }
}
function clearSummoned() {
  for (const [id, e] of enemies) {
    if (e.summoned) removeEnemy(id);
  }
  net.send({ t: 'enemyGone', ids: 'summoned' });
}
function removeEnemy(id) {
  const e = enemies.get(id);
  if (!e) return;
  if (e.mesh.userData.boss) e.mesh.userData.boss.gone = true;
  scene.remove(e.mesh);
  enemies.delete(id);
}
const packEnemyFull = (e) => ({ id: e.id, kind: e.kind, type: e.type, color: e.color, x: e.x, y: e.y, z: e.z, hp: e.hp, maxHp: e.maxHp, alive: e.alive, summoned: !!e.summoned, raid: !!e.raid, rage: !!e.rage, engaged: !!e.engaged, reward: e.reward, face: e.face || 0 });

// players the enemies can chase (me + others)
function targets() {
  const list = [];
  if (now() > me.deadUntil) {
    const h = headWorld();
    list.push({ id: net.myId, x: h.x, y: h.y, z: h.z });
  }
  for (const p of net.players.values()) if (p.head) list.push({ id: p.id, x: p.head.x, y: p.head.y, z: p.head.z });
  return list;
}
function hostUpdateEnemies(dt) {
  const t = now();
  const ts = targets();
  hostRaid(t);
  for (const e of enemies.values()) {
    if (!e.alive) {
      if (!e.summoned && !e.raid && e.respawnAt && t > e.respawnAt) {
        // back from the dead: rise out of the ground at full health
        e.alive = true;
        e.hp = e.maxHp;
        e.x = e.hx;
        e.z = e.hz;
        e.y = e.kind === 'boss' ? 0 : 1.5;
        e.respawnAt = 0;
        if (e.kind === 'boss') {
          e.rage = false;
          e.hitters = new Set();
          e.state = 'rise';
          e.stateUntil = t + 2.6;
          e.nextUlt = t + 14;
          const m = { t: 'bfx', id: e.id, k: 'rise' };
          onBossFx(m);
          net.send(m);
        }
      }
      continue;
    }
    let near = null;
    let nd = 1e9;
    for (const p of ts) {
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      if (d < nd) { nd = d; near = p; }
    }
    if (e.kind === 'wisp') {
      if (near && nd < 22) {
        const dx = near.x - e.x;
        const dz = near.z - e.z;
        const len = Math.hypot(dx, dz) || 1;
        if (len > 0.9) {
          e.x += (dx / len) * 3.2 * dt;
          e.z += (dz / len) * 3.2 * dt;
        }
        e.y += ((near.y - 0.3) - e.y) * dt * 2;
      } else {
        e.x += (e.hx - e.x) * dt * 0.5;
        e.z += (e.hz - e.z) * dt * 0.5;
        e.y = 1.5 + Math.sin(t * 2 + e.hx) * 0.3;
      }
      continue;
    }
    hostBoss(e, t, dt, near, nd, ts);
  }
}
// One boss's brain (host only). Bosses never heal: health only goes down until they're beaten.
function hostBoss(e, t, dt, near, nd, ts) {
  const B = BOSSES[e.type];
  const big = B.h / 8;
  const busy = ['rise', 'roar', 'windup', 'ult', 'sink'].includes(e.state);
  if (busy && t < e.stateUntil) return;
  if (busy) {
    const was = e.state;
    e.state = 'idle';
    if (was === 'windup') {
      const s = { t: 'slam', id: e.id, at: [r1(e.x), 0, r1(e.z)], r: 7 * big };
      doSlam(s);
      net.send(s);
    } else if (was === 'ult') hostUlt(e, ts);
    else if (was === 'sink') { removeEnemy(e.id); net.send({ t: 'enemyGone', ids: [e.id] }); return; }
  }
  // rage at half health (once)
  if (!e.rage && e.hp <= e.maxHp * 0.5) {
    e.rage = true;
    e.state = 'roar';
    e.stateUntil = t + 1.6;
    const m = { t: 'bfx', id: e.id, k: 'roar' };
    onBossFx(m);
    net.send(m);
    return;
  }
  const rageMul = e.rage ? 1.3 : 1;
  const aggro = 40 * Math.max(1, big * 0.8);
  const home = islandAt(e.hx, e.hz) || { x: e.hx, z: e.hz, r: 16 };
  e.engaged = !!(near && nd < aggro);
  if (!e.engaged) {
    // nobody close: walk home (no healing)
    const dx = e.hx - e.x;
    const dz = e.hz - e.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.5) {
      e.x += (dx / len) * B.speed * 0.6 * dt;
      e.z += (dz / len) * B.speed * 0.6 * dt;
      e.face = Math.atan2(dx, dz);
    }
    e.nextUlt = Math.max(e.nextUlt, t + 6);
    return;
  }
  const dx = near.x - e.x;
  const dz = near.z - e.z;
  const len = Math.hypot(dx, dz) || 1;
  e.face = Math.atan2(dx, dz);
  if (len > 5 * big) {
    let nx = e.x + (dx / len) * B.speed * rageMul * dt;
    let nz = e.z + (dz / len) * B.speed * rageMul * dt;
    const hd = Math.hypot(nx - home.x, nz - home.z);
    const lim = Math.max(3, home.r - 3 * big);
    if (hd > lim) {
      nx = home.x + ((nx - home.x) / hd) * lim;
      nz = home.z + ((nz - home.z) / hd) * lim;
    }
    e.x = nx;
    e.z = nz;
  }
  if (t > e.nextUlt) {
    e.state = 'ult';
    e.stateUntil = t + 1.5;
    e.nextUlt = t + (e.rage ? 13 : 20);
    let u = B.ult;
    if (u === 'ALL') u = ULTS[e.ultIx++ % ULTS.length];
    e.pendingUlt = u;
    const m = { t: 'bfx', id: e.id, k: 'ult', u };
    onBossFx(m);
    net.send(m);
    return;
  }
  if (nd < 7 * big && t > e.nextSlam) {
    e.state = 'windup';
    e.stateUntil = t + 0.9;
    e.nextSlam = t + (e.rage ? 2.4 : 3.4);
    const m = { t: 'bfx', id: e.id, k: 'windup' };
    onBossFx(m);
    net.send(m);
    return;
  }
  if (t > e.nextProj) {
    e.nextProj = t + (e.rage ? 2.2 : 3.2);
    const to = [r1(near.x + rand(-1.5, 1.5)), 0, r1(near.z + rand(-1.5, 1.5))];
    if (B.proj === 'bolt') {
      const m = { t: 'strikes', k: 'bolt', spots: [[to[0], to[2], 0]] };
      runStrikes(m);
      net.send(m);
    } else {
      const m = { t: 'meteor', k: B.proj, from: [r1(e.x), r1(B.h * 0.85), r1(e.z)], to, dur: 1.5, r: 2.6 * Math.min(big, 1.5), dmg: 16 };
      startMeteor(m);
      net.send(m);
    }
  }
}
// the big move, worked out by the host and played the same way on every headset
function hostUlt(e, ts) {
  const B = BOSSES[e.type];
  const u = e.pendingUlt || B.ult;
  const big = B.h / 8;
  const near = ts.filter((p) => Math.hypot(p.x - e.x, p.z - e.z) < 45 * Math.max(1, big * 0.7));
  const m = { t: 'ultgo', id: e.id, u, at: [r1(e.x), r1(e.z)], big: +big.toFixed(2) };
  const spots = [];
  if (u === 'METEOR RAIN') {
    for (const p of near) for (let i = 0; i < 3; i++) spots.push([r1(p.x + rand(-2.5, 2.5)), r1(p.z + rand(-2.5, 2.5)), +(i * 0.7).toFixed(2)]);
    for (let i = 0; i < 9; i++) { const a = rand(0, 6.28); const r = rand(4, 16 * big); spots.push([r1(e.x + Math.cos(a) * r), r1(e.z + Math.sin(a) * r), +rand(0, 2.2).toFixed(2)]); }
  } else if (u === 'ROCK SPIKES') {
    for (const p of near.slice(0, 4)) {
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const len = Math.hypot(dx, dz) || 1;
      const n = Math.min(16, Math.ceil((len + 4) / 1.8));
      for (let i = 1; i <= n; i++) spots.push([r1(e.x + (dx / len) * i * 1.8), r1(e.z + (dz / len) * i * 1.8), +(i * 0.09).toFixed(2)]);
    }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; spots.push([r1(e.x + Math.cos(a) * 5 * big), r1(e.z + Math.sin(a) * 5 * big), 0]); }
  } else if (u === 'THUNDERSTORM') {
    for (const p of near) for (let i = 0; i < 3; i++) spots.push([r1(p.x + rand(-1, 1)), r1(p.z + rand(-1, 1)), +(i * 1.2).toFixed(2)]);
    for (let i = 0; i < 12; i++) { const a = rand(0, 6.28); const r = rand(3, 20 * big); spots.push([r1(e.x + Math.cos(a) * r), r1(e.z + Math.sin(a) * r), +rand(0, 3.2).toFixed(2)]); }
  } else if (u === 'TSUNAMI') {
    m.gap = +rand(0, 6.28).toFixed(2);
  }
  if (spots.length) m.spots = spots.slice(0, 70);
  runUlt(m);
  net.send(m);
}
function hostRaid(t) {
  if (!raid.nextAt) raid.nextAt = t + RAID.first;
  const ti = raid.id && enemies.get(raid.id);
  if (raid.id && !ti) { raid.id = null; raid.nextAt = t + RAID.every; }
  if (!raid.id && t > raid.nextAt) {
    const h = bossHome('titan');
    const e = spawnBoss('titan', h.x, h.z, { raid: true, rise: true });
    raid.id = e.id;
    raid.endsAt = t + RAID.lasts;
  }
  if (ti && ti.alive && t > raid.endsAt && ti.state !== 'sink') {
    ti.state = 'sink';
    ti.stateUntil = t + 2.8;
    const m = { t: 'bfx', id: ti.id, k: 'sink' };
    onBossFx(m);
    net.send(m);
  }
}
function adminStartRaid() {
  if (net.isHost) {
    if (raid.id && enemies.get(raid.id)) return toast('The Titan is already here');
    raid.nextAt = 1;
  } else net.send({ t: 'adminRaid' });
  toast('⚔ RAID STARTING!');
}

// ---------- what everyone sees and feels when a boss does something
function onBossFx(m, fromSpawn) {
  const e = enemies.get(m.id);
  if (!e || e.kind !== 'boss') return;
  const B = BOSSES[e.type];
  const close = nearMe(e, 70);
  if (m.k === 'windup') startBossAnim(e, 'windup', 0.9);
  else if (m.k === 'roar') {
    e.rage = true;
    startBossAnim(e, 'roar', 1.6);
    if (close) { banner(`${B.name.toUpperCase()} IS ENRAGED!`, '#ff5a3a'); sfx('roar'); buzzBoth(0.6, 300); }
  } else if (m.k === 'ult') {
    startBossAnim(e, 'ult', 1.5);
    if (close) { banner(`${m.u}!`, '#' + B.color.toString(16).padStart(6, '0')); sfx('charge'); }
  } else if (m.k === 'rise') {
    e.alive = true;
    e.hp = e.maxHp;
    e.rage = false;
    e.flash = 0;
    const v = e.mesh.userData.boss;
    if (v) { v.u.uDis.value = 0; v.dead = false; v.lastPos.copy(e.mesh.position); }
    if (!fromSpawn || !net.isHost) startBossAnim(e, 'rise', 2.6);
    if (m.raid || e.raid) { banner('⚠ THE FORGOTTEN TITAN RISES!', '#ff6ef7', 4); toast('Raid! Head to the Titan Arena', 5); sfx('roar'); }
    else if (close) { banner(`${B.name.toUpperCase()} RETURNS!`, '#ffcd3c'); sfx('rise'); }
  } else if (m.k === 'sink') {
    startBossAnim(e, 'sink', 2.8);
    banner('The Titan sinks back into the deep...', '#c9b8ff', 3);
  }
}
function buzzBoth(s, ms) { buzz('left', s, ms); buzz('right', s, ms); }

// ---------- boss attacks: thrown rocks/orbs, slams, and the 5 big moves
const meteors = [];
const PROJ = {
  meteor: { geo: new THREE.DodecahedronGeometry(0.9, 0), mat: glowMat(0xff4a00), warn: 0xff2a00, burst: 0xff5500 },
  water: { geo: new THREE.SphereGeometry(0.8, 14, 10), mat: new THREE.MeshStandardMaterial({ color: 0x2fb7ff, emissive: 0x0a6fd0, emissiveIntensity: 1, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 }), warn: 0x2fb7ff, burst: 0x9fe4ff },
  boulder: { geo: new THREE.DodecahedronGeometry(1.0, 0), mat: mat(0x6e5a44, { flatShading: true }), warn: 0x6dff8a, burst: 0x9a8a70 },
  void: { geo: new THREE.IcosahedronGeometry(0.85, 1), mat: glowMat(0xb04dff), warn: 0xb04dff, burst: 0xd9a0ff },
};
const warnGeo = new THREE.RingGeometry(0.8, 1, 32);
function warnRing(x, z, r, color, secs) {
  const m = new THREE.Mesh(warnGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.06, z);
  m.scale.setScalar(r);
  scene.add(m);
  const t0 = now();
  addHazard({ update: () => { const k = (now() - t0) / secs; m.material.opacity = 0.35 + 0.45 * Math.abs(Math.sin(k * 12)); return k >= 1; }, cleanup: () => { scene.remove(m); m.material.dispose(); } });
  return m;
}
function startMeteor(m) {
  const P = PROJ[m.k] || PROJ.meteor;
  const mesh = new THREE.Mesh(P.geo, P.mat);
  scene.add(mesh);
  const r = m.r || 3;
  meteors.push({ mesh, from: new V3(...m.from), to: new V3(...m.to), dur: m.dur, t0: now(), r, dmg: m.dmg || 25, P });
  warnRing(m.to[0], m.to[2], r, P.warn, m.dur);
}
function updateMeteors() {
  const t = now();
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    const k = (t - m.t0) / m.dur;
    if (k >= 1) {
      scene.remove(m.mesh);
      meteors.splice(i, 1);
      burst(m.to, m.P.burst, 20, 4);
      sfx('boom');
      const f = feetWorld();
      if (Math.hypot(f.x - m.to.x, f.z - m.to.z) < m.r * Math.max(1, me.scale * 0.6) && Math.abs(f.y - m.to.y) < 4 * me.scale) hurt(m.dmg);
      continue;
    }
    m.mesh.position.lerpVectors(m.from, m.to, k);
    m.mesh.position.y += Math.sin(k * Math.PI) * 6;
    m.mesh.rotation.x += 0.2;
    m.mesh.rotation.z += 0.13;
  }
}
function doSlam(s) {
  const e = s.id && enemies.get(s.id);
  const r = s.r || 7;
  if (e) startBossAnim(e, 'slam', 0.55);
  const at = new V3(s.at[0], 0.3, s.at[2]);
  setTimeout(() => {
    burst(at, 0xff9a3a, 30, 7);
    ring(at, e ? BOSSES[e.type].color : 0xff7a1a, r);
    sfx('boom');
    const f = feetWorld();
    const d = Math.hypot(f.x - s.at[0], f.z - s.at[2]);
    if (d < r + 6) buzzBoth(Math.min(1, 1.2 - d / (r + 6)), 160);
    if (d < r && f.y < 2) hurt(18);
  }, 160);
}

// hazards: anything that plays out over time (spikes, lightning, waves, the void pull)
const hazards = [];
function addHazard(h) { hazards.push(h); }
function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    if (h.update(dt)) {
      if (h.cleanup) h.cleanup();
      hazards.splice(i, 1);
    }
  }
}
function runUlt(m) {
  const e = enemies.get(m.id);
  if (e) startBossAnim(e, 'release', 0.6);
  const big = m.big || 1;
  if (m.u === 'METEOR RAIN') {
    for (const [x, z, d] of m.spots || []) {
      setTimeout(() => startMeteor({ k: 'meteor', from: [x + rand(-6, 6), 30, z + rand(-6, 6)], to: [x, 0, z], dur: 1.3, r: 3, dmg: 18 }), d * 1000);
    }
  } else if (m.u === 'ROCK SPIKES' || m.u === 'THUNDERSTORM') {
    runStrikes({ k: m.u === 'ROCK SPIKES' ? 'spike' : 'bolt', spots: m.spots || [], storm: m.u === 'THUNDERSTORM' ? m.at : null, big });
  } else if (m.u === 'TSUNAMI') tsunami(m.at[0], m.at[1], m.gap || 0, big);
  else if (m.u === 'VOID PULL') voidPull(m.at[0], m.at[1], big);
}
const spikeGeo = new THREE.ConeGeometry(0.9, 3.4, 6);
const spikeMat = mat(0x7a6a52, { flatShading: true });
const boltMat = new THREE.LineBasicMaterial({ color: 0xe8f6ff });
function runStrikes(m) {
  if (m.storm) stormCloud(m.storm[0], m.storm[1], m.big || 1);
  for (const [x, z, d] of m.spots) {
    setTimeout(() => {
      if (m.k === 'spike') {
        warnRing(x, z, 1.6, 0x6dff8a, 0.7);
        setTimeout(() => {
          const s = new THREE.Mesh(spikeGeo, spikeMat);
          s.position.set(x, -1.7, z);
          s.rotation.set(rand(-0.15, 0.15), rand(0, 3), rand(-0.15, 0.15));
          scene.add(s);
          burst(new V3(x, 0.3, z), 0x9a8a70, 8, 4);
          sfx('stomp');
          const f = feetWorld();
          if (Math.hypot(f.x - x, f.z - z) < 1.6 && f.y < 2.5) hurt(18);
          const t0 = now();
          addHazard({ update: () => { const k = now() - t0; s.position.y = k < 0.15 ? -1.7 + (k / 0.15) * 3.4 : k < 1.4 ? 1.7 : 1.7 - (k - 1.4) * 4; return k > 2.3; }, cleanup: () => scene.remove(s) });
        }, 700);
      } else {
        warnRing(x, z, 2.4, 0x9fe4ff, 1.0);
        setTimeout(() => lightning(x, z), 1000);
      }
    }, d * 1000);
  }
}
function lightning(x, z) {
  const pts = [];
  let px = x;
  let pz = z;
  for (let y = 40; y >= 0; y -= 4) {
    pts.push(new V3(px, y, pz));
    px = x + rand(-1.2, 1.2);
    pz = z + rand(-1.2, 1.2);
  }
  pts.push(new V3(x, 0, z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), boltMat);
  scene.add(line);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xcfeeff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flash.position.set(x, 1.5, z);
  flash.scale.setScalar(9);
  scene.add(flash);
  burst(new V3(x, 0.3, z), 0xcfeeff, 14, 6);
  sfx('zap');
  const f = feetWorld();
  const d = Math.hypot(f.x - x, f.z - z);
  if (d < 2.4 && f.y < 3) hurt(18);
  if (d < 10) buzzBoth(0.5, 80);
  const t0 = now();
  addHazard({ update: () => { const k = (now() - t0) / 0.25; flash.material.opacity = 1 - k; return k >= 1; }, cleanup: () => { scene.remove(line); scene.remove(flash); line.geometry.dispose(); } });
}
function stormCloud(x, z, big) {
  const cloud = new THREE.Mesh(new THREE.CylinderGeometry(22 * big, 26 * big, 2, 24), new THREE.MeshBasicMaterial({ color: 0x23283a, transparent: true, opacity: 0, depthWrite: false }));
  cloud.position.set(x, 24, z);
  scene.add(cloud);
  const t0 = now();
  addHazard({ update: () => { const k = (now() - t0) / 5; cloud.material.opacity = 0.75 * Math.sin(Math.min(1, k) * Math.PI); return k >= 1; }, cleanup: () => { scene.remove(cloud); cloud.geometry.dispose(); cloud.material.dispose(); } });
}
function tsunami(x, z, gap, big) {
  const GAP = 1.1; // radians of calm water: get there to be safe
  const geo = new THREE.CylinderGeometry(1, 1, 3 * big, 48, 1, true, gap + GAP / 2, Math.PI * 2 - GAP);
  const wave = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2fb7ff, emissive: 0x0a5fb0, emissiveIntensity: 0.6, transparent: true, opacity: 0.75, side: THREE.DoubleSide, roughness: 0.15, depthWrite: false }));
  wave.position.set(x, 1.5 * big, z);
  scene.add(wave);
  const foam = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 6, 48, Math.PI * 2 - GAP), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  foam.rotation.set(Math.PI / 2, 0, -(gap + GAP / 2) + Math.PI / 2);
  foam.position.set(x, 3 * big, z);
  scene.add(foam);
  sfx('wave');
  const t0 = now();
  const maxR = 32 * big;
  const speed = 9;
  let hit = false;
  addHazard({
    update: () => {
      const R = Math.max(0.5, (now() - t0) * speed);
      wave.scale.set(R, 1, R);
      foam.scale.set(R, R, 1);
      wave.material.opacity = 0.75 * (1 - R / maxR);
      if (!hit) {
        const f = feetWorld();
        const d = Math.hypot(f.x - x, f.z - z);
        let ang = Math.atan2(f.x - x, f.z - z) - gap;
        ang = Math.atan2(Math.sin(ang), Math.cos(ang));
        if (Math.abs(d - R) < 1.2 && Math.abs(ang) > GAP / 2 && f.y < 3 * big) {
          hit = true;
          hurt(25);
          buzzBoth(0.8, 200);
        }
      }
      return R >= maxR;
    },
    cleanup: () => { scene.remove(wave); scene.remove(foam); geo.dispose(); foam.geometry.dispose(); wave.material.dispose(); },
  });
}
function voidPull(x, z, big) {
  const r = 24 * big;
  const blast = 7 * big;
  const swirl = new THREE.Mesh(new THREE.RingGeometry(0.2, 1, 48), new THREE.MeshBasicMaterial({ color: 0xb04dff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  swirl.rotation.x = -Math.PI / 2;
  swirl.position.set(x, 0.08, z);
  scene.add(swirl);
  const center = new V3(x, 3, z);
  sfx('void');
  const t0 = now();
  addHazard({
    update: (dt) => {
      const k = (now() - t0) / 2.8;
      swirl.scale.setScalar(r * (1 - k * 0.8));
      swirl.rotation.z += dt * 5;
      if (Math.random() < 0.8) {
        const a = rand(0, 6.28);
        burst(new V3(x + Math.cos(a) * r * 0.8, 1, z + Math.sin(a) * r * 0.8), 0xb04dff, 2, 3);
      }
      const f = feetWorld();
      const d = Math.hypot(f.x - x, f.z - z);
      if (k < 1 && d < r && d > 1.5 && now() > me.deadUntil) {
        // gentle pull toward the Wraith (slower if you're flying)
        const pull = (me.flying ? 1.2 : 2.2) * dt;
        moveRig(new V3((x - f.x) / d * pull, 0, (z - f.z) / d * pull));
      }
      if (k >= 1) {
        burst(center, 0xd9a0ff, 50, 10);
        ring(center, 0xb04dff, blast);
        sfx('boom');
        if (d < blast) { hurt(28); buzzBoth(1, 250); }
        return true;
      }
      return false;
    },
    cleanup: () => { scene.remove(swirl); swirl.geometry.dispose(); swirl.material.dispose(); },
  });
}

// ---------- syncing enemies from the host
let lastEnemySend = 0;
function hostSendEnemies() {
  if (now() - lastEnemySend < 0.1 || !net.conns.size) return;
  lastEnemySend = now();
  const list = [];
  for (const e of enemies.values()) list.push([e.id, +e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2), Math.round(e.hp), e.alive ? 1 : 0, +(e.face || 0).toFixed(2), e.rage ? 1 : 0, e.engaged ? 1 : 0]);
  net.send({ t: 'enemies', l: list });
}
function applyEnemyList(l) {
  for (const [id, x, y, z, hp, alive, face, rage, engaged] of l) {
    const e = enemies.get(id);
    if (!e) continue;
    e.target.set(x, y, z);
    if (hp < e.hp) e.flash = 0.15;
    e.hp = hp;
    if (alive && !e.alive && e.kind === 'boss') {
      // missed the rise message: still show the boss
      const v = e.mesh.userData.boss;
      if (v) { v.u.uDis.value = 0; v.dead = false; }
    }
    e.alive = !!alive;
    e.face = face;
    e.rage = !!rage;
    e.engaged = !!engaged;
  }
}
function damageEnemy(id, dmg, by) {
  // host only
  const e = enemies.get(id);
  if (!e || !e.alive) return;
  if (e.kind === 'boss' && e.state === 'rise') return; // can't be hit while rising
  e.hp -= dmg;
  e.flash = 0.15;
  if (e.hitters && by) e.hitters.add(by);
  if (e.hp <= 0) {
    e.hp = 0;
    e.alive = false;
    e.state = 'dead';
    e.respawnAt = now() + (e.kind === 'boss' ? 45 : 20);
    const k = { t: 'kill', id, by, reward: e.reward, kind: e.kind, all: e.hitters ? [...e.hitters] : [by] };
    onKill(k);
    net.send(k);
    if (e.summoned || e.raid) setTimeout(() => { removeEnemy(id); net.send({ t: 'enemyGone', ids: [id] }); }, 3000);
  }
}
function hitEnemy(id, dmg) {
  const e = enemies.get(id);
  if (!e || !e.alive) return;
  e.flash = 0.15;
  sfx('hit');
  if (e.kind === 'boss') {
    const B = BOSSES[e.type];
    const p = e.mesh.position;
    damageNumber(new V3(p.x + rand(-1, 1), p.y + B.h * rand(0.6, 0.9) + (B.hover || 0), p.z + rand(-1, 1)), Math.round(dmg));
  }
  if (net.isHost) damageEnemy(id, dmg, net.myId);
  else net.send({ t: 'hit', id, dmg, by: net.myId });
}
function onKill(k) {
  const e = enemies.get(k.id);
  if (e) {
    e.alive = false;
    if (e.kind === 'boss') {
      startBossAnim(e, 'die', 2.6);
      const B = BOSSES[e.type];
      burst(new V3(e.mesh.position.x, B.h * 0.5, e.mesh.position.z), B.color, 50, 10);
      if (nearMe(e, 70)) { banner(`${B.name.toUpperCase()} DEFEATED!`, '#ffcd3c', 3); music.victory(); }
    } else burst(e.mesh.position, 0xffffff, 18, 5);
  }
  const mine = k.all ? k.all.includes(net.myId) : k.by === net.myId;
  if (mine) {
    me.coins += k.reward;
    persist();
    sfx('coin');
    toast(k.kind === 'boss' ? `BOSS DOWN! +${k.reward} coins` : `+${k.reward} coins`);
  }
  if (k.kind === 'boss') { sfx('boom'); buzzBoth(0.7, 300); }
}
function updateEnemyVisuals(dt) {
  const t = now();
  for (const e of enemies.values()) {
    const m = e.mesh;
    if (net.isHost) e.target.set(e.x, e.y, e.z);
    m.position.lerp(e.target, net.isHost ? 1 : clamp(dt * 10, 0, 1));
    if (!net.isHost) { e.x = m.position.x; e.y = m.position.y; e.z = m.position.z; }
    if (e.kind === 'wisp') {
      m.visible = e.alive;
      m.rotation.y += dt * 1.5;
      const s = 1 + Math.sin(t * 5 + e.hx) * 0.06;
      m.scale.setScalar(s);
      m.userData.body.material.emissiveIntensity = e.flash > 0 ? 4 : 1.4;
    } else updateBossVisual(e, dt, t);
    e.flash = Math.max(0, e.flash - dt);
  }
}
// where shots hit a boss: a ball around its chest
function bossHitSphere(e) {
  const B = BOSSES[e.type];
  const p = e.mesh.position;
  return { c: new V3(p.x, p.y + B.h * 0.55 + (B.hover || 0), p.z), r: B.h * 0.3 };
}

// ---------- floating damage numbers
const dmgPool = [];
for (let i = 0; i < 10; i++) {
  const s = makeTextSprite(0.9, 0.45);
  scene.add(s.sprite);
  dmgPool.push({ s, until: 0, t0: 0, from: new V3() });
}
let dmgNext = 0;
function damageNumber(pos, n) {
  const d = dmgPool[dmgNext++ % dmgPool.length];
  drawTextSprite(d.s, String(n), n >= 40 ? '#ffcd3c' : '#ffffff', null);
  d.from.copy(pos);
  d.t0 = now();
  d.until = d.t0 + 0.9;
  d.s.sprite.visible = true;
}
function updateDamageNumbers() {
  const t = now();
  for (const d of dmgPool) {
    if (!d.s.sprite.visible) continue;
    const k = (t - d.t0) / 0.9;
    if (k >= 1) { d.s.sprite.visible = false; continue; }
    d.s.sprite.position.set(d.from.x, d.from.y + k * 1.6, d.from.z);
    d.s.sprite.material.opacity = 1 - k * k;
    const sc = 1.6 * (1 + 0.3 * Math.sin(Math.min(1, k * 4) * Math.PI));
    d.s.sprite.scale.set(sc, sc * 0.5, 1);
  }
}

// ---------- big banners (in front of your eyes in VR, top of the screen on a computer)
const bannerSprite = makeTextSprite(1.5, 0.22);
camera.add(bannerSprite.sprite);
bannerSprite.sprite.position.set(0, 0.2, -1.3);
let bannerUntil = 0;
const bannerEl = document.createElement('div');
bannerEl.style.cssText = 'position:fixed;left:50%;top:7%;transform:translateX(-50%);z-index:4;font:800 34px system-ui,sans-serif;letter-spacing:1px;text-shadow:0 2px 10px #000,0 0 24px rgba(0,0,0,.6);pointer-events:none;display:none;text-align:center;white-space:nowrap';
document.body.appendChild(bannerEl);
function banner(text, color = '#ffcd3c', secs = 2.6) {
  bannerUntil = now() + secs;
  drawTextSprite(bannerSprite, text, color, 'rgba(25,5,20,0.72)');
  bannerSprite.sprite.visible = renderer.xr.isPresenting;
  bannerEl.textContent = text;
  bannerEl.style.color = color;
  bannerEl.style.display = renderer.xr.isPresenting ? 'none' : 'block';
}
function updateBanner() {
  if (bannerUntil && now() > bannerUntil) {
    bannerUntil = 0;
    bannerSprite.sprite.visible = false;
    bannerEl.style.display = 'none';
  }
}

// ---------- boss music (made in code): drums + bass in the boss's key, faster when it rages
const music = (() => {
  let gain = null;
  let timer = null;
  let step = 0;
  let next = 0;
  let noise = null;
  let theme = null;
  const PROG = [0, 8, 10, 7]; // i - VI - VII - v
  const BASS = [0, 0, 12, 0, 7, 0, 10, 12, 0, 0, 12, 0, 7, 10, 7, 3];
  function ctx() { return ac(); }
  function noiseBuf(c) {
    if (noise) return noise;
    noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  function hit(c, t, kind) {
    const g = c.createGain();
    g.connect(gain);
    if (kind === 'kick') {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.25);
    } else {
      const s = c.createBufferSource();
      s.buffer = noiseBuf(c);
      const f = c.createBiquadFilter();
      f.type = kind === 'snare' ? 'bandpass' : 'highpass';
      f.frequency.value = kind === 'snare' ? 1800 : 7000;
      s.connect(f);
      f.connect(g);
      const len = kind === 'snare' ? 0.16 : 0.04;
      g.gain.setValueAtTime(kind === 'snare' ? 0.5 : 0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      s.start(t);
      s.stop(t + len + 0.02);
    }
  }
  function note(c, t, freq, len, type, vol, cutoff) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(f);
    f.connect(g);
    g.connect(gain);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  function tick() {
    const c = ctx();
    if (!theme) return;
    const bpm = theme.rage ? 146 : 118;
    const sixteenth = 60 / bpm / 4;
    while (next < c.currentTime + 0.15) {
      const s = step % 16;
      const bar = Math.floor(step / 16) % 4;
      const root = theme.root * Math.pow(2, PROG[bar] / 12);
      if (s % 4 === 0 || (theme.rage && (s === 10 || s === 14))) hit(c, next, 'kick');
      if (s === 4 || s === 12) hit(c, next, 'snare');
      if (s % 2 === 0 || theme.rage) hit(c, next, 'hat');
      note(c, next, root * Math.pow(2, BASS[s] / 12), sixteenth * 1.8, 'sawtooth', 0.22, 700);
      if (s === 0 || s === 8) for (const iv of [12, 15, 19]) note(c, next, root * Math.pow(2, iv / 12), sixteenth * 6, 'square', 0.035, 2400);
      next += sixteenth;
      step++;
    }
  }
  return {
    on: save.music !== false,
    set(th) {
      // th = { root, rage } or null for silence
      let c;
      try { c = ctx(); } catch (e) { return; }
      if (!gain) { gain = c.createGain(); gain.gain.value = 0; gain.connect(c.destination); }
      const want = th && this.on ? 0.16 : 0;
      if (th && this.on) {
        if (!theme || theme.root !== th.root) { step = 0; next = c.currentTime + 0.05; }
        theme = th;
        if (!timer) timer = setInterval(tick, 40);
      }
      gain.gain.setTargetAtTime(want, c.currentTime, 0.6);
      if (!want && timer && gain.gain.value < 0.005) { clearInterval(timer); timer = null; theme = null; }
    },
    victory() {
      if (!this.on) return;
      try {
        const c = ctx();
        if (!gain) { gain = c.createGain(); gain.connect(c.destination); }
        const out = c.createGain();
        out.gain.value = 0.18;
        out.connect(c.destination);
        [0, 4, 7, 12, 16].forEach((iv, i) => {
          const o = c.createOscillator();
          o.type = 'triangle';
          o.frequency.value = 392 * Math.pow(2, iv / 12);
          const g = c.createGain();
          const t = c.currentTime + i * 0.12;
          g.gain.setValueAtTime(0.5, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + (i === 4 ? 1.2 : 0.3));
          o.connect(g);
          g.connect(out);
          o.start(t);
          o.stop(t + 1.3);
        });
      } catch (e) { /* audio not ready */ }
    },
  };
})();
let musicCheck = 0;
function updateMusic(dt) {
  musicCheck -= dt;
  if (musicCheck > 0) return;
  musicCheck = 0.5;
  const h = headWorld();
  let best = null;
  let bd = 1e9;
  for (const e of enemies.values()) {
    if (e.kind !== 'boss' || !e.alive) continue;
    const d = h.distanceTo(e.mesh.position);
    const range = e.type === 'titan' ? 80 : 42;
    if (d < range && (e.engaged || d < 25) && d < bd) { bd = d; best = e; }
  }
  music.set(best ? { root: BOSSES[best.type].root, rage: !!best.rage } : null);
}

function hurt(n) {
  if (me.god || now() < me.deadUntil) return;
  me.hp -= n;
  sfx('hurt');
  buzz('left', 0.8, 120);
  buzz('right', 0.8, 120);
  $('hurt').style.boxShadow = 'inset 0 0 160px rgba(255,0,0,.75)';
  setTimeout(() => { $('hurt').style.boxShadow = 'inset 0 0 120px rgba(255,0,0,0)'; }, 250);
  if (me.hp <= 0) die();
}
function die() {
  me.hp = me.maxHp;
  me.deadUntil = now() + 2;
  toast('Knocked out! Back to the Shrine', 3);
  endForms();
  teleportHome(true);
}

// ============================================================ particles
const bursts = [];
const burstGeo = new THREE.SphereGeometry(0.12, 6, 4);
function burst(pos, color, count = 14, speed = 4) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(burstGeo, material);
    m.position.copy(pos);
    scene.add(m);
    bursts.push({ m, v: new V3(rand(-1, 1), rand(-0.2, 1.2), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1)), life: 0.7 });
  }
}
function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life -= dt;
    b.v.y -= 6 * dt;
    b.m.position.addScaledVector(b.v, dt);
    b.m.scale.setScalar(Math.max(0.05, b.life / 0.7));
    if (b.life <= 0) {
      scene.remove(b.m);
      bursts.splice(i, 1);
    }
  }
}

// ============================================================ shots and powers
const shots = [];
const shotGeo = new THREE.SphereGeometry(0.2, 12, 8);
const shotMats = {};
function shotMat(color) {
  if (!shotMats[color]) shotMats[color] = new THREE.MeshBasicMaterial({ color });
  return shotMats[color];
}
function fireShot(origin, dir, coreName, mine, dmg) {
  const color = (CORES[coreName] || CORES['Water Core']).color;
  const m = new THREE.Mesh(shotGeo, shotMat(color));
  m.position.copy(origin);
  m.scale.setScalar(me.scale && mine ? me.scale : 1);
  scene.add(m);
  shots.push({ m, v: dir.clone().normalize().multiplyScalar(30), life: 2.2, mine, dmg, core: coreName });
  sfx('shot');
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.life -= dt;
    s.m.position.addScaledVector(s.v, dt);
    let hit = false;
    if (s.mine) {
      for (const e of enemies.values()) {
        if (!e.alive) continue;
        const hs = e.kind === 'boss' ? bossHitSphere(e) : null;
        const r = hs ? hs.r : 0.9;
        const c = hs ? hs.c : e.mesh.position;
        if (s.m.position.distanceTo(c) < r + 0.3 * s.m.scale.x) {
          hitEnemy(e.id, s.dmg);
          if (s.core === 'Spider Core') e.webbed = now() + 3;
          hit = true;
          break;
        }
      }
    }
    if (hit || s.life <= 0 || s.m.position.y < -15) {
      if (hit) burst(s.m.position, shotMat((CORES[s.core] || CORES['Water Core']).color).color, 8, 3);
      scene.remove(s.m);
      shots.splice(i, 1);
    }
  }
}
const ready = (k, secs) => me.unlimited || now() >= me.cd[k] ? ((me.cd[k] = now() + (me.unlimited ? 0.15 : secs)), true) : false;
const dmgMul = () => (now() < me.titanUntil ? 1.5 : 1) * (now() < me.creatureUntil ? 1.25 : 1);

function power1(origin, dir) {
  if (!ready('p1', 0.45)) return;
  const dmg = Math.round(coreInfo().dmg * dmgMul());
  fireShot(origin, dir, me.core, true, dmg);
  net.send({ t: 'shot', o: origin.toArray().map((v) => +v.toFixed(2)), d: dir.toArray().map((v) => +v.toFixed(3)), c: me.core, s: me.scale });
}
function power2(origin, dir) {
  if (!ready('p2', 6)) return toast('Power 2 is charging');
  const p = coreInfo().p2;
  sfx('power');
  const flat = new V3(dir.x, 0, dir.z).normalize();
  const near = (range) => [...enemies.values()].filter((e) => e.alive && e.mesh.position.distanceTo(headWorld()) < range * me.scale);
  switch (p) {
    case 'Heal': me.hp = Math.min(me.maxHp, me.hp + 35); toast('Healed +35'); burst(headWorld(), 0x4cff7a, 16, 2); break;
    case 'Flame Dash': moveRig(flat.multiplyScalar(7 * me.scale)); for (const e of near(5)) hitEnemy(e.id, 25 * dmgMul()); burst(feetWorld(), 0xff5a00, 24, 4); break;
    case 'Rock Wall': makeWall(); break;
    case 'Web Shot': for (let i = -1; i <= 1; i++) { const d = dir.clone().applyAxisAngle(new V3(0, 1, 0), i * 0.15); power1Free(origin, d, 'Spider Core', 10); } break;
    case 'Chain Lightning': near(16).slice(0, 4).forEach((e) => { hitEnemy(e.id, 22 * dmgMul()); zap(origin, e.mesh.position); }); break;
    case 'Blink': moveRig(flat.multiplyScalar(9 * me.scale)); burst(headWorld(), 0xb400ff, 20, 3); break;
    case 'Gravity Pull': near(14).forEach((e) => { hitEnemy(e.id, 18 * dmgMul()); zap(origin, e.mesh.position); }); burst(headWorld(), 0x5050ff, 30, 6); break;
    case 'Teleport': moveRig(flat.multiplyScalar(14 * me.scale)); burst(headWorld(), 0x00ffc8, 20, 3); break;
    case 'Meteor Shower':
      for (let i = 0; i < 6; i++) {
        const at = headWorld().addScaledVector(flat, 10 + i * 2).add(new V3(rand(-4, 4), 0, rand(-4, 4)));
        setTimeout(() => {
          burst(new V3(at.x, 0.5, at.z), 0xffffff, 20, 5);
          sfx('boom');
          for (const e of enemies.values()) if (e.alive && Math.hypot(e.mesh.position.x - at.x, e.mesh.position.z - at.z) < 5) hitEnemy(e.id, 40);
        }, 300 + i * 200);
      }
      break;
  }
  net.send({ t: 'fx', k: 'p2', at: headWorld().toArray(), c: me.core });
}
function power1Free(origin, dir, coreName, dmg) {
  fireShot(origin, dir, coreName, true, dmg);
  net.send({ t: 'shot', o: origin.toArray(), d: dir.toArray(), c: coreName, s: me.scale });
}
function power3() {
  if (!ready('p3', 10)) return toast('Power 3 is charging');
  sfx('boom');
  const c = feetWorld();
  const range = (CORES[me.core].admin ? 16 : 10) * me.scale;
  ring(c, coreInfo().color, range);
  for (const e of enemies.values()) if (e.alive && Math.hypot(e.mesh.position.x - c.x, e.mesh.position.z - c.z) < range) hitEnemy(e.id, Math.round((CORES[me.core].admin ? 60 : 35) * dmgMul()));
  net.send({ t: 'fx', k: 'ring', at: c.toArray(), c: me.core, r: range });
}
function ring(center, color, range) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 6, 40), new THREE.MeshBasicMaterial({ color, transparent: true }));
  m.rotation.x = Math.PI / 2;
  m.position.set(center.x, center.y + 0.4, center.z);
  scene.add(m);
  const t0 = now();
  const grow = () => {
    const k = (now() - t0) / 0.5;
    if (k >= 1) return scene.remove(m);
    m.scale.setScalar(1 + k * range);
    m.material.opacity = 1 - k;
    requestAnimationFrame(grow);
  };
  grow();
}
function zap(from, to) {
  const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone().add(new V3(0, 0.5, 0))]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff27a }));
  scene.add(line);
  setTimeout(() => scene.remove(line), 180);
}
const walls = [];
function makeWall() {
  const f = forwardFlat();
  const p = feetWorld().addScaledVector(f, 3 * me.scale);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(5 * me.scale, 3 * me.scale, 0.8 * me.scale), mat(0x8a6a44, { flatShading: true }));
  wall.position.set(p.x, 1.5 * me.scale, p.z);
  wall.rotation.y = Math.atan2(f.x, f.z);
  scene.add(wall);
  walls.push(wall);
  setTimeout(() => { scene.remove(wall); walls.splice(walls.indexOf(wall), 1); }, 8000);
}
function startTitan() {
  if (now() < me.titanUntil) { me.titanUntil = 0; return; }
  if (!ready('titan', 30)) return toast('Titan is charging');
  me.titanUntil = now() + (me.unlimited ? 99999 : 20);
  toast('TITAN FORM!', 2);
  sfx('boom');
  burst(feetWorld(), coreInfo().color, 40, 8);
}
function startCreature() {
  if (now() < me.creatureUntil) { me.creatureUntil = 0; return; }
  if (!ready('creature', 30)) return toast('Creature form is charging');
  me.creatureUntil = now() + (me.unlimited ? 99999 : 25);
  toast(`You're the ${coreInfo().creature}! Flap your arms to fly`, 3);
  sfx('power');
  burst(headWorld(), coreInfo().color, 30, 5);
}
function endForms() {
  me.titanUntil = 0;
  me.creatureUntil = 0;
}

// ============================================================ movement helpers
const tmp = new V3();
function headWorld() { return camera.getWorldPosition(new V3()); }
function feetWorld() { const h = headWorld(); return new V3(h.x, rig.position.y, h.z); }
function forwardFlat() {
  const d = camera.getWorldDirection(new V3());
  d.y = 0;
  return d.lengthSq() < 1e-4 ? new V3(0, 0, -1) : d.normalize();
}
function moveRig(delta) {
  rig.position.x += delta.x;
  rig.position.z += delta.z;
}
function teleportHome(fromDeath = false) {
  const h = headWorld();
  rig.position.x += 0 - h.x + rand(-2, 2);
  rig.position.z += 4 - h.z;
  rig.position.y = 0;
  me.vy = 0;
  if (!fromDeath) toast('Back at the Shrine');
}

// ============================================================ remote players
function makeAvatar(p) {
  const g = new THREE.Group();
  const color = (CORES[p.core] || CORES['Water Core']).color;
  const headMat = mat(0xf0d6b8);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), headMat);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), glowMat(color));
  visor.position.set(0, 0.02, -0.12);
  head.add(visor);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 10), mat(0x2c1d5c));
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glowMat(color));
  const hr = hl.clone();
  const tag = makeTextSprite(0.9, 0.16);
  tag.sprite.visible = true;
  drawTextSprite(tag, p.name, '#ffffff', 'rgba(20,10,50,0.7)');
  scene.add(g);
  g.add(head, body, hl, hr, tag.sprite);
  p.av = { g, head, visor, body, hl, hr, tag };
}
function updateAvatars(dt) {
  for (const p of net.players.values()) {
    if (!p.av || !p.head) continue;
    const k = clamp(dt * 12, 0, 1);
    p.av.head.position.lerp(p.head, k);
    if (p.headQ) p.av.head.quaternion.slerp(p.headQ, k);
    p.av.body.position.set(p.av.head.position.x, p.av.head.position.y - 0.62 * (p.scale || 1), p.av.head.position.z);
    p.av.body.scale.setScalar(p.scale || 1);
    p.av.head.scale.setScalar(p.scale || 1);
    if (p.l) p.av.hl.position.lerp(p.l, k);
    if (p.r) p.av.hr.position.lerp(p.r, k);
    p.av.tag.sprite.position.set(p.av.head.position.x, p.av.head.position.y + 0.35 * (p.scale || 1), p.av.head.position.z);
  }
}
function removeAvatar(p) {
  if (p.av) scene.remove(p.av.g);
  if (p.audio) { p.audio.disconnect?.(); p.audioEl?.remove(); }
}
function toggleMutePlayer(p) {
  p.muted = !p.muted;
  if (p.audio) p.audio.setVolume(p.muted ? 0 : 1);
  drawTextSprite(p.av.tag, (p.muted ? '🔇 ' : '') + p.name, '#ffffff', 'rgba(20,10,50,0.7)');
  toast(p.muted ? `Muted ${p.name}` : `Unmuted ${p.name}`);
}

// ============================================================ networking (PeerJS) and voice
const net = {
  peer: null, isHost: true, mode: 'solo', code: '', myId: 'local',
  conns: new Map(), hostConn: null, players: new Map(), voice: false, stream: null,
  send(msg) {
    msg.from = msg.from || this.myId;
    if (this.isHost) {
      for (const c of this.conns.values()) if (c.open && (!msg.to || msg.to === c.peer || msg.relay)) c.send(msg);
    } else if (this.hostConn && this.hostConn.open) this.hostConn.send(msg);
  },
};
const params = new URLSearchParams(location.search);
function peerOptions() {
  const host = params.get('peerhost');
  if (!host) return { debug: 1 };
  return { host, port: +(params.get('peerport') || 9000), path: '/', secure: params.get('peersecure') === '1', debug: 1 };
}
function setStatus(s) { $('status').textContent = s; }

function onMessage(msg, conn) {
  // the host relays messages meant for others
  if (net.isHost && conn) {
    if (msg.to && msg.to !== net.myId) {
      const c = net.conns.get(msg.to);
      if (c && c.open) c.send(msg);
      return;
    }
    if (!msg.to && ['state', 'shot', 'fx'].includes(msg.t)) {
      for (const c of net.conns.values()) if (c !== conn && c.open) c.send(msg);
    }
  }
  switch (msg.t) {
    case 'hello': {
      if (!net.isHost) return;
      if (net.conns.size > MAX_PLAYERS - 1) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
      const roster = [{ id: net.myId, name: me.name }, ...[...net.players.values()].map((p) => ({ id: p.id, name: p.name }))];
      conn.send({ t: 'welcome', roster, voice: net.voice, time: timeName, enemies: [...enemies.values()].map(packEnemyFull) });
      addPlayer(conn.peer, msg.name);
      for (const c of net.conns.values()) if (c !== conn && c.open) c.send({ t: 'joined', id: conn.peer, name: msg.name });
      toast(`${msg.name} joined`);
      break;
    }
    case 'welcome':
      for (const r of msg.roster) addPlayer(r.id, r.name);
      for (const e of msg.enemies) addEnemy({ ...e, hx: e.x, hz: e.z, nextThrow: 0, nextSlam: 0 });
      setTime(msg.time || 'day');
      net.voice = !!msg.voice;
      joinedOk();
      break;
    case 'full':
      setStatus('That game is full.');
      break;
    case 'joined': addPlayer(msg.id, msg.name); toast(`${msg.name} joined`); break;
    case 'left': dropPlayer(msg.id); break;
    case 'state': {
      const p = net.players.get(msg.from) || addPlayer(msg.from, msg.n);
      p.name = msg.n;
      p.head = new V3(msg.h[0], msg.h[1], msg.h[2]);
      p.headQ = new THREE.Quaternion(msg.h[3], msg.h[4], msg.h[5], msg.h[6]);
      p.l = new V3(...msg.l);
      p.r = new V3(...msg.r);
      p.scale = msg.s;
      p.owned = msg.o || [];
      p.admin = !!msg.a;
      if (p.core !== msg.c) {
        p.core = msg.c;
        const col = (CORES[p.core] || CORES['Water Core']).color;
        p.av.visor.material.color.set(col);
        p.av.visor.material.emissive.set(col);
        p.av.hl.material = p.av.visor.material;
        p.av.hr.material = p.av.visor.material;
      }
      break;
    }
    case 'shot': fireShot(new V3(...msg.o), new V3(...msg.d), msg.c, false, 0); break;
    case 'fx':
      if (msg.k === 'ring') ring(new V3(...msg.at), (CORES[msg.c] || CORES['Water Core']).color, msg.r);
      else burst(new V3(...msg.at), (CORES[msg.c] || CORES['Water Core']).color, 14, 3);
      break;
    case 'hit': if (net.isHost) damageEnemy(msg.id, msg.dmg, msg.by); break;
    case 'enemies': applyEnemyList(msg.l); break;
    case 'enemyNew': if (!enemies.has(msg.e.id)) addEnemy({ ...msg.e, hx: msg.e.x, hz: msg.e.z }); break;
    case 'enemyGone':
      if (msg.ids === 'summoned') { for (const [id, e] of enemies) if (e.summoned) removeEnemy(id); } else for (const id of msg.ids) removeEnemy(id);
      break;
    case 'kill': onKill(msg); break;
    case 'meteor': startMeteor(msg); break;
    case 'slam': doSlam(msg); break;
    case 'bfx': onBossFx(msg); break;
    case 'ultgo': runUlt(msg); break;
    case 'strikes': runStrikes(msg); break;
    case 'adminRaid': if (net.isHost && senderIsAdmin(msg.from)) adminStartRaid(); break;
    case 'time': setTime(msg.v); break;
    case 'adminSpawn': if (net.isHost && senderIsAdmin(msg.from) && BOSSES[msg.k]) spawnBoss(msg.k, msg.x, msg.z, { summoned: true, rise: true }); break;
    case 'adminClear': if (net.isHost && senderIsAdmin(msg.from)) clearSummoned(); break;
    case 'adminTime': if (net.isHost && senderIsAdmin(msg.from)) { setTime(msg.v); net.send({ t: 'time', v: msg.v }); } break;
    case 'give':
      if (CORES[msg.core] && !CORES[msg.core].admin) {
        me.owned.add(msg.core);
        persist();
        toast(`🎁 ${msg.fromName} gave you ${msg.core}!`, 4);
        sfx('coin');
        drawWrist();
      }
      break;
    case 'tradeOffer':
      if (CORES[msg.give] && CORES[msg.want]) {
        menu('tradeAsk', msg);
        toast(`Trade from ${msg.fromName}`, 4);
        buzz('left', 0.6, 150);
        if (!renderer.xr.isPresenting) toggleDesktopMenu(true);
      }
      break;
    case 'tradeReply': onTradeReply(msg); break;
  }
}
function senderIsAdmin(id) {
  const p = net.players.get(id);
  return !!(p && p.admin);
}
function addPlayer(id, name) {
  if (id === net.myId) return null;
  let p = net.players.get(id);
  if (p) return p;
  p = { id, name: name || 'Player', core: 'Water Core', owned: [], muted: false };
  net.players.set(id, p);
  makeAvatar(p);
  if (net.voice && net.stream && !net.isHost && net.calledAll) callPlayer(id);
  return p;
}
function dropPlayer(id) {
  const p = net.players.get(id);
  if (!p) return;
  removeAvatar(p);
  net.players.delete(id);
  toast(`${p.name} left`);
}

function startSolo() {
  net.mode = 'solo';
  net.isHost = true;
  spawnWisps();
  spawnIslandBosses();
  showLobby('Solo', '', 'Just you. Have fun!');
}
function makePeer(id) {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, peerOptions()) : new Peer(peerOptions());
    const fail = (err) => { peer.destroy(); reject(err); };
    peer.on('open', () => { peer.off('error', fail); resolve(peer); });
    peer.on('error', fail);
  });
}
function wireHost(peer) {
  net.peer = peer;
  net.isHost = true;
  net.myId = peer.id;
  peer.on('connection', (conn) => {
    conn.on('open', () => net.conns.set(conn.peer, conn));
    conn.on('data', (msg) => onMessage(msg, conn));
    conn.on('close', () => {
      net.conns.delete(conn.peer);
      dropPlayer(conn.peer);
      for (const c of net.conns.values()) if (c.open) c.send({ t: 'left', id: conn.peer });
    });
  });
  peer.on('call', answerCall);
  peer.on('error', (e) => console.warn('peer error', e.type));
  peer.on('disconnected', () => peer.reconnect());
  spawnWisps();
  spawnIslandBosses();
}
async function hostFriends() {
  setStatus('Making your room...');
  for (let tries = 0; tries < 5; tries++) {
    const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[(Math.random() * 24) | 0]).join('');
    try {
      const peer = await makePeer(PEER_PREFIX + 'r-' + code);
      net.mode = 'friends';
      net.code = code;
      net.voice = true;
      wireHost(peer);
      await startMic();
      showLobby('Friends room', code, 'Tell your friends this code.');
      return;
    } catch (e) {
      if (e && e.type !== 'unavailable-id') { setStatus('Could not reach the game server. Check the internet and try again.'); return; }
    }
  }
  setStatus('Could not make a room. Try again.');
}
function joinAsClient(hostId) {
  return new Promise(async (resolve, reject) => {
    let peer;
    try { peer = await makePeer(null); } catch (e) { reject(e); return; }
    let done = false;
    const conn = peer.connect(hostId, { reliable: true, serialization: 'json' });
    const timer = setTimeout(() => { if (!done) { done = true; peer.destroy(); reject({ type: 'timeout' }); } }, 7000);
    peer.on('error', (e) => { if (!done) { done = true; clearTimeout(timer); peer.destroy(); reject(e); } });
    conn.on('open', () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      net.peer = peer;
      net.isHost = false;
      net.myId = peer.id;
      net.hostConn = conn;
      conn.on('data', (msg) => onMessage(msg, null));
      conn.on('close', () => { alert('The host left the game.'); location.reload(); });
      peer.on('call', answerCall);
      conn.send({ t: 'hello', name: me.name });
      resolve();
    });
  });
}
async function joinFriends(code) {
  code = (code || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (code.length !== 4) return setStatus('Codes are 4 letters.');
  setStatus('Joining room ' + code + '...');
  try {
    net.mode = 'friends';
    net.code = code;
    await joinAsClient(PEER_PREFIX + 'r-' + code);
  } catch (e) {
    net.mode = 'solo';
    setStatus(e && e.type === 'peer-unavailable' ? 'No room with that code.' : 'Could not join. Check the code and try again.');
  }
}
async function playPublic() {
  setStatus('Finding a public game...');
  net.mode = 'public';
  for (let n = 1; n <= 6; n++) {
    const id = PEER_PREFIX + 'pub-' + n;
    try {
      await joinAsClient(id);
      net.code = 'P' + n;
      return; // waits for 'welcome' (or 'full')
    } catch (e) {
      if (e && (e.type === 'peer-unavailable' || e.type === 'timeout')) {
        try {
          const peer = await makePeer(id);
          net.code = 'P' + n;
          wireHost(peer);
          showLobby('Public lobby', '', 'You opened a public lobby. Others can drop in.');
          return;
        } catch (e2) { /* someone else grabbed it; try the next one */ }
      }
    }
  }
  setStatus('All public lobbies are busy. Try a friends room.');
}
let joinedOnce = false;
async function joinedOk() {
  if (joinedOnce) return;
  joinedOnce = true;
  if (net.voice) {
    await startMic();
    net.calledAll = true;
    for (const p of net.players.values()) callPlayer(p.id);
  }
  showLobby(net.mode === 'friends' ? 'Friends room' : 'Public lobby', net.mode === 'friends' ? net.code : '', 'You joined! Hop in.');
}
async function startMic() {
  if (!net.voice || net.stream) return;
  try {
    net.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    setMic(true);
  } catch (e) {
    me.mic = false;
    toast('Mic is off (no permission). You can still hear friends.');
  }
}
function setMic(on) {
  me.mic = on && !!net.stream;
  if (net.stream) for (const tr of net.stream.getAudioTracks()) tr.enabled = me.mic;
  toast(me.mic ? '🎤 Mic on' : '🔇 Mic off');
  drawWrist();
}
function callPlayer(id) {
  if (!net.voice || !net.peer) return;
  const call = net.peer.call(id, net.stream || undefined);
  if (call) call.on('stream', (s) => attachVoice(id, s));
}
function answerCall(call) {
  if (!net.voice) { call.close(); return; }
  call.answer(net.stream || undefined);
  call.on('stream', (s) => attachVoice(call.peer, s));
}
function attachVoice(id, stream) {
  const p = net.players.get(id);
  if (!p || p.audio) return;
  const el = document.createElement('audio');
  el.srcObject = stream;
  el.muted = true; // the sound goes through the 3D audio below; this element only keeps the stream flowing
  el.play().catch(() => {});
  document.body.appendChild(el);
  const audio = new THREE.PositionalAudio(listener);
  audio.setMediaStreamSource(stream);
  audio.setRefDistance(2);
  audio.setVolume(p.muted ? 0 : 1);
  p.av.head.add(audio);
  p.audio = audio;
  p.audioEl = el;
}
let lastStateSend = 0;
function sendState() {
  if (net.mode === 'solo' || now() - lastStateSend < 0.066) return;
  lastStateSend = now();
  const h = headWorld();
  const q = camera.getWorldQuaternion(new THREE.Quaternion());
  const hand = (side, fallback) => (hands[side] ? hands[side].grip.getWorldPosition(new V3()) : fallback);
  const l = hand('left', h.clone().add(new V3(-0.25, -0.45, 0)));
  const r = hand('right', h.clone().add(new V3(0.25, -0.45, 0)));
  const f = (v) => +v.toFixed(3);
  net.send({ t: 'state', n: me.name, c: me.core, s: me.scale, a: me.admin, o: [...me.owned], h: [f(h.x), f(h.y), f(h.z), f(q.x), f(q.y), f(q.z), f(q.w)], l: [f(l.x), f(l.y), f(l.z)], r: [f(r.x), f(r.y), f(r.z)] });
}

// ============================================================ VR body controls: gestures, arm run, flapping, buttons
const G = { titanSince: 0, lastPunch: { left: 0, right: 0 }, lastBig: 0, lastGesture: 0, gaps: [], swing: 0, snapReady: true };
function handLocal(h) {
  // hand position in the head's frame: forward is -Z, up is +Y (meters)
  return h.grip.position.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
}
function handWorldRay(h) {
  const o = h.ray.getWorldPosition(new V3());
  const d = new V3(0, 0, -1).applyQuaternion(h.ray.getWorldQuaternion(new THREE.Quaternion()));
  return { o, d };
}
function updateVR(dt) {
  const t = now();
  const L = hands.left;
  const R = hands.right;
  let moveX = 0;
  let moveZ = 0;
  for (const side of ['left', 'right']) {
    const h = hands[side];
    if (!h) continue;
    const local = handLocal(h);
    if (h.last) h.vel.copy(local).sub(h.last).divideScalar(dt);
    h.last = local.clone();
    h.local.copy(local);
    // controller buttons (when holding controllers)
    const gp = h.source.gamepad;
    if (gp) {
      const pressed = gp.buttons.map((b) => b.pressed);
      const edge = (i) => pressed[i] && !h.btn[i];
      if (!pokingWrist(h)) {
        if (edge(0)) { const r = handWorldRay(h); side === 'right' ? power1(r.o, r.d) : power2(r.o, r.d); buzz(side); }
        if (side === 'right' && edge(4)) power3();
        if (side === 'right' && edge(5)) startTitan();
        if (side === 'left' && edge(4)) startCreature();
        if (side === 'left' && edge(5)) teleportHome();
      }
      h.btn = pressed;
      const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0] || 0, gp.axes[1] || 0];
      if (side === 'left') { moveX = ax[0]; moveZ = ax[1]; }
      if (side === 'right') {
        if (Math.abs(ax[0]) > 0.7 && G.snapReady) { snapTurn(ax[0] > 0 ? -1 : 1); G.snapReady = false; }
        if (Math.abs(ax[0]) < 0.3) G.snapReady = true;
        if (me.creatureUntil > t && Math.abs(ax[1]) > 0.5) me.vy = -ax[1] * 5;
      }
    }
  }
  // gestures (work with controllers or bare hands)
  if (L && R && L.last && R.last && me.handPowers) {
    const lf = -L.vel.z;
    const rf = -R.vel.z;
    const ls = L.vel.length();
    const rs = R.vel.length();
    if (lf > TUNE.pushSpeed && rf > TUNE.pushSpeed && t - G.lastBig > 0.8) {
      G.lastBig = G.lastGesture = t;
      G.lastPunch.left = G.lastPunch.right = t;
      power3();
      buzz('left'); buzz('right');
    } else {
      if (rf > TUNE.punchSpeed && rf > 0.7 * rs && ls < 0.5 * rs && t - G.lastPunch.right > 0.4) {
        G.lastPunch.right = G.lastGesture = t;
        const r = handWorldRay(R);
        power1(R.grip.getWorldPosition(new V3()), r.d);
        buzz('right');
      } else if (lf > TUNE.punchSpeed && lf > 0.7 * ls && rs < 0.5 * ls && t - G.lastPunch.left > 0.4) {
        G.lastPunch.left = G.lastGesture = t;
        const r = handWorldRay(L);
        power2(L.grip.getWorldPosition(new V3()), r.d);
        buzz('left');
      }
    }
    const gap = L.local.distanceTo(R.local);
    G.gaps.push([t, gap]);
    while (G.gaps.length && t - G.gaps[0][0] > 0.4) G.gaps.shift();
    const widest = G.gaps.reduce((m, x) => Math.max(m, x[1]), 0);
    if (gap < TUNE.clapGap && widest > 0.4 && t - G.lastBig > 1.5) {
      G.lastBig = G.lastGesture = t;
      G.gaps = [];
      startCreature();
      buzz('left'); buzz('right');
    }
    if (L.local.y > 0.12 && R.local.y > 0.12) {
      G.titanSince = G.titanSince || t;
      if (t - G.titanSince > TUNE.titanHold && t - G.lastBig > 2) {
        G.lastBig = G.lastGesture = t;
        G.titanSince = 0;
        startTitan();
        buzz('left'); buzz('right');
      }
    } else G.titanSince = 0;
    // flap to fly in creature form
    if (me.creatureUntil > t && L.vel.y < -TUNE.flapSpeed && R.vel.y < -TUNE.flapSpeed) me.vy = Math.min(me.vy + 9 * dt * 6, 7);
  }
  // arm run
  let swingTarget = 0;
  if (L && R && L.last && R.last && me.armRun && t - G.lastGesture > 0.4) {
    const both = Math.min(L.vel.length(), R.vel.length());
    if (both > TUNE.swingStart) swingTarget = clamp((both - TUNE.swingStart) / (TUNE.swingFull - TUNE.swingStart), 0.25, 1);
  }
  G.swing += (swingTarget - G.swing) * clamp(dt * 8, 0, 1);
  const f = forwardFlat();
  const right = new V3(-f.z, 0, f.x);
  const speed = TUNE.walkSpeed * (me.speedy ? 3 : 1) * me.scale;
  const stick = new V3().addScaledVector(right, moveX).addScaledVector(f, -moveZ);
  if (stick.length() > 0.15) moveRig(stick.multiplyScalar(speed * dt));
  else if (G.swing > 0.05) moveRig(f.multiplyScalar(G.swing * speed * 1.3 * dt));
  // wrist menu shows when he looks at it; poke it with the right hand
  if (L) {
    const toHead = headWorld().sub(wrist.mesh.getWorldPosition(new V3())).normalize();
    const normal = new V3(0, 0, 1).applyQuaternion(wrist.mesh.getWorldQuaternion(new THREE.Quaternion()));
    wrist.mesh.visible = normal.dot(toHead) > 0.45;
    if (wrist.mesh.visible && R) {
      const tip = handWorldRay(R);
      const p = wrist.mesh.worldToLocal(tip.o.clone().addScaledVector(tip.d, 0.02));
      const s = wrist.mesh.getWorldScale(new V3()).x;
      if (Math.abs(p.z) * s < 0.025 && Math.abs(p.x) < 0.1 && Math.abs(p.y) < 0.125 && t - wrist.lastPoke > 0.6) {
        if (pressAt((p.x / 0.2 + 0.5) * 512, (0.5 - p.y / 0.25) * 640)) wrist.lastPoke = t;
      }
    }
  }
  // poke a name tag to mute that player
  if (R) {
    const tip = R.ray.getWorldPosition(new V3());
    for (const p of net.players.values()) {
      if (p.av && tip.distanceTo(p.av.tag.sprite.position) < 0.2 * (p.scale || 1) && t - (p.lastPoke || 0) > 1) {
        p.lastPoke = t;
        toggleMutePlayer(p);
      }
    }
  }
}
function pokingWrist(h) {
  return h === hands.right && wrist.mesh.visible && hands.right && wrist.mesh.getWorldPosition(new V3()).distanceTo(h.grip.getWorldPosition(new V3())) < 0.25;
}
function snapTurn(dir) {
  const h = headWorld();
  const angle = dir * Math.PI / 6;
  rig.position.sub(h).applyAxisAngle(new V3(0, 1, 0), angle).add(h);
  rig.rotation.y += angle;
}

// ============================================================ screen (desktop) controls
const keys = {};
let yaw = 0;
let pitch = 0;
let desktopMode = false;
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!desktopMode) return;
  const o = headWorld();
  const d = camera.getWorldDirection(new V3());
  if (e.code === 'KeyE') power3();
  if (e.code === 'KeyT') startTitan();
  if (e.code === 'KeyZ') startCreature();
  if (e.code === 'KeyM' && net.mode === 'friends') setMic(!me.mic);
  if (e.code === 'KeyH') teleportHome();
  if (e.code === 'Tab' || (e.code === 'KeyP' && me.admin)) {
    e.preventDefault();
    if (e.code === 'KeyP') menu('admin');
    toggleDesktopMenu();
  }
  void o; void d;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
renderer.domElement.addEventListener('mousedown', (e) => {
  if (!desktopMode) return;
  if (document.pointerLockElement !== renderer.domElement) {
    try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) {}
    return;
  }
  const o = headWorld().add(new V3(0, -0.2, 0));
  const d = camera.getWorldDirection(new V3());
  // click a name tag to mute
  const ray = new THREE.Raycaster(headWorld(), d);
  for (const p of net.players.values()) {
    if (p.av && ray.ray.distanceToPoint(p.av.tag.sprite.position) < 0.3 && headWorld().distanceTo(p.av.tag.sprite.position) < 12) { toggleMutePlayer(p); return; }
  }
  if (e.button === 0) power1(o, d);
  if (e.button === 2) power2(o, d);
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  yaw -= e.movementX * 0.0025;
  pitch = clamp(pitch - e.movementY * 0.0025, -1.4, 1.4);
});
function updateDesktop(dt) {
  rig.rotation.y = yaw;
  camera.rotation.set(pitch, 0, 0, 'YXZ');
  camera.position.set(0, 1.6, 0);
  const f = forwardFlat();
  const right = new V3(-f.z, 0, f.x);
  const move = new V3();
  if (keys.KeyW) move.add(f);
  if (keys.KeyS) move.sub(f);
  if (keys.KeyD) move.add(right);
  if (keys.KeyA) move.sub(right);
  const speed = TUNE.walkSpeed * (me.speedy ? 3 : 1) * me.scale * (keys.ShiftLeft ? 1.6 : 1);
  if (move.lengthSq()) moveRig(move.normalize().multiplyScalar(speed * dt));
  if (me.creatureUntil > now()) {
    if (keys.Space) me.vy = 6;
    else if (keys.KeyC) me.vy = -6;
  }
}

// ============================================================ main loop
let lastT = now();
let started = false;
function physics(dt) {
  const t = now();
  // forms
  const wantScale = t < me.titanUntil ? 3 : 1;
  me.scale += (wantScale - me.scale) * clamp(dt * 3, 0, 1);
  if (Math.abs(me.scale - wantScale) < 0.01) me.scale = wantScale;
  rig.scale.setScalar(me.scale);
  me.flying = t < me.creatureUntil;
  // gravity and ground
  const h = headWorld();
  const g = groundAt(h.x, h.z);
  if (me.flying) {
    me.vy *= 0.92;
    rig.position.y = Math.max(g === null ? -30 : g, rig.position.y + me.vy * dt);
  } else if (g !== null && rig.position.y <= g + 0.05 && rig.position.y > g - 1.5) {
    rig.position.y = g;
    me.vy = 0;
  } else {
    me.vy -= 18 * dt;
    rig.position.y += me.vy * dt;
    if (g !== null && rig.position.y < g && rig.position.y > g - 1.5) { rig.position.y = g; me.vy = 0; }
  }
  if (rig.position.y < -25) {
    hurt(20);
    teleportHome(true);
    toast('You fell! Back to the Shrine');
  }
  // wisps touching you hurt
  const body = headWorld().add(new V3(0, -0.5 * me.scale, 0));
  for (const e of enemies.values()) {
    if (e.alive && e.kind === 'wisp' && e.mesh.position.distanceTo(body) < 1.0 + 0.3 * me.scale) hurt(14 * dt);
  }
  // altar: touch the orb (or walk into it) to roll
  if (altarOrb.position.distanceTo(body) < 1.4 || (hands.right && hands.right.grip.getWorldPosition(new V3()).distanceTo(altarOrb.position) < 0.45)) {
    if (!me.altarCool || t > me.altarCool) {
      me.altarCool = t + 2;
      roll();
    }
  }
  if (t > (me.regenAt || 0)) {
    me.regenAt = t + 1;
    if (me.hp < me.maxHp) me.hp = Math.min(me.maxHp, me.hp + 2);
  }
}
let hudTimer = 0;
function updateHud(dt) {
  hudTimer -= dt;
  if (hudTimer > 0) return;
  hudTimer = 0.25;
  if (renderer.xr.isPresenting) {
    drawWrist();
    if (now() > toastUntil) toastSprite.sprite.visible = false;
    return;
  }
  toastSprite.sprite.visible = false;
  const where = net.mode === 'friends' ? 'Room ' + net.code + (me.mic ? ' · 🎤 on' : ' · 🔇 off') : net.mode === 'public' ? 'Public lobby' : 'Solo';
  const msg = now() < toastUntil ? `<div style="color:#ffcd3c;font-size:18px;font-weight:700">${toastText}</div>` : '';
  $('hud').innerHTML = `${msg}<b>${me.core}</b> ${me.admin ? '👑' : ''} · ❤ ${Math.round(me.hp)} · 🪙 ${me.coins}<br>${where} · ${net.players.size + 1} playing · Tab = menu`;
  if (desktopMenuOpen) drawDesktopMenu();
}
function loop() {
  const t = now();
  const dt = Math.min(0.05, t - lastT);
  lastT = t;
  if (started) {
    if (renderer.xr.isPresenting) updateVR(dt);
    else if (desktopMode) updateDesktop(dt);
    physics(dt);
    if (net.isHost) { hostUpdateEnemies(dt); hostSendEnemies(); }
    updateEnemyVisuals(dt);
    updateShots(dt);
    updateMeteors();
    updateHazards(dt);
    updateDamageNumbers();
    updateBanner();
    updateMusic(dt);
    updateBursts(dt);
    updateAvatars(dt);
    sendState();
    updateHud(dt);
  }
  for (const f of floaters) f.position.y = f.userData.baseY + Math.sin(t * 0.8 + f.userData.ph) * 0.8;
  altarOrb.rotation.y += dt;
  altarOrb.position.y = 1.5 + Math.sin(t * 2) * 0.12;
  // waves
  const pos = oceanGeo.attributes.position;
  if (((t * 20) | 0) % 2 === 0) {
    for (let i = 0; i < pos.count; i++) pos.array[i * 3 + 1] = oceanBase[i * 3 + 1] + Math.sin(oceanBase[i * 3] * 0.05 + t) * 0.6 + Math.cos(oceanBase[i * 3 + 2] * 0.05 + t * 0.8) * 0.6;
    pos.needsUpdate = true;
  }
  sky.position.copy(headWorld());
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(loop);
setTime('day');
setHandColor();
drawWrist();

// ============================================================ menu screen
function showLobby(title, code, note) {
  setStatus('');
  $('start').style.display = 'none';
  $('lobby').style.display = 'block';
  $('lobbyTitle').textContent = title;
  $('lobbyCode').textContent = code;
  $('lobbyCode').style.display = code ? 'block' : 'none';
  $('lobbyNote').textContent = note;
  started = true;
  teleportHome(true);
  rig.rotation.y = Math.PI;
  yaw = Math.PI;
  setHandColor();
  drawWrist();
}
$('playerName').textContent = me.name;
$('reroll').onclick = () => { me.name = save.name = makeName(); $('playerName').textContent = me.name; persist(); };
$('btnSolo').onclick = () => { ac(); startSolo(); };
$('btnHost').onclick = () => { ac(); hostFriends(); };
$('btnJoin').onclick = () => { ac(); joinFriends($('codeInput').value); };
$('btnPublic').onclick = () => { ac(); playPublic(); };
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function showAdminBadge() {
  $('adminBadge').style.display = me.admin ? 'block' : 'none';
  $('adminRow').style.display = me.admin ? 'none' : 'flex';
}
$('btnAdmin').onclick = async () => {
  const code = $('adminInput').value.trim().toUpperCase();
  if (!code) return;
  if ((await sha256('eotf-admin:' + code)) === ADMIN_HASH) {
    me.admin = save.admin = true;
    for (const n of CORE_NAMES) me.owned.add(n);
    me.core = 'Admin Core';
    persist();
    setHandColor();
    showAdminBadge();
    setStatus('👑 Admin unlocked!');
  } else setStatus('That code is not right.');
};
showAdminBadge();
$('btnVR').onclick = async () => {
  ac();
  if (!navigator.xr || !(await navigator.xr.isSessionSupported('immersive-vr').catch(() => false))) {
    setStatus('');
    $('lobbyNote').textContent = 'VR is not available on this device. Use "Play on screen", or open this page in the Quest browser.';
    return;
  }
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
  renderer.xr.setSession(session);
  $('menu').style.display = 'none';
  session.addEventListener('end', () => { $('menu').style.display = 'flex'; });
  camera.rotation.set(0, 0, 0);
  toast('Look at your left wrist for the menu', 4);
};
$('btnScreen').onclick = () => {
  ac();
  desktopMode = true;
  $('menu').style.display = 'none';
  $('hud').style.display = 'block';
  $('cross').style.display = 'block';
  try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) {}
  toast('Click to look around. Tab = menu', 3);
};
// for automated tests
window.__eotf = { aim: (x, y, z) => { const h = headWorld(); const dx = x - h.x; const dz = z - h.z; yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(y - h.y, Math.hypot(dx, dz)); }, BOSSES, spawnBoss, raid, music, onBossFx, hitEnemy, damageEnemy, scene, banner, hazards, adminSpawnBoss, adminStartRaid, renderer, me, net, enemies, hands, TUNE, power1, power3, startTitan, startCreature, roll, menu, wrist, pressAt, groundAt, rig, camera, setTime };
