// main.mjs — EMBERWAKE's watch: the game state, the day/night cycle, the four
// stats, input, combat, building, the scripted days, and the ?shot= staging hook.
// Every other module owns one job; this one keeps the island's clock and conscience.

import { mulberry32, groundHeight, zoneAt, inShallows, scatterNodes, PROPS } from './world.mjs';
import { RECIPES, LESSONS, RAW_FOOD, COOKED_FOOD, canAfford, payCost } from './crafting.mjs';
import { planWeather, DAY_SCRIPT, WEATHERS } from './weather.mjs';
import { makeFire, burnFire, lightRadius, warmthAt } from './fire.mjs';
import { STRUCTURES, makeStructure, shelterAt } from './building.mjs';
import { CREATURES, makeCreature, daySpawns, nightSpawns, updateCreature } from './creatures.mjs';
import { swingNode, fishOnce, CRATE_LOOT, CRATE_TEXT } from './gathering.mjs';
import { Renderer } from './render.mjs';
import { SoundBank } from './audio.mjs';
import * as HUD from './hud.mjs';
import * as Screens from './screens.mjs';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 112358);
const rnd = mulberry32(SEED);

const PHASES = [['dawn', 6], ['day', 70], ['dusk', 6], ['night', 48]];
const phaseLen = (name, day) => (name === 'night' && day === 7 ? 72 : (PHASES.find((p) => p[0] === name) || [])[1] || 10);

const G = {
  state: 'title',
  day: 1, phase: 'dawn', phaseT: 0, phaseName: 'DAWN', phaseFrac: 0, cycleFrac: 0,
  weather: 'CLEAR', nextWeather: 'CLEAR', weatherPlan: { day: 'CLEAR', night: 'CLEAR' },
  stats: { health: 100, hunger: 88, warmth: 92, stamina: 100 },
  inv: {}, kitchen: {}, kits: {},
  tools: { axe: false, pick: false, spear: false, bow: false, torch: false, rod: false },
  perks: new Set(),
  player: { x: PROPS.campStart.x, z: PROPS.campStart.z, y: 0, heading: -Math.PI / 2, walkPhase: 0, moving: false, attackT: 0, rollT: 0, toolVisual: 'hand' },
  nodes: [], creatures: [], structures: [], fires: [], arrows: [],
  hotbarSel: 0, buildSel: 'campfire', buildRot: 0, buildMode: false,
  aim: { x: 0, z: 0 }, mouse: { x: 0, y: 0 },
  nightStats: { gathered: 0, built: 0, turned: 0, damage: 0 },
  runStats: { gathered: 0, built: 0, kills: 0, crafted: 0 },
  oilRevealed: false, oilTaken: false, lampLit: false,
  crate: null, zone: null, stingCd: 0, fishCd: 0, swingCd: 0, turnedMark: new Map(),
  cameraOverride: null, staging: null, elapsed: 0,
};
G.player.y = groundHeight(G.player.x, G.player.z);
G.bestMeal = function () {
  let best = null, val = 0;
  for (const [id, heal] of Object.entries(COOKED_FOOD)) if ((G.kitchen[id] || 0) > 0 && heal > val) { best = id; val = heal; }
  if (best) return best;
  for (const [id, heal] of Object.entries(RAW_FOOD)) if ((G.inv[id] || 0) > 0 && heal > val) { best = id; val = heal; }
  return best;
};
G.nearBench = function () { return G.structures.some((s) => s.kind === 'workbench' && Math.hypot(s.x - G.player.x, s.z - G.player.z) < 5.5); };
G.nearFire = function () { return G.fires.some((f) => f.lit && Math.hypot(f.x - G.player.x, f.z - G.player.z) < 5.5); };
Object.defineProperty(G, 'torchLit', { get() { return G.tools.torch && (G.phase === 'night' || G.phase === 'dusk' || (zoneAt(G.player.x, G.player.z) || {}).id === 'caves' || G.hotbarSel === 4); } });

const renderer = new Renderer($('scene'));
if (params.get('lowfx')) renderer.lowFx();
renderer.buildStatic();
G.nodes = scatterNodes(SEED);
renderer.setNodes(G.nodes);
const sound = new SoundBank();
const popups = new HUD.Popups();
HUD.buildHotbar();
let best = 0;
try { best = Number(localStorage.getItem('emberwake-best') || 0); } catch { /* private mode */ }
$('bestline').textContent = best > 0 ? `YOUR BEST WATCH: ${best} NIGHT${best === 1 ? '' : 'S'} HELD` : 'NO WATCH SURVIVED YET — THE LIGHT WAITS';

// ---------------------------------------------------------------- helpers
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function popupAt(x, z, text, cls = '') { popups.spawn(x, groundHeight(x, z) + 2.6, z, text, cls); }
function gain(res, n, x = G.player.x, z = G.player.z) {
  G.inv[res] = (G.inv[res] || 0) + n;
  G.nightStats.gathered += n; G.runStats.gathered += n;
  const R = { wood: '🪵', fibre: '🌿', stone: '🪨', flint: '🔷', coconut: '🥥', berries: '🫐', mushroom: '🍄', driftwood: '🪵', shell: '🐚', crabmeat: '🦀', boarmeat: '🥩', feathers: '🪶', sulfur: '🟡', lampoil: '🛢️' }[res] || '';
  popupAt(x, z, `+${n} ${R}`);
  sound.tick();
}
function damagePlayer(dmg, src) {
  const real = G.perks.has('thickskin') ? dmg * 0.67 : dmg;
  G.stats.health -= real;
  G.nightStats.damage += Math.round(real);
  popupAt(G.player.x, G.player.z, `-${Math.round(real)}`, 'hurt');
  sound.hurt();
  if (G.stats.health <= 0 && G.state === 'play') die();
}
function healPlayer(n) { G.stats.health = Math.min(100, G.stats.health + n); }

