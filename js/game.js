// Elements of the Forgotten VR — game idea and design by Greyson.
// WebXR game for Meta Quest (also plays on a normal screen). Built 12/11/26.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  armRunBoost: 2.4,     // arm-run top speed = walk speed x this (was 1.3)
  armRunBoss: 3.4,      // ...and for Greyson (admin), a lot faster
  jumpSpeed: 6.5,       // jump: how fast you leave the ground (6.5 = about 1.2 m high)
  hopSpeed: 1.4,        // hop to jump: how fast (m/s) your head has to go up for a real hop to count
};
// ---- Greyson is the only boss. His code never leaves his device: it makes a secret key here, and every other player's
// game checks a signature against this public key before it believes someone is the boss (see "boss proof").
const BOSS_PUB = { kty: 'EC', crv: 'P-256', x: '9AKd8gdFsyfYmWlWiJc1TcB-PXogAZJ68FkNhWrhix4', y: 'bAuq32hiiGJl6iOZL3MUkzyu7OiGxjUdCMQvs-aFR9E' };
const PEER_PREFIX = 'eotf-gv6-'; // v6 games only meet other v6 games
const MAX_PLAYERS = 8;
const ROLL_COST = 50;
const RIFT_EDGE = 700; // everything past this z is the Rift Realm (the PvP world)
// Bundles in the shop: the ONLY way to get cores (Greyson's rule, 12/16). Each bundle holds cores and nothing else.
// They cost coins earned in the game; when the game goes on the Meta store, 'usd' becomes the real-money price
// through Meta's in-app purchases (Digital Goods API).
const BUNDLES = [
  { id: 'starter', name: 'Starter Bundle', price: 100, usd: 1.99, cores: ['Water Core', 'Fire Core', 'Earth Core'] },
  { id: 'storm', name: 'Storm Bundle', price: 900, usd: 2.99, cores: ['Electric Core', 'Spider Core'] },
  { id: 'void', name: 'Void Bundle', price: 1300, usd: 3.99, cores: ['Dimension Core', 'Gravity Core'] },
  { id: 'elements', name: 'Elements Bundle', price: 2200, usd: 4.99, cores: ['Nature Core', 'Ice Core', 'Light Core'] },
  { id: 'mythic', name: 'Mythic Bundle', price: 2500, usd: 4.99, cores: ['Gravity Core', 'Teleport Core', 'Dimension Core'] },
  { id: 'night', name: 'Night Bundle', price: 2600, usd: 4.99, cores: ['Shadow Core', 'Rhythm Core'] },
  { id: 'firefusion', name: 'Fire Fusion Bundle', price: 3000, usd: 4.99, fusion: true, cores: ['Steam Core', 'Magma Core', 'Venom Core'] },
  { id: 'skyfusion', name: 'Sky Fusion Bundle', price: 3200, usd: 4.99, fusion: true, cores: ['Storm Core', 'Warp Core'] },
  { id: 'titan', name: 'Titan Bundle', price: 4500, usd: 6.99, cores: ['Titan Core', 'Earth Core'] },
  { id: 'darkfusion', name: 'Dark Fusion Bundle', price: 5000, usd: 6.99, fusion: true, cores: ['Void Core', 'Colossus Core'] },
];
// Items: things you use up. Buy them, roll them at the Item Altar, find them in the daily chest or on the pads in the Rift.
const ITEM_MAX = 9;
const ITEMS = {
  potion:  { n: 'Health Potion', s: 'Potion', e: '🧪', price: 30, color: 0xff4c7a, d: 'Heals 60 health', odds: 24 },
  shield:  { n: 'Shield Bubble', s: 'Shield', e: '🛡', price: 50, color: 0x5ac8ff, d: 'Blocks the next 60 damage', odds: 16 },
  boots:   { n: 'Speed Boots', s: 'Speed', e: '👟', price: 40, color: 0x4cff7a, d: 'Run faster for 20 seconds', odds: 16 },
  spring:  { n: 'Spring Boots', s: 'Spring', e: '🦘', price: 35, color: 0xffa53c, d: 'Super jumps for 20 seconds', odds: 14 },
  bomb:    { n: 'Rift Bomb', s: 'Bomb', e: '💣', price: 45, color: 0xff5a1e, d: 'Throw it: big boom where it lands', odds: 12 },
  ice:     { n: 'Freeze Orb', s: 'Freeze', e: '❄', price: 45, color: 0x9fefff, d: 'Throw it: hurts and slows players', odds: 10 },
  crystal: { n: 'Power Crystal', s: 'Power', e: '💎', price: 60, color: 0xc07bff, d: 'Powers hit 1.5x harder, 20 seconds', odds: 6 },
  feather: { n: 'Phoenix Feather', s: 'Feather', e: '🪶', price: 120, color: 0xffcd3c, d: 'Saves you from one knockout by itself', odds: 2 },
};
// Cosmetics: just for looks, worn on your character, and everyone sees them. rift = earned by knocking out real players there.
const SLOTS = { hat: '🎩 HATS', face: '🕶 FACE', back: '🦇 BACK', suit: '🧥 SUIT', trail: '✨ TRAIL' };
const COSMETICS = {
  catears:    { slot: 'hat', n: 'Cat Ears', price: 250 },
  partyhat:   { slot: 'hat', n: 'Party Hat', price: 150 },
  tophat:     { slot: 'hat', n: 'Top Hat', price: 300 },
  headphones: { slot: 'hat', n: 'Headphones', price: 350 },
  wizard:     { slot: 'hat', n: 'Wizard Hat', price: 500 },
  viking:     { slot: 'hat', n: 'Viking Helmet', price: 600 },
  halo:       { slot: 'hat', n: 'Halo', price: 900 },
  rifthorns:  { slot: 'hat', n: 'Rift Horns', rift: 5 },
  shades:     { slot: 'face', n: 'Cool Shades', price: 200 },
  ninja:      { slot: 'face', n: 'Ninja Mask', price: 300 },
  starglass:  { slot: 'face', n: 'Star Glasses', price: 350 },
  cape:       { slot: 'back', n: 'Hero Cape', price: 400 },
  starcape:   { slot: 'back', n: 'Galaxy Cape', price: 800 },
  jetpack:    { slot: 'back', n: 'Jetpack', price: 700 },
  batwings:   { slot: 'back', n: 'Bat Wings', price: 1000 },
  riftcape:   { slot: 'back', n: 'Rift Cape', rift: 15 },
  red:        { slot: 'suit', n: 'Crimson Suit', price: 150, color: 0xa3161f, metal: 0.1 },
  ocean:      { slot: 'suit', n: 'Ocean Suit', price: 150, color: 0x0e6ca8, metal: 0.1 },
  forest:     { slot: 'suit', n: 'Forest Suit', price: 150, color: 0x1f7a3a, metal: 0.1 },
  candy:      { slot: 'suit', n: 'Candy Suit', price: 300, color: 0xff6fb8, metal: 0.1 },
  snow:       { slot: 'suit', n: 'Snow Suit', price: 300, color: 0xe6edf5, metal: 0.1 },
  chrome:     { slot: 'suit', n: 'Chrome Suit', price: 800, color: 0xc9d3de, metal: 0.95 },
  goldsuit:   { slot: 'suit', n: 'Gold Suit', price: 1200, color: 0xffb52e, metal: 0.9 },
  sparkle:    { slot: 'trail', n: 'Sparkle Trail', price: 400, colors: [0xfff6b0, 0xffcd3c, 0xffffff] },
  flame:      { slot: 'trail', n: 'Flame Trail', price: 600, colors: [0xff5a00, 0xffa53c, 0xff2a00] },
  frost:      { slot: 'trail', n: 'Frost Trail', price: 600, colors: [0xdff8ff, 0x9fefff, 0x5ac8ff] },
  slime:      { slot: 'trail', n: 'Slime Trail', price: 500, colors: [0x78ff3c, 0x3fdc5a, 0xb6ff8a] },
  rifttrail:  { slot: 'trail', n: 'Rift Trail', rift: 30, colors: [0xb400ff, 0xff3df0, 0x2ee6ff] },
};

// ============================================================ cores (same family as the Roblox game)
// Every core from Greyson's Roblox game: its 3 powers (p), Titan form and creature.
// dmg = the quick core shot (punch when power 1 is charging). cd = cooldown seconds for powers 1-3.
const CORES = {
  'Water Core':    { color: 0x0096ff, rarity: 'Common',    odds: 30, dmg: 16, p: ['Heal', 'TidalWave', 'Whirlpool'], cd: [8, 10, 14], titan: { name: 'Tsunami Titan', passive: 'Heal' }, creature: 'Mega Shark' },
  'Fire Core':     { color: 0xff5a00, rarity: 'Rare',      odds: 25, dmg: 20, p: ['Fireball', 'FlameDash', 'InfernoRing'], cd: [3, 8, 12], titan: { name: 'Inferno Titan', passive: 'Burn' }, creature: 'Fire Dragon' },
  'Earth Core':    { color: 0x8a5a2b, rarity: 'Epic',      odds: 15, dmg: 22, p: ['RockWall', 'Quake', 'BoulderThrow'], cd: [6, 10, 9], titan: { name: 'Mountain Titan', passive: 'Armor' }, creature: 'Rock Golem' },
  'Spider Core':   { color: 0x7a1fbf, rarity: 'Epic',      odds: 12, dmg: 18, p: ['SpiderArms', 'WebShot', 'Spiderlings'], cd: [10, 7, 10], titan: { name: 'Spider Queen Titan', passive: 'Poison' }, creature: 'Giant Spider' },
  'Electric Core': { color: 0xffe600, rarity: 'Legendary', odds: 8,  dmg: 22, p: ['Zap', 'ChainLightning', 'ThunderStrike'], cd: [8, 9, 12], titan: { name: 'Thunder Titan', passive: 'Shock' }, creature: 'Thunder Wolf' },
  'Dimension Core':{ color: 0xb400ff, rarity: 'Legendary', odds: 5,  dmg: 24, p: ['Vanish', 'Swap', 'PortalTrap'], cd: [12, 12, 12], titan: { name: 'Phantom Titan', passive: 'Ghost' }, creature: 'Shadow Panther' },
  'Gravity Core':  { color: 0x5050ff, rarity: 'Mythic',    odds: 3,  dmg: 26, p: ['MoonJump', 'BlackHole', 'GravitySlam'], cd: [10, 14, 12], titan: { name: 'Moon Titan', passive: 'Jump' }, creature: 'Moon Beast' },
  'Teleport Core': { color: 0x00ffc8, rarity: 'Mythic',    odds: 2,  dmg: 26, p: ['Blink', 'Recall', 'BlinkStrike'], cd: [4, 8, 10], titan: { name: 'Warp Titan', passive: 'Speed' }, creature: 'Blink Fox' },
  'Titan Core':    { color: 0xff003c, rarity: 'OP',        odds: 1,  dmg: 30, p: ['TitanStomp', 'TitanRoar', 'TitanFist'], cd: [6, 10, 10], titan: { name: 'Colossal Titan', passive: 'Armor', size: 4 }, creature: 'Behemoth' },
  // new cores from Greyson's 12/12 notes ("more cores")
  'Nature Core':   { color: 0x3fdc5a, rarity: 'Epic',      odds: 10, dmg: 22, p: ['ThornShot', 'VineTrap', 'Overgrowth'], cd: [3, 10, 12], titan: { name: 'Forest Titan', passive: 'Heal' }, creature: 'Treant' },
  'Ice Core':      { color: 0x9fefff, rarity: 'Legendary', odds: 6,  dmg: 24, p: ['FrostBolt', 'IceWall', 'Blizzard'], cd: [3, 6, 12], titan: { name: 'Glacier Titan', passive: 'Armor' }, creature: 'Frost Wolf' },
  'Shadow Core':   { color: 0x6a4a8a, rarity: 'Legendary', odds: 5,  dmg: 24, p: ['ShadowBolt', 'NightCloak', 'ShadowSpikes'], cd: [3, 12, 12], titan: { name: 'Nightmare Titan', passive: 'Ghost' }, creature: 'Night Bat' },
  'Light Core':    { color: 0xfff6b0, rarity: 'Mythic',    odds: 2,  dmg: 28, p: ['LightBeam', 'Radiance', 'Judgment'], cd: [3, 10, 12], titan: { name: 'Radiant Titan', passive: 'Heal' }, creature: 'Sun Griffin' },
  'Rhythm Core':   { color: 0xff4fd8, rarity: 'Mythic',    odds: 2,  dmg: 26, p: ['BeatBlast', 'BassDrop', 'Encore'], cd: [3, 9, 12], titan: { name: 'Rockstar Titan', passive: 'Speed' }, creature: 'Disco Dragon' },
  'Admin Core':    { color: 0xffffff, rarity: 'OP',        odds: 0,  dmg: 50, p: ['AdminPower', 'MeteorShower', 'Supernova'], cd: [2, 8, 12], titan: { name: 'Celestial Titan', passive: 'Royal', size: 5 }, creature: 'Golden Phoenix', admin: true },
  // Fusion cores: two elements in one (they come in the three Fusion bundles)
  'Steam Core':    { color: 0xe1e1eb, rarity: 'Fusion', odds: 0, dmg: 22, fusion: ['Fire Core', 'Water Core'], p: ['SteamJet', 'FogCloak', 'Geyser'], cd: [4, 12, 12], titan: { name: 'Steam Titan', passive: 'Burn' }, creature: 'Steam Serpent' },
  'Magma Core':    { color: 0xff3c00, rarity: 'Fusion', odds: 0, dmg: 24, fusion: ['Fire Core', 'Earth Core'], p: ['LavaBall', 'Eruption', 'MagmaArmor'], cd: [4, 10, 16], titan: { name: 'Volcano Titan', passive: 'Burn' }, creature: 'Lava Hound' },
  'Venom Core':    { color: 0x78ff3c, rarity: 'Fusion', odds: 0, dmg: 22, fusion: ['Spider Core', 'Fire Core'], p: ['PoisonSpit', 'ToxicCloud', 'VenomFangs'], cd: [3, 11, 10], titan: { name: 'Toxic Titan', passive: 'Poison' }, creature: 'Venom Scorpion' },
  'Storm Core':    { color: 0x5a8cff, rarity: 'Fusion', odds: 0, dmg: 24, fusion: ['Water Core', 'Electric Core'], p: ['HailStorm', 'Tornado', 'Thunderclap'], cd: [6, 12, 11], titan: { name: 'Hurricane Titan', passive: 'Pull' }, creature: 'Thunderbird' },
  'Void Core':     { color: 0x46006e, rarity: 'Fusion', odds: 0, dmg: 26, fusion: ['Dimension Core', 'Gravity Core'], p: ['VoidOrb', 'ShadowStep', 'EventHorizon'], cd: [5, 10, 16], titan: { name: 'Void Titan', passive: 'Ghost' }, creature: 'Void Dragon' },
  'Warp Core':     { color: 0x00c8ff, rarity: 'Fusion', odds: 0, dmg: 26, fusion: ['Teleport Core', 'Electric Core'], p: ['WarpBolt', 'PhaseDash', 'PortalBarrage'], cd: [3, 7, 12], titan: { name: 'Rift Titan', passive: 'Speed' }, creature: 'Warp Fox' },
  'Colossus Core': { color: 0xa02814, rarity: 'Fusion', odds: 0, dmg: 30, fusion: ['Titan Core', 'Earth Core'], p: ['MountainCrush', 'ColossusCharge', 'Earthshatter'], cd: [6, 9, 12], titan: { name: 'Colossus King', passive: 'Armor', size: 4 }, creature: 'War Mammoth' },
};
const CORE_NAMES = Object.keys(CORES);
const GIVEABLE = CORE_NAMES.filter((n) => !CORES[n].admin);
const MAIN_CORES = CORE_NAMES.filter((n) => !CORES[n].fusion);
const short = (n) => n.replace(' Core', '');
// no bundle yet = no core yet: just a small glove blast, no powers, Titan or creature
const NO_CORE = { color: 0xb9c4d6, rarity: '', dmg: 10, none: true, p: [], cd: [], titan: { name: '', passive: '' }, creature: '' };
const coreLook = (n) => CORES[n] || NO_CORE;

// ============================================================ save (on this headset / computer)
// v6: bundles are what you own; your cores come from them. Greyson's boss game is its own save ('boss'), so someone
// else on the same headset plays their own game when the crown is locked. The old v5 save is left alone as a backup.
const OLD_SAVE_KEY = 'eotf-vr-save-v1';
const SLOT_KEY = 'eotf-vr-slot';
const SAVE_KEYS = { main: 'eotf-vr-save-v2', boss: 'eotf-vr-boss-v2' };
const ADJ = ['Swift', 'Mighty', 'Blazing', 'Frosty', 'Shadow', 'Thunder', 'Cosmic', 'Wild', 'Lucky', 'Brave'];
const NOUN = ['Dragon', 'Wolf', 'Titan', 'Phoenix', 'Shark', 'Golem', 'Fox', 'Wraith', 'Comet', 'Knight'];
const makeName = () => ADJ[(Math.random() * ADJ.length) | 0] + NOUN[(Math.random() * NOUN.length) | 0] + ((Math.random() * 90 + 10) | 0);
const readSave = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const writeSave = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* storage off */ } };
const freshSave = () => ({ v: 6, name: makeName(), bundles: [], core: '', coins: 100 });
// old saves: every core you had becomes its whole bundle, so nobody loses anything and no core is left without a bundle
function upgradeSave(old) {
  const s = { ...old, v: 6, bundles: [] };
  for (const n of old.owned || []) {
    if (!CORES[n] || CORES[n].admin) continue;
    if (BUNDLES.some((b) => s.bundles.includes(b.id) && b.cores.includes(n))) continue;
    const b = BUNDLES.filter((x) => x.cores.includes(n)).sort((a, c) => a.price - c.price)[0];
    if (b) s.bundles.push(b.id);
  }
  delete s.owned;
  delete s.admin;
  return s;
}
let slot = (() => { try { return localStorage.getItem(SLOT_KEY) === 'boss' ? 'boss' : 'main'; } catch (e) { return 'main'; } })();
function loadSave() {
  const s = readSave(SAVE_KEYS[slot]);
  if (s && s.v === 6 && (slot === 'main' || s.bossKey)) return s;
  slot = 'main';
  const m = readSave(SAVE_KEYS.main);
  if (m && m.v === 6) return m;
  const old = readSave(OLD_SAVE_KEY);
  if (old && Array.isArray(old.owned)) {
    if (old.admin) {
      // this device had the old admin code: keep that game (coins, badges, name) for Greyson's new code to open
      if (!readSave(SAVE_KEYS.boss)) writeSave(SAVE_KEYS.boss, upgradeSave(old));
    } else return upgradeSave(old);
  }
  return freshSave();
}
const save = loadSave();
save.bundles = (save.bundles || []).filter((id) => BUNDLES.some((b) => b.id === id));
save.items = save.items || {};
save.looks = (save.looks || []).filter((id) => COSMETICS[id]);
save.look = save.look || {};
for (const k of Object.keys(save.look)) if (!COSMETICS[save.look[k]] || COSMETICS[save.look[k]].slot !== k) delete save.look[k];
function persist() {
  save.core = me.core;
  save.coins = me.coins;
  writeSave(SAVE_KEYS[slot], save);
}

