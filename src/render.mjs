// EMBERWAKE v2 — render.mjs: draws the ring world on canvas and keeps the DOM HUD
// honest. Flat vector shapes, bold outlines, saturated biome colour, and light that
// is drawn as real radial glow so a fire reads from across the screenshot.
import { RING, NIGHT_WIDTH, MATERIALS, RECIPE, CREATURE, LORDS, NIGHTS, BEACON_STAGES, MANIFEST, biomeAt } from './data.mjs';
import { mod, dist, fmt, lights, nightGap, runSpeed, nightSpeed, beaconNext, hotbar } from './world.mjs';

export const PX = 4.6; // pixels per pace (v3: a closer camera — figures fill more of the frame)
const $ = id => document.getElementById(id);
const groundY = (H, dx) => H * 0.76 + dx * dx * 0.0008;
// deterministic 0..1 hash of a world cell, so scenery is stable while scrolling
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// mix two #rrggbb colours, f of the way from a to b — for rim bands and shades
const mix = (a, b, f) => {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * f)).join(',')})`;
};
// screen height of each lord: two and a half to three times the keeper
export const LORD_H = { candleeater: 258, talldrowner: 312, hollowchoir: 280, unkindled: 296 };

export function darkness(g) {
  if (g.inNight) return 1;
  const gap = nightGap(g);
  return gap < 240 ? (240 - gap) / 240 * 0.55 : 0;
}

export function drawWorld(cv, g) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, cx = W / 2;
  const dark = darkness(g), p = g.player;
  // v3 sky: the palette keys off whether the night is ON you, not how near
  // it walks — his day frame stays bright teal-and-cream at 0:06 to
  // nightfall, so ours no longer dusk-shifts the whole sky as it approaches
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  const stops = g.inNight ? ['#05081a', '#0a1226', '#1a2a4a']
    : dark > 0.3 ? ['#6f7fc4', '#d99a86', '#ffd9a0']
    : ['#74c3e6', '#bfe6cf', '#fdf0bd'];
  sky.addColorStop(0, stops[0]); sky.addColorStop(0.55, stops[1]); sky.addColorStop(1, stops[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // stars: three sizes, a slow twinkle, denser toward the top of the sky
  if (g.inNight) {
    for (let i = 0; i < 150; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % (H * 0.58);
      const tw = 0.6 + 0.4 * Math.sin(g.t * 1.6 + i * 1.37);
      ctx.fillStyle = `rgba(255,255,255,${(0.22 + (i % 5) * 0.13) * tw * dark})`;
      const s = i % 11 === 0 ? 3 : i % 3 === 0 ? 2 : 1.4;
      ctx.fillRect(x, y, s, s);
    }
  }
  // sun / moon, each with a halo so the sky has a centre of light
  const sunX = cx + 330, sunY = H * 0.30;
  if (dark > 0.6) {
    const hg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 74);
    hg.addColorStop(0, 'rgba(205,220,255,.28)'); hg.addColorStop(1, 'rgba(205,220,255,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(sunX, sunY, 74, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, 7); ctx.fillStyle = '#e8ecf2'; ctx.fill();
    ctx.fillStyle = 'rgba(158,170,192,.55)';
    ctx.beginPath(); ctx.arc(sunX - 8, sunY - 5, 5, 0, 7); ctx.arc(sunX + 9, sunY + 8, 3.6, 0, 7); ctx.arc(sunX + 4, sunY - 12, 2.8, 0, 7); ctx.fill();
  } else {
    const hg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 96);
    hg.addColorStop(0, `rgba(255,215,94,${0.4 - dark * 0.35})`); hg.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(sunX, sunY, 96, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 7); ctx.fillStyle = '#ffd75e'; ctx.fill();
    // slow clouds, thinning as the dark comes on
    if (dark < 0.75) {
      ctx.fillStyle = `rgba(255,255,255,${0.34 - dark * 0.3})`;
      for (let i = 0; i < 5; i++) {
        const clx = (i * 331 + g.t * 7) % (W + 260) - 130, cly = 42 + (i * 71) % 150, cs = 0.7 + (i % 3) * 0.35;
        ctx.beginPath();
        ctx.ellipse(clx, cly, 44 * cs, 11 * cs, 0, 0, 7); ctx.ellipse(clx + 30 * cs, cly + 4, 32 * cs, 9 * cs, 0, 0, 7); ctx.ellipse(clx - 32 * cs, cly + 5, 28 * cs, 8 * cs, 0, 0, 7);
        ctx.fill();
      }
    }
  }
  // distant hills: two jagged parallax bands carrying silhouette props —
  // dead trees, rock spires, broken posts — anchored to world cells
  const hillY = (x, par, amp) => {
    const wp = mod(p.pos + (x - cx) / PX * par, RING);
    return groundY(H, x - cx) - 120 * par - Math.sin(wp * 0.05) * amp + (hash(Math.floor(wp / 9)) - 0.5) * amp * 0.85;
  };
  for (const [par, amp, alpha] of [[0.35, 26, 0.5], [0.6, 16, 0.75]]) {
    const pts = [];
    ctx.beginPath(); ctx.moveTo(-40, H);
    for (let x = -40; x <= W + 40; x += 26) {
      const y = hillY(x, par, amp);
      pts.push([x, y, mod(p.pos + (x - cx) / PX * par, RING)]); ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 40, H); ctx.closePath();
    ctx.globalAlpha = alpha * (g.inNight ? 1 : 0.66);
    ctx.fillStyle = g.inNight ? (par < 0.5 ? '#0e1830' : '#16223c') : biomeAt(mod(p.pos + 320 * par, RING)).ground;
    ctx.fill(); ctx.globalAlpha = 1;
    const propA = g.inNight ? '.55' : '.32';
    ctx.fillStyle = `rgba(8,12,22,${propA})`; ctx.strokeStyle = `rgba(8,12,22,${propA})`;
    for (const [x, y, wp] of pts) {
      const anchor = Math.floor(wp / 47);
      if (hash(anchor * 3.1 + par * 10) > 0.5 || Math.abs(wp - (anchor * 47 + 23.5)) > 13) continue;
      const kind = hash(anchor * 7.3), hgt = (15 + hash(anchor * 5.9) * 11) * (par < 0.5 ? 0.8 : 1.3);
      if (kind < 0.42) { // a dead tree
        ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + 2, y - hgt);
        ctx.moveTo(x + 2, y - hgt * 0.7); ctx.lineTo(x - hgt * 0.34, y - hgt * 0.94);
        ctx.moveTo(x + 2, y - hgt * 0.78); ctx.lineTo(x + hgt * 0.4, y - hgt * 1.02); ctx.stroke();
      } else if (kind < 0.72) { // a rock spire
        ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.lineTo(x + 1, y - hgt * 1.25); ctx.lineTo(x + 6, y + 2); ctx.closePath(); ctx.fill();
      } else { // a broken post with a crossbar
        ctx.fillRect(x - 1.6, y - hgt * 0.72, 3.2, hgt * 0.72 + 2); ctx.fillRect(x - 6, y - hgt * 0.72, 12, 2.6);
      }
    }
  }
  // ground: one curved sheet whose biome colours blend across their borders,
  // so the ring reads as a single world with no vertical seam lines
  const ggrad = ctx.createLinearGradient(0, 0, W, 0);
  const bgrad = ctx.createLinearGradient(0, 0, W, 0); // the same sweep, whitened — the world's lit top surface
  { let last = null, lastStop = 0;
    for (let x = 0; x <= W; x += 24) {
      const b = biomeAt(mod(p.pos + (x - cx) / PX, RING));
      if (b !== last) {
        if (last === null) { ggrad.addColorStop(0, b.ground); bgrad.addColorStop(0, mix(b.ground, '#fff6da', .52)); }
        else {
          const s1 = Math.min(1, Math.max(lastStop, (x - 15) / W)), s2 = Math.min(1, Math.max(s1, (x + 15) / W));
          ggrad.addColorStop(s1, last.ground); ggrad.addColorStop(s2, b.ground);
          bgrad.addColorStop(s1, mix(last.ground, '#fff6da', .52)); bgrad.addColorStop(s2, mix(b.ground, '#fff6da', .52)); lastStop = s2;
        }
        last = b;
      }
    }
    if (lastStop < 1) { ggrad.addColorStop(1, last.ground); bgrad.addColorStop(1, mix(last.ground, '#fff6da', .52)); }
  }
  ctx.beginPath(); ctx.moveTo(0, groundY(H, -cx));
  for (let x = 0; x <= W; x += 24) ctx.lineTo(x, groundY(H, x - cx));
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = ggrad; ctx.fill();
  // v3 world disc: a pale lit band along the curve (the surface you walk
  // on), then a shaded underside below it — the ring reads as a planet
  // cross-section, not a hillside
  ctx.beginPath();
  for (let x = 0; x <= W; x += 24) { const y = groundY(H, x - cx) + 21; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = 'rgba(26,18,10,.48)'; ctx.fill();
  ctx.beginPath();
  for (let x = 0; x <= W; x += 24) { const y = groundY(H, x - cx); x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  for (let x = W; x >= 0; x -= 24) ctx.lineTo(x, groundY(H, x - cx) + 21);
  ctx.closePath(); ctx.fillStyle = bgrad; ctx.fill();
  // a lit rim along the curve and a soft shadow just under the band
  for (const [off, col] of [[0, 'rgba(255,255,255,.20)'], [23, 'rgba(0,0,0,.25)']]) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) { const y = groundY(H, x - cx) + off; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
  }
  // ground texture seeded by world position: grass tufts, stones, shore flowers
  for (let x = 4; x < W; x += 15) {
    const wp = mod(p.pos + (x - cx) / PX, RING), h1 = hash(Math.floor(wp * 1.7) * 1.93), y = groundY(H, x - cx);
    const b = biomeAt(wp);
    if (h1 < 0.30) {
      ctx.strokeStyle = b.dark; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let k = -1; k <= 1; k++) { ctx.moveTo(x + k * 2.4, y + 4); ctx.lineTo(x + k * 3.6, y - 3 - h1 * 14); }
      ctx.stroke(); ctx.globalAlpha = 1;
    } else if (h1 < 0.40) {
      ctx.fillStyle = 'rgba(20,22,28,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 6, 3.4, 2, 0, 0, 7); ctx.fill();
    } else if (h1 < 0.46) {
      ctx.fillStyle = (b.name === 'PALMREACH' || b.name === 'MOSSMERE') ? '#e88ab0' : '#e8e2d2';
      ctx.fillRect(x, y + 2, 2.4, 2.4); ctx.fillRect(x + 4, y + 4, 2, 2);
    }
  }
  const sx = pos => cx + dist(pos, p.pos) * PX;
  const sy = pos => groundY(H, sx(pos) - cx);
  // the night sector: a wall of dark whose leading edge is a living fog bank —
  // piled cloud, hanging teeth, a wavy violet rim — and whose tail dissolves
  const edgeX = sx(g.edge), trailX = edgeX - NIGHT_WIDTH * PX;
  if (edgeX > -260 && trailX < W + 260) {
    const x0 = Math.max(0, trailX), x1 = Math.min(W, edgeX);
    if (x1 > x0) {
      const sg = ctx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, `rgba(4,6,16,${0.55 + dark * 0.4})`); sg.addColorStop(1, `rgba(9,8,24,${0.45 + dark * 0.42})`);
      ctx.fillStyle = sg; ctx.fillRect(x0, 0, x1 - x0, H);
      // dim stars shine inside the dark too
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let i = 0; i < 40; i++) { const x = (i * 211.7) % W, y = (i * 83.3) % (H * 0.5); if (x > x0 && x < x1) ctx.fillRect(x, y, 1.6, 1.6); }
    }
    // the trailing edge fades out over 150 px instead of cutting off
    if (trailX > 0 && trailX < W + 160) {
      const tg = ctx.createLinearGradient(trailX - 150, 0, trailX, 0);
      tg.addColorStop(0, 'rgba(5,7,18,0)'); tg.addColorStop(1, `rgba(5,7,18,${0.5 + dark * 0.4})`);
      ctx.fillStyle = tg; ctx.fillRect(Math.max(0, trailX - 150), 0, Math.min(W, trailX) - Math.max(0, trailX - 150), H);
    }
    if (edgeX > -80 && edgeX < W + 80) {
      // a soft violet spill onto the day side of the rim
      const gg = ctx.createLinearGradient(edgeX, 0, edgeX + 110, 0);
      gg.addColorStop(0, 'rgba(120,90,220,.15)'); gg.addColorStop(1, 'rgba(120,90,220,0)');
      ctx.fillStyle = gg; ctx.fillRect(edgeX, 0, 110, H);
      // the fog bank itself: overlapping dark breaths piled along the edge
      for (let y = -12; y < H + 24; y += 30) {
        const hh = hash(y * 0.37 + 5), fx = edgeX - 8 - hh * 36 + Math.sin(g.t * 0.6 + y * 0.045) * 5;
        ctx.fillStyle = 'rgba(9,7,22,.5)';
        ctx.beginPath(); ctx.arc(fx, y, 21 + hh * 21, 0, 7); ctx.fill();
      }
      // teeth of dark hanging into the light at intervals down the rim
      ctx.fillStyle = 'rgba(9,7,22,.66)';
      for (let y = 30; y < H; y += 84) {
        const tl = 13 + hash(y * 1.7) * 17;
        ctx.beginPath(); ctx.moveTo(edgeX - 4, y); ctx.lineTo(edgeX + tl, y + 7); ctx.lineTo(edgeX - 4, y + 16); ctx.closePath(); ctx.fill();
      }
      // the rim light, drawn as a slow wave rather than a ruled line
      ctx.strokeStyle = 'rgba(165,135,255,.55)'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let y = 0; y <= H; y += 22) { const rx = edgeX + Math.sin(y * 0.021 + g.t * 0.7) * 5; y === 0 ? ctx.moveTo(rx, y) : ctx.lineTo(rx, y); }
      ctx.stroke();
    }
    // v3: a pale-gold dawn glow on the day side of the wall — the part of
    // the world the night has not reached still holds the light
    if (g.inNight && edgeX > -260 && edgeX < W + 260) {
      const dg = ctx.createRadialGradient(edgeX + 210, H * 0.60, 10, edgeX + 210, H * 0.60, 330);
      dg.addColorStop(0, 'rgba(255,214,140,.20)'); dg.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = dg; ctx.fillRect(Math.max(0, edgeX - 120), 0, W - Math.max(0, edgeX - 120), H);
    }
  }
  // gather nodes
  for (const n of g.nodes) { if (n.left <= 0) continue; const x = sx(n.pos); if (x < -40 || x > W + 40) continue; drawNode(ctx, n, x, sy(n.pos), dark); }
  // structures
  for (const s of g.structures) { const x = sx(s.pos); if (x < -60 || x > W + 60) continue; drawStructure(ctx, g, s, x, sy(s.pos)); }
  drawBeacon(ctx, g, sx(0), sy(0), dark);
  // light: a warm pool pooled on the ground, then the glow itself, wide and hot
  // (v3: damped in daylight — at full strength it blew out to a white blob
  // over the bright ground in the day frame)
  const dayF = g.inNight ? 1 : 0.38;
  for (const L of lights(g)) {
    const x = sx(L.pos); if (x < -320 || x > W + 320) continue;
    ctx.fillStyle = `rgba(255,176,80,${(0.10 + dark * 0.09) * dayF})`;
    ctx.beginPath(); ctx.ellipse(x, sy(L.pos) + 4, L.r * PX * 1.02, 11 + L.r * 0.32, 0, 0, 7); ctx.fill();
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const L of lights(g)) {
    const x = sx(L.pos); if (x < -340 || x > W + 340) continue;
    const r = L.r * PX * 1.35, gr = ctx.createRadialGradient(x, sy(L.pos) - 22, 4, x, sy(L.pos) - 22, r);
    gr.addColorStop(0, `rgba(255,190,80,${(0.30 + dark * 0.20) * dayF})`); gr.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x, sy(L.pos) - 22, r, r * 0.6, 0, 0, 7); ctx.fill();
    const rc = r * 0.42, gc = ctx.createRadialGradient(x, sy(L.pos) - 22, 2, x, sy(L.pos) - 22, rc);
    gc.addColorStop(0, `rgba(255,232,175,${(0.30 + dark * 0.22) * dayF})`); gc.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(x, sy(L.pos) - 22, rc, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (dark > 0.5 && !g.inNight) { /* dusk shade only */ }
  if (g.inNight) { ctx.fillStyle = 'rgba(3,5,14,.16)'; ctx.fillRect(0, 0, W, H); }
  // creatures, then the player, then the lord above all
  const labelled = [];
  for (const c of g.creatures) { if (c.dead) continue; const x = sx(c.pos); if (x < -70 || x > W + 70) continue; drawCreature(ctx, g, c, x, sy(c.pos), dark); if (Math.abs(dist(c.pos, p.pos)) < 110) labelled.push(c); }
  drawPlayer(ctx, g, cx, groundY(H, 0), dark);
  // labels: the lord always gets its nameplate, then the nearest creatures;
  // boxes that would collide stack upward instead of covering each other
  labelled.sort((a, b) => Math.abs(dist(a.pos, p.pos)) - Math.abs(dist(b.pos, p.pos)));
  const labelList = [];
  const lordC = g.creatures.find(c => c.lid && !c.dead);
  if (lordC && Math.abs(dist(lordC.pos, p.pos)) < 130 && sx(lordC.pos) > -80 && sx(lordC.pos) < W + 80) labelList.push(lordC);
  for (const c of labelled) { if (labelList.length >= 4) break; if (!labelList.includes(c)) labelList.push(c); }
  const placed = [];
  for (const c of labelList) {
    const x = sx(c.pos);
    ctx.font = '800 12.5px "Segoe UI"';
    const wEst = ctx.measureText(c.lid ? LORDS[c.lid].name : CREATURE[c.cid].name).width + 64;
    let dy = 0;
    for (let tries = 0; tries < 4; tries++) {
      const top = sy(c.pos) - (c.lid ? LORD_H[c.lid] + 36 : 86) + dy;
      if (!placed.some(r => Math.abs(r.x - x) < (r.w + wEst) / 2 && Math.abs(r.top - top) < 36)) { placed.push({ x, top, w: wEst }); break; }
      dy -= 38;
    }
    drawLabel(ctx, g, c, x, sy(c.pos) + dy);
  }
  // weather
  if (g.weather === 'RAIN') { ctx.strokeStyle = 'rgba(215,232,255,.62)'; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = 0; i < 160; i++) { const x = (i * 61 + g.t * 620) % (W + 60), y = (i * 89 + g.t * 900) % H; ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26); } ctx.stroke(); ctx.lineWidth = 1; }
  if (g.weather === 'ASHFALL') { ctx.fillStyle = 'rgba(200,190,180,.5)'; for (let i = 0; i < 46; i++) { const x = (i * 83 + Math.sin(g.t + i) * 22 + g.t * 14) % W, y = (i * 67 + g.t * 36) % H; ctx.fillRect(x, y, 3, 3); } }
  // popups
  ctx.textAlign = 'center';
  for (const pp of g.popups) {
    const x = sx(pp.pos); if (x < -60 || x > W + 60) continue;
    ctx.globalAlpha = Math.max(0, 1 - pp.t / 1.4);
    ctx.font = '700 15px "Segoe UI"'; ctx.fillStyle = '#0a1120';
    const w = ctx.measureText(pp.text).width + 14;
    ctx.beginPath(); ctx.roundRect(x - w / 2, sy(pp.pos) - 128 - pp.t * 26, w, 22, 6); ctx.fill();
    ctx.fillStyle = pp.col; ctx.fillText(pp.text, x, sy(pp.pos) - 112 - pp.t * 26);
    ctx.globalAlpha = 1;
  }
}

function drawNode(ctx, n, x, y, dark) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1.55, 1.55); ctx.lineWidth = 2.2; ctx.strokeStyle = '#20242c';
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
  const r = RECIPE[s.id]; ctx.save(); ctx.translate(x, y); ctx.scale(1.5, 1.5); ctx.lineWidth = 2.2; ctx.strokeStyle = '#20242c';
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
  ctx.save(); ctx.translate(x, y); ctx.scale(1.42, 1.42); ctx.lineWidth = 2.2; ctx.strokeStyle = '#20242c';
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
// ------------------------------------------------------------- the lords
// Each lord is drawn in its own ~100-unit-tall space, scaled to LORD_H on
// screen — two and a half to three times the keeper — with a silhouette that
// belongs to it alone: a melting candle, a stilt-legged drowner, a three-faced
// choir with a hollow chest, and a shard-spire around an unlit heart.
function drawLord(ctx, g, c) {
  const def = LORDS[c.lid], H = LORD_H[c.lid], U = H / 102, t = g.t;
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(0, 2, H * 0.30, 5, 0, 0, 7); ctx.fill();
  // v3: a cold halo behind the lord, and the body drawn darker and richer
  // than its paint colour — a silhouette with lit features, not a pastel toy
  const halo = ctx.createRadialGradient(0, -H * 0.52, 8, 0, -H * 0.52, H * 0.78);
  halo.addColorStop(0, 'rgba(158,140,230,.17)'); halo.addColorStop(1, 'rgba(158,140,230,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, -H * 0.52, H * 0.78, 0, 7); ctx.fill();
  ctx.save(); ctx.filter = 'brightness(.76) saturate(1.18) contrast(1.05)'; ctx.scale(U, U); ctx.lineWidth = 2.6 / U; ctx.strokeStyle = '#14161c'; ctx.fillStyle = def.col;
  if (c.lid === 'candleeater') {
    // a melting candle pillar: dripped hem, wax runs, a face melted into the wax
    ctx.beginPath(); ctx.moveTo(-25, -2);
    for (let i = 0; i < 6; i++) { const dx = -25 + i * 8.3; ctx.quadraticCurveTo(dx + 4, -9 - (i % 2) * 4, dx + 8.3, -2); }
    ctx.quadraticCurveTo(24, -48, 11, -76); ctx.quadraticCurveTo(6, -84, 0, -84);
    ctx.quadraticCurveTo(-6, -84, -11, -76); ctx.quadraticCurveTo(-24, -48, -25, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,200,.5)'; ctx.lineWidth = 1.8 / U;
    for (const [wx, wl] of [[-13, 30], [-4, 44], [7, 26], [15, 38]]) { ctx.beginPath(); ctx.moveTo(wx, -78); ctx.quadraticCurveTo(wx + 2, -78 + wl / 2, wx, -78 + wl); ctx.stroke(); }
    ctx.strokeStyle = '#14161c'; ctx.lineCap = 'round'; ctx.lineWidth = 5 / U;
    ctx.beginPath(); ctx.moveTo(17, -56); ctx.quadraticCurveTo(31, -42, 27, -16); ctx.stroke();
    ctx.lineWidth = 2.2 / U;
    for (const fx of [-3, 1, 5]) { ctx.beginPath(); ctx.moveTo(27 + fx, -16); ctx.lineTo(27 + fx, -9 - (fx + 3)); ctx.stroke(); }
    ctx.lineWidth = 2.6 / U;
    ctx.fillStyle = '#14161c';
    ctx.beginPath(); ctx.ellipse(-6, -70, 2.8, 3.8, 0, 0, 7); ctx.ellipse(6, -70, 2.8, 3.8, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -60, 3.2, 4.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,50,.9)'; ctx.beginPath(); ctx.ellipse(0, -60, 1.4, 2.2, 0, 0, 7); ctx.fill();
    // the candle cup, the wick, and the great flame it comes to eat
    ctx.fillStyle = def.col; ctx.beginPath(); ctx.moveTo(-10, -84); ctx.lineTo(10, -84); ctx.lineTo(6, -91); ctx.lineTo(-6, -91); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -91); ctx.lineTo(0, -94); ctx.stroke();
    const fl = 1 + Math.sin(t * 11) * 0.07;
    ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); ctx.moveTo(0, -94 - 13 * fl);
    ctx.quadraticCurveTo(7.5, -97, 5, -90); ctx.quadraticCurveTo(3, -86, 0, -86); ctx.quadraticCurveTo(-3, -86, -5, -90); ctx.quadraticCurveTo(-7.5, -97, 0, -94 - 13 * fl); ctx.fill();
    ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.moveTo(0, -94 - 8 * fl);
    ctx.quadraticCurveTo(4.4, -95, 2.6, -89.5); ctx.quadraticCurveTo(1.2, -86.5, 0, -86.5); ctx.quadraticCurveTo(-1.2, -86.5, -2.6, -89.5); ctx.quadraticCurveTo(-4.4, -95, 0, -94 - 8 * fl); ctx.fill();
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.ellipse(0, -90.5, 1.5, 2.6, 0, 0, 7); ctx.fill();
  } else if (c.lid === 'talldrowner') {
    // stilt legs under a long drowned coat, arms hanging past the knees
    ctx.lineCap = 'round'; ctx.lineWidth = 3.6 / U;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-4.5, -44); ctx.moveTo(6, 0); ctx.lineTo(4.5, -44); ctx.stroke();
    ctx.lineWidth = 2.2 / U;
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sgn * 6, 0); ctx.lineTo(sgn * 10, 1.5); ctx.moveTo(sgn * 6, 0); ctx.lineTo(sgn * 3, 2); ctx.stroke(); }
    ctx.fillStyle = def.col; ctx.beginPath();
    ctx.moveTo(-12, -40); ctx.lineTo(-9, -88); ctx.quadraticCurveTo(0, -94, 9, -88); ctx.lineTo(12, -40);
    ctx.lineTo(7, -47); ctx.lineTo(3, -39); ctx.lineTo(-2, -48); ctx.lineTo(-6, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,245,250,.45)'; ctx.lineWidth = 1.7 / U;
    for (const [wx, wl] of [[-6, 30], [0, 38], [6, 26]]) { ctx.beginPath(); ctx.moveTo(wx, -84); ctx.lineTo(wx, -84 + wl); ctx.stroke(); }
    for (const [dx, dl] of [[-10, 9], [-3, 13], [5, 8], [10, 12]]) {
      ctx.strokeStyle = 'rgba(160,220,235,.8)'; ctx.lineWidth = 1.6 / U;
      ctx.beginPath(); ctx.moveTo(dx, -42); ctx.lineTo(dx, -42 + dl); ctx.stroke();
      ctx.fillStyle = 'rgba(190,235,245,.9)'; ctx.beginPath(); ctx.arc(dx, -42 + dl + 1.6, 1.5, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#14161c'; ctx.lineWidth = 3.4 / U;
    ctx.beginPath(); ctx.moveTo(-9, -84); ctx.quadraticCurveTo(-14, -58, -12.5, -30); ctx.moveTo(9, -84); ctx.quadraticCurveTo(14, -58, 12.5, -30); ctx.stroke();
    ctx.lineWidth = 1.8 / U;
    for (const sgn of [-1, 1]) for (const fx of [-2, 0, 2]) { ctx.beginPath(); ctx.moveTo(sgn * 12.5 + fx, -30); ctx.lineTo(sgn * 12.5 + fx, -24); ctx.stroke(); }
    ctx.lineWidth = 2.6 / U;
    // the drowned bell, carried low in the right hand
    ctx.fillStyle = '#d9a441'; ctx.beginPath();
    ctx.moveTo(8.5, -24); ctx.quadraticCurveTo(12.5, -30, 16.5, -24); ctx.lineTo(17.5, -19); ctx.lineTo(7.5, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
    // hooded head, pale drowned face, hair hanging in strands
    ctx.fillStyle = def.col; ctx.beginPath();
    ctx.moveTo(-8, -84); ctx.quadraticCurveTo(-9, -100, 0, -101); ctx.quadraticCurveTo(9, -100, 8, -84); ctx.quadraticCurveTo(0, -88, -8, -84); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6f2ee'; ctx.beginPath(); ctx.ellipse(0, -92, 4.6, 5.8, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#14161c'; ctx.beginPath(); ctx.arc(-1.8, -93, 0.95, 0, 7); ctx.arc(1.8, -93, 0.95, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,32,.75)'; ctx.lineWidth = 1.5 / U;
    for (const hx of [-4, -1.5, 2, 4.4]) { ctx.beginPath(); ctx.moveTo(hx, -97); ctx.quadraticCurveTo(hx + 1, -90, hx, -83); ctx.stroke(); }
  } else if (c.lid === 'hollowchoir') {
    // a bell of a robe, a ribbed singing hollow in the chest, three open mouths
    ctx.beginPath(); ctx.moveTo(-31, 0); ctx.quadraticCurveTo(-28, -46, -14, -79); ctx.quadraticCurveTo(-7, -88, 0, -88);
    ctx.quadraticCurveTo(7, -88, 14, -79); ctx.quadraticCurveTo(28, -46, 31, 0);
    ctx.quadraticCurveTo(16, -4, 0, -2); ctx.quadraticCurveTo(-16, -4, -31, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0a0616'; ctx.beginPath(); ctx.ellipse(0, -50, 13.5, 18, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,170,90,.5)'; ctx.beginPath(); ctx.ellipse(0, -50, 5.5, 8.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(235,225,255,.55)'; ctx.lineWidth = 1.6 / U;
    for (const ry of [-60, -52, -44]) { ctx.beginPath(); ctx.moveTo(-11, ry); ctx.quadraticCurveTo(0, ry + 4, 11, ry); ctx.stroke(); }
    ctx.strokeStyle = '#14161c'; ctx.lineWidth = 4.4 / U; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-19, -60); ctx.quadraticCurveTo(-30, -66, -31, -80); ctx.moveTo(19, -60); ctx.quadraticCurveTo(30, -66, 31, -80); ctx.stroke();
    ctx.fillStyle = def.col; ctx.beginPath(); ctx.arc(-31, -82, 3.4, 0, 7); ctx.arc(31, -82, 3.4, 0, 7); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2.6 / U;
    const head = (hx, hy, r) => {
      ctx.fillStyle = '#dcc6f7'; ctx.beginPath(); ctx.arc(hx, hy, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#14161c'; ctx.beginPath(); ctx.ellipse(hx, hy + r * 0.28, r * 0.34, r * 0.48, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(hx - r * 0.36, hy - r * 0.3, r * 0.13, 0, 7); ctx.arc(hx + r * 0.36, hy - r * 0.3, r * 0.13, 0, 7); ctx.fill();
    };
    head(-16.5, -79, 5); head(16.5, -79, 5); head(0, -93, 6.8);
    ctx.beginPath(); ctx.arc(0, -93, 9.6, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    // motes of song drifting up from the choir
    ctx.fillStyle = 'rgba(235,220,255,.85)';
    for (let i = 0; i < 6; i++) {
      const rise = (t * 9 + i * 13) % 34;
      ctx.globalAlpha = 0.75 - rise / 34 * 0.6;
      ctx.beginPath(); ctx.arc(Math.sin(t * 0.9 + i * 2.1) * (16 + i * 3), -70 - rise, 1.5, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else { // the unkindled: a spire of shards around a heart that never lit
    ctx.beginPath();
    const pts = [[-25, 0], [-15, -28], [-21, -50], [-11, -72], [-17, -87], [-6, -80], [0, -100], [6, -80], [17, -87], [11, -72], [21, -50], [15, -28], [25, 0]];
    pts.forEach(([px, py], i) => i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py));
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(90,100,120,.35)';
    ctx.beginPath(); ctx.moveTo(0, -100); ctx.lineTo(11, -72); ctx.lineTo(15, -28); ctx.lineTo(3, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.col;
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sgn * 13, -76); ctx.lineTo(sgn * 21, -95); ctx.lineTo(sgn * 20, -72); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-8, -84); ctx.lineTo(0, -96); ctx.lineTo(8, -84); ctx.lineTo(5.5, -76); ctx.lineTo(-5.5, -76); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#14161c'; ctx.lineWidth = 1.9 / U;
    ctx.beginPath(); ctx.moveTo(-4.6, -84); ctx.lineTo(-1.4, -84); ctx.moveTo(1.4, -84); ctx.lineTo(4.6, -84); ctx.stroke();
    ctx.lineWidth = 2.6 / U;
    // the unlit heart: ember shows only in its cracks
    ctx.fillStyle = '#17120d'; ctx.beginPath(); ctx.ellipse(0, -54, 8.5, 11.5, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,110,40,.9)'; ctx.lineWidth = 1.3 / U;
    ctx.beginPath(); ctx.moveTo(-3, -62); ctx.lineTo(-1, -56); ctx.lineTo(-3.5, -50); ctx.lineTo(-1, -45); ctx.moveTo(-1, -56); ctx.lineTo(3.5, -53); ctx.lineTo(5, -58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -43); ctx.lineTo(1.5, -32); ctx.lineTo(-1, -22); ctx.stroke();
    ctx.strokeStyle = '#14161c'; ctx.fillStyle = def.col;
    ctx.beginPath(); ctx.moveTo(-17, -60); ctx.lineTo(-27, -30); ctx.lineTo(-19, -28); ctx.lineTo(-11, -52); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15, -62); ctx.lineTo(24, -76); ctx.lineTo(29, -72); ctx.lineTo(21, -56); ctx.closePath(); ctx.fill(); ctx.stroke();
    // an empty lantern cage in the raised hand — the light it never carried
    ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 2 / U;
    ctx.beginPath(); ctx.moveTo(26.5, -73); ctx.lineTo(26.5, -66); ctx.stroke();
    ctx.strokeRect(21.5, -66, 10, 13);
    ctx.beginPath(); ctx.moveTo(24, -66); ctx.lineTo(24, -53); ctx.moveTo(29, -66); ctx.lineTo(29, -53); ctx.stroke();
    ctx.fillStyle = '#23262c'; ctx.beginPath(); ctx.arc(26.5, -59.5, 2.4, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawCreature(ctx, g, c, x, y, dark) {
  ctx.save(); ctx.translate(x, y + Math.sin(g.t * 3 + c.wob) * 1.5);
  if (c.lid) { drawLord(ctx, g, c); ctx.restore(); return; }
  const def = CREATURE[c.cid];
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, 2, def.size * 1.15, 3.2, 0, 0, 7); ctx.fill();
  ctx.scale(1.75, 1.75);
  if (def.id === 'gull' || def.id === 'bat' || def.id === 'ashmoth') ctx.translate(0, -46 - Math.sin(g.t * 2 + c.wob) * 6);
  body(ctx, def.col, def.size, Math.sin(g.t * 6 + c.wob) * 3);
  if (dark > 0.4 && def.when === 'night') { ctx.fillStyle = '#7fe3d0'; ctx.beginPath(); ctx.arc(def.size * 0.62, -def.size * 1.34, 2.2, 0, 7); ctx.arc(def.size * 0.86, -def.size * 1.34, 2.2, 0, 7); ctx.fill(); }
  if (c.hp < c.maxhp) { ctx.fillStyle = '#232c3e'; ctx.fillRect(-14, -def.size * 2 - 12, 28, 4); ctx.fillStyle = '#ff7a5e'; ctx.fillRect(-14, -def.size * 2 - 12, 28 * c.hp / c.maxhp, 4); }
  ctx.restore();
}
function drawPlayer(ctx, g, x, y, dark) {
  const p = g.player; ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 22, 5, 0, 0, 7); ctx.fill();
  ctx.scale(p.face * 2.55, 2.55);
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
  const ly = y - (c.lid ? LORD_H[c.lid] + 36 : 86);
  ctx.fillStyle = 'rgba(9,16,32,.94)'; ctx.strokeStyle = '#5fb8c9'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x - w / 2, ly, w, 34, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(line1, x, ly + 15);
  ctx.font = '700 10.5px "Segoe UI"'; ctx.fillStyle = '#9fe8da'; ctx.fillText(line2, x, ly + 29);
}

// ------------------------------------------------------------- dials
function drawDialBase(ctx, g, cx, cy, R, big) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = '#0d1526'; ctx.fill();
  const th = pos => -Math.PI / 2 + dist(pos, g.player.pos) / RING * Math.PI * 2;
  // v3: the disc is a MAP — eight saturated biome wedges tile the whole
  // circle (his run dial reads as a world, not a gauge)
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, 7); ctx.clip();
  for (let i = 0; i < 8; i++) {
    const a0 = -Math.PI / 2 + mod(i * 150 - g.player.pos, RING) / RING * Math.PI * 2, span = 150 / RING * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + span + 0.01); ctx.closePath();
    ctx.globalAlpha = .88; ctx.fillStyle = biomeAt(i * 150 + 75).ground; ctx.fill(); ctx.globalAlpha = 1;
  }
  // the dark sector over the wedges: slate, not purple
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, th(g.edge), th(mod(g.edge - NIGHT_WIDTH, RING)), true); ctx.closePath();
  ctx.fillStyle = 'rgba(24,34,48,.84)'; ctx.fill();
  // a dashed orbit ring inside the rim
  ctx.beginPath(); ctx.arc(0, 0, R - (big ? 16 : 8), 0, 7); ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(244,232,196,.45)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = '#d9a441'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke();
  // creature faces on the rim at each biome's heart
  for (let i = 0; i < 8; i++) {
    const a = th(i * 150 + 75), fx = Math.cos(a) * (R - (big ? 9 : 5)), fy = Math.sin(a) * (R - (big ? 9 : 5)), fr = big ? 7.5 : 4.6;
    ctx.fillStyle = '#101725'; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(240,230,200,.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#7fe3d0'; ctx.beginPath(); ctx.arc(fx - fr * 0.34, fy - fr * 0.1, big ? 1.5 : 1, 0, 7); ctx.arc(fx + fr * 0.34, fy - fr * 0.1, big ? 1.5 : 1, 0, 7); ctx.fill();
  }
  // sun on the day side, moon in the dark
  const sa = th(mod(g.edge + NIGHT_WIDTH + (RING - NIGHT_WIDTH) / 2, RING));
  ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(Math.cos(sa) * (R * 0.62), Math.sin(sa) * (R * 0.62), big ? 13 : 8, 0, 7); ctx.fill();
  const ma = th(mod(g.edge - NIGHT_WIDTH / 2, RING));
  ctx.fillStyle = '#e8ecf2'; ctx.beginPath(); ctx.arc(Math.cos(ma) * (R * 0.62), Math.sin(ma) * (R * 0.62), big ? 10 : 6, 0, 7); ctx.fill();
  // camp marker at the beacon: a small gold tent on the rim
  const ba = th(0), bx = Math.cos(ba) * (R - (big ? 21 : 11)), by = Math.sin(ba) * (R - (big ? 21 : 11));
  ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.moveTo(bx - 6, by + 5); ctx.lineTo(bx, by - 6); ctx.lineTo(bx + 6, by + 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -R - 2); ctx.lineTo(-6, -R + 9); ctx.lineTo(6, -R + 9); ctx.closePath(); ctx.fill();
  ctx.restore();
}
export function drawDial(g) { const cv = $('dial'); if (cv) drawDialBase(cv.getContext('2d'), g, 82, 82, 74, false); }
export function drawRingDial(g) {
  const cv = $('ringDial'); if (!cv) return; const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 430, 430); drawDialBase(ctx, g, 215, 215, 198, true);
  // biome names ride INSIDE their wedges, white with a dark shadow (v3)
  ctx.font = '15px Anton'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(5,8,16,.9)'; ctx.shadowBlur = 5;
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + mod(i * 150 + 75 - g.player.pos, RING) / RING * Math.PI * 2;
    ctx.fillStyle = '#fff';
    ctx.fillText(biomeAt(i * 150 + 75).name, 215 + Math.cos(a) * 126, 215 + Math.sin(a) * 126 + 5);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0d1526'; ctx.strokeStyle = '#ff7a5e'; ctx.lineWidth = 1.5;
  const label = g.inNight ? 'THE NIGHT IS ON YOU' : 'NIGHT HERE IN ' + fmt(nightGap(g) / nightSpeed(g));
  ctx.font = '800 14px "Segoe UI"'; const w = ctx.measureText(label).width + 20;
  ctx.beginPath(); ctx.roundRect(215 - w / 2, 200, w, 28, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillText(label, 215, 219);
  // a YOU pill riding the dial at the camp, the way his map marks it
  const ba = -Math.PI / 2 + dist(0, g.player.pos) / RING * Math.PI * 2, ux = 215 + Math.cos(ba) * 158, uy = 215 + Math.sin(ba) * 158;
  ctx.fillStyle = '#0d1526'; ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(ux - 21, uy - 11, 42, 22, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '12px Anton'; ctx.fillText('YOU', ux, uy + 4);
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
