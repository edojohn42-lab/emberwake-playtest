// EMBERWAKE v2 — world.mjs: the whole simulation. A 1,200-pace ring, a dark sector
// that walks it at a printed speed, fires that hold the dark back, hunters that wait
// at the light's edge, lords that telegraph their moves, and a five-stage beacon.
import { RING, RUN_SPEED, WALK_SPEED, NIGHT_SPEED, NIGHT_WIDTH, MATERIALS, RECIPES, RECIPE,
  CREATURES, CREATURE, NIGHTS, LORDS, BEACON_STAGES, FEATS, BOONS, BOON, NODES, biomeAt } from './data.mjs';

export const mod = (a, n) => ((a % n) + n) % n;
export const dist = (a, b) => { const d = mod(a - b, RING); return d > RING / 2 ? d - RING : d; }; // signed shortest
export const fmt = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const rnd = (a, b) => a + Math.random() * (b - a);

export function createGame() {
  const g = {
    t: 0, screen: 'title', paused: false, day: 1, nightNum: 0, inNight: false, nightDmg: false,
    weather: 'CLEAR', weatherNext: 'CLEAR', edge: mod(20 - 500, RING), // night 1 is 500 paces behind you
    player: { pos: 20, hp: 100, hunger: 100, warmth: 100, face: 1, move: 0, run: false, swingT: 0, hurtT: 0, lapFrom: null, dead: false },
    inv: { wood: 3, fibre: 2, flint: 1 }, owned: {}, worn: {}, inHand: null, sel: 0,
    structures: [], creatures: [], nodes: [], popups: [], log: [],
    beacon: 0, beaconLit: false, lord: null, feats: {}, boons: [], boonOffer: [],
    stats: { gathered: 0, built: 0, turned: 0, hurt: 0, cooked: 0, nights: 0, laps: 0 },
    nightStats: null, grade: 'F', msg: '', msgT: 0, over: null, killsAtDawn: 0,
    fireWarn: '', gatherCd: 0, spawnT: 0, placed: {}, torchT: 0, endedNightFromCamp: true,
  };
  seedNodes(g); return g;
}
function seedNodes(g) {
  g.nodes = [];
  for (const [kind, name, biomes, yields, tag] of NODES)
    for (const b of biomes) for (let i = 0; i < 3; i++)
      g.nodes.push({ kind, name, yields, tag, pos: mod(b * 150 + rnd(12, 138), RING), left: 3 });
}
export const hasBoon = (g, c) => g.boons.includes(c);
export const runSpeed = g => RUN_SPEED + (g.worn.boots ? 5 : 0) + (hasBoon(g, 'FT') ? 6 : 0);
export const nightSpeed = g => NIGHT_SPEED - (hasBoon(g, 'LN') ? 1 : 0);
export const stackCap = g => (hasBoon(g, 'PB') || g.worn.satchel ? 45 : 30);
export function addItem(g, id, n = 1) {
  if (RECIPE[id] && (RECIPE[id].kind === 'tool' || RECIPE[id].kind === 'gear')) { g.owned[id] = true; if (RECIPE[id].kind === 'gear') g.worn[id] = true; return true; }
  g.inv[id] = Math.min(stackCap(g), (g.inv[id] || 0) + n); return true;
}
export function popup(g, pos, text, col = '#ffd75e') { g.popups.push({ pos, text, col, t: 0 }); if (g.popups.length > 8) g.popups.shift(); }
function unlock(g, id) { if (!g.feats[id]) { g.feats[id] = true; popup(g, g.player.pos, 'FEAT: ' + FEATS.find(f => f[0] === id)[1], '#ffd75e'); } }

// ------------------------------------------------------------- light & fire
export function lights(g) {
  const out = [];
  for (const s of g.structures) {
    const r = RECIPE[s.id]; if (!r || !r.fx.light) continue;
    const lit = r.fx.fuel === 0 || s.fuel > 0;
    if (lit) out.push({ pos: s.pos, r: r.fx.light / 3 * (s.id === 'falsedawn' ? 1.4 : 1), id: s.id, s });
  }
  if (g.torchT > 0) out.push({ pos: g.player.pos, r: RECIPE.torch.fx.light / 3, id: 'torch', s: null });
  if (g.beaconLit) out.push({ pos: 0, r: 210, id: 'beacon', s: null });
  return out;
}
export const litAt = (g, pos) => lights(g).some(L => Math.abs(dist(pos, L.pos)) < L.r);
export function brightestLight(g, from) {
  let best = null, bd = 1e9;
  for (const L of lights(g)) { const d = Math.abs(dist(L.pos, from)); if (d < bd) { bd = d; best = L; } }
  return best;
}

