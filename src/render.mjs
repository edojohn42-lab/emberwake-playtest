// EMBERWAKE v2 — render.mjs: draws the ring world on canvas and keeps the DOM HUD
// honest. Flat vector shapes, bold outlines, saturated biome colour, and light that
// is drawn as real radial glow so a fire reads from across the screenshot.
import { RING, NIGHT_WIDTH, MATERIALS, RECIPE, CREATURE, LORDS, NIGHTS, BEACON_STAGES, MANIFEST, biomeAt } from './data.mjs';
import { mod, dist, fmt, lights, nightGap, runSpeed, nightSpeed, beaconNext, hotbar } from './world.mjs';

export const PX = 4; // pixels per pace
const $ = id => document.getElementById(id);
const groundY = (H, dx) => H * 0.80 + dx * dx * 0.00055;

export function darkness(g) {
  if (g.inNight) return 1;
  const gap = nightGap(g);
  return gap < 240 ? (240 - gap) / 240 * 0.55 : 0;
}

export function drawWorld(cv, g) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, cx = W / 2;
  const dark = darkness(g), p = g.player;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  const top = dark > 0.6 ? '#070d1d' : dark > 0.2 ? '#3a3f5e' : '#a8d4e8';
  const mid = dark > 0.6 ? '#101a30' : dark > 0.2 ? '#8a6a72' : '#f2d492';
  sky.addColorStop(0, top); sky.addColorStop(0.62, mid); sky.addColorStop(1, mid);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // stars
  if (dark > 0.35) { ctx.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 60; i++) { const x = (i * 173) % W, y = (i * 97) % (H * 0.5); ctx.fillRect(x, y, 2, 2); } }
  // sun / moon
  const sunX = cx + 330, sunY = H * 0.30;
  ctx.beginPath(); ctx.arc(sunX, sunY, dark > 0.6 ? 26 : 34, 0, 7); ctx.fillStyle = dark > 0.6 ? '#e8ecf2' : '#ffd75e'; ctx.fill();
  // distant hills, two parallax bands tinted by the biome under them
  for (const [par, amp, alpha] of [[0.35, 26, 0.5], [0.6, 16, 0.75]]) {
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const wp = mod(p.pos + (x - cx) / PX * par, RING), b = biomeAt(wp);
      const y = groundY(H, x - cx) - 120 * par - Math.sin(wp * 0.05) * amp;
      ctx.lineTo(x, y); ctx.fillStyle = b.dark;
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.globalAlpha = alpha; ctx.fill(); ctx.globalAlpha = 1;
  }
  // ground in biome strips along the curve
  for (let x = 0; x < W; x += 24) {
    const wp = mod(p.pos + (x - cx) / PX, RING), b = biomeAt(wp);
    ctx.fillStyle = b.ground;
    ctx.fillRect(x, groundY(H, x - cx), 25, H - groundY(H, x - cx));
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, groundY(H, x - cx), 25, 5);
  }
  const sx = pos => cx + dist(pos, p.pos) * PX;
  const sy = pos => groundY(H, sx(pos) - cx);
  // the night sector: a wall of dark behind its leading edge, with a lit rim
  const edgeX = sx(g.edge), trailX = edgeX - NIGHT_WIDTH * PX;
  if (edgeX > -50 && trailX < W + 50) {
    ctx.fillStyle = `rgba(5,7,18,${0.35 + dark * 0.5})`;
    ctx.fillRect(Math.max(0, trailX), 0, Math.min(W, edgeX) - Math.max(0, trailX), H);
    const gr = ctx.createLinearGradient(edgeX - 90, 0, edgeX, 0);
    gr.addColorStop(0, 'rgba(5,7,18,0)'); gr.addColorStop(1, 'rgba(20,16,40,.85)');
    ctx.fillStyle = gr; ctx.fillRect(edgeX - 90, 0, 90, H);
    ctx.fillStyle = 'rgba(150,120,255,.5)'; ctx.fillRect(edgeX - 2, 0, 2, H);
  }
  // gather nodes
  for (const n of g.nodes) { if (n.left <= 0) continue; const x = sx(n.pos); if (x < -40 || x > W + 40) continue; drawNode(ctx, n, x, sy(n.pos), dark); }
  // structures
  for (const s of g.structures) { const x = sx(s.pos); if (x < -60 || x > W + 60) continue; drawStructure(ctx, g, s, x, sy(s.pos)); }
  drawBeacon(ctx, g, sx(0), sy(0), dark);
  // light glow over the dark
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const L of lights(g)) {
    const x = sx(L.pos); if (x < -300 || x > W + 300) continue;
    const r = L.r * PX * 1.15, gr = ctx.createRadialGradient(x, sy(L.pos) - 16, 4, x, sy(L.pos) - 16, r);
    gr.addColorStop(0, `rgba(255,190,80,${0.44 + dark * 0.32})`); gr.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, sy(L.pos) - 16, r, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (dark > 0.5 && !g.inNight) { /* dusk shade only */ }
  if (g.inNight) { ctx.fillStyle = 'rgba(3,5,14,.16)'; ctx.fillRect(0, 0, W, H); }
  // creatures, then the player, then the lord above all
  const labelled = [];
  for (const c of g.creatures) { if (c.dead) continue; const x = sx(c.pos); if (x < -70 || x > W + 70) continue; drawCreature(ctx, g, c, x, sy(c.pos), dark); if (Math.abs(dist(c.pos, p.pos)) < 95) labelled.push(c); }
  drawPlayer(ctx, g, cx, groundY(H, 0), dark);
  labelled.sort((a, b) => Math.abs(dist(a.pos, p.pos)) - Math.abs(dist(b.pos, p.pos)));
  for (const c of labelled.slice(0, 3)) drawLabel(ctx, g, c, sx(c.pos), sy(c.pos));
  // weather
  if (g.weather === 'RAIN') { ctx.strokeStyle = 'rgba(200,220,255,.4)'; ctx.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 61 + g.t * 620) % (W + 60), y = (i * 89 + g.t * 900) % H; ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 18); } ctx.stroke(); }
  if (g.weather === 'ASHFALL') { ctx.fillStyle = 'rgba(200,190,180,.5)'; for (let i = 0; i < 46; i++) { const x = (i * 83 + Math.sin(g.t + i) * 22 + g.t * 14) % W, y = (i * 67 + g.t * 36) % H; ctx.fillRect(x, y, 3, 3); } }
  // popups
  ctx.textAlign = 'center';
  for (const pp of g.popups) {
    const x = sx(pp.pos); if (x < -60 || x > W + 60) continue;
    ctx.globalAlpha = Math.max(0, 1 - pp.t / 1.4);
    ctx.font = '700 15px "Segoe UI"'; ctx.fillStyle = '#0a1120';
    const w = ctx.measureText(pp.text).width + 14;
    ctx.beginPath(); ctx.roundRect(x - w / 2, sy(pp.pos) - 118 - pp.t * 26, w, 22, 6); ctx.fill();
    ctx.fillStyle = pp.col; ctx.fillText(pp.text, x, sy(pp.pos) - 102 - pp.t * 26);
    ctx.globalAlpha = 1;
  }
}