// ============================================================ renderer, scene, camera rig
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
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
  rift:    { top: 0x070212, bottom: 0x4a1560, fog: 0x2a0d3e, sun: 1.5, amb: 0.75, sunColor: 0xffb9e6, night: 1, env: 0.3 },
};
const skyUniforms = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(40, 80, 20).normalize() }, time: { value: 0 }, night: { value: 0 }, rift: { value: 0 } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(450, 24, 12),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    // gradient sky + real sun with glow + drifting clouds + stars at night
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform float time; uniform float night; uniform float rift; varying vec3 vD;
      float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vno(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hsh(i), hsh(i+vec2(1.0,0.0)), f.x), mix(hsh(i+vec2(0.0,1.0)), hsh(i+vec2(1.0,1.0)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * vno(p); p *= 2.07; a *= 0.5; } return v + 0.06; }
      void main(){
        vec3 d = normalize(vD);
        vec3 col = mix(bottom, top, clamp(d.y*1.6 + 0.25, 0.0, 1.0));
        float sd = max(dot(d, sunDir), 0.0);
        vec3 sunCol = mix(vec3(1.0, 0.93, 0.78), vec3(0.75, 0.82, 1.0), night);
        col += sunCol * (smoothstep(0.9993, 0.9997, sd) * 3.0 + pow(sd, 10.0) * 0.28 * (1.0 - night*0.6));
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.22) * 1.4 + vec2(time*0.010, time*0.004);
          float f = fbm(uv);
          float c = smoothstep(0.48, 0.82, f) * smoothstep(0.0, 0.2, d.y);
          float shade = smoothstep(0.55, 0.95, f);
          vec3 cc = mix(vec3(1.0), mix(bottom, vec3(0.62, 0.66, 0.74), 0.6), shade*0.6) * (1.0 - night*0.8);
          cc = mix(cc, bottom * 2.2 + vec3(0.16, 0.0, 0.14), rift);
          cc += sunCol * pow(sd, 6.0) * 0.4;
          col = mix(col, cc, c*0.9);
          float st = step(0.9965, hsh(floor(d.xz/(d.y + 0.3)*220.0))) * night * smoothstep(0.05, 0.3, d.y) * (1.0 - c);
          col += vec3(st) * (0.6 + 0.4*sin(time*3.0 + hsh(floor(d.xz*99.0))*20.0));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }),
);
scene.add(sky);
scene.fog = new THREE.Fog(0xbfe3ff, 70, 260);
const hemi = new THREE.HemisphereLight(0xffffff, 0x7d8f99, 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 1.6);
sun.position.set(40, 80, 20);
scene.add(sun);
let timeName = 'day';
let inRift = false; // am I in the PvP realm right now?
function setTime(name) { timeName = name; paintSky(inRift ? 'rift' : name); }
function paintSky(name) {
  const t = TIMES[name] || TIMES.day;
  skyUniforms.top.value.set(t.top);
  skyUniforms.bottom.value.set(t.bottom);
  scene.fog.color.set(t.fog);
  sun.intensity = t.sun;
  sun.color.set(t.sunColor);
  hemi.intensity = t.amb;
  skyUniforms.night.value = name === 'night' || name === 'rift' ? 1 : 0;
  skyUniforms.rift.value = name === 'rift' ? 1 : 0;
  for (const l of nightLights) l.visible = name !== 'day';
  if (typeof scene !== 'undefined' && scene.environment) scene.environmentIntensity = t.env || (name === 'night' ? 0.12 : name === 'sunset' ? 0.25 : 0.38);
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

// trees: layered pines and round leafy trees, each one a little different
// (each tree is merged into one mesh so the Quest draws it in one go)
const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
function addTree(parent, x, z, s = 1, leaf = 0x2f7d32) {
  const parts = [];
  const add = (geo, color, px, py, pz, ry = 0) => {
    const g = geo.toNonIndexed();
    g.rotateY(ry);
    g.translate(px, py, pz);
    const c = new THREE.Color(color);
    const a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (g.attributes.uv) g.deleteAttribute('uv');
    parts.push(g);
  };
  const h = rand(0.85, 1.25);
  add(new THREE.CylinderGeometry(0.13 * s, 0.3 * s, 2.2 * s * h, 8), 0x5a3b22, 0, 1.1 * s * h, 0);
  const lc = new THREE.Color(leaf).offsetHSL(rand(-0.03, 0.03), rand(-0.1, 0.05), rand(-0.06, 0.04));
  if (Math.random() < 0.55) {
    for (let i = 0; i < 4; i++) {
      const k = 1 - i * 0.22;
      add(new THREE.ConeGeometry(1.35 * s * k, 1.7 * s, 9), lc.clone().offsetHSL(0, 0, i * 0.025), 0, (1.6 + i * 0.85) * s * h, 0, i * 0.7);
    }
  } else {
    for (let i = 0; i < 5; i++) add(new THREE.IcosahedronGeometry(rand(0.75, 1.1) * s, 1), lc.clone().offsetHSL(0, 0, rand(-0.04, 0.05)), rand(-0.7, 0.7) * s, (2.6 + rand(-0.3, 0.7)) * s * h, rand(-0.7, 0.7) * s);
  }
  const t = new THREE.Mesh(mergeGeometries(parts), treeMat);
  t.position.set(x, 0, z);
  t.rotation.y = Math.random() * 6.28;
  parent.add(t);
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
const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
ocean.position.y = -14;
scene.add(ocean);
// ============================================================ realism pass (12/12): ocean, cliffs, grass, clouds, birds, waterfalls, fireflies, ambience
const nz = (() => {
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const n = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y) => n(x, y) * 0.55 + n(x * 2.1, y * 2.1) * 0.3 + n(x * 4.3, y * 4.3) * 0.15;
})();
const FX_TIME = { value: 0 };
const SHADER_NOISE = `
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vno(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hsh(i), hsh(i+vec2(1.0,0.0)), f.x), mix(hsh(i+vec2(0.0,1.0)), hsh(i+vec2(1.0,1.0)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * vno(p); p *= 2.03; a *= 0.5; } return v; }
`;
// ---------- realistic ocean: rolling waves, sky reflection, sun glint, foam (all on the GPU)
{
  const geo = new THREE.PlaneGeometry(900, 900, 100, 100);
  geo.rotateX(-Math.PI / 2);
  ocean.geometry.dispose();
  ocean.geometry = geo;
  ocean.material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      time: { value: 0 }, sunDir: { value: new V3() }, deep: { value: new THREE.Color(0x0a3a5c) }, shallow: { value: new THREE.Color(0x1f8fb0) }, night: { value: 0 },
    }]),
    vertexShader: `uniform float time; varying vec3 vN; varying vec3 vW; varying float vH;
      #include <fog_pars_vertex>
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0); float h = 0.0; vec2 g = vec2(0.0);
        #define W(dx,dz,f,a,s) { vec2 dd = normalize(vec2(dx,dz)); float ph = dot(dd, wp.xz)*f + time*s; h += sin(ph)*a; g += dd*cos(ph)*a*f; }
        W(1.0,0.3,0.06,0.9,0.9) W(-0.4,1.0,0.11,0.45,1.3) W(0.7,-0.8,0.23,0.18,2.1) W(-1.0,-0.2,0.47,0.07,3.0)
        wp.y += h; vH = h; vN = normalize(vec3(-g.x, 1.0, -g.y)); vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float time; uniform vec3 sunDir; uniform vec3 deep; uniform vec3 shallow; uniform float night;
      uniform vec3 skyTop; uniform vec3 skyBottom; varying vec3 vN; varying vec3 vW; varying float vH;
      #include <fog_pars_fragment>
      ${SHADER_NOISE}
      void main(){
        vec3 n = normalize(vN + vec3(vno(vW.xz*0.5 + time*0.3) - 0.5, 0.0, vno(vW.zx*0.5 - time*0.25) - 0.5) * 0.35);
        vec3 v = normalize(cameraPosition - vW);
        float fr = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 r = reflect(-v, n);
        vec3 skyc = mix(skyBottom, skyTop, clamp(r.y*1.6 + 0.25, 0.0, 1.0));
        vec3 water = mix(deep, shallow, clamp(vH*0.35 + 0.45, 0.0, 1.0)) * (1.0 - night*0.75);
        vec3 col = mix(water, skyc, fr);
        col += vec3(1.0, 0.95, 0.85) * pow(max(dot(r, sunDir), 0.0), 220.0) * 3.0 * (1.0 - night*0.7);
        float foam = smoothstep(1.0, 1.45, vH + vno(vW.xz*0.35 + time*0.2)*0.6);
        col = mix(col, vec3(0.9), foam*0.55);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  ocean.material.uniforms.skyTop = skyUniforms.top;
  ocean.material.uniforms.skyBottom = skyUniforms.bottom;
  ocean.material.uniforms.sunDir.value.copy(sun.position).normalize();
  ocean.frustumCulled = false;
}
// ---------- islands: natural ground patches, layered rock cliffs, grass edges
const grassIslands = [];
for (let i = 0; i < ISLANDS.length; i++) {
  const isl = ISLANDS[i];
  const g = world.children[i];
  if (!g) continue;
  // ground: soft patchy color instead of one flat color
  const ground = new THREE.RingGeometry(0.01, isl.r - 0.05, 64, 18);
  ground.rotateX(-Math.PI / 2);
  const base = new THREE.Color(isl.top);
  const col = [];
  const p = ground.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k) + isl.x, z = p.getZ(k) + isl.z;
    const n = nz(x * 0.18, z * 0.18);
    const c = base.clone().offsetHSL((n - 0.5) * 0.04, (n - 0.5) * 0.15, (n - 0.5) * 0.16);
    const edge = Math.hypot(p.getX(k), p.getZ(k)) / isl.r;
    if (edge > 0.9) c.lerp(new THREE.Color(0x5a4630), (edge - 0.9) * 4);
    col.push(c.r, c.g, c.b);
  }
  ground.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const gm = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1 }));
  gm.position.y = 0.006;
  g.add(gm);
  // the island top's side becomes earth, and the cone underneath becomes a rough, layered cliff
  const top = g.children[0];
  top.material = [mat(0x5a4630), mat(isl.top), mat(isl.top)];
  const under = g.children[1];
  const cg = new THREE.ConeGeometry(isl.r * 0.97, isl.r * 1.15, 48, 16);
  const cp = cg.attributes.position;
  const rock = new THREE.Color(isl.rock);
  const cc = [];
  for (let k = 0; k < cp.count; k++) {
    const x = cp.getX(k), y = cp.getY(k), z = cp.getZ(k);
    const len = Math.hypot(x, z);
    if (len > 0.01) {
      const a = Math.atan2(z, x);
      const push = 1 + (nz(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + y * 0.25) - 0.5) * 0.5 + (nz(a * 9, y * 1.3) - 0.5) * 0.22;
      cp.setX(k, x * push);
      cp.setZ(k, z * push);
      if (y < isl.r * 0.45) cp.setY(k, y + (nz(a * 6, y * 0.5) - 0.5) * 1.6);
    }
    const band = Math.sin(y * 1.4 + nz(x * 0.3, z * 0.3) * 4) * 0.5 + 0.5;
    const c = rock.clone().offsetHSL(0, -0.05, 0.1 + (band - 0.5) * 0.14 + (nz(x * 0.5, y * 0.5) - 0.5) * 0.12);
    if (y > isl.r * 0.45) c.lerp(new THREE.Color(0x4a3a28), 0.5); // dirt right under the top
    cc.push(c.r, c.g, c.b);
  }
  cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  cg.computeVertexNormals();
  under.geometry.dispose();
  under.geometry = cg;
  under.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
  // hanging roots / moss at the rim of the green islands
  if (['Shrine', 'Earth Island', 'Water Island'].includes(isl.name)) grassIslands.push(isl);
}
// ---------- grass that sways in the wind
{
  const blade = new THREE.BufferGeometry();
  // a clump of 7 thin, curved blades (2 segments each) leaning outward
  const v = [], c = [], nn = [];
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + Math.random();
    const ox = Math.cos(a) * 0.05, oz = Math.sin(a) * 0.05;
    const px = -Math.sin(a) * 0.022, pz = Math.cos(a) * 0.022;
    const h = 0.26 + Math.random() * 0.22, lean = 0.08 + Math.random() * 0.1;
    const mx = ox + Math.cos(a) * lean * 0.4, mz = oz + Math.sin(a) * lean * 0.4;
    const tx = ox + Math.cos(a) * lean, tz = oz + Math.sin(a) * lean;
    const base = [0.10, 0.20, 0.05], mid = [0.24, 0.42, 0.11], tip = [0.48, 0.62, 0.22];
    v.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, mx + px * 0.7, h * 0.55, mz + pz * 0.7);
    v.push(ox - px, 0, oz - pz, mx + px * 0.7, h * 0.55, mz + pz * 0.7, mx - px * 0.7, h * 0.55, mz - pz * 0.7);
    v.push(mx - px * 0.7, h * 0.55, mz - pz * 0.7, mx + px * 0.7, h * 0.55, mz + pz * 0.7, tx, h, tz);
    c.push(...base, ...base, ...mid, ...base, ...mid, ...mid, ...mid, ...mid, ...tip);
    for (let k = 0; k < 9; k++) nn.push(0, 1, 0);
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  const gmat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  gmat.onBeforeCompile = (sh) => {
    sh.uniforms.time = FX_TIME;
    sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 ip = instanceMatrix[3].xz; float sw = sin(time*1.8 + ip.x*0.35 + ip.y*0.25) * 0.12 + sin(time*3.1 + ip.x) * 0.03;
      transformed.x += sw * position.y * 2.0; transformed.z += sw * position.y * 1.2;`);
  };
  gmat.customProgramCacheKey = () => 'eotf-grass';
  const PER = 750;
  const grass = new THREE.InstancedMesh(blade, gmat, PER * grassIslands.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new V3(), p3 = new V3();
  let n = 0;
  for (const isl of grassIslands) {
    for (let i = 0; i < PER; i++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.sqrt(Math.random()) * (isl.r - 0.6);
      const x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr;
      if (isl.name === 'Shrine' && (rr < 3.4 || Math.hypot(x - 3.4, z - 2.2) < 1.8 || Math.hypot(x + 3.2, z - 2.2) < 1.8 || Math.hypot(x + 5.9, z - 3.4) < 1.1 || Math.hypot(x - 7.2, z - 6.6) < 2.1)) { i--; continue; }
      if (isl.name === 'Water Island' && Math.hypot(x - (isl.x - 6), z - (isl.z - 5)) < 5.4) { i--; continue; }
      if (nz(x * 0.25, z * 0.25) < 0.38) { i--; if (Math.random() < 0.02) i++; continue; } // grass grows in clumps
      const sc = rand(0.8, 1.6);
      q.setFromAxisAngle(new V3(0, 1, 0), Math.random() * Math.PI);
      m4.compose(p3.set(x, 0, z), q, s3.set(sc, sc * rand(0.8, 1.4), sc));
      grass.setMatrixAt(n++, m4);
    }
  }
  grass.count = n;
  grass.frustumCulled = false;
  scene.add(grass);
}
// ---------- clouds drifting between and below the islands (sky-island depth)
const cloudTex = (() => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const x = cv.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const cx = 64 + rand(-26, 26), cy = 70 + rand(-14, 14), r = rand(20, 38);
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const clouds = [];
const cloudMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.85, fog: true }), 46);
cloudMesh.frustumCulled = false;
for (let i = 0; i < 46; i++) {
  const below = i < 26;
  const a = rand(0, Math.PI * 2), d = below ? rand(10, 140) : rand(90, 260);
  const s = below ? rand(14, 30) : rand(30, 70);
  clouds.push({ position: new V3(Math.cos(a) * d, below ? rand(-11, -5) : rand(25, 55), Math.sin(a) * d), scale: new V3(s, s * 0.45, 1), speed: rand(0.4, 1.2), visible: true });
}
scene.add(cloudMesh);
const _cm = new THREE.Matrix4(), _zero = new V3(0, 0, 0);
// ---------- waterfalls off the edge (water on Water Island, lava on Fire Island)
function makeFall(isl, ang, color, glow) {
  const cv = document.createElement('canvas');
  cv.width = 32; cv.height = 128;
  const x = cv.getContext('2d');
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(255,255,255,${rand(0.15, 0.6)})`;
    x.fillRect(rand(0, 32), rand(0, 128), rand(1, 3), rand(8, 30));
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  const m = new THREE.MeshBasicMaterial({ color, map: tex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 26, 1, 1), m);
  const ex = isl.x + Math.cos(ang) * (isl.r + 0.15), ez = isl.z + Math.sin(ang) * (isl.r + 0.15);
  fall.position.set(ex, -13, ez);
  fall.lookAt(isl.x + Math.cos(ang) * 100, -13, isl.z + Math.sin(ang) * 100);
  scene.add(fall);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 2.2), glow ? glowMat(color) : new THREE.MeshStandardMaterial({ color, roughness: 0.1, metalness: 0.2 }));
  lip.position.set(isl.x + Math.cos(ang) * (isl.r - 0.9), 0.02, isl.z + Math.sin(ang) * (isl.r - 0.9));
  lip.rotation.y = -ang + Math.PI / 2;
  scene.add(lip);
  const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: glow ? 0xff8040 : 0xffffff, transparent: true, depthWrite: false, opacity: 0.8 }));
  mist.position.set(ex, -14, ez);
  mist.scale.set(12, 6, 1);
  scene.add(mist);
  return tex;
}
const falls = [makeFall(ISLANDS[2], 0.55, 0x8fd8ff, false), makeFall(ISLANDS[1], -2.2, 0xff6a10, true)];
// ---------- a flock of birds circling the islands by day
const birds = [];
{
  const bm = new THREE.MeshBasicMaterial({ color: 0x1c1c22, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.15, 0, 0, 0.2, 0.9, 0, 0], 3));
  for (let f = 0; f < 2; f++) {
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group();
      const l = new THREE.Mesh(wingGeo, bm), r = new THREE.Mesh(wingGeo, bm);
      r.scale.x = -1;
      b.add(l, r);
      b.userData = { l, r, flock: f, off: new V3(rand(-4, 4), rand(-1.5, 1.5), rand(-4, 4)), ph: rand(0, 6) };
      birds.push(b);
      scene.add(b);
    }
  }
}
// ---------- fireflies and drifting pollen around you
const motes = (() => {
  const N = 160;
  const g = new THREE.BufferGeometry();
  const a = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { a[i * 3] = rand(-12, 12); a[i * 3 + 1] = rand(0.3, 6); a[i * 3 + 2] = rand(-12, 12); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const cx = cv.getContext('2d');
  const gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.6)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gr;
  cx.fillRect(0, 0, 32, 32);
  const m = new THREE.PointsMaterial({ color: 0xfff6c0, size: 0.06, map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  return pts;
})();
// ---------- nature sounds: wind, waves below, birds by day, crickets at night (made in code)
const ambience = (() => {
  let started = false, out, windG, surfG, chirpAt = 0;
  const on = () => save.amb !== false;
  function noiseBuf(c) {
    const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    return b;
  }
  function start(c) {
    started = true;
    out = c.createGain();
    out.gain.value = on() ? 1 : 0;
    out.connect(c.destination);
    const buf = noiseBuf(c);
    const mk = (type, freq, q) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(out); s.start();
      return { g, f };
    };
    windG = mk('bandpass', 500, 0.6);
    surfG = mk('lowpass', 380, 0.4);
  }
  function chirp(c, night) {
    const t = c.currentTime;
    const n = night ? 6 : 2 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain();
      const t0 = t + i * (night ? 0.05 : 0.13);
      const f0 = night ? 4200 : rand(2400, 4200);
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(night ? f0 : f0 * rand(1.2, 1.6), t0 + 0.08);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(night ? 0.012 : 0.03, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (night ? 0.04 : 0.11));
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + 0.15);
    }
  }
  return {
    tick(t, headY) {
      if (!audioCtx || audioCtx.state !== 'running') return;
      const c = audioCtx;
      if (!started) start(c);
      out.gain.setTargetAtTime(on() ? 1 : 0, c.currentTime, 0.5);
      if (!on()) return;
      const gust = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.07 + 1);
      windG.g.gain.setTargetAtTime(0.025 + gust * 0.05 + Math.max(0, headY - 6) * 0.01, c.currentTime, 0.8);
      windG.f.frequency.setTargetAtTime(380 + gust * 420, c.currentTime, 0.8);
      surfG.g.gain.setTargetAtTime(0.05 + 0.04 * Math.max(0, Math.sin(t * 0.5)), c.currentTime, 0.6);
      if (t > chirpAt) { chirpAt = t + rand(timeName === 'night' ? 0.6 : 3, timeName === 'night' ? 2 : 9); chirp(c, timeName === 'night'); }
    },
  };
})();
// graphics: High (everything) or Low (no grass, pollen, low clouds or reflections) - Low kicks in by itself if VR frames drop
const gfx = { high: save.gfx !== 'low', slow: 0, auto: false };
function applyGfx() {
  const hi = gfx.high;
  scene.traverse((o) => { if (o.isInstancedMesh && o.material.customProgramCacheKey && o.material.customProgramCacheKey() === 'eotf-grass') o.visible = hi; });
  motes.visible = hi;
  for (const c of clouds) if (c.position.y < 0) c.visible = hi;
  scene.environment = hi ? getBossEnv() : null;
}
function watchGfx(dt) {
  if (!gfx.high || !renderer.xr.isPresenting) { gfx.slow = 0; return; }
  gfx.slow = dt > 1 / 55 ? gfx.slow + dt : Math.max(0, gfx.slow - dt * 0.5);
  if (gfx.slow > 4) { gfx.high = false; gfx.auto = true; applyGfx(); toast('Graphics set to Low to keep it smooth (Settings to change)', 4); }
}
function updateNature(t, dt, head) {
  watchGfx(dt);
  FX_TIME.value = t;
  ocean.material.uniforms.time.value = t;
  ocean.material.uniforms.night.value = skyUniforms.night.value;
  skyUniforms.time.value = t;
  const cq = camera.getWorldQuaternion(new THREE.Quaternion());
  clouds.forEach((c, i) => {
    c.position.x += c.speed * dt;
    if (c.position.x > 260) c.position.x = -260;
    cloudMesh.setMatrixAt(i, _cm.compose(c.position, cq, c.visible ? c.scale : _zero));
  });
  cloudMesh.instanceMatrix.needsUpdate = true;
  for (const f of falls) f.offset.y += dt * 1.6;
  const night = timeName === 'night';
  for (const b of birds) {
    const d = b.userData;
    b.visible = !night;
    if (night) continue;
    const ft = t * 0.12 + d.flock * Math.PI;
    const R = d.flock ? 70 : 45;
    const cx = Math.cos(ft) * R, cz = Math.sin(ft) * R;
    b.position.set(cx + d.off.x, 26 + d.flock * 8 + d.off.y + Math.sin(t + d.ph) * 0.6, cz + d.off.z);
    b.rotation.y = -ft;
    const flap = Math.sin(t * 9 + d.ph) * 0.6;
    d.l.rotation.z = flap; d.r.rotation.z = -flap;
  }
  const mp = motes.geometry.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    let x = mp.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.3, y = mp.getY(i) + Math.cos(t * 0.4 + i * 1.7) * dt * 0.2, z = mp.getZ(i) + dt * 0.25;
    if (z - head.z > 12) z -= 24; if (z - head.z < -12) z += 24;
    if (x - head.x > 12) x -= 24; if (x - head.x < -12) x += 24;
    mp.setXYZ(i, x, y, z);
  }
  mp.needsUpdate = true;
  motes.material.color.set(night ? 0xc8ff6a : 0xfff6c0);
  motes.material.size = night ? 0.1 : 0.05;
  motes.material.opacity = night ? 0.5 + 0.4 * Math.sin(t * 3) : 0.45;
  ambience.tick(t, head.y);
}

function groundAt(x, z) {
  if (z > RIFT_EDGE) return riftGround(x, z);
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

// ============================================================ Item Altar orb (touch to roll for an item)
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
      jump: ['triangle', 260, 620, 0.18, 0.13],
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
  owned: new Set(), items: save.items, vy: 0, flying: false, titanUntil: 0, creatureUntil: 0,
  cd: { p1: 0, p2: 0, p3: 0, titan: 0, creature: 0 },
  admin: slot === 'boss' && !!save.bossKey, unlimited: false, god: false, speedy: false,
  handPowers: true, armRun: true, mic: true, deadUntil: 0, scale: 1,
};
// your cores are whatever your bundles hold. Greyson has every core in the game, and he's the only one with the Admin Core.
function refreshCores() {
  me.owned.clear();
  if (me.admin) for (const n of CORE_NAMES) me.owned.add(n);
  else for (const b of BUNDLES) if (save.bundles.includes(b.id)) for (const n of b.cores) me.owned.add(n);
  if (!me.owned.has(me.core)) me.core = me.admin ? 'Admin Core' : [...me.owned][0] || '';
}
refreshCores();
const coreInfo = () => coreLook(me.core);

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
    // v5: a real gloved hand with fingers that curl, plus a soft glow in your core's color
    const model = makeHandModel(side, handMat[side], true);
    const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: coreInfo().color, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    orb.scale.setScalar(0.17);
    orb.position.set(0, 0.03, 0);
    const glove = model.g;
    grip.add(glove, orb);
    hands[side] = { grip, ray, source: e.data, orb, glove, model, local: new V3(), last: null, vel: new V3(), btn: [] };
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
    if (hands[side] && hands[side].orb.isSprite) hands[side].orb.material.color.set(coreInfo().color);
  }
}
function buzz(side, strength = 0.6, ms = 60) {
  const h = hands[side];
  const act = h && h.source && h.source.gamepad && h.source.gamepad.hapticActuators && h.source.gamepad.hapticActuators[0];
  if (act && act.pulse) act.pulse(strength, ms).catch(() => {});
}
// ============================================================ arms (12/12 night, v5): real arms with shoulders and elbows,
// hands with fingers that curl when you squeeze, and smooth arm motion on other players.
// Grip space (WebXR): origin in the middle of the curled fingers, -Z toward the thumb, +Y back toward the arm,
// the back of the right hand faces +X (the left hand's faces -X).
const ARM = { upper: 0.29, fore: 0.27, shoulder: 0.18, neck: 0.24, wrist: 0.085 };
const _Y = new V3(0, 1, 0);
const _ik1 = new V3();
const _ik2 = new V3();
const _lm = new V3();
function limbGeo(r0, r1) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, 12, 1);
  g.translate(0, 0.5, 0);
  return g;
}
// stretch a limb (made 1 long along +Y) from point a to point b
function placeLimb(mesh, a, b, thick = 1) {
  _lm.subVectors(b, a);
  const len = _lm.length() || 1e-4;
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(_Y, _lm.divideScalar(len));
  mesh.scale.set(thick, len, thick);
}
// two-bone arm/leg: where the elbow (or knee) goes, bending toward the pole direction
function solveJoint(S, W, a, b, pole, out) {
  const dir = _ik1.subVectors(W, S);
  const dist = dir.length() || 1e-4;
  dir.divideScalar(dist);
  const d = clamp(dist, Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const x = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const pp = _ik2.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (pp.lengthSq() < 1e-8) pp.set(0, -1, 0);
  pp.normalize();
  return out.copy(S).addScaledVector(dir, x * Math.min(1, dist / d)).addScaledVector(pp, h);
}
const SUIT_COLOR = 0x2c1d5c;
const suitMat = new THREE.MeshStandardMaterial({ color: SUIT_COLOR, roughness: 0.72, metalness: 0.05 });
const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1c1430, roughness: 0.5, metalness: 0.2 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0d6b8, roughness: 0.65 });
const bootMat = new THREE.MeshStandardMaterial({ color: 0x15101f, roughness: 0.6, metalness: 0.1 });
const fingerGeos = {};
function fingerGeo(r, len, alongZ) {
  const k = r + ',' + len + ',' + alongZ;
  if (!fingerGeos[k]) {
    const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 3, 8);
    g.translate(0, -len / 2, 0);
    if (alongZ) g.rotateX(Math.PI / 2); // -Y -> -Z
    fingerGeos[k] = g;
  }
  return fingerGeos[k];
}
// a gloved hand. full = 5 jointed fingers (your own hands); otherwise a lighter mitten (other players)
function makeHandModel(side, glowM, full) {
  const s = side === 'left' ? -1 : 1;
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), gloveMat);
  palm.scale.set(0.02, 0.052, 0.044);
  palm.position.set(s * 0.02, 0.046, 0);
  const knuck = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.074), glowM);
  knuck.position.set(s * 0.039, 0.012, 0);
  const gem = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 8), glowM);
  gem.position.set(s * 0.04, 0.052, 0);
  g.add(palm, knuck);
  if (!full) {
    // (other players' hands get the gem and a glowing cuff; your own hands glow instead, fewer pieces for the Quest)
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 6, 18), glowM);
    cuff.position.set(s * 0.012, 0.096, 0);
    cuff.rotation.x = Math.PI / 2;
    g.add(gem, cuff);
  }
  const fingers = [];
  if (full) {
    // index finger on its own (trigger); middle, ring and pinky curl together (grip), so they share one joint
    const F = [{ zs: [-0.029], l1: 0.044, l2: [0.032], index: true }, { zs: [-0.01, 0.01, 0.029], l1: 0.045, l2: [0.034, 0.032, 0.026], index: false }];
    for (const f of F) {
      const seg = (r, lens) => mergeGeometries(f.zs.map((z, i) => fingerGeo(r, lens[i] !== undefined ? lens[i] : lens[0]).clone().translate(0, 0, z)));
      const p1 = new THREE.Group();
      p1.position.set(s * 0.026, 0.004, 0);
      p1.add(new THREE.Mesh(seg(0.0095, f.zs.map(() => f.l1)), gloveMat));
      const p2 = new THREE.Group();
      p2.position.y = -f.l1 + 0.004;
      p2.add(new THREE.Mesh(seg(0.0088, f.l2), gloveMat));
      p1.add(p2);
      g.add(p1);
      fingers.push({ p1, p2, index: f.index });
    }
  } else {
    const p1 = new THREE.Group();
    p1.position.set(s * 0.026, 0.004, 0);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.044, 0.076), gloveMat);
    b1.position.y = -0.022;
    p1.add(b1);
    const p2 = new THREE.Group();
    p2.position.y = -0.042;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.034, 0.072), gloveMat);
    b2.position.y = -0.017;
    p2.add(b2);
    p1.add(p2);
    g.add(p1);
    fingers.push({ p1, p2, index: false });
  }
  const thumb = new THREE.Group();
  thumb.position.set(s * 0.004, 0.05, -0.04);
  thumb.add(new THREE.Mesh(fingerGeo(0.011, 0.04, true), gloveMat));
  const t2 = new THREE.Group();
  t2.position.z = -0.036;
  t2.add(new THREE.Mesh(fingerGeo(0.0098, 0.03, true), gloveMat));
  thumb.add(t2);
  g.add(thumb);
  return { g, s, fingers, thumb, t2, gem, curl: { i: 0.2, g: 0.25, t: 0.2 } };
}
// curl the fingers: i = index (trigger), g = the other three (grip), t = thumb (resting on a button)
function setCurl(hm, i, gr, th) {
  const s = hm.s;
  for (const f of hm.fingers) {
    const c = f.index ? i : gr;
    f.p1.rotation.z = -s * (0.15 + c * 1.35);
    f.p2.rotation.z = -s * (0.1 + c * 1.55);
  }
  hm.thumb.rotation.set(-0.25 - th * 0.35, s * (0.25 + th * 0.85), 0);
  hm.t2.rotation.y = s * (0.1 + th * 0.7);
}
// ---------- your own arms in VR (shoulder -> elbow -> wrist), drawn in the play space so they scale with Titan form
const fpArms = new THREE.Group();
rig.add(fpArms);
const fpArm = {};
for (const side of ['left', 'right']) {
  const upper = new THREE.Mesh(limbGeo(0.047, 0.041), suitMat);
  const fore = new THREE.Mesh(limbGeo(0.041, 0.033), suitMat);
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 8), suitMat);
  fpArms.add(upper, fore, elbow);
  fpArm[side] = { s: side === 'left' ? -1 : 1, upper, fore, elbow, el: new V3(), sh: new V3(), wr: new V3(), ready: false };
}
fpArms.visible = false;
let fpBodyYaw = null;
const _fq = new THREE.Quaternion();
const _fe = new THREE.Euler();
function updateMyArms(dt) {
  fpArms.visible = renderer.xr.isPresenting && !!(hands.left || hands.right);
  if (!fpArms.visible) return;
  // shoulders turn with your head, but lag a little like a real body
  _fe.setFromQuaternion(camera.quaternion, 'YXZ');
  const headYaw = _fe.y;
  if (fpBodyYaw === null) fpBodyYaw = headYaw;
  let d = Math.atan2(Math.sin(headYaw - fpBodyYaw), Math.cos(headYaw - fpBodyYaw));
  if (Math.abs(d) > 0.7) { fpBodyYaw += d - Math.sign(d) * 0.7; d = Math.sign(d) * 0.7; }
  fpBodyYaw += d * Math.min(1, dt * (G.swing > 0.1 ? 6 : 1.8));
  _fq.setFromAxisAngle(_Y, fpBodyYaw);
  const neck = camera.position.clone().add(new V3(0, -ARM.neck, 0.07).applyQuaternion(_fq));
  const k = 1 - Math.exp(-dt * 30);
  for (const side of ['left', 'right']) {
    const A = fpArm[side];
    const h = hands[side];
    A.upper.visible = A.fore.visible = A.elbow.visible = !!h;
    if (!h) { A.ready = false; continue; }
    A.sh.copy(neck).add(new V3(A.s * ARM.shoulder, -0.03, 0).applyQuaternion(_fq));
    A.wr.set(0, ARM.wrist, 0).applyQuaternion(h.grip.quaternion).add(h.grip.position);
    const pole = new V3(A.s * 0.3, -1, 0.85).applyQuaternion(_fq);
    const el = solveJoint(A.sh, A.wr, ARM.upper, ARM.fore, pole, new V3());
    if (!A.ready) { A.el.copy(el); A.ready = true; } else A.el.lerp(el, k);
    placeLimb(A.upper, A.sh, A.el);
    placeLimb(A.fore, A.el, A.wr);
    A.elbow.position.copy(A.el);
    // fingers follow the trigger and grip
    if (h.model) {
      const gp = h.source && h.source.gamepad;
      const b = gp ? gp.buttons : [];
      const val = (n) => (b[n] ? (b[n].value || (b[n].pressed ? 1 : 0)) : 0);
      const thumbDown = [3, 4, 5].some((n) => b[n] && (b[n].touched || b[n].pressed)) ? 1 : 0;
      const c = h.model.curl;
      const kk = Math.min(1, dt * 22);
      c.i += ((gp ? val(0) : 0.25) - c.i) * kk;
      c.g += ((gp ? Math.max(val(1), 0.15) : 0.3) - c.g) * kk;
      c.t += ((gp ? thumbDown : 0.3) - c.t) * kk;
      setCurl(h.model, c.i, c.g, c.t);
    }
  }
}
// what other players see of your hands: where each hand is pointing and how your fingers are curled
function myHandPose(side) {
  const h = hands[side];
  if (h) {
    const q = h.grip.getWorldQuaternion(new THREE.Quaternion());
    const c = h.model ? h.model.curl : { i: 0.2, g: 0.25, t: 0.2 };
    return { q, c };
  }
  // on a computer: fists at your sides, knuckles forward
  const yawQ = new THREE.Quaternion().setFromAxisAngle(_Y, rig.rotation.y);
  const f = new V3(0, 0, -1).applyQuaternion(yawQ);
  const X = new V3(0, 1, 0).cross(f).negate();
  const Yb = f.clone().negate();
  const Z = new V3(0, -1, 0);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Yb, Z));
  return { q, c: { i: 0.85, g: 0.85, t: 0.6 } };
}

// ============================================================ jumping (12/12 night, v5)
// Thumbstick click (either hand), or hop for real with the headset on (Settings > Hop to jump), or Space on a computer.
function tryJump() {
  const t = now();
  if (!me.grounded || me.flying || t < me.deadUntil || t - (me.lastJump || 0) < 0.35) return;
  me.lastJump = t;
  const titanJump = t < me.titanUntil && coreInfo().titan && coreInfo().titan.passive === 'Jump';
  me.vy = TUNE.jumpSpeed * Math.sqrt(me.scale) * (titanJump ? 1.6 : 1) * (t < (me.springUntil || 0) ? 1.75 : 1) * (me.admin ? 1.15 : 1);
  me.grounded = false;
  sfx('jump');
  buzzBoth(0.25, 40);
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
  // 2 columns of buttons under the header (a full-width button gets its own row)
  const out = [];
  let col = 0;
  let row = 0;
  for (const b of list) {
    if (b.full && col) { col = 0; row++; }
    out.push({ ...b, x: b.full ? 20 : 20 + col * 241, y: 190 + row * 86, w: b.full ? 472 : 231, h: 74 });
    if (b.full || col) { col = 0; row++; } else col = 1;
  }
  return out;
}
function pageButtons() {
  const d = wrist.data;
  const inFriends = net.mode === 'friends';
  switch (wrist.page) {
    case 'home': {
      const list = [
        { t: 'CORES', go: () => menu('cores') },
        { t: chestReady() ? '📖 BOOK 🎁' : '📖 BOOK', go: () => menu('book') },
        { t: '🧭 TRAVEL', go: () => menu('travel') },
        { t: '🛒 SHOP', go: () => menu('shop') },
        { t: '🎒 ITEMS', go: () => menu('items') },
        { t: '🎩 MY LOOK', go: () => menu('looks') },
        { t: 'TRADE', go: () => (net.players.size ? menu('tradePlayer', { p: 0 }) : toast('No one else here to trade with')) },
        { t: '⚙ SETTINGS', go: () => menu('settings') },
      ];
      if (me.admin) list.push({ t: '👑 ADMIN', go: () => menu('admin') });
      list.push({ t: 'LEAVE GAME', go: () => location.reload() });
      return btns(list);
    }
    case 'settings':
      return btns([
        { t: me.handPowers ? 'HAND POWERS: ON' : 'HAND POWERS: OFF', go: () => { me.handPowers = !me.handPowers; menu('settings'); } },
        { t: me.armRun ? 'ARM RUN: ON' : 'ARM RUN: OFF', go: () => { me.armRun = !me.armRun; menu('settings'); } },
        { t: save.hop !== false ? '🦘 HOP TO JUMP: ON' : '🦘 HOP TO JUMP: OFF', go: () => { save.hop = save.hop === false; persist(); menu('settings'); } },
        { t: inFriends ? (me.mic ? '🎤 MIC: ON' : '🔇 MIC: OFF') : 'NO VOICE HERE', go: () => { if (inFriends) setMic(!me.mic); menu('settings'); } },
        { t: music.on ? '🎵 MUSIC: ON' : '🎵 MUSIC: OFF', go: () => { music.on = !music.on; save.music = music.on; persist(); if (!music.on) music.set(null); menu('settings'); } },
        { t: save.amb !== false ? '🌿 NATURE: ON' : '🌿 NATURE: OFF', go: () => { save.amb = save.amb === false; persist(); menu('settings'); } },
        { t: gfx.high ? '✨ GRAPHICS: HIGH' : '✨ GRAPHICS: LOW', go: () => { gfx.high = !gfx.high; save.gfx = gfx.high ? 'high' : 'low'; persist(); applyGfx(); menu('settings'); } },
        { t: '◀ BACK', full: true, go: () => menu('home') },
      ]);
    case 'book':
      return [
        { t: chestReady() ? '🎁 OPEN DAILY CHEST' : '🎁 Chest: back tomorrow', go: chestReady() ? () => openChest() : null, x: 20, y: 470, w: 472, h: 70 },
        { t: '🏅 BADGES', go: () => menu('badges'), x: 20, y: 552, w: 231, h: 70 },
        { t: '◀ BACK', go: () => menu('home'), x: 261, y: 552, w: 231, h: 70 },
      ];
    case 'badges':
      return [{ t: '◀ BACK', go: () => menu('book'), x: 20, y: 560, w: 472, h: 64 }];
    case 'travel': {
      const list = PLACES.map((pl) => ({ t: pl.n, go: () => travelTo(pl) }));
      list.push({ t: net.players.size ? '👥 TO A FRIEND' : '', go: net.players.size ? () => menu('travelFriend') : null });
      list.push({ t: '◀ BACK', go: () => menu('home') });
      return btns(list);
    }
    case 'travelFriend': {
      const list = [...net.players.values()].filter((p) => p.head).slice(0, 6).map((p) => ({ t: p.name, go: () => travelTo({ n: p.name, x: p.head.x + 1.5, z: p.head.z + 1.5 }) }));
      list.push({ t: '◀ BACK', full: true, go: () => menu('travel') });
      return btns(list);
    }
    case 'shop':
      return btns([
        { t: '📦 CORE BUNDLES', full: true, go: () => menu('bundles', { p: 0 }) },
        { t: '🧪 ITEMS', go: () => menu('items') },
        { t: '🎩 COSMETICS', go: () => menu('looks') },
        { t: '◀ BACK', full: true, go: () => menu('home') },
      ]);
    case 'bundles': {
      const pg = d.p || 0;
      const list = BUNDLES.slice(pg * 8, pg * 8 + 8).map((b) => ({ t: `${hasBundle(b) ? '✓ ' : ''}${b.name.replace(' Bundle', '')}${hasBundle(b) ? '' : ' · ' + b.price}`, color: CORES[b.cores[0]].color, go: () => menu('bundle', { id: b.id, p: pg }) }));
      while (list.length < 8) list.push({ t: '', go: null });
      list.push({ t: BUNDLES.length > 8 ? (pg ? '◀ PAGE 1' : 'MORE ▶') : '', go: () => menu('bundles', { p: pg ? 0 : 1 }) });
      list.push({ t: '◀ BACK', go: () => menu('shop') });
      return btns(list);
    }
    case 'bundle': {
      const b = BUNDLES.find((x) => x.id === d.id);
      return btns([
        { t: hasBundle(b) ? '✓ YOU HAVE IT' : `BUY · ${b.price} coins`, go: hasBundle(b) ? null : () => buyBundle(b) },
        { t: '◀ BACK', go: () => menu('bundles', { p: d.p || 0 }) },
      ]).map((x) => ({ ...x, y: x.y + 260 }));
    }
    case 'items': {
      const list = Object.entries(ITEMS).map(([id, I]) => ({ t: `${I.e} ${I.s} ×${me.items[id] || 0}${save.quick === id ? ' ★' : ''}`, color: I.color, go: () => menu('item', { id }) }));
      list.push({ t: '🛒 SHOP', go: () => menu('shop') });
      list.push({ t: '◀ BACK', go: () => menu('home') });
      return btns(list);
    }
    case 'item': {
      const I = ITEMS[d.id];
      const have = me.items[d.id] || 0;
      return btns([
        { t: `BUY · ${I.price} coins`, go: () => buyItem(d.id) },
        { t: d.id === 'feather' ? 'WORKS BY ITSELF' : 'USE', go: have && d.id !== 'feather' ? () => useItem(d.id) : null },
        { t: save.quick === d.id ? '★ ON YOUR BELT' : 'PUT ON BELT', go: d.id === 'feather' || save.quick === d.id ? null : () => { save.quick = d.id; persist(); toast(`${I.n} is on your belt`); } },
        { t: '◀ BACK', go: () => menu('items') },
      ]).map((x) => ({ ...x, y: x.y + 180 }));
    }
    case 'looks': {
      const list = Object.entries(SLOTS).map(([k, t]) => ({ t, go: () => menu('lookSlot', { k }) }));
      list.push({ t: '🚫 TAKE ALL OFF', go: () => { save.look = {}; changedLook(); } });
      list.push({ t: '◀ BACK', full: true, go: () => menu('home') });
      return btns(list);
    }
    case 'lookSlot': {
      const list = Object.entries(COSMETICS).filter(([, c]) => c.slot === d.k).map(([id, c]) => {
        const have = ownsLook(id);
        return { t: `${save.look[d.k] === id ? '★ ' : have ? '✓ ' : c.rift ? '🔒 ' : ''}${c.n}${have || c.rift ? '' : ' · ' + c.price}`, color: c.color !== undefined ? c.color : c.colors ? c.colors[0] : c.rift ? 0xff3df0 : undefined, go: () => (have ? wearLook(id) : menu('look', { id })) };
      });
      list.push({ t: '◀ BACK', full: list.length % 2 === 0, go: () => menu('looks') });
      return btns(list);
    }
    case 'look': {
      const c = COSMETICS[d.id];
      return btns([
        { t: c.rift ? `🔒 ${Math.min(c.rift, save.stats.riftKOs || 0)}/${c.rift} KOs` : `BUY · ${c.price} coins`, go: c.rift ? null : () => buyLook(d.id) },
        { t: '◀ BACK', go: () => menu('lookSlot', { k: c.slot }) },
      ]).map((x) => ({ ...x, y: x.y + 260 }));
    }
    case 'cores': {
      const owned = CORE_NAMES.filter((n) => me.owned.has(n));
      const page = d.p || 0;
      const shown = owned.slice(page * 6, page * 6 + 6);
      const list = shown.map((n) => ({ t: (n === me.core ? '★ ' : '') + short(n), color: CORES[n].color, go: () => equip(n) }));
      while (list.length < 6) list.push({ t: '', go: null });
      const more = owned.length > (page + 1) * 6;
      list.push({ t: '📦 GET BUNDLES', go: () => menu('bundles', { p: 0 }) });
      list.push({ t: more ? 'MORE ▶' : '', go: more ? () => menu('cores', { p: page + 1 }) : null });
      list.push({ t: '◀ BACK', full: true, go: () => (page ? menu('cores', { p: page - 1 }) : menu('home')) });
      return btns(list);
    }
    case 'tradePlayer':
    case 'givePlayer': {
      const list = [...net.players.values()].slice(0, 6).map((p) => ({ t: p.name, go: () => menu(wrist.page === 'givePlayer' ? 'giveBundle' : 'tradeGive', { to: p.id, toName: p.name, p: 0 }) }));
      list.push({ t: '◀ BACK', full: true, go: () => menu(wrist.page === 'givePlayer' ? 'admin' : 'home') });
      return btns(list);
    }
    case 'tradeGive': {
      const them = net.players.get(d.to);
      const mine = myThings().filter((x) => !(them && them.things || []).includes(x));
      const pg = d.p || 0;
      const list = mine.slice(pg * 6, pg * 6 + 6).map((x) => ({ t: 'Give ' + thingName(x), color: thingColor(x), go: () => menu('tradeWant', { ...d, give: x, p: 0 }) }));
      if (!mine.length) list.push({ t: 'Nothing to trade yet', go: null });
      if (mine.length > 6) list.push({ t: 'MORE ▶', go: () => menu('tradeGive', { ...d, p: (pg + 1) * 6 < mine.length ? pg + 1 : 0 }) });
      list.push({ t: '◀ BACK', go: () => menu('tradePlayer') });
      return btns(list);
    }
    case 'tradeWant': {
      const them = net.players.get(d.to);
      const theirs = (them && them.things || []).filter((x) => thingName(x) && !hasThing(x));
      const pg = d.p || 0;
      const list = theirs.slice(pg * 6, pg * 6 + 6).map((x) => ({ t: 'Want ' + thingName(x), color: thingColor(x), go: () => sendTrade(d.to, d.give, x) }));
      if (!theirs.length) list.push({ t: 'Nothing you need', go: null });
      if (theirs.length > 6) list.push({ t: 'MORE ▶', go: () => menu('tradeWant', { ...d, p: (pg + 1) * 6 < theirs.length ? pg + 1 : 0 }) });
      list.push({ t: '◀ BACK', go: () => menu('tradeGive', { ...d, p: 0 }) });
      return btns(list);
    }
    case 'tradeAsk':
      return btns([
        { t: '✅ ACCEPT', go: () => answerTrade(true) },
        { t: '❌ NO THANKS', go: () => answerTrade(false) },
      ]);
    case 'admin': {
      const list = [
        { t: me.unlimited ? '♾ UNLIMITED: ON' : '♾ UNLIMITED: OFF', go: () => adminSwitch('unlimited') },
        { t: me.god ? '🛡 GOD: ON' : '🛡 GOD: OFF', go: () => adminSwitch('god') },
        { t: me.speedy ? '⚡ SPEED: ON' : '⚡ SPEED: OFF', go: () => adminSwitch('speedy') },
        { t: '❤ HEAL', go: () => { if (inRift && save.fair !== false) return toast('Fair Fights is on in the Rift'); me.hp = me.maxHp; toast('Healed!'); } },
        { t: '👹 SPAWN BOSS', go: () => menu('spawnBoss') },
        { t: save.fair !== false ? '⚔ FAIR FIGHTS: ON' : '⚔ FAIR FIGHTS: OFF', go: () => { save.fair = save.fair === false; persist(); fairFight(); menu('admin'); } },
        { t: '🎁 GIVE BUNDLE', go: () => (net.players.size ? menu('givePlayer') : toast('No one else here')) },
        { t: '🌗 TIME: ' + timeName.toUpperCase(), go: () => adminTime() },
        { t: '+1000 COINS', go: () => { me.coins += 1000; persist(); menu('admin'); } },
        { t: '◀ BACK', go: () => menu('home') },
      ];
      return btns(list);
    }
    case 'spawnBoss': {
      const list = BOSS_ORDER.map((k) => ({ t: BOSSES[k].name, color: BOSSES[k].color, go: () => adminSpawnBoss(k) }));
      list.push({ t: '⚔ START RAID', go: () => { adminStartRaid(); menu('admin'); } });
      list.push({ t: '🌟 START EVENT', go: () => { adminEvent(); menu('admin'); } });
      list.push({ t: '🧹 CLEAR BOSSES', go: () => adminClearBosses() });
      list.push({ t: '◀ BACK', go: () => menu('admin') });
      return btns(list);
    }
    case 'giveBundle': {
      const list = BUNDLES.slice(d.p * 6, d.p * 6 + 6).map((b) => ({ t: b.name.replace(' Bundle', ''), color: CORES[b.cores[0]].color, go: () => adminGive(d.to, b.id) }));
      while (list.length < 6) list.push({ t: '', go: null });
      list.push({ t: d.p ? '◀ PREV' : '◀ BACK', go: () => (d.p ? menu('giveBundle', { ...d, p: d.p - 1 }) : menu('givePlayer')) });
      list.push({ t: BUNDLES.length > (d.p + 1) * 6 ? 'MORE ▶' : '', go: BUNDLES.length > (d.p + 1) * 6 ? () => menu('giveBundle', { ...d, p: d.p + 1 }) : null });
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
  c.fillText((short(me.core) || 'No core yet') + (me.admin ? '  👑' : ''), 26, 58, 300);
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
  c.fillText(inRift ? `⚔ Rift Realm · ${me.kos || 0}/${PVP.winAt} KOs` : `${where} · ${net.players.size + 1} playing`, 26, 140);
  if (me.shieldHp > 0) { c.textAlign = 'right'; c.fillText('🛡 ' + Math.ceil(me.shieldHp), W - 26, 140); c.textAlign = 'left'; }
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
    c.fillStyle = '#b9acd9';
    c.font = '22px system-ui, sans-serif';
    c.fillText('The only way to get these cores', 26, 280 + b.cores.length * 36);
  }
  if (wrist.page === 'item' || wrist.page === 'look') {
    const I = wrist.page === 'item' ? ITEMS[wrist.data.id] : COSMETICS[wrist.data.id];
    c.fillStyle = '#ffffff';
    c.font = 'bold 32px system-ui, sans-serif';
    c.fillText(`${I.e ? I.e + ' ' : ''}${I.n}`, 26, 234);
    c.font = '24px system-ui, sans-serif';
    c.fillStyle = '#b9acd9';
    c.fillText(I.d || (I.rift ? `Knock out ${I.rift} real players in the Rift` : 'Wear it: everyone in your game sees it'), 26, 276, W - 52);
    c.fillStyle = '#ffcd3c';
    c.fillText(wrist.page === 'item' ? `You have ${me.items[wrist.data.id] || 0} of ${ITEM_MAX}` : 'See yourself at the Wardrobe by the Shrine', 26, 316, W - 52);
  }
  if (wrist.page === 'book') {
    c.fillStyle = '#ffffff';
    c.font = 'bold 28px system-ui, sans-serif';
    c.fillText("📖 Today's quests", 26, 222);
    c.font = '23px system-ui, sans-serif';
    todaysQuests().forEach((q, i) => {
      const Q = QUESTS[q.id];
      c.fillStyle = q.done ? '#4cff7a' : '#ffffff';
      c.fillText(`${q.done ? '✓' : '•'} ${Q.t}`, 26, 262 + i * 58, W - 52);
      c.fillStyle = q.done ? '#4cff7a' : '#ffcd3c';
      c.fillText(q.done ? `Done! +${Q.r}` : `${q.prog}/${Q.goal}  ·  ${Q.r} coins`, 46, 288 + i * 58);
    });
    c.fillStyle = '#b9acd9';
    c.fillText(`🏅 ${save.badges.length}/${Object.keys(BADGES).length} badges · chest streak ${save.daily.streak || 0} day${save.daily.streak === 1 ? '' : 's'}`, 26, 448);
  }
  if (wrist.page === 'badges') {
    c.font = '21px system-ui, sans-serif';
    Object.entries(BADGES).forEach(([id, b], i) => {
      const got = save.badges.includes(id);
      c.fillStyle = got ? '#ffcd3c' : '#7a6fa0';
      c.fillText(`${got ? '🏅' : '🔒'} ${b.n}: ${b.t}`, 26, 208 + i * 27, W - 52);
    });
  }
  if (wrist.page === 'tradeAsk') {
    const d = wrist.data;
    c.fillStyle = '#ffffff';
    c.font = '26px system-ui, sans-serif';
    c.fillText(`They give you: ${thingName(d.give)}`, 26, 300);
    c.fillText(`You give them: ${thingName(d.want)}`, 26, 340);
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

// ============================================================ bundles, items, trading, gifts
function equip(name) {
  if (!me.owned.has(name)) return;
  me.core = name;
  setHandColor();
  persist();
  toast('Now using ' + name);
  menu(wrist.page, wrist.data);
}
const hasBundle = (b) => me.admin || save.bundles.includes(b.id);
function addBundle(id) {
  if (!save.bundles.includes(id)) save.bundles.push(id);
  refreshCores();
  setHandColor();
  persist();
  badge('FirstCore');
  if (BUNDLES.find((b) => b.id === id).fusion) badge('FirstFusion');
  checkCollector();
}
function buyBundle(b) {
  if (hasBundle(b)) return toast('You already have this bundle');
  if (me.coins < b.price) return toast(`Need ${b.price - me.coins} more coins`);
  const first = !me.core;
  me.coins -= b.price;
  addBundle(b.id);
  if (first) equip(b.cores[0]);
  sfx('coin');
  burst(headWorld(), CORES[b.cores[0]].color, 40, 5);
  toast(`🎉 Got the ${b.name}!`, 4);
  menu('cores');
}
// the Item Altar: 50 coins = a random item (1 in 16 is a cosmetic you don't have yet)
function randomItem() {
  const ids = Object.keys(ITEMS);
  let pick = Math.random() * ids.reduce((s, id) => s + ITEMS[id].odds, 0);
  for (const id of ids) { pick -= ITEMS[id].odds; if (pick <= 0) return id; }
  return ids[0];
}
function gainItem(id, text) {
  const I = ITEMS[id];
  if ((me.items[id] || 0) >= ITEM_MAX) { me.coins += 10; persist(); toast(`Bag full of ${I.n}s: +10 coins`); return; }
  me.items[id] = (me.items[id] || 0) + 1;
  if ((!save.quick || !me.items[save.quick]) && id !== 'feather') save.quick = id;
  persist();
  sfx('coin');
  toast(`${text || 'Got'} ${I.e} ${I.n}!`, 3);
}
function roll() {
  if (me.coins < ROLL_COST) return toast(`Need ${ROLL_COST} coins. Beat wisps and bosses!`);
  me.coins -= ROLL_COST;
  const looks = Object.keys(COSMETICS).filter((id) => !COSMETICS[id].rift && !ownsLook(id));
  if (looks.length && Math.random() < 1 / 16) {
    const id = looks[(Math.random() * looks.length) | 0];
    save.looks.push(id);
    sfx('rise');
    banner(`🎩 LUCKY ROLL: ${COSMETICS[id].n.toUpperCase()}!`, '#ff6fb8', 3);
    checkLooks();
  } else gainItem(randomItem(), 'You rolled');
  quest('Roll');
  persist();
  drawWrist();
}
function buyItem(id) {
  const I = ITEMS[id];
  if ((me.items[id] || 0) >= ITEM_MAX) return toast(`You can carry ${ITEM_MAX} of each`);
  if (me.coins < I.price) return toast(`Need ${I.price - me.coins} more coins`);
  me.coins -= I.price;
  gainItem(id, 'Bought');
  menu('item', { id });
}
// things you can trade: whole bundles (never a core on its own) and cosmetics from the shop
const thingName = (x) => (x.startsWith('b:') ? (BUNDLES.find((b) => b.id === x.slice(2)) || {}).name : (COSMETICS[x.slice(2)] || {}).n) || '';
const thingColor = (x) => (x.startsWith('b:') ? CORES[BUNDLES.find((b) => b.id === x.slice(2)).cores[0]].color : COSMETICS[x.slice(2)].color);
const myThings = () => [...BUNDLES.filter(hasBundle).map((b) => 'b:' + b.id), ...Object.keys(COSMETICS).filter((id) => !COSMETICS[id].rift && ownsLook(id)).map((id) => 'l:' + id)];
const hasThing = (x) => myThings().includes(x);
function swapThing(lose, gain) {
  const id = lose.slice(2);
  if (lose.startsWith('b:')) save.bundles = save.bundles.filter((b) => b !== id);
  else {
    save.looks = save.looks.filter((l) => l !== id);
    if (!ownsLook(id) && save.look[COSMETICS[id].slot] === id) delete save.look[COSMETICS[id].slot];
  }
  if (gain.startsWith('b:')) addBundle(gain.slice(2));
  else if (!save.looks.includes(gain.slice(2))) save.looks.push(gain.slice(2));
  refreshCores();
  setHandColor();
  if (!coreInfo().creature) endForms();
  applyMyLook();
  checkLooks();
  persist();
  toast(`Traded! You got the ${thingName(gain)}`, 4);
  sfx('coin');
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
  if (ok && !hasThing(d.want)) { ok = false; toast(`You don't have the ${thingName(d.want)} anymore`); }
  if (ok) swapThing(d.want, d.give);
  net.send({ t: 'tradeReply', tid: d.tid, to: d.from, from: net.myId, ok });
  menu('home');
}
function onTradeReply(m) {
  if (!pendingTrade || pendingTrade.tid !== m.tid || pendingTrade.to !== m.from) return;
  const tr = pendingTrade;
  pendingTrade = null;
  if (!m.ok) return toast('They said no thanks');
  if (!hasThing(tr.give)) return toast('Trade failed: you no longer have it');
  swapThing(tr.give, tr.want);
  menu('home');
}
function adminGive(to, id) {
  net.send({ t: 'give', to, b: id, fromName: me.name });
  toast(`Gave the ${BUNDLES.find((b) => b.id === id).name}!`);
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
  // leap arc (v5)
  let leapK = -1;
  if (v.leap) {
    const k = (t - v.leap.t0) / v.leap.dur;
    if (k < 1.2 && e.alive) {
      const q = mobArc(v.leap, k);
      p.set(q.x, q.y, q.z);
      leapK = clamp(k, 0, 1);
    } else v.leap = null;
  }
  const moved = leapK >= 0 ? 0 : Math.hypot(p.x - v.lastPos.x, p.z - v.lastPos.z);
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
    else if (a.k === 'crouch') { const c = Math.sin(Math.min(1, k * 1.4) * Math.PI / 2); sy = 1 - 0.13 * c; sx = 1 + 0.06 * c; lean = 0.18 * c; lift -= 0.35 * big * c; glow += c; wob = Math.sin(t * 30) * 0.02 * c; }
    else if (a.k === 'leap') { sy = k < 0.15 ? 1.1 : 1 - 0.04 * Math.sin(k * Math.PI); sx = k < 0.15 ? 0.95 : 1; lean = k < 0.5 ? -0.25 * Math.sin(k * Math.PI * 2) : 0.3 * Math.sin((k - 0.5) * Math.PI * 2); glow += 1; }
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
  v.shadow.position.y = 0.03 - p.y;
  v.shadow.material.opacity = clamp(1 - Math.max(0, lift + p.y) / (B.h * 0.6), 0.2, 1);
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
  const mesh = e.kind === 'boss' ? makeBossVisual(e) : e.kind === 'mob' ? makeMobMesh(e.type) : makeWispMesh(e.color);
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
    state: 'idle', stateUntil: 0, nextProj: t + 3, nextSlam: t + 2, nextUlt: t + 14, nextLeap: t + 9, ultIx: 0, hitters: new Set(),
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
  if (now() > me.deadUntil && !inRift) {
    const h = headWorld();
    list.push({ id: net.myId, x: h.x, y: h.y, z: h.z });
  }
  for (const p of net.players.values()) if (p.head && p.head.z < RIFT_EDGE) list.push({ id: p.id, x: p.head.x, y: p.head.y, z: p.head.z });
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
        e.y = e.kind === 'boss' ? 0 : e.kind === 'mob' ? (MOBS[e.type].behave === 'flyer' ? 4 : 0) : 1.5;
        e.respawnAt = 0;
        if (e.kind === 'mob') { e.rage = false; e.jumpS = null; e.nextJump = t + rand(3, 6); }
        if (e.kind === 'boss') {
          e.rage = false;
          e.leap = null;
          e.nextLeap = t + 12;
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
    if (e.kind === 'mob') { hostMob(e, t, dt, near, nd); continue; }
    hostBoss(e, t, dt, near, nd, ts);
  }
}
// One boss's brain (host only). Bosses never heal: health only goes down until they're beaten.
function hostBoss(e, t, dt, near, nd, ts) {
  const B = BOSSES[e.type];
  const big = B.h / 8;
  // leaping through the air (v5): the same arc on every headset
  if (e.state === 'leap' && e.leap) {
    const L = e.leap;
    const k = (t - L.t0) / L.dur;
    const p = mobArc(L, k);
    e.x = p.x; e.y = p.y; e.z = p.z;
    if (k < 1) return;
    e.x = L.to[0]; e.y = 0; e.z = L.to[2];
    e.leap = null;
    e.state = 'idle';
    const s = { t: 'slam', id: e.id, at: [r1(e.x), 0, r1(e.z)], r: 6.5 * big, dmg: 22, land: 1 };
    doSlam(s);
    net.send(s);
    return;
  }
  const busy = ['rise', 'roar', 'windup', 'ult', 'sink', 'crouch'].includes(e.state);
  if (busy && t < e.stateUntil) return;
  if (busy) {
    const was = e.state;
    e.state = 'idle';
    if (was === 'crouch' && e.leap) {
      e.state = 'leap';
      e.leap.t0 = t;
      const m = { t: 'bfx', id: e.id, k: 'leap', from: e.leap.from, to: e.leap.to, h: e.leap.h, dur: e.leap.dur };
      onBossFx(m);
      net.send(m);
      return;
    }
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
  // leap at you (v5): crouch, the landing spot glows, then it jumps across and slams down where you were
  if (t > e.nextLeap && len > 9 * big && len < 32 * big && near.y < 8) {
    e.nextLeap = t + (e.rage ? 9 : 14) + rand(0, 4);
    let tx = near.x + rand(-1, 1);
    let tz = near.z + rand(-1, 1);
    const lim = Math.max(3, home.r - 3 * big);
    const hd = Math.hypot(tx - home.x, tz - home.z);
    if (hd > lim) { tx = home.x + ((tx - home.x) / hd) * lim; tz = home.z + ((tz - home.z) / hd) * lim; }
    if (Math.hypot(tx - e.x, tz - e.z) > 4 * big) {
      const dur = e.rage ? 1.1 : 1.35;
      e.leap = { from: [r1(e.x), 0, r1(e.z)], to: [r1(tx), 0, r1(tz)], h: 5 * big, dur, t0: 0 };
      e.state = 'crouch';
      e.stateUntil = t + 0.85;
      const m = { t: 'bfx', id: e.id, k: 'crouch', to: e.leap.to, r: 6.5 * big, warn: 0.85 + dur };
      onBossFx(m);
      net.send(m);
      return;
    }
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
  } else if (m.k === 'crouch') {
    startBossAnim(e, 'crouch', 0.85);
    if (m.to) warnRing(m.to[0], m.to[2], m.r || 6, B.color, m.warn || 2);
    if (close) sfx('charge');
  } else if (m.k === 'leap') {
    const v = e.mesh.userData.boss;
    if (v) v.leap = { from: m.from, to: m.to, h: m.h, dur: m.dur, t0: now() };
    startBossAnim(e, 'leap', m.dur);
    if (close) { sfx('roar'); buzzBoth(0.3, 80); }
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
    if (d < r + 6) buzzBoth(Math.min(1, 1.2 - d / (r + 6)), s.land ? 260 : 160);
    if (s.land) { burst(at, 0x9a8a70, 40, 9); if (e && e.mesh.userData.boss) e.mesh.userData.boss.leap = null; }
    if (d < r && f.y < 2) hurt(s.dmg || 18);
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
function hitEnemy(id, dmg, slow) {
  if (id.startsWith('pl:')) return hitFoe(id.slice(3), dmg, slow); // another player, in the Rift
  const e = enemies.get(id);
  if (!e || !e.alive) return;
  e.flash = 0.15;
  sfx('hit');
  if (e.kind === 'boss') {
    const B = BOSSES[e.type];
    const p = e.mesh.position;
    damageNumber(new V3(p.x + rand(-1, 1), p.y + B.h * rand(0.6, 0.9) + (B.hover || 0), p.z + rand(-1, 1)), Math.round(dmg));
    quest('BossDamage', Math.round(dmg));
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
    } else if (e.kind === 'mob') {
      const M = MOBS[e.type];
      burst(e.mesh.position.clone().setY(e.mesh.position.y + M.h * 0.5), M.color, 26, 5);
      if (nearMe(e, 30)) sfx('boom');
    } else burst(e.mesh.position, 0xffffff, 18, 5);
  }
  const mine = k.all ? k.all.includes(net.myId) : k.by === net.myId;
  if (mine) {
    const amt = k.reward * coinMul();
    me.coins += amt;
    sfx('coin');
    toast(k.kind === 'boss' ? `BOSS DOWN! +${amt} coins` : `+${amt} coins`);
    if (k.kind === 'boss') {
      quest('Boss');
      badge('BossSlayer');
      if (e && e.type === 'titan') { quest('Raid'); badge('RaidChampion'); }
    }
    persist();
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
    } else if (e.kind === 'mob') updateMobVisual(e, dt, t);
    else updateBossVisual(e, dt, t);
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
  if (inRift) return music.set({ root: 73.4, rage: now() < (me.lastHurt || 0) + 8 || (me.kos || 0) >= PVP.winAt - 1 });
  music.set(best ? { root: BOSSES[best.type].root, rage: !!best.rage } : null);
}

function hurt(n) {
  if (me.god || now() < me.deadUntil) return;
  const t = now();
  const P = t < me.titanUntil ? coreInfo().titan.passive : '';
  if (t < (me.ghostUntil || 0) || P === 'Ghost') n *= 0.4;
  if (t < (me.armorUntil || 0) || P === 'Armor' || P === 'Royal') n *= 0.5;
  me.lastHurt = t;
  if (me.shieldHp > 0) {
    const block = Math.min(me.shieldHp, n);
    me.shieldHp -= block;
    n -= block;
    if (me.shieldHp <= 0) { toast('Your shield popped!'); burst(headWorld().add(new V3(0, -0.4, 0)), 0x5ac8ff, 24, 4); }
    if (n <= 0) return buzzBoth(0.3, 40);
  }
  me.hp -= n;
  sfx('hurt');
  buzz('left', 0.8, 120);
  buzz('right', 0.8, 120);
  $('hurt').style.boxShadow = 'inset 0 0 160px rgba(255,0,0,.75)';
  setTimeout(() => { $('hurt').style.boxShadow = 'inset 0 0 120px rgba(255,0,0,0)'; }, 250);
  if (me.hp <= 0 && me.items.feather > 0) {
    me.items.feather--;
    me.hp = 60;
    me.safeUntil = t + 2;
    persist();
    banner('🪶 THE PHOENIX FEATHER SAVED YOU!', '#ffcd3c', 2.5);
    sfx('rise');
    burst(headWorld(), 0xffa53c, 50, 6);
  }
  if (me.hp <= 0) die();
}
function die() {
  if (inRift) return riftKO();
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
  const color = coreLook(coreName).color;
  const m = new THREE.Mesh(shotGeo, shotMat(color));
  m.position.copy(origin);
  m.scale.setScalar(me.scale && mine ? me.scale : 1);
  scene.add(m);
  shots.push({ m, v: dir.clone().normalize().multiplyScalar(30), life: 2.2, mine, dmg, core: coreName, color });
  sfx('shot');
}
const _shotA = new V3(), _shotP = new V3(), _shotSeg = new THREE.Line3();
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.life -= dt;
    if (s.homing && s.mine) {
      const t = enemiesNear(s.m.position, 18)[0];
      if (t) {
        const want = t.e.mesh.position.clone().setY(t.e.mesh.position.y + (t.e.kind === 'boss' ? BOSSES[t.e.type].h * 0.5 : 0)).sub(s.m.position).normalize().multiplyScalar(s.v.length());
        s.v.lerp(want, Math.min(1, dt * 4));
      }
    }
    if (s.grav) s.v.y -= s.grav * dt;
    _shotA.copy(s.m.position);
    s.m.position.addScaledVector(s.v, dt);
    let hit = false;
    const sp = s.m.position;
    // check the whole path since the last frame, so fast shots can't skip through anyone
    const pathDist = (c) => _shotSeg.set(_shotA, sp).closestPointToPoint(c, true, _shotP).distanceTo(c);
    if (sp.z > RIFT_EDGE) for (let k = 1; k <= 3 && !hit; k++) if (riftBlocks(_shotP.lerpVectors(_shotA, sp, k / 3))) { hit = true; sp.copy(_shotP); } // pillars and crystals stop shots in the Rift
    if (s.boom && !hit) { const g = groundAt(sp.x, sp.z); if (g !== null && sp.y <= g + 0.15 && sp.y > g - 2) hit = true; }
    if (s.foe && !hit && inRift && now() > me.deadUntil) {
      // a practice rival's shot
      const b = headWorld().add(new V3(0, -0.45 * me.scale, 0));
      if (pathDist(b) < 0.45 * me.scale + 0.2) {
        hit = true;
        if (now() > (me.safeUntil || 0)) { me.lastHitBy = { id: s.foe.id, name: s.foe.name, bot: true, t: now() }; hurt(s.foeDmg); }
      }
    }
    if (s.mine && !hit) {
      for (const e of allFoes()) {
        if (!e.alive) continue;
        const hs = e.kind === 'player' ? { c: e.mesh.position, r: 0.5 * (e.p.scale || 1) } : e.kind === 'boss' ? bossHitSphere(e) : e.kind === 'mob' ? mobHitSphere(e) : null;
        const r = hs ? hs.r : 0.9;
        const c = hs ? hs.c : e.mesh.position;
        if (pathDist(c) < r + 0.3 * s.m.scale.x) {
          if (s.boom) sp.copy(_shotP);
          if (!s.boom) hitEnemy(e.id, s.dmg, s.slow ? 2 : 0);
          if (s.slow) e.webbed = now() + 3;
          hit = true;
          break;
        }
      }
    }
    if (hit || s.life <= 0 || s.m.position.y < -15) {
      if (s.boom && s.m.position.y > -15) explodeShot(s);
      if (hit) burst(s.m.position, s.color !== undefined ? s.color : coreLook(s.core).color, 8 + Math.round(s.m.scale.x * 4), 3);
      scene.remove(s.m);
      shots.splice(i, 1);
    }
  }
}
const ready = (k, secs) => me.unlimited || now() >= me.cd[k] ? ((me.cd[k] = now() + (me.unlimited ? 0.15 : secs)), true) : false;
const dmgMul = () => (now() < (me.crystalUntil || 0) ? 1.5 : 1) * (now() < me.titanUntil ? 1.5 : 1) * (now() < me.creatureUntil ? 1.25 : 1) * (ev.k === 'night' && now() < ev.until ? 1.5 : 1);
const speedMul = () => {
  const P = now() < me.titanUntil ? coreInfo().titan.passive : '';
  return (me.speedy ? 3 : 1) * (now() < (me.bootsUntil || 0) ? 1.6 : 1) * (now() < (me.slowUntil || 0) ? 0.5 : 1) * (P === 'Speed' || P === 'Jump' ? 1.5 : 1);
};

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
// ============================================================ powers: every core's own 3 powers (from the Roblox game)
// Punch right / right trigger = power 1 (a quick core shot fires while it's charging), punch left = power 2,
// push both hands = power 3. Damage is a little higher than Roblox because bosses have Roblox health.
const POWERS = {
  Heal: { k: 'heal', amt: 35 },
  Fireball: { k: 'shot', dmg: 30, size: 2.2, speed: 28 },
  RockWall: { k: 'wall' },
  SpiderArms: { k: 'cone', range: 6, dmg: 24 },
  Zap: { k: 'chain', n: 1, range: 20, dmg: 24 },
  Vanish: { k: 'blink', dist: 6, ghost: 4 },
  MoonJump: { k: 'jump', vy: 13 },
  Blink: { k: 'blink', dist: 9 },
  TitanStomp: { k: 'ring', range: 9, dmg: 48 },
  AdminPower: { k: 'shot', dmg: 60, size: 2.6, speed: 40, color: 0xffffff },
  TidalWave: { k: 'cone', range: 14, dmg: 22, ang: 0.7, color: 0x2fb7ff },
  FlameDash: { k: 'dash', dist: 7, dmg: 26 },
  Quake: { k: 'ring', range: 11, dmg: 24 },
  WebShot: { k: 'shot', dmg: 12, n: 3, spread: 0.15, slow: true, color: 0xf0f0f0 },
  ChainLightning: { k: 'chain', n: 4, range: 16, dmg: 22 },
  Swap: { k: 'blink', dist: 12 },
  BlackHole: { k: 'zone', at: 'ahead', ahead: 8, r: 6, dps: 22, dur: 3, pull: true, color: 0x22104a },
  Recall: { k: 'recall', heal: 20 },
  TitanRoar: { k: 'ring', range: 13, dmg: 30 },
  MeteorShower: { k: 'rain', count: 6, dist: 12, spread: 5, dmg: 40, color: 0xffffff },
  Whirlpool: { k: 'zone', at: 'self', r: 6, dps: 14, dur: 4, color: 0x2fb7ff },
  InfernoRing: { k: 'ring', range: 10, dmg: 36 },
  BoulderThrow: { k: 'shot', dmg: 36, size: 3, speed: 20, color: 0x7a5a3a },
  Spiderlings: { k: 'shot', dmg: 12, n: 3, spread: 0.35, size: 0.9, speed: 14, homing: true },
  ThunderStrike: { k: 'strike', n: 2, range: 25, dmg: 40 },
  PortalTrap: { k: 'zone', at: 'ahead', ahead: 8, r: 4.5, dps: 18, dur: 3, color: 0xb400ff },
  GravitySlam: { k: 'slam', range: 12, dmg: 36 },
  BlinkStrike: { k: 'blinkhit', dist: 10, range: 5, dmg: 30 },
  TitanFist: { k: 'shot', dmg: 55, size: 4, speed: 26 },
  Supernova: { k: 'ring', range: 16, dmg: 65, flash: true },
  SteamJet: { k: 'cone', range: 8, dmg: 24, ang: 0.5, color: 0xffffff },
  FogCloak: { k: 'zone', at: 'self', r: 6, dps: 8, dur: 5, ghost: true, color: 0xdfe6ee },
  Geyser: { k: 'erupt', ahead: 8, r: 3.5, dmg: 32 },
  LavaBall: { k: 'shot', dmg: 28, size: 2.4, speed: 24 },
  Eruption: { k: 'rain', count: 5, dist: 0, spread: 7, dmg: 22, color: 0xff3c00 },
  MagmaArmor: { k: 'zone', at: 'self', r: 4.5, dps: 10, dur: 6, armor: true, color: 0xff3c00 },
  PoisonSpit: { k: 'shot', dmg: 16, size: 1.3, speed: 30 },
  ToxicCloud: { k: 'zone', at: 'ahead', ahead: 7, r: 5, dps: 12, dur: 5, color: 0x78ff3c },
  VenomFangs: { k: 'dash', dist: 6, dmg: 28 },
  HailStorm: { k: 'rain', count: 8, dist: 10, spread: 5, dmg: 14, color: 0xcfeeff },
  Tornado: { k: 'zone', at: 'ahead', ahead: 3, r: 3.5, dps: 14, dur: 4, moving: 5, color: 0x9fb4d0 },
  Thunderclap: { k: 'ring', range: 12, dmg: 30, bolt: true },
  VoidOrb: { k: 'shot', dmg: 30, size: 3, speed: 16 },
  ShadowStep: { k: 'step', range: 25, dmg: 28 },
  EventHorizon: { k: 'zone', at: 'self', r: 9, dps: 10, dur: 5, pull: true, color: 0x46006e },
  WarpBolt: { k: 'shot', dmg: 26, size: 1.4, speed: 55 },
  PhaseDash: { k: 'dash', dist: 10, dmg: 22 },
  PortalBarrage: { k: 'shot', dmg: 16, n: 5, spread: 0.12, size: 1.2, speed: 34 },
  MountainCrush: { k: 'ring', range: 10, dmg: 42 },
  ColossusCharge: { k: 'dash', dist: 10, dmg: 32 },
  Earthshatter: { k: 'line', len: 16, dmg: 30 },
};
const powerName = (id) => id.replace(/([a-z])([A-Z])/g, '$1 $2');
const arr3 = (v) => v.toArray().map((x) => +x.toFixed(2));
me.cd.b = 0;
me.history = [];