// ------------------------------------------------------------- crafting
export function stationNear(g, use) {
  const near = (pred, r = 7) => g.structures.some(s => pred(s) && Math.abs(dist(s.pos, g.player.pos)) < r);
  if (use === 'IN THE HAND' || use === 'WORN' || use === 'PLACED ON THE RIM') return true;
  if (use === 'AT A FIRE') return near(s => RECIPE[s.id].fx.cook && s.fuel > 0);
  if (use === 'AT THE KILN') return near(s => s.id === 'kiln');
  if (use === 'AT THE FORGE') return near(s => s.id === 'forge');
  if (use === "AT THE DRYING RACK") return near(s => s.id === 'rack');
  return true;
}
export const canAfford = (g, cost) => Object.entries(cost).every(([m, n]) => (g.inv[m] || 0) >= n);
export function craft(g, id) {
  const r = RECIPE[id]; if (!r) return 'NO SUCH RECIPE';
  if ((r.kind === 'tool' || r.kind === 'gear') && g.owned[id]) return 'ALREADY YOURS';
  if (!stationNear(g, r.use)) return 'NEEDS ' + r.use.replace('AT THE ', 'THE ').replace('AT A ', 'A ');
  if (!canAfford(g, r.cost)) return 'NOT ENOUGH IN THE PACK';
  for (const [m, n] of Object.entries(r.cost)) g.inv[m] -= n;
  if (r.kind === 'structure' || r.kind === 'station') {
    const pos = mod(g.player.pos + g.player.face * 5, RING);
    g.structures.push({ id, pos, hp: r.fx.hp || 9999, fuel: r.fx.fuel ? r.fx.fuel * (hasBoon(g, 'FW') ? 1.25 : 1) : 0, maxFuel: r.fx.fuel || 0 });
    g.stats.built++; popup(g, pos, r.name + ' RAISED', '#9fe08a');
    if (r.fx.wall) unlock(g, 'wallwright'); if (id === 'stonewall') unlock(g, 'stonemason');
    if (id === 'thornrow') unlock(g, 'thornsetter'); if (id === 'campfire' || id === 'hearth') unlock(g, 'firstflame');
  } else {
    addItem(g, r.fx.gives || id, 1);
    if (r.kind === 'food') { g.stats.cooked++; if (g.stats.cooked >= 5) unlock(g, 'campchef'); }
    if (id === 'glass') unlock(g, 'glassblower'); if (id === 'iron') unlock(g, 'ironhand'); if (id === 'charcoal') unlock(g, 'smokekeeper');
    popup(g, g.player.pos, '+ ' + r.name, '#ffd75e');
  }
  return 'OK';
}
export function feedFire(g) {
  let best = null, bd = 9;
  for (const s of g.structures) { const r = RECIPE[s.id]; if (r.fx.fuel && Math.abs(dist(s.pos, g.player.pos)) < bd) { bd = Math.abs(dist(s.pos, g.player.pos)); best = s; } }
  if (!best) return 'NO FIRE NEAR';
  if ((g.inv.wood || 0) < 2) return 'NEEDS 2 WOOD';
  g.inv.wood -= 2; const low = best.fuel < 10;
  best.fuel = Math.min(best.maxFuel * 1.6, best.fuel + 60);
  if (g.inNight) unlock(g, 'feddark'); if (low && g.inNight) unlock(g, 'firekeeper');
  popup(g, best.pos, '+60 S OF FIRE', '#ffb84d'); return 'OK';
}
export function beaconNext(g) { return g.beacon < 5 ? BEACON_STAGES[g.beacon] : null; }
export function buildBeacon(g) {
  if (Math.abs(dist(0, g.player.pos)) > 8) return 'STAND AT THE OLD LIGHT STATION';
  const st = beaconNext(g); if (!st) return 'THE BEACON ALREADY BURNS';
  if (!canAfford(g, st.cost)) return 'NOT ENOUGH FOR ' + st.name;
  for (const [m, n] of Object.entries(st.cost)) g.inv[m] -= n;
  g.beacon++; popup(g, 0, 'BEACON: ' + st.name + ' RAISED', '#ffd75e');
  if (g.beacon === 2) unlock(g, 'mastup'); if (g.beacon === 3) unlock(g, 'lamphung');
  if (g.beacon === 4) unlock(g, 'lensset');
  if (g.beacon === 5) { g.beaconLit = true; unlock(g, 'firstlight'); }
  return 'OK';
}