// ---------------------------------------------------------------- the watch
function startGame() {
  if (G.state !== 'title') return;
  $('title-screen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  G.state = 'play';
  sound.ensure();
  beginDay(1, true);
}
function beginDay(day, first = false) {
  G.day = day;
  G.weatherPlan = planWeather(rnd, day);
  G.weather = G.weatherPlan.day;
  G.nextWeather = G.weatherPlan.night;
  setPhase('dawn');
  // fresh day creatures; the Hollow of last night are gone with the dark
  G.creatures = G.creatures.filter((c) => !CREATURES[c.kind].hollow);
  G.creatures.push(...daySpawns(rnd, day));
  const script = DAY_SCRIPT[day];
  if (script) {
    HUD.showBanner(script.banner, script.sub, 4200);
    HUD.setObjective(`DAY ${day} — ${script.event}`, script.objective);
  }
  if (day === 2 && !G.crate) {
    const a = rnd() * 6.28, cx = Math.cos(a) * 80, cz = Math.sin(a) * 80;
    if (groundHeight(cx, cz) > 0.2) { G.crate = { x: cx, z: cz, taken: false }; renderer.setCrate(cx, cz, true); }
  }
  if (day === 6) { G.oilRevealed = true; renderer.setOil(true); }
  if (!first) sound.chime();
}
function setPhase(name) {
  G.phase = name; G.phaseT = 0;
  G.phaseName = name.toUpperCase();
  if (name === 'night') {
    G.weather = G.weatherPlan.night;
    G.creatures.push(...nightSpawns(rnd, G.day));
    const script = DAY_SCRIPT[G.day];
    if (script) HUD.setObjective(`NIGHT ${G.day} — ${script.event}`, script.objective);
    HUD.showBanner(`NIGHT ${G.day} FALLS`, G.day === 7 ? 'Light the lamp. Hold the point.' : 'The Hollow come down from the pines.', 3000);
  } else if (name === 'dusk') {
    HUD.showBanner('DUSK', 'Get to your fires. The dark is coming down.', 2600);
  } else {
    G.weather = G.weatherPlan.day;
  }
}
function advancePhase() {
  const order = ['dawn', 'day', 'dusk', 'night'];
  const next = order[(order.indexOf(G.phase) + 1) % 4];
  if (next === 'dawn') { endNight(); return; }
  setPhase(next);
}
function endNight() {
  const held = G.day;
  G.phase = 'dawn'; G.phaseName = 'DAWN'; G.phaseT = 0; G.cycleFrac = 0.04; // sunrise behind the ledger
  G.runStats.nights = held;
  try { if (held > best) localStorage.setItem('emberwake-best', String(held)); } catch { /* ignore */ }
  if (held >= 7) { // dawn of Day 8
    if (G.lampLit) return winGame();
    return shipPassed();
  }
  G.state = 'ledger';
  const ns = G.nightStats;
  const pool = LESSONS.filter((l) => !G.perks.has(l.id));
  const picks = [];
  while (picks.length < Math.min(3, pool.length)) {
    const l = pool[Math.floor(rnd() * pool.length)];
    if (!picks.includes(l)) picks.push(l);
  }
  const nextScript = DAY_SCRIPT[held + 1];
  Screens.showLedger({
    title: `NIGHT ${held} SURVIVED`,
    sub: 'The light held. The island settles its account.',
    stats: [[ns.gathered, 'GATHERED'], [ns.built, 'BUILT'], [ns.turned, 'HOLLOW TURNED'], [ns.damage, 'DAMAGE TAKEN']],
    lessons: picks,
    next: nextScript ? `Tomorrow: ${nextScript.banner} — ${nextScript.sub}` : '',
    button: 'FACE THE DAY',
    onPick: (lesson) => {
      G.perks.add(lesson.id);
      popupAt(G.player.x, G.player.z, `LESSON: ${lesson.name.toUpperCase()}`, 'heal');
      Screens.hideLedger();
      G.state = 'play';
      G.nightStats = { gathered: 0, built: 0, turned: 0, damage: 0 };
      beginDay(held + 1);
    },
    onButton: () => { // closing without a lesson is allowed but wasteful
      Screens.hideLedger();
      G.state = 'play';
      G.nightStats = { gathered: 0, built: 0, turned: 0, damage: 0 };
      beginDay(held + 1);
    },
  });
}
function die() {
  if (G.state === 'dead' || G.state === 'won') return;
  G.state = 'dead';
  const ns = G.runStats;
  Screens.showLedger({
    title: 'THE LIGHT WENT OUT',
    sub: `Night ${G.day} of 7 took the keeper. The lamp still waits, dark, on the point.`,
    stats: [[G.runStats.nights, 'NIGHTS HELD'], [ns.gathered, 'GATHERED'], [ns.built, 'BUILT'], [ns.kills, 'CREATURES FELLED']],
    lessons: null, next: '', button: 'BEGIN A NEW WATCH',
    onPick: () => {}, onButton: () => location.reload(),
  });
}
function winGame() {
  G.state = 'won';
  const ns = G.runStats;
  Screens.showLedger({
    title: 'RESCUED AT DAWN',
    sub: 'The lamp burned through the longest night, and the packet turned for the light. Seven nights held.',
    stats: [[7, 'NIGHTS HELD'], [ns.gathered, 'GATHERED'], [ns.built, 'BUILT'], [ns.crafted, 'THINGS CRAFTED']],
    lessons: null, next: 'The Hollow keep the island now. The light keeps the sea.', button: 'KEEP ANOTHER WATCH',
    onPick: () => {}, onButton: () => location.reload(),
  });
}
function shipPassed() {
  G.state = 'dead';
  Screens.showLedger({
    title: 'THE PACKET PASSED',
    sub: 'Dawn of Day 8 — and the lamp stood dark. The ship\'s light slid past the point and was gone.',
    stats: [[7, 'NIGHTS HELD'], [G.runStats.gathered, 'GATHERED'], [G.runStats.built, 'BUILT'], [G.runStats.kills, 'CREATURES FELLED']],
    lessons: null, next: 'Light the lamp before the seventh dawn next time.', button: 'BEGIN A NEW WATCH',
    onPick: () => {}, onButton: () => location.reload(),
  });
}

// ---------------------------------------------------------------- actions
function toolDamage(item) { return { axe: 12, pick: 10, spear: 16, bow: 4, torch: 6, rod: 4, hand: 5 }[item] || 5; }
function selectedItem() { return HUD.HOTBAR[G.hotbarSel].item; }

function doSwing() {
  if (G.swingCd > 0 || G.state !== 'play') return;
  const item = selectedItem();
  if (item === 'meal') return eatMeal();
  if (item === 'bow' && G.tools.bow) return shootArrow();
  const owned = item === 'hand' || G.tools[item];
  const useItem = owned ? item : 'hand';
  G.player.attackT = 0.24;
  G.swingCd = G.perks.has('quickhands') ? 0.3 : 0.42;
  G.stats.stamina = Math.max(0, G.stats.stamina - (G.perks.has('strongback') ? 3 : 6));
  const px = G.player.x, pz = G.player.z;
  const dx = G.aim.x - px, dz = G.aim.z - pz, dl = Math.hypot(dx, dz) || 1;
  const ux = dx / dl, uz = dz / dl;
  G.player.heading = Math.atan2(dz, dx);
  const range = useItem === 'spear' ? 4.4 : 3.3;
  // creature first if one is close in the swing arc
  let target = null, td = 1e9;
  for (const c of G.creatures) {
    if (c.dead) continue;
    const d = Math.hypot(c.x - px, c.z - pz);
    if (d < range + 0.6 && d < td && ((c.x - px) * ux + (c.z - pz) * uz) / (d || 1) > 0.15) { target = c; td = d; }
  }
  if (target) return hitCreature(target, toolDamage(useItem));
  // then a node
  let node = null; td = 1e9;
  for (const n of G.nodes) {
    if (!n.alive) continue;
    const d = Math.hypot(n.x - px, n.z - pz);
    if (d < 3.6 && d < td && ((n.x - px) * ux + (n.z - pz) * uz) / (d || 1) > 0.1) { node = n; td = d; }
  }
  if (node) {
    const tiers = { axe: G.tools.axe ? 1 : 0, pick: G.tools.pick ? 1 : 0 };
    const { yields, broke } = swingNode(node, tiers, G.perks, rnd);
    sound.thock();
    renderer.burst(node.x, node.y + 1.4, node.z, 0xc9b57e, 6);
    for (const [res, n] of Object.entries(yields)) gain(res, n, node.x, node.z);
    if (broke) { node.alive = false; renderer.burst(node.x, node.y + 1, node.z, 0x8a6a48, 14); }
    renderer.syncNode(node);
    return;
  }
  sound.thock(); // a swing at the air still answers the click
}
function hitCreature(c, dmg) {
  c.hp -= dmg; c.hitFlash = 1;
  c.x += (c.x - G.player.x) * 0.06; c.z += (c.z - G.player.z) * 0.06;
  popupAt(c.x, c.z, `-${dmg}`, 'dmg');
  renderer.burst(c.x, c.y + 1.2, c.z, CREATURES[c.kind].hollow ? 0x8fa8cc : 0xff9a7a, 7);
  sound.thud();
  if (c.hp <= 0 && !c.dead) {
    c.dead = true;
    G.runStats.kills++;
    for (const [res, lo, hi] of CREATURES[c.kind].drops) gain(res, lo + Math.floor(rnd() * (hi - lo + 1)), c.x, c.z);
    if (CREATURES[c.kind].hollow) popupAt(c.x, c.z, 'IT COMES APART', 'heal');
  }
}
let arrowId = 1;
function shootArrow() {
  if ((G.inv.arrows || 0) <= 0) { HUD.setHint('NO ARROWS — CRAFT MORE (TAB)'); sound.knock(); return; }
  G.inv.arrows--;
  G.player.attackT = 0.24; G.swingCd = 0.45;
  const px = G.player.x, pz = G.player.z;
  const dx = G.aim.x - px, dz = G.aim.z - pz, dl = Math.hypot(dx, dz) || 1;
  G.player.heading = Math.atan2(dz, dx);
  G.arrows.push({ id: arrowId++, x: px, y: G.player.y + 2, z: pz, vx: (dx / dl) * 34, vy: 5.5, vz: (dz / dl) * 34 });
  sound.splash();
}
function eatMeal() {
  const meal = G.bestMeal();
  if (!meal) { HUD.setHint('NOTHING TO EAT — GATHER BERRIES, CRAB, COCONUT'); return; }
  if (G.kitchen[meal] > 0) { G.kitchen[meal]--; G.stats.hunger = Math.min(100, G.stats.hunger + COOKED_FOOD[meal]); }
  else { G.inv[meal]--; G.stats.hunger = Math.min(100, G.stats.hunger + (RAW_FOOD[meal] || 10)); }
  popupAt(G.player.x, G.player.z, '+FOOD', 'heal');
  sound.tick();
  G.swingCd = 0.35;
}
function useBandage() {
  if ((G.inv.bandage || 0) <= 0) { HUD.setHint('NO BANDAGE — CRAFT ONE FROM FIBRE AND MUSHROOM'); return; }
  G.inv.bandage--;
  healPlayer(G.perks.has('herbalist') ? 60 : 35);
  popupAt(G.player.x, G.player.z, '+HEALTH', 'heal');
  sound.knock();
}
function craftRecipe(r) {
  if (!canAfford(G.inv, r.cost)) return;
  if (r.tier === 2 && !G.nearBench()) return;
  if (r.needsFire && !G.nearFire()) return;
  payCost(G.inv, r.cost);
  G.runStats.crafted++;
  if (r.kind === 'tool') G.tools[r.id] = true;
  else if (r.kind === 'food') G.kitchen[r.id] = (G.kitchen[r.id] || 0) + 1;
  else if (r.kind === 'kit') G.kits[r.id] = (G.kits[r.id] || 0) + 1;
  else if (r.id === 'arrows') G.inv.arrows = (G.inv.arrows || 0) + 4;
  else if (r.id === 'bandage') G.inv.bandage = (G.inv.bandage || 0) + 1;
  else if (r.id === 'rope') G.inv.rope = (G.inv.rope || 0) + 1;
  popupAt(G.player.x, G.player.z, `CRAFTED: ${r.name.toUpperCase()}`, 'heal');
  sound.knock();
  Screens.renderCraft(G, craftRecipe);
}
function placeStructure(kind, x, z) {
  if ((G.kits[kind] || 0) <= 0) return false;
  G.kits[kind]--;
  const s = makeStructure(kind, x, z, G.buildRot);
  if (STRUCTURES[kind].fire) {
    s.fireObj = makeFire(STRUCTURES[kind].fire, x, z, kind === 'brazier' ? 55 : 38);
    G.fires.push(s.fireObj);
  }
  G.structures.push(s);
  renderer.addStructure(s);
  G.nightStats.built++; G.runStats.built++;
  popupAt(x, z, `${STRUCTURES[kind].name.toUpperCase()} RAISED`, 'heal');
  sound.place();
  return true;
}
function destroyStructure(s) {
  const i = G.structures.indexOf(s);
  if (i >= 0) G.structures.splice(i, 1);
  if (s.fireObj) { s.fireObj.lit = false; const j = G.fires.indexOf(s.fireObj); if (j >= 0) G.fires.splice(j, 1); }
  renderer.removeStructure(s);
  renderer.burst(s.x, groundHeight(s.x, s.z) + 1, s.z, 0x8a6a48, 12);
}
function interact() { // E
  const p = G.player;
  if (G.crate && !G.crate.taken && Math.hypot(G.crate.x - p.x, G.crate.z - p.z) < 3.6) {
    G.crate.taken = true; renderer.setCrate(0, 0, false);
    for (const [k, v] of Object.entries(CRATE_LOOT)) { if (k === 'bandageKit') G.inv.bandage = (G.inv.bandage || 0) + v; else gain(k, v, G.crate.x, G.crate.z); }
    HUD.showBanner('THE CRATE GIVES UP ITS KEEPING', CRATE_TEXT, 3200);
    return;
  }
  if (G.oilRevealed && !G.oilTaken && Math.hypot(57 - p.x, -42 - p.z) < 4) {
    G.oilTaken = true; renderer.setOil(false);
    gain('lampoil', 1, 57, -42);
    HUD.showBanner('LAMP OIL — SEALED AND SOUND', 'Carry it to the lighthouse. On the seventh night, light the lamp with F.', 3600);
    return;
  }
  for (const s of G.structures) {
    if (s.kind === 'raincatcher' && Math.hypot(s.x - p.x, s.z - p.z) < 3 && s.water > 0) {
      s.water = 0; G.stats.hunger = Math.min(100, G.stats.hunger + 18); G.stats.warmth = Math.min(100, G.stats.warmth + 6);
      popupAt(p.x, p.z, '+RAINWATER', 'heal'); sound.splash(); renderer.syncStructure(s); return;
    }
  }
  // gather the nearest node by hand-key as well as by click
  let node = null, td = 1e9;
  for (const n of G.nodes) { if (!n.alive) continue; const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < 3.6 && d < td) { node = n; td = d; } }
  if (node) { G.player.heading = Math.atan2(node.z - p.z, node.x - p.x); G.aim = { x: node.x, z: node.z }; doSwing(); return; }
  if (inShallows(p.x, p.z) && G.tools.rod && G.fishCd <= 0) {
    G.fishCd = 1.3;
    const yields = fishOnce(G.perks, rnd);
    sound.splash();
    if (Object.keys(yields).length) for (const [res, n] of Object.entries(yields)) gain(res, n, p.x, p.z);
    else popupAt(p.x, p.z, 'NOTHING BITES');
    return;
  }
}
function tendFire() { // F
  const p = G.player;
  const lh = PROPS.lighthouse;
  if (Math.hypot(lh.x - p.x, lh.z - p.z) < 7.5) {
    if (G.lampLit) { HUD.setHint('THE LAMP ALREADY BURNS'); return; }
    if ((G.inv.lampoil || 0) > 0) {
      G.inv.lampoil--;
      G.lampLit = true;
      G.fires.push(makeFire('lamp', lh.x, lh.z, 9999));
      HUD.showBanner('THE LAMP IS LIT', 'Now hold the point till dawn. The packet will see you.', 4200);
      sound.chime();
    } else HUD.setHint('THE LAMP IS DRY — IT NEEDS LAMP OIL FROM THE TIDAL CAVES');
    return;
  }
  let fs = null, fd = 1e9;
  for (const s of G.structures) { if (!s.fireObj) continue; const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 4.2 && d < fd) { fs = s; fd = d; } }
  if (fs) {
    if ((G.inv.wood || 0) > 0 || (G.inv.driftwood || 0) > 0) {
      if ((G.inv.wood || 0) > 0) G.inv.wood--; else G.inv.driftwood--;
      fs.fireObj.fuel = Math.min(120, fs.fireObj.fuel + 26);
      fs.fireObj.lit = true;
      popupAt(fs.x, fs.z, '+FUEL', 'heal'); sound.crack();
    } else HUD.setHint('NO WOOD FOR THE FIRE');
    return;
  }
  // repair the nearest hurt structure
  let rs = null; fd = 1e9;
  for (const s of G.structures) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 4 && s.hp < s.maxhp && d < fd) { rs = s; fd = d; } }
  if (rs && (G.inv.wood || 0) > 0) {
    G.inv.wood--; rs.hp = Math.min(rs.maxhp, rs.hp + 34);
    popupAt(rs.x, rs.z, '+REPAIRED', 'heal'); sound.knock(); renderer.syncStructure(rs);
  }
}