// enemies close to a point (bosses count from the edge of their body)
function enemiesNear(pos, r) {
  const out = [];
  for (const e of allFoes()) {
    if (!e.alive) continue;
    const p = e.mesh.position;
    let d = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (e.kind === 'boss') d -= BOSSES[e.type].h * 0.3;
    if (d < r) out.push({ e, d });
  }
  return out.sort((a, b) => a.d - b.d);
}
function hitAll(list, dmg, slow) { for (const { e } of list) hitEnemy(e.id, dmg, slow); }

// quick core shot: what a punch does while power 1 recharges
function basicShot(origin, dir) {
  if (!ready('b', 0.45)) return;
  const dmg = Math.round(coreInfo().dmg * dmgMul());
  fireShot(origin, dir, me.core, true, dmg);
  net.send({ t: 'shot', o: arr3(origin), d: dir.toArray().map((v) => +v.toFixed(3)), c: me.core, s: me.scale });
}
function castPower(slot, origin, dir) {
  const C = coreInfo();
  if (C.none) return false;
  const A = activePowers();
  const id = A.p[slot];
  if (!ready('p' + (slot + 1), Math.max(0.45, A.cd[slot] * 0.6))) return false;
  doPower(id, C, me.core, origin, dir, me.scale, true);
  net.send({ t: 'pfx', id, c: me.core, o: arr3(origin), d: arr3(dir), s: +me.scale.toFixed(2), f: arr3(feetWorld()) });
  if (slot === 2) quest('Power3');
  return true;
}
function power1(origin, dir) {
  if (!castPower(0, origin, dir)) basicShot(origin, dir);
}
function power2(origin, dir) {
  if (!castPower(1, origin, dir)) toast(coreInfo().none ? 'Get a core bundle in the Shop for powers' : `${powerName(activePowers().p[1])} is charging`);
}
function power3(origin, dir) {
  const o = origin || headWorld();
  const d = dir || camera.getWorldDirection(new V3());
  if (!castPower(2, o, d)) toast(coreInfo().none ? 'Get a core bundle in the Shop for powers' : `${powerName(activePowers().p[2])} is charging`);
}
function power1Free(origin, dir, coreName, dmg) {
  fireShot(origin, dir, coreName, true, dmg);
  net.send({ t: 'shot', o: arr3(origin), d: arr3(dir), c: coreName, s: me.scale });
}
// One power. mine = I cast it (moves me, deals damage); otherwise it's someone else's: just show it.
function doPower(id, C, coreName, origin, dir, S, mine, feet) {
  const P = POWERS[id];
  if (!P) return;
  const col = P.color !== undefined ? P.color : C.color;
  const flat = new V3(dir.x, 0, dir.z);
  if (flat.lengthSq() < 1e-4) flat.set(0, 0, -1);
  flat.normalize();
  const mul = mine ? dmgMul() : 0;
  const dmg = Math.round((P.dmg || 0) * mul);
  const base = mine ? feetWorld() : (feet || new V3(origin.x, 0, origin.z));
  sfx(P.k === 'shot' ? 'shot' : 'power');
  if (mine && P.k !== 'shot') toast(powerName(id).toUpperCase() + '!', 1.2);
  switch (P.k) {
    case 'shot': {
      const n = P.n || 1;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * (P.spread || 0);
        const d = dir.clone().applyAxisAngle(new V3(0, 1, 0), a);
        spawnShot(origin, d, { color: col, size: (P.size || 1) * (mine ? S : S), speed: P.speed || 30, dmg: mine ? dmg : 0, mine, homing: P.homing, slow: P.slow, core: coreName });
      }
      break;
    }
    case 'heal':
      if (mine) { me.hp = Math.min(me.maxHp, me.hp + P.amt); toast(`Healed +${P.amt}`); }
      burst(origin, 0x4cff7a, 18, 2);
      break;
    case 'wall':
      makeWallAt(base, flat, S);
      break;
    case 'cone': {
      const ang = P.ang || 0.6;
      for (let i = 1; i <= 5; i++) burst(base.clone().addScaledVector(flat, (P.range * S * i) / 5).setY(base.y + 1.2 * S), col, 6, 3);
      if (mine) {
        const list = enemiesNear(base, P.range * S).filter(({ e }) => {
          const v = new V3(e.mesh.position.x - base.x, 0, e.mesh.position.z - base.z);
          return v.length() < 2 || v.normalize().dot(flat) > Math.cos(ang);
        });
        hitAll(list, dmg);
      }
      break;
    }
    case 'chain': {
      const list = enemiesNear(base, P.range * S).slice(0, P.n);
      for (const { e } of list) {
        zap(origin, e.mesh.position.clone().setY(e.mesh.position.y + (e.kind === 'boss' ? BOSSES[e.type].h * 0.5 : 0)));
        if (mine) hitEnemy(e.id, dmg);
      }
      if (!list.length) burst(origin, col, 10, 4);
      break;
    }
    case 'strike': {
      const list = enemiesNear(base, P.range * S).slice(0, P.n);
      for (const { e } of list) {
        skyBolt(e.mesh.position.x, e.mesh.position.z);
        if (mine) hitEnemy(e.id, dmg);
      }
      if (!list.length) skyBolt(base.x + flat.x * 10, base.z + flat.z * 10);
      break;
    }
    case 'blink':
      burst(origin, col, 20, 3);
      if (mine) {
        moveRig(flat.clone().multiplyScalar(P.dist * S));
        if (P.ghost) { me.ghostUntil = now() + P.ghost; toast('Vanished! Hard to hit for a few seconds'); }
        burst(headWorld(), col, 20, 3);
      }
      break;
    case 'blinkhit': {
      burst(origin, col, 20, 3);
      if (mine) moveRig(flat.clone().multiplyScalar(P.dist * S));
      const at = mine ? feetWorld() : base.clone().addScaledVector(flat, P.dist * S);
      ring(at, col, P.range * S);
      if (mine) hitAll(enemiesNear(at, P.range * S), dmg);
      break;
    }
    case 'jump':
      burst(base, col, 20, 4);
      if (mine) me.vy = P.vy * Math.sqrt(S);
      break;
    case 'ring':
      ring(base, col, P.range * S);
      burst(base.clone().setY(base.y + 0.5), col, 30, 6);
      if (P.flash) skyFlash(base, col);
      if (P.bolt) skyBolt(base.x, base.z);
      if (mine) hitAll(enemiesNear(base, P.range * S), dmg);
      sfx('boom');
      break;
    case 'dash': {
      const from = base.clone();
      const to = base.clone().addScaledVector(flat, P.dist * S);
      for (let i = 0; i <= 6; i++) burst(from.clone().lerp(to, i / 6).setY(base.y + 0.8 * S), col, 5, 3);
      if (mine) {
        moveRig(flat.clone().multiplyScalar(P.dist * S));
        const hit = [...allFoes()].filter((e) => e.alive && segDist(e.mesh.position, from, to) < 3.5 * S + (e.kind === 'boss' ? BOSSES[e.type].h * 0.3 : 0));
        for (const e of hit) hitEnemy(e.id, dmg);
      }
      break;
    }
    case 'recall':
      burst(origin, col, 20, 3);
      if (mine) {
        const old = me.history.find((h) => now() - h.t >= 4) || me.history[me.history.length - 1];
        if (old) {
          const h = headWorld();
          rig.position.x += old.x - h.x;
          rig.position.z += old.z - h.z;
          rig.position.y = old.y;
          me.vy = 0;
        }
        me.hp = Math.min(me.maxHp, me.hp + P.heal);
        toast('Recalled! +' + P.heal);
      }
      break;
    case 'rain':
      for (let i = 0; i < P.count; i++) {
        const at = base.clone().addScaledVector(flat, P.dist * S).add(new V3(rand(-P.spread, P.spread), 0, rand(-P.spread, P.spread)));
        setTimeout(() => skyDrop(at.x, at.z, col, mine ? dmg : 0, 4 * Math.min(S, 2)), 200 + i * 180);
      }
      break;
    case 'zone': {
      const center = P.at === 'ahead' ? base.clone().addScaledVector(flat, P.ahead * S) : base.clone();
      powerZone(center, flat, P, S, col, mine ? Math.round(P.dps * mul) : 0, mine);
      break;
    }
    case 'slam':
      burst(base, col, 20, 4);
      if (mine) me.vy = 10;
      setTimeout(() => {
        const at = mine ? feetWorld() : base;
        ring(at, col, P.range * S);
        burst(at.clone().setY(at.y + 0.5), col, 40, 7);
        sfx('boom');
        if (mine) { hitAll(enemiesNear(at, P.range * S), dmg); buzzBoth(0.8, 150); }
      }, 650);
      break;
    case 'step': {
      if (!mine) { burst(origin, col, 20, 3); break; }
      const t = enemiesNear(base, P.range * S)[0];
      if (!t) { toast('No enemy close enough'); me.cd.p2 = 0; break; }
      const ep = t.e.mesh.position;
      const away = new V3(ep.x - base.x, 0, ep.z - base.z).normalize();
      const behind = (t.e.kind === 'boss' ? BOSSES[t.e.type].h * 0.35 : 0) + 2.5;
      const h = headWorld();
      burst(h, col, 20, 3);
      rig.position.x += ep.x + away.x * behind - h.x;
      rig.position.z += ep.z + away.z * behind - h.z;
      hitEnemy(t.e.id, dmg);
      burst(headWorld(), col, 20, 3);
      break;
    }
    case 'erupt': {
      const at = base.clone().addScaledVector(flat, P.ahead * S);
      warnRing(at.x, at.z, P.r * S, 0xffffff, 0.5);
      setTimeout(() => {
        const col2 = new THREE.Mesh(new THREE.CylinderGeometry(1.2 * S, 1.6 * S, 9 * S, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.8, depthWrite: false }));
        col2.position.set(at.x, 4.5 * S, at.z);
        scene.add(col2);
        burst(at.clone().setY(1), 0xffffff, 40, 8);
        sfx('wave');
        if (mine) hitAll(enemiesNear(at, P.r * S), dmg);
        const t0 = now();
        addHazard({ update: () => { const k = (now() - t0) / 0.8; col2.material.opacity = 0.8 * (1 - k); col2.scale.y = 1 + k * 0.3; return k >= 1; }, cleanup: () => { scene.remove(col2); col2.geometry.dispose(); col2.material.dispose(); } });
      }, 500);
      break;
    }
    case 'line': {
      const hitIds = new Set();
      for (let i = 1; i <= Math.round(P.len / 2); i++) {
        const at = base.clone().addScaledVector(flat, i * 2 * S);
        setTimeout(() => {
          const s = new THREE.Mesh(spikeGeo, spikeMat);
          s.position.set(at.x, -1.7, at.z);
          s.scale.setScalar(S);
          s.rotation.set(rand(-0.2, 0.2), rand(0, 3), rand(-0.2, 0.2));
          scene.add(s);
          burst(at.clone().setY(0.3), 0x9a8a70, 6, 4);
          if (mine) for (const { e } of enemiesNear(at, 2.2 * S)) if (!hitIds.has(e.id)) { hitIds.add(e.id); hitEnemy(e.id, dmg); }
          const t0 = now();
          addHazard({ update: () => { const k = now() - t0; s.position.y = k < 0.12 ? -1.7 + (k / 0.12) * 3.4 * S : k < 1.2 ? 1.7 * S : 1.7 * S - (k - 1.2) * 4 * S; return k > 2; }, cleanup: () => scene.remove(s) });
        }, i * 70);
      }
      sfx('stomp');
      break;
    }
  }
}
function segDist(p, a, b) {
  const ab = new V3(b.x - a.x, 0, b.z - a.z);
  const ap = new V3(p.x - a.x, 0, p.z - a.z);
  const k = clamp(ap.dot(ab) / Math.max(ab.lengthSq(), 1e-6), 0, 1);
  return ap.sub(ab.multiplyScalar(k)).length();
}
// shots with options (size, speed, homing, slowing webs)
function spawnShot(origin, dir, o) {
  const m = new THREE.Mesh(shotGeo, shotMat(o.color));
  m.position.copy(origin);
  m.scale.setScalar(o.size || 1);
  scene.add(m);
  shots.push({ m, v: dir.clone().normalize().multiplyScalar(o.speed || 30), life: 2.4, mine: o.mine, dmg: o.dmg, core: o.core, homing: o.homing, slow: o.slow, color: o.color });
}
function makeWallAt(feet, f, S) {
  const p = feet.clone().addScaledVector(f, 3 * S);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(5 * S, 3 * S, 0.8 * S), mat(0x8a6a44, { flatShading: true }));
  wall.position.set(p.x, feet.y + 1.5 * S, p.z);
  wall.rotation.y = Math.atan2(f.x, f.z);
  scene.add(wall);
  walls.push(wall);
  burst(wall.position, 0x9a8a70, 16, 3);
  setTimeout(() => { scene.remove(wall); walls.splice(walls.indexOf(wall), 1); }, 8000);
}
function makeWall() { makeWallAt(feetWorld(), forwardFlat(), me.scale); }
// a lightning bolt from the sky that only hurts enemies (players' own powers)
function skyBolt(x, z) {
  const pts = [];
  for (let y = 36; y >= 0; y -= 4) pts.push(new V3(x + rand(-1, 1), y, z + rand(-1, 1)));
  pts.push(new V3(x, 0, z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), boltMat);
  scene.add(line);
  burst(new V3(x, 0.4, z), 0xfff27a, 16, 6);
  sfx('zap');
  setTimeout(() => { scene.remove(line); line.geometry.dispose(); }, 220);
}
function skyFlash(at, color) {
  const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  f.position.copy(at).setY(at.y + 2);
  f.scale.setScalar(30);
  scene.add(f);
  const t0 = now();
  addHazard({ update: () => { const k = (now() - t0) / 0.6; f.material.opacity = 1 - k; return k >= 1; }, cleanup: () => { scene.remove(f); f.material.dispose(); } });
}
// something falling from the sky (Meteor Shower, Hail Storm, Eruption): hurts enemies only
function skyDrop(x, z, color, dmg, r) {
  const m = new THREE.Mesh(PROJ.meteor.geo, glowMatCached(color));
  m.position.set(x + rand(-3, 3), 22, z + rand(-3, 3));
  scene.add(m);
  const from = m.position.clone();
  const to = new V3(x, 0.3, z);
  const t0 = now();
  addHazard({
    update: () => {
      const k = (now() - t0) / 0.55;
      m.position.lerpVectors(from, to, Math.min(1, k));
      m.rotation.x += 0.3;
      if (k >= 1) {
        burst(to, color, 18, 5);
        sfx('boom');
        if (dmg) hitAll(enemiesNear(to, r), dmg);
        return true;
      }
      return false;
    },
    cleanup: () => scene.remove(m),
  });
}
const glowCache = {};
function glowMatCached(c) { return glowCache[c] || (glowCache[c] = glowMat(c)); }
// lingering power areas: Whirlpool, Black Hole, Toxic Cloud, Tornado, Magma Armor...
function powerZone(center, flat, P, S, col, dmg, mine) {
  const r = P.r * S;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 32, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  const swirl = new THREE.Mesh(new THREE.TorusGeometry(r * 0.7, 0.08 * S + 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8 }));
  swirl.rotation.x = Math.PI / 2;
  const tall = P.moving ? 6 * S : 2.2 * S;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(r * (P.moving ? 0.5 : 0.95), r, tall, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
  const g = new THREE.Group();
  disc.position.y = 0.15;
  column.position.y = tall / 2;
  g.add(disc, swirl, column);
  g.position.copy(center);
  scene.add(g);
  if (mine && P.ghost) me.ghostUntil = now() + P.dur;
  if (mine && P.armor) me.armorUntil = now() + P.dur;
  const t0 = now();
  let tick = 0;
  addHazard({
    update: (dt) => {
      const el = now() - t0;
      if (P.at === 'self' && mine) g.position.copy(feetWorld());
      if (P.moving) g.position.addScaledVector(flat, P.moving * dt);
      swirl.rotation.z += dt * (P.pull ? -6 : 4);
      column.rotation.y += dt * 3;
      swirl.position.y = 0.5 + Math.sin(el * 4) * 0.3;
      if (Math.random() < 0.5) burst(g.position.clone().add(new V3(rand(-r, r), rand(0.3, tall), rand(-r, r))), col, 1, 1.5);
      tick -= dt;
      if (tick <= 0) {
        tick = 0.5;
        if (mine && dmg) hitAll(enemiesNear(g.position, r), Math.max(1, Math.round(dmg * 0.5)));
      }
      const fade = el > P.dur - 0.4 ? (P.dur - el) / 0.4 : 1;
      disc.material.opacity = 0.35 * fade;
      column.material.opacity = 0.18 * fade;
      return el >= P.dur;
    },
    cleanup: () => { scene.remove(g); for (const m of [disc, swirl, column]) { m.geometry.dispose(); m.material.dispose(); } },
  });
}