// ------------------------------------------------------------- player acts
export function gather(g) {
  if (g.gatherCd > 0) return;
  let best = null, bd = 5;
  for (const n of g.nodes) if (n.left > 0 && Math.abs(dist(n.pos, g.player.pos)) < bd) { bd = Math.abs(dist(n.pos, g.player.pos)); best = n; }
  if (!best) return;
  const tool = g.inHand && RECIPE[g.inHand];
  const mult = tool && tool.fx[best.tag] ? tool.fx[best.tag] : 1;
  for (const [m, base] of Object.entries(best.yields)) {
    const n = Math.max(1, Math.round(base * mult)) + (hasBoon(g, 'HL') && base >= 2 ? 1 : 0);
    addItem(g, m, n); g.stats.gathered += n; popup(g, best.pos, `+${n} ${MATERIALS[m][0]}`, '#cfe8a8');
    if (m === 'salt') unlock(g, 'saltborn');
  }
  best.left--; g.gatherCd = 0.7; unlock(g, 'firstcut');
  if (Object.keys(g.inv).filter(k => g.inv[k] > 0).length + Object.keys(g.owned).length >= 10) unlock(g, 'fullhands');
}
export function hotbar(g) {
  const items = [];
  for (const r of RECIPES) if (g.owned[r.id] && r.kind === 'tool') items.push(r.id);
  if ((g.inv.torch || 0) > 0 || g.owned.torch) items.push('torch');
  for (const r of RECIPES) if ((g.inv[r.id] || 0) > 0 && (r.kind === 'food' || r.kind === 'care')) items.push(r.id);
  return items.slice(0, 8);
}
export function useSelected(g) {
  const hb = hotbar(g), id = hb[g.sel % Math.max(1, hb.length)]; if (!id) return;
  const r = RECIPE[id], p = g.player;
  if (r.kind === 'food') { if ((g.inv[id] || 0) > 0) { g.inv[id]--; p.hunger = Math.min(100, p.hunger + r.fx.eat * (hasBoon(g, 'WK') ? 1.25 : 1)); if (r.fx.warm) p.warmth = Math.min(100, p.warmth + r.fx.warm * (hasBoon(g, 'HT') ? 2 : 1)); popup(g, p.pos, 'ATE: ' + r.name, '#9fe08a'); } return; }
  if (r.kind === 'care') { if ((g.inv[id] || 0) > 0) { g.inv[id]--; p.hp = Math.min(p.maxhp || 100, p.hp + r.fx.heal); if (r.fx.warm) p.warmth = Math.min(100, p.warmth + r.fx.warm); popup(g, p.pos, '+' + r.fx.heal + ' HEALTH', '#9fe08a'); } return; }
  if (id === 'torch') { if (g.torchT <= 0) { g.torchT = r.fx.burn * (hasBoon(g, 'SL') ? 2 : 1); popup(g, p.pos, 'TORCH LIT', '#ffb84d'); } return; }
  // a tool: swing it
  if (p.swingT > 0) return;
  p.swingT = hasBoon(g, 'SW') ? 0.32 : 0.45; g.inHand = id;
  const reach = 3.2 * (r.fx.reach || 1);
  for (const c of g.creatures) {
    const d = dist(c.pos, p.pos);
    if (Math.sign(d) === p.face && Math.abs(d) < reach && c.hp > 0) hurtCreature(g, c, r.fx.dmg || 5);
  }
}
export function hurtCreature(g, c, dmg) {
  if (c.lid) { // a lord takes the hit and keeps walking; it leaves at dawn, not before
    c.hp -= dmg; popup(g, c.pos, '-' + dmg, '#ff9a5e');
    if (c.hp <= 0) { c.dead = true; popup(g, c.pos, 'KEEPSAKE: ' + LORDS[c.lid].keepsake, '#ffd75e'); if (g.lord && g.lord.lid === c.lid) g.lord = null; }
    return;
  }
  const def = CREATURE[c.cid];
  if (def.id === 'thornback' && Math.random() < 0.3) { damagePlayer(g, 3); popup(g, c.pos, 'THORNS ANSWER', '#e88a8a'); }
  c.hp -= dmg; c.aggro = true; popup(g, c.pos, '-' + dmg, '#ff9a5e');
  if (c.hp <= 0) {
    for (const [m, n] of Object.entries(def.drops)) { addItem(g, m, n); popup(g, c.pos, '+' + n + ' ' + MATERIALS[m][0], '#cfe8a8'); }
    g.stats.turned++; if (g.stats.turned >= 5) unlock(g, 'hunter'); if (g.stats.turned >= 20) unlock(g, 'slayer');
    c.dead = true;
  }
}
export function damagePlayer(g, n) {
  const p = g.player; if (p.hurtT > 0) return; p.hurtT = 0.5; p.hp -= n; g.stats.hurt += n; g.nightDmg = true;
  popup(g, p.pos, '-' + n + ' HEALTH', '#ff7a6b');
}