// ---------------------------------------------------------------- input
const keys = {};
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'tab') { e.preventDefault(); if (G.state === 'play') { Screens.craftOpen() ? Screens.closeCraft() : Screens.openCraft(G, craftRecipe); } return; }
  keys[k] = true;
  sound.ensure();
  if (G.state === 'title' && (k === 'enter')) return startGame();
  if (G.state !== 'play') {
    if (k === 'escape') { $('pause-screen').classList.add('hidden'); if (G.state === 'paused') G.state = 'play'; }
    return;
  }
  if (k === 'escape') {
    if (Screens.craftOpen()) Screens.closeCraft();
    else if (Screens.mapOpen()) Screens.closeMap();
    else if (G.buildMode) { G.buildMode = false; Screens.closeBuild(); renderer.hideGhost(); }
    else { G.state = 'paused'; $('pause-screen').classList.remove('hidden'); }
  }
  if (k === 'm') { Screens.mapOpen() ? Screens.closeMap() : Screens.openMap(G); }
  if (k === 'c') {
    G.buildMode = !G.buildMode;
    if (G.buildMode) { Screens.renderBuildStrip(G, G.buildSel, pickBuild); Screens.openBuild(); }
    else { Screens.closeBuild(); renderer.hideGhost(); }
  }
  if (k === 'e') interact();
  if (k === 'f') tendFire();
  if (k === 'q') useBandage();
  if (k === ' ') { e.preventDefault(); dodge(); }
  if (k === 'r' && G.buildMode) G.buildRot += Math.PI / 4;
  const n = Number(k);
  if (n >= 1 && n <= 6) G.hotbarSel = n - 1;
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
addEventListener('mousemove', (e) => { G.mouse = { x: e.clientX, y: e.clientY }; });
addEventListener('mousedown', (e) => {
  if (e.button !== 0 || G.state !== 'play') return;
  if (e.target.closest('.parchment') || e.target.closest('button')) return;
  sound.ensure();
  if (G.buildMode) {
    const pt = renderer.pickGround(e.clientX, e.clientY);
    if (pt && placementOk(pt.x, pt.z)) { placeStructure(G.buildSel, pt.x, pt.z); Screens.renderBuildStrip(G, G.buildSel, pickBuild); }
    return;
  }
  doSwing();
});
addEventListener('wheel', (e) => { if (G.buildMode) G.buildRot += Math.sign(e.deltaY) * Math.PI / 8; });
function pickBuild(id) { G.buildSel = id; Screens.renderBuildStrip(G, id, pickBuild); }
function placementOk(x, z) {
  if (groundHeight(x, z) < 0.35 || Math.hypot(x, z) > 94) return false;
  for (const s of G.structures) if (Math.hypot(s.x - x, s.z - z) < 2.4) return false;
  if (Math.hypot(PROPS.lighthouse.x - x, PROPS.lighthouse.z - z) < 5) return false;
  return true;
}
function dodge() {
  if (G.player.rollT > 0 || G.stats.stamina < 12) return;
  G.player.rollT = 0.38;
  G.stats.stamina -= 12;
  sound.splash();
}
$('start-btn').onclick = startGame;
$('resume-btn').onclick = () => { $('pause-screen').classList.add('hidden'); G.state = 'play'; };
$('restart-btn').onclick = () => location.reload();
$('mutebtn').onclick = (e) => { sound.ensure(); e.target.textContent = sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON'; };

// ---------------------------------------------------------------- simulation
function simulate(dt) {
  G.elapsed += dt;
  G.swingCd = Math.max(0, G.swingCd - dt);
  G.fishCd = Math.max(0, G.fishCd - dt);
  G.stingCd = Math.max(0, G.stingCd - dt);
  // ---- clock ----
  G.phaseT += dt;
  const len = phaseLen(G.phase, G.day);
  G.phaseFrac = Math.min(1, G.phaseT / len);
  const arc = ['dawn', 'day', 'dusk'];
  const arcTotal = 6 + 70 + 6;
  let arcElapsed = 0, acc = 0;
  for (const p of arc) { if (p === G.phase) { arcElapsed = acc + G.phaseT; break; } acc += phaseLen(p, G.day); }
  G.cycleFrac = G.phase === 'night' ? 1 : Math.min(1, arcElapsed / arcTotal);
  if (G.phaseT >= len) advancePhase();
  if (G.state !== 'play') return;
  // ---- movement ----
  const p = G.player;
  let mx = 0, mz = 0;
  if (keys['w'] || keys['arrowup']) mz -= 1;
  if (keys['s'] || keys['arrowdown']) mz += 1;
  if (keys['a'] || keys['arrowleft']) mx -= 1;
  if (keys['d'] || keys['arrowright']) mx += 1;
  // movement is camera-relative: W walks away from the camera (toward the aim side)
  const camA = renderer.camYaw;
  const fwdX = -Math.cos(camA), fwdZ = -Math.sin(camA);
  const rightX = -fwdZ, rightZ = fwdX;
  let wx = fwdX * -mz + rightX * mx, wz = fwdZ * -mz + rightZ * mx;
  const wl = Math.hypot(wx, wz);
  p.moving = wl > 0.1;
  const sprinting = (keys['shift']) && G.stats.stamina > 1 && p.moving;
  let speed = sprinting ? 9.6 : 6.2;
  if (p.rollT > 0) { speed = 15; p.rollT -= dt; }
  if (p.moving) {
    wx /= wl; wz /= wl;
    p.heading = Math.atan2(wz, wx);
    const nx = p.x + wx * speed * dt, nz = p.z + wz * speed * dt;
    if (Math.hypot(nx, nz) < 99 && groundHeight(nx, nz) > -0.5) {
      // the keeper slips through his own gate; walls stop him otherwise
      const blocked = G.structures.some((s) => (s.kind === 'palisade' || s.kind === 'hut') && Math.hypot(s.x - nx, s.z - nz) < (s.kind === 'hut' ? 2.4 : 1.4));
      if (!blocked) { p.x = nx; p.z = nz; }
    }
    p.walkPhase += dt * (sprinting ? 11 : 8);
    if (sprinting) G.stats.stamina = Math.max(0, G.stats.stamina - (G.perks.has('strongback') ? 7 : 14) * dt);
  } else if (G.mouse.x) {
    const pt = renderer.pickGround(G.mouse.x, G.mouse.y);
    if (pt) { G.aim = { x: pt.x, z: pt.z }; if (G.swingCd <= 0) p.heading = Math.atan2(pt.z - p.z, pt.x - p.x); }
  }
  p.y = groundHeight(p.x, p.z);
  p.attackT = Math.max(0, p.attackT - dt);
  p.toolVisual = G.tools[selectedItem()] ? selectedItem() : 'hand';
  // ---- stats ----
  const st = G.stats;
  st.hunger = Math.max(0, st.hunger - dt * (sprinting ? 0.5 : 0.33));
  const wInfo = WEATHERS[G.weather];
  let warmthTarget = 62 + (G.phase === 'night' ? -30 : G.phase === 'day' ? 6 : -8);
  if (!(G.perks.has('stormborn') && (G.weather === 'RAIN' || G.weather === 'STORM'))) warmthTarget += wInfo.warmth;
  warmthTarget += warmthAt(G.fires, G.weather, p.x, p.z) * 58;
  warmthTarget += shelterAt(G.structures, p.x, p.z) * 20;
  if ((zoneAt(p.x, p.z) || {}).id === 'caves') warmthTarget -= 10;
  st.warmth += Math.max(-3.4 * dt, Math.min(5.5 * dt, warmthTarget - st.warmth));
  st.warmth = Math.max(0, Math.min(100, st.warmth));
  if (!sprinting && p.rollT <= 0) st.stamina = Math.min(100, st.stamina + dt * (st.hunger > 50 ? 15 : 10));
  if (st.hunger <= 0) st.health -= 1.7 * dt;
  if (st.warmth <= 2) st.health -= 1.7 * dt;
  if (st.hunger > 70 && st.warmth > 50 && st.health > 0) st.health = Math.min(100, st.health + 0.45 * dt);
  if (st.health <= 0) return die();
  // ---- fires ----
  for (const f of G.fires) burnFire(f, dt, G.weather, G.perks.has('pyro'));
  for (const s of G.structures) if (s.fireObj) renderer.syncFlame(s);
  // rain catchers fill
  if (G.weather === 'RAIN' || G.weather === 'STORM') for (const s of G.structures) if (s.kind === 'raincatcher') s.water = Math.min(3, s.water + dt * 0.2);
  // ---- creatures ----
  const ctx = {
    player: { x: p.x, z: p.z }, playerAlive: true, fires: G.fires, weather: G.weather,
    structures: G.structures, isNight: G.phase === 'night', day: G.day,
    torchLit: G.torchLit, nightEyes: G.perks.has('nighteyes'),
    onAttackPlayer: (dmg) => damagePlayer(dmg),
    onAttackStructure: (s, dmg) => { s.hp -= dmg; renderer.syncStructure(s); renderer.burst(s.x, groundHeight(s.x, s.z) + 1.4, s.z, 0xa88a5e, 4); if (s.hp <= 0) destroyStructure(s); },
    onTurned: (c) => { const last = G.turnedMark.get(c.id) || 0; if (G.elapsed - last > 2.5) { G.turnedMark.set(c.id, G.elapsed); G.nightStats.turned++; } },
  };
  let hollowNear = false;
  for (const c of G.creatures) {
    if (c.dead) continue;
    updateCreature(c, dt, ctx);
    if (CREATURES[c.kind].hollow && Math.hypot(c.x - p.x, c.z - p.z) < 15) hollowNear = true;
    // traps bite what crosses them
    for (const s of G.structures) {
      const def = STRUCTURES[s.kind];
      if (!def.trap || s.trapCd > 0) continue;
      if (Math.hypot(s.x - c.x, s.z - c.z) < 1.5) {
        s.trapCd = 0.9; c.slowT = Math.max(c.slowT, def.trap.slow);
        hitCreature(c, def.trap.dmg);
      }
    }
  }
  for (const s of G.structures) s.trapCd = Math.max(0, (s.trapCd || 0) - dt);
  G.creatures = G.creatures.filter((c) => !c.dead);
  if (hollowNear && G.stingCd <= 0 && G.phase === 'night') { sound.sting(); G.stingCd = 6; }
  // ---- arrows ----
  for (const a of G.arrows) {
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; a.vy -= 20 * dt;
    for (const c of G.creatures) {
      if (!c.dead && Math.hypot(c.x - a.x, c.z - a.z) < 1.2 && Math.abs((c.y + 1.2) - a.y) < 1.8) { hitCreature(c, 22); a.y = -99; break; }
    }
    if (a.y < groundHeight(a.x, a.z)) a.y = -99;
  }
  G.arrows = G.arrows.filter((a) => a.y > -50);
  // ---- zone banner ----
  const zn = zoneAt(p.x, p.z);
  if (zn && (!G.zone || G.zone.id !== zn.id)) { G.zone = zn; if (G.elapsed > 2) HUD.showZone(zn.name); }
  // ---- hints ----
  updateHint();
  // ---- sound bed ----
  sound.setAmbient(G.weather === 'STORM' ? 1 : G.weather === 'RAIN' ? 0.55 : G.phase === 'night' ? 0.25 : 0.4);
}
function updateHint() {
  const p = G.player;
  if (G.buildMode) { HUD.setHint(`PLACING: ${STRUCTURES[G.buildSel].name.toUpperCase()} — CLICK TO BUILD · R ROTATE · C CLOSE`); return; }
  if (G.crate && !G.crate.taken && Math.hypot(G.crate.x - p.x, G.crate.z - p.z) < 3.6) return HUD.setHint('E — OPEN THE CRATE');
  if (G.oilRevealed && !G.oilTaken && Math.hypot(57 - p.x, -42 - p.z) < 4) return HUD.setHint('E — TAKE THE LAMP OIL');
  if (Math.hypot(PROPS.lighthouse.x - p.x, PROPS.lighthouse.z - p.z) < 7.5 && !G.lampLit) return HUD.setHint((G.inv.lampoil || 0) > 0 ? 'F — LIGHT THE LAMP' : 'THE DARK LAMP — IT NEEDS OIL');
  for (const s of G.structures) if (s.fireObj && Math.hypot(s.x - p.x, s.z - p.z) < 4.2) return HUD.setHint(s.fireObj.lit ? 'F — FEED THE FIRE (1 WOOD)' : 'F — RELIGHT WITH WOOD');
  let node = null, td = 1e9;
  for (const n of G.nodes) { if (!n.alive) continue; const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < 3.6 && d < td) { node = n; td = d; } }
  if (node) return HUD.setHint(`E / CLICK — GATHER ${node.kind.toUpperCase()}`);
  if (inShallows(p.x, p.z) && G.tools.rod) return HUD.setHint('E — FISH THE SHALLOWS');
  HUD.setHint('');
}