// ---------- Titan forms and creatures (each core has its own)
function titanSize() { return coreInfo().titan.size || 3; }
function startTitan() {
  if (coreInfo().none) return toast('Get a core bundle in the Shop to become a Titan');
  if (now() < me.titanUntil) { me.titanUntil = 0; return; }
  if (!ready('titan', 30)) return toast('Titan is charging');
  const T = coreInfo().titan;
  me.titanUntil = now() + (me.unlimited ? 99999 : T.size >= 5 ? 30 : T.size >= 4 ? 25 : 20);
  banner(`${T.name.toUpperCase()}!`, '#' + new THREE.Color(coreInfo().color).getHexString(), 2.2);
  toast(`${T.name}: ${PASSIVE_TEXT[T.passive] || ''}`, 3);
  sfx('boom');
  burst(feetWorld(), coreInfo().color, 50, 9);
  quest('Titan');
  badge('Titan');
}
const PASSIVE_TEXT = { Heal: 'heals you every second', Burn: 'burns enemies near you', Armor: 'half damage', Poison: 'poisons enemies near you', Shock: 'zaps the closest enemy', Ghost: 'hard to hit', Jump: 'super jumps and speed', Speed: 'super speed', Pull: 'storm hits enemies around you', Royal: 'heals, burns and armor' };
function startCreature() {
  if (coreInfo().none) return toast('Get a core bundle in the Shop to change form');
  if (now() < me.creatureUntil) { me.creatureUntil = 0; return; }
  if (!ready('creature', 30)) return toast('Creature form is charging');
  const C = coreInfo();
  me.creatureUntil = now() + (me.unlimited ? 99999 : 25);
  banner(`${C.creature.toUpperCase()}!`, '#' + new THREE.Color(C.color).getHexString(), 2);
  me.cd.p1 = me.cd.p2 = me.cd.p3 = 0;
  toast(`${C.creature}: ${activePowers().p.map(powerName).join(' · ')}. Flap your arms to fly`, 4);
  sfx('roar');
  burst(headWorld(), C.color, 40, 6);
  // the roar when you change hits enemies close by
  ring(feetWorld(), C.color, 6);
  hitAll(enemiesNear(feetWorld(), 6), 12);
  quest('Creature');
  save.stats.creatures = [...new Set([...(save.stats.creatures || []), C.creature])];
  if (save.stats.creatures.length >= 5) badge('CreatureMaster');
  persist();
}
function endForms() {
  me.titanUntil = 0;
  me.creatureUntil = 0;
}
// passives tick once a second while you're a Titan
function titanPassive() {
  if (now() >= me.titanUntil) return;
  const P = coreInfo().titan.passive;
  const S = me.scale;
  const near = enemiesNear(feetWorld(), 7 * S);
  if (P === 'Heal' || P === 'Royal') me.hp = Math.min(me.maxHp, me.hp + 5);
  if ((P === 'Burn' || P === 'Poison' || P === 'Royal' || P === 'Pull') && near.length) {
    hitAll(near, P === 'Royal' ? 14 : 8);
    for (const { e } of near.slice(0, 3)) burst(e.mesh.position.clone().setY(e.mesh.position.y + 1), P === 'Poison' ? 0x78ff3c : 0xff5a00, 4, 2);
  }
  if (P === 'Shock' && near.length) { zap(headWorld(), near[0].e.mesh.position); hitEnemy(near[0].e.id, 12); }
}

// ============================================================ Book: daily quests, badges, daily chest (saved on this device)
const QUESTS = {
  Boss: { t: 'Beat a boss', goal: 1, r: 100 },
  Creature: { t: 'Turn into a creature 3 times', goal: 3, r: 60 },
  Power3: { t: 'Use power 3 ten times', goal: 10, r: 50 },
  Roll: { t: 'Roll at the Item Altar 3 times', goal: 3, r: 60 },
  Teleport: { t: 'Travel 5 times', goal: 5, r: 40 },
  Titan: { t: 'Become a Titan twice', goal: 2, r: 60 },
  BossDamage: { t: 'Deal 500 damage to bosses', goal: 500, r: 80 },
  Raid: { t: 'Help beat the Forgotten Titan', goal: 1, r: 200 },
  UseItem: { t: 'Use 3 items', goal: 3, r: 50 },
  RiftKO: { t: 'Win 3 knockouts in the Rift', goal: 3, r: 90 },
};
const BADGES = {
  FirstCore: { n: 'First Core', t: 'Get your first bundle' },
  Titan: { n: 'Titan', t: 'Become a Titan' },
  BossSlayer: { n: 'Boss Slayer', t: 'Help beat any boss' },
  FirstFusion: { n: 'Fusion Master', t: 'Get a Fusion bundle' },
  CreatureMaster: { n: 'Creature Master', t: 'Be 5 different creatures' },
  Explorer: { n: 'Explorer', t: 'Travel to every place' },
  RaidChampion: { n: 'Raid Champion', t: 'Help beat the Forgotten Titan' },
  Collector: { n: 'Collector', t: 'Own every main core' },
  WeekStreak: { n: '7 Day Streak', t: 'Daily chest 7 days in a row' },
  QuestHero: { n: 'Quest Hero', t: 'Finish 10 quests' },
  MasterCollector: { n: 'Master Collector', t: 'Own every core, fusions too' },
  Stylish: { n: 'Stylish', t: 'Own 5 cosmetics' },
  RiftChampion: { n: 'Rift Champion', t: 'Win a Rift match against a real player' },
};
save.badges = save.badges || [];
save.stats = save.stats || {};
save.daily = save.daily || { last: '', streak: 0 };
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function todaysQuests() {
  const today = dayKey();
  if (!save.quests || save.quests.day !== today || save.quests.list.some((q) => !QUESTS[q.id])) {
    const ids = Object.keys(QUESTS).sort(() => Math.random() - 0.5).slice(0, 3);
    save.quests = { day: today, list: ids.map((id) => ({ id, prog: 0, done: false })) };
    persist();
  }
  return save.quests.list;
}
function quest(id, amount = 1) {
  const q = todaysQuests().find((x) => x.id === id && !x.done);
  if (!q) return;
  const Q = QUESTS[id];
  q.prog = Math.min(Q.goal, q.prog + amount);
  if (q.prog >= Q.goal) {
    q.done = true;
    me.coins += Q.r;
    save.stats.questsDone = (save.stats.questsDone || 0) + 1;
    banner(`QUEST DONE! +${Q.r} coins`, '#4cff7a', 2.5);
    sfx('coin');
    if (save.stats.questsDone >= 10) badge('QuestHero');
  }
  persist();
}
function badge(id) {
  if (save.badges.includes(id)) return;
  save.badges.push(id);
  persist();
  setTimeout(() => { banner(`🏅 BADGE: ${BADGES[id].n.toUpperCase()}`, '#ffcd3c', 3); sfx('coin'); }, 600);
}
function checkCollector() {
  if (MAIN_CORES.filter((n) => !CORES[n].admin).every((n) => me.owned.has(n))) badge('Collector');
  if (GIVEABLE.every((n) => me.owned.has(n))) badge('MasterCollector');
}
function chestReady() { return save.daily.last !== dayKey(); }
function openChest() {
  if (!chestReady()) return toast('Come back tomorrow for the next chest');
  const y = new Date();
  y.setDate(y.getDate() - 1);
  save.daily.streak = save.daily.last === dayKey(y) ? save.daily.streak + 1 : 1;
  save.daily.last = dayKey();
  const amt = (50 + 25 * (Math.min(save.daily.streak, 7) - 1)) * coinMul();
  me.coins += amt;
  persist();
  banner(`🎁 DAILY CHEST +${amt} coins (day ${save.daily.streak})`, '#ffcd3c', 3);
  sfx('coin');
  burst(headWorld(), 0xffcd3c, 40, 4);
  if (save.daily.streak >= 7) badge('WeekStreak');
  setTimeout(() => gainItem(randomItem(), 'Chest bonus:'), 1500);
  menu('book');
}

// ============================================================ Bundle Stand (was the Fusion Altar): touch it to open the bundle shop
const fusionOrb = new THREE.Group();
{
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.0, 10), mat(0x9a8fb8));
  ped.position.y = 0.5;
  const orbA = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 2), glowMat(0xff5a00));
  const orbB = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 2), glowMat(0x0096ff));
  fusionOrb.userData.a = orbA;
  fusionOrb.userData.b = orbB;
  fusionOrb.add(ped, orbA, orbB);
  fusionOrb.position.set(-3.2, 0, 2.2);
  scene.add(fusionOrb);
  const tag = makeTextSprite(1.6, 0.26);
  drawTextSprite(tag, '📦 CORE BUNDLES', '#ffcd3c', 'rgba(20,10,50,0.75)');
  tag.sprite.visible = true;
  tag.sprite.position.set(0, 2.3, 0);
  fusionOrb.add(tag.sprite);
}
function updateFusionOrb(t) {
  const a = fusionOrb.userData.a;
  const b = fusionOrb.userData.b;
  a.position.set(Math.cos(t * 2) * 0.35, 1.5 + Math.sin(t * 3) * 0.08, Math.sin(t * 2) * 0.35);
  b.position.set(-Math.cos(t * 2) * 0.35, 1.5 - Math.sin(t * 3) * 0.08, -Math.sin(t * 2) * 0.35);
}

// ============================================================ Travel (Roblox's B menu)
const PLACES = [
  { n: 'Shrine', x: 0, z: 4 },
  { n: 'Fire Island', x: 0, z: -46 },
  { n: 'Water Island', x: 46, z: 0 },
  { n: 'Earth Island', x: 0, z: 46 },
  { n: 'Storm Island', x: -46, z: 0 },
  { n: 'Void Isle', x: 35, z: -35 },
  { n: 'Titan Arena', x: -33, z: 33 },
];
function travelTo(place) {
  if (!me.unlimited && now() < (me.cd.travel || 0)) return toast(`Travel recharging (${Math.ceil(me.cd.travel - now())}s)`);
  if (!me.unlimited && now() < (me.lastHurt || 0) + 5) return toast("Can't travel right after getting hit");
  me.cd.travel = now() + 8;
  const h = headWorld();
  burst(h, coreInfo().color, 24, 4);
  rig.position.x += place.x - h.x;
  rig.position.z += place.z - h.z;
  rig.position.y = groundAt(place.x, place.z) || 0;
  me.vy = 0;
  rig.updateMatrixWorld(true);
  checkRift();
  sfx('rise');
  burst(headWorld(), coreInfo().color, 24, 4);
  toast(`Traveled to ${place.n}`);
  quest('Teleport');
  if (PLACES.some((p) => p.n === place.n)) {
    save.stats.places = [...new Set([...(save.stats.places || []), place.n])];
    if (save.stats.places.length >= PLACES.length) badge('Explorer');
    persist();
  }
}

// ============================================================ world events (host runs them, like Roblox)
const EVENTS = {
  double: { n: 'DOUBLE COINS', secs: 60, color: '#ffcd3c', text: 'Every coin counts twice!' },
  rain: { n: 'COIN RAIN', secs: 30, color: '#ffe27a', text: 'Grab the falling coins!' },
  meteor: { n: 'METEOR STORM', secs: 30, color: '#ff6a3a', text: 'Watch the sky!' },
  night: { n: 'NIGHT OF POWER', secs: 60, color: '#c9a0ff', text: 'Your powers hit 1.5x harder!' },
};
const ev = { k: null, until: 0, nextAt: 0, prevTime: null, meteorAt: 0 };
const coinMul = () => (ev.k === 'double' && now() < ev.until ? 2 : 1);
function startEvent(k, secs) {
  const E = EVENTS[k];
  if (!E) return;
  if (ev.k === 'night' && ev.prevTime) setTime(ev.prevTime);
  ev.k = k;
  ev.until = now() + (secs || E.secs);
  banner(`🌟 ${E.n}!`, E.color, 3);
  toast(E.text, 4);
  sfx('rise');
  if (k === 'night') { ev.prevTime = timeName; setTime('night'); }
}
function hostEvents(t) {
  if (!ev.nextAt) ev.nextAt = t + 330; // first event a little after the first raid
  if (t > ev.nextAt) {
    ev.nextAt = t + 480;
    const keys = Object.keys(EVENTS);
    const k = keys[(Math.random() * keys.length) | 0];
    startEvent(k);
    net.send({ t: 'event', k, secs: EVENTS[k].secs });
  }
  // Meteor Storm: meteors drop near everyone
  if (ev.k === 'meteor' && t < ev.until && t > ev.meteorAt) {
    ev.meteorAt = t + 1.6;
    for (const p of targets()) {
      const m = { t: 'meteor', k: 'meteor', from: [r1(p.x + rand(-8, 8)), 30, r1(p.z + rand(-8, 8))], to: [r1(p.x + rand(-6, 6)), 0, r1(p.z + rand(-6, 6))], dur: 1.6, r: 3, dmg: 12 };
      startMeteor(m);
      net.send(m);
    }
  }
}
function adminEvent() {
  const keys = Object.keys(EVENTS);
  const k = keys[(Math.random() * keys.length) | 0];
  if (net.isHost) { startEvent(k); net.send({ t: 'event', k, secs: EVENTS[k].secs }); ev.nextAt = now() + 480; }
  else net.send({ t: 'adminEvent' });
}
// falling coins during Coin Rain (each player catches their own)
const pickups = [];
const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16);
const coinMat = new THREE.MeshStandardMaterial({ color: 0xffcd3c, emissive: 0x8a5a00, emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.3 });
let coinSpawn = 0;
function updateEvents(dt, t) {
  if (ev.k && t > ev.until) {
    if (ev.k === 'night' && ev.prevTime) { setTime(ev.prevTime); ev.prevTime = null; }
    toast(`${EVENTS[ev.k].n} is over`);
    ev.k = null;
  }
  if (ev.k === 'rain') {
    coinSpawn -= dt;
    if (coinSpawn <= 0 && pickups.length < 30) {
      coinSpawn = 0.5;
      const h = headWorld();
      const x = h.x + rand(-12, 12);
      const z = h.z + rand(-12, 12);
      const g = groundAt(x, z);
      if (g !== null) {
        const c = new THREE.Mesh(coinGeo, coinMat);
        c.rotation.x = Math.PI / 2;
        c.position.set(x, 14, z);
        scene.add(c);
        pickups.push({ m: c, ground: g + 0.6, t0: t });
      }
    }
  }
  const body = feetWorld().add(new V3(0, 0.8, 0));
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    if (p.m.position.y > p.ground) p.m.position.y = Math.max(p.ground, p.m.position.y - dt * 9);
    p.m.rotation.z += dt * 4;
    let got = Math.hypot(p.m.position.x - body.x, p.m.position.z - body.z) < 1.6 * me.scale && Math.abs(p.m.position.y - body.y) < 2.5 * me.scale;
    for (const side of ['left', 'right']) if (hands[side] && hands[side].grip.getWorldPosition(new V3()).distanceTo(p.m.position) < 0.5) got = true;
    if (got || t - p.t0 > 25) {
      scene.remove(p.m);
      pickups.splice(i, 1);
      if (got) { me.coins += 5 * coinMul(); sfx('coin'); burst(p.m.position, 0xffcd3c, 8, 2); persist(); }
    }
  }
}

// ============================================================ pets: a mini creature that follows you (and your friends)
function makePet(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), glowMat(color));
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), eyeMat);
  const e2 = e1.clone();
  e1.position.set(-0.06, 0.04, 0.13);
  e2.position.set(0.06, 0.04, 0.13);
  const wingMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.1), wingMat);
  const w2 = w1.clone();
  w1.position.set(-0.16, 0.06, 0);
  w2.position.set(0.16, 0.06, 0);
  g.add(body, e1, e2, w1, w2);
  g.userData = { body, w1, w2, color };
  scene.add(g);
  return g;
}
let myPet = null;
function petFollow(pet, head, yaw, scale, t, hidden) {
  pet.visible = !hidden;
  if (hidden) return;
  const off = new V3(0.55, -0.15 + Math.sin(t * 2.4) * 0.08, 0.35).applyAxisAngle(new V3(0, 1, 0), yaw).multiplyScalar(scale);
  pet.position.lerp(head.clone().add(off), 0.08);
  pet.rotation.y = yaw + Math.PI;
  pet.userData.w1.rotation.y = Math.sin(t * 18) * 0.7;
  pet.userData.w2.rotation.y = -Math.sin(t * 18) * 0.7;
  pet.scale.setScalar(scale);
}
function updateMyPet(t) {
  const col = coreInfo().color;
  if (!myPet || myPet.userData.color !== col) {
    if (myPet) scene.remove(myPet);
    myPet = makePet(col);
  }
  const yaw = Math.atan2(-forwardFlat().x, -forwardFlat().z);
  petFollow(myPet, headWorld(), yaw, 1, t, now() < me.titanUntil || now() < me.creatureUntil);
}

// ============================================================ Greyson's look: crown, golden wings, rainbow trail, THE BOSS title
const crownMat = new THREE.MeshStandardMaterial({ color: 0xffcd3c, emissive: 0x7a5200, emissiveIntensity: 0.6, metalness: 0.9, roughness: 0.25 });
function makeCrown() {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 16, 1, true), crownMat);
  g.add(band);
  const gems = [0xff5a00, 0x0096ff, 0x7bd34a, 0xffe600, 0xb400ff];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), crownMat);
    spike.position.set(Math.cos(a) * 0.13, 0.075, Math.sin(a) * 0.13);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), glowMat(gems[i]));
    gem.position.set(Math.cos(a) * 0.135, 0.0, Math.sin(a) * 0.135);
    g.add(spike, gem);
  }
  return g;
}
function makeWings() {
  const g = new THREE.Group();
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffa000, emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.5 - i * 0.07, 0.07, 0.02), wingMat);
      f.position.set(s * (0.28 - i * 0.02), 0.12 - i * 0.09, 0);
      f.rotation.z = s * (0.35 - i * 0.2);
      w.add(f);
    }
    w.userData.side = s;
    g.add(w);
  }
  return g;
}
const rainbow = (t) => new THREE.Color().setHSL((t * 0.25) % 1, 1, 0.6);
function addKingLook(p) {
  if (p.av.king) return;
  const crown = makeCrown();
  const wings = makeWings();
  p.av.g.add(crown, wings);
  p.av.king = { crown, wings, trail: 0 };
  drawTextSprite(p.av.tag, '👑 THE BOSS 👑  ' + p.name, '#ffcd3c', 'rgba(60,20,0,0.75)');
}
function updateKingLook(p, t, dt) {
  const k = p.av.king;
  if (!k) return;
  const h = p.av.head.position;
  const s = p.scale || 1;
  k.crown.visible = !(p.look && p.look.hat); // his hat or cape shows instead of the crown or wings if he picks one
  k.wings.visible = !(p.look && p.look.back);
  k.crown.position.set(h.x, h.y + 0.17 * s, h.z);
  k.crown.scale.setScalar(s);
  k.crown.rotation.y = t * 0.8;
  k.wings.position.set(p.av.body.position.x, p.av.body.position.y + 0.15 * s, p.av.body.position.z);
  k.wings.scale.setScalar(s * 1.3);
  const yaw = p.headQ ? new THREE.Euler().setFromQuaternion(p.headQ, 'YXZ').y : 0;
  k.wings.rotation.y = yaw;
  for (const w of k.wings.children) { w.position.z = 0.16; w.rotation.y = w.userData.side * (0.4 + Math.sin(t * 3) * 0.25); }
  k.trail -= dt;
  if (p.look && p.look.trail) return;
  if (k.trail <= 0) { k.trail = 0.05; burst(p.av.body.position.clone().setY(p.av.body.position.y - 0.3 * s), rainbow(t).getHex(), 2, 1); }
}
// my own crown orbs (Greyson sees core orbs circling him) and rainbow sparkles
const kingOrbs = new THREE.Group();
{
  const cols = [0xff5a00, 0x0096ff, 0x7bd34a, 0xffe600, 0xb400ff, 0xffffff];
  cols.forEach((c) => kingOrbs.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowMat(c))));
  kingOrbs.visible = false;
  scene.add(kingOrbs);
}
let mySparkle = 0;
function updateMyKing(t, dt) {
  kingOrbs.visible = me.admin;
  if (!me.admin) return;
  const f = feetWorld();
  const S = me.scale;
  kingOrbs.children.forEach((o, i) => {
    const a = t * 1.4 + (i / 6) * Math.PI * 2;
    o.position.set(f.x + Math.cos(a) * 0.9 * S, f.y + 0.9 * S + Math.sin(t * 2 + i) * 0.1 * S, f.z + Math.sin(a) * 0.9 * S);
  });
  mySparkle -= dt;
  if (mySparkle <= 0 && !save.look.trail) { mySparkle = 0.12; burst(f.clone().setY(f.y + 0.1), rainbow(t).getHex(), 2, 1.2); }
}
function kingEntrance(name) {
  banner(`👑 THE BOSS ${name ? name.toUpperCase() + ' ' : ''}HAS ARRIVED 👑`, '#ffcd3c', 4);
  skyBolt(0, 0);
  setTimeout(() => skyBolt(rand(-3, 3), rand(-3, 3)), 250);
  sfx('roar');
}

// ============================================================ free coins for playing (+5 a minute, like Roblox)
let playCoinsAt = 0;
function playCoins(t) {
  if (!playCoinsAt) playCoinsAt = t + 60;
  if (t > playCoinsAt) {
    playCoinsAt = t + 60;
    me.coins += 5 * coinMul();
    persist();
    toast(`+${5 * coinMul()} coins for playing`);
  }
}

// ============================================================ Greyson's notes (12/12): creature abilities, more monsters, trading table
// ---------- creature forms get their own 3 abilities (same buttons and punches as normal powers)
const CREATURE_KIND = {
  'Mega Shark': 'shark', 'Fire Dragon': 'dragon', 'Rock Golem': 'golem', 'Giant Spider': 'spider', 'Thunder Wolf': 'wolf',
  'Shadow Panther': 'wolf', 'Moon Beast': 'wolf', 'Blink Fox': 'fox', 'Behemoth': 'behemoth', 'Golden Phoenix': 'phoenix',
  'Steam Serpent': 'serpent', 'Lava Hound': 'wolf', 'Venom Scorpion': 'scorpion', 'Thunderbird': 'bird', 'Void Dragon': 'dragon',
  'Warp Fox': 'fox', 'War Mammoth': 'mammoth', 'Frost Wolf': 'wolf', 'Sun Griffin': 'bird', 'Night Bat': 'bird', 'Treant': 'golem', 'Disco Dragon': 'dragon',
};
const CREATURE_POWERS = {
  dragon: ['DragonBreath', 'WingGust', 'DiveBomb'],
  shark: ['SharkBite', 'WaterJet', 'Frenzy'],
  golem: ['GolemSmash', 'BoulderToss', 'GroundPound'],
  spider: ['VenomBite', 'WebNet', 'SpiderSwarm'],
  wolf: ['Claw', 'Pounce', 'Howl'],
  fox: ['FoxFire', 'BlinkPounce', 'TailSwipe'],
  bird: ['TalonStrike', 'FeatherStorm', 'SkyDive'],
  serpent: ['TailWhip', 'SerpentBreath', 'Constrict'],
  scorpion: ['Stinger', 'PincerSnap', 'BurrowStrike'],
  behemoth: ['Trample', 'Earthquake', 'BehemothRoar'],
  mammoth: ['TuskCharge', 'MammothStomp', 'Avalanche'],
  phoenix: ['SunBreath', 'RebirthFlare', 'SolarDive'],
};
const CREATURE_CD = [3, 7, 11];
Object.assign(POWERS, {
  DragonBreath: { k: 'cone', range: 10, dmg: 30, ang: 0.5 },
  WingGust: { k: 'ring', range: 9, dmg: 20 },
  DiveBomb: { k: 'slam', range: 12, dmg: 40 },
  SharkBite: { k: 'cone', range: 5, dmg: 38 },
  WaterJet: { k: 'shot', dmg: 26, size: 1.6, speed: 36 },
  Frenzy: { k: 'dash', dist: 9, dmg: 30 },
  GolemSmash: { k: 'ring', range: 7, dmg: 40 },
  BoulderToss: { k: 'shot', dmg: 40, size: 3.2, speed: 20, color: 0x7a5a3a },
  GroundPound: { k: 'slam', range: 13, dmg: 45 },
  VenomBite: { k: 'cone', range: 5, dmg: 32 },
  WebNet: { k: 'shot', dmg: 14, n: 5, spread: 0.12, slow: true, color: 0xf0f0f0 },
  SpiderSwarm: { k: 'shot', dmg: 12, n: 5, spread: 0.3, size: 0.8, speed: 14, homing: true },
  Claw: { k: 'cone', range: 5, dmg: 34 },
  Pounce: { k: 'dash', dist: 9, dmg: 32 },
  Howl: { k: 'ring', range: 12, dmg: 24 },
  FoxFire: { k: 'shot', dmg: 16, n: 3, spread: 0.2, speed: 18, homing: true },
  BlinkPounce: { k: 'blinkhit', dist: 9, range: 5, dmg: 32 },
  TailSwipe: { k: 'ring', range: 6, dmg: 28 },
  TalonStrike: { k: 'dash', dist: 10, dmg: 30 },
  FeatherStorm: { k: 'shot', dmg: 12, n: 7, spread: 0.1, speed: 40, size: 0.8 },
  SkyDive: { k: 'slam', range: 12, dmg: 40 },
  TailWhip: { k: 'ring', range: 7, dmg: 30 },
  SerpentBreath: { k: 'cone', range: 10, dmg: 26 },
  Constrict: { k: 'zone', at: 'self', r: 5, dps: 18, dur: 3 },
  Stinger: { k: 'shot', dmg: 24, speed: 40 },
  PincerSnap: { k: 'cone', range: 5, dmg: 36 },
  BurrowStrike: { k: 'blinkhit', dist: 8, range: 5, dmg: 34 },
  Trample: { k: 'dash', dist: 11, dmg: 40 },
  Earthquake: { k: 'ring', range: 14, dmg: 36 },
  BehemothRoar: { k: 'ring', range: 16, dmg: 28 },
  TuskCharge: { k: 'dash', dist: 11, dmg: 38 },
  MammothStomp: { k: 'ring', range: 11, dmg: 36 },
  Avalanche: { k: 'rain', count: 8, dist: 10, spread: 5, dmg: 22, color: 0xeaf6ff },
  SunBreath: { k: 'cone', range: 12, dmg: 40, ang: 0.5 },
  RebirthFlare: { k: 'ring', range: 12, dmg: 30, heal: 30, flash: true },
  SolarDive: { k: 'slam', range: 14, dmg: 55 },
  // powers for the 5 new cores
  FrostBolt: { k: 'shot', dmg: 26, size: 1.5, speed: 32, slow: true },
  IceWall: { k: 'wall' },
  Blizzard: { k: 'zone', at: 'ahead', ahead: 8, r: 6, dps: 16, dur: 4, color: 0xdff8ff },
  LightBeam: { k: 'shot', dmg: 34, size: 1.2, speed: 70 },
  Radiance: { k: 'ring', range: 10, dmg: 24, heal: 25, flash: true },
  Judgment: { k: 'strike', n: 4, range: 25, dmg: 34 },
  ShadowBolt: { k: 'shot', dmg: 22, n: 2, spread: 0.15, speed: 22, homing: true },
  NightCloak: { k: 'blink', dist: 7, ghost: 4 },
  ShadowSpikes: { k: 'line', len: 16, dmg: 30 },
  ThornShot: { k: 'shot', dmg: 16, n: 3, spread: 0.12, speed: 32 },
  VineTrap: { k: 'zone', at: 'ahead', ahead: 7, r: 4.5, dps: 18, dur: 4 },
  Overgrowth: { k: 'ring', range: 9, dmg: 22, heal: 30 },
  BeatBlast: { k: 'shot', dmg: 24, size: 1.6, speed: 34 },
  BassDrop: { k: 'ring', range: 12, dmg: 34, flash: true },
  Encore: { k: 'rain', count: 7, dist: 10, spread: 6, dmg: 20 },
});
const inCreature = () => now() < me.creatureUntil;
function activePowers() {
  const C = coreInfo();
  if (inCreature()) return { p: CREATURE_POWERS[CREATURE_KIND[C.creature] || 'wolf'], cd: CREATURE_CD };
  return { p: C.p, cd: C.cd };
}

// ---------- more monsters: each island has its own (on top of the wisps)
// 12/12 night (v5): rebuilt to look and move like the bosses. Real bodies with legs, arms, claws, wings and tails
// that move on their own joints, breathing, heads that turn to watch you, footstep dust, a flinch when hit,
// rage at half health, leap attacks (every monster can jump), dissolving into embers when beaten and
// rising back out of the ground in a light beam.
// jump: min/max = how far away you are when it leaps at you, h = how high, dur = seconds in the air,
// every = seconds between jumps, r = landing blast size, dmg = landing damage
const MOBS = {
  imp: { name: 'Magma Imp', island: 'Fire Island', color: 0xff5a00, hp: 70, reward: 20, h: 1.3, r: 0.7, behave: 'ranged', speed: 2.6, dps: 10, jump: { min: 3, max: 9, h: 2.2, dur: 0.75, every: 5, r: 2, dmg: 12 } },
  crab: { name: 'Reef Crab', island: 'Water Island', color: 0xff6a4a, hp: 90, reward: 20, h: 1.0, r: 0.9, behave: 'melee', speed: 3.2, dps: 16, jump: { min: 2.5, max: 8, h: 1.6, dur: 0.6, every: 4.5, r: 1.8, dmg: 12 } },
  brute: { name: 'Rock Brute', island: 'Earth Island', color: 0x8a6a44, hp: 160, reward: 30, h: 2.4, r: 1.2, behave: 'melee', speed: 1.8, dps: 22, jump: { min: 4, max: 12, h: 3.2, dur: 1.0, every: 7, r: 3.2, dmg: 18 } },
  hawk: { name: 'Storm Hawk', island: 'Storm Island', color: 0xffe600, hp: 60, reward: 20, h: 0.8, r: 0.8, behave: 'flyer', speed: 5, dps: 18, jump: { min: 3, max: 10, h: 2.5, dur: 0.8, every: 5, r: 1.6, dmg: 12 } },
  shade: { name: 'Void Shade', island: 'Void Isle', color: 0xb400ff, hp: 80, reward: 25, h: 1.8, r: 0.8, behave: 'blinker', speed: 3, dps: 20, jump: { min: 3, max: 9, h: 2.6, dur: 0.9, every: 6, r: 2, dmg: 14 } },
};
const MOB_CROUCH = 0.45; // seconds a monster crouches (and the landing spot glows) before it leaps

// ---------- building blocks for the monster bodies
const MG = {
  sph: new THREE.SphereGeometry(1, 18, 14),
  cone: new THREE.ConeGeometry(1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
  rock: new THREE.DodecahedronGeometry(1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
};
const _mgCache = new Map();
// a capsule (rounded limb) of radius r and length len, starting at the joint and pointing along dir
function capAlong(r, len, dx = 0, dy = -1, dz = 0) {
  const key = [r, len, dx, dy, dz].join(',');
  if (!_mgCache.has(key)) {
    const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 4, 10);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(dx, dy, dz).normalize()));
    _mgCache.set(key, g);
  }
  return _mgCache.get(key);
}
function piv(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function part(parent, geo, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(p[0], p[1], p[2]);
  mesh.scale.set(s[0], s[1], s[2]);
  mesh.rotation.set(r[0], r[1], r[2]);
  parent.add(mesh);
  return mesh;
}
// bat-wing / fin membrane (a fan of triangles)
function membraneGeo(pts) {
  const pos = [];
  for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// merge the meshes on each joint into one mesh per material, so the Quest draws each joint in one go
function bake(node) {
  for (const c of [...node.children]) if (c.isGroup) bake(c);
  const byMat = new Map();
  for (const c of node.children) if (c.isMesh && !c.userData.keep) {
    if (!byMat.has(c.material)) byMat.set(c.material, []);
    byMat.get(c.material).push(c);
  }
  for (const [m, list] of byMat) {
    if (list.length < 2) continue;
    const geos = list.map((c) => {
      c.updateMatrix();
      let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      g.applyMatrix4(c.matrix);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      return g;
    });
    for (const c of list) node.remove(c);
    node.add(new THREE.Mesh(mergeGeometries(geos), m));
  }
}
// each monster gets its own materials (for its own hit flash, rage glow and dissolve)
function mobMaterials(type, u) {
  const env = getBossEnv();
  const mk = (o, glow) => {
    const m = dissolveMaterial(new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 0.55, ...o }), u);
    m.userData.base = { e: m.emissive.getHex(), i: m.emissiveIntensity, glow: !!glow };
    return m;
  };
  const glow = (c, i = 2.2) => mk({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 }, true);
  const D = THREE.DoubleSide;
  if (type === 'imp') return {
    skin: mk({ color: 0x8e2410, roughness: 0.55, metalness: 0.05, emissive: 0x2a0500, emissiveIntensity: 1 }),
    dark: mk({ color: 0x24150f, roughness: 0.35, metalness: 0.2 }),
    glow: glow(0xff8a1e),
    wing: mk({ color: 0x5a1206, roughness: 0.7, side: D, emissive: 0x3a0800, emissiveIntensity: 0.6 }),
  };
  if (type === 'crab') return {
    shell: mk({ color: 0xd2442a, roughness: 0.28, metalness: 0.1 }),
    belly: mk({ color: 0xf2b07a, roughness: 0.5 }),
    eye: mk({ color: 0x050505, roughness: 0.05, metalness: 0.5 }),
    glow: glow(0x9fe4ff, 1.2),
  };
  if (type === 'brute') return {
    rock: mk({ color: 0x6e5a44, roughness: 0.95, flatShading: true }),
    dark: mk({ color: 0x40352a, roughness: 0.95, flatShading: true }),
    moss: mk({ color: 0x4f8a35, roughness: 1 }),
    glow: glow(0x6dff8a, 2),
  };
  if (type === 'hawk') return {
    feather: mk({ color: 0x2f3446, roughness: 0.75 }),
    chest: mk({ color: 0xcfd3dc, roughness: 0.8 }),
    wing: mk({ color: 0xffd21a, roughness: 0.6, emissive: 0x806000, emissiveIntensity: 0.55, side: D }),
    beak: mk({ color: 0xffb020, roughness: 0.35 }),
    glow: glow(0xfff6a0, 2.4),
  };
  return {
    robe: mk({ color: 0x1a0f2a, roughness: 0.9, side: D, transparent: true, opacity: 0.92 }),
    hood: mk({ color: 0x120a1e, roughness: 0.85 }),
    bone: mk({ color: 0xd8d0e8, roughness: 0.5 }),
    void: mk({ color: 0x000000, roughness: 1 }),
    glow: glow(0xff4fd8, 2.6),
    claw: glow(0xb400ff, 1.6),
  };
}