// ------------------------------------------------------------- nights
export function nightGap(g) { return mod(g.player.pos - g.edge, RING); } // paces the dark must walk to reach you
export const inDark = (g, pos) => mod(pos - g.edge, RING) >= RING - NIGHT_WIDTH; // the sector trails its leading edge
export function gradeFor(nights, feats, beaconLit) {
  const score = nights + (beaconLit ? 1 : 0);
  return score >= 12 ? 'S' : score >= 10 ? 'A' : score >= 8 ? 'B' : score >= 6 ? 'C' : score >= 4 ? 'D' : score >= 2 ? 'E' : 'F';
}
function startNight(g) {
  g.nightNum++; g.inNight = true; g.nightDmg = false; g.endedNightFromCamp = true;
  g.nightStats = { gathered: g.stats.gathered, built: g.stats.built, turned: g.stats.turned, hurt: g.stats.hurt };
  const spec = NIGHTS[g.nightNum - 1];
  const types = ['umbraling', 'hound', 'ashmoth', 'wisp', 'drowner', 'bat'];
  for (let i = 0; i < spec.hunters; i++) {
    const cid = g.nightNum >= 7 && i % 4 === 3 ? 'wraith' : types[i % (2 + Math.min(4, g.nightNum))];
    spawnCreature(g, cid, mod(g.player.pos + rnd(-140, 140), RING));
  }
  if (spec.lord) spawnLord(g, spec.lord);
  g.msg = 'NIGHT ' + g.nightNum + ' OF 12 — ' + spec.mix; g.msgT = 4;
}
function endNight(g) {
  g.inNight = false; g.stats.nights++;
  const ns = g.nightStats || { gathered: 0, built: 0, turned: 0, hurt: 0 };
  g.lastNight = { n: g.nightNum, gathered: g.stats.gathered - ns.gathered, built: g.stats.built - ns.built,
    turned: g.stats.turned - ns.turned, hurt: g.stats.hurt - ns.hurt };
  if (!g.nightDmg) unlock(g, 'untouched');
  if (g.weather === 'RAIN') unlock(g, 'rainproof');
  if (g.lord) { if (g.structures.some(s => s.id === 'falsedawn' || s.id === 'thornrow' || s.id === 'bellpost' || s.id === 'sunlens' || s.id === 'hearth')) unlock(g, 'lordanswered'); g.lord = null; }
  g.creatures = g.creatures.filter(c => !c.lid && CREATURE[c.cid] && (CREATURE[c.cid].when === 'day' || CREATURE[c.cid].when === 'dusk'));
  if (g.nightNum >= 12) { unlock(g, 'twelveheld'); g.over = 'won'; g.screen = 'victory'; return; }
  // dawn: boons offered, nodes regrow, gardens yield, weather turns
  const pool = BOONS.map(b => b[0]).filter(c => !g.boons.includes(c));
  g.boonOffer = []; while (g.boonOffer.length < 3 && pool.length) g.boonOffer.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  for (const n of g.nodes) n.left = 3;
  for (const s of g.structures) if (s.id === 'garden') addItem(g, 'berry', 2);
  if (hasBoon(g, 'DP')) g.player.hp = Math.min(g.player.maxhp || 100, g.player.hp + 10);
  g.day++; g.weather = g.weatherNext; g.weatherNext = Math.random() < 0.5 ? 'CLEAR' : Math.random() < 0.6 ? 'RAIN' : Math.random() < 0.5 ? 'ASHFALL' : 'SNOW';
  g.screen = 'dawn';
}
export function chooseBoon(g, code) {
  if (!g.boonOffer.includes(code)) return;
  g.boons.push(code); g.boonOffer = [];
  if (code === 'ST') { g.player.maxhp = 120; g.player.hp += 20; }
  if (g.boons.length >= 6) unlock(g, 'boonbound');
  g.screen = 'play';
}
function spawnCreature(g, cid, pos) {
  const def = CREATURE[cid];
  g.creatures.push({ cid, pos, hp: def.hp, maxhp: def.hp, atkT: 0, waitAt: null, dead: false, wob: Math.random() * 9 });
}
function spawnLord(g, lid) {
  const def = LORDS[lid];
  const pos = mod(g.edge - 30, RING);
  g.creatures.push({ cid: 'lord:' + lid, lid, pos, hp: def.hp, maxhp: def.hp, atkT: 0, dead: false, wob: 0 });
  g.lord = { lid, move: 0, t: 6, target: null };
  g.msg = def.name + ' WALKS TONIGHT — ANSWER: ' + def.answer; g.msgT = 6;
}

