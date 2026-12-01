// hud.mjs — the keeper's instruments, drawn in the world's own parchment-and-brass:
// the four stat bars, the sun/moon dial with its weather forecast, the objective
// parchment, the keepsack counts, the six-slot hotbar, banners and floating popups.

import { RESOURCES } from './crafting.mjs';
import { WEATHERS } from './weather.mjs';

const $ = (id) => document.getElementById(id);

export const HOTBAR = [
  { item: 'axe', label: 'AXE' },
  { item: 'pick', label: 'PICK' },
  { item: 'spear', label: 'SPEAR' },
  { item: 'bow', label: 'BOW' },
  { item: 'torch', label: 'TORCH' },
  { item: 'meal', label: 'MEAL' },
];
const ITEM_ICON = { axe: '🪓', pick: '⛏️', spear: '🔱', bow: '🏹', torch: '🔦', meal: '🍲' };

export function buildHotbar(onSelect) {
  const bar = $('hotbar');
  bar.innerHTML = '';
  HOTBAR.forEach((slot, i) => {
    const el = document.createElement('div');
    el.className = 'slot'; el.id = `slot-${i}`;
    el.innerHTML = `<span class="key">${i + 1}</span><div class="ic">${ITEM_ICON[slot.item]}</div><div class="nm">${slot.label}</div><span class="ct"></span>`;
    bar.appendChild(el);
  });
}

// stats: {health,hunger,warmth,stamina}; clock: {day, phaseName, phaseFrac, weather, nextWeather}
export function drawHUD(G) {
  const s = G.stats;
  for (const k of ['health', 'hunger', 'warmth', 'stamina']) {
    $(`f-${k}`).style.width = `${Math.max(0, Math.min(100, s[k]))}%`;
    $(`n-${k}`).textContent = String(Math.max(0, Math.round(s[k])));
  }
  $('dayline').textContent = `DAY ${G.day} · ${G.phaseName}`;
  const ang = G.phaseFrac * Math.PI * 2 - Math.PI / 2;
  const sun = $('orb-sun'), moon = $('orb-moon');
  const isDayPhase = G.phase === 'day' || G.phase === 'dawn';
  const orb = isDayPhase ? sun : moon, other = isDayPhase ? moon : sun;
  orb.style.transform = `translate(${Math.cos(ang) * 21 - 8.5}px, ${Math.sin(ang) * 21 - 8.5}px)`;
  orb.style.opacity = '1';
  other.style.opacity = '0.22';
  other.style.transform = `translate(${Math.cos(ang + Math.PI) * 21 - 8.5}px, ${Math.sin(ang + Math.PI) * 21 - 8.5}px)`;
  const w = WEATHERS[G.weather], nw = WEATHERS[G.nextWeather];
  $('weatherline').textContent = `${w.icon} ${w.name} · NEXT ${nw.icon}`;
  // hotbar ownership + selection
  HOTBAR.forEach((slot, i) => {
    const el = $(`slot-${i}`);
    if (!el) return;
    el.classList.toggle('sel', G.hotbarSel === i);
    let owned = true, ct = '';
    if (slot.item === 'meal') {
      const meal = G.bestMeal();
      owned = !!meal;
      if (meal) ct = String(G.inv[meal] || G.kitchen[meal] || '');
    } else if (slot.item === 'bow') {
      owned = !!G.tools.bow; ct = owned ? String(G.inv.arrows || 0) : '';
    } else owned = !!G.tools[slot.item];
    el.style.opacity = owned ? '1' : '0.42';
    el.querySelector('.ct').textContent = ct;
  });
  // keepsack: resources first, then kits and sundries with counts
  const parts = [];
  for (const [id, r] of Object.entries(RESOURCES)) {
    const n = G.inv[id] || 0;
    if (n > 0) parts.push(`${r.icon} ${r.name} <b>${n}</b>`);
  }
  for (const [id, n] of Object.entries(G.kitchen)) if (n > 0) parts.push(`${id === 'cookcrab' ? '🍤' : id === 'cookboar' ? '🍖' : '🍲'} ${n}`);
  if ((G.inv.bandage || 0) > 0) parts.push(`🩹 Bandage <b>${G.inv.bandage}</b>`);
  if ((G.inv.arrows || 0) > 0) parts.push(`➶ Arrows <b>${G.inv.arrows}</b>`);
  if ((G.inv.rope || 0) > 0) parts.push(`🪢 Rope <b>${G.inv.rope}</b>`);
  for (const [id, n] of Object.entries(G.kits)) if (n > 0) parts.push(`📦 ${id} kit <b>${n}</b>`);
  $('invcounts').innerHTML = parts.length ? parts.join(' · ') : 'Empty. The island provides — go and take.';
  $('vignette').style.boxShadow = `inset 0 0 ${90 + (100 - s.health)}px rgba(150,18,8,${s.health < 35 ? 0.5 : 0})`;
}

export function setObjective(title, text) {
  $('obj-title').textContent = title;
  $('obj-text').textContent = text;
}
export function setHint(text) { $('hint').textContent = text || ''; }

let bannerTimer = null;
export function showBanner(big, sub, holdMs = 3400) {
  const b = $('banner');
  b.querySelector('.big').textContent = big;
  b.querySelector('.sub').textContent = sub || '';
  b.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add('hidden'), holdMs);
}
let zoneTimer = null;
export function showZone(name) {
  const z = $('zonebanner');
  z.querySelector('.zn').textContent = name;
  z.classList.remove('hidden');
  clearTimeout(zoneTimer);
  zoneTimer = setTimeout(() => z.classList.add('hidden'), 2400);
}

// Floating world text: popups are pooled DOM nodes that main.mjs floats upward
// by updating their screen position each frame through projectFn.
export class Popups {
  constructor() { this.layer = $('popups'); this.live = []; }
  spawn(x, y, z, text, cls = '') {
    const el = document.createElement('div');
    el.className = `popup ${cls}`;
    el.textContent = text;
    this.layer.appendChild(el);
    this.live.push({ el, x, y, z, t: 0 });
  }
  clear() { for (const p of this.live) p.el.remove(); this.live.length = 0; }
  update(dt, project) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.t += dt; p.y += dt * 2.4;
      const s = project(p.x, p.y, p.z);
      if (!s || p.t > 1.15) { p.el.remove(); this.live.splice(i, 1); continue; }
      p.el.style.left = `${s.x}px`;
      p.el.style.top = `${s.y}px`;
      p.el.style.opacity = String(1 - p.t / 1.15);
    }
  }
}