// ---------- the 5 monster bodies (+Z is the way it faces)
function buildImp(root, K) {
  const body = piv(root, 0, 0.55, 0);
  part(body, MG.sph, K.skin, [0, 0.3, 0], [0.3, 0.36, 0.26]);
  part(body, MG.sph, K.skin, [0, 0.04, 0], [0.24, 0.2, 0.2]);
  part(body, MG.sph, K.glow, [0, 0.24, 0.16], [0.16, 0.2, 0.09]);
  for (let i = 0; i < 4; i++) part(body, MG.cone, K.dark, [0, 0.1 + i * 0.12, -0.23 + i * 0.01], [0.035, 0.12, 0.035], [-0.7, 0, 0]);
  const head = piv(body, 0, 0.62, 0.04);
  part(head, MG.sph, K.skin, [0, 0.1, 0], [0.21, 0.19, 0.2]);
  part(head, MG.sph, K.skin, [0, 0.05, 0.15], [0.12, 0.09, 0.1]);
  part(head, MG.sph, K.dark, [0, 0.07, 0.24], [0.03, 0.02, 0.02]);
  for (const s of [-1, 1]) {
    part(head, MG.cone, K.dark, [s * 0.12, 0.27, -0.04], [0.045, 0.24, 0.045], [-0.55, 0, -s * 0.45]);
    part(head, MG.cone, K.skin, [s * 0.2, 0.13, -0.02], [0.035, 0.12, 0.02], [0, 0, -s * 1.3]);
    part(head, MG.sph, K.glow, [s * 0.08, 0.13, 0.17], [0.035, 0.028, 0.02]);
  }
  const jaw = piv(head, 0, 0.03, 0.06);
  part(jaw, MG.sph, K.skin, [0, -0.02, 0.08], [0.1, 0.045, 0.09]);
  for (const s of [-1, 1]) part(jaw, MG.cone, K.glow, [s * 0.05, 0.02, 0.14], [0.012, 0.04, 0.012]);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = piv(body, s * 0.3, 0.42, 0);
    part(sh, MG.sph, K.skin, [0, 0, 0], [0.09, 0.09, 0.09]);
    part(sh, capAlong(0.06, 0.26), K.skin);
    const el = piv(sh, 0, -0.26, 0);
    part(el, capAlong(0.05, 0.24), K.skin);
    const hand = piv(el, 0, -0.24, 0);
    part(hand, MG.sph, K.dark, [0, -0.02, 0], [0.065, 0.06, 0.07]);
    for (let i = -1; i <= 1; i++) part(hand, MG.cone, K.dark, [i * 0.03, -0.08, 0.04], [0.014, 0.07, 0.014], [2.6, 0, 0]);
    arms.push({ s, sh, el, hand });
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = piv(root, s * 0.14, 0.55, 0);
    part(hip, capAlong(0.075, 0.27), K.skin);
    const kn = piv(hip, 0, -0.27, 0);
    part(kn, capAlong(0.06, 0.24), K.skin);
    const ft = piv(kn, 0, -0.24, 0);
    part(ft, MG.sph, K.dark, [0, -0.01, 0.06], [0.07, 0.035, 0.11]);
    for (let i = -1; i <= 1; i++) part(ft, MG.cone, K.dark, [i * 0.035, -0.01, 0.17], [0.014, 0.06, 0.014], [Math.PI / 2, 0, 0]);
    legs.push({ s, hip, kn, ft });
  }
  const t1 = piv(body, 0, 0.02, -0.18);
  part(t1, capAlong(0.05, 0.25, 0, -0.35, -1), K.skin);
  const t2 = piv(t1, 0, -0.08, -0.23);
  part(t2, capAlong(0.04, 0.22, 0, -0.1, -1), K.skin);
  const t3 = piv(t2, 0, -0.02, -0.21);
  part(t3, capAlong(0.03, 0.16, 0, 0.3, -1), K.skin);
  part(t3, MG.cone, K.glow, [0, 0.06, -0.19], [0.05, 0.16, 0.05], [-1.1, 0, 0]);
  const wings = [];
  for (const s of [-1, 1]) {
    const w = piv(body, s * 0.1, 0.45, -0.17);
    part(w, membraneGeo([[0, 0, 0], [s * 0.18, 0.28, -0.06], [s * 0.42, 0.2, -0.1], [s * 0.48, -0.02, -0.08], [s * 0.34, -0.12, -0.05], [s * 0.16, -0.08, -0.02]]), K.wing);
    part(w, capAlong(0.012, 0.46, s, 0.5, -0.2), K.dark);
    wings.push({ s, w });
  }
  return { body, head, jaw, arms, legs, tail: [t1, t2, t3], wings };
}
function buildCrab(root, K) {
  const body = piv(root, 0, 0.42, 0);
  part(body, MG.sph, K.shell, [0, 0.08, 0], [0.62, 0.3, 0.5]);
  part(body, MG.sph, K.belly, [0, -0.03, 0], [0.56, 0.18, 0.45]);
  for (let i = 0; i < 3; i++) part(body, MG.sph, K.shell, [(i - 1) * 0.22, 0.32, -0.05], [0.12, 0.07, 0.14]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    part(body, MG.cone, K.shell, [Math.sin(a) * 0.6, 0.1, Math.cos(a) * 0.48], [0.035, 0.12, 0.035], [Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2]);
  }
  part(body, MG.sph, K.belly, [0, 0.0, 0.46], [0.14, 0.06, 0.06]);
  const head = piv(body, 0, 0.12, 0.38);
  for (const s of [-1, 1]) {
    part(head, MG.cyl, K.belly, [s * 0.12, 0.08, 0], [0.018, 0.16, 0.018], [0, 0, -s * 0.2]);
    part(head, MG.sph, K.eye, [s * 0.14, 0.18, 0], [0.045, 0.045, 0.045]);
    part(head, MG.sph, K.glow, [s * 0.15, 0.2, 0.035], [0.012, 0.012, 0.01]);
  }
  const claws = [];
  for (const s of [-1, 1]) {
    const arm = piv(body, s * 0.5, 0.02, 0.28);
    arm.rotation.y = s * 0.55;
    part(arm, capAlong(0.06, 0.3, 0, 0, 1), K.shell);
    const fore = piv(arm, 0, 0, 0.3);
    fore.rotation.y = -s * 0.9;
    part(fore, capAlong(0.07, 0.26, 0, 0, 1), K.shell);
    const claw = piv(fore, 0, 0, 0.26);
    part(claw, MG.sph, K.shell, [0, 0, 0.1], [0.13, 0.1, 0.16]);
    part(claw, MG.sph, K.shell, [0, 0.05, 0.27], [0.05, 0.05, 0.16]);
    part(claw, MG.cone, K.belly, [0, 0.04, 0.42], [0.03, 0.08, 0.03], [Math.PI / 2, 0, 0]);
    const pin = piv(claw, 0, -0.02, 0.15);
    part(pin, MG.sph, K.shell, [0, -0.03, 0.12], [0.045, 0.04, 0.14]);
    part(pin, MG.cone, K.belly, [0, -0.03, 0.26], [0.025, 0.07, 0.025], [Math.PI / 2, 0, 0]);
    claws.push({ s, arm, fore, claw, pin });
  }
  const legs = [];
  [-0.2, 0.0, 0.2].forEach((z, i) => {
    for (const s of [-1, 1]) {
      const leg = piv(body, s * 0.45, -0.02, z);
      part(leg, capAlong(0.045, 0.34, s, 0.6, 0), K.shell);
      const d = new V3(s, 0.6, 0).normalize().multiplyScalar(0.34);
      const kn = piv(leg, d.x, d.y, d.z);
      part(kn, capAlong(0.035, 0.55, s * 0.35, -1, 0), K.shell);
      legs.push({ s, leg, kn, group: (i + (s > 0 ? 1 : 0)) % 2 });
    }
  });
  return { body, head, claws, legs };
}
function buildBrute(root, K) {
  const body = piv(root, 0, 1.0, 0);
  part(body, MG.rock, K.rock, [0, 0, 0], [0.45, 0.3, 0.35]);
  const chest = piv(body, 0, 0.2, 0);
  part(chest, MG.rock, K.rock, [0, 0.55, 0], [0.75, 0.6, 0.55]);
  part(chest, MG.rock, K.dark, [0, 0.88, -0.18], [0.6, 0.4, 0.45]);
  part(chest, MG.rock, K.rock, [0, 0.18, 0.08], [0.5, 0.35, 0.42]);
  part(chest, MG.box, K.glow, [0.1, 0.55, 0.5], [0.04, 0.4, 0.04], [0, 0, 0.4]);
  part(chest, MG.box, K.glow, [-0.15, 0.45, 0.5], [0.035, 0.3, 0.035], [0, 0, -0.6]);
  part(chest, MG.box, K.glow, [0.0, 0.3, 0.52], [0.25, 0.03, 0.03]);
  for (let i = 0; i < 4; i++) part(chest, MG.cone, K.glow, [(i - 1.5) * 0.2, 1.05 + (i % 2) * 0.08, -0.38], [0.07, 0.35 - (i % 2) * 0.1, 0.07], [-0.5, 0, (i - 1.5) * 0.2]);
  for (const s of [-1, 1]) part(chest, MG.sph, K.moss, [s * 0.55, 1.0, 0], [0.34, 0.1, 0.3]);
  part(chest, MG.sph, K.moss, [0, 1.1, -0.15], [0.3, 0.08, 0.25]);
  const head = piv(chest, 0, 0.95, 0.32);
  part(head, MG.rock, K.rock, [0, 0, 0], [0.26, 0.24, 0.26]);
  part(head, MG.rock, K.dark, [0, 0.09, 0.12], [0.26, 0.08, 0.13]);
  for (const s of [-1, 1]) part(head, MG.sph, K.glow, [s * 0.09, 0.02, 0.22], [0.045, 0.035, 0.03]);
  const jaw = piv(head, 0, -0.1, 0.05);
  part(jaw, MG.rock, K.dark, [0, -0.06, 0.1], [0.2, 0.08, 0.16]);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = piv(chest, s * 0.82, 0.8, 0);
    part(sh, MG.rock, K.rock, [0, 0.05, 0], [0.32, 0.3, 0.32]);
    part(sh, MG.rock, K.rock, [0, -0.28, 0], [0.2, 0.3, 0.2]);
    const el = piv(sh, 0, -0.55, 0);
    part(el, MG.rock, K.dark, [0, 0, 0], [0.16, 0.16, 0.16]);
    part(el, MG.rock, K.rock, [0, -0.3, 0], [0.22, 0.34, 0.22]);
    const fist = piv(el, 0, -0.62, 0);
    part(fist, MG.rock, K.rock, [0, -0.12, 0.02], [0.27, 0.24, 0.27]);
    part(fist, MG.box, K.glow, [0, -0.05, 0.27], [0.2, 0.03, 0.03]);
    arms.push({ s, sh, el, hand: fist });
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = piv(root, s * 0.32, 0.98, 0);
    part(hip, MG.rock, K.rock, [0, -0.22, 0], [0.23, 0.3, 0.23]);
    const kn = piv(hip, 0, -0.48, 0);
    part(kn, MG.rock, K.rock, [0, -0.2, 0], [0.2, 0.28, 0.2]);
    const ft = piv(kn, 0, -0.44, 0);
    part(ft, MG.rock, K.dark, [0, -0.04, 0.08], [0.25, 0.1, 0.32]);
    legs.push({ s, hip, kn, ft });
  }
  return { body, chest, head, jaw, arms, legs };
}
function buildHawk(root, K) {
  const body = piv(root, 0, 0.4, 0);
  part(body, MG.sph, K.feather, [0, 0, 0], [0.16, 0.15, 0.34]);
  part(body, MG.sph, K.chest, [0, -0.04, 0.1], [0.13, 0.12, 0.2]);
  const head = piv(body, 0, 0.08, 0.3);
  part(head, MG.sph, K.feather, [0, 0, 0], [0.11, 0.1, 0.12]);
  part(head, MG.sph, K.chest, [0, -0.03, 0.05], [0.08, 0.06, 0.08]);
  part(head, MG.cone, K.beak, [0, -0.01, 0.15], [0.04, 0.12, 0.035], [Math.PI / 2 + 0.35, 0, 0]);
  for (const s of [-1, 1]) part(head, MG.sph, K.glow, [s * 0.065, 0.03, 0.07], [0.022, 0.02, 0.015]);
  for (let i = 0; i < 3; i++) part(head, MG.cone, K.wing, [(i - 1) * 0.03, 0.1, -0.06], [0.02, 0.14, 0.02], [-1.0, 0, (i - 1) * 0.3]);
  const wings = [];
  for (const s of [-1, 1]) {
    const wi = piv(body, s * 0.1, 0.05, 0.05);
    part(wi, MG.box, K.wing, [s * 0.22, 0, -0.03], [0.44, 0.025, 0.26]);
    part(wi, MG.box, K.feather, [s * 0.2, 0.015, 0.03], [0.4, 0.03, 0.14]);
    const wo = piv(wi, s * 0.43, 0, 0);
    for (let i = 0; i < 5; i++) part(wo, MG.box, K.wing, [s * (0.17 - i * 0.012), 0, -0.02 - i * 0.045], [0.34 - i * 0.03, 0.015, 0.06], [0, s * (0.05 + i * 0.11), 0]);
    part(wo, MG.box, K.feather, [s * 0.1, 0.012, 0.03], [0.2, 0.02, 0.08]);
    wings.push({ s, wi, wo });
  }
  const tail = piv(body, 0, 0.02, -0.3);
  for (let i = -2; i <= 2; i++) part(tail, MG.box, i === 0 ? K.wing : K.feather, [i * 0.035, 0, -0.11], [0.05, 0.012, 0.24], [0, i * 0.18, 0]);
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = piv(body, s * 0.06, -0.12, 0.02);
    part(hip, capAlong(0.02, 0.12), K.beak);
    for (let i = -1; i <= 1; i++) part(hip, MG.cone, K.feather, [i * 0.02, -0.13, 0.03], [0.008, 0.05, 0.008], [2.4, 0, 0]);
    legs.push({ s, hip });
  }
  return { body, head, wings, tail, legs };
}
function buildShade(root, K) {
  const body = piv(root, 0, 0, 0);
  const robe = piv(body, 0, 0, 0);
  const rg = new THREE.ConeGeometry(0.52, 1.5, 22, 5, true);
  part(robe, rg, K.robe, [0, 0.85, 0]);
  part(robe, MG.cone, K.robe, [0, 1.42, -0.06], [0.3, 0.35, 0.28]);
  const hem = piv(body, 0, 0.12, 0);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    part(hem, MG.cone, K.robe, [Math.sin(a) * 0.47, -0.05, Math.cos(a) * 0.47], [0.09, 0.32, 0.02], [Math.PI + Math.cos(a) * 0.25, a, -Math.sin(a) * 0.25]);
  }
  const head = piv(body, 0, 1.62, 0.02);
  part(head, MG.sph, K.hood, [0, 0.04, -0.03], [0.27, 0.3, 0.27]);
  part(head, MG.cone, K.hood, [0, 0.3, -0.12], [0.12, 0.25, 0.12], [-0.6, 0, 0]);
  part(head, MG.sph, K.void, [0, -0.02, 0.15], [0.19, 0.21, 0.12]);
  part(head, MG.sph, K.bone, [0, -0.05, 0.2], [0.12, 0.14, 0.05]);
  for (const s of [-1, 1]) part(head, MG.sph, K.glow, [s * 0.055, -0.01, 0.245], [0.035, 0.022, 0.015]);
  const jaw = piv(head, 0, -0.12, 0.2);
  part(jaw, MG.sph, K.bone, [0, -0.03, 0], [0.08, 0.05, 0.035]);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = piv(body, s * 0.32, 1.35, 0.05);
    part(sh, MG.cone, K.robe, [0, -0.25, 0], [0.13, 0.5, 0.13], [Math.PI, 0, 0]);
    const el = piv(sh, 0, -0.5, 0);
    const hand = piv(el, 0, -0.02, 0);
    part(hand, MG.sph, K.bone, [0, -0.02, 0], [0.05, 0.035, 0.06]);
    for (let i = 0; i < 4; i++) part(hand, MG.cone, K.claw, [(i - 1.5) * 0.025, -0.11, 0.03], [0.011, 0.16, 0.011], [Math.PI - 0.35, 0, (i - 1.5) * 0.12]);
    arms.push({ s, sh, el, hand });
  }
  const ring = part(body, new THREE.TorusGeometry(0.55, 0.03, 6, 32), K.claw, [0, 0.06, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  ring.userData.keep = true;
  return { body, robe, hem, head, jaw, arms, ring };
}
const MOB_BUILD = { imp: buildImp, crab: buildCrab, brute: buildBrute, hawk: buildHawk, shade: buildShade };

function makeMobMesh(type) {
  const M = MOBS[type];
  const g = new THREE.Group();
  const u = { uDis: { value: 0 }, uEdge: { value: new THREE.Color(M.color) } };
  const K = mobMaterials(type, u);
  const rigRoot = piv(g);
  const P = MOB_BUILD[type](rigRoot, K);
  bake(rigRoot);
  const mats = Object.values(K);
  // soft shadow on the ground
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(M.r * 2.6, M.r * 2.6), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  g.add(shadow);
  // drifting sparks in its element (embers, bubbles, crystal dust, static, void motes)
  const N = 14;
  const pos = new Float32Array(N * 3);
  const seed = [];
  for (let i = 0; i < N; i++) seed.push({ a: Math.random() * 6.28, r: M.r * rand(0.4, 1.0), y: Math.random() * M.h, s: rand(0.4, 1.2) });
  const aGeo = new THREE.BufferGeometry();
  aGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const aura = new THREE.Points(aGeo, new THREE.PointsMaterial({ color: type === 'crab' ? 0xbfeaff : M.color, size: 0.09, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  aura.frustumCulled = false;
  g.add(aura);
  // light beam when it rises back
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(M.r * 0.6, M.r * 0.9, 24, 14, 1, true), new THREE.MeshBasicMaterial({ color: M.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.y = 12;
  beam.visible = false;
  g.add(beam);
  const bar = makeHpBar(1.4);
  bar.sprite.position.y = M.h + 0.5;
  bar.sprite.visible = false;
  g.add(bar.sprite);
  g.userData.bar = bar;
  g.userData.mob = { M, P, K, mats, u, rigRoot, shadow, beam, aura: { pts: aura, pos, seed, N }, phase: Math.random() * 6, speed: 0, last: null, yaw: 0, look: 0, flinch: 0, lastFlash: 0, act: null, jump: null, wasAlive: true, die: 0, rise: 0, blink: 0, glowSet: -1, stepSign: 1, seedT: Math.random() * 10 };
  return g;
}
function spawnMobs() {
  for (const [type, M] of Object.entries(MOBS)) {
    const isl = ISLANDS.find((i) => i.name === M.island);
    if (!isl) continue;
    for (let i = 0; i < 2; i++) {
      const a = rand(0, Math.PI * 2);
      const hx = isl.x + Math.cos(a) * 11;
      const hz = isl.z + Math.sin(a) * 11;
      addEnemy({ id: 'm' + enemySeq++, kind: 'mob', type, x: hx, y: M.behave === 'flyer' ? 4 : 0, z: hz, hx, hz, hp: M.hp, maxHp: M.hp, alive: true, respawnAt: 0, island: M.island, reward: M.reward, face: 0, next: now() + rand(1, 3), nextJump: now() + rand(2, 5), nextAtk: 0 });
    }
  }
}
function mobHitSphere(e) {
  const M = MOBS[e.type];
  const p = e.mesh.position;
  return { c: new V3(p.x, p.y + M.h * 0.5, p.z), r: M.r + 0.2 };
}
// the jump arc, the same on every headset: from -> to over dur seconds, h meters high
function mobArc(J, k) {
  const kk = clamp(k, 0, 1);
  return { x: J.from[0] + (J.to[0] - J.from[0]) * kk, z: J.from[2] + (J.to[2] - J.from[2]) * kk, y: J.from[1] + (J.to[1] - J.from[1]) * kk + 4 * J.h * kk * (1 - kk) };
}
// monster actions (the host decides, everyone sees): crouch, leap, land, atk (swipe/bite/snap), throw, roar
function mobAct(e, m) {
  m.t = 'mact';
  m.id = e.id;
  onMobAct(m);
  net.send(m);
}
function onMobAct(m) {
  const e = enemies.get(m.id);
  if (!e || e.kind !== 'mob') return;
  const v = e.mesh.userData.mob;
  const t = now();
  const M = MOBS[e.type];
  const close = headWorld().distanceTo(e.mesh.position) < 30;
  if (m.k === 'leap') {
    v.jump = { from: m.from, to: m.to, h: m.h, dur: m.dur, t0: t };
    v.act = { k: 'air', t0: t, dur: m.dur };
    if (close) sfx(e.type === 'brute' ? 'stomp' : 'power');
    return;
  }
  if (m.k === 'crouch') {
    v.act = { k: 'crouch', t0: t, dur: MOB_CROUCH };
    if (m.to) warnRing(m.to[0], m.to[2], m.r || M.jump.r, M.color, MOB_CROUCH + (m.air || 0.8));
    return;
  }
  if (m.k === 'roar') {
    e.rage = true;
    v.act = { k: 'roar', t0: t, dur: 1.0 };
    if (close) { sfx('roar'); burst(e.mesh.position.clone().setY(e.mesh.position.y + M.h * 0.7), M.color, 16, 4); }
    return;
  }
  v.act = { k: m.k, t0: t, dur: m.k === 'throw' ? 0.6 : m.k === 'land' ? 0.4 : 0.5 };
}
// a monster landing from a leap: dust, a blast ring and a hit if you're in it
function onMobSlam(m) {
  const e = enemies.get(m.id);
  const col = e ? MOBS[e.type].color : 0xff7a1a;
  const at = new V3(m.at[0], 0.2, m.at[2]);
  if (e) {
    const v = e.mesh.userData.mob;
    v.jump = null;
    v.act = { k: 'land', t0: now(), dur: 0.4 };
  }
  burst(at, 0x9a8a70, 14, 4);
  burst(at, col, 10, 5);
  ring(at, col, m.r);
  const f = feetWorld();
  const d = Math.hypot(f.x - m.at[0], f.z - m.at[2]);
  if (d < 30) sfx(m.big ? 'boom' : 'stomp');
  if (d < m.r + 5) buzzBoth(Math.min(0.8, 1 - d / (m.r + 5)), 110);
  if (d < m.r && f.y < 1.5) hurt(m.dmg || 12);
}
// host brain for the monsters
function hostMob(e, t, dt, near, nd) {
  const M = MOBS[e.type];
  const J = M.jump;
  const isl = islandAt(e.hx, e.hz) || { x: e.hx, z: e.hz, r: 16 };
  const lim = isl.r - 1.5;
  const keepIn = () => {
    const d = Math.hypot(e.x - isl.x, e.z - isl.z);
    if (d > lim) { e.x = isl.x + ((e.x - isl.x) / d) * lim; e.z = isl.z + ((e.z - isl.z) / d) * lim; }
  };
  // rage at half health (once): roars, moves faster and jumps more
  if (!e.rage && e.hp <= e.maxHp * 0.5) mobAct(e, { k: 'roar' });
  const rageMul = e.rage ? 1.35 : 1;
  // in the middle of a leap
  if (e.jumpS) {
    const S = e.jumpS;
    if (S.phase === 'crouch') {
      if (t < S.at) return;
      S.phase = 'air';
      S.t0 = t;
      mobAct(e, { k: 'leap', from: S.from, to: S.to, h: S.h, dur: S.dur });
      return;
    }
    const k = (t - S.t0) / S.dur;
    const p = mobArc(S, k);
    e.x = p.x; e.y = p.y; e.z = p.z;
    if (k >= 1) {
      e.jumpS = null;
      e.nextJump = t + J.every * (e.rage ? 0.65 : 1) * rand(0.8, 1.3);
      const m = { t: 'mslam', id: e.id, at: [r1(e.x), 0, r1(e.z)], r: J.r, dmg: J.dmg, big: e.type === 'brute' };
      onMobSlam(m);
      net.send(m);
    }
    return;
  }
  const chase = near && nd < (M.behave === 'ranged' ? 22 : 18);
  if (!chase) {
    e.x += (e.hx - e.x) * dt * 0.4;
    e.z += (e.hz - e.z) * dt * 0.4;
    if (M.behave === 'flyer') e.y = 4 + Math.sin(t * 1.5 + e.hx) * 0.6;
    // now and then a little hop on the spot, so they look alive
    if (M.behave !== 'flyer' && t > e.nextJump) {
      e.nextJump = t + rand(6, 12);
      e.jumpS = { phase: 'crouch', at: t + 0.25, from: [r1(e.x), 0, r1(e.z)], to: [r1(e.x + rand(-1.5, 1.5)), 0, r1(e.z + rand(-1.5, 1.5))], h: J.h * 0.35, dur: J.dur * 0.6 };
      const d = Math.hypot(e.jumpS.to[0] - isl.x, e.jumpS.to[2] - isl.z);
      if (d > lim) e.jumpS.to = e.jumpS.from.slice();
      mobAct(e, { k: 'crouch' });
    }
    return;
  }
  const dx = near.x - e.x;
  const dz = near.z - e.z;
  const len = Math.hypot(dx, dz) || 1;
  e.face = Math.atan2(dx, dz);
  // leap attack: crouch, the landing spot glows, then it jumps at you
  if (t > e.nextJump && len > J.min && len < J.max && near.y < 6) {
    let tx = near.x + rand(-0.8, 0.8);
    let tz = near.z + rand(-0.8, 0.8);
    const d = Math.hypot(tx - isl.x, tz - isl.z);
    if (d > lim && M.behave !== 'flyer') { tx = isl.x + ((tx - isl.x) / d) * lim; tz = isl.z + ((tz - isl.z) / d) * lim; }
    if (groundAt(tx, tz) !== null) {
      const dur = J.dur / Math.sqrt(rageMul);
      e.jumpS = { phase: 'crouch', at: t + MOB_CROUCH, from: [r1(e.x), r1(e.y), r1(e.z)], to: [r1(tx), M.behave === 'flyer' ? 0.6 : 0, r1(tz)], h: J.h, dur };
      mobAct(e, { k: 'crouch', to: e.jumpS.to, r: J.r, air: dur });
      return;
    }
    e.nextJump = t + 2;
  }
  const step = (s) => { e.x += (dx / len) * s * rageMul * dt; e.z += (dz / len) * s * rageMul * dt; };
  if (M.behave === 'melee') {
    if (len > 1.1 + M.r * 0.5) step(M.speed);
    if (len < 1.8 + M.r && t > e.nextAtk) { e.nextAtk = t + (e.rage ? 0.8 : 1.2); mobAct(e, { k: 'atk' }); }
  } else if (M.behave === 'ranged') {
    if (len > 10) step(M.speed); else if (len < 6) step(-M.speed * 0.7);
    if (t > e.next && len < 16) {
      e.next = t + (e.rage ? 2.2 : 3);
      mobAct(e, { k: 'throw' });
      const m = { t: 'meteor', k: 'meteor', from: [r1(e.x), 1.4, r1(e.z)], to: [r1(near.x + rand(-1, 1)), 0, r1(near.z + rand(-1, 1))], dur: 1.2, r: 1.8, dmg: 10 };
      setTimeout(() => { if (e.alive) { startMeteor(m); net.send(m); } }, 300);
    }
  } else if (M.behave === 'flyer') {
    step(M.speed);
    const wantY = len < 4 ? Math.max(1, near.y - 0.4) : 4 + Math.sin(t * 1.5 + e.hx) * 0.6;
    e.y += (wantY - e.y) * dt * 2.5;
    if (len < 2 && t > e.nextAtk) { e.nextAtk = t + 1.2; mobAct(e, { k: 'atk' }); }
  } else if (M.behave === 'blinker') {
    if (len > 1.2) step(M.speed);
    if (len < 2.2 && t > e.nextAtk) { e.nextAtk = t + 1.1; mobAct(e, { k: 'atk' }); }
    if (t > e.next && len > 4 && len < 20) {
      e.next = t + 5;
      e.x = near.x - (dx / len) * 2.5;
      e.z = near.z - (dz / len) * 2.5;
    }
  }
  if (M.behave !== 'flyer' && M.behave !== 'blinker') keepIn();
}

// ---------- how each monster moves (all on its own joints)
const _mlook = new V3();
function updateMobVisual(e, dt, t) {
  const m = e.mesh;
  const v = m.userData.mob;
  const M = v.M;
  const P = v.P;
  // jump arc: everyone plays it the same way from the host's message
  let airK = -1;
  if (v.jump) {
    const k = (t - v.jump.t0) / v.jump.dur;
    if (k < 1.15) {
      const p = mobArc(v.jump, k);
      m.position.set(p.x, p.y, p.z);
      airK = clamp(k, 0, 1);
    } else v.jump = null;
  }
  // beaten: dissolve into embers. back: rise out of the ground in a light beam
  if (v.wasAlive && !e.alive) { v.die = t; v.jump = null; }
  if (!v.wasAlive && e.alive) { v.rise = t; v.die = 0; v.last = null; }
  v.wasAlive = e.alive;
  const dying = v.die && t - v.die < 1.2;
  m.visible = e.alive || !!dying;
  const myHead = headWorld();
  const dist = myHead.distanceTo(m.position);
  const far = dist > (gfx.high ? 35 : 25); // far away they're tiny: skip drawing them (keeps the Quest smooth)
  if (!m.visible || far) { if (far) m.visible = false; v.last = null; return; }
  v.u.uDis.value = dying ? clamp((t - v.die) / 1.1, 0, 1) : 0;
  if (dying && Math.random() < 0.6) burst(new V3(m.position.x + rand(-0.5, 0.5) * M.r, m.position.y + rand(0.2, M.h), m.position.z + rand(-0.5, 0.5) * M.r), M.color, 2, 2);
  let riseK = 1;
  if (v.rise) {
    riseK = clamp((t - v.rise) / 1.3, 0, 1);
    v.beam.visible = riseK < 1;
    v.beam.material.opacity = 0.5 * Math.sin(riseK * Math.PI);
    v.beam.rotation.y += dt * 2;
    if (riseK < 1 && Math.random() < 0.5) burst(new V3(m.position.x + rand(-1, 1) * M.r, 0.3, m.position.z + rand(-1, 1) * M.r), M.color, 2, 3);
    if (riseK >= 1) v.rise = 0;
  }
  // the Shade blinking: fade out and back in where it lands
  if (v.last && Math.hypot(m.position.x - v.last.x, m.position.z - v.last.z) > 1.5 && airK < 0) {
    burst(v.last.clone().setY(v.last.y + 1), M.color, 14, 3);
    v.blink = t;
  }
  if (v.blink && t - v.blink < 0.35) v.u.uDis.value = Math.max(v.u.uDis.value, 0.85 * (1 - (t - v.blink) / 0.35));
  // speed (for the walk) from how far it moved
  const moved = v.last ? Math.hypot(m.position.x - v.last.x, m.position.z - v.last.z) : 0;
  v.last = (v.last || new V3()).copy(m.position);
  v.speed += (moved / Math.max(dt, 1e-3) - v.speed) * Math.min(1, dt * 6);
  const sp = airK >= 0 ? 0 : v.speed;
  const w = clamp(sp / M.speed, 0, 1.4);
  // turn to face where it's going (crabs scuttle sideways)
  let face = e.face || 0;
  if (e.type === 'crab' && sp > 1.2 && dist > 3.5) face += Math.PI / 2;
  let d = face - v.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  v.yaw += d * Math.min(1, dt * (e.type === 'hawk' ? 3 : 6));
  m.rotation.y = v.yaw;
  // head watches you when you're close
  let wantLook = 0;
  if (dist < 16 && e.alive) {
    _mlook.copy(myHead).sub(m.position);
    let a = Math.atan2(_mlook.x, _mlook.z) - v.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    wantLook = clamp(a, -0.9, 0.9);
  }
  v.look += (wantLook - v.look) * Math.min(1, dt * 5);
  // hit: flinch back
  if (e.flash > v.lastFlash + 0.01) v.flinch = 1;
  v.lastFlash = e.flash;
  v.flinch = Math.max(0, v.flinch - dt * 5);
  const fl = v.flinch * v.flinch;
  v.phase += dt * (sp * (e.type === 'brute' ? 2.6 : e.type === 'crab' ? 7 : 5.5) / Math.max(0.6, M.h * 0.6) + (e.type === 'hawk' ? 0 : 0));
  const ph = v.phase;
  const br = Math.sin(t * 2.2 + v.seedT);
  // action progress
  let A = v.act;
  let ak = 0;
  if (A) { ak = (t - A.t0) / A.dur; if (ak >= 1) { v.act = A = null; ak = 0; } }
  const act = A ? A.k : airK >= 0 ? 'air' : '';
  const crouchK = act === 'crouch' ? Math.sin(Math.min(1, ak * 1.3) * Math.PI / 2) : 0;
  const landK = act === 'land' ? Math.sin(ak * Math.PI) : 0;
  const atkK = act === 'atk' ? Math.sin(ak * Math.PI) : 0;
  const roarK = act === 'roar' ? Math.sin(ak * Math.PI) : 0;
  // footsteps: dust (and a rumble from the Brute)
  if (e.type !== 'hawk' && e.type !== 'shade' && sp > 0.5) {
    const sign = Math.sin(ph) >= 0 ? 1 : -1;
    if (sign !== v.stepSign) {
      v.stepSign = sign;
      if (dist < 25) {
        burst(new V3(m.position.x + rand(-0.3, 0.3) * M.r, 0.1, m.position.z + rand(-0.3, 0.3) * M.r), 0x9a8a70, e.type === 'brute' ? 4 : 2, 1.4);
        if (e.type === 'brute') { if (dist < 18) sfx('stomp'); if (dist < 8) buzzBoth(0.25 * (1 - dist / 8), 40); }
      }
    }
  }
  const B = P.body;
  B.scale.set(1, 1, 1);
  const s0 = riseK < 1 ? -M.h * 1.1 * (1 - easeOut(riseK)) : 0;
  const sink = dying ? -0.3 * M.h * clamp((t - v.die) / 1.1, 0, 1) : 0;
  if (e.type === 'imp') {
    for (const L of P.legs) {
      const p2 = ph + (L.s > 0 ? Math.PI : 0);
      let hip = Math.sin(p2) * 0.7 * w;
      let kn = Math.max(0, Math.sin(p2 + 1.6)) * 1.1 * w;
      if (crouchK) { hip = -0.7 * crouchK; kn = 1.3 * crouchK; }
      if (act === 'air') { hip = -1.0; kn = 1.5; }
      if (landK) { hip = -0.6 * landK; kn = 1.1 * landK; }
      L.hip.rotation.x = hip; L.kn.rotation.x = kn; L.ft.rotation.x = -kn * 0.5 - hip * 0.3;
    }
    for (const a of P.arms) {
      const p2 = ph + (a.s > 0 ? 0 : Math.PI);
      let sx = Math.sin(p2) * 0.6 * w + Math.sin(t * 1.6 + a.s) * 0.08;
      let el = -0.45 - w * 0.3;
      if (act === 'throw' && a.s > 0) { sx = ak < 0.5 ? 1.4 * Math.sin(ak / 0.5 * Math.PI / 2) : THREE.MathUtils.lerp(1.4, -1.7, (ak - 0.5) / 0.5); el = ak < 0.5 ? -1.4 : -0.2; }
      if (act === 'air') { sx = -2.4; el = -0.3; }
      if (crouchK) sx = 0.6 * crouchK;
      if (roarK) { sx = -1.6 * roarK; el = -0.8; }
      a.sh.rotation.set(sx, 0, a.s * (0.25 + (act === 'air' ? 0.5 : 0) + roarK * 0.6));
      a.el.rotation.x = el;
    }
    B.position.y = 0.55 + Math.abs(Math.sin(ph)) * 0.05 * w - 0.2 * crouchK - 0.15 * landK + s0 + sink;
    B.rotation.set(0.15 * w + 0.35 * crouchK - 0.35 * fl - 0.2 * roarK + (act === 'air' ? -0.2 : 0), 0, Math.sin(ph) * 0.06 * w + Math.sin(t * 40) * 0.05 * fl);
    B.scale.set(1 + br * 0.015, 1 + br * 0.03, 1 + br * 0.015);
    P.head.rotation.set(-0.15 * w + 0.25 * roarK - 0.3 * crouchK, v.look, 0);
    P.jaw.rotation.x = 0.08 + 0.05 * Math.max(0, br) + 0.7 * roarK + (act === 'throw' ? 0.4 * Math.sin(ak * Math.PI) : 0);
    P.tail[0].rotation.set(0.1 * br + (act === 'air' ? 0.5 : 0), Math.sin(t * 3 + v.seedT) * 0.4, 0);
    P.tail[1].rotation.y = Math.sin(t * 3 + v.seedT - 0.8) * 0.5;
    P.tail[2].rotation.y = Math.sin(t * 3 + v.seedT - 1.6) * 0.6;
    const flap = act === 'air' ? Math.sin(t * 26) * 0.9 : Math.sin(t * 5 + v.seedT) * 0.25;
    for (const W of P.wings) W.w.rotation.set(0, W.s * (0.35 + flap), 0);
  } else if (e.type === 'crab') {
    for (const L of P.legs) {
      const p2 = ph + (L.group ? Math.PI : 0);
      const lift = Math.max(0, Math.sin(p2)) * 0.35 * Math.min(1, w) + (act === 'air' ? 0.5 : 0) - 0.25 * crouchK - 0.2 * landK;
      L.leg.rotation.set(0, Math.cos(p2) * 0.3 * Math.min(1, w), L.s * lift);
      L.kn.rotation.z = -L.s * (0.25 * crouchK + (act === 'air' ? 0.4 : 0));
    }
    for (const C of P.claws) {
      const snap = atkK ? Math.abs(Math.sin(ak * Math.PI * 3)) : 0;
      C.arm.rotation.set(-0.15 - 0.6 * atkK - 0.9 * roarK - (act === 'air' ? 0.6 : 0), C.s * (0.55 - 0.35 * atkK), 0);
      C.fore.rotation.set(0.3 * roarK, -C.s * (0.9 - 0.5 * atkK), 0);
      C.claw.rotation.x = Math.sin(t * 1.3 + C.s) * 0.08 - 0.4 * roarK;
      C.pin.rotation.x = 0.12 + 0.45 * snap + 0.5 * roarK + (Math.sin(t * 2.3 + C.s * 2) > 0.92 ? 0.35 : 0);
    }
    B.position.y = 0.42 + Math.abs(Math.sin(ph * 2)) * 0.03 * w - 0.17 * crouchK - 0.12 * landK + s0 + sink;
    B.rotation.set(-0.3 * fl - 0.25 * roarK + 0.15 * atkK, 0, Math.sin(ph) * 0.05 * w + Math.sin(t * 40) * 0.05 * fl);
    B.scale.set(1 + br * 0.012, 1 + br * 0.025, 1 + br * 0.012);
    P.head.rotation.y = v.look * 0.5;
    P.head.position.y = 0.12 + Math.max(0, Math.sin(t * 0.7 + v.seedT * 3)) * 0.02 + 0.05 * roarK;
  } else if (e.type === 'brute') {
    for (const L of P.legs) {
      const p2 = ph + (L.s > 0 ? Math.PI : 0);
      let hip = Math.sin(p2) * 0.45 * w;
      let kn = Math.max(0, Math.sin(p2 + 1.6)) * 0.8 * w;
      if (crouchK) { hip = -0.6 * crouchK; kn = 1.1 * crouchK; }
      if (act === 'air') { hip = -0.8; kn = 1.2; }
      if (landK) { hip = -0.7 * landK; kn = 1.3 * landK; }
      L.hip.rotation.x = hip; L.kn.rotation.x = kn; L.ft.rotation.x = -kn * 0.6 - hip * 0.4;
    }
    for (const a of P.arms) {
      const p2 = ph + (a.s > 0 ? 0 : Math.PI);
      let sx = Math.sin(p2) * 0.45 * w + Math.sin(t * 1.1 + a.s) * 0.05;
      let el = -0.25 - 0.2 * w;
      // attack: both fists up over the head, then smash down
      if (atkK) { const up = ak < 0.55 ? Math.sin(ak / 0.55 * Math.PI / 2) : 1 - (ak - 0.55) / 0.45; sx = -2.6 * up + (ak >= 0.55 ? 0.6 * (1 - up) : 0); el = -0.6 * up; }
      if (act === 'air') { sx = -2.8; el = -0.4; }
      if (landK) { sx = -0.9 * landK; el = -0.2; }
      if (crouchK) sx = 0.5 * crouchK;
      if (roarK) { sx = -0.8 * roarK; el = -1.6 * roarK; }
      a.sh.rotation.set(sx, 0, a.s * (0.18 + 0.7 * roarK));
      a.el.rotation.x = el;
    }
    B.position.y = 1.0 + Math.abs(Math.sin(ph)) * 0.07 * w - 0.35 * crouchK - 0.3 * landK + s0 + sink;
    B.rotation.set(0.12 * w + 0.3 * crouchK - 0.25 * fl + 0.35 * landK, 0, Math.sin(ph) * 0.07 * w + Math.sin(t * 40) * 0.04 * fl);
    P.chest.rotation.set(0.2 * atkK - 0.35 * roarK + (atkK && ak > 0.55 ? 0.3 : 0), 0, 0);
    P.chest.scale.set(1 + br * 0.012, 1 + br * 0.022, 1 + br * 0.012);
    P.head.rotation.set(-0.25 * roarK, v.look * 0.7, 0);
    P.jaw.rotation.x = 0.05 + 0.6 * roarK + 0.2 * atkK;
  } else if (e.type === 'hawk') {
    // flaps that travel down the wing (inner, then outer); glides when fast, folds into a dive when it strikes
    const glide = sp > 3.5 && act === '' ? 1 : 0;
    v.flapT = (v.flapT || 0) + dt * (glide ? 3 : 10) * (act === 'crouch' ? 1.6 : 1);
    const f = v.flapT;
    const fold = act === 'air' ? Math.min(1, airK * 3) : atkK;
    for (const W of P.wings) {
      const A1 = glide ? 0.12 : 0.75;
      W.wi.rotation.set(0, W.s * (0.95 * fold), W.s * (Math.sin(f) * A1 * (1 - fold) + 0.15));
      W.wo.rotation.set(0, W.s * 0.4 * fold, W.s * (Math.sin(f - 0.9) * A1 * 0.9 * (1 - fold) + 0.08));
    }
    P.tail.rotation.set(Math.sin(t * 2) * 0.1 - 0.3 * fold, Math.sin(t * 1.3) * 0.15, 0);
    for (const L of P.legs) L.hip.rotation.x = act === 'air' && airK > 0.6 ? 1.0 : atkK ? 0.9 * atkK : -1.1;
    B.position.y = 0.4 + Math.sin(f) * 0.04 * (1 - glide) + s0 + sink;
    B.rotation.set((act === 'air' ? (airK < 0.5 ? -0.4 : 0.9) : 0) + 0.5 * atkK - 0.4 * fl, 0, -d * 0.6);
    P.head.rotation.set(-0.3 * atkK + 0.3 * roarK, v.look * 0.8, 0);
  } else if (e.type === 'shade') {
    B.position.y = 0.2 + Math.sin(t * 2 + e.hx) * 0.15 - 0.2 * crouchK + s0 + sink;
    B.rotation.set(0.25 * Math.min(1, sp / 3) - 0.3 * fl - 0.15 * roarK + 0.25 * atkK, 0, Math.sin(t * 1.3) * 0.05);
    P.robe.scale.set(1 + br * 0.03, 1 - 0.1 * crouchK, 1 + br * 0.03);
    P.hem.rotation.y = Math.sin(t * 1.7) * 0.15;
    P.hem.scale.set(1 + Math.sin(t * 2.6) * 0.06, 1 + Math.sin(t * 3.1) * 0.12 + 0.3 * Math.min(1, sp / 3), 1 + Math.cos(t * 2.6) * 0.06);
    for (const a of P.arms) {
      let sx = -0.35 + Math.sin(t * 1.4 + a.s) * 0.12 - 0.2 * Math.min(1, sp / 3);
      if (atkK) sx = -1.5 * atkK;
      if (act === 'air') sx = -2.2;
      if (roarK) sx = -2.0 * roarK;
      a.sh.rotation.set(sx, 0, a.s * (0.2 + 0.6 * roarK + Math.sin(t * 2 + a.s) * 0.05));
      a.hand.rotation.x = -0.3 * atkK + Math.sin(t * 3 + a.s) * 0.15;
    }
    P.head.rotation.set(Math.sin(t * 0.9) * 0.08 - 0.3 * roarK, v.look, Math.sin(t * 0.7) * 0.1);
    P.jaw.rotation.x = 0.1 + 0.5 * roarK + 0.3 * atkK;
    P.ring.rotation.z = t * 0.8;
  }
  if (act === 'land' || act === 'air' || crouchK) {
    const sq = act === 'air' ? 1.06 : 1 - 0.12 * Math.max(crouchK, landK);
    P.body.scale.y *= sq;
  }
  // hit flash (white), rage glow (red pulse), brighter eyes when angry
  const rageP = e.rage ? 0.5 + 0.5 * Math.sin(t * 7) : 0;
  const key = e.flash > 0 ? 1 : e.rage ? 2 + Math.round(rageP * 10) / 10 : 0;
  if (key !== v.glowSet) {
    v.glowSet = key;
    for (const mt of v.mats) {
      const b = mt.userData.base;
      if (e.flash > 0) { mt.emissive.setHex(0xffffff); mt.emissiveIntensity = b.glow ? 3 : 0.7; }
      else if (e.rage) {
        if (b.glow) { mt.emissive.setHex(b.e); mt.emissiveIntensity = b.i * (1.4 + 0.6 * rageP); }
        else { mt.emissive.setHex(0xff2a1a); mt.emissiveIntensity = 0.12 + 0.22 * rageP; }
      } else { mt.emissive.setHex(b.e); mt.emissiveIntensity = b.i; }
    }
  }
  // shadow (smaller and lighter when it's up in the air)
  const up = Math.max(0, m.position.y);
  v.shadow.position.y = 0.04 - m.position.y;
  v.shadow.scale.setScalar(1 / (1 + up * 0.15));
  v.shadow.material.opacity = clamp(1 - up / 8, 0.15, 1) * (dying ? 0.5 : 1);
  v.shadow.visible = groundAt(m.position.x, m.position.z) !== null;
  // drifting sparks
  const Au = v.aura;
  for (let i = 0; i < Au.N; i++) {
    const s = Au.seed[i];
    s.y += dt * s.s * (e.rage ? 1.8 : 0.8);
    s.a += dt * 0.6 * s.s;
    if (s.y > M.h * 1.2) s.y = 0;
    Au.pos[i * 3] = Math.cos(s.a) * s.r;
    Au.pos[i * 3 + 1] = s.y;
    Au.pos[i * 3 + 2] = Math.sin(s.a) * s.r;
  }
  Au.pts.geometry.attributes.position.needsUpdate = true;
  Au.pts.visible = e.alive && gfx.high;
  const bar = m.userData.bar;
  bar.sprite.visible = e.alive && e.hp < e.maxHp;
  if (bar.sprite.visible && (v.hpDrawn !== e.hp || v.rageDrawn !== !!e.rage)) { v.hpDrawn = e.hp; v.rageDrawn = !!e.rage; drawHpBar(bar, e.hp / e.maxHp, M.name + (e.rage ? ' · RAGE' : '')); }
}

// ---------- Trading Table at the Shrine: walk up to it to trade cores with friends
const tradeTable = new THREE.Group();
{
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 20), mat(0x8a5a2b));
  top.position.y = 0.95;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.95, 10), mat(0x5a3a1b));
  leg.position.y = 0.47;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.05, 6, 32), glowMat(0x4cff7a));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.02;
  tradeTable.add(top, leg, rim);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), glowMat([0xff5a00, 0x0096ff, 0x7bd34a, 0xb400ff][i]));
    orb.position.set(Math.cos(a) * 0.55, 1.15, Math.sin(a) * 0.55);
    tradeTable.add(orb);
  }
  const sign = makeTextSprite(2.4, 0.5);
  drawTextSprite(sign, '🤝 TRADING TABLE', '#4cff7a', 'rgba(10,30,20,0.8)');
  sign.sprite.visible = true;
  sign.sprite.position.set(0, 2.4, 0);
  const sub = makeTextSprite(2.4, 0.3);
  drawTextSprite(sub, 'Trade bundles and cosmetics here', '#ffffff', 'rgba(10,30,20,0.7)');
  sub.sprite.visible = true;
  sub.sprite.position.set(0, 1.95, 0);
  tradeTable.add(sign.sprite, sub.sprite);
  tradeTable.position.set(3.4, 0, 2.2);
  scene.add(tradeTable);
}
function checkTradeTable(t, body) {
  const at = tradeTable.position.clone().setY(1.1);
  const touching = Math.hypot(body.x - at.x, body.z - at.z) < 1.6 || (hands.right && hands.right.grip.getWorldPosition(new V3()).distanceTo(at) < 1.1);
  if (!touching || t < (me.tradeCool || 0)) return;
  me.tradeCool = t + 4;
  if (net.players.size) {
    menu('tradePlayer', { p: 0 });
    if (desktopMode) toggleDesktopMenu(true);
    toast('Trading Table: pick who to trade with on your wrist', 3);
  } else toast(net.mode === 'solo' ? 'Trading needs friends: make a friends room or join a public lobby' : 'No one else here yet to trade with', 3);
  tradeTable.children[2].material.emissiveIntensity = 3;
  setTimeout(() => { tradeTable.children[2].material.emissiveIntensity = 1.4; }, 400);
}