function drawNode(ctx, n, x, y, dark) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2.5; ctx.strokeStyle = '#20242c';
  const K = n.kind;
  if (K === 'palm' || K === 'resinpine' || K === 'deadwood') {
    ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -34, 9, -52); ctx.stroke();
    ctx.strokeStyle = K === 'resinpine' ? '#2f5c27' : '#4d8f3f'; for (let i = 0; i < 5; i++) { const a = -0.4 - i * 0.5; ctx.beginPath(); ctx.moveTo(9, -52); ctx.quadraticCurveTo(9 + Math.cos(a) * 20, -52 + Math.sin(a) * 14 - 6, 9 + Math.cos(a) * 30, -52 + Math.sin(a) * 20 + 8); ctx.stroke(); }
  } else if (K === 'boulder' || K === 'orevein' || K === 'flints') {
    ctx.fillStyle = K === 'orevein' ? '#5c4a52' : '#7d8590'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-9, -17); ctx.lineTo(5, -22); ctx.lineTo(16, -6); ctx.lineTo(14, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (K === 'orevein') { ctx.fillStyle = '#ff9a3c'; ctx.fillRect(-4, -15, 5, 5); ctx.fillRect(6, -9, 4, 4); }
  } else if (K === 'berrybush' || K === 'mosspatch' || K === 'garden') {
    ctx.fillStyle = K === 'mosspatch' ? '#3f7d4a' : '#3f7038'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-11 + i * 7, -7 - (i % 2) * 5, 8, 0, 7); ctx.fill(); }
    ctx.fillStyle = K === 'mosspatch' ? '#57d977' : '#8e4bb5'; for (let i = 0; i < 4; i++) ctx.fillRect(-12 + i * 7, -13 + (i % 2) * 4, 4, 4);
  } else { // banks, pits, pans, nests, rocks: a worked patch of ground
    ctx.fillStyle = { shellbank: '#e8dcc3', claypit: '#b0603c', saltpan: '#f2f2f2', nest: '#a8894a', bonepile: '#efe9dc', crabrock: '#8a8f96', charlog: '#3a3f45', oilseep: '#2c2c34' }[K] || '#999';
    ctx.beginPath(); ctx.ellipse(0, -3, 17, 6, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawStructure(ctx, g, s, x, y) {
  const r = RECIPE[s.id]; ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2.5; ctx.strokeStyle = '#20242c';
  const fl = 0.85 + Math.sin(g.t * 11 + x) * 0.15;
  const flame = h => { ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, -h * fl, 6, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.quadraticCurveTo(0, -h * 0.6 * fl, 3, 0); ctx.closePath(); ctx.fill(); };
  switch (s.id) {
    case 'campfire': case 'hearth': case 'pyre': case 'falsedawn': {
      ctx.fillStyle = '#7d8590'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-13 + i * 6.5, 0, 4.5, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(-9, -2); ctx.lineTo(9, -5); ctx.moveTo(9, -2); ctx.lineTo(-9, -5); ctx.stroke();
      if (s.fuel > 0 || s.id === 'falsedawn') flame(s.id === 'pyre' ? 44 : s.id === 'falsedawn' ? 36 : 26);
      if (s.id === 'hearth') { ctx.strokeStyle = '#20242c'; ctx.beginPath(); ctx.moveTo(-14, -30); ctx.lineTo(0, -44); ctx.lineTo(14, -30); ctx.stroke(); }
      break; }
    case 'brazier': ctx.fillStyle = '#4a4f58'; ctx.fillRect(-10, -16, 20, 8); ctx.fillRect(-3, -8, 6, 8); if (s.fuel > 0) flame(22); break;
    case 'lamppost': case 'lantern': case 'mothlamp': case 'sunlens': {
      ctx.strokeStyle = '#4a3a22'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -46); ctx.stroke();
      ctx.fillStyle = s.id === 'sunlens' ? '#9fd8e8' : '#ffd75e'; ctx.beginPath(); ctx.arc(0, -52, s.id === 'lantern' ? 9 : 7, 0, 7); ctx.fill(); ctx.stroke();
      break; }
    case 'palisade': case 'thornrow': {
      ctx.fillStyle = s.id === 'thornrow' ? '#54683c' : '#8a6136';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 8, 0); ctx.lineTo(-11 + i * 8, -34 - (i % 2) * 6); ctx.lineTo(-8 + i * 8, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      break; }
    case 'stonewall': ctx.fillStyle = '#7d8590'; for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < 3; i++) ctx.fillRect(-16 + i * 11 + (r2 % 2) * 4, -12 - r2 * 11, 10, 10); ctx.strokeRect(-16, -34, 33, 34); break;
    case 'leanto': case 'roof': ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-16, -22); ctx.moveTo(16, 0); ctx.lineTo(16, -30); ctx.stroke(); ctx.fillStyle = '#4d8f3f'; ctx.beginPath(); ctx.moveTo(-20, -22); ctx.lineTo(20, -32); ctx.lineTo(20, -26); ctx.lineTo(-20, -16); ctx.closePath(); ctx.fill(); break;
    case 'perch': ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(0, -52); ctx.lineTo(8, 0); ctx.moveTo(-11, -30); ctx.lineTo(11, -30); ctx.stroke(); ctx.fillStyle = '#8a6136'; ctx.fillRect(-13, -56, 26, 6); break;
    case 'bellpost': ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -42); ctx.moveTo(-9, -42); ctx.lineTo(9, -42); ctx.stroke(); ctx.fillStyle = '#e8dcc3'; ctx.beginPath(); ctx.arc(0, -34, 6, 0, 7); ctx.fill(); break;
    case 'chest': case 'cache': ctx.fillStyle = '#8a6136'; ctx.fillRect(-13, -14, 26, 14); ctx.strokeRect(-13, -14, 26, 14); ctx.fillStyle = '#d9a441'; ctx.fillRect(-2, -9, 4, 5); break;
    case 'rack': ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-13, -24); ctx.moveTo(13, 0); ctx.lineTo(13, -24); ctx.moveTo(-13, -20); ctx.lineTo(13, -20); ctx.stroke(); ctx.fillStyle = '#c14b4b'; ctx.fillRect(-9, -19, 6, 3); ctx.fillRect(2, -19, 6, 3); break;
    case 'garden': ctx.fillStyle = '#5d4630'; ctx.fillRect(-15, -6, 30, 6); ctx.fillStyle = '#8e4bb5'; ctx.fillRect(-9, -11, 4, 4); ctx.fillRect(4, -11, 4, 4); break;
    case 'snare': ctx.strokeStyle = '#d9a05a'; ctx.beginPath(); ctx.arc(0, -3, 9, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -26); ctx.stroke(); break;
    case 'bench': ctx.fillStyle = '#8a6136'; ctx.fillRect(-15, -12, 30, 6); ctx.fillRect(-13, -6, 5, 6); ctx.fillRect(8, -6, 5, 6); ctx.fillStyle = '#9aa3ad'; ctx.fillRect(-4, -17, 9, 5); break;
    case 'kiln': ctx.fillStyle = '#a44a32'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-11, -26); ctx.lineTo(11, -26); ctx.lineTo(14, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); if (s.fuel !== 0) flame(14); break;
    case 'forge': ctx.fillStyle = '#4a4f58'; ctx.fillRect(-15, -18, 30, 18); ctx.strokeRect(-15, -18, 30, 18); ctx.fillStyle = '#ff7a2e'; ctx.fillRect(-6, -12, 12, 7); break;
    default: ctx.fillStyle = '#8a6136'; ctx.fillRect(-10, -12, 20, 12);
  }
  ctx.restore();
}