// ------------------------------------------------------------- the tick
export function update(g, dt) {
  if (g.screen !== 'play' || g.over) return;
  g.t += dt; const p = g.player;
  if (g.msgT > 0) g.msgT -= dt;
  if (g.gatherCd > 0) g.gatherCd -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (g.torchT > 0) g.torchT -= dt;
  for (const pp of g.popups) pp.t += dt;
  g.popups = g.popups.filter(pp => pp.t < 1.4);

  // movement (input writes p.move / p.run before update)
  const spd = p.move === 0 ? 0 : (p.run ? runSpeed(g) : WALK_SPEED);
  if (p.move !== 0) {
    p.face = p.move; const from = p.pos;
    p.pos = mod(p.pos + p.move * spd * dt, RING);
    if (p.lapFrom === null) p.lapFrom = from;
    else if (Math.abs(dist(p.pos, p.lapFrom)) < 4 && g.t > 5) { /* lapped marker handled by distance below */ }
    if (Math.abs(dist(p.pos, 20)) < 3 && Math.abs(dist(from, 20)) >= 3 && g.stats.gathered > 0) { g.stats.laps++; unlock(g, 'longlap'); }
  }
  // hunger, warmth, health
  const drain = p.move === 0 ? 0.15 : p.run ? 1.86 : 0.35;
  p.hunger = Math.max(0, p.hunger - drain * dt * (hasBoon(g, 'IR') ? 0.75 : 1));
  const nearFire = lights(g).some(L => L.id !== 'torch' && Math.abs(dist(L.pos, p.pos)) < L.r);
  let wDrain = 0;
  if (g.inNight && !litAt(g, p.pos)) wDrain = 0.55;
  if (g.weather === 'RAIN' && g.inNight) wDrain += 0.3;
  if (g.weather === 'SNOW') wDrain += g.inNight ? 0.5 : 0.22;
  if (g.worn.coat) wDrain *= 0.5;
  if (hasBoon(g, 'EM')) wDrain *= 0.67;
  if (p.move === 0 && hasBoon(g, 'VK')) wDrain = 0;
  if (nearFire) p.warmth = Math.min(100, p.warmth + 4 * dt);
  else if (!g.inNight && g.weather === 'CLEAR') p.warmth = Math.min(100, p.warmth + 0.8 * dt);
  else p.warmth = Math.max(0, p.warmth - wDrain * dt);
  if (p.hunger <= 0) p.hp -= 0.8 * dt;
  if (p.warmth <= 0) p.hp -= 0.8 * dt;
  if (nearFire && hasBoon(g, 'BR')) p.hp = Math.min(p.maxhp || 100, p.hp + 0.5 * dt);
  const lean = g.structures.find(s => s.id === 'leanto' && Math.abs(dist(s.pos, p.pos)) < 6);
  if (lean && p.move === 0) { p.hp = Math.min(p.maxhp || 100, p.hp + 3 * dt); p.warmth = Math.min(100, p.warmth + 3 * dt); }
  if (p.hp <= 0 && !p.dead) { p.dead = true; g.over = 'dead'; g.screen = 'death'; return; }

  // the night walks
  const wasNight = g.inNight, prevX = mod(p.pos - g.edge, RING);
  g.edge = mod(g.edge + nightSpeed(g) * dt, RING);
  const isNight = inDark(g, p.pos);
  if (isNight && !wasNight) startNight(g);
  if (!isNight && wasNight) { // out of the dark: dawn behind you, or a clean outrun ahead
    if (prevX > 1000 && mod(p.pos - g.edge, RING) < 200) unlock(g, 'outrunner');
    endNight(g); if (g.over) return;
  }
  // camp tracking for NIGHTWALKER
  if (g.inNight && Math.abs(dist(p.pos, 0)) > 150 && g.structures.every(s => Math.abs(dist(s.pos, p.pos)) > 30)) g.endedNightFromCamp = false;

  // fires burn down
  for (const s of g.structures) {
    const r = RECIPE[s.id];
    if (r.fx.fuel && s.fuel > 0) {
      let burn = dt * (hasBoon(g, 'FW') ? 0.8 : 1);
      if (g.weather === 'RAIN' && !r.fx.roofed && !g.structures.some(o => o.id === 'roof' && Math.abs(dist(o.pos, s.pos)) < 10)) burn *= 1.6;
      s.fuel = Math.max(0, s.fuel - burn);
    }
    if (r.fx.snare && Math.random() < dt * 0.02) { addItem(g, Math.random() < 0.5 ? 'meat' : 'shell', 1); popup(g, s.pos, 'THE SNARE PROVIDES', '#cfe8a8'); }
  }
  // fire warning for the HUD: the camp fire a hunter crowd is watching
  g.fireWarn = '';
  for (const s of g.structures) {
    const r = RECIPE[s.id];
    if (r.fx.fuel && s.fuel > 0 && s.fuel < 90) {
      const waiting = g.creatures.filter(c => !c.dead && c.waitAt === s).length;
      if (waiting > 0) { g.fireWarn = `FIRE OUT IN ${Math.ceil(s.fuel)} S: ${waiting} WILL CROSS`; break; }
    }
  }

  updateCreatures(g, dt);
  updateLord(g, dt);
  // ambient life
  g.spawnT -= dt;
  if (g.spawnT <= 0) {
    g.spawnT = 2.5;
    const amb = g.creatures.filter(c => !c.dead && !c.lid).length;
    if (amb < 7) {
      const pool = CREATURES.filter(c => g.inNight ? c.when === 'night' : (c.when === 'day' || (c.when === 'dusk' && nightGap(g) < 200)));
      const def = pool[Math.floor(Math.random() * pool.length)];
      if (def && !(g.inNight && def.when === 'day')) spawnCreature(g, def.id, mod(p.pos + rnd(90, 170) * (Math.random() < 0.5 ? -1 : 1), RING));
    }
    g.creatures = g.creatures.filter(c => !c.dead && (c.lid || Math.abs(dist(c.pos, p.pos)) < 260));
  }
  g.grade = gradeFor(g.stats.nights, g.feats, g.beaconLit);
}