// ============================================================ Cosmetics (v6): hats, face, back, suits and trails on your character
const ownsLook = (id) => {
  const c = COSMETICS[id];
  return !!c && (me.admin || save.looks.includes(id) || (c.rift ? (save.stats.riftKOs || 0) >= c.rift : false));
};
function changedLook() {
  persist();
  applyMyLook();
  me.sendThings = true;
  menu(wrist.page, wrist.data);
}
function wearLook(id) {
  const c = COSMETICS[id];
  if (!ownsLook(id)) return;
  if (save.look[c.slot] === id) { delete save.look[c.slot]; toast(`Took off ${c.n}`); } else { save.look[c.slot] = id; toast(`Wearing ${c.n}`); }
  sfx('click');
  changedLook();
}
function buyLook(id) {
  const c = COSMETICS[id];
  if (ownsLook(id)) return wearLook(id);
  if (me.coins < c.price) return toast(`Need ${c.price - me.coins} more coins`);
  me.coins -= c.price;
  save.looks.push(id);
  save.look[c.slot] = id;
  sfx('coin');
  burst(headWorld(), 0xff6fb8, 30, 4);
  toast(`🎉 ${c.n} is yours, and you're wearing it!`, 4);
  checkLooks();
  wrist.page = 'lookSlot';
  wrist.data = { k: c.slot };
  changedLook();
}
function checkLooks() { if (save.looks.length >= 5) badge('Stylish'); }

