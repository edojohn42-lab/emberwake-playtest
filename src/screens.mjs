// screens.mjs — the dedicated panels laid over the world: the crafting panel with
// its four tabs, the build strip, the hand-drawn island chart, and the ledgers
// (dawn, death, victory) that close each night and the whole watch.

import { RECIPES, RESOURCES, canAfford, costText } from './crafting.mjs';
import { STRUCTURES, STRUCTURE_IDS } from './building.mjs';
import { ZONES, PROPS } from './world.mjs';

const $ = (id) => document.getElementById(id);
const CATS = ['TOOLS', 'FOOD', 'BUILD', 'LIGHT'];
let craftTab = 'TOOLS';
export function setCraftTab(c) { craftTab = c; }

// ---- crafting panel ----------------------------------------------------------
export function renderCraft(G, onCraft) {
  const tabs = $('craft-tabs');
  tabs.innerHTML = '';
  for (const c of CATS) {
    const b = document.createElement('button');
    b.className = `ctab${c === craftTab ? ' sel' : ''}`;
    b.textContent = c;
    b.onclick = () => { craftTab = c; renderCraft(G, onCraft); };
    tabs.appendChild(b);
  }
  const list = $('craft-list');
  list.innerHTML = '';
  const nearBench = G.nearBench();
  const nearFire = G.nearFire();
  for (const r of RECIPES.filter((x) => x.cat === craftTab)) {
    const row = document.createElement('div');
    row.className = 'recipe';
    const blocked = (r.tier === 2 && !nearBench) || (r.needsFire && !nearFire);
    const afford = canAfford(G.inv, r.cost);
    const owned = r.kind === 'tool' && G.tools[r.id];
    let tag = '';
    if (r.tier === 2) tag = nearBench ? 'TIER 2 ✓' : 'NEEDS WORKBENCH';
    if (r.needsFire) tag = nearFire ? 'AT THE FIRE ✓' : 'NEEDS A LIT FIRE';
    row.innerHTML = `<div class="ic">${r.icon}</div>
      <div class="nm">${r.name}<div class="tag">${tag}</div></div>
      <div class="cost">${costText(G.inv, r.cost)}<div style="font-style:italic;font-size:12px">${r.desc}</div></div>`;
    const btn = document.createElement('button');
    btn.textContent = owned ? 'KEPT' : 'CRAFT';
    btn.disabled = !afford || blocked || owned;
    btn.onclick = () => onCraft(r);
    row.appendChild(btn);
    list.appendChild(row);
  }
}
export function openCraft(G, onCraft) { renderCraft(G, onCraft); $('craft-panel').classList.remove('hidden'); }
export function closeCraft() { $('craft-panel').classList.add('hidden'); }
export function craftOpen() { return !$('craft-panel').classList.contains('hidden'); }

// ---- build strip ---------------------------------------------------------------
export function renderBuildStrip(G, selId, onPick) {
  const strip = $('build-strip');
  strip.innerHTML = '';
  for (const id of STRUCTURE_IDS) {
    const def = STRUCTURES[id];
    const n = G.kits[id] || 0;
    const el = document.createElement('div');
    el.className = `bitem${id === selId ? ' sel' : ''}`;
    el.style.opacity = n > 0 ? '1' : '0.45';
    el.innerHTML = `<div class="ic">${def.icon}</div><div class="nm">${def.name.toUpperCase()}</div><div class="ct">×${n}</div>`;
    el.onclick = () => onPick(id);
    strip.appendChild(el);
  }
}
export function openBuild() { $('build-strip').classList.remove('hidden'); }
export function closeBuild() { $('build-strip').classList.add('hidden'); }
export function buildOpen() { return !$('build-strip').classList.contains('hidden'); }

// ---- the island chart ------------------------------------------------------------
export function drawMap(G) {
  const cv = $('mapcanvas'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, S = (v) => (v + 110) * (W / 220);
  ctx.fillStyle = '#274b5c'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#c9b57e';
  ctx.beginPath(); ctx.arc(S(0), S(0), 96 * (W / 220), 0, 6.29); ctx.fill();
  for (const zn of ZONES) {
    ctx.fillStyle = `#${zn.tint.toString(16).padStart(6, '0')}`;
    ctx.beginPath(); ctx.arc(S(zn.x), S(zn.z), zn.r * (W / 220), 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2c2110';
    ctx.font = '11px Anton, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(zn.name, S(zn.x), S(zn.z) + 3);
  }
  // the lighthouse at the point
  const lh = PROPS.lighthouse;
  ctx.fillStyle = '#7a2d16'; ctx.font = '19px Anton, sans-serif';
  ctx.fillText('🗼', S(lh.x), S(lh.z) - 8);
  ctx.font = '10px Anton, sans-serif'; ctx.fillText(G.lampLit ? 'THE LAMP IS LIT' : 'THE DARK LAMP', S(lh.x), S(lh.z) + 16);
  // the oil, once the storm has given it up
  if (G.oilRevealed && !G.oilTaken) { ctx.fillStyle = '#7a2d16'; ctx.font = '14px Anton'; ctx.fillText('🛢', S(54), S(-44)); }
  // you
  ctx.fillStyle = '#a3271e'; ctx.font = '16px Anton, sans-serif';
  ctx.fillText('✦', S(G.player.x), S(G.player.z));
  ctx.fillStyle = '#2c2110'; ctx.font = '10px Anton';
  ctx.fillText('YOU', S(G.player.x), S(G.player.z) + 15);
}
export function openMap(G) { drawMap(G); $('map-overlay').classList.remove('hidden'); }
export function closeMap() { $('map-overlay').classList.add('hidden'); }
export function mapOpen() { return !$('map-overlay').classList.contains('hidden'); }

// ---- ledgers ---------------------------------------------------------------------
// kind: 'dawn' (lesson choice), 'death', 'victory', 'passed' (the ship sailed by)
export function showLedger({ title, sub, stats, lessons, next, button, onPick, onButton }) {
  $('ledger-title').textContent = title;
  $('ledger-sub').textContent = sub;
  $('ledger-stats').innerHTML = stats.map(([n, l]) => `<div><b>${n}</b>${l}</div>`).join('');
  $('ledger-next').textContent = next || '';
  const wrap = $('lesson-wrap');
  const row = $('lesson-row');
  row.innerHTML = '';
  if (lessons && lessons.length) {
    wrap.classList.remove('hidden');
    for (const ls of lessons) {
      const el = document.createElement('div');
      el.className = 'lesson';
      el.innerHTML = `<div class="track">${ls.track} TRACK</div><div class="nm">${ls.name}</div><div class="ds">${ls.desc}</div>`;
      el.onclick = () => onPick(ls);
      row.appendChild(el);
    }
  } else wrap.classList.add('hidden');
  const btn = $('ledger-btn');
  btn.textContent = button;
  btn.onclick = () => onButton();
  $('ledger').classList.remove('hidden');
}
export function hideLedger() { $('ledger').classList.add('hidden'); }
export function ledgerOpen() { return !$('ledger').classList.contains('hidden'); }
