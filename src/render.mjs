import { RING, NIGHT_WIDTH, MATERIALS, RECIPE, CREATURE, LORDS, NIGHTS, BEACON_STAGES, MANIFEST, biomeAt } from './data.mjs';
import { mod, dist, fmt, lights, brightestLight, nightGap, runSpeed, nightSpeed, beaconNext, hotbar } from './world.mjs';

export const PX = 4.6; // pixels per pace (v3: a closer camera — figures fill more of the frame)
const $ = id => document.getElementById(id);
const groundY = (H, dx) => H * 0.76 + dx * dx * 0.0008;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, f) => {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * f)).join(',')})`;
};
export const LORD_H = { candleeater: 258, talldrowner: 312, hollowchoir: 280, unkindled: 296 };
const dk = (col, f) => mix(col, '#07080f', f);
const lt = (col, f) => mix(col, '#fff3d0', f);
const IPAL = { s: '#9aa3ad', d: '#454b54', w: '#a06a28', b: '#efe9dc', g: '#f5b93f', o: '#ff8c3a', r: '#e0483e', n: '#57d977', a: '#9fd8e8', v: '#a06bd6', h: '#c98d54', e: '#ff5a2a', y: '#ffe9a3', k: '#262b33', m: '#c14b4b', t: '#7fae4c', c: '#a44a32', p: '#e88ab0' };
const ICONS = {
  knife: 'Ts4,4,14,13,6,14;Lw13,13,20,20', axe: 'Lw7,21,16,8;Ps15,3,21,6,19,11,13,9', pick: 'ls5,6,12,3,19,7;Lw12,8,15,20',
  spear: 'Lw5,19,16,8;Ts15,3,20,4,17,9', sling: 'lk5,5,10,13;lk19,5,14,13;Eh12,15,5,3;Cs12,14,2',
  caxe: 'Lw7,21,16,8;Pd15,3,21,6,19,11,13,9;Ce18,7,1.6', cpick: 'ld5,6,12,3,19,7;Lw12,8,15,20;Ce12,4,1.4',
  cspear: 'Lw4,20,15,9;Td14,2,20,3,16,9;Ce17,5,1.3', harpoon: 'Lb6,18,15,9;Tb14,3,19,5,15,10;Lb11,11,8,10;Lb13,13,10,12',
  torch: 'Rw11,12,2.5,9;Do12,7,5;Dy12,8.5,2.6', campfire: 'Lw5,19,19,16;Lw19,19,5,16;Do12,10,6;Dy12,11.5,3.4',
  brazier: 'Ed12,13,8,3;Lk8,16,7,21;Lk16,16,17,21;Do12,7,4.5', lamppost: 'Rw11,9,2,12;Rk8,3,8,6;Cg12,6,1.8',
  falsedawn: 'Rw11,13,2,8;Cg12,8,4.5;Lo12,1,12,3;Lo5,8,7,8;Lo17,8,19,8', lantern: 'Rk7,6,10,13;Ra9,8.5,6,8;Cy12,12.5,2;lk10,6,12,3;lk14,6,12,3',
  sunlens: 'Ca12,9,5.5;Cy12,9,2;Lw9,20,12,14;Lw15,20,12,14', hearth: 'Tk4,9,12,3,20,9;Rw6,9,12,3;Do12,15,4;Rw5,20,14,1.6',
  mothlamp: 'Rk8,7,8,11;Cn11,12,2;lk8,7,11,4;lk16,7,11,4;Ev18,6,2.6,1.8;Ev20,9,2,1.4', pyre: 'Lw4,20,20,17;Lw20,20,4,17;Do12,8,7;Dy12,10,3.6;Cs18,4,1.6',
  cooked: 'Cm9,9,5;Cb15,15,3;Cb17,17,1.7', stew: 'Rk6,11,12,8;Rk4,9,16,2.5;ls8,7,8,4;ls12,8,12,5;ls16,7,16,4;Co10,15,1.4;Cn14,15,1.4',
  salted: 'Rm5,9,14,8;Cb8,12,1.2;Cb12,10.5,1.2;Cb15,13,1.2;Cb10,15,1', waybread: 'Eh12,13,8,5;Lk8,10,10,13;Lk12,9.5,14,12.5;Lk16,10,18,13',
  dried: 'Lk3,6,21,6;Rm6,6,3,10;Rm11,6,3,12;Rm16,6,3,9', bandage: 'Rb8,5,8,14;Rm10.5,9,3,6',
  poultice: 'En12,12,6,5;lk12,17,12,20;Cr17,7,2;Cr20,10,1.6', saltpack: 'Ph8,8,16,8,18,20,6,20;Rb10,4,4,3;Cb12,13,1.3;Cb9.5,16,1.1;Cb14.5,16,1.1',
  palisade: 'Pw3,20,3,10,5.5,6,8,10,8,20;Pw9.5,20,9.5,9,12,4.5,14.5,9,14.5,20;Pw16,20,16,10,18.5,6,21,10,21,20;Lk2,14,22,14',
  stonewall: 'Rs4,9,16,11;Lk4,14.5,20,14.5;Lk12,9,12,14.5;Lk8,14.5,8,20;Lk16,14.5,16,20',
  thornrow: 'Lw4,18,20,10;Tb8,13,10,8,11,14;Tb13,11,16,7,16,13;Tb17,10,20,6,20,11',
  leanto: 'Lw4,8,18,4;Lw6,20,6,10;Lw18,20,18,6;lh7,20,7,12,17,9,17,20', perch: 'Rw6,4,12,2.5;Rw7,6,2,14;Rw15,6,2,14;Lk9,20,15,12;Lk15,20,9,12',
  bellpost: 'Rw11,10,2,10;Rk5,4,14,2;Eg12,9,3.6,4.4;Cb12,14,1.3', chest: 'Rw5,10,14,9;Rw5,7,14,3.5;Lk12,7,12,19;Rg11,12.5,2,3',
  cache: 'Rw7,13,11,7;Rw7,10.5,11,2.6;Lk17,10,17,3;Tr17,3,21,4.6,17,6.4', rack: 'Lw5,20,5,6;Lw19,20,19,6;Lk5,6,19,6;Rm8,6,2.6,8;Rm12,6,2.6,10;Rm16,6,2.6,7',
  garden: 'Rw4,15,16,5;Lt8,15,8,9;Lt12,15,12,8;Lt16,15,16,10;Et8,8.5,2.2,1.4;Et12,7.5,2.2,1.4;Et16,9.5,2.2,1.4',
  snare: 'ch12,13,5.5;Lw18,20,18,8;Lk18,8,16,9', roof: 'Pw3,10,12,5,21,10,21,13,3,13;La6,3,5,5.4;La12,2,11,4.4;La18,3,17,5.4',
  bench: 'Rw4,10,16,2.6;Rw5.5,12.6,2.4,7;Rw16,12.6,2.4,7;Ls8,10,11,6;Ts14,5,18,8,13,9',
  kiln: 'Es12,13,8,8;Rk9,15,6,6;Do12,17.5,2.2', forge: 'Rk5,4,4,8;Do7,6,2.4;Rd11,14,10,3;Rd14.5,17,3,3;Ce16,15.5,1.5',
  brick: 'Rc5,8,14,9;Lk5,12.5,19,12.5;Lk12,8,12,12.5;Lk8.5,12.5,8.5,17;Lk15.5,12.5,15.5,17',
  glass: 'Ra6,5,12,14;Lb8,16,14,8;Lb11,18,16,10', iron: 'Pd5,10,19,10,16.5,17,7.5,17;Ce9,13.5,1.4;Ce14,13.5,1.2',
  charcoal: 'Ck7,15,3.4;Ck12,17,4;Ck17,14,3;Ce10,14,1.1;Ce15,16,1',
  coat: 'Ph8,5,16,5,18,10,16.5,20,7.5,20,6,10;Lk12,6,12,19;lh9,5,12,8,15,5', cloak: 'Pv7,4,17,4,20,19,12,21,4,19;Lb9,8,8,14;Lb12,7,12,15;Lb15,8,16,14',
  boots: 'Ph8,4,13,4,13,13,18,13,18,17,8,17;Lb8,8,13,8;Lb8,12,13,12', satchel: 'Rh6,9,12,10;Ph6,9,18,9,15,13,9,13;Lk8,9,5,3;Lk16,9,19,3',
};
const _ic = {};
export function iconImg(id) {
  if (!_ic[id]) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 48;
    const x = cv.getContext('2d'); x.scale(2, 2); x.lineJoin = x.lineCap = 'round';
    if ('sling|snare|mothlamp|saltpack|iron|charcoal'.includes(id)) { x.beginPath(); x.arc(12, 12, 11, 0, 7); x.fillStyle = '#efe9dc'; x.fill(); } // pale medallion
    for (const op of (ICONS[id] || '').split(';')) {
      if (!op) continue;
      const n = op.slice(2).split(',').map(Number), col = IPAL[op[1]] || '#fff', sh = op[0];
      x.beginPath();
      if (sh === 'L' || sh === 'l') { x.moveTo(n[0], n[1]); for (let i = 2; i < n.length; i += 2) x.lineTo(n[i], n[i + 1]); x.strokeStyle = col; x.lineWidth = sh === 'L' ? 2.6 : 1.8; x.stroke(); continue; }
      if (sh === 'T' || sh === 'P') { x.moveTo(n[0], n[1]); for (let i = 2; i < n.length; i += 2) x.lineTo(n[i], n[i + 1]); x.closePath(); }
      else if (sh === 'R' || sh === 'r') x.rect(n[0], n[1], n[2], n[3]);
      else if (sh === 'C' || sh === 'c') x.arc(n[0], n[1], n[2], 0, 7);
      else if (sh === 'E') x.ellipse(n[0], n[1], n[2], n[3], 0, 0, 7);
      else if (sh === 'D') { const [cx, cy, s] = n; x.moveTo(cx, cy - s); x.quadraticCurveTo(cx + s * .7, cy - s * .1, cx + s * .55, cy + s * .5); x.quadraticCurveTo(cx + s * .3, cy + s, cx, cy + s); x.quadraticCurveTo(cx - s * .3, cy + s, cx - s * .55, cy + s * .5); x.quadraticCurveTo(cx - s * .7, cy - s * .1, cx, cy - s); }
      if (sh === 'c' || sh === 'r') { x.strokeStyle = col; x.lineWidth = 1.8; x.stroke(); }
      else { x.fillStyle = col; x.fill(); x.strokeStyle = 'rgba(8,10,14,.4)'; x.lineWidth = .8; x.stroke(); }
    }
    _ic[id] = cv.toDataURL();
  }
  return `<img class="icn" src="${_ic[id]}" alt="">`;
}
function limb(ctx, x1, y1, x2, y2, x3, y3, w, col) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
}
function fingers(ctx, x, y, dir, len, col, w) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath();
  for (const a of [-0.5, 0, 0.5]) { ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len * dir, y + Math.abs(Math.sin(a)) * len * 0.7 + len * 0.45); }
  ctx.stroke();
}

export function darkness(g) {
  if (g.inNight) return 1;
  const gap = nightGap(g);
  return gap < 240 ? (240 - gap) / 240 * 0.55 : 0;
}

export function drawWorld(cv, g) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, cx = W / 2;
  const dark = darkness(g), p = g.player;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  const stops = g.inNight ? ['#02030c', '#060b20', '#14253f']
    : dark > 0.3 ? ['#5d6bb8', '#d98a72', '#ffd9a0']
    : ['#5fb4e8', '#a9e2c6', '#fdf0bd'];
  sky.addColorStop(0, stops[0]); sky.addColorStop(0.55, stops[1]); sky.addColorStop(1, stops[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  if (g.inNight) {
    for (let i = 0; i < 150; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % (H * 0.58);
      const tw = 0.6 + 0.4 * Math.sin(g.t * 1.6 + i * 1.37);
      ctx.fillStyle = `rgba(255,255,255,${(0.22 + (i % 5) * 0.13) * tw * dark})`;
      const s = i % 11 === 0 ? 3 : i % 3 === 0 ? 2 : 1.4;
      ctx.fillRect(x, y, s, s);
    }
    for (let i = 0; i < 9; i++) {
      const x = (i * 317.7 + 60) % W, y = (i * 131.3) % (H * 0.4);
      const tw = 0.7 + 0.3 * Math.sin(g.t * 2.2 + i * 2.4);
      ctx.fillStyle = `rgba(255,252,240,${0.95 * tw * dark})`;
      ctx.fillRect(x - 1.3, y - 1.3, 2.6, 2.6);
      ctx.fillStyle = `rgba(210,225,255,${0.5 * tw * dark})`;
      ctx.fillRect(x - 5, y - 0.7, 10, 1.4); ctx.fillRect(x - 0.7, y - 5, 1.4, 10);
    }
  }
  const sunX = cx + 330, sunY = H * 0.30;
  if (dark > 0.6) {
    const hg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 74);
    hg.addColorStop(0, 'rgba(205,220,255,.28)'); hg.addColorStop(1, 'rgba(205,220,255,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(sunX, sunY, 74, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(sunX, sunY, 26, 0, 7); ctx.fillStyle = '#e8ecf2'; ctx.fill();
    ctx.fillStyle = 'rgba(158,170,192,.55)';
    ctx.beginPath(); ctx.arc(sunX - 8, sunY - 5, 5, 0, 7); ctx.arc(sunX + 9, sunY + 8, 3.6, 0, 7); ctx.arc(sunX + 4, sunY - 12, 2.8, 0, 7); ctx.fill();
  } else {
    const sY = sunY + dark * H * 0.30;
    const hg = ctx.createRadialGradient(sunX, sY, 10, sunX, sY, 96);
    hg.addColorStop(0, `rgba(255,215,94,${0.4 - dark * 0.35})`); hg.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(sunX, sY, 96, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(sunX, sY, 34, 0, 7); ctx.fillStyle = mix('#ffd75e', '#ff8a3c', dark * 0.85); ctx.fill();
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
    ctx.globalAlpha = alpha * (g.inNight ? 1 : 0.72);
    ctx.fillStyle = g.inNight ? (par < 0.5 ? '#0e1830' : '#16223c') : biomeAt(mod(p.pos + 320 * par, RING)).ground;
    ctx.fill(); ctx.globalAlpha = 1;
    const propA = g.inNight ? '.55' : '.42';
    ctx.fillStyle = `rgba(8,12,22,${propA})`; ctx.strokeStyle = `rgba(8,12,22,${propA})`;
    for (const [x, y, wp] of pts) {
      const anchor = Math.floor(wp / 47);
      if (hash(anchor * 3.1 + par * 10) > 0.5 || Math.abs(wp - (anchor * 47 + 23.5)) > 13) continue;
      const kind = hash(anchor * 7.3), hgt = (15 + hash(anchor * 5.9) * 11) * (par < 0.5 ? 0.8 : 1.3);
      if (par < 0.5 && hash(anchor * 9.7) < 0.16) { // distant ruin: two broken towers
        const rh = hgt * 3.4;
        ctx.beginPath();
        ctx.moveTo(x - 14, y + 3); ctx.lineTo(x - 12, y - rh); ctx.lineTo(x - 7, y - rh * 0.8); ctx.lineTo(x - 5, y - rh * 0.94); ctx.lineTo(x - 3, y + 3);
        ctx.moveTo(x + 4, y + 3); ctx.lineTo(x + 6, y - rh * 0.62); ctx.lineTo(x + 10, y - rh * 0.74); ctx.lineTo(x + 13, y + 3);
        ctx.closePath(); ctx.fill(); continue;
      }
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
  ctx.beginPath();
  for (let x = 0; x <= W; x += 24) { const y = groundY(H, x - cx) + 21; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fillStyle = 'rgba(26,18,10,.48)'; ctx.fill();
  ctx.beginPath();
  for (let x = 0; x <= W; x += 24) { const y = groundY(H, x - cx); x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  for (let x = W; x >= 0; x -= 24) ctx.lineTo(x, groundY(H, x - cx) + 21);
  ctx.closePath(); ctx.fillStyle = bgrad; ctx.fill();
  if (g.weather === 'SNOW') {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) { const y = groundY(H, x - cx); x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    for (let x = W; x >= 0; x -= 24) ctx.lineTo(x, groundY(H, x - cx) + 21);
    ctx.closePath(); ctx.fillStyle = 'rgba(238,244,255,.42)'; ctx.fill();
  }
  for (const [off, col] of [[0, 'rgba(255,255,255,.20)'], [23, 'rgba(0,0,0,.25)']]) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) { const y = groundY(H, x - cx) + off; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
  }
  for (let x = 4; x < W; x += 13) {
    const wp = mod(p.pos + (x - cx) / PX, RING), cell = Math.floor(wp * 1.7), h1 = hash(cell * 1.93), y = groundY(H, x - cx);
    const b = biomeAt(wp), v = h1 * (Math.abs(dist(wp, 0)) < 100 ? 0.5 : 1);
    if (v < 0.24) {
      ctx.strokeStyle = b.dark; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let k = -1; k <= 1; k++) { ctx.moveTo(x + k * 2.4, y + 4); ctx.lineTo(x + k * 3.6, y - 3 - h1 * 14); }
      ctx.stroke(); ctx.globalAlpha = 1;
    } else if (v < 0.32) {
      ctx.fillStyle = 'rgba(20,22,28,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 6, 2.6 + h1 * 3, 2, 0, 0, 7); ctx.fill();
    } else if (v < 0.37) {
      ctx.fillStyle = (b.name === 'PALMREACH' || b.name === 'MOSSMERE') ? '#e88ab0' : '#e8e2d2';
      ctx.fillRect(x, y + 2, 2.4, 2.4); ctx.fillRect(x + 4, y + 4, 2, 2);
    } else if (v < 0.47) {
      const k = hash(cell * 4.31);
      if (k < 0.3 && /ASHFEN|MOSSMERE|THORNWOOD/.test(b.name)) { // mushroom ring
        ctx.fillStyle = '#e8e2d2'; ctx.fillRect(x - 0.8, y - 2, 1.6, 3.6); ctx.fillRect(x + 3.6, y - 1, 1.2, 2.6);
        ctx.fillStyle = '#c14b4b'; ctx.beginPath(); ctx.ellipse(x, y - 2.4, 3.8, 2.3, 0, 3.2, 6.3); ctx.ellipse(x + 4.2, y - 1.6, 2.5, 1.6, 0, 3.2, 6.3); ctx.fill();
      } else if (k < 0.55 && /BRIMSTONE|WRECKSHORE|POINT/.test(b.name)) { // old bones
        ctx.strokeStyle = ctx.fillStyle = 'rgba(239,233,220,.8)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, y + 1.5, 4.6, 3.4, 6.1); ctx.stroke();
        ctx.beginPath(); ctx.arc(x - 3.6, y - 1.2, 1.5, 0, 7); ctx.arc(x + 3.8, y - 0.4, 1.3, 0, 7); ctx.fill();
      } else if (k < 0.82) { // ruin shard
        ctx.fillStyle = 'rgba(24,28,38,.7)'; ctx.beginPath(); ctx.moveTo(x - 4.2, y + 3); ctx.lineTo(x - 1, y - 6 - h1 * 7); ctx.lineTo(x + 3.8, y + 3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(232,226,210,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 1, y - 4); ctx.lineTo(x + 0.6, y + 2); ctx.stroke();
      } else if (Math.abs(dist(wp, 0)) < 110) { // waymark post
        ctx.fillStyle = '#6b4a26'; ctx.fillRect(x - 1, y - 7, 2, 9.4);
        ctx.fillStyle = '#a8793c'; ctx.fillRect(x - 4.6, y - 7.6, 8.8, 3.1);
      }
    }
  }
  const sx = pos => cx + dist(pos, p.pos) * PX;
  const sy = pos => groundY(H, sx(pos) - cx);
  const edgeX = sx(g.edge), trailX = edgeX - NIGHT_WIDTH * PX;
  if (edgeX > -260 && trailX < W + 260) {
    const x0 = Math.max(0, trailX), x1 = Math.min(W, edgeX);
    if (x1 > x0) {
      const sg = ctx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, `rgba(4,6,16,${0.55 + dark * 0.4})`); sg.addColorStop(1, `rgba(9,8,24,${0.45 + dark * 0.42})`);
      ctx.fillStyle = sg; ctx.fillRect(x0, 0, x1 - x0, H);
      ctx.fillStyle = 'rgba(235,240,255,.6)';
      for (let i = 0; i < 40; i++) { const x = (i * 211.7) % W, y = (i * 83.3) % (H * 0.5); if (x > x0 && x < x1) ctx.fillRect(x, y, i % 5 === 0 ? 2.4 : 1.6, i % 5 === 0 ? 2.4 : 1.6); }
    }
    if (trailX > 0 && trailX < W + 160) {
      const tg = ctx.createLinearGradient(trailX - 150, 0, trailX, 0);
      tg.addColorStop(0, 'rgba(5,7,18,0)'); tg.addColorStop(1, `rgba(5,7,18,${0.5 + dark * 0.4})`);
      ctx.fillStyle = tg; ctx.fillRect(Math.max(0, trailX - 150), 0, Math.min(W, trailX) - Math.max(0, trailX - 150), H);
    }
    if (edgeX > -80 && edgeX < W + 80) {
      const gg = ctx.createLinearGradient(edgeX, 0, edgeX + 320, 0);
      gg.addColorStop(0, 'rgba(255,158,84,.22)'); gg.addColorStop(0.16, 'rgba(146,96,220,.17)');
      gg.addColorStop(0.52, 'rgba(70,50,130,.08)'); gg.addColorStop(1, 'rgba(70,50,130,0)');
      ctx.fillStyle = gg; ctx.fillRect(edgeX, 0, 320, H);
      for (let y = -12; y < H + 24; y += 30) {
        const hh = hash(y * 0.37 + 5), fx = edgeX - 8 - hh * 36 + Math.sin(g.t * 0.6 + y * 0.045) * 5;
        ctx.fillStyle = 'rgba(9,7,22,.5)';
        ctx.beginPath(); ctx.arc(fx, y, 21 + hh * 21, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(9,7,22,.66)';
      for (let y = 30; y < H; y += 84) {
        const tl = 13 + hash(y * 1.7) * 17;
        ctx.beginPath(); ctx.moveTo(edgeX - 4, y); ctx.lineTo(edgeX + tl, y + 7); ctx.lineTo(edgeX - 4, y + 16); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(198,170,255,.85)'; ctx.lineWidth = 2.5; ctx.beginPath();
      for (let y = 0; y <= H; y += 22) { const rx = edgeX + Math.sin(y * 0.021 + g.t * 0.7) * 5; y === 0 ? ctx.moveTo(rx, y) : ctx.lineTo(rx, y); }
      ctx.stroke();
    }
    if (g.inNight && edgeX > -260 && edgeX < W + 260) {
      const dg = ctx.createRadialGradient(edgeX + 210, H * 0.60, 10, edgeX + 210, H * 0.60, 330);
      dg.addColorStop(0, 'rgba(255,214,140,.20)'); dg.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = dg; ctx.fillRect(Math.max(0, edgeX - 120), 0, W - Math.max(0, edgeX - 120), H);
    }
  }
  for (const n of g.nodes) { if (n.left <= 0) continue; const x = sx(n.pos); if (x < -40 || x > W + 40) continue; drawNode(ctx, n, x, sy(n.pos), dark);
    const pu = 1 + Math.sin(g.t * 3.2 + n.pos) * 0.16;
    ctx.strokeStyle = 'rgba(255,215,94,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, sy(n.pos) + 4, 16 * pu, 5.5 * pu, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 1; }
  for (const s of g.structures) { const x = sx(s.pos); if (x < -60 || x > W + 60) continue; drawStructure(ctx, g, s, x, sy(s.pos)); }
  drawBeacon(ctx, g, sx(0), sy(0), dark);
  const dayF = g.inNight ? 1 : 0.38;
  for (const L of lights(g)) {
    const x = sx(L.pos); if (x < -320 || x > W + 320) continue;
    const pr = L.r * PX * 1.02;
    ctx.save(); ctx.translate(x, sy(L.pos) + 4); ctx.scale(1, (11 + L.r * 0.32) / pr);
    const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, pr);
    pg.addColorStop(0, `rgba(255,186,92,${(0.30 + dark * 0.10) * dayF})`);
    pg.addColorStop(0.62, `rgba(255,170,80,${(0.20 + dark * 0.08) * dayF})`);
    pg.addColorStop(0.86, `rgba(255,150,60,${(0.07 + dark * 0.05) * dayF})`);
    pg.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, pr, 0, 7); ctx.fill(); ctx.restore();
    ctx.strokeStyle = `rgba(255,176,92,${(0.16 + dark * 0.12) * dayF})`; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(x, sy(L.pos) + 4, pr * 0.97, (11 + L.r * 0.32) * 0.97, 0, 0, 7); ctx.stroke(); ctx.lineWidth = 1;
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const L of lights(g)) {
    const x = sx(L.pos); if (x < -340 || x > W + 340) continue;
    const r = L.r * PX * 1.35, gr = ctx.createRadialGradient(x, sy(L.pos) - 22, 4, x, sy(L.pos) - 22, r);
    gr.addColorStop(0, `rgba(255,190,80,${(0.30 + dark * 0.20) * dayF})`); gr.addColorStop(0.55, `rgba(255,170,70,${(0.13 + dark * 0.09) * dayF})`); gr.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x, sy(L.pos) - 22, r, r * 0.6, 0, 0, 7); ctx.fill();
    const rc = r * 0.42, gc = ctx.createRadialGradient(x, sy(L.pos) - 22, 2, x, sy(L.pos) - 22, rc);
    gc.addColorStop(0, `rgba(255,232,175,${(0.30 + dark * 0.22) * dayF})`); gc.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = gc; ctx.beginPath(); ctx.arc(x, sy(L.pos) - 22, rc, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (dark > 0.5 && !g.inNight) { /* dusk shade only */ }
  if (g.inNight) { ctx.fillStyle = 'rgba(2,3,10,.23)'; ctx.fillRect(0, 0, W, H); }
  const labelled = [];
  for (const c of g.creatures) { if (c.dead) continue; const x = sx(c.pos); if (x < -70 || x > W + 70) continue; drawCreature(ctx, g, c, x, sy(c.pos), dark); if (Math.abs(dist(c.pos, p.pos)) < 110) labelled.push(c); }
  drawPlayer(ctx, g, cx, groundY(H, 0), dark);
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
  if (g.weather === 'RAIN') { ctx.strokeStyle = 'rgba(225,240,255,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 160; i++) { const x = (i * 61 + g.t * 620) % (W + 60), y = (i * 89 + g.t * 900) % H; ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26); } ctx.stroke(); ctx.lineWidth = 1; }
  if (g.weather === 'ASHFALL') { ctx.fillStyle = 'rgba(200,190,180,.5)'; for (let i = 0; i < 46; i++) { const x = (i * 83 + Math.sin(g.t + i) * 22 + g.t * 14) % W, y = (i * 67 + g.t * 36) % H; ctx.fillRect(x, y, 3, 3); } }
  if (g.weather === 'SNOW') { ctx.fillStyle = 'rgba(255,255,255,.88)'; for (let i = 0; i < 110; i++) { const x = (i * 67 + Math.sin(g.t * .8 + i * 1.93) * 24 + g.t * 9) % (W + 30), y = (i * 59 + g.t * (34 + (i % 4) * 9)) % H; ctx.beginPath(); ctx.arc(x, y, 1.5 + (i % 3) * .8, 0, 7); ctx.fill(); } }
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
  if (g.screen === 'play') {
    let bn = null, bd = 7;
    for (const n of g.nodes) { if (n.left <= 0) continue; const d = Math.abs(dist(n.pos, p.pos)); if (d < bd) { bd = d; bn = n; } }
    let label = null;
    if (bn) label = 'E — GATHER ' + Object.keys(bn.yields).map(m => MATERIALS[m][0]).join(' + ');
    else if (Math.abs(dist(0, p.pos)) < 8 && beaconNext(g)) label = 'E — RAISE THE BEACON: ' + beaconNext(g).name;
    if (label) {
      ctx.font = '800 14px "Segoe UI"'; const w = ctx.measureText(label).width + 24, y0 = groundY(H, 0) - 200;
      ctx.fillStyle = 'rgba(9,16,32,.94)'; ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(cx - w / 2, y0, w, 27, 7); fin(ctx);
      ctx.fillStyle = '#ffd75e'; ctx.textAlign = 'center'; ctx.fillText(label, cx, y0 + 19);
    }
    const arrowTo = (pos, col, text) => { const x = sx(pos); if (x > -30 && x < W + 30) return; const dir = x < 0 ? -1 : 1, ax = dir < 0 ? 27 : W - 27, ay = H * 0.52 + Math.sin(g.t * 3) * 5;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax + dir * 13, ay); ctx.lineTo(ax - dir * 9, ay - 9); ctx.lineTo(ax - dir * 9, ay + 9); ctx.closePath(); ctx.fill();
      ctx.font = '800 10.5px "Segoe UI"'; ctx.textAlign = 'center'; ctx.fillText(text, ax, ay + 25); };
    let fs = null, fd = 1e9;
    for (const s of g.structures) { const r = RECIPE[s.id]; if (r && r.fx.fuel) { const d = Math.abs(dist(s.pos, p.pos)); if (d < fd) { fd = d; fs = s; } } }
    if (fs) arrowTo(fs.pos, '#ffb84d', 'FIRE');
    if (!g.beaconLit) arrowTo(0, '#ffd75e', 'BEACON');
  }
}

function drawNode(ctx, n, x, y, dark) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1.55, 1.55); ctx.lineWidth = 2.2; ctx.strokeStyle = '#20242c';
  const K = n.kind;
  if (K === 'palm' || K === 'resinpine' || K === 'deadwood') {
    ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -34, 9, -52); ctx.stroke();
    ctx.strokeStyle = K === 'resinpine' ? '#2f5c27' : '#4d8f3f'; for (let i = 0; i < 5; i++) { const a = -0.4 - i * 0.5; ctx.beginPath(); ctx.moveTo(9, -52); ctx.quadraticCurveTo(9 + Math.cos(a) * 20, -52 + Math.sin(a) * 14 - 6, 9 + Math.cos(a) * 30, -52 + Math.sin(a) * 20 + 8); ctx.stroke(); }
  } else if (K === 'boulder' || K === 'orevein' || K === 'flints') {
    ctx.fillStyle = K === 'orevein' ? '#5c4a52' : '#7d8590'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-9, -17); ctx.lineTo(5, -22); ctx.lineTo(16, -6); ctx.lineTo(14, 0); ctx.closePath(); fin(ctx);
    if (K === 'orevein') { ctx.fillStyle = '#ff9a3c'; ctx.fillRect(-4, -15, 5, 5); ctx.fillRect(6, -9, 4, 4); }
  } else if (K === 'berrybush' || K === 'mosspatch' || K === 'garden') {
    ctx.fillStyle = K === 'mosspatch' ? '#3f7d4a' : '#3f7038'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-11 + i * 7, -7 - (i % 2) * 5, 8, 0, 7); ctx.fill(); }
    ctx.fillStyle = K === 'mosspatch' ? '#57d977' : '#8e4bb5'; for (let i = 0; i < 4; i++) ctx.fillRect(-12 + i * 7, -13 + (i % 2) * 4, 4, 4);
  } else { // banks, pits, pans, nests, rocks: a worked patch of ground
    ctx.fillStyle = { shellbank: '#e8dcc3', claypit: '#b0603c', saltpan: '#f2f2f2', nest: '#a8894a', bonepile: '#efe9dc', crabrock: '#8a8f96', charlog: '#3a3f45', oilseep: '#2c2c34' }[K] || '#999';
    ctx.beginPath(); ctx.ellipse(0, -3, 17, 6, 0, 0, 7); fin(ctx);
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
      ctx.fillStyle = s.id === 'sunlens' ? '#9fd8e8' : '#ffd75e'; ctx.beginPath(); ctx.arc(0, -52, s.id === 'lantern' ? 9 : 7, 0, 7); fin(ctx);
      break; }
    case 'palisade': case 'thornrow': {
      ctx.fillStyle = s.id === 'thornrow' ? '#54683c' : '#8a6136';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 8, 0); ctx.lineTo(-11 + i * 8, -34 - (i % 2) * 6); ctx.lineTo(-8 + i * 8, 0); ctx.closePath(); fin(ctx); }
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
    case 'kiln': ctx.fillStyle = '#a44a32'; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-11, -26); ctx.lineTo(11, -26); ctx.lineTo(14, 0); ctx.closePath(); fin(ctx); if (s.fuel !== 0) flame(14); break;
    case 'forge': ctx.fillStyle = '#4a4f58'; ctx.fillRect(-15, -18, 30, 18); ctx.strokeRect(-15, -18, 30, 18); ctx.fillStyle = '#ff7a2e'; ctx.fillRect(-6, -12, 12, 7); break;
    default: ctx.fillStyle = '#8a6136'; ctx.fillRect(-10, -12, 20, 12);
  }
  ctx.restore();
}

function drawBeacon(ctx, g, x, y, dark) {
  if (x < -90 || x > ctx.canvas.width + 90) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1.42, 1.42); ctx.lineWidth = 2.2; ctx.strokeStyle = '#20242c';
  const h = [0, 26, 74, 96, 118, 132][g.beacon];
  if (!g.beaconLit) { const pg = ctx.createLinearGradient(0, -195, 0, 0); pg.addColorStop(0, 'rgba(255,215,94,0)'); pg.addColorStop(1, 'rgba(255,215,94,.30)'); ctx.fillStyle = pg; ctx.fillRect(-3.5, -195, 7, 195); }
  ctx.fillStyle = '#6e5830'; ctx.fillRect(-20, -8, 40, 8);
  if (g.beacon >= 1) { ctx.fillStyle = '#7d8590'; ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(-9, -30); ctx.lineTo(9, -30); ctx.lineTo(16, -8); ctx.closePath(); fin(ctx); }
  if (g.beacon >= 2) { ctx.strokeStyle = '#6e4f35'; ctx.beginPath(); ctx.moveTo(-4, -30); ctx.lineTo(-4, -76); ctx.moveTo(4, -30); ctx.lineTo(4, -76); ctx.moveTo(-9, -52); ctx.lineTo(9, -52); ctx.stroke(); }
  if (g.beacon >= 3) { ctx.fillStyle = '#31424e'; ctx.fillRect(-11, -98, 22, 24); ctx.strokeRect(-11, -98, 22, 24); }
  if (g.beacon >= 4) { ctx.fillStyle = '#9fd8e8'; ctx.beginPath(); ctx.arc(0, -86, 8, 0, 7); fin(ctx); }
  if (g.beaconLit) {
    ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(0, -86, 5.5, 0, 7); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const sg = ctx.createLinearGradient(0, -86, 0, -300);
    sg.addColorStop(0, 'rgba(255,224,130,.34)'); sg.addColorStop(0.6, 'rgba(255,210,100,.12)'); sg.addColorStop(1, 'rgba(255,210,100,0)');
    ctx.fillStyle = sg; ctx.beginPath();
    ctx.moveTo(-4.5, -86); ctx.lineTo(4.5, -86); ctx.lineTo(21, -300); ctx.lineTo(-21, -300); ctx.closePath(); ctx.fill();
    const gr = ctx.createRadialGradient(0, -86, 4, 0, -86, 210); gr.addColorStop(0, 'rgba(255,215,94,.5)'); gr.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, -86, 210, 0, 7); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = '#ffd75e'; ctx.font = '700 11px "Segoe UI"'; ctx.textAlign = 'center';
  ctx.fillText('THE BEACON · STAGE ' + g.beacon + ' OF 5', 0, 16);
  ctx.restore();
}

function glowEyes(ctx, x, y, dx, r) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(x, y, 0.5, x, y, r * 5.2);
  gr.addColorStop(0, 'rgba(127,227,208,.55)'); gr.addColorStop(1, 'rgba(127,227,208,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * 5.2, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#9ff7e4';
  ctx.beginPath(); ctx.arc(x - dx, y, r, 0, 7); ctx.arc(x + dx, y, r, 0, 7); ctx.fill();
}
function rimArc(ctx, x, y, rx, ry, a) {
  if (a <= 0.03) return;
  ctx.strokeStyle = `rgba(255,198,120,${a})`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke(); ctx.lineWidth = 1.7;
}
const ell = (ctx, x, y, rx, ry, col, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 7); if (col !== undefined) ctx.fillStyle = col; fin(ctx); };
const ellF = (ctx, x, y, rx, ry, col, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, 7); ctx.fillStyle = col; ctx.fill(); };
const cir = (ctx, x, y, r, col) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); if (col !== undefined) ctx.fillStyle = col; fin(ctx); };
const fin = (ctx, col) => { if (col !== undefined) ctx.fillStyle = col; ctx.fill(); ctx.stroke(); };
function figure(ctx, g, c, def, dark) {
  const M = (x, y) => ctx.moveTo(x, y), L = (x, y) => ctx.lineTo(x, y), Q = (a, b, c, d, e, f) => ctx.quadraticCurveTo(a, b, c, d, e, f);
  const s = def.size, t = g.t, ph = Math.sin(t * 6 + c.wob), col = def.col;
  const night = def.when === 'night';
  const core = dk(col, night ? 0.52 : 0.30), deep = dk(col, night ? 0.72 : 0.52), lite = lt(col, 0.28);
  ctx.lineWidth = 1.7; ctx.strokeStyle = '#12141c'; ctx.lineJoin = 'round';
  const glow = dark > 0.4 && def.when !== 'day';
  let rimA = 0; // firelight rim: the nearer a light, the stronger the edge
  for (const L of lights(g)) { const d = Math.abs(dist(L.pos, c.pos)); if (d < L.r + 5) rimA = Math.max(rimA, (1 - d / (L.r + 5)) * (0.25 + dark * 0.65)); }
  const legs4 = (hipY, len, spread, w, lcol) => {
    ctx.strokeStyle = lcol; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath();
    for (const [lx, f] of [[-spread, 1], [-spread * 0.42, -1], [spread * 0.42, -1], [spread, 1]]) {
      const kx = lx + ph * s * 0.13 * f;
      M(lx, hipY); L(kx, hipY + len * 0.55); L(kx + ph * s * 0.2 * f, 0);
    }
    ctx.stroke(); ctx.strokeStyle = '#12141c'; ctx.lineWidth = 1.7;
  };
  const eyeD = (x, y, r) => { ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  switch (def.id) {
    case 'crab': { // v3.3: claws raised and open, eyes on tall stalks
      ctx.strokeStyle = deep; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.beginPath();
      for (const f of [-1, 1]) for (let i = 0; i < 3; i++) { const lx = f * s * (0.3 + i * 0.3); M(lx, -s * 0.22); L(lx + f * s * 0.34, -s * 0.08); L(lx + f * s * 0.52, 0); }
      ctx.stroke();
      for (const f of [-1, 1]) {
        cir(ctx, f * s * 1.08, -s * 1.02, s * 0.46, core);
        ctx.fillStyle = deep; ctx.beginPath(); M(f * s * 1.08, -s * 1.5); L(f * s * 1.4, -s * 1.08); L(f * s * 0.76, -s * 1.08); ctx.closePath(); ctx.fill();
        ellF(ctx, f * s * 0.96, -s * 1.14, s * 0.2, s * 0.13, lite, f * 0.5);
      }
      ell(ctx, 0, -s * 0.4, s * 1.14, s * 0.56, core);
      ellF(ctx, 0, -s * 0.54, s * 0.88, s * 0.37, lite);
      ctx.strokeStyle = deep; ctx.lineWidth = 1.7; ctx.beginPath();
      M(s * 0.3, -s * 0.84); L(s * 0.38, -s * 1.32); M(-s * 0.3, -s * 0.84); L(-s * 0.38, -s * 1.32); ctx.stroke();
      eyeD(s * 0.4, -s * 1.38, s * 0.13); eyeD(-s * 0.4, -s * 1.38, s * 0.13);
      break; }
    case 'gull': {
      const flap = Math.sin(t * 7 + c.wob) * 0.55;
      ctx.fillStyle = deep; ctx.beginPath(); M(-s * 0.2, -s * 0.5);
      Q(-s * 0.9, -s * (1.1 + flap), -s * 1.5, -s * (0.9 + flap * 1.2));
      Q(-s * 0.8, -s * 0.55, -s * 0.1, -s * 0.3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = deep; ctx.lineWidth = 2; ctx.beginPath();
      for (const a of [-0.25, 0, 0.25]) { M(-s * 0.85, -s * 0.35); L(-s * 1.35, -s * 0.35 + a * s); }
      ctx.stroke(); ctx.lineWidth = 1.7;
      ell(ctx, 0, -s * 0.35, s * 0.95, s * 0.42, core);
      ellF(ctx, -s * 0.1, -s * 0.48, s * 0.7, s * 0.26, lite);
      cir(ctx, s * 0.88, -s * 0.58, s * 0.34, core);
      ctx.fillStyle = '#e8912d'; ctx.beginPath(); M(s * 1.14, -s * 0.66); L(s * 1.52, -s * 0.52); L(s * 1.14, -s * 0.44); ctx.closePath(); ctx.fill();
      eyeD(s * 0.94, -s * 0.64, s * 0.08);
      ctx.fillStyle = lt(col, 0.1); ctx.beginPath(); M(s * 0.1, -s * 0.45);
      Q(-s * 0.5, -s * (1.25 + flap), -s * 1.25, -s * (1.05 + flap * 1.25));
      Q(-s * 0.45, -s * 0.4, s * 0.25, -s * 0.25); ctx.closePath(); fin(ctx);
      break; }
    case 'rat': {
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.13; ctx.lineCap = 'round';
      ctx.beginPath(); M(-s * 0.9, -s * 0.45); Q(-s * 1.7, -s * 0.2, -s * 1.95, -s * 0.62 + Math.sin(t * 3 + c.wob) * s * 0.08); ctx.stroke();
      legs4(-s * 0.3, s * 0.3, s * 0.62, s * 0.14, deep);
      ell(ctx, 0, -s * 0.52, s * 1.02, s * 0.46, core);
      ellF(ctx, -s * 0.08, -s * 0.66, s * 0.74, s * 0.27, lite);
      cir(ctx, s * 0.52, -s * 0.98, s * 0.21, core);
      ctx.fillStyle = dk(col, 0.45); ctx.beginPath(); ctx.arc(s * 0.52, -s * 0.98, s * 0.1, 0, 7); ctx.fill();
      ctx.fillStyle = core; ctx.beginPath(); M(s * 0.55, -s * 0.88); L(s * 1.42, -s * 0.5); L(s * 0.6, -s * 0.3); ctx.closePath(); fin(ctx);
      eyeD(s * 0.78, -s * 0.66, s * 0.09);
      ctx.strokeStyle = 'rgba(240,240,240,.6)'; ctx.lineWidth = 0.8; ctx.beginPath();
      M(s * 1.3, -s * 0.52); L(s * 1.62, -s * 0.6); M(s * 1.3, -s * 0.46); L(s * 1.6, -s * 0.4); ctx.stroke();
      break; }
    case 'boar': {
      legs4(-s * 0.42, s * 0.42, s * 0.6, s * 0.17, deep);
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.arc(-s * 1.05, -s * 1.05, s * 0.17, 2.4, 5.6); ctx.stroke();
      ell(ctx, 0, -s * 0.88, s * 1.0, s * 0.66, core);
      ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(0, -s * 0.62, s * 0.88, s * 0.4, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.12; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const bx = -s * 0.72 + i * s * 0.26; M(bx, -s * 1.42); L(bx + s * 0.1, -s * 1.66); }
      ctx.stroke();
      rimArc(ctx, -s * 0.05, -s * 0.92, s * 0.94, s * 0.6, rimA);
      ctx.fillStyle = core; ctx.beginPath(); M(s * 0.62, -s * 1.3); L(s * 0.78, -s * 1.62); L(s * 0.98, -s * 1.34); ctx.closePath(); fin(ctx);
      ctx.fillStyle = core; cir(ctx, s * 0.92, -s * 0.98, s * 0.48);
      ell(ctx, s * 1.3, -s * 0.82, s * 0.2, s * 0.26, lt(col, 0.35));
      ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = s * 0.11; ctx.beginPath();
      ctx.arc(s * 1.16, -s * 0.6, s * 0.2, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
      ctx.beginPath(); ctx.arc(s * 1.3, -s * 0.58, s * 0.15, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
      eyeD(s * 0.98, -s * 1.12, s * 0.09);
      break; }
    case 'tortoise': {
      ctx.fillStyle = deep;
      for (const lx of [-s * 0.62, s * 0.55]) { ctx.beginPath(); ctx.roundRect(lx - s * 0.14, -s * 0.3, s * 0.28, s * 0.3, s * 0.08); fin(ctx); }
      ell(ctx, s * 1.05, -s * 0.42, s * 0.3, s * 0.22, core);
      eyeD(s * 1.16, -s * 0.48, s * 0.07);
      ctx.beginPath(); M(-s * 1.05, -s * 0.3); ctx.ellipse(0, -s * 0.3, s * 1.05, s * 0.78, 0, Math.PI, Math.PI * 2); ctx.closePath(); fin(ctx, core);
      ctx.strokeStyle = deep; ctx.lineWidth = 1.4; ctx.beginPath();
      ctx.ellipse(0, -s * 0.3, s * 0.68, s * 0.5, 0, Math.PI * 1.15, Math.PI * 1.85);
      M(-s * 0.68, -s * 0.62); Q(0, -s * 0.42, s * 0.68, -s * 0.62);
      M(0, -s * 1.06); L(0, -s * 0.8); ctx.stroke(); ctx.lineWidth = 1.7;
      rimArc(ctx, 0, -s * 0.34, s * 0.98, s * 0.72, rimA * 0.8);
      break; }
    case 'bat': {
      const flap = Math.sin(t * 9 + c.wob) * 0.5;
      ctx.fillStyle = core;
      for (const f of [-1, 1]) {
        ctx.beginPath(); M(f * s * 0.15, -s * 0.6);
        Q(f * s * 0.85, -s * (1.3 + flap * 0.7), f * s * 1.6, -s * (0.8 + flap));
        Q(f * s * 1.15, -s * 0.55, f * s * 0.95, -s * 0.72);
        Q(f * s * 0.7, -s * 0.38, f * s * 0.42, -s * 0.55);
        Q(f * s * 0.3, -s * 0.25, f * s * 0.15, -s * 0.3);
        ctx.closePath(); fin(ctx);
      }
      ell(ctx, 0, -s * 0.45, s * 0.38, s * 0.52);
      cir(ctx, 0, -s * 0.95, s * 0.3);
      for (const f of [-1, 1]) { ctx.beginPath(); M(f * s * 0.12, -s * 1.15); L(f * s * 0.3, -s * 1.5); L(f * s * 0.34, -s * 1.1); ctx.closePath(); fin(ctx); }
      if (glow) glowEyes(ctx, 0, -s * 0.98, s * 0.13, s * 0.07); else { eyeD(-s * 0.12, -s * 0.98, s * 0.07); eyeD(s * 0.12, -s * 0.98, s * 0.07); }
      ctx.fillStyle = '#f2ead8'; ctx.beginPath(); M(-s * 0.1, -s * 0.78); L(-s * 0.05, -s * 0.66); L(0, -s * 0.78); L(s * 0.05, -s * 0.66); L(s * 0.1, -s * 0.78); ctx.closePath(); ctx.fill();
      break; }
    case 'stag': {
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round'; ctx.beginPath();
      for (const [lx, f] of [[-s * 0.62, 1], [-s * 0.4, -1], [s * 0.45, -1], [s * 0.66, 1]]) {
        const kx = lx + ph * s * 0.1 * f;
        M(lx, -s * 1.1); L(kx, -s * 0.55); L(kx + ph * s * 0.17 * f, 0);
      }
      ctx.stroke();
      ctx.strokeStyle = core; ctx.lineWidth = s * 0.13; ctx.beginPath(); M(-s * 0.95, -s * 1.42); L(-s * 1.12, -s * 1.05); ctx.stroke();
      ell(ctx, 0, -s * 1.24, s * 0.98, s * 0.5, core);
      ellF(ctx, -s * 0.05, -s * 1.4, s * 0.78, s * 0.3, lite);
      rimArc(ctx, 0, -s * 1.26, s * 0.92, s * 0.46, rimA);
      ctx.strokeStyle = core; ctx.lineWidth = s * 0.34; ctx.beginPath(); M(s * 0.78, -s * 1.36); L(s * 1.04, -s * 1.8); ctx.stroke();
      ell(ctx, s * 1.18, -s * 1.88, s * 0.3, s * 0.2, core, -0.5);
      ellF(ctx, s * 0.94, -s * 1.98, s * 0.1, s * 0.16, core, 0.6);
      eyeD(s * 1.24, -s * 1.92, s * 0.06);
      ctx.strokeStyle = dk(col, 0.5); ctx.lineWidth = s * 0.07; ctx.beginPath();
      for (const f of [0.7, 1]) {
        const bx = s * (1.0 + 0.13 * (f - 0.7)), by = -s * 2.02;
        M(bx, by); Q(bx + s * 0.1 * f, by - s * 0.22, bx + s * 0.28 * f, by - s * 0.34);
        M(bx + s * 0.11 * f, by - s * 0.15); L(bx + s * 0.28 * f, by - s * 0.22);
        M(bx + s * 0.18 * f, by - s * 0.25); L(bx + s * 0.37 * f, by - s * 0.27);
      }
      ctx.stroke();
      break; }
    case 'thornback': {
      legs4(-s * 0.4, s * 0.4, s * 0.58, s * 0.16, deep);
      ell(ctx, 0, -s * 0.82, s * 0.98, s * 0.6, core);
      ctx.fillStyle = dk(col, 0.6);
      for (let i = 0; i < 5; i++) { const bx = -s * 0.66 + i * s * 0.3; ctx.beginPath(); M(bx - s * 0.13, -s * 1.28); L(bx, -s * (1.62 - Math.abs(i - 2) * 0.07)); L(bx + s * 0.13, -s * 1.28); ctx.closePath(); fin(ctx); }
      rimArc(ctx, 0, -s * 0.86, s * 0.9, s * 0.54, rimA);
      cir(ctx, s * 0.92, -s * 0.88, s * 0.42, core);
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.09; ctx.beginPath(); M(s * 0.95, -s * 0.72); L(s * 1.3, -s * 0.78); ctx.stroke();
      eyeD(s * 1.0, -s * 1.0, s * 0.08);
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.11; ctx.beginPath(); M(-s * 0.95, -s * 0.95); Q(-s * 1.3, -s * 0.8, -s * 1.38, -s * 0.45); ctx.stroke();
      ctx.fillStyle = dk(col, 0.6); ctx.beginPath(); M(-s * 1.38, -s * 0.62); L(-s * 1.5, -s * 0.3); L(-s * 1.24, -s * 0.34); ctx.closePath(); ctx.fill();
      break; }
    case 'ashmoth': {
      const flap = Math.sin(t * 5 + c.wob) * 0.4;
      for (const f of [-1, 1]) {
        ctx.fillStyle = 'rgba(216,208,232,.75)'; ctx.beginPath();
        ctx.ellipse(f * s * 0.62, -s * (0.72 + flap * 0.3), s * 0.62, s * 0.3, f * (0.5 + flap * 0.35), 0, 7); fin(ctx);
      }
      ctx.strokeStyle = deep; ctx.lineWidth = 1.2; ctx.beginPath();
      for (const f of [-1, 1]) { M(f * s * 0.14, -s * 0.95); Q(f * s * 0.4, -s * 1.3, f * s * 0.62, -s * 1.28); }
      ctx.stroke(); ctx.lineWidth = 1.7;
      ctx.fillStyle = deep; ctx.beginPath(); ctx.arc(-s * 0.64, -s * 1.28, s * 0.09, 0, 7); ctx.arc(s * 0.64, -s * 1.28, s * 0.09, 0, 7); ctx.fill();
      cir(ctx, 0, -s * 0.5, s * 0.56, core);
      ctx.fillStyle = lite; ctx.beginPath(); ctx.arc(-s * 0.14, -s * 0.68, s * 0.3, 0, 7); ctx.fill();
      eyeD(-s * 0.18, -s * 0.55, s * 0.1); eyeD(s * 0.18, -s * 0.55, s * 0.1);
      ctx.fillStyle = 'rgba(230,225,240,.7)';
      for (let i = 0; i < 3; i++) ctx.fillRect(-s * (0.9 + i * 0.35), -s * (0.3 + ((t * 0.7 + i * 0.4) % 0.8)), 1.8, 1.8);
      break; }
    case 'umbraling': {
      limb(ctx, -s * 0.52, -s * 1.05, -s * 0.78, -s * 0.55, -s * 0.7, -s * 0.08, s * 0.17, deep);
      limb(ctx, s * 0.52, -s * 1.05, s * 0.8, -s * 0.55, s * 0.72, -s * 0.08, s * 0.17, deep);
      fingers(ctx, -s * 0.7, -s * 0.08, -1, s * 0.16, deep, s * 0.07);
      fingers(ctx, s * 0.72, -s * 0.08, 1, s * 0.16, deep, s * 0.07);
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round'; ctx.beginPath();
      M(-s * 0.3, -s * 0.3); L(-s * 0.36 + ph * s * 0.08, 0); M(s * 0.3, -s * 0.3); L(s * 0.36 - ph * s * 0.08, 0); ctx.stroke();
      ell(ctx, 0, -s * 0.82, s * 0.72, s * 0.8, deep);
      ctx.beginPath(); M(-s * 0.42, -s * 1.44); L(-s * 0.55, -s * 1.78); L(-s * 0.2, -s * 1.56); ctx.closePath(); fin(ctx);
      ctx.beginPath(); M(s * 0.42, -s * 1.44); L(s * 0.55, -s * 1.78); L(s * 0.2, -s * 1.56); ctx.closePath(); fin(ctx);
      rimArc(ctx, 0, -s * 0.84, s * 0.68, s * 0.76, rimA);
      if (glow) glowEyes(ctx, s * 0.14, -s * 1.12, s * 0.17, s * 0.1);
      else { ctx.fillStyle = '#8a7fa8'; ctx.beginPath(); ctx.arc(0, -s * 1.12, s * 0.08, 0, 7); ctx.arc(s * 0.3, -s * 1.12, s * 0.08, 0, 7); ctx.fill(); }
      break; }
    case 'hound': {
      legs4(-s * 0.45, s * 0.45, s * 0.62, s * 0.15, deep);
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.13; ctx.lineCap = 'round';
      ctx.beginPath(); M(-s * 1.0, -s * 1.1); Q(-s * 1.35, -s * 1.3, -s * 1.3, -s * 1.62 + ph * s * 0.06); ctx.stroke();
      ell(ctx, 0, -s * 0.92, s * 1.04, s * 0.54, core);
      rimArc(ctx, 0, -s * 0.94, s * 0.98, s * 0.5, rimA);
      ctx.fillStyle = deep; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const bx = s * (0.52 + i * 0.1); M(bx, -s * 1.32); L(bx + s * 0.07, -s * 1.05); L(bx + s * 0.13, -s * 1.3); }
      ctx.closePath(); ctx.fill();
      ell(ctx, s * 1.08, -s * 1.22, s * 0.42, s * 0.3, core, -0.15);
      ctx.fillStyle = core; ctx.beginPath(); M(s * 1.3, -s * 1.18); L(s * 1.62, -s * 1.02); L(s * 1.28, -s * 0.98); ctx.closePath(); fin(ctx);
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.08; ctx.beginPath(); M(s * 1.24, -s * 0.94); L(s * 1.58, -s * 0.84); ctx.stroke();
      ctx.fillStyle = '#f2ead8'; ctx.beginPath(); M(s * 1.34, -s * 0.98); L(s * 1.38, -s * 0.86); L(s * 1.42, -s * 0.98); ctx.closePath(); ctx.fill();
      ctx.fillStyle = core;
      for (const ex of [0.82, 1.06]) { ctx.beginPath(); M(s * ex, -s * 1.42); L(s * (ex + 0.1), -s * 1.72); L(s * (ex + 0.2), -s * 1.4); ctx.closePath(); fin(ctx); }
      if (glow) glowEyes(ctx, s * 1.14, -s * 1.28, s * 0.02, s * 0.09); else eyeD(s * 1.14, -s * 1.28, s * 0.08);
      break; }
    case 'wisp': {
      ctx.fillStyle = core; ctx.beginPath();
      M(0, -s * 1.72);
      Q(s * 0.62, -s * 1.55, s * 0.6, -s * 0.8);
      Q(s * 0.58, -s * 0.25, s * 0.34, 0);
      Q(s * 0.12, -s * 0.14, 0, 0);
      Q(-s * 0.12, -s * 0.14, -s * 0.34, 0);
      Q(-s * 0.58, -s * 0.25, -s * 0.6, -s * 0.8);
      Q(-s * 0.62, -s * 1.55, 0, -s * 1.72);
      ctx.closePath(); fin(ctx);
      ellF(ctx, -s * 0.2, -s * 1.1, s * 0.2, s * 0.5, lt(col, 0.3), 0.2);
      limb(ctx, -s * 0.5, -s * 0.95, -s * 0.72, -s * 0.6, -s * 0.62, -s * 0.3, s * 0.15, dk(col, 0.35));
      limb(ctx, s * 0.5, -s * 0.95, s * 0.72, -s * 0.6, s * 0.62, -s * 0.3, s * 0.15, dk(col, 0.35));
      ellF(ctx, s * 0.08, -s * 1.32, s * 0.3, s * 0.36, '#0a1420');
      glowEyes(ctx, s * 0.1, -s * 1.36, s * 0.13, s * 0.08);
      break; }
    case 'drowner': {
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.15; ctx.lineCap = 'round'; ctx.beginPath();
      M(-s * 0.1, -s * 0.95); L(-s * 0.28 + ph * s * 0.12, -s * 0.48); L(-s * 0.34 + ph * s * 0.2, 0);
      M(s * 0.16, -s * 0.95); L(s * 0.3 - ph * s * 0.12, -s * 0.48); L(s * 0.4 - ph * s * 0.2, 0);
      ctx.stroke();
      limb(ctx, -s * 0.34, -s * 1.5, -s * 0.55, -s * 1.0, -s * 0.48, -s * 0.42, s * 0.14, deep);
      limb(ctx, s * 0.62, -s * 1.48, s * 0.85, -s * 0.98, s * 0.8, -s * 0.4, s * 0.14, deep);
      fingers(ctx, s * 0.8, -s * 0.4, 1, s * 0.13, deep, s * 0.06);
      ctx.fillStyle = core; ctx.beginPath();
      M(-s * 0.42, -s * 0.82); Q(-s * 0.5, -s * 1.5, -s * 0.1, -s * 1.68);
      Q(s * 0.42, -s * 1.78, s * 0.62, -s * 1.5); Q(s * 0.6, -s * 1.05, s * 0.34, -s * 0.82);
      Q(0, -s * 0.72, -s * 0.42, -s * 0.82); ctx.closePath(); fin(ctx);
      rimArc(ctx, s * 0.08, -s * 1.3, s * 0.5, s * 0.5, rimA * 0.9);
      cir(ctx, s * 0.66, -s * 1.6, s * 0.3, lt(col, 0.42));
      ctx.strokeStyle = deep; ctx.lineWidth = s * 0.09; ctx.beginPath();
      for (const hx of [0.5, 0.62, 0.74, 0.84]) { M(s * hx, -s * 1.84); Q(s * (hx + 0.03), -s * 1.6, s * hx, -s * 1.38); }
      ctx.stroke();
      if (glow) glowEyes(ctx, s * 0.72, -s * 1.58, s * 0.02, s * 0.07); else eyeD(s * 0.74, -s * 1.58, s * 0.06);
      ctx.fillStyle = 'rgba(160,220,235,.75)';
      for (const [dx2, dy2] of [[-0.44, 0.22], [0.3, 0.3], [0.78, 0.52]]) { ctx.beginPath(); ctx.arc(s * dx2, -s * dy2 + ((t * 14 + dx2 * 40) % 6), s * 0.06, 0, 7); ctx.fill(); }
      break; }
    case 'wraith': {
      limb(ctx, -s * 0.34, -s * 1.2, -s * 0.62, -s * 0.85, -s * 0.55, -s * 0.42, s * 0.16, deep);
      limb(ctx, s * 0.34, -s * 1.2, s * 0.66, -s * 0.88, s * 0.6, -s * 0.45, s * 0.16, deep);
      fingers(ctx, -s * 0.55, -s * 0.42, -1, s * 0.14, deep, s * 0.06);
      fingers(ctx, s * 0.6, -s * 0.45, 1, s * 0.14, deep, s * 0.06);
      const sway = Math.sin(t * 1.7 + c.wob) * s * 0.05;
      ctx.fillStyle = core; ctx.beginPath();
      M(0, -s * 2.0);
      Q(s * 0.52, -s * 1.8, s * 0.58, -s * 1.1);
      Q(s * 0.66, -s * 0.45, s * 0.8 + sway, -s * 0.06);
      L(s * 0.45, -s * 0.2); L(s * 0.2, -s * 0.02); L(-s * 0.05, -s * 0.18);
      L(-s * 0.32, 0); L(-s * 0.58, -s * 0.16); L(-s * 0.8 + sway, -s * 0.04);
      Q(-s * 0.66, -s * 0.45, -s * 0.58, -s * 1.1);
      Q(-s * 0.52, -s * 1.8, 0, -s * 2.0);
      ctx.closePath(); fin(ctx);
      ellF(ctx, -s * 0.3, -s * 0.95, s * 0.2, s * 0.8, deep, 0.12);
      ellF(ctx, s * 0.3, -s * 1.0, s * 0.13, s * 0.75, 'rgba(230,242,255,.20)', -0.1);
      rimArc(ctx, 0, -s * 1.35, s * 0.5, s * 0.62, rimA);
      ellF(ctx, s * 0.06, -s * 1.66, s * 0.27, s * 0.32, '#0a1018');
      if (glow) glowEyes(ctx, s * 0.08, -s * 1.7, s * 0.12, s * 0.08); else { eyeD(-s * 0.04, -s * 1.7, s * 0.07); eyeD(s * 0.2, -s * 1.7, s * 0.07); }
      break; }
    default: {
      legs4(-s * 0.4, s * 0.4, s * 0.58, s * 0.16, deep);
      ell(ctx, 0, -s * 0.9, s * 0.95, s * 0.6, core);
      cir(ctx, s * 0.78, -s * 1.26, s * 0.4, core);
      if (glow) glowEyes(ctx, s * 0.82, -s * 1.3, s * 0.13, s * 0.08);
      break; }
  }
}
function drawLord(ctx, g, c) {
  const M = (x, y) => ctx.moveTo(x, y), L = (x, y) => ctx.lineTo(x, y), Q = (a, b, c, d, e, f) => ctx.quadraticCurveTo(a, b, c, d, e, f);
  const def = LORDS[c.lid], H = LORD_H[c.lid], U = H / 102, t = g.t;
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(0, 2, H * 0.30, 5, 0, 0, 7); ctx.fill();
  const halo = ctx.createRadialGradient(0, -H * 0.52, 8, 0, -H * 0.52, H * 0.78);
  halo.addColorStop(0, 'rgba(158,140,230,.17)'); halo.addColorStop(1, 'rgba(158,140,230,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, -H * 0.52, H * 0.78, 0, 7); ctx.fill();
  ctx.save(); ctx.filter = 'brightness(.48) saturate(1.25) contrast(1.12)'; ctx.scale(U, U); ctx.lineWidth = 2.6 / U; ctx.strokeStyle = '#14161c'; ctx.fillStyle = def.col;
  const bright = brightestLight(g, c.pos);
  const rimD = bright ? (Math.sign(dist(bright.pos, c.pos)) || 1) : (Math.sign(dist(g.player.pos, c.pos)) || 1);
  const rimStroke = (w = 1.7) => { ctx.save(); ctx.translate(rimD * 1.15, -0.9); ctx.strokeStyle = 'rgba(255,198,120,.8)'; ctx.lineWidth = w / U; ctx.stroke(); ctx.restore(); };
  if (c.lid === 'candleeater') {
    ctx.strokeStyle = '#14161c'; ctx.lineCap = 'round'; ctx.lineWidth = 5.5 / U;
    ctx.beginPath(); M(-9, -12); L(-13, 0); M(5, -12); L(8, 0); ctx.stroke();
    limb(ctx, -12, -56, -21, -36, -17, -13, 4.6 / U, '#14161c');
    fingers(ctx, -17, -13, -1, 5, '#14161c', 1.9 / U);
    ctx.fillStyle = def.col; ctx.lineWidth = 2.6 / U;
    ctx.beginPath(); M(-22, -4);
    for (let i = 0; i < 5; i++) { const dx = -22 + i * 8; Q(dx + 4, -11 - (i % 2) * 4, dx + 8, -4); }
    Q(20, -30, 21, -48); Q(21.5, -60, 15, -64);
    Q(6, -82, -6, -78); Q(-20, -72, -23, -44);
    Q(-24, -24, -22, -4); ctx.closePath(); fin(ctx); rimStroke(1.8);
    ctx.strokeStyle = 'rgba(255,246,200,.5)'; ctx.lineWidth = 1.8 / U;
    for (const [wx, wy, wl] of [[-16, -62, 26], [-7, -70, 36], [3, -70, 22], [11, -62, 28]]) { ctx.beginPath(); M(wx, wy); Q(wx + 2, wy + wl / 2, wx, wy + wl); ctx.stroke(); }
    limb(ctx, 13, -58, 27, -42, 35, -17, 4.8 / U, '#14161c');
    fingers(ctx, 35, -17, 1, 5.5, '#14161c', 1.9 / U);
    ctx.fillStyle = '#14161c';
    ctx.beginPath(); ctx.ellipse(11, -58, 2.6, 3.6, 0, 0, 7); ctx.ellipse(19.5, -56, 2.4, 3.3, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(15, -47, 3.4, 4.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,50,.9)'; ctx.beginPath(); ctx.ellipse(15, -47, 1.5, 2.3, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#14161c'; ctx.lineWidth = 2.4 / U;
    ctx.beginPath(); M(6, -76); Q(16, -90, 28, -88); ctx.stroke();
    cir(ctx, 28, -88, 3, def.col);
    const fl = 1 + Math.sin(t * 11) * 0.07;
    ctx.fillStyle = '#ff7a2e'; ctx.beginPath(); M(28, -88 - 12 * fl);
    Q(35, -91, 33, -84.5); Q(31, -81, 28, -81); Q(25, -81, 23, -84.5); Q(21, -91, 28, -88 - 12 * fl); ctx.fill();
    ctx.fillStyle = '#ffd75e'; ctx.beginPath(); M(28, -88 - 7.5 * fl);
    Q(32, -89, 30.4, -84.5); Q(29, -81.5, 28, -81.5); Q(27, -81.5, 25.6, -84.5); Q(24, -89, 28, -88 - 7.5 * fl); ctx.fill();
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.ellipse(28, -85.5, 1.4, 2.4, 0, 0, 7); ctx.fill();
    ctx.lineWidth = 2.6 / U;
  } else if (c.lid === 'talldrowner') {
    ctx.lineCap = 'round'; ctx.lineWidth = 3.6 / U;
    ctx.beginPath(); M(-6, 0); L(-7.5, -22); L(-4.5, -44); M(6, 0); L(7.5, -22); L(4.5, -44); ctx.stroke();
    ctx.lineWidth = 2.2 / U;
    for (const sgn of [-1, 1]) { ctx.beginPath(); M(sgn * 6, 0); L(sgn * 10, 1.5); M(sgn * 6, 0); L(sgn * 3, 2); ctx.stroke(); }
    ctx.fillStyle = def.col; ctx.beginPath();
    M(-12, -40); L(-9, -88); Q(0, -94, 9, -88); L(12, -40);
    L(7, -47); L(3, -39); L(-2, -48); L(-6, -40); ctx.closePath(); fin(ctx); rimStroke(1.8);
    ctx.strokeStyle = 'rgba(220,245,250,.45)'; ctx.lineWidth = 1.7 / U;
    for (const [wx, wl] of [[-6, 30], [0, 38], [6, 26]]) { ctx.beginPath(); M(wx, -84); L(wx, -84 + wl); ctx.stroke(); }
    for (const [dx, dl] of [[-10, 9], [-3, 13], [5, 8], [10, 12]]) {
      ctx.strokeStyle = 'rgba(160,220,235,.8)'; ctx.lineWidth = 1.6 / U;
      ctx.beginPath(); M(dx, -42); L(dx, -42 + dl); ctx.stroke();
      ctx.fillStyle = 'rgba(190,235,245,.9)'; ctx.beginPath(); ctx.arc(dx, -42 + dl + 1.6, 1.5, 0, 7); ctx.fill();
    }
    limb(ctx, -9, -84, -15.5, -57, -12.5, -29, 3.4 / U, '#14161c');
    limb(ctx, 9, -84, 15.5, -57, 12.5, -29, 3.4 / U, '#14161c');
    fingers(ctx, -12.5, -29, -1, 5.5, '#14161c', 1.7 / U);
    fingers(ctx, 12.5, -29, 1, 5.5, '#14161c', 1.7 / U);
    ctx.lineWidth = 2.6 / U;
    ctx.fillStyle = '#d9a441'; ctx.beginPath();
    M(8.5, -24); Q(12.5, -30, 16.5, -24); L(17.5, -19); L(7.5, -19); ctx.closePath(); fin(ctx);
    ctx.fillStyle = def.col; ctx.beginPath();
    M(-8, -84); Q(-9, -100, 0, -101); Q(9, -100, 8, -84); Q(0, -88, -8, -84); ctx.closePath(); fin(ctx);
    ell(ctx, 1.4, -89.5, 4.6, 5.6, '#e6f2ee', 0.3);
    ctx.fillStyle = '#14161c'; ctx.beginPath(); ctx.arc(-0.2, -90.5, 0.95, 0, 7); ctx.arc(3.2, -89.8, 0.95, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,32,.8)'; ctx.lineWidth = 1.5 / U;
    for (const hx of [-3.6, -1, 1.8, 4.2]) { ctx.beginPath(); M(hx, -96.5); Q(hx + 1.2, -88, hx + 0.6, -79.5); ctx.stroke(); }
  } else if (c.lid === 'hollowchoir') {
    ctx.fillStyle = dk(def.col, 0.66); // v3.3: dark violet-black
    ctx.beginPath(); M(-31, 0); Q(-28, -46, -14, -79); Q(-7, -88, 0, -88);
    Q(7, -88, 14, -79); Q(28, -46, 31, 0);
    Q(16, -4, 0, -2); Q(-16, -4, -31, 0); ctx.closePath(); fin(ctx); rimStroke(1.8);
    ell(ctx, 0, -50, 13.5, 18, '#0a0616');
    ctx.fillStyle = 'rgba(255,170,90,.5)'; ctx.beginPath(); ctx.ellipse(0, -50, 5.5, 8.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(235,225,255,.55)'; ctx.lineWidth = 1.6 / U;
    for (const ry of [-60, -52, -44]) { ctx.beginPath(); M(-11, ry); Q(0, ry + 4, 11, ry); ctx.stroke(); }
    limb(ctx, -18, -58, -28, -71, -30, -87, 4.4 / U, '#14161c');
    limb(ctx, 18, -58, 28, -71, 30, -87, 4.4 / U, '#14161c');
    fingers(ctx, -30, -87, -1, 5, '#14161c', 1.8 / U);
    fingers(ctx, 30, -87, 1, 5, '#14161c', 1.8 / U);
    ctx.lineWidth = 2.6 / U;
    ell(ctx, 0, -82, 16.5, 13.5, dk(def.col, 0.66)); rimStroke(1.6);
    ellF(ctx, 0, -82, 13.2, 10.6, '#07040f');
    const head = (hx, hy, r) => {
      cir(ctx, hx, hy, r, '#dcc6f7');
      ctx.fillStyle = '#14161c'; ctx.beginPath(); ctx.ellipse(hx, hy + r * 0.3, r * 0.36, r * 0.5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(hx - r * 0.36, hy - r * 0.3, r * 0.14, 0, 7); ctx.arc(hx + r * 0.36, hy - r * 0.3, r * 0.14, 0, 7); ctx.fill();
    };
    head(-8.6, -78.5, 3.7); head(8.6, -78.5, 3.7); head(0, -84.5, 4.9);
    ctx.fillStyle = 'rgba(235,220,255,.85)';
    for (let i = 0; i < 6; i++) {
      const rise = (t * 9 + i * 13) % 34;
      ctx.globalAlpha = 0.75 - rise / 34 * 0.6;
      ctx.beginPath(); ctx.arc(Math.sin(t * 0.9 + i * 2.1) * (16 + i * 3), -70 - rise, 1.5, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else { // the unkindled — v3.1: not a spire, a MASS. A huge dark bulk
    limb(ctx, -22, -62, -33, -36, -29, -6, 6.5 / U, '#1b1820');
    limb(ctx, 22, -62, 34, -42, 31, -28, 6.5 / U, '#1b1820');
    fingers(ctx, -29, -6, -1, 6, '#1b1820', 2.2 / U);
    ctx.fillStyle = '#37324a'; ctx.lineWidth = 2.6 / U; ctx.strokeStyle = '#14161c';
    ctx.beginPath(); M(-30, 0);
    Q(-33, -40, -26, -68); Q(-18, -84, 0, -88);
    Q(18, -84, 26, -68); Q(33, -40, 30, 0);
    Q(0, -5, -30, 0); ctx.closePath(); fin(ctx); rimStroke(2.2);
    ctx.strokeStyle = 'rgba(160,150,200,.4)'; ctx.lineWidth = 1.2; ctx.stroke(); // a cool moonlit edge, so the bulk always parts from the sky
    ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(0, -16, 25, 17, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(190,200,225,.28)'; ctx.lineWidth = 2 / U;
    ctx.beginPath(); ctx.ellipse(0, -52, 24, 33, 0, Math.PI * 1.18, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = '#332e3d';
    for (const [sx2, sy2, sw, sh] of [[-21, -76, 7, 15], [-4, -86, 6, 12], [17, -78, 7, 16]]) {
      ctx.beginPath(); M(sx2 - sw / 2, sy2); L(sx2, sy2 - sh); L(sx2 + sw / 2, sy2); ctx.closePath(); fin(ctx);
    }
    ell(ctx, 3, -74, 6.5, 7.5, '#0b0910');
    ctx.strokeStyle = 'rgba(255,110,40,.95)'; ctx.lineWidth = 2.6 / U;
    ctx.beginPath(); M(0.4, -76); L(2.4, -75.4); M(4.6, -75.4); L(6.6, -76); ctx.stroke();
    ctx.beginPath(); M(3.4, -72); L(2.8, -68); L(3.8, -65); ctx.stroke();
    ctx.fillStyle = 'rgba(255,150,60,.4)';
    for (const ex of [1.4, 5.6]) { ctx.beginPath(); ctx.arc(ex, -75.7, 3.2, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffab4a';
    for (const ex of [1.4, 5.6]) { ctx.beginPath(); ctx.arc(ex, -75.7, 1.6, 0, 7); ctx.fill(); }
    ell(ctx, 0, -46, 9, 12, '#241a12');
    ctx.strokeStyle = 'rgba(255,110,40,.95)'; ctx.lineWidth = 2.2 / U;
    ctx.beginPath(); M(-3, -54); L(-1, -48); L(-3.5, -42); L(-1, -37); M(-1, -48); L(3.5, -45); L(5, -50); ctx.stroke();
    ctx.beginPath(); M(-6, -40); L(-13, -34); L(-18, -36); M(6, -38); L(12, -30); L(11, -22); M(0, -34); L(1.5, -24); ctx.stroke();
    ctx.lineWidth = 2.6 / U;
    ctx.strokeStyle = 'rgba(216,164,65,.85)'; ctx.lineWidth = 2 / U;
    ctx.beginPath(); M(31, -28); L(31, -21); ctx.stroke();
    ctx.fillStyle = 'rgba(160,180,200,.13)'; ctx.fillRect(25.5, -21, 11, 14);
    ctx.strokeRect(25.5, -21, 11, 14);
    ctx.beginPath(); M(28.2, -21); L(28.2, -7); M(33.8, -21); L(33.8, -7); ctx.stroke();
    ctx.fillStyle = '#101216'; ctx.beginPath(); ctx.arc(31, -13.5, 2.3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#14161c';
  }
  ctx.restore();
}
function drawCreature(ctx, g, c, x, y, dark) {
  ctx.save(); ctx.translate(x, y + Math.sin(g.t * 3 + c.wob) * 1.5);
  if (c.lid) { drawLord(ctx, g, c); ctx.restore(); return; }
  const def = CREATURE[c.cid];
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 2, def.size * 1.5, 3.4, 0, 0, 7); ctx.fill();
  const face = (def.when === 'night' || def.dmg > 0) ? (Math.sign(dist(g.player.pos, c.pos)) || 1) : 1;
  ctx.scale(1.75 * face, 1.75);
  if (def.id === 'gull' || def.id === 'bat' || def.id === 'ashmoth') ctx.translate(0, -46 - Math.sin(g.t * 2 + c.wob) * 6);
  if (def.id === 'wisp') { // a wisp carries its own light with it
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(0, -def.size * 0.95, 1, 0, -def.size * 0.95, def.size * 2.3);
    gr.addColorStop(0, 'rgba(127,227,208,.4)'); gr.addColorStop(1, 'rgba(127,227,208,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, -def.size * 0.95, def.size * 2.3, 0, 7); ctx.fill(); ctx.restore();
  }
  figure(ctx, g, c, def, dark);
  if (c.hp < c.maxhp) { ctx.fillStyle = '#232c3e'; ctx.fillRect(-14, -def.size * 2.55 - 8, 28, 4); ctx.fillStyle = '#ff7a5e'; ctx.fillRect(-14, -def.size * 2.55 - 8, 28 * c.hp / c.maxhp, 4); }
  ctx.restore();
}
function drawPlayer(ctx, g, x, y, dark) {
  const p = g.player; ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 22, 5, 0, 0, 7); ctx.fill();
  ctx.scale(p.face * 2.55, 2.55);
  ctx.lineWidth = 2.2; ctx.strokeStyle = '#14161c'; ctx.lineJoin = 'round';
  const step = p.move !== 0 ? Math.sin(g.t * (p.run ? 13 : 8)) * 6 : 0;
  let rimA = 0;
  for (const L of lights(g)) { const d = Math.abs(dist(L.pos, p.pos)); if (d < L.r + 5) rimA = Math.max(rimA, (1 - d / (L.r + 5)) * (0.3 + dark * 0.6)); }
  ctx.strokeStyle = '#2c3444'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const [hx, f] of [[-2.5, 1], [2.5, -1]]) {
    const kx = hx + step * 0.9 * f, fx = hx + step * 1.7 * f;
    ctx.beginPath(); ctx.moveTo(hx, -17); ctx.lineTo(kx, -8.5); ctx.lineTo(fx, -1.5); ctx.stroke();
    ctx.fillStyle = '#1c1410'; ctx.fillRect(fx - 1, -2.6, 4.6, 2.4);
  }
  ctx.fillStyle = '#7a5a30'; ctx.beginPath(); ctx.roundRect(-12.5, -40, 6.5, 15, 2); fin(ctx);
  ctx.strokeStyle = '#5d4423'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-12.5, -33); ctx.lineTo(-6, -33); ctx.stroke();
  limb(ctx, -7, -41, -10.5, -31, -8.5 - step * 0.8, -21, 3.1, dk('#e07b2e', 0.42));
  ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(-8.5 - step * 0.8, -20, 2.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#e07b2e'; ctx.beginPath();
  ctx.moveTo(-9, -44); ctx.lineTo(9, -44); ctx.lineTo(7, -15); ctx.lineTo(2.5, -15); ctx.lineTo(0.5, -21);
  ctx.lineTo(-1.5, -15); ctx.lineTo(-7, -15); ctx.closePath(); fin(ctx);
  ctx.fillStyle = dk('#e07b2e', 0.38); ctx.beginPath();
  ctx.moveTo(-9, -44); ctx.lineTo(-2, -44); ctx.lineTo(-1.5, -15); ctx.lineTo(-7, -15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a3220'; ctx.fillRect(-8.2, -23.5, 16.4, 3);
  ctx.fillStyle = '#ffd75e'; ctx.fillRect(3.4, -23.5, 3, 3);
  if (rimA > 0.03) { // firelight catches the coat's front edge
    ctx.strokeStyle = `rgba(255,198,120,${rimA})`; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(9, -44); ctx.lineTo(7, -15); ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#14161c';
  }
  if (p.swingT > 0.05) {
    limb(ctx, 7, -41, 13.5, -36, 15, -46, 3.1, '#e07b2e');
    ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(15, -46.5, 2.1, 0, 7); ctx.fill();
  } else {
    limb(ctx, 7, -41, 11, -31, 12.5, -22.5, 3.1, '#e07b2e');
    ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(12.5, -21.5, 2.1, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#f2c894'; ctx.beginPath(); ctx.arc(1, -52, 8, 0, 7); fin(ctx);
  ctx.fillStyle = 'rgba(146,84,32,.38)'; ctx.beginPath(); ctx.ellipse(-2.6, -51, 4.6, 7.4, 0.25, 0, 7); ctx.fill();
  ctx.fillStyle = '#10131a'; ctx.beginPath(); ctx.arc(4.2, -52, 1.8, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,22,28,.6)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(6.4, -48.5); ctx.lineTo(8.4, -48); ctx.stroke();
  ctx.fillStyle = '#31424e'; ctx.beginPath(); ctx.moveTo(-9, -54); ctx.quadraticCurveTo(2, -66, 11, -54); ctx.lineTo(11, -50.5); ctx.lineTo(-9, -50.5); ctx.closePath(); fin(ctx);
  ctx.fillStyle = '#31424e'; ctx.fillRect(6, -55.5, 8.5, 2.6);
  ctx.fillStyle = '#5d3a1a'; ctx.beginPath(); ctx.moveTo(-8.5, -50); ctx.lineTo(-10.5, -42); ctx.lineTo(-6.5, -43); ctx.closePath(); ctx.fill(); // hair at the back
  if (g.torchT > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(13, -34, 1, 13, -34, 15);
    gr.addColorStop(0, 'rgba(255,200,90,.65)'); gr.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(13, -34, 15, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(13, -34, 3.6, 0, 7); ctx.fill();
  }
  if (p.swingT > 0.05) { const a = 1 - p.swingT / 0.45; ctx.strokeStyle = 'rgba(232,236,242,.95)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(10, -30, 25, -1 + a * 0.9, 0.5 + a * 0.9); ctx.stroke(); ctx.strokeStyle = 'rgba(255,215,94,.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(10, -30, 19, -0.8 + a * 0.9, 0.4 + a * 0.9); ctx.stroke(); }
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
  ctx.beginPath(); ctx.roundRect(x - w / 2, ly, w, 34, 7); fin(ctx);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(line1, x, ly + 15);
  ctx.font = '700 10.5px "Segoe UI"'; ctx.fillStyle = '#9fe8da'; ctx.fillText(line2, x, ly + 29);
}

function drawDialBase(ctx, g, cx, cy, R, big) {
  ctx.save(); ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = '#0d1526'; ctx.fill();
  const th = pos => -Math.PI / 2 + dist(pos, g.player.pos) / RING * Math.PI * 2;
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R - 2, 0, 7); ctx.clip();
  for (let i = 0; i < 8; i++) {
    const a0 = -Math.PI / 2 + mod(i * 150 - g.player.pos, RING) / RING * Math.PI * 2, span = 150 / RING * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + span + 0.01); ctx.closePath();
    ctx.globalAlpha = .88; ctx.fillStyle = biomeAt(i * 150 + 75).ground; ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, th(g.edge), th(mod(g.edge - NIGHT_WIDTH, RING)), true); ctx.closePath();
  ctx.fillStyle = 'rgba(24,34,48,.84)'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R - (big ? 16 : 8), 0, 7); ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(244,232,196,.45)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
  ctx.lineWidth = 2; ctx.strokeStyle = '#d9a441'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = th(i * 150 + 75), fx = Math.cos(a) * (R - (big ? 9 : 5)), fy = Math.sin(a) * (R - (big ? 9 : 5)), fr = big ? 7.5 : 4.6;
    ctx.fillStyle = '#101725'; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(240,230,200,.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#7fe3d0'; ctx.beginPath(); ctx.arc(fx - fr * 0.34, fy - fr * 0.1, big ? 1.5 : 1, 0, 7); ctx.arc(fx + fr * 0.34, fy - fr * 0.1, big ? 1.5 : 1, 0, 7); ctx.fill();
  }
  const sa = th(mod(g.edge + NIGHT_WIDTH + (RING - NIGHT_WIDTH) / 2, RING));
  ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.arc(Math.cos(sa) * (R * 0.62), Math.sin(sa) * (R * 0.62), big ? 13 : 8, 0, 7); ctx.fill();
  const ma = th(mod(g.edge - NIGHT_WIDTH / 2, RING));
  ctx.fillStyle = '#e8ecf2'; ctx.beginPath(); ctx.arc(Math.cos(ma) * (R * 0.62), Math.sin(ma) * (R * 0.62), big ? 10 : 6, 0, 7); ctx.fill();
  const ba = th(0), bx = Math.cos(ba) * (R - (big ? 21 : 11)), by = Math.sin(ba) * (R - (big ? 21 : 11));
  ctx.fillStyle = '#ffd75e'; ctx.beginPath(); ctx.moveTo(bx - 6, by + 5); ctx.lineTo(bx, by - 6); ctx.lineTo(bx + 6, by + 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -R - 2); ctx.lineTo(-6, -R + 9); ctx.lineTo(6, -R + 9); ctx.closePath(); ctx.fill();
  let fs2 = null, fd2 = 1e9;
  for (const s of g.structures) { const r = RECIPE[s.id]; if (r && r.fx.fuel) { const d = Math.abs(dist(s.pos, g.player.pos)); if (d < fd2) { fd2 = d; fs2 = s; } } }
  if (fs2) { const fa = th(fs2.pos); ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.arc(Math.cos(fa) * (R - (big ? 21 : 11)), Math.sin(fa) * (R - (big ? 21 : 11)), big ? 5 : 3.4, 0, 7); ctx.fill(); }
  ctx.restore();
}
export function drawDial(g) { const cv = $('dial'); if (cv) drawDialBase(cv.getContext('2d'), g, 82, 82, 74, false); }
export function drawRingDial(g) {
  const cv = $('ringDial'); if (!cv) return; const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 430, 430); drawDialBase(ctx, g, 215, 215, 198, true);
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
  ctx.beginPath(); ctx.roundRect(215 - w / 2, 200, w, 28, 7); fin(ctx);
  ctx.fillStyle = '#fff'; ctx.fillText(label, 215, 219);
  const ba = -Math.PI / 2 + dist(0, g.player.pos) / RING * Math.PI * 2, ux = 215 + Math.cos(ba) * 158, uy = 215 + Math.sin(ba) * 158;
  ctx.fillStyle = '#0d1526'; ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(ux - 21, uy - 11, 42, 22, 6); fin(ctx);
  ctx.fillStyle = '#fff'; ctx.font = '12px Anton'; ctx.fillText('YOU', ux, uy + 4);
}

let lastPack = '';
export function updateHUD(g) {
  const p = g.player;
  $('stHealth').textContent = Math.ceil(p.hp); $('stHealthF').style.width = Math.max(0, p.hp / (p.maxhp || 100) * 100) + '%';
  $('stHunger').textContent = Math.ceil(p.hunger); $('stHungerF').style.width = Math.max(0, p.hunger) + '%';
  $('stWarmth').textContent = Math.ceil(p.warmth); $('stWarmthF').style.width = Math.max(0, p.warmth) + '%';
  $('noteHunger').textContent = p.run && p.move !== 0 ? 'RUNNING ×3.5' : 'FOOD FOR ' + fmt(p.hunger / 0.15);
  $('noteWarmth').textContent = g.inNight ? (lights(g).some(L => Math.abs(dist(L.pos, p.pos)) < L.r) ? 'BY A LIGHT' : 'IN THE DARK') : '';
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
  $('dialDay').textContent = g.inNight ? `NIGHT ${g.nightNum} OF 12` : `DAY ${g.day}`;
  $('dialSub').textContent = g.inNight ? (g.lord ? LORDS[g.lord.lid].name + '’S NIGHT' : 'HOLD A LIGHT') : `NIGHT ${Math.min(12, g.nightNum + 1)} COMES IN ${fmt(gap / nightSpeed(g))}`;
  drawDial(g);
  $('bcStage').textContent = g.beaconLit ? 'BEACON: LIT — IT BURNS' : `BEACON: STAGE ${g.beacon} OF 5`;
  $('bcNext').textContent = near ? 'NEXT: ' + near.name : 'THE LIGHT HOLDS';
  $('bcCosts').innerHTML = near ? Object.entries(near.cost).map(([m, n]) => {
    const have = g.inv[m] || 0;
    return `<div class="costline"><span class="chip" style="background:${MATERIALS[m][2]}">${MATERIALS[m][1]}</span> ${MATERIALS[m][0]} <span class="have" style="color:${have >= n ? '#57d977' : '#ff7a5e'}">HAVE ${have} / ${n}</span></div>`;
  }).join('') : '<div class="costline">THE PACKET BOAT CAN SEE YOU NOW</div>';
  $('nbTitle').textContent = `NIGHT ${Math.max(1, g.nightNum + (g.inNight ? 0 : 1))} OF 12:`;
  $('nbPips').innerHTML = NIGHTS.map((n, i) => `<span class="pip${i < g.stats.nights ? ' held' : ''}${n.lord ? ' lord' : ''}${g.inNight && i === g.nightNum - 1 ? ' now' : ''}"></span>`).join('');
  $('nbNext').textContent = near ? `> ${MATERIALS[Object.keys(near.cost)[0]][0]}: RAISE THE ${near.name}` : '> THE BEACON BURNS';
  $('nbManifest').textContent = MANIFEST();
  const hb = hotbar(g);
  const key = hb.join(',') + '|' + hb.map(id => g.inv[id] || (g.owned[id] ? 1 : 0)).join(',') + '|' + g.sel;
  if (key !== lastPack) {
    lastPack = key;
    $('pack').innerHTML = '<span class="plabel">PACK</span>' + Array.from({ length: 8 }, (_, i) => {
      const id = hb[i];
      if (!id) return `<div class="slot"><span class="k">${i + 1}</span></div>`;
      const r = RECIPE[id], cnt = r.kind === 'tool' ? '' : (g.inv[id] || 0);
      return `<div class="slot${i === g.sel ? ' sel' : ''}"><span class="k">${i + 1}</span><span class="ic">${iconImg(id)}</span><div class="nm">${r.name}</div><span class="ct">${cnt}</span></div>`;
    }).join('');
  }
  const selId = hb[g.sel % Math.max(1, hb.length)];
  $('ihName').textContent = selId ? RECIPE[selId].name : 'BARE HANDS';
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
  const m = $('msg');
  if (g.msgT > 0 && g.screen === 'play') { m.style.display = 'block'; m.textContent = g.msg; } else m.style.display = 'none';
}