const LM = {
  dark: mat(0x14121c, { roughness: 0.35, metalness: 0.3 }),
  gloss: mat(0x07070c, { roughness: 0.08, metalness: 0.8 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc23c, roughness: 0.25, metalness: 0.9, emissive: 0x4a3000, emissiveIntensity: 0.5 }),
  bone: mat(0xeadfc6, { roughness: 0.5 }),
  steel: mat(0x9aa6b5, { roughness: 0.3, metalness: 0.85 }),
  red: mat(0xd11f2e, { roughness: 0.6 }),
  pink: mat(0xff8fb8, { roughness: 0.6 }),
  blue: mat(0x2f58ff, { roughness: 0.6 }),
  yellow: mat(0xffd54a, { roughness: 0.6 }),
  purple: mat(0x3b1d80, { roughness: 0.75 }),
  fur: mat(0x2b2230, { roughness: 0.95 }),
  halo: glowMat(0xffe9a0),
  cyan: glowMat(0x2ee6ff),
  rift: glowMat(0xd13cff),
  fire: glowMat(0xff8a1e),
};
// a curved horn, thick at the base and pointed at the tip
function hornGeo(len, r, bend) {
  const pts = [];
  const N = 7;
  const geos = [];
  let x = 0, y = 0, a = 0;
  for (let i = 0; i <= N; i++) {
    pts.push([x, y, r * (1 - i / N) + 0.001, a]);
    x += Math.cos(a) * len / N;
    y += Math.sin(a) * len / N;
    a += bend / N;
  }
  for (let i = 0; i < N; i++) {
    const [x0, y0, r0] = pts[i], [x1, y1, r1b] = pts[i + 1];
    const g = new THREE.CylinderGeometry(r1b, r0, Math.hypot(x1 - x0, y1 - y0) * 1.06, 9);
    g.rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
    geos.push(g);
  }
  return mergeGeometries(geos);
}
function starShape(R, r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const q = i % 2 ? r : R;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  return s;
}
// cape cloth: flares out at the bottom and folds in soft waves
function capeGeo() {
  const g = new THREE.PlaneGeometry(0.4, 0.78, 14, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = (0.39 - p.getY(i)) / 0.78; // 0 at the shoulders, 1 at the hem
    const x = p.getX(i) * (0.85 + k * 0.65);
    p.setXYZ(i, x, -k * 0.78, 0.02 + k * 0.1 + Math.cos(p.getX(i) * 42) * 0.02 * k - Math.abs(x) * 0.25 * (1 - k * 0.5));
  }
  g.computeVertexNormals();
  return g;
}
function capeTex(a, b, stars) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, a); g.addColorStop(1, b);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < stars; i++) {
    x.fillStyle = ['#ffffff', '#ffe9a0', '#9fefff', '#ff9df0'][i % 4];
    x.globalAlpha = rand(0.4, 1);
    x.beginPath(); x.arc(rand(0, 128), rand(0, 256), rand(0.6, 2.2), 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const capeMats = {};
function capeMat(id) {
  if (capeMats[id]) return capeMats[id];
  const o = { side: THREE.DoubleSide, roughness: 0.75 };
  if (id === 'cape') o.color = 0xc01a28;
  if (id === 'starcape') { o.map = capeTex('#12104a', '#6a1fa0', 120); o.emissiveMap = o.map; o.emissive = new THREE.Color(0xffffff); o.emissiveIntensity = 0.35; }
  if (id === 'riftcape') { o.map = capeTex('#14031f', '#ff2fd0', 50); o.emissiveMap = o.map; o.emissive = new THREE.Color(0xffffff); o.emissiveIntensity = 0.9; }
  return (capeMats[id] = new THREE.MeshStandardMaterial(o));
}
// head = center of a 0.14 m helmet, facing -Z. back pieces hang from the shoulders, +Z is behind you.
const LOOK_MAKERS = {
  partyhat(g) {
    [LM.red, LM.yellow, LM.blue, LM.red, LM.yellow].forEach((m, i) => part(g, new THREE.CylinderGeometry(0.078 * (1 - (i + 1) / 5) + 0.001, 0.078 * (1 - i / 5), 0.042, 16), m, [0, 0.14 + i * 0.041, 0]));
    part(g, MG.sph, LM.halo, [0, 0.345, 0], [0.022, 0.022, 0.022]);
  },
  tophat(g) {
    part(g, new THREE.CylinderGeometry(0.19, 0.19, 0.012, 28), LM.dark, [0, 0.105, 0]);
    part(g, new THREE.CylinderGeometry(0.122, 0.108, 0.19, 24), LM.dark, [0, 0.2, 0]);
    part(g, new THREE.CylinderGeometry(0.112, 0.111, 0.032, 24), LM.red, [0, 0.128, 0]);
  },
  wizard(g) {
    part(g, new THREE.CylinderGeometry(0.21, 0.225, 0.012, 28), LM.purple, [0, 0.1, 0], [1, 1, 1], [0.05, 0, 0]);
    part(g, new THREE.CylinderGeometry(0.075, 0.122, 0.15, 18), LM.purple, [0, 0.175, 0]);
    part(g, new THREE.CylinderGeometry(0.038, 0.075, 0.12, 14), LM.purple, [0, 0.3, 0.014], [1, 1, 1], [0.24, 0, 0]);
    part(g, new THREE.ConeGeometry(0.039, 0.12, 12), LM.purple, [0, 0.4, 0.062], [1, 1, 1], [0.75, 0, 0]);
    part(g, new THREE.CylinderGeometry(0.117, 0.124, 0.026, 20), LM.gold, [0, 0.118, 0]);
    for (let i = 0; i < 5; i++) { const a = i * 1.257; part(g, new THREE.ShapeGeometry(starShape(0.024, 0.01)), LM.halo, [Math.sin(a) * 0.108, 0.17 + (i % 2) * 0.035, -Math.cos(a) * 0.108], [1, 1, 1], [0, Math.PI - a, 0]); }
  },
  viking(g) {
    part(g, new THREE.SphereGeometry(0.152, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), LM.steel, [0, 0.015, 0]);
    part(g, new THREE.TorusGeometry(0.151, 0.013, 8, 30), LM.gold, [0, 0.02, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    part(g, new THREE.TorusGeometry(0.153, 0.009, 6, 20, Math.PI), LM.gold, [0, 0.018, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    const h = hornGeo(0.22, 0.034, 1.7);
    part(g, h, LM.bone, [0.135, 0.06, 0]);
    part(g, h, LM.bone, [-0.135, 0.06, 0], [1, 1, 1], [0, Math.PI, 0]);
  },
  catears(g) {
    for (const s of [-1, 1]) {
      part(g, new THREE.ConeGeometry(0.052, 0.1, 4), LM.fur, [s * 0.078, 0.158, 0], [1, 1, 0.55], [0, 0, -s * 0.28]);
      part(g, new THREE.ConeGeometry(0.032, 0.066, 4), LM.pink, [s * 0.077, 0.152, -0.014], [1, 1, 0.45], [0, 0, -s * 0.28]);
    }
  },
  headphones(g) {
    part(g, new THREE.TorusGeometry(0.16, 0.013, 8, 24, Math.PI), LM.dark, [0, 0.01, 0]);
    for (const s of [-1, 1]) {
      part(g, new THREE.CylinderGeometry(0.052, 0.052, 0.036, 18), LM.dark, [s * 0.155, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
      part(g, new THREE.TorusGeometry(0.036, 0.006, 6, 20), LM.cyan, [s * 0.175, 0, 0], [1, 1, 1], [0, Math.PI / 2, 0]);
    }
  },
  halo(g) { part(g, new THREE.TorusGeometry(0.115, 0.013, 10, 36), LM.halo, [0, 0.235, 0.02], [1, 1, 1], [Math.PI / 2 - 0.14, 0, 0]); },
  rifthorns(g) {
    const h = hornGeo(0.3, 0.033, 1.35);
    for (const s of [-1, 1]) part(g, h, LM.dark, [s * 0.085, 0.1, -0.02], [1, 1, 1], [0, s > 0 ? -0.35 : Math.PI + 0.35, 0]);
    for (const s of [-1, 1]) part(g, hornGeo(0.17, 0.016, 0.8), LM.rift, [s * 0.1, 0.085, -0.045], [1, 1, 1], [0, s > 0 ? -0.1 : Math.PI + 0.1, 0.1 * s]);
  },
  shades(g) {
    for (const s of [-1, 1]) {
      part(g, MG.box, LM.gloss, [s * 0.05, 0.022, -0.158], [0.082, 0.056, 0.014], [0, -s * 0.12, 0]);
      part(g, MG.box, LM.dark, [s * 0.128, 0.04, -0.08], [0.01, 0.014, 0.15], [0, s * 0.2, 0]);
    }
    part(g, MG.box, LM.dark, [0, 0.042, -0.162], [0.2, 0.014, 0.012]);
  },
  ninja(g) {
    part(g, new THREE.SphereGeometry(0.139, 22, 12, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), LM.dark, [0, 0.004, 0]);
    part(g, new THREE.CylinderGeometry(0.148, 0.148, 0.03, 26, 1, true), LM.red, [0, 0.078, 0]);
    part(g, MG.box, LM.red, [0.03, 0.05, 0.19], [0.026, 0.012, 0.13], [-0.5, 0.2, 0]);
    part(g, MG.box, LM.red, [-0.02, 0.04, 0.19], [0.026, 0.012, 0.12], [-0.8, -0.2, 0]);
  },
  starglass(g) {
    const sg = new THREE.ExtrudeGeometry(starShape(0.056, 0.027), { depth: 0.01, bevelEnabled: false });
    for (const s of [-1, 1]) {
      part(g, sg, LM.gold, [s * 0.056, 0.022, -0.17]);
      part(g, MG.box, LM.gold, [s * 0.126, 0.026, -0.08], [0.008, 0.01, 0.16], [0, s * 0.2, 0]);
    }
    part(g, MG.box, LM.gold, [0, 0.026, -0.164], [0.04, 0.01, 0.01]);
  },
  cape(g, id = 'cape') {
    const cl = part(g, capeGeo(), capeMat(id), [0, 0.17, 0.16]);
    cl.userData.cloth = true;
    for (const s of [-1, 1]) part(g, MG.sph, id === 'riftcape' ? LM.rift : LM.gold, [s * 0.13, 0.17, 0.12], [0.022, 0.022, 0.022]);
  },
  starcape(g) { LOOK_MAKERS.cape(g, 'starcape'); },
  riftcape(g) { LOOK_MAKERS.cape(g, 'riftcape'); },
  jetpack(g) {
    part(g, MG.box, LM.dark, [0, 0.02, 0.17], [0.15, 0.22, 0.06]);
    for (const s of [-1, 1]) {
      part(g, new THREE.CapsuleGeometry(0.052, 0.2, 5, 14), LM.steel, [s * 0.085, 0.02, 0.225]);
      part(g, new THREE.CylinderGeometry(0.053, 0.053, 0.026, 16), LM.red, [s * 0.085, 0.07, 0.225]);
      part(g, new THREE.CylinderGeometry(0.026, 0.046, 0.06, 14), LM.dark, [s * 0.085, -0.15, 0.225]);
      part(g, new THREE.ConeGeometry(0.034, 0.17, 12), LM.fire, [s * 0.085, -0.25, 0.225], [1, 1, 1], [Math.PI, 0, 0]).userData.flame = true;
    }
  },
  batwings(g) {
    const m = LOOK_MAKERS.wingMat || (LOOK_MAKERS.wingMat = new THREE.MeshStandardMaterial({ color: 0x571526, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x2a0510, emissiveIntensity: 0.7 }));
    for (const s of [-1, 1]) {
      const w = piv(g, s * 0.06, 0.1, 0.17);
      w.userData.wing = s;
      part(w, membraneGeo([[0, 0, 0], [s * 0.3, 0.3, 0.02], [s * 0.66, 0.2, 0.08], [s * 0.56, 0.02, 0.07], [s * 0.45, -0.02, 0.05], [s * 0.36, -0.17, 0.05], [s * 0.24, -0.14, 0.03], [s * 0.1, -0.24, 0.02]]), m);
      for (const [x, y, z] of [[0.3, 0.3, 0.02], [0.66, 0.2, 0.08], [0.45, -0.02, 0.05], [0.24, -0.14, 0.03]]) {
        const from = x > 0.6 ? new V3(s * 0.3, 0.3, 0.02) : new V3();
        const to = new V3(s * x, y, z);
        const b = part(w, new THREE.CylinderGeometry(0.006, 0.012, 1, 6).translate(0, 0.5, 0), LM.dark);
        placeLimb(b, from, to);
      }
    }
  },
};
// put a player's look on their body (called when it changes)
function applyAvatarLook(p) {
  const av = p.av;
  const L = p.look || {};
  const key = JSON.stringify(L);
  if (!av || av.lookKey === key) return;
  av.lookKey = key;
  for (const k of ['hat', 'face', 'back']) {
    if (av.cos[k]) { av.cos[k].parent.remove(av.cos[k]); av.cos[k].traverse((o) => { if (o.isMesh && !Object.values(MG).includes(o.geometry)) o.geometry.dispose(); }); av.cos[k] = null; }
    const id = L[k];
    if (!id || !COSMETICS[id] || COSMETICS[id].slot !== k || !LOOK_MAKERS[id]) continue;
    const g = new THREE.Group();
    LOOK_MAKERS[id](g);
    if (k !== 'back') bake(g);
    (k === 'back' ? av.body : av.head).add(g);
    av.cos[k] = g;
  }
  av.visor.visible = !['shades', 'starglass'].includes(L.face);
  const c = COSMETICS[L.suit];
  av.suit.color.set(c && c.slot === 'suit' ? c.color : SUIT_COLOR);
  av.suit.metalness = c && c.slot === 'suit' ? c.metal : 0.05;
  av.suit.roughness = c && c.metal > 0.5 ? 0.28 : 0.72;
}
// capes sway, wings beat, jets flare
function animateLook(p, t, dt) {
  const b = p.av.cos.back;
  if (b) {
    const sp = Math.hypot(p.av.st.vel.x, p.av.st.vel.z);
    const lift = Math.min(1, sp / 5) * 0.75 + p.av.st.air * 0.5;
    b.userData.k = (b.userData.k || 0) + (lift - (b.userData.k || 0)) * Math.min(1, dt * 5);
    for (const o of b.children) {
      if (o.userData.cloth) o.rotation.set(-0.06 - b.userData.k - Math.sin(t * 2.2) * 0.04 - Math.sin(t * 9) * 0.04 * b.userData.k, 0, Math.sin(t * 1.4) * 0.04);
      if (o.userData.flame) o.scale.y = 0.5 + p.av.st.air * 0.9 + Math.sin(t * 40 + o.position.x * 50) * 0.12;
      if (o.userData.wing) o.rotation.y = -o.userData.wing * (0.35 + Math.sin(t * (p.av.st.air > 0.4 ? 9 : 2.2)) * (p.av.st.air > 0.4 ? 0.5 : 0.2));
    }
  }
  const tr = COSMETICS[(p.look || {}).trail];
  if (tr && tr.colors && t > (p.trailAt || 0) && (Math.hypot(p.av.st.vel.x, p.av.st.vel.z) > 0.6 || p.model)) {
    p.trailAt = t + (p.model ? 0.22 : 0.09);
    const f = p.av.hips.position;
    burst(new V3(f.x + rand(-0.2, 0.2), f.y - rand(0.2, 0.6), f.z + rand(-0.2, 0.2)), tr.colors[(Math.random() * tr.colors.length) | 0], 2, 0.9);
  }
}
let myTrailAt = 0;
const myTrailPos = new V3();
function updateMyTrail(t) {
  const tr = COSMETICS[save.look.trail];
  if (!tr || t < myTrailAt) return;
  myTrailAt = t + 0.1;
  const f = feetWorld();
  if (f.distanceTo(myTrailPos) > 0.08) burst(f.clone().setY(f.y + 0.15), tr.colors[(Math.random() * tr.colors.length) | 0], 2, 0.9);
  myTrailPos.copy(f);
}
// your own arms wear the suit too, and the Wardrobe model shows the whole look
function applyMyLook() {
  const c = COSMETICS[save.look.suit];
  suitMat.color.set(c ? c.color : SUIT_COLOR);
  suitMat.metalness = c ? c.metal : 0.05;
  suitMat.roughness = c && c.metal > 0.5 ? 0.28 : 0.72;
  if (model) { model.look = { ...save.look }; applyAvatarLook(model); }
}
// ---------- the Wardrobe at the Shrine: a model of you wearing your look. Walk up to it to change.
const WARDROBE = { x: -5.9, z: 3.4 };
let model = null;
{
  const g = new THREE.Group();
  part(g, new THREE.CylinderGeometry(0.75, 0.85, 0.1, 32), mat(0x2c1d5c, { metalness: 0.4, roughness: 0.4 }), [0, 0.05, 0]);
  part(g, new THREE.TorusGeometry(0.76, 0.025, 8, 48), glowMat(0xff6fb8), [0, 0.1, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  const back = part(g, new THREE.TorusGeometry(1.15, 0.05, 8, 40, Math.PI), glowMat(0xaa78ff), [0, 1.35, 0.55]);
  back.scale.y = 0.95;
  for (const s of [-1, 1]) part(g, new THREE.CylinderGeometry(0.05, 0.07, 1.35, 10), mat(0xe8e2d0), [s * 1.15, 0.67, 0.55]);
  const sign = makeTextSprite(1.8, 0.34);
  drawTextSprite(sign, '🎩 WARDROBE', '#ff9dd0', 'rgba(40,10,50,0.8)');
  sign.sprite.visible = true;
  sign.sprite.position.set(0, 2.85, 0.4);
  g.add(sign.sprite);
  g.position.set(WARDROBE.x, 0, WARDROBE.z);
  g.rotation.y = Math.atan2(-WARDROBE.x, -WARDROBE.z) + Math.PI; // faces the middle of the Shrine
  scene.add(g);
}
function updateModel(t) {
  const near = Math.hypot(headWorld().x - WARDROBE.x, headWorld().z - WARDROBE.z);
  if (!model) {
    if (near > 30) return;
    model = { id: 'model', name: 'YOUR LOOK', core: me.core, model: true, scale: 1, muted: false };
    makeAvatar(model);
    applyMyLook();
    if (me.admin) { addKingLook(model); drawTextSprite(model.av.tag, 'YOUR LOOK', '#ffffff', 'rgba(20,10,50,0.7)'); }
  }
  model.av.g.visible = near < 30;
  if (!model.av.g.visible) return;
  if (model.core !== me.core) { model.core = me.core; model.av.visor.material.color.set(coreInfo().color); model.av.visor.material.emissive.set(coreInfo().color); }
  const yaw = Math.atan2(WARDROBE.x, WARDROBE.z) + Math.sin(t * 0.45) * 2.6; // turns side to side so you see the back too
  const q = new THREE.Quaternion().setFromAxisAngle(_Y, yaw);
  model.head = new V3(WARDROBE.x, 1.66 + Math.sin(t * 1.6) * 0.006, WARDROBE.z);
  model.headQ = q;
  model.rxT = t;
  for (const [side, s] of [['l', -1], ['r', 1]]) {
    model[side] = new V3(s * 0.27, -0.72, -0.06).applyQuaternion(q).add(model.head);
    model[side + 'q'] = fistQuat(yaw);
  }
}
function fistQuat(yaw) {
  const f = new V3(0, 0, -1).applyAxisAngle(_Y, yaw);
  const X = new V3(0, 1, 0).cross(f).negate();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, f.clone().negate(), new V3(0, -1, 0)));
}

// ============================================================ Items (v6): potions, shields, boots, bombs...
// Wrist > ITEMS, or your belt item: right hand down at your hip + squeeze the grip (VR), Q on a computer.
function useItem(id) {
  if (!id) return toast('Put an item on your belt first (wrist > Items)');
  const I = ITEMS[id];
  if (!(me.items[id] > 0)) return toast(`Out of ${I.n}s`);
  const t = now();
  if (t < me.deadUntil || t < (me.itemAt || 0)) return;
  if (id === 'feather') return toast('The feather works by itself when you get knocked out');
  if (id === 'potion') {
    if (me.hp >= me.maxHp) return toast('Your health is already full');
    me.hp = Math.min(me.maxHp, me.hp + 60);
    burst(headWorld().add(new V3(0, -0.5, 0)), 0x4cff7a, 24, 2.5);
  } else if (id === 'shield') me.shieldHp = 60;
  else if (id === 'boots') me.bootsUntil = t + 20;
  else if (id === 'spring') me.springUntil = t + 20;
  else if (id === 'crystal') me.crystalUntil = t + 20;
  else throwItem(id);
  me.itemAt = t + 0.6;
  me.items[id]--;
  quest('UseItem');
  persist();
  sfx(id === 'bomb' || id === 'ice' ? 'shot' : 'power');
  toast(`${I.e} ${I.n}! ${me.items[id]} left`, 2);
  if (wrist.page === 'item' || wrist.page === 'items') menu(wrist.page, wrist.data);
}
const THROW = { bomb: { r: 5, dmg: 55, color: 0xff5a1e }, ice: { r: 5.5, dmg: 25, color: 0x9fefff, slow: 4 } };
function throwItem(id) {
  const d = camera.getWorldDirection(new V3());
  d.y += 0.28;
  d.normalize();
  const o = (hands.right ? hands.right.grip.getWorldPosition(new V3()) : headWorld().add(new V3(0, -0.25, 0))).addScaledVector(d, 0.3);
  launchThrow(id, o, d, me.scale, true);
  net.send({ t: 'ifx', k: id, o: arr3(o), d: arr3(d), s: +me.scale.toFixed(2) });
}
function launchThrow(id, o, d, S, mine) {
  const T = THROW[id];
  spawnShot(o, d, { color: T.color, size: 1.1 * S, speed: 17 * Math.sqrt(S), mine, dmg: 0 });
  Object.assign(shots[shots.length - 1], { grav: 14, life: 4, boom: { ...T, r: T.r * Math.sqrt(S) } });
}
function explodeShot(s) {
  const at = s.m.position.clone();
  ring(at.clone().setY(at.y - 0.3), s.boom.color, s.boom.r);
  burst(at, s.boom.color, 40, 8);
  skyFlash(at.clone().setY(at.y - 2), s.boom.color);
  sfx('boom');
  if (s.mine) hitAll(enemiesNear(at, s.boom.r), Math.round(s.boom.dmg * dmgMul()), s.boom.slow);
}

// ============================================================ The Rift Realm (v6): walk through the portal at the Shrine to a
// broken arena in another dimension where players can fight each other. Knocked out = you pop back up in the arena.
const PVP = {
  winAt: 5,       // knockouts to win a match
  mult: 0.5,      // powers do this much of their normal damage to players (players have 100 health)
  maxHit: 40,     // the most one hit can take
  maxPerSec: 80,  // the most one player can take from another in a second (keeps it fair)
  koCoins: 40, botCoins: 10, winCoins: 150, botWinCoins: 40,
  safe: 4,        // seconds you can't be hurt after you arrive or pop back up (attacking ends it)
  padSecs: 20,    // item pads refill
};
const RIFT = { x: 0, z: 900, r: 34 };
const RIFT_ISLETS = [0, 1, 2, 3].map((i) => ({ x: RIFT.x + Math.cos(i * Math.PI / 2) * 43, z: RIFT.z + Math.sin(i * Math.PI / 2) * 43, r: 5.6 }));
const RIFT_JUMPS = [0, 1, 2, 3].map((i) => ({ x: RIFT.x + Math.cos(i * Math.PI / 2) * 30.5, z: RIFT.z + Math.sin(i * Math.PI / 2) * 30.5 }));
const RIFT_COVER = [];
for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; RIFT_COVER.push({ x: RIFT.x + Math.cos(a) * 17, z: RIFT.z + Math.sin(a) * 17, r: 1.35, h: [5.4, 3.2, 7, 4.2, 6, 2.6][i], kind: 'pillar' }); }
for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; RIFT_COVER.push({ x: RIFT.x + Math.cos(a) * 25.5, z: RIFT.z + Math.sin(a) * 25.5, r: 1.2, h: 3 + (i % 3) * 0.8, kind: 'crystal' }); }
const PAD_KINDS = ['potion', 'bomb', 'shield', 'ice', 'boots', 'crystal', 'spring', 'bomb'];
const riftPads = [{ x: RIFT.x, z: RIFT.z, rare: true }, ...[0, 1, 2, 3].map((i) => { const a = i * Math.PI / 2 + Math.PI / 4; return { x: RIFT.x + Math.cos(a) * 20.5, z: RIFT.z + Math.sin(a) * 20.5 }; }), ...RIFT_ISLETS.map((p) => ({ x: p.x, z: p.z, rare: true }))];
riftPads.forEach((p) => { p.c = 0; p.readyAt = 0; });
const padKind = (i) => (riftPads[i].rare ? ['crystal', 'shield', 'feather', 'crystal', 'shield'][(i + riftPads[i].c) % 5] : PAD_KINDS[(i * 3 + riftPads[i].c) % PAD_KINDS.length]);
// the ground: flat ring with a smooth hill in the middle, plus four islets across the gap
function riftHill(d) { const k = clamp((14 - d) / 9.5, 0, 1); return 2.3 * k * k * (3 - 2 * k); }
function riftGround(x, z) {
  const d = Math.hypot(x - RIFT.x, z - RIFT.z);
  if (d <= RIFT.r) return riftHill(d);
  for (const i of RIFT_ISLETS) if (Math.hypot(x - i.x, z - i.z) <= i.r) return 0;
  return null;
}
const riftRoot = new THREE.Group();
scene.add(riftRoot);
const riftSpin = [];
const riftPadMeshes = [];
const swirlMats = [];
// a portal: stone arch, glowing runes, swirling middle
function makePortal(label, c1, c2) {
  const g = new THREE.Group();
  const stone = mat(0x4a4358, { flatShading: true, roughness: 0.9 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    part(g, new THREE.BoxGeometry(0.62, 0.5, 0.62), stone, [Math.cos(a) * 1.72, 1.85 + Math.sin(a) * 1.72, 0], [rand(0.9, 1.15), rand(0.9, 1.1), rand(0.9, 1.15)], [0, 0, a + Math.PI / 2]);
  }
  part(g, new THREE.CylinderGeometry(1.9, 2.2, 0.16, 28), stone, [0, 0.08, 0], [1, 1, 0.7]);
  bake(g);
  const rune = glowMatCached(c1);
  const runes = new THREE.Group();
  g.add(runes);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.17; part(runes, new THREE.BoxGeometry(0.1, 0.24, 0.7), rune, [Math.cos(a) * 1.72, 1.85 + Math.sin(a) * 1.72, 0], [1, 1, 1], [0, 0, a]); }
  bake(runes);
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { time: { value: 0 }, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time; uniform vec3 c1; uniform vec3 c2; varying vec2 vP; ${SHADER_NOISE}
      void main(){
        float r = length(vP) / 1.48; float a = atan(vP.y, vP.x);
        float tw = a + (1.0 - r) * 5.0 - time * 1.3;
        float arms = 0.5 + 0.5 * sin(tw * 3.0 + vno(vP * 2.5 + time * 0.4) * 4.0);
        float n = vno(vec2(cos(tw), sin(tw)) * 2.0 + r * 5.0 - time * 0.7);
        vec3 col = mix(c2 * 0.35, c1, arms * 0.7 + n * 0.35);
        col += vec3(1.0, 0.85, 1.0) * pow(max(0.0, 1.0 - r * 1.15), 3.0) * 1.6;
        col += c1 * smoothstep(0.82, 1.0, r) * 1.2;
        gl_FragColor = vec4(col, smoothstep(1.02, 0.95, r) * (0.86 + 0.14 * arms));
        #include <colorspace_fragment>
      }`,
  });
  swirlMats.push(m);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), m);
  disc.position.y = 1.85;
  g.add(disc);
  const sign = makeTextSprite(3.2, 0.56);
  drawTextSprite(sign, label, '#ffffff', 'rgba(60,5,70,0.85)');
  sign.sprite.visible = true;
  sign.sprite.position.y = 4.25;
  g.add(sign.sprite);
  return g;
}
const PORTAL = { x: 7.2, z: 6.6 };
const riftPortal = makePortal('⚔ RIFT REALM · PvP ⚔', 0xff3df0, 0x5a1fff);
riftPortal.position.set(PORTAL.x, 0, PORTAL.z);
riftPortal.rotation.y = Math.atan2(-PORTAL.x, -PORTAL.z);
scene.add(riftPortal);
const RIFT_EXITS = [Math.PI / 4 + 0.2, Math.PI * 1.25 + 0.2].map((a) => ({ x: RIFT.x + Math.cos(a) * 31, z: RIFT.z + Math.sin(a) * 31 }));
{
  // arena floor: big stone slabs, cracks and glowing rune circles, painted in code
  const N = 1024;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const a = mk(), b = mk();
  b.width = b.height = N * 2;
  const x = a.getContext('2d'), e = b.getContext('2d');
  e.scale(2, 2);
  const C = N / 2, U = C / RIFT.r; // pixels per meter
  x.fillStyle = '#2d2838';
  x.fillRect(0, 0, N, N);
  e.fillStyle = '#000';
  e.fillRect(0, 0, N, N);
  const rings = [0, 3, 6.5, 10.5, 14.5, 18.5, 22.5, 26.5, 30.5, 34];
  for (let i = 0; i < rings.length - 1; i++) {
    const n = Math.max(6, Math.round(rings[i + 1] * 1.35));
    for (let k = 0; k < n; k++) {
      const a0 = ((k + (i % 2) * 0.5) / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n;
      const l = 24 + Math.random() * 13;
      x.beginPath();
      x.arc(C, C, rings[i] * U + 1.5, a0 + 0.008, a1 - 0.008);
      x.arc(C, C, rings[i + 1] * U - 1.5, a1 - 0.005, a0 + 0.005, true);
      x.closePath();
      x.fillStyle = `hsl(${262 + Math.random() * 22},${13 + Math.random() * 8}%,${l}%)`;
      x.fill();
    }
  }
  for (let i = 0; i < 9000; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,240,255,0.05)'; const s = rand(1, 5); x.fillRect(rand(0, N), rand(0, N), s, s); }
  const glowLine = (w, col, draw) => { for (const [cx, k, al] of [[e, 1, 1], [e, 3.4, 0.22]]) { cx.save(); cx.globalAlpha = al; cx.strokeStyle = col; cx.lineWidth = w * k; cx.lineCap = 'round'; cx.beginPath(); draw(cx); cx.stroke(); cx.restore(); } };
  for (let i = 0; i < 16; i++) {
    let px = C + rand(-1, 1) * C * 0.75, py = C + rand(-1, 1) * C * 0.75, an = rand(0, 6.28);
    const pts = [[px, py]];
    for (let k = 0; k < 9; k++) { an += rand(-0.8, 0.8); px += Math.cos(an) * rand(8, 22); py += Math.sin(an) * rand(8, 22); pts.push([px, py]); }
    glowLine(1.6, i % 3 ? '#b02fff' : '#ff3d9a', (c) => pts.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])));
  }
  for (const [r, w, col] of [[14.9, 3, '#ff3df0'], [15.7, 1.4, '#ff3df0'], [23, 2, '#2ee6ff'], [32.6, 4, '#8a3dff'], [4.2, 2.4, '#ffcd3c']]) glowLine(w, col, (c) => c.arc(C, C, r * U, 0, 7));
  for (let s = 0; s < 2; s++) glowLine(1.8, '#ff3df0', (c) => { for (let k = 0; k <= 3; k++) { const q = (k / 3) * Math.PI * 2 + s * Math.PI; c[k ? 'lineTo' : 'moveTo'](C + Math.cos(q) * 14.9 * U, C + Math.sin(q) * 14.9 * U); } });
  for (let k = 0; k < 36; k++) {
    const q = (k / 36) * Math.PI * 2;
    const seed = Array.from({ length: 5 }, () => [rand(-5, 5), rand(-8, 8)]);
    glowLine(1.5, '#ffa8f6', (c) => { c.save(); c.translate(C + Math.cos(q) * 19.4 * U, C + Math.sin(q) * 19.4 * U); c.rotate(q + Math.PI / 2); seed.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.restore(); });
  }
  const tx = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const floorMat = new THREE.MeshStandardMaterial({ map: tx(a), emissiveMap: tx(b), emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.82, metalness: 0.12 });
  const fg = new THREE.RingGeometry(0.01, RIFT.r, 96, 48);
  fg.rotateX(-Math.PI / 2);
  const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setY(i, riftHill(Math.hypot(fp.getX(i), fp.getZ(i))));
  fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, floorMat);
  floor.position.set(RIFT.x, 0, RIFT.z);
  riftRoot.add(floor);
  // the torn rock underneath the arena and the islets
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const under = (r, h, seg) => {
    const g = new THREE.CylinderGeometry(r, r * 0.08, h, seg, 12);
    const p = g.attributes.position;
    const col = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), k = (h / 2 - y) / h, an = Math.atan2(p.getZ(i), p.getX(i)), l = Math.hypot(p.getX(i), p.getZ(i));
      if (k > 0.02 && l > 0.01) { const f = 1 + (nz(Math.cos(an) * 3 + 7 + r, Math.sin(an) * 3 + k * 5) - 0.5) * 0.7; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); p.setY(i, y + (nz(an * 7 + r, k * 4) - 0.5) * h * 0.1); }
      const q = new THREE.Color(0x3a3048).lerp(new THREE.Color(0x8a1f9a), Math.max(0, k - 0.45) * 0.9).offsetHSL(0, 0, (nz(an * 5, k * 9) - 0.5) * 0.12);
      col.push(q.r, q.g, q.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, rockMat);
  };
  const u = under(RIFT.r, 26, 56);
  u.position.set(RIFT.x, -13.05, RIFT.z);
  riftRoot.add(u);
  const slab = mat(0x453c58, { roughness: 0.85 });
  const edge = glowMat(0x2ee6ff);
  for (const i of RIFT_ISLETS) {
    const m = under(i.r, 9, 22);
    m.position.set(i.x, -4.55, i.z);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(i.r, i.r, 0.08, 32), slab);
    top.position.set(i.x, -0.04, i.z);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(i.r - 0.15, 0.05, 6, 48), edge);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(i.x, 0.03, i.z);
    riftRoot.add(m, top, rim);
  }
  const still = new THREE.Group();
  // cover: broken pillars and big crystals you can hide behind
  const stone = mat(0x6b6180, { roughness: 0.85, flatShading: true });
  const stones = new THREE.Group();
  const crystals = new THREE.Group();
  const crysMat = new THREE.MeshStandardMaterial({ color: 0x7a2bd6, emissive: 0x8a20ff, emissiveIntensity: 0.75, roughness: 0.12, metalness: 0.2, flatShading: true });
  const crysMat2 = new THREE.MeshStandardMaterial({ color: 0x1aa0c8, emissive: 0x0f8fd0, emissiveIntensity: 0.7, roughness: 0.12, metalness: 0.2, flatShading: true });
  for (const [ci, c] of RIFT_COVER.entries()) {
    c.y = riftGround(c.x, c.z) || 0;
    if (c.kind === 'pillar') {
      part(stones, new THREE.CylinderGeometry(1.7, 1.85, 0.5, 8), stone, [c.x, 0.25, c.z]);
      const n = Math.max(2, Math.round(c.h / 1.25));
      for (let k = 0; k < n; k++) part(stones, new THREE.CylinderGeometry(1.16, 1.2, c.h / n * 0.97, 10), stone, [c.x + rand(-0.05, 0.05), 0.5 + (k + 0.5) * (c.h - 0.5) / n, c.z + rand(-0.05, 0.05)], [1, 1, 1], [0, rand(0, 3), k === n - 1 ? rand(-0.12, 0.12) : 0]);
      if (ci % 2 === 0) part(stones, new THREE.CylinderGeometry(1.65, 1.2, 0.5, 8), stone, [c.x, c.h + 0.2, c.z]);
      for (let k = 0; k < 3; k++) part(stones, new THREE.DodecahedronGeometry(rand(0.22, 0.42), 0), stone, [c.x + rand(-2.4, 2.4), 0.15, c.z + rand(-2.4, 2.4)], [1, 0.7, 1], [rand(0, 3), rand(0, 3), 0]);
      part(still, new THREE.TorusGeometry(1.21, 0.045, 6, 28), glowMatCached(ci % 2 ? 0x2ee6ff : 0xff3df0), [c.x, Math.min(c.h - 0.6, 1.9), c.z], [1, 1, 1], [Math.PI / 2, 0, 0]);
    } else {
      for (let k = 0; k < 6; k++) {
        const s = k ? rand(0.3, 0.62) : 1;
        const a1 = (k / 5) * Math.PI * 2;
        const g = new THREE.ConeGeometry(0.62 * s, c.h * s, 6);
        g.translate(0, c.h * s / 2, 0);
        part(crystals, g, ci % 2 ? crysMat : crysMat2, [c.x + (k ? Math.cos(a1) * 0.6 : 0), -0.1, c.z + (k ? Math.sin(a1) * 0.6 : 0)], [1, 1, 1], [k ? Math.sin(a1) * 0.42 : 0, rand(0, 3), k ? -Math.cos(a1) * 0.42 : rand(-0.06, 0.06)]);
      }
    }
  }
  bake(stones);
  bake(crystals);
  riftRoot.add(stones, crystals);
  // jump pads to the islets
  for (const j of RIFT_JUMPS) {
    part(still, new THREE.CylinderGeometry(1.2, 1.35, 0.1, 28), slab, [j.x, 0.05, j.z]);
    const r1 = part(riftRoot, new THREE.TorusGeometry(0.95, 0.06, 6, 36), glowMat(0x4cff7a), [j.x, 0.13, j.z], [1, 1, 1], [Math.PI / 2, 0, 0]);
    riftSpin.push({ m: r1, pulse: true });
    part(still, new THREE.ConeGeometry(0.34, 0.5, 4), glowMatCached(0x4cff7a), [j.x, 0.5, j.z]);
  }
  // floating broken rocks and far-off shattered moons
  const rocks = new THREE.Group();
  for (let i = 0; i < 34; i++) {
    const an = rand(0, 6.28), d = rand(48, 120);
    const s = rand(1, 5) * (d > 85 ? 1.8 : 1);
    part(rocks, new THREE.DodecahedronGeometry(s, 1), stone, [RIFT.x + Math.cos(an) * d, rand(-26, 42), RIFT.z + Math.sin(an) * d], [1, rand(0.5, 0.9), rand(0.7, 1.2)], [rand(0, 3), rand(0, 3), 0]);
  }
  bake(rocks);
  riftRoot.add(rocks);
  const moonMat = new THREE.MeshStandardMaterial({ color: 0xc79bd8, roughness: 0.95, emissive: 0x5a1f6a, emissiveIntensity: 0.55, fog: false });
  const moon = part(riftRoot, new THREE.SphereGeometry(34, 40, 28), moonMat, [RIFT.x - 150, 92, RIFT.z + 190]);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xff9df0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false, depthWrite: false });
  part(riftRoot, new THREE.RingGeometry(44, 66, 80), ringM, [RIFT.x - 150, 92, RIFT.z + 190], [1, 1, 1], [1.2, 0.35, 0]);
  void moon;
  // ways home
  for (const p of RIFT_EXITS) {
    const g = makePortal('🏠 BACK TO THE SHRINE', 0x4cff9a, 0x0f6aff);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = Math.atan2(RIFT.x - p.x, RIFT.z - p.z);
    riftRoot.add(g);
  }
  // item pads
  riftPads.forEach((p) => {
    const y = riftGround(p.x, p.z);
    part(still, new THREE.CylinderGeometry(0.75, 0.85, 0.12, 24), slab, [p.x, y + 0.05, p.z]);
    const rm = glowMatCached(p.rare ? 0xffcd3c : 0xffffff);
    part(still, new THREE.TorusGeometry(0.76, 0.03, 6, 32), rm, [p.x, y + 0.12, p.z], [1, 1, 1], [Math.PI / 2, 0, 0]);
    const orb = part(riftRoot, new THREE.IcosahedronGeometry(0.3, 2), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.32, depthWrite: false, roughness: 0.1, emissiveIntensity: 0.8 }), [p.x, y + 1.15, p.z]);
    const icon = makeTextSprite(0.5, 0.5);
    icon.canvas.width = icon.canvas.height = 128;
    icon.sprite.visible = true;
    icon.sprite.material.depthTest = true;
    icon.sprite.position.set(p.x, y + 1.15, p.z);
    riftRoot.add(icon.sprite);
    riftPadMeshes.push({ orb, icon, y: y + 1.15, kind: '' });
  });
  bake(still);
  riftRoot.add(still);
}
// scoreboard floating over the hill
const board = makeTextSprite(8, 4.4);
board.sprite.material.depthTest = true;
board.sprite.position.set(RIFT.x, 11.5, RIFT.z);
board.sprite.visible = true;
riftRoot.add(board.sprite);
let boardAt = 0;
function drawBoard() {
  const c = board.canvas.getContext('2d');
  const W = board.canvas.width, H = board.canvas.height;
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(18,4,30,0.8)';
  roundRect(c, 6, 6, W - 12, H - 12, 40);
  c.fill();
  c.strokeStyle = '#ff3df0';
  c.lineWidth = 8;
  c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#ff9df0';
  c.font = 'bold 58px system-ui, sans-serif';
  c.fillText(`⚔ FIRST TO ${PVP.winAt} KNOCKOUTS ⚔`, W / 2, 84);
  const rows = [{ n: me.name, k: me.kos || 0, me: true, a: me.admin }, ...riftPlayers().map((p) => ({ n: p.name, k: p.kos || 0, a: p.admin })), ...[...bots.values()].map((b) => ({ n: b.name, k: b.kos || 0 }))].sort((a, b) => b.k - a.k).slice(0, 8);
  const two = rows.length > 4;
  c.font = `bold ${two ? 36 : 48}px system-ui, sans-serif`;
  rows.forEach((r, i) => {
    const x0 = two ? (i % 2 ? W / 2 + 20 : 50) : 120, w = two ? W / 2 - 80 : W - 240;
    const y = 170 + (two ? Math.floor(i / 2) : i) * 88;
    c.fillStyle = r.me ? '#ffcd3c' : '#ffffff';
    c.textAlign = 'left';
    c.fillText(`${r.a ? '👑 ' : ''}${r.n}`, x0, y, w - 70);
    c.textAlign = 'right';
    c.fillText(String(r.k), x0 + w, y);
  });
  board.tex.needsUpdate = true;
}

// ---------- a quick fade so changing worlds isn't jarring in the headset
const fadeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe9c8ff, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, fog: false }));
fadeMesh.renderOrder = 1000;
fadeMesh.visible = false;
camera.add(fadeMesh);
let fadeT = 0;
function flashFade(color) { fadeMesh.material.color.set(color); fadeT = 1; fadeMesh.visible = true; fadeMesh.material.opacity = 1; }
// put my head at a spot, looking at another spot
function placeMe(x, z, lookX, lookZ) {
  const h0 = headWorld();
  const f = forwardFlat();
  const want = Math.atan2(-(lookX - x), -(lookZ - z));
  const have = Math.atan2(-f.x, -f.z);
  if (desktopMode && !renderer.xr.isPresenting) { yaw = want; pitch = 0; rig.rotation.y = yaw; } else {
    rig.position.sub(h0).applyAxisAngle(_Y, want - have).add(h0);
    rig.rotation.y += want - have;
  }
  rig.updateMatrixWorld(true);
  const h = headWorld();
  rig.position.x += x - h.x;
  rig.position.z += z - h.z;
  rig.position.y = groundAt(x, z) || 0;
  me.vy = 0;
  me.history = [];
  rig.updateMatrixWorld(true);
}
function riftSpawn() {
  // the spawn spot farthest from everyone else
  const foes = riftFoes();
  let best = null, bd = -1;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const x = RIFT.x + Math.cos(a) * 22, z = RIFT.z + Math.sin(a) * 22;
    const d = foes.reduce((m, f) => Math.min(m, Math.hypot(f.mesh.position.x - x, f.mesh.position.z - z)), 99) + Math.random() * 3;
    if (d > bd) { bd = d; best = { x, z }; }
  }
  placeMe(best.x, best.z, RIFT.x, RIFT.z);
  me.safeUntil = now() + PVP.safe;
}
function enterRift() {
  endForms();
  flashFade(0xd86bff);
  riftSpawn();
  sfx('void');
  me.lastHitBy = null;
  checkRift();
  banner('⚔ THE RIFT REALM ⚔', '#ff9df0', 3);
  toast(me.core ? `Players can fight here! First to ${PVP.winAt} knockouts wins` : 'Get a core bundle in the Shop to fight with powers', 4);
}
function leaveRift() {
  flashFade(0xa8ffd8);
  placeMe(PORTAL.x - 2.6, PORTAL.z - 2.4, 0, 0);
  me.portalCool = now() + 2;
  sfx('rise');
  checkRift();
  toast('Back at the Shrine');
}
function checkRift() {
  const was = inRift;
  inRift = headWorld().z > RIFT_EDGE;
  if (was === inRift) return;
  paintSky(inRift ? 'rift' : timeName);
  ocean.visible = !inRift;
  if (inRift) me.safeUntil = Math.max(me.safeUntil || 0, now() + PVP.safe);
  else { for (const b of [...bots.values()]) dropBot(b); me.safeUntil = 0; me.slowUntil = 0; }
  fairFight();
}
// Fair Fights (Greyson's admin page): in the Rift his unlimited, god and speed switches rest, so a match is a real match
function fairFight() {
  const rest = me.admin && inRift && save.fair !== false;
  if (rest && !me.resting) {
    me.resting = { unlimited: me.unlimited, god: me.god, speedy: me.speedy };
    me.unlimited = me.god = me.speedy = false;
    if (me.titanUntil > now() + 60) me.titanUntil = 0;
    if (me.creatureUntil > now() + 60) me.creatureUntil = 0;
  } else if (!rest && me.resting) { Object.assign(me, me.resting); me.resting = null; }
}
function adminSwitch(k) {
  if (me.resting) return toast('Fair Fights is on in the Rift (switch it off here first)');
  me[k] = !me[k];
  menu('admin');
}

// ---------- who I can hit: real players in the Rift, and the practice rivals
const riftPlayers = () => [...net.players.values()].filter((p) => p.head && p.head.z > RIFT_EDGE);
function foeOf(p) {
  if (!p.foe) p.foe = { id: 'pl:' + p.id, kind: 'player', alive: true, flash: 0, p, mesh: { position: new V3() } };
  const S = p.scale || 1;
  p.foe.mesh.position.set(p.head.x, p.head.y - 0.45 * S, p.head.z);
  return p.foe;
}
function riftFoes() {
  if (!inRift) return [];
  const out = [];
  for (const p of riftPlayers()) out.push(foeOf(p));
  for (const b of bots.values()) if (!b.down && b.head) out.push(foeOf(b));
  return out;
}
function* allFoes() {
  if (inRift) yield* riftFoes();
  else yield* enemies.values();
}
function hitFoe(pid, dmg, slow) {
  const p = bots.get(pid) || net.players.get(pid);
  if (!p || !inRift) return;
  const d = Math.min(PVP.maxHit, Math.round(dmg * PVP.mult));
  if (d < 1 && !slow) return;
  me.safeUntil = 0; // attacking ends your own arrival shield
  if (p.safe) { damageNumber(foeOf(p).mesh.position.clone().add(new V3(0, 0.8, 0)), '🛡'); return; }
  sfx('hit');
  damageNumber(foeOf(p).mesh.position.clone().add(new V3(rand(-0.4, 0.4), 0.8, rand(-0.4, 0.4))), d);
  burst(foeOf(p).mesh.position, 0xffffff, 6, 3);
  if (p.bot) botHurt(p, d, slow);
  else net.send({ t: 'pvp', to: pid, d, s: slow || 0 });
}
// someone else's power hit me
function onPvpHit(m) {
  const p = net.players.get(m.from);
  if (!inRift || !p || !p.head || p.head.z < RIFT_EDGE) return;
  const t = now();
  if (t < me.deadUntil || t < (me.safeUntil || 0)) return;
  if (!(p.dmgAt > t - 1)) { p.dmgAt = t; p.dmgSum = 0; }
  const d = Math.min(clamp(+m.d || 0, 0, PVP.maxHit), PVP.maxPerSec - p.dmgSum);
  if (d <= 0) return;
  p.dmgSum += d;
  me.lastHitBy = { id: p.id, name: p.name, t };
  if (m.s) me.slowUntil = t + clamp(+m.s || 0, 0, 4);
  hurt(d);
}
function riftKO() {
  const by = me.lastHitBy && now() - me.lastHitBy.t < 8 ? me.lastHitBy : null;
  me.lastHitBy = null;
  me.hp = me.maxHp;
  me.deadUntil = now() + 1.5;
  me.shieldHp = 0;
  me.slowUntil = 0;
  endForms();
  burst(headWorld(), coreInfo().color, 50, 7);
  if (by && by.bot) { const b = bots.get(by.id); if (b) b.kos = (b.kos || 0) + 1; }
  const m = { t: 'ko', v: me.name, by: by && !by.bot ? by.id : '' };
  net.send(m);
  flashFade(0xff4c6a);
  riftSpawn();
  me.safeUntil = now() + PVP.safe + 1.5;
  banner(by ? `${by.name} knocked you out!` : 'Knocked out!', '#ff8a9a', 2.4);
  toast('Back in the fight! You have a shield for a few seconds', 3);
}
function onKO(m) {
  const v = net.players.get(m.from);
  if (!v) return;
  if (v.head) burst(v.head, coreLook(v.core).color, 50, 7);
  if (m.by === net.myId) myKO(v.name, true);
  else if (inRift) { const k = net.players.get(m.by); toast(k ? `${k.name} knocked out ${v.name}` : `${v.name} is out`, 2.5); }
}
function myKO(name, real) {
  if (!inRift) return;
  me.kos = (me.kos || 0) + 1;
  const amt = (real ? PVP.koCoins : PVP.botCoins) * coinMul();
  me.coins += amt;
  sfx('coin');
  buzzBoth(0.8, 220);
  if (real) {
    me.realKos = (me.realKos || 0) + 1;
    save.stats.riftKOs = (save.stats.riftKOs || 0) + 1;
    for (const [id, c] of Object.entries(COSMETICS)) if (c.rift === save.stats.riftKOs) { setTimeout(() => banner(`🎩 UNLOCKED: ${c.n.toUpperCase()}!`, '#ff9df0', 3.5), 2600); me.sendThings = true; void id; }
  }
  quest('RiftKO');
  banner(`💥 YOU KNOCKED OUT ${name.toUpperCase()}! (${me.kos}/${PVP.winAt})`, '#ffcd3c', 2.2);
  toast(`+${amt} coins`);
  if (me.kos >= PVP.winAt) {
    const real3 = (me.realKos || 0) >= 3;
    const prize = real3 ? PVP.winCoins : PVP.botWinCoins;
    me.coins += prize;
    if (real3) badge('RiftChampion');
    net.send({ t: 'pvpwin', n: me.name });
    newMatch();
    setTimeout(() => { banner(`🏆 YOU WIN THE MATCH! +${prize} coins`, '#ffcd3c', 4); music.victory(); }, 900);
    for (let i = 0; i < 4; i++) setTimeout(() => burst(new V3(RIFT.x + rand(-8, 8), 9, RIFT.z + rand(-8, 8)), [0xffcd3c, 0xff3df0, 0x2ee6ff][i % 3], 40, 9), 900 + i * 250);
  }
  persist();
}
function newMatch() { me.kos = 0; me.realKos = 0; for (const b of bots.values()) b.kos = 0; }
function onPvpWin(m) {
  const p = net.players.get(m.from);
  newMatch();
  if (inRift && p) { banner(`🏆 ${p.name.toUpperCase()} WINS THE MATCH!`, '#ff9df0', 4); sfx('rise'); }
}

// ---------- practice rivals: when no real player is in the Rift with you, two rivals show up to spar
const bots = new Map();
const BOT_NAMES = ['Rift Rival', 'Shadow Rival'];
function addBot(i) {
  const pool = GIVEABLE.filter((n) => !CORES[n].fusion);
  const pick = (k) => { const l = Object.keys(COSMETICS).filter((id) => COSMETICS[id].slot === k); return l[(Math.random() * l.length) | 0]; };
  const b = { id: 'bot' + i, name: BOT_NAMES[i], bot: true, core: pool[(Math.random() * pool.length) | 0], hp: 100, kos: 0, scale: 1, muted: false, look: { hat: pick('hat'), back: pick('back'), suit: pick('suit') }, pos: new V3(), vel: new V3(), y: 0, vy: 0, side: i ? 1 : -1, turnAt: 0, shootAt: now() + 2.5 + i, punch: 0 };
  bots.set(b.id, b);
  botSpawn(b);
  makeAvatar(b);
  return b;
}
function dropBot(b) { removeAvatar(b); bots.delete(b.id); }
function botSpawn(b) {
  const a = rand(0, 6.28);
  b.pos.set(RIFT.x + Math.cos(a) * 12, 0, RIFT.z + Math.sin(a) * 12);
  b.hp = 100;
  b.down = 0;
  b.safeUntil = now() + 1.5;
  b.slow = 0;
}
function botHurt(b, d, slow) {
  if (b.down) return;
  b.hp -= d;
  if (slow) b.slow = now() + slow;
  if (b.hp > 0) return;
  b.hp = 0;
  b.down = now() + 4;
  burst(b.head, coreLook(b.core).color, 50, 7);
  sfx('boom');
  myKO(b.name, false);
}
function updateBots(dt, t) {
  const want = inRift && !riftPlayers().length ? 2 : 0;
  if (!want) { if (bots.size) for (const b of [...bots.values()]) dropBot(b); return; }
  for (let i = 0; i < want; i++) if (!bots.has('bot' + i)) addBot(i);
  const h = headWorld();
  const hurtable = t > me.deadUntil && t > (me.safeUntil || 0);
  for (const b of bots.values()) {
    if (b.down) { if (t > b.down) { botSpawn(b); b.av.st.ready = false; for (const s of ['left', 'right']) { b.av.arms[s].ready = false; b.av.legs[s].ready = false; } } else continue; }
    const dx = h.x - b.pos.x, dz = h.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
    if (t > b.turnAt) { b.turnAt = t + rand(1.2, 3); b.side = Math.random() < 0.5 ? -1 : 1; b.gap = rand(6, 13); if (b.y <= 0.01 && Math.random() < 0.4) b.vy = 6.5; }
    const go = d > b.gap + 2 ? 1 : d < b.gap - 2 ? -0.8 : 0;
    const want2 = new V3(dx / d * go - dz / d * b.side * 0.8, 0, dz / d * go + dx / d * b.side * 0.8).multiplyScalar(t < b.slow ? 1.4 : 3.4);
    b.vel.lerp(want2, Math.min(1, dt * 4));
    b.pos.addScaledVector(b.vel, dt);
    const c = Math.hypot(b.pos.x - RIFT.x, b.pos.z - RIFT.z);
    if (c > 30) { b.pos.x = RIFT.x + (b.pos.x - RIFT.x) * 30 / c; b.pos.z = RIFT.z + (b.pos.z - RIFT.z) * 30 / c; b.side = -b.side; }
    riftPush(b.pos, 0.4, b.y);
    b.vy -= 18 * dt;
    b.y = Math.max(0, b.y + b.vy * dt);
    if (b.y === 0) b.vy = Math.max(0, b.vy);
    b.safe = t < b.safeUntil;
    // aim and throw core shots (slow enough to dodge)
    const faceYaw = Math.atan2(-dx, -dz);
    b.headQ = new THREE.Quaternion().setFromAxisAngle(_Y, faceYaw);
    b.head = new V3(b.pos.x, riftGround(b.pos.x, b.pos.z) + b.y + 1.58, b.pos.z);
    b.rxT = t;
    if (hurtable && t > b.shootAt && d < 26) {
      b.shootAt = t + rand(1.1, 2.4);
      b.punch = t + 0.3;
      const from = b.head.clone().add(new V3(0.2, -0.3, -0.5).applyQuaternion(b.headQ));
      const to = h.clone().add(new V3(rand(-0.5, 0.5), -0.35 * me.scale + rand(-0.3, 0.3), rand(-0.5, 0.5)));
      spawnShot(from, to.sub(from), { color: coreLook(b.core).color, size: 1.3, speed: 17, mine: false, dmg: 0 });
      Object.assign(shots[shots.length - 1], { foe: b, foeDmg: 9 });
      sfx('shot');
    }
    const q = fistQuat(faceYaw);
    const reach = t < b.punch ? 1 : 0;
    const bob = Math.sin(t * 3 + b.turnAt) * 0.03;
    b.l = new V3(-0.17, -0.4 + bob, -0.3).applyQuaternion(b.headQ).add(b.head);
    b.r = new V3(0.17 - reach * 0.1, -0.4 - bob + reach * 0.08, -0.3 - reach * 0.28).applyQuaternion(b.headQ).add(b.head);
    b.lq = b.rq = q;
    b.fc = [0.9, 0.9, 0.7, 0.9, 0.9, 0.7];
  }
}

// ---------- every frame in (or near) the Rift
function riftPush(pos, rad, feetAbove) {
  for (const c of RIFT_COVER) {
    if (feetAbove > c.h - 0.2) continue;
    const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + rad;
    if (d < min && d > 1e-3) { pos.x += dx / d * (min - d); pos.z += dz / d * (min - d); }
  }
}
function riftBlocks(p) {
  for (const c of RIFT_COVER) if (p.y < c.h && Math.hypot(p.x - c.x, p.z - c.z) < c.r) return true;
  const g = riftGround(p.x, p.z);
  return g !== null && p.y < g - 0.1 && p.y > g - 1.5;
}
function claimPad(i, by) { // the host decides who got it
  const p = riftPads[i];
  if (!p || now() < p.readyAt) return;
  const m = { t: 'padGone', i, by, c: p.c };
  net.send(m);
  onPadGone(m);
}
function onPadGone(m) {
  const p = riftPads[m.i];
  if (!p) return;
  p.c = m.c | 0;
  if (m.by === net.myId) gainItem(padKind(m.i), 'Picked up');
  p.c++;
  p.readyAt = now() + PVP.padSecs;
  if (inRift) burst(new V3(p.x, riftPadMeshes[m.i].y, p.z), ITEMS[padKind(m.i)].color, 16, 3);
}
let riftTrackAt = 0;
function updateRift(dt, t) {
  checkRift();
  riftRoot.visible = inRift;
  for (const m of swirlMats) m.uniforms.time.value = t % 1000;
  if (fadeT > 0) { fadeT -= dt * 1.5; fadeMesh.material.opacity = clamp(fadeT, 0, 1); fadeMesh.visible = fadeT > 0; }
  const body = headWorld().add(new V3(0, -0.5 * me.scale, 0));
  const step = (p, r) => Math.hypot(body.x - p.x, body.z - p.z) < r;
  if (!inRift) {
    if (t > (me.portalCool || 0) && step(PORTAL, 1.05) && body.y < 5) { me.portalCool = t + 2; enterRift(); }
    if (step(WARDROBE, 1.5)) {
      if (!me.atWardrobe) { me.atWardrobe = true; menu('looks'); if (desktopMode) toggleDesktopMenu(true); toast('Wardrobe: pick your look on your wrist menu', 3); }
    } else if (!step(WARDROBE, 2.4)) me.atWardrobe = false;
    return;
  }
  if (t > (me.portalCool || 0) && RIFT_EXITS.some((p) => step(p, 1.15))) {
    if (t < (me.lastHurt || 0) + 3) { me.portalCool = t + 1; toast("Can't leave right after getting hit"); } else return leaveRift();
  }
  if (me.scale < 1.6) { const h = headWorld(); const q = h.clone(); riftPush(q, 0.35, rig.position.y); rig.position.x += q.x - h.x; rig.position.z += q.z - h.z; }
  for (const j of RIFT_JUMPS) if (step(j, 1.2) && me.grounded && t > (me.padJump || 0)) { me.padJump = t + 0.8; me.vy = 16; me.grounded = false; me.lastJump = t; sfx('jump'); buzzBoth(0.6, 120); }
  riftPads.forEach((p, i) => {
    const M = riftPadMeshes[i];
    const up = t >= p.readyAt;
    M.orb.visible = M.icon.sprite.visible = up;
    if (!up) return;
    const k = padKind(i);
    if (M.kind !== k) {
      M.kind = k;
      M.orb.material.color.set(ITEMS[k].color);
      M.orb.material.emissive.set(ITEMS[k].color);
      const c = M.icon.canvas.getContext('2d');
      c.clearRect(0, 0, 128, 128);
      c.font = '76px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#fff';
      c.fillText(ITEMS[k].e, 64, 70);
      M.icon.tex.needsUpdate = true;
    }
    M.orb.position.y = M.icon.sprite.position.y = M.y + Math.sin(t * 2 + i) * 0.08;
    if (step(p, 1.1 * Math.min(me.scale, 2)) && Math.abs(body.y - M.y) < 2.2 * me.scale && t > me.deadUntil && t > (me.padTry || 0)) {
      me.padTry = t + 0.4;
      if (net.isHost) claimPad(i, net.myId); else net.send({ t: 'pad', i });
    }
  });
  for (const s of riftSpin) s.m.scale.setScalar(0.85 + 0.2 * (0.5 + 0.5 * Math.sin(t * 5)));
  updateBots(dt, t);
  // health bars over everyone in the Rift
  for (const p of [...riftPlayers(), ...bots.values()]) {
    if (!p.av) continue;
    if (!p.bar) { p.bar = makeHpBar(0.8); p.av.g.add(p.bar.sprite); }
    const key = `${Math.ceil(p.hp)}${p.safe ? 's' : ''}`;
    if (p.barKey !== key) { p.barKey = key; drawHpBar(p.bar, clamp(p.hp / 100, 0, 1), p.safe ? '🛡' : ''); }
    p.bar.sprite.position.copy(p.av.tag.sprite.position).y += 0.14 * (p.scale || 1);
  }
  if (t > boardAt) { boardAt = t + 0.5; drawBoard(); }
  if (t > riftTrackAt) { riftTrackAt = t + 5; if (!me.core) toast('Get a core bundle (wrist > Shop) to fight with powers', 3); }
}

// ============================================================ boss proof: only Greyson can be the boss
// His code makes a secret key on his own device. When someone says they're the boss, every other game sends them a random
// number to sign; only that key can sign it. No valid signature = no crown, no Admin Core, no boss tools over the network.
const bytesToB64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64ToBytes = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const bossText = (n, who, asker) => new TextEncoder().encode(`eotf-boss|${n}|${who}|${asker}`);
const SIGN = { name: 'ECDSA', hash: 'SHA-256' };
const bossPub = () => (bossPub.k = bossPub.k || crypto.subtle.importKey('jwk', BOSS_PUB, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']));
const bossPriv = (d) => crypto.subtle.importKey('jwk', { ...BOSS_PUB, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
async function bossKeyFromCode(code) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('eotf-boss-v6'), iterations: 400000 }, base, 256));
  const n = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
  const d = (BigInt('0x' + [...bits].map((b) => b.toString(16).padStart(2, '0')).join('')) % (n - 1n)) + 1n;
  const hex = d.toString(16).padStart(64, '0');
  return bytesToB64(hex.match(/../g).map((h) => parseInt(h, 16)));
}
async function bossKeyWorks(d) {
  try {
    const msg = bossText('self', 'me', 'me');
    const sig = await crypto.subtle.sign(SIGN, await bossPriv(d), msg);
    return await crypto.subtle.verify(SIGN, await bossPub(), sig, msg);
  } catch (e) { return false; }
}
async function unlockBoss(code) {
  const d = await bossKeyFromCode(code);
  if (!(await bossKeyWorks(d))) return false;
  const b = readSave(SAVE_KEYS.boss) || { ...freshSave(), coins: 1000 };
  b.v = 6;
  b.bossKey = d;
  b.core = 'Admin Core';
  writeSave(SAVE_KEYS.boss, b);
  writeSave(SLOT_KEY, 'boss');
  return true;
}
function lockBoss() {
  persist();
  writeSave(SLOT_KEY, 'main');
  location.reload();
}
// a save that says "boss" but whose key doesn't really work gets nothing
if (me.admin) bossKeyWorks(save.bossKey).then((ok) => {
  if (ok) return;
  me.admin = false;
  me.unlimited = me.god = me.speedy = false;
  refreshCores();
  setHandColor();
  showAdminBadge();
});
function askBossProof(p) {
  const t = now();
  if (p.admin || (p.askAt && t < p.askAt + 6) || (p.asks || 0) > 5) return;
  p.askAt = t;
  p.asks = (p.asks || 0) + 1;
  p.nonce = bytesToB64(crypto.getRandomValues(new Uint8Array(18)));
  net.send({ t: 'bossAsk', to: p.id, n: p.nonce });
}
async function answerBossProof(m) {
  if (!me.admin || !save.bossKey || typeof m.n !== 'string' || m.n.length > 40) return;
  const sig = await crypto.subtle.sign(SIGN, await bossPriv(save.bossKey), bossText(m.n, net.myId, m.from));
  net.send({ t: 'bossSig', to: m.from, n: m.n, s: bytesToB64(sig) });
}
async function checkBossProof(m) {
  const p = net.players.get(m.from);
  if (!p || p.admin || !p.nonce || m.n !== p.nonce) return;
  p.nonce = '';
  let ok = false;
  try { ok = await crypto.subtle.verify(SIGN, await bossPub(), b64ToBytes(m.s), bossText(m.n, p.id, net.myId)); } catch (e) { /* not him */ }
  if (!ok || !net.players.has(p.id)) return;
  p.admin = true;
  if (p.av) addKingLook(p);
  kingEntrance(p.name);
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
  if (inRift && !fromDeath) {
    if (now() < (me.lastHurt || 0) + 5) return toast("Can't leave right after getting hit");
    return leaveRift();
  }
  const h = headWorld();
  rig.position.x += 0 - h.x + rand(-2, 2);
  rig.position.z += 4 - h.z;
  rig.position.y = 0;
  me.vy = 0;
  if (!fromDeath) toast('Back at the Shrine');
}

// ============================================================ remote players
// v5: a whole body - head, torso, shoulders, arms that bend at the elbow to reach their real hands, hands that
// point and curl the way theirs do, hips and legs that walk, crouch and tuck when they jump. Motion is smoothed
// and predicted a little ahead between network updates, so it moves fluidly instead of jumping.
function makeAvatar(p) {
  const g = new THREE.Group();
  const color = coreLook(p.core).color;
  const visorMat = glowMat(color);
  const suit = suitMat.clone();
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), skinMat);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), visorMat);
  visor.position.set(0, 0.02, -0.12);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), suit);
  helmet.rotation.x = 0.25;
  head.add(visor, helmet);
  const neck = new THREE.Mesh(limbGeo(0.05, 0.045), skinMat);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 4, 14), suit);
  const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), visorMat);
  emblem.position.set(0, 0.06, -0.11);
  emblem.scale.set(1, 1, 0.4);
  body.add(emblem);
  const hips = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), suit);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 24), visorMat);
  belt.rotation.x = Math.PI / 2;
  const arms = {};
  const legs = {};
  for (const side of ['left', 'right']) {
    const upper = new THREE.Mesh(limbGeo(0.047, 0.041), suit);
    const fore = new THREE.Mesh(limbGeo(0.041, 0.033), suit);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), suit);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), suit);
    const hand = makeHandModel(side, visorMat, false);
    g.add(upper, fore, elbow, shoulder, hand.g);
    arms[side] = { s: side === 'left' ? -1 : 1, upper, fore, elbow, shoulder, hand, el: new V3(), ready: false, pos: new V3(), q: new THREE.Quaternion(), curl: { i: 0.2, g: 0.25, t: 0.2 } };
    const thigh = new THREE.Mesh(limbGeo(0.068, 0.052), suit);
    const shin = new THREE.Mesh(limbGeo(0.052, 0.04), suit);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), suit);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.22), bootMat);
    g.add(thigh, shin, knee, foot);
    legs[side] = { s: side === 'left' ? -1 : 1, thigh, shin, knee, foot, kn: new V3(), ready: false, ft: new V3() };
  }
  // the old glowing hand orbs live on as the gems on the back of each hand
  const hl = arms.left.hand.gem;
  const hr = arms.right.hand.gem;
  const tag = makeTextSprite(0.9, 0.16);
  tag.sprite.visible = true;
  drawTextSprite(tag, p.name, '#ffffff', 'rgba(20,10,50,0.7)');
  scene.add(g);
  g.add(head, neck, body, hips, belt, tag.sprite);
  p.av = { suit, cos: { hat: null, face: null, back: null }, g, head, visor, body, hips, belt, neck, arms, legs, hl, hr, tag, st: { ready: false, bodyYaw: 0, vel: new V3(), lastHead: new V3(), phase: 0, hf: 1.6, air: 0 } };
  suit.color.set(SUIT_COLOR);
  applyAvatarLook(p);
}
const _aq = new THREE.Quaternion();
const _ae = new THREE.Euler();
const _hp = new V3();
function predicted(p, base, vel, out) {
  const age = Math.min(0.12, now() - (p.rxT || 0));
  out.copy(base);
  if (vel) out.addScaledVector(vel, age);
  return out;
}
function* everyBody() {
  yield* net.players.values();
  yield* bots.values();
  if (model && model.av.g.visible) yield model;
}
function updateAvatars(dt) {
  const t = now();
  for (const p of everyBody()) {
    if (!p.av || !p.head) continue;
    if (!p.model) {
      p.av.g.visible = !p.down && (p.head.z > RIFT_EDGE) === inRift; // only draw people in the same world as me
      if (!p.av.g.visible) { if (p.av.pet) p.av.pet.visible = false; continue; }
      if (p.bar) p.bar.sprite.visible = inRift;
    }
    const av = p.av;
    const st = av.st;
    const S = p.scale || 1;
    const k = 1 - Math.exp(-dt * 16);
    // head: smoothed toward where it should be right now
    predicted(p, p.head, p.headV, _hp);
    if (!st.ready) { av.head.position.copy(_hp); if (p.headQ) av.head.quaternion.copy(p.headQ); }
    else av.head.position.lerp(_hp, k);
    if (p.headQ) av.head.quaternion.slerp(p.headQ, k);
    av.head.scale.setScalar(S);
    const H = av.head.position;
    // how tall they really stand (eye height off the ground), so a kid's avatar is kid-sized
    const gnd = groundAt(H.x, H.z);
    const floor = gnd === null ? -1e3 : gnd;
    const eye = H.y - floor;
    // (eye height at normal size, remembered as the tallest they've stood; Titan form scales it up)
    if (!st.ready) st.hf = gnd !== null ? clamp(eye / S, 0.9, 2.1) : 1.6;
    else if (gnd !== null && st.air < 0.1) {
      // grow only a little at a time (a jump is not them getting taller); shrink very slowly (a crouch isn't either)
      const diff = eye / S - st.hf;
      if (diff > 0 && diff < 0.2) st.hf += Math.min(diff, dt * 0.3);
      else if (diff < 0) st.hf += Math.max(diff, -dt * 0.01);
      st.hf = clamp(st.hf, 0.9, 2.1);
    }
    const P = clamp(st.hf / 1.6, 0.6, 1.3) * S;
    // body turns with the head, but lags like a real body (faster when walking)
    _ae.setFromQuaternion(av.head.quaternion, 'YXZ');
    const headYaw = _ae.y;
    st.vel.lerp(_hp.subVectors(H, st.ready ? st.lastHead : H).divideScalar(Math.max(dt, 1e-3)), Math.min(1, dt * 8));
    st.lastHead.copy(H);
    const sp = Math.hypot(st.vel.x, st.vel.z);
    if (!st.ready) st.bodyYaw = headYaw;
    let dy = Math.atan2(Math.sin(headYaw - st.bodyYaw), Math.cos(headYaw - st.bodyYaw));
    if (Math.abs(dy) > 0.75) { st.bodyYaw += dy - Math.sign(dy) * 0.75; dy = Math.sign(dy) * 0.75; }
    st.bodyYaw += dy * Math.min(1, dt * (sp > 0.4 ? 6 : 2));
    _aq.setFromAxisAngle(_Y, st.bodyYaw);
    // spine: neck -> chest -> hips
    const neckTop = H.clone().add(new V3(0, -0.1 * P, 0.03 * P).applyQuaternion(_aq));
    const chest = H.clone().add(new V3(0, -0.4 * P, 0.06 * P).applyQuaternion(_aq));
    const hip = H.clone().add(new V3(0, -0.72 * P, 0.07 * P).applyQuaternion(_aq));
    placeLimb(av.neck, chest.clone().add(new V3(0, 0.16 * P, 0)), neckTop, P);
    av.body.position.copy(chest);
    av.body.quaternion.copy(_aq);
    av.body.scale.set(1.15 * P, P, 0.75 * P);
    av.hips.position.copy(hip);
    av.hips.quaternion.copy(_aq);
    av.hips.scale.set(0.16 * P, 0.1 * P, 0.12 * P);
    av.belt.position.copy(hip).y += 0.06 * P;
    av.belt.scale.set(1.05 * P, 0.75 * P, P);
    // arms reach the real hands
    for (const side of ['left', 'right']) {
      const A = av.arms[side];
      const raw = side === 'left' ? p.l : p.r;
      const vel = side === 'left' ? p.lV : p.rV;
      const rq = side === 'left' ? p.lq : p.rq;
      if (raw) {
        predicted(p, raw, vel, _hp);
        if (!A.ready) A.pos.copy(_hp); else A.pos.lerp(_hp, 1 - Math.exp(-dt * 20));
      }
      if (rq) { if (!A.ready) A.q.copy(rq); else A.q.slerp(rq, 1 - Math.exp(-dt * 18)); }
      const shoulder = chest.clone().add(new V3(A.s * 0.19 * P, 0.15 * P, 0).applyQuaternion(_aq));
      const wrist = new V3(0, ARM.wrist * S, 0).applyQuaternion(A.q).add(A.pos);
      const pole = new V3(A.s * 0.3, -1, 0.85).applyQuaternion(_aq);
      const el = solveJoint(shoulder, wrist, ARM.upper * P, ARM.fore * P, pole, new V3());
      if (!A.ready) A.el.copy(el); else A.el.lerp(el, 1 - Math.exp(-dt * 25));
      A.ready = true;
      placeLimb(A.upper, shoulder, A.el, P);
      placeLimb(A.fore, A.el, wrist, P);
      A.elbow.position.copy(A.el);
      A.elbow.scale.setScalar(P);
      A.shoulder.position.copy(shoulder);
      A.shoulder.scale.setScalar(P);
      A.hand.g.position.copy(A.pos);
      A.hand.g.quaternion.copy(A.q);
      A.hand.g.scale.setScalar(S);
      const fc = p.fc;
      if (fc) {
        const o = side === 'left' ? 0 : 3;
        A.curl.i += (fc[o] - A.curl.i) * Math.min(1, dt * 14);
        A.curl.g += (fc[o + 1] - A.curl.g) * Math.min(1, dt * 14);
        A.curl.t += (fc[o + 2] - A.curl.t) * Math.min(1, dt * 14);
      }
      setCurl(A.hand, A.curl.i, A.curl.g, A.curl.t);
    }
    // legs: walk when they move, crouch when they duck, tuck up when they jump or fly
    const legLen = 0.86 * P;
    const hipToFloor = hip.y - floor;
    const airborne = hipToFloor > legLen * 1.08 || !!p.form && (S <= 1.2) && hipToFloor > legLen;
    st.air += ((airborne ? 1 : 0) - st.air) * Math.min(1, dt * 8);
    const walking = sp > 0.35 && st.air < 0.5;
    if (walking) st.phase += dt * Math.min(9, 2.2 + sp * 2.2) / Math.sqrt(P);
    const dir = sp > 0.05 ? new V3(st.vel.x / sp, 0, st.vel.z / sp) : new V3(0, 0, -1).applyQuaternion(_aq);
    const stride = clamp(sp * 0.13, 0, 0.3) * P;
    for (const side of ['left', 'right']) {
      const L = av.legs[side];
      const hipJ = hip.clone().add(new V3(L.s * 0.1 * P, -0.04 * P, 0).applyQuaternion(_aq));
      const ph = st.phase + (L.s > 0 ? Math.PI : 0);
      const foot = hipJ.clone();
      foot.y = Math.max(floor, hipJ.y - legLen * 0.995);
      if (walking) {
        foot.addScaledVector(dir, Math.sin(ph) * stride);
        foot.y = floor + Math.max(0, Math.cos(ph)) * 0.11 * P * Math.min(1, sp / 1.5);
      }
      // in the air: knees come up
      const tuck = st.air;
      foot.y = THREE.MathUtils.lerp(foot.y, hipJ.y - legLen * 0.6, tuck);
      foot.addScaledVector(new V3(0, 0, 1).applyQuaternion(_aq), tuck * 0.12 * P);
      if (!L.ready) L.ft.copy(foot); else L.ft.lerp(foot, 1 - Math.exp(-dt * 24));
      const pole = new V3(0, 0, -1).applyQuaternion(_aq).add(new V3(L.s * 0.15, 0, 0).applyQuaternion(_aq));
      const kn = solveJoint(hipJ, L.ft, 0.44 * P, 0.43 * P, pole, new V3());
      if (!L.ready) L.kn.copy(kn); else L.kn.lerp(kn, 1 - Math.exp(-dt * 30));
      L.ready = true;
      placeLimb(L.thigh, hipJ, L.kn, P);
      placeLimb(L.shin, L.kn, L.ft, P);
      L.knee.position.copy(L.kn);
      L.knee.scale.setScalar(P);
      L.foot.position.copy(L.ft).add(new V3(0, 0.025 * P, -0.05 * P).applyQuaternion(_aq));
      L.foot.quaternion.copy(_aq);
      L.foot.scale.setScalar(P);
    }
    st.ready = true;
    av.tag.sprite.position.set(H.x, H.y + 0.35 * S, H.z);
    const col = coreLook(p.core).color;
    if (!p.model && !p.bot) {
      if (!av.pet || av.pet.userData.color !== col) { if (av.pet) scene.remove(av.pet); av.pet = makePet(col); }
      petFollow(av.pet, H, headYaw, 1, t, S > 1.2 || !!p.form);
    }
    animateLook(p, t, dt);
    updateKingLook(p, t, dt);
  }
}
function removeAvatar(p) {
  if (p.av) { scene.remove(p.av.g); if (p.av.pet) scene.remove(p.av.pet); }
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
      // (only a player id in 'to' makes a message private; meteors and leaps keep a landing spot in 'to')
      const priv = typeof msg.to === 'string';
      for (const c of this.conns.values()) if (c.open && (!priv || msg.to === c.peer || msg.relay)) c.send(msg);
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
    msg.from = conn.peer; // nobody can pretend to be someone else
    if (typeof msg.to === 'string' && msg.to !== net.myId) {
      const c = net.conns.get(msg.to);
      if (c && c.open) c.send(msg);
      return;
    }
    if (!msg.to && ['state', 'shot', 'fx', 'pfx', 'ifx', 'ko', 'pvpwin'].includes(msg.t)) {
      for (const c of net.conns.values()) if (c !== conn && c.open) c.send(msg);
    }
  }
  switch (msg.t) {
    case 'hello': {
      if (!net.isHost) return;
      if (net.conns.size > MAX_PLAYERS - 1) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 300); return; }
      const roster = [{ id: net.myId, name: me.name }, ...[...net.players.values()].map((p) => ({ id: p.id, name: p.name }))];
      conn.send({ t: 'welcome', roster, voice: net.voice, time: ev.k === 'night' && ev.prevTime ? ev.prevTime : timeName, enemies: [...enemies.values()].map(packEnemyFull), ev: ev.k && now() < ev.until ? { k: ev.k, left: Math.round(ev.until - now()) } : null });
      addPlayer(conn.peer, msg.name);
      for (const c of net.conns.values()) if (c !== conn && c.open) c.send({ t: 'joined', id: conn.peer, name: msg.name });
      toast(`${msg.name} joined`);
      break;
    }
    case 'welcome':
      for (const r of msg.roster) addPlayer(r.id, r.name);
      for (const e of msg.enemies) addEnemy({ ...e, hx: e.x, hz: e.z, nextThrow: 0, nextSlam: 0 });
      setTime(msg.time || 'day');
      if (msg.ev) startEvent(msg.ev.k, msg.ev.left);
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
      {
        // velocities between updates, so their body can be drawn a little ahead (smooth, not jumpy)
        const tn = now();
        const gap = tn - (p.rxT || 0);
        const nh = new V3(msg.h[0], msg.h[1], msg.h[2]);
        const nl = new V3(...msg.l);
        const nr = new V3(...msg.r);
        const vel = (oldV, nv) => (oldV && gap > 0.02 && gap < 0.5 ? nv.clone().sub(oldV).divideScalar(gap).clampLength(0, 12) : new V3());
        p.headV = vel(p.head, nh);
        p.lV = vel(p.l, nl);
        p.rV = vel(p.r, nr);
        p.rxT = tn;
        p.head = nh;
        p.l = nl;
        p.r = nr;
      }
      p.headQ = new THREE.Quaternion(msg.h[3], msg.h[4], msg.h[5], msg.h[6]);
      if (msg.lq) p.lq = new THREE.Quaternion(...msg.lq).normalize();
      if (msg.rq) p.rq = new THREE.Quaternion(...msg.rq).normalize();
      if (Array.isArray(msg.fc) && msg.fc.length === 6) p.fc = msg.fc.map((x) => clamp(+x || 0, 0, 1));
      p.scale = msg.s;
      if (Array.isArray(msg.o)) p.things = msg.o.filter((x) => typeof x === 'string').slice(0, 60);
      if (msg.lk && typeof msg.lk === 'object') { p.look = cleanLook(msg.lk); applyAvatarLook(p); }
      p.hp = clamp(+msg.hp || 0, 0, 100);
      p.kos = msg.ko | 0;
      p.safe = !!msg.sf;
      p.rxT = now();
      if (msg.a) askBossProof(p);
      if (msg.c && CORES[msg.c] && CORES[msg.c].admin && !p.admin) msg.c = ''; // only the real boss has the Admin Core
      if ((msg.f || '') !== (p.form || '')) {
        p.form = msg.f || '';
        if (p.av && !p.admin) drawTextSprite(p.av.tag, p.form ? `${p.name} · ${p.form}` : p.name, '#ffffff', 'rgba(20,10,50,0.7)');
      }
      if (p.core !== msg.c) {
        p.core = msg.c;
        const col = coreLook(p.core).color;
        p.av.visor.material.color.set(col);
        p.av.visor.material.emissive.set(col);
        p.av.hl.material = p.av.visor.material;
        p.av.hr.material = p.av.visor.material;
      }
      break;
    }
    case 'shot': fireShot(new V3(...msg.o), new V3(...msg.d), msg.c, false, 0); break;
    case 'pfx': if (CORES[msg.c] && (!CORES[msg.c].admin || senderIsAdmin(msg.from))) doPower(msg.id, CORES[msg.c], msg.c, new V3(...msg.o), new V3(...msg.d), msg.s || 1, false, msg.f ? new V3(...msg.f) : null); break;
    case 'event': startEvent(msg.k, msg.secs); break;
    case 'adminEvent': if (net.isHost && senderIsAdmin(msg.from)) adminEvent(); break;
    case 'bossAsk': answerBossProof(msg); break;
    case 'bossSig': checkBossProof(msg); break;
    case 'ifx': if (THROW[msg.k]) launchThrow(msg.k, new V3(...msg.o), new V3(...msg.d), clamp(+msg.s || 1, 1, 6), false); break;
    case 'pvp': onPvpHit(msg); break;
    case 'ko': onKO(msg); break;
    case 'pvpwin': onPvpWin(msg); break;
    case 'pad': if (net.isHost) claimPad(msg.i | 0, msg.from); break;
    case 'padGone': onPadGone(msg); break;
    case 'fx':
      if (msg.k === 'ring') ring(new V3(...msg.at), coreLook(msg.c).color, msg.r);
      else burst(new V3(...msg.at), coreLook(msg.c).color, 14, 3);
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
    case 'mact': onMobAct(msg); break;
    case 'mslam': onMobSlam(msg); break;
    case 'ultgo': runUlt(msg); break;
    case 'strikes': runStrikes(msg); break;
    case 'adminRaid': if (net.isHost && senderIsAdmin(msg.from)) adminStartRaid(); break;
    case 'time': setTime(msg.v); break;
    case 'adminSpawn': if (net.isHost && senderIsAdmin(msg.from) && BOSSES[msg.k]) spawnBoss(msg.k, msg.x, msg.z, { summoned: true, rise: true }); break;
    case 'adminClear': if (net.isHost && senderIsAdmin(msg.from)) clearSummoned(); break;
    case 'adminTime': if (net.isHost && senderIsAdmin(msg.from)) { setTime(msg.v); net.send({ t: 'time', v: msg.v }); } break;
    case 'give': {
      // only Greyson can give bundles away, and only whole bundles
      const b = BUNDLES.find((x) => x.id === msg.b);
      if (b && senderIsAdmin(msg.from)) {
        const first = !me.core;
        addBundle(b.id);
        if (first) me.core = b.cores[0];
        toast(`🎁 ${msg.fromName || 'The Boss'} gave you the ${b.name}!`, 4);
        sfx('coin');
        drawWrist();
      }
      break;
    }
    case 'tradeOffer':
      if (typeof msg.give === 'string' && typeof msg.want === 'string' && thingName(msg.give) && thingName(msg.want)) {
        menu('tradeAsk', msg);
        toast(`Trade from ${msg.fromName}`, 4);
        buzz('left', 0.6, 150);
        if (!renderer.xr.isPresenting) toggleDesktopMenu(true);
      }
      break;
    case 'tradeReply': onTradeReply(msg); break;
  }
}
function cleanLook(l) {
  const out = {};
  for (const k of Object.keys(SLOTS)) if (typeof l[k] === 'string' && COSMETICS[l[k]] && COSMETICS[l[k]].slot === k) out[k] = l[k];
  return out;
}
function senderIsAdmin(id) {
  const p = net.players.get(id);
  return !!(p && p.admin);
}
function addPlayer(id, name) {
  if (id === net.myId) return null;
  let p = net.players.get(id);
  if (p) return p;
  p = { id, name: name || 'Player', core: '', things: [], look: {}, hp: 100, kos: 0, muted: false };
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
  spawnMobs();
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
  spawnMobs();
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
  const yq = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), rig.rotation.y);
  const l = hand('left', h.clone().add(new V3(-0.22, -0.62, -0.12).multiplyScalar(me.scale).applyQuaternion(yq)));
  const r = hand('right', h.clone().add(new V3(0.22, -0.62, -0.12).multiplyScalar(me.scale).applyQuaternion(yq)));
  const f = (v) => +v.toFixed(3);
  const lp = myHandPose('left');
  const rp = myHandPose('right');
  const qa = (q) => [f(q.x), f(q.y), f(q.z), f(q.w)];
  const c2 = (v) => Math.round(v * 100) / 100;
  const form = now() < me.titanUntil ? coreInfo().titan.name : now() < me.creatureUntil ? coreInfo().creature : '';
  // what you own and wear changes rarely, so it only goes out once a second
  let slow = {};
  if (me.sendThings || now() > (me.thingsAt || 0)) { me.thingsAt = now() + 1; me.sendThings = false; slow = { o: myThings(), lk: save.look }; }
  net.send({ t: 'state', n: me.name, c: me.core, s: me.scale, a: me.admin, f: form, hp: Math.round(me.hp), ko: me.kos || 0, sf: inRift && now() < (me.safeUntil || 0) ? 1 : 0, ...slow, h: [f(h.x), f(h.y), f(h.z), f(q.x), f(q.y), f(q.z), f(q.w)], l: [f(l.x), f(l.y), f(l.z)], r: [f(r.x), f(r.y), f(r.z)], lq: qa(lp.q), rq: qa(rp.q), fc: [c2(lp.c.i), c2(lp.c.g), c2(lp.c.t), c2(rp.c.i), c2(rp.c.g), c2(rp.c.t)] });
}

// ============================================================ VR body controls: gestures, arm run, flapping, buttons
const G = { titanSince: 0, lastPunch: { left: 0, right: 0 }, lastBig: 0, lastGesture: 0, gaps: [], swing: 0, snapReady: true, hvy: 0 };
const running0 = () => now() < (G.runUntil || 0) || G.swing > 0.3; // arm-running bobs the head: don't count that as a hop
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
        if (edge(3)) tryJump(); // thumbstick click = jump
        // right hand down at your hip + squeeze = use the item on your belt
        if (side === 'right' && edge(1) && t > (G.runUntil || 0) && h.grip.position.y < camera.position.y - 0.55) { useItem(save.quick); buzz('right', 0.5, 60); }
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
  // hop for real = jump (your head goes up fast while you're on the ground)
  const hy = camera.position.y;
  if (G.lastHy !== undefined) G.hvy += ((hy - G.lastHy) / Math.max(dt, 1e-3) - G.hvy) * Math.min(1, dt * 25);
  G.lastHy = hy;
  if (save.hop !== false && G.hvy > TUNE.hopSpeed && me.grounded && !running0()) tryJump();
  // gestures (work with controllers or bare hands)
  // swinging both arms in opposite directions = running, not punching (Greyson's note)
  // (a clap moves the hands sideways toward each other, so sideways motion never counts as running)
  const swingy = (h) => Math.abs(h.vel.y) + Math.abs(h.vel.z) > 1.6 * Math.abs(h.vel.x);
  if (L && R && L.last && R.last && L.vel.length() > TUNE.swingStart * 0.7 && R.vel.length() > TUNE.swingStart * 0.7 && swingy(L) && swingy(R) && (L.vel.z * R.vel.z < 0 || L.vel.y * R.vel.y < 0)) G.runUntil = t + 0.6;
  const running = t < (G.runUntil || 0);
  if (L && R && L.last && R.last && me.handPowers && !running) {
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
  if (L && R && L.last && R.last && me.armRun && (running || t - G.lastGesture > 0.4)) {
    const both = Math.min(L.vel.length(), R.vel.length());
    if (both > TUNE.swingStart) swingTarget = clamp((both - TUNE.swingStart) / (TUNE.swingFull - TUNE.swingStart), 0.25, 1);
  }
  G.swing += (swingTarget - G.swing) * clamp(dt * 8, 0, 1);
  const f = forwardFlat();
  const right = new V3(-f.z, 0, f.x);
  const speed = TUNE.walkSpeed * speedMul() * me.scale;
  const stick = new V3().addScaledVector(right, moveX).addScaledVector(f, -moveZ);
  if (stick.length() > 0.15) moveRig(stick.multiplyScalar(speed * dt));
  else if (G.swing > 0.05) moveRig(f.multiplyScalar(G.swing * speed * (me.admin ? TUNE.armRunBoss : TUNE.armRunBoost) * dt));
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
  if (e.code === 'KeyQ' && !e.repeat) useItem(save.quick);
  if (e.code === 'KeyT') startTitan();
  if (e.code === 'KeyZ') startCreature();
  if (e.code === 'KeyM' && net.mode === 'friends') setMic(!me.mic);
  if (e.code === 'KeyH') teleportHome();
  if (e.code === 'Space' && !e.repeat && me.creatureUntil <= now()) tryJump();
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
  const speed = TUNE.walkSpeed * speedMul() * me.scale * (keys.ShiftLeft ? 1.6 : 1);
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
  const wantScale = t < me.titanUntil ? titanSize() : 1;
  me.scale += (wantScale - me.scale) * clamp(dt * 3, 0, 1);
  if (Math.abs(me.scale - wantScale) < 0.01) me.scale = wantScale;
  rig.scale.setScalar(me.scale);
  me.flying = t < me.creatureUntil;
  // gravity and ground
  const h = headWorld();
  const g = groundAt(h.x, h.z);
  const deep = h.z > RIFT_EDGE ? 2.8 : 1.5; // dashing into the hill in the Rift puts you on top of it, not through it
  if (me.flying) {
    me.vy *= 0.92;
    rig.position.y = Math.max(g === null ? -30 : g, rig.position.y + me.vy * dt);
    me.grounded = false;
  } else if (g !== null && me.vy <= 0 && rig.position.y <= g + 0.05 && rig.position.y > g - deep) {
    rig.position.y = g;
    me.vy = 0;
    me.grounded = true;
  } else {
    me.vy -= 18 * dt;
    rig.position.y += me.vy * dt;
    me.grounded = false;
    if (g !== null && rig.position.y < g && rig.position.y > g - deep) {
      if (me.vy < -5) buzzBoth(Math.min(0.6, -me.vy * 0.05), 50); // landing thump
      rig.position.y = g;
      me.vy = 0;
      me.grounded = true;
    }
  }
  if (rig.position.y < -25 && inRift) {
    if (me.lastHitBy && t < me.lastHitBy.t + 8) riftKO();
    else { riftSpawn(); flashFade(0x8a3dff); toast('You fell off! Back in the arena'); }
  } else if (rig.position.y < -25) {
    hurt(20);
    teleportHome(true);
    toast('You fell! Back to the Shrine');
  }
  // wisps touching you hurt
  const body = headWorld().add(new V3(0, -0.5 * me.scale, 0));
  for (const e of enemies.values()) {
    if (e.alive && e.kind === 'wisp' && e.mesh.position.distanceTo(body) < 1.0 + 0.3 * me.scale) hurt(14 * dt);
    if (e.alive && e.kind === 'mob') {
      const hs = mobHitSphere(e);
      if (hs.c.distanceTo(body) < hs.r + 0.4 + 0.3 * me.scale) hurt(MOBS[e.type].dps * dt);
    }
  }
  // altar: touch the orb (or walk into it) to roll
  if (altarOrb.position.distanceTo(body) < 1.4 || (hands.right && hands.right.grip.getWorldPosition(new V3()).distanceTo(altarOrb.position) < 0.45)) {
    if (!me.altarCool || t > me.altarCool) {
      me.altarCool = t + 2;
      if (!me.core) {
        menu('bundle', { id: 'starter' });
        if (desktopMode) toggleDesktopMenu(true);
        toast('Get the Starter Bundle first: it has 3 cores!', 4);
      } else roll();
    }
  }
  if (t > (me.regenAt || 0)) {
    me.regenAt = t + 1;
    if (me.hp < me.maxHp) me.hp = Math.min(me.maxHp, me.hp + 2);
    titanPassive();
  }
  // where I was (for Recall)
  if (!me.histAt || t > me.histAt) {
    me.histAt = t + 0.25;
    const f = feetWorld();
    me.history.unshift({ t, x: f.x, y: f.y, z: f.z });
    if (me.history.length > 40) me.history.pop();
  }
  updateRift(dt, t);
  if (inRift) return;
  checkTradeTable(t, body);
  // Fusion Altar: touch it (or walk into it) to open the fusion menu
  const fo = fusionOrb.position.clone().setY(1.5);
  if (fo.distanceTo(body) < 1.4 || (hands.right && hands.right.grip.getWorldPosition(new V3()).distanceTo(fo) < 0.6)) {
    if (!me.fuseCool || t > me.fuseCool) {
      me.fuseCool = t + 3;
      menu('bundles', { p: 0 });
      if (desktopMode) toggleDesktopMenu(true);
      toast('Pick a core bundle on your wrist menu', 3);
    }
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
  $('hud').innerHTML = `${msg}<b>${me.core || 'No core yet'}</b> ${me.admin ? '👑' : ''} · ❤ ${Math.round(me.hp)} ${me.shieldHp > 0 ? ' 🛡 ' + Math.ceil(me.shieldHp) : ''} · 🪙 ${me.coins}${save.quick ? ` · Q: ${ITEMS[save.quick].e} ×${me.items[save.quick] || 0}` : ''}<br>${inRift ? `⚔ Rift Realm ${me.kos || 0}/${PVP.winAt} KOs · ` : ''}${where} · ${net.players.size + 1} playing · Tab = menu`;
  if (desktopMenuOpen) drawDesktopMenu();
}
let frozen = false; // (tests only)
function loop() {
  const t = now();
  const dt = Math.min(0.05, t - lastT);
  lastT = t;
  if (started) {
    if (renderer.xr.isPresenting) updateVR(dt);
    else if (desktopMode) updateDesktop(dt);
    physics(dt);
    updateMyArms(dt);
    if (net.isHost) { hostUpdateEnemies(dt); hostSendEnemies(); hostEvents(now()); }
    updateEnemyVisuals(dt);
    updateShots(dt);
    updateMeteors();
    updateHazards(dt);
    updateEvents(dt, now());
    updateMyPet(now());
    updateMyKing(now(), dt);
    updateMyTrail(now());
    updateModel(now());
    updateFusionOrb(now());
    playCoins(now());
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
  const hw = headWorld();
  updateNature(t, dt, hw);
  sky.position.copy(hw);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(() => { if (!frozen) loop(); });
applyGfx();
setTime('day');
setHandColor();
applyMyLook();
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
function showAdminBadge() {
  $('adminBadge').style.display = me.admin ? 'block' : 'none';
  $('adminRow').style.display = me.admin ? 'none' : 'flex';
}
$('btnLock').onclick = () => lockBoss();
$('btnAdmin').onclick = async () => {
  const code = $('adminInput').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code) return;
  setStatus('Checking...');
  if (await unlockBoss(code)) {
    setStatus('👑 Welcome back, Greyson!');
    setTimeout(() => location.reload(), 700);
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
  arrive();
};
$('btnScreen').onclick = () => {
  ac();
  desktopMode = true;
  $('menu').style.display = 'none';
  $('hud').style.display = 'block';
  $('cross').style.display = 'block';
  try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) {}
  toast('Click to look around. Tab = menu', 3);
  arrive();
};
function arrive() {
  if (me.arrived) return;
  me.arrived = true;
  if (me.admin) kingEntrance(me.name);
  if (!me.core) setTimeout(() => toast(`Welcome! You have ${me.coins} coins: open the Shop and get the Starter Bundle`, 8), 3200);
  checkCollector();
  if (chestReady()) setTimeout(() => toast('🎁 Your daily chest is ready (wrist > Book)', 4), 4000);
}
// for automated tests
window.__eotf = { _h: hurt, applyMyLook, onMessage, tryJump, fpArm, updateMyArms, onMobAct, mobArc, addPlayer, gfx, applyGfx, MOBS, activePowers, tradeTable, G, BUNDLES, CORES, POWERS, castPower, doPower, quest, save, ev, startEvent, adminEvent, travelTo, PLACES, openChest, kingEntrance, ITEMS, COSMETICS, PVP, RIFT, PORTAL, WARDROBE, bots, useItem, buyItem, buyBundle, buyLook, wearLook, hasBundle, equip, enterRift, leaveRift, hitFoe, updateRift, riftPads, unlockBoss, lockBoss, sendTrade, answerTrade, adminGive, freeze: (v) => { frozen = v; }, step: loop, get inRift() { return inRift; }, aim: (x, y, z) => { const h = headWorld(); const dx = x - h.x; const dz = z - h.z; yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(y - h.y, Math.hypot(dx, dz)); }, BOSSES, spawnBoss, raid, music, onBossFx, hitEnemy, damageEnemy, scene, banner, hazards, adminSpawnBoss, adminStartRaid, renderer, me, net, enemies, hands, TUNE, power1, power3, startTitan, startCreature, roll, menu, wrist, pressAt, groundAt, rig, camera, setTime };