// ---------------------------------------------------------------- frame loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (G.state === 'play') simulate(dt);
  else if (G.state === 'title') { G.phaseT += dt; G.phaseFrac = (G.phaseT % 20) / 20; }
  renderer.syncCreatures(G.creatures.filter((c) => !c.dead), dt);
  renderer.syncArrows(G.arrows);
  renderer.syncWorld(G, dt);
  if (G.state === 'play' || G.state === 'ledger' || G.state === 'paused') {
    HUD.drawHUD(G);
    popups.update(dt, (x, y, z) => renderer.project(x, y, z));
    if (G.buildMode && G.mouse.x) {
      const pt = renderer.pickGround(G.mouse.x, G.mouse.y);
      if (pt) renderer.setGhost(G.buildSel, pt.x, pt.z, G.buildRot, placementOk(pt.x, pt.z));
    }
  }
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- staging (?shot=)
function stageCommon() {
  $('title-screen').classList.add('hidden');
  $('hud').classList.remove('hidden');
  G.state = 'play';
  G.tools = { axe: true, pick: true, spear: true, bow: true, torch: true, rod: true };
  G.inv = { wood: 14, fibre: 8, stone: 9, flint: 3, coconut: 2, berries: 5, mushroom: 2, driftwood: 3, shell: 4, crabmeat: 1, feathers: 3, sulfur: 1, arrows: 6, bandage: 1 };
  G.kitchen = { cookboar: 1 };
  G.creatures.push(...daySpawns(rnd, 3));
}
function stageCamp() {
  const cx = PROPS.campStart.x, cz = PROPS.campStart.z;
  G.kits = { campfire: 1, leanto: 1, palisade: 2, workbench: 1 };
  placeStructure('campfire', cx + 1, cz - 2);
  placeStructure('leanto', cx - 4.5, cz - 4);
  G.buildRot = 0.3; placeStructure('palisade', cx + 4.5, cz - 5.5);
  G.buildRot = -0.4; placeStructure('palisade', cx - 1.5, cz - 7.5);
  placeStructure('workbench', cx + 4, cz + 1.5);
  G.buildRot = 0;
  G.player.x = cx; G.player.z = cz; G.player.y = groundHeight(cx, cz);
}
const SHOT = params.get('shot');
if (SHOT) {
  G.staging = SHOT;
  stageCommon();
  if (SHOT === 'cover') {
    G.day = 3; G.weatherPlan = { day: 'CLEAR', night: 'CLEAR' }; G.weather = 'CLEAR';
    setPhase('dusk'); G.phaseT = 1.2;
    stageCamp(); popups.clear();
    G.stats = { health: 82, hunger: 64, warmth: 71, stamina: 88 };
    HUD.setObjective('NIGHT 3 — FIRST STORM', 'Storm coming. Fires shrink and gutter — stay near light and hold the camp.');
    const st = makeCreature('stalker', PROPS.campStart.x + 11, PROPS.campStart.z - 13);
    G.creatures.push(st);
    G.cameraOverride = {
      pos: new THREE.Vector3(PROPS.campStart.x + 11, groundHeight(PROPS.campStart.x, PROPS.campStart.z) + 7.5, PROPS.campStart.z + 13),
      look: new THREE.Vector3(PROPS.campStart.x - 4, 2.5, PROPS.campStart.z - 9),
    };
    setTimeout(() => HUD.showBanner('EMBERWAKE', 'Seven Nights to the Light', 60000), 300);
  } else if (SHOT === 'craft') {
    G.day = 2; setPhase('day'); G.phaseT = 20;
    G.player.x = 44; G.player.z = 32; G.player.y = groundHeight(44, 32);
    G.player.heading = 0.6;
    G.stats = { health: 90, hunger: 72, warmth: 84, stamina: 76 };
    G.kits = { palisade: 1, campfire: 1 };
    HUD.setObjective('DAY 2 — THE CRATE', 'Find the washed-up crate on the shore. Tonight the Hollow come closer.');
    const boar = makeCreature('boar', 49.5, 36.5); G.creatures.push(boar);
    Screens.setCraftTab('BUILD');
    Screens.openCraft(G, craftRecipe);
    setInterval(() => { popupAt(38.5, 27.5, '+3 WOOD'); renderer.burst(38.5, groundHeight(38.5, 27.5) + 2, 27.5, 0xc9b57e, 6); }, 2400);
    G.cameraOverride = {
      pos: new THREE.Vector3(44 - 9, groundHeight(44, 32) + 8, 32 + 11),
      look: new THREE.Vector3(46.5, 2, 30),
    };
  } else if (SHOT === 'night') {
    G.day = 4; G.weatherPlan = { day: 'CLEAR', night: 'CLEAR' }; G.weather = 'CLEAR';
    stageCamp(); popups.clear();
    setPhase('night'); G.phaseT = 14;
    G.weather = 'CLEAR';
    G.stats = { health: 68, hunger: 51, warmth: 34, stamina: 62 };
    G.hotbarSel = 2;
    HUD.setObjective('NIGHT 4 — BOLD BOARS', 'The first Brute walks tonight. Keep every gap lit.');
    const cx = PROPS.campStart.x, cz = PROPS.campStart.z;
    const st = makeCreature('stalker', cx + 3.4, cz - 3.4);
    st.hitFlash = 1; G.creatures.push(st);
    const br = makeCreature('brute', cx + 6.5, cz - 8.5); G.creatures.push(br);
    const st2 = makeCreature('stalker', cx - 12, cz - 12); G.creatures.push(st2);
    setInterval(() => { st.hitFlash = 1; popupAt(st.x, st.z, '-16', 'dmg'); renderer.burst(st.x, st.y + 1.6, st.z, 0x8fa8cc, 6); }, 2000);
    G.cameraOverride = {
      pos: new THREE.Vector3(cx + 10, groundHeight(cx, cz) + 8.5, cz + 12),
      look: new THREE.Vector3(cx, 2, cz - 4),
    };
  } else if (SHOT === 'dawn') {
    G.day = 3; setPhase('dawn'); G.phaseT = 1;
    stageCamp(); popups.clear();
    HUD.setObjective('DAY 4 — THE BOARS GROW BOLD', 'Hunger makes them brave. Watch the flats and grove.');
    G.stats = { health: 74, hunger: 58, warmth: 66, stamina: 90 };
    G.nightStats = { gathered: 46, built: 3, turned: 9, damage: 18 };
    G.cameraOverride = {
      pos: new THREE.Vector3(40, 17, 66),
      look: new THREE.Vector3(-2, 3, 52),
    };
    G.state = 'ledger';
    const picks = [LESSONS[0], LESSONS[6], LESSONS[7]];
    Screens.showLedger({
      title: 'NIGHT 3 SURVIVED',
      sub: 'The light held. The island settles its account.',
      stats: [[46, 'GATHERED'], [3, 'BUILT'], [9, 'HOLLOW TURNED'], [18, 'DAMAGE TAKEN']],
      lessons: picks,
      next: 'Tomorrow: DAY 4 — THE BOARS GROW BOLD — Hunger makes them brave. Watch the flats and grove.',
      button: 'FACE THE DAY',
      onPick: () => {}, onButton: () => {},
    });
  }
}

// Debug/testing surface: lets a headless harness drive the real game honestly.
window.__EMBER = { G, startGame, doSwing, craftRecipe, placeStructure, interact, tendFire, setPhase, beginDay, renderer, sound };