function drawBeacon(ctx, g, x, y, dark) {
  if (x < -90 || x > ctx.canvas.width + 90) return;
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2.5; ctx.strokeStyle = '#20242c';
  const h = [0, 26, 74, 96, 118, 132][g.beacon];
  ctx.fillStyle = '#6e5830'; ctx.fillRect(-20, -8, 40, 8);
  if (g.beacon >= 1) { ctx.fillStyle = '#7d8590'; ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(-9, -30); ctx.lineTo(9, -30); ctx.lineTo(16, -8); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (g.beacon >= 2) { ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(-4, -30); ctx.lineTo(-4, -76); ctx.moveTo(4, -30); ctx.lineTo(4, -76); ctx.moveTo(-9, -52); ctx.lineTo(9, -52); ctx.stroke(); }
  if (g.beacon >= 3) { ctx.fillStyle = '#31424e'; ctx.fillRect(-11, -98, 22, 24); ctx.strokeRect(-11, -98, 22, 24); }
  if (g.beacon >= 4) { ctx.fillStyle = '#9fd8e8'; ctx.beginPath(); ctx.arc(0, -86, 8, 0, 7); ctx.fill(); ctx.stroke(); }
  if (g.beaconLit) {
    ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(0, -86, 5.5, 0, 7); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(0, -86, 4, 0, -86, 210); gr.addColorStop(0, 'rgba(255,215,94,.5)'); gr.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, -86, 210, 0, 7); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = '#ffd75e'; ctx.font = '700 11px "Segoe UI"'; ctx.textAlign = 'center';
  ctx.fillText('THE BEACON · STAGE ' + g.beacon + ' OF 5', 0, 16);
  ctx.restore();
}

function body(ctx, col, s, legSwing) {
  ctx.fillStyle = col; ctx.strokeStyle = '#14161c'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(0, -s * 0.9, s * 0.95, s * 0.62, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(s * 0.72, -s * 1.28, s * 0.42, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); for (let i = 0; i < 4; i++) { const lx = -s * 0.6 + i * s * 0.4; ctx.moveTo(lx, -s * 0.4); ctx.lineTo(lx + legSwing * (i % 2 ? 4 : -4), 0); } ctx.stroke();
}
function drawCreature(ctx, g, c, x, y, dark) {
  ctx.save(); ctx.translate(x, y + Math.sin(g.t * 3 + c.wob) * 1.5);
  if (c.lid) { // a lord: a tall hooded walker, head and long arms over a sweeping cloak
    const def = LORDS[c.lid], s = def.size;
    ctx.fillStyle = def.col; ctx.strokeStyle = '#14161c'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -s * 2.6); ctx.quadraticCurveTo(s * 0.95, -s * 1.2, s * 0.78, 0); ctx.lineTo(-s * 0.78, 0); ctx.quadraticCurveTo(-s * 0.95, -s * 1.2, 0, -s * 2.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 1.95); ctx.lineTo(-s * 1.08, -s * 0.45); ctx.moveTo(s * 0.5, -s * 1.95); ctx.lineTo(s * 1.08, -s * 0.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -s * 2.78, s * 0.36, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-s * 0.13, -s * 2.78, 2.4, 0, 7); ctx.arc(s * 0.13, -s * 2.78, 2.4, 0, 7); ctx.fill();
    ctx.restore(); return;
  }
  const def = CREATURE[c.cid];
  if (def.id === 'gull' || def.id === 'bat' || def.id === 'ashmoth') ctx.translate(0, -46 - Math.sin(g.t * 2 + c.wob) * 6);
  body(ctx, def.col, def.size, Math.sin(g.t * 6 + c.wob) * 3);
  if (dark > 0.4 && def.when === 'night') { ctx.fillStyle = '#7fe3d0'; ctx.beginPath(); ctx.arc(def.size * 0.62, -def.size * 1.34, 2.2, 0, 7); ctx.arc(def.size * 0.86, -def.size * 1.34, 2.2, 0, 7); ctx.fill(); }
  if (c.hp < c.maxhp) { ctx.fillStyle = '#232c3e'; ctx.fillRect(-14, -def.size * 2 - 12, 28, 4); ctx.fillStyle = '#ff7a5e'; ctx.fillRect(-14, -def.size * 2 - 12, 28 * c.hp / c.maxhp, 4); }
  ctx.restore();
}
function drawPlayer(ctx, g, x, y, dark) {
  const p = g.player; ctx.save(); ctx.translate(x, y); ctx.scale(p.face, 1);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#14161c';
  const step = p.move !== 0 ? Math.sin(g.t * (p.run ? 13 : 8)) * 6 : 0;
  ctx.beginPath(); ctx.moveTo(-3, -18); ctx.lineTo(-3 + step, 0); ctx.moveTo(3, -18); ctx.lineTo(3 - step, 0); ctx.stroke();
  ctx.fillStyle = '#e07b2e'; ctx.beginPath(); ctx.moveTo(-9, -44); ctx.lineTo(9, -44); ctx.lineTo(6, -16); ctx.lineTo(-6, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(1, -52, 8, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#31424e'; ctx.beginPath(); ctx.moveTo(-9, -54); ctx.quadraticCurveTo(2, -66, 11, -54); ctx.lineTo(11, -50); ctx.lineTo(-9, -50); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.arc(4, -52, 1.8, 0, 7); ctx.fill();
  if (g.torchT > 0) { ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(13, -34, 4, 0, 7); ctx.fill(); }
  if (p.swingT > 0.2) { ctx.strokeStyle = '#e8ecf2'; ctx.beginPath(); ctx.arc(10, -30, 22, -0.7, 0.8); ctx.stroke(); }
  ctx.restore();
  if (p.hurtT > 0) { ctx.fillStyle = 'rgba(255,60,40,.16)'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); }
}
function drawLabel(ctx, g, c, x, y) {
  let line1, line2;
  if (c.lid) { const def = LORDS[c.lid]; line1 = def.name; line2 = 'ANSWER: ' + def.answer; }
  else {
    const def = CREATURE[c.cid]; line1 = def.name;
    const waiting = c.waitAt !== null && c.waitAt !== undefined;
    line2 = def.fears && waiting ? 'FEARS LIGHT' : def.dmg > 0 && def.when === 'night' ? `HUNTS AT ${def.speed} · YOU RUN ${runSpeed(g)}` : def.label;
    if (g.boons.includes('NL') && def.when === 'night') line2 += ` · HP ${Math.ceil(c.hp)}`;
  }
  ctx.font = '800 12.5px "Segoe UI"'; const w = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 18;
  const ly = y - (c.lid ? LORDS[c.lid].size * 3 + 58 : 66);
  ctx.fillStyle = 'rgba(9,16,32,.94)'; ctx.strokeStyle = '#5fb8c9'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x - w / 2, ly, w, 34, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(line1, x, ly + 15);
  ctx.font = '700 10.5px "Segoe UI"'; ctx.fillStyle = '#9fe8da'; ctx.fillText(line2, x, ly + 29);
}

// ------------------------------------------------------------- dials
function drawDialBase(ctx, g, cx, cy, R, big) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = '#0d1526'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#d9a441'; ctx.stroke();
  const th = pos => -Math.PI / 2 + dist(pos, g.player.pos) / RING * Math.PI * 2;
  // biome ticks
  for (let i = 0; i < 8; i++) { const a = th(i * 150 + 75); ctx.fillStyle = biomeAt(i * 150 + 75).ground; ctx.beginPath(); ctx.arc(Math.cos(a) * (R - 7), Math.sin(a) * (R - 7), big ? 5 : 3.4, 0, 7); ctx.fill(); }
  // the dark sector
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R - 3, th(g.edge), th(mod(g.edge - NIGHT_WIDTH, RING)), true); ctx.closePath();
  ctx.fillStyle = 'rgba(43,34,80,.95)'; ctx.fill();
  // sun on the day side, moon in the dark
  const sa = th(mod(g.edge + NIGHT_WIDTH + (RING - NIGHT_WIDTH) / 2, RING));
  ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(Math.cos(sa) * (R * 0.62), Math.sin(sa) * (R * 0.62), big ? 13 : 8, 0, 7); ctx.fill();
  const ma = th(mod(g.edge - NIGHT_WIDTH / 2, RING));
  ctx.fillStyle = '#e8ecf2'; ctx.beginPath(); ctx.arc(Math.cos(ma) * (R * 0.62), Math.sin(ma) * (R * 0.62), big ? 10 : 6, 0, 7); ctx.fill();
  // beacon marker and you
  const ba = th(0); ctx.fillStyle = '#ffd75e'; ctx.fillRect(Math.cos(ba) * (R - 4) - 2.5, Math.sin(ba) * (R - 4) - 2.5, 5, 5);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -R - 2); ctx.lineTo(-6, -R + 9); ctx.lineTo(6, -R + 9); ctx.closePath(); ctx.fill();
  ctx.restore();
}
export function drawDial(g) { const cv = $('dial'); if (cv) drawDialBase(cv.getContext('2d'), g, 82, 82, 74, false); }
export function drawRingDial(g) {
  const cv = $('ringDial'); if (!cv) return; const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 430, 430); drawDialBase(ctx, g, 215, 215, 168, true);
  ctx.font = '13px Anton'; ctx.textAlign = 'center';
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + dist(i * 150 + 75, g.player.pos) / RING * Math.PI * 2;
    ctx.fillStyle = biomeAt(i * 150 + 75).ground;
    ctx.fillText(biomeAt(i * 150 + 75).name, 215 + Math.cos(a) * 188, 215 + Math.sin(a) * 188 + 5);
  }
  ctx.fillStyle = '#0d1526'; ctx.strokeStyle = '#ff7a5e'; ctx.lineWidth = 1.5;
  const label = g.inNight ? 'THE NIGHT IS ON YOU' : 'NIGHT HERE IN ' + fmt(nightGap(g) / nightSpeed(g));
  ctx.font = '800 14px "Segoe UI"'; const w = ctx.measureText(label).width + 20;
  ctx.beginPath(); ctx.roundRect(215 - w / 2, 200, w, 28, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillText(label, 215, 219);
  ctx.fillStyle = '#ffd75e'; ctx.font = '13px Anton'; ctx.fillText('YOU', 215, 32);
}