function updateCreatures(g, dt) {
  const p = g.player, Ls = lights(g);
  for (const c of g.creatures) {
    if (c.dead || c.lid) continue;
    const def = CREATURE[c.cid];
    const d = dist(p.pos, c.pos), ad = Math.abs(d);
    c.waitAt = null;
    let target = null, spd = def.speed * (g.weather === 'ASHFALL' && def.when === 'night' ? 1.1 : 1);
    if (def.id === 'ashmoth') { const L = brightestLight(g, c.pos); target = L ? L.pos : p.pos; if (g.structures.some(s => s.id === 'mothlamp' && Math.abs(dist(s.pos, c.pos)) < 8)) target = null; }
    else if (def.when === 'night' || c.aggro) target = p.pos;
    else if (def.dmg > 0 && ad < 26) target = p.pos; // boars and thornbacks charge what they see
    else if (ad < 12 && def.dmg === 0) target = mod(c.pos - Math.sign(d) * 20, RING); // prey flees
    if (target === null) { // wander
      c.pos = mod(c.pos + Math.sin(g.t * 0.4 + c.wob) * 3 * dt, RING); continue;
    }
    const step = Math.sign(dist(target, c.pos));
    let nx = mod(c.pos + step * spd * dt, RING);
    // light stops what fears it
    if (def.fears) {
      const L = Ls.find(L => Math.abs(dist(nx, L.pos)) < L.r - 1);
      if (L && Math.abs(dist(c.pos, L.pos)) >= L.r - 1.5) {
        nx = c.pos; c.waitAt = L.s;
        if (def.id === 'wisp') p.warmth = Math.max(0, p.warmth - 1.2 * dt);
      }
    }
    // walls stop everything but lords
    const wall = g.structures.find(s => RECIPE[s.id].fx.wall && Math.abs(dist(nx, s.pos)) < 2.2);
    if (wall && Math.abs(dist(c.pos, wall.pos)) >= 2.2) {
      nx = c.pos; wall.hp -= def.dmg * dt * 0.6;
      if (RECIPE[wall.id].fx.thorn) hurtCreature(g, c, RECIPE[wall.id].fx.thorn * (hasBoon(g, 'TH') ? 2 : 1) * dt);
      if (wall.hp <= 0) { wall.hp = 0; popup(g, wall.pos, RECIPE[wall.id].name + ' DOWN', '#ff7a6b'); }
    }
    c.pos = nx;
    if (Math.abs(dist(p.pos, c.pos)) < 3 && def.dmg > 0) {
      c.atkT -= dt;
      if (c.atkT <= 0) { c.atkT = 0.9; damagePlayer(g, def.dmg); }
    }
  }
  g.structures = g.structures.filter(s => s.hp > 0);
}

function updateLord(g, dt) {
  if (!g.lord) return;
  const L = g.lord, def = LORDS[L.lid];
  const c = g.creatures.find(x => x.lid === L.lid && !x.dead);
  if (!c) { g.lord = null; return; }
  L.t -= dt;
  const bright = brightestLight(g, c.pos);
  const moves = def.moves;
  const cur = moves[L.move % moves.length];
  if (/BRIGHTEST LIGHT|RISE|COME DOWN|SING/.test(cur) && bright) {
    const step = Math.sign(dist(bright.pos, c.pos));
    c.pos = mod(c.pos + step * def.speed * dt, RING);
    if (Math.abs(dist(bright.pos, c.pos)) < 5 && L.t <= 0) { L.move++; L.t = 4; }
  } else if (/WALL/.test(cur)) {
    if (L.t <= 0) { L.move++; L.t = 2.5; if (bright) c.pos = mod(bright.pos + (Math.random() < 0.5 ? -8 : 8), RING); }
  } else if (/FIRE/.test(cur)) {
    if (bright && bright.s) { c.pos = bright.pos; if (L.t <= 0) { bright.s.fuel = 0; popup(g, c.pos, 'THE FIRE IS TAKEN APART', '#ff7a6b'); L.move++; L.t = 8; } }
    else if (L.t <= 0) { L.move++; L.t = 8; }
  } else if (L.t <= 0) { L.move++; L.t = 10; }
  if (Math.abs(dist(g.player.pos, c.pos)) < 4) { c.atkT -= dt; if (c.atkT <= 0) { c.atkT = 1.1; damagePlayer(g, 13); } }
  L.cur = cur; L.distToLight = bright ? Math.abs(dist(bright.pos, c.pos)) : 0;
}
export { spawnCreature, spawnLord, startNight };