// ------------------------------------------------------------- HUD
let lastPack = '';
export function updateHUD(g) {
  const p = g.player;
  $('stHealth').textContent = Math.ceil(p.hp); $('stHealthF').style.width = Math.max(0, p.hp / (p.maxhp || 100) * 100) + '%';
  $('stHunger').textContent = Math.ceil(p.hunger); $('stHungerF').style.width = Math.max(0, p.hunger) + '%';
  $('stWarmth').textContent = Math.ceil(p.warmth); $('stWarmthF').style.width = Math.max(0, p.warmth) + '%';
  $('noteHunger').textContent = p.run && p.move !== 0 ? 'RUNNING ×3.5' : 'FOOD FOR ' + fmt(p.hunger / 0.15);
  $('noteWarmth').textContent = g.inNight ? (lights(g).some(L => Math.abs(dist(L.pos, p.pos)) < L.r) ? 'BY A LIGHT' : 'IN THE DARK') : '';
  // banner
  const gap = nightGap(g), near = beaconNext(g);
  let title, sub;
  if (g.inNight) {
    const x = mod(p.pos - g.edge, RING), left = fmt((x - (RING - NIGHT_WIDTH)) / nightSpeed(g));
    title = g.lord ? LORDS[g.lord.lid].name + '’S NIGHT' : 'NIGHT WALKS ROUND THE WORLD';
    sub = `IT IS ON YOU NOW · HOLD A LIGHT TILL IT PASSES, ${left}, OR OUTRUN IT`;
  } else if (gap < 260 && p.run && p.move > 0) {
    title = 'OUTRUN THE NIGHT';
    sub = `NIGHT WALKS ${nightSpeed(g)}, YOU RUN ${runSpeed(g)} · ${Math.round(gap)} PACES BEHIND YOU · A FULL LAP COSTS 36 HUNGER`;
  } else {
    title = 'THE NIGHT WALKS THE RING';
    sub = `NIGHT ${Math.min(12, g.nightNum + 1)} COMES IN ${fmt(gap / nightSpeed(g))} · ${g.weather} TODAY · ${biomeAt(p.pos).name}`;
  }
  $('bnTitle').textContent = title; $('bnSub').textContent = sub;
  const warn = $('bnWarn');
  if (g.fireWarn) { warn.style.display = 'block'; warn.textContent = g.fireWarn; } else warn.style.display = 'none';
  const feed = $('bnFeed');
  const fire = g.structures.filter(s => RECIPE[s.id].fx.fuel && Math.abs(dist(s.pos, p.pos)) < 42).sort((a, b) => Math.abs(dist(a.pos, p.pos)) - Math.abs(dist(b.pos, p.pos)))[0];
  if (fire) { feed.style.display = 'block'; feed.textContent = `FIRE OUT IN ${Math.ceil(fire.fuel)} S · FEED 2 WOOD = +60 S · ${g.inv.wood || 0} WOOD LEFT`; } else feed.style.display = 'none';
  // dial text
  $('dialDay').textContent = g.inNight ? `NIGHT ${g.nightNum} OF 12` : `DAY ${g.day}`;
  $('dialSub').textContent = g.inNight ? (g.lord ? LORDS[g.lord.lid].name + '’S NIGHT' : 'HOLD A LIGHT') : `NIGHT ${Math.min(12, g.nightNum + 1)} COMES IN ${fmt(gap / nightSpeed(g))}`;
  drawDial(g);
  // beacon panel
  $('bcStage').textContent = g.beaconLit ? 'BEACON: LIT — IT BURNS' : `BEACON: STAGE ${g.beacon} OF 5`;
  $('bcNext').textContent = near ? 'NEXT: ' + near.name : 'THE LIGHT HOLDS';
  $('bcCosts').innerHTML = near ? Object.entries(near.cost).map(([m, n]) => {
    const have = g.inv[m] || 0;
    return `<div class="costline"><span class="chip" style="background:${MATERIALS[m][2]}">${MATERIALS[m][1]}</span> ${MATERIALS[m][0]} <span class="have" style="color:${have >= n ? '#57d977' : '#ff7a5e'}">HAVE ${have} / ${n}</span></div>`;
  }).join('') : '<div class="costline">THE PACKET BOAT CAN SEE YOU NOW</div>';
  // night bar
  $('nbTitle').textContent = `NIGHT ${Math.max(1, g.nightNum + (g.inNight ? 0 : 1))} OF 12:`;
  $('nbPips').innerHTML = NIGHTS.map((n, i) => `<span class="pip${i < g.stats.nights ? ' held' : ''}${n.lord ? ' lord' : ''}${g.inNight && i === g.nightNum - 1 ? ' now' : ''}"></span>`).join('');
  $('nbNext').textContent = near ? `> ${MATERIALS[Object.keys(near.cost)[0]][0]}: RAISE THE ${near.name}` : '> THE BEACON BURNS';
  $('nbManifest').textContent = MANIFEST();
  // pack
  const hb = hotbar(g);
  const key = hb.join(',') + '|' + hb.map(id => g.inv[id] || (g.owned[id] ? 1 : 0)).join(',') + '|' + g.sel;
  if (key !== lastPack) {
    lastPack = key;
    $('pack').innerHTML = '<span class="plabel">PACK</span>' + Array.from({ length: 8 }, (_, i) => {
      const id = hb[i];
      if (!id) return `<div class="slot"><span class="k">${i + 1}</span></div>`;
      const r = RECIPE[id], cnt = r.kind === 'tool' ? '' : (g.inv[id] || 0);
      return `<div class="slot${i === g.sel ? ' sel' : ''}"><span class="k">${i + 1}</span><span class="ic"><span class="chip" style="background:#d9a441">${id.slice(0, 2).toUpperCase()}</span></span><div class="nm">${r.name}</div><span class="ct">${cnt}</span></div>`;
    }).join('');
  }
  const selId = hb[g.sel % Math.max(1, hb.length)];
  $('ihName').textContent = selId ? RECIPE[selId].name : 'BARE HANDS';
  // lord telegraph
  const lp = $('lordP');
  if (g.lord && g.inNight) {
    lp.style.display = 'block';
    const def = LORDS[g.lord.lid], L = g.lord;
    $('lpTitle').textContent = def.name + ': WHAT IT DOES NEXT';
    $('lpMoves').innerHTML = def.moves.map((m, i) => {
      const idx = ((L.move % def.moves.length) + def.moves.length) % def.moves.length;
      const when = i === idx ? (/LIGHT|RISE|COME|SING/.test(m) ? Math.round(L.distToLight || 0) + ' PACES' : 'IN ' + fmt(Math.max(0, L.t))) : '';
      return `<div class="mv${i === idx ? ' now' : ''}"><span class="dot">●</span> ${m}<span class="when">${when}</span></div>`;
    }).join('');
    const spec = NIGHTS[g.nightNum - 1];
    $('lpFoot').textContent = `TONIGHT: ${def.name}, ${spec ? spec.hunters : 0} HUNTERS. ANSWER: ${def.answer}. KEEPSAKE: ${def.keepsake}`;
  } else lp.style.display = 'none';
  // toast
  const m = $('msg');
  if (g.msgT > 0 && g.screen === 'play') { m.style.display = 'block'; m.textContent = g.msg; } else m.style.display = 'none';
}
