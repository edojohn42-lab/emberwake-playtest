import { MATERIALS, MAT_IDS, RECIPES, RECIPE, CATS, NIGHTS, LORDS, CREATURE, FEATS, BOONS, BOON, MANIFEST } from './data.mjs';
import { createGame, update, craft, gather, feedFire, buildBeacon, useSelected, chooseBoon, hotbar, mod, dist, fmt, nightGap, nightSpeed } from './world.mjs';
import { drawWorld, drawRingDial, updateHUD, iconImg } from './render.mjs';
import { sfx } from './audio.mjs';

const $ = id => document.getElementById(id);
const cv = $('cv');
let G = createGame();
let selRecipe = 'falsedawn', lastScreen = '';

function say(text, ok = true) { G.msg = text; G.msgT = 2.2; if (!ok) sfx.hurt(); }
function show(name) {
  G.screen = name;
  for (const [id, scr] of [['titleScr', 'title'], ['craftScr', 'craft'], ['runScr', 'run'], ['dawnScr', 'dawn'], ['deathScr', 'death'], ['winScr', 'victory']])
    $(id).classList.toggle('on', name === scr || (name === 'won' && scr === 'victory'));
  const hud = name === 'play';
  for (const id of ['stats', 'banner', 'dialwrap', 'beaconP', 'centerbottom', 'inhand']) $(id).style.display = hud ? '' : 'none';
  if (name === 'craft') buildCraft();
  if (name === 'run') buildRun();
  if (name === 'dawn') buildDawn();
  if (name === 'death') buildDeath();
  if (name === 'victory') buildWin();
}

function costHTML(cost) {
  return Object.entries(cost).map(([m, n]) => {
    const have = G.inv[m] || 0;
    return `<span style="color:${have >= n ? '#9fe08a' : '#ff9a5e'}">${n} ${MATERIALS[m][0]}</span>`;
  }).join(' · ');
}
const SHORT = { wood: 'WOOD', fibre: 'FIBRE', flint: 'FLINT', stone: 'STONE', shell: 'SHELL', bone: 'BONE', hide: 'HIDE', meat: 'MEAT', berry: 'BERRIES', moss: 'MOSS', resin: 'RESIN', sand: 'SAND', clay: 'CLAY', brick: 'BRICK', glass: 'GLASS', ore: 'ORE', iron: 'IRON', salt: 'SALT', oil: 'OIL', feather: 'FEATHER', sinew: 'SINEW', charcoal: 'COAL' };
function buildCraft() {
  $('craftTitle').textContent = `CRAFT: ${RECIPES.length} RECIPES`;
  $('craftCols').innerHTML = CATS.map(cat => `<div class="ccol"><h3>${cat}</h3>` +
    RECIPES.filter(r => r.cat === cat).map(r => {
      const afford = Object.entries(r.cost).every(([m, n]) => (G.inv[m] || 0) >= n);
      return `<div class="card${r.id === selRecipe ? ' sel' : ''}${afford ? '' : ' dim'}" data-id="${r.id}">
        <div class="nm"><span class="cic">${iconImg(r.id)}</span>${r.name}</div><div class="use">${r.use}</div>
        <div class="cost">NEEDS ${Object.entries(r.cost).map(([m, n]) => `${n} ${SHORT[m]}`).join(', ')}</div>
        <div class="role">${r.role}</div></div>`;
    }).join('') + '</div>').join('');
  for (const el of document.querySelectorAll('#craftCols .card'))
    el.addEventListener('click', () => { selRecipe = el.dataset.id; buildCraft(); });
  $('craftPack').innerHTML = MAT_IDS.filter(m => (G.inv[m] || 0) > 0).map(m =>
    `<div class="slot"><span class="ic"><span class="chip" style="background:${MATERIALS[m][2]}">${MATERIALS[m][1]}</span></span><div class="nm">${MATERIALS[m][0]}</div><span class="ct">${G.inv[m]}</span></div>`).join('')
    + RECIPES.filter(r => G.owned[r.id]).map(r => `<div class="slot"><span class="ic">${iconImg(r.id)}</span><div class="nm">${r.name}</div></div>`).join('');
  const fire = G.structures.filter(s => RECIPE[s.id].fx.fuel).sort((a, b) => (a.fuel) - (b.fuel))[0];
  $('campLine1').textContent = `DAY ${G.day} · ${G.weather} · ${G.structures.length} THINGS BUILT · BEACON STAGE ${G.beacon} OF 5`;
  $('campLine2').textContent = fire ? (fire.fuel > 0 ? `FIRE OUT IN ${Math.ceil(fire.fuel)} S IF UNFED` : 'THE CAMP FIRE IS OUT') : 'NO FIRE LIT AT CAMP';
  const r = RECIPE[selRecipe];
  $('cdName').innerHTML = iconImg(r.id) + r.name;
  const fx = r.fx || {}, spec = [];
  if (fx.light) spec.push(`LIGHT ${fx.light} PACES`);
  if (fx.fuel) spec.push(`BURNS ${fx.fuel} S FED`);
  if (fx.burn) spec.push(`BURNS ${fx.burn} S IN HAND`);
  if (fx.dmg) spec.push(`DAMAGE ${fx.dmg}`);
  if (fx.hp && r.kind === 'structure') spec.push(`WALL ${fx.hp} HP`);
  if (fx.thorn) spec.push(`THORNS ${fx.thorn} DAMAGE`);
  if (fx.eat) spec.push(`RESTORES ${fx.eat} HUNGER`);
  if (fx.heal) spec.push(`MENDS ${fx.heal} HEALTH`);
  if (fx.warm) spec.push(`WARMS ${fx.warm}`);
  $('cdBody').innerHTML = `${r.use}<br><span style="color:#ffd75e">${r.role}</span><br>NEEDS ${costHTML(r.cost)}<br>` +
    (spec.length ? `<span style="color:#9fe8da">${spec.join(' · ')}</span><br>` : '') +
    (G.owned[r.id] ? '<span style="color:#57d977">ALREADY YOURS</span>' : '');
  $('craftFoot').textContent = `${RECIPES.length} RECIPES · ${MAT_IDS.length} MATERIALS · ${RECIPES.filter(x => x.kind === 'structure' || x.kind === 'station').length} STRUCTURES · ${FEATS.length} FEATS · ${BOONS.length} BOONS · 4 WEATHERS`;
}

function buildRun() {
  const cur = G.inNight ? G.nightNum : G.nightNum + 1;
  $('runTitle').textContent = `EMBERWAKE: NIGHT ${Math.min(12, cur)} OF 12`;
  $('runSub').textContent = G.inNight ? (G.lord ? LORDS[G.lord.lid].name + ' COMES WITH IT' : 'THE NIGHT IS ON YOU')
    : `THE NIGHT REACHES CAMP IN ${fmt(nightGap(G) / nightSpeed(G))}` + (NIGHTS[cur - 1] && NIGHTS[cur - 1].lord ? ' · ' + LORDS[NIGHTS[cur - 1].lord].name + ' COMES WITH IT' : '');
  $('runNights').innerHTML = NIGHTS.map((n, i) => {
    const lord = n.lord ? LORDS[n.lord] : null;
    return `<div class="nr${i < G.stats.nights ? ' held' : ''}${lord ? ' lord' : ''}${G.inNight && i === G.nightNum - 1 ? ' now' : ''}">
      <span>${lord ? '♛' : '†'}</span><span style="min-width:118px">${lord ? lord.name : 'NIGHT ' + n.n}<br><span class="sub2">${lord ? 'KEEPSAKE: ' + lord.keepsake + ' · ANSWER: ' + lord.answer : n.mix}</span></span>
      <span class="bar2"><i style="width:${n.hunters / 18 * 100}%;background:hsl(${Math.round(46 - n.hunters / 20 * 38)},92%,55%)"></i></span><span class="cnt">${n.hunters}</span></div>`;
  }).join('');
  const got = Object.keys(G.feats).length;
  $('featTitle').textContent = `FEATS ${got} OF ${FEATS.length}`;
  $('featGrid').innerHTML = FEATS.map(([id, name, desc]) => `<div class="ft${G.feats[id] ? ' got' : ''}" title="${name} — ${desc}">${name.split(' ').map(w => w[0]).join('').slice(0, 2)}</div>`).join('');
  $('boonTitle').textContent = `BOONS ${G.boons.length} OF ${BOONS.length}`;
  $('boonChips').innerHTML = BOONS.map(([code, name]) => `<span class="bchip${G.boons.includes(code) ? ' got' : ''}" title="${name}">${code}</span>`).join('');
  $('gradeBig').textContent = G.grade;
  const nextAt = { F: 2, E: 4, D: 6, C: 8, B: 10, A: 12, S: 12 }[G.grade];
  $('gradeNext').textContent = G.grade === 'S' ? 'THE TOP OF THE LADDER' : `NEXT: ${{ F: 'E', E: 'D', D: 'C', C: 'B', B: 'A', A: 'S' }[G.grade]} AT ${nextAt} NIGHTS HELD`;
  $('runBeacon').textContent = G.beaconLit ? 'BEACON: LIT' : `BEACON: STAGE ${G.beacon} OF 5`;
  $('ringCount').textContent = 'WEATHER TODAY: ' + G.weather + ' · TOMORROW: ' + G.weatherNext;
  $('runFoot').textContent = MANIFEST();
  drawRingDial(G);
}

function ledgerRows(rows) { return rows.map(([k, v]) => `<div class="lrow"><span>${k}</span><b>${v}</b></div>`).join(''); }
function buildDawn() {
  const n = G.lastNight || { n: 1, gathered: 0, built: 0, turned: 0, hurt: 0 };
  $('dawnTitle').textContent = `NIGHT ${n.n} HELD`;
  $('dawnStats').innerHTML = ledgerRows([
    ['GATHERED IN THE DARK', n.gathered], ['RAISED IN THE DARK', n.built],
    ['TURNED BACK', n.turned], ['HURT TAKEN', n.hurt],
    ['NIGHTS HELD', G.stats.nights + ' OF 12'], ['GRADE', G.grade],
  ]);
  $('dawnCards').innerHTML = G.boonOffer.map(code => {
    const b = BOON[code];
    return `<div class="booncard" data-code="${code}"><div class="code">${code}</div><div class="bn2">${b[1]}</div><div class="bd">${b[2]}</div></div>`;
  }).join('');
  for (const el of document.querySelectorAll('.booncard'))
    el.addEventListener('click', () => { chooseBoon(G, el.dataset.code); sfx.dawn(); show('play'); });
  const next = NIGHTS[G.nightNum];
  $('dawnTomorrow').textContent = next ? `TONIGHT: NIGHT ${next.n} — ${next.mix}${next.lord ? ' · ' + LORDS[next.lord].name + ' · ANSWER: ' + LORDS[next.lord].answer : ''}` : '';
  $('dawnFoot').textContent = MANIFEST();
}
function buildDeath() {
  $('deathStats').innerHTML = ledgerRows([
    ['NIGHTS HELD', G.stats.nights + ' OF 12'], ['GRADE', G.grade],
    ['GATHERED, ALL TOLD', G.stats.gathered], ['RAISED, ALL TOLD', G.stats.built],
    ['TURNED BACK', G.stats.turned], ['FEATS', Object.keys(G.feats).length + ' OF ' + FEATS.length],
    ['BEACON', 'STAGE ' + G.beacon + ' OF 5'],
  ]);
  $('deathFoot').textContent = MANIFEST();
}
function buildWin() {
  $('winTitle').textContent = G.beaconLit ? 'RESCUED AT DAWN' : 'YOU OUTWALKED THE DARK';
  $('winText').textContent = G.beaconLit
    ? 'The packet boat saw the lens from nine miles out. Twelve nights, four lords, one light — and the light is still burning.'
    : 'No lamp, no rescue — just a keeper who ran the ring faster than the dark for twelve nights straight. The boat will come next year. You will be lit by then.';
  $('winStats').innerHTML = ledgerRows([
    ['NIGHTS HELD', '12 OF 12'], ['FINAL GRADE', G.grade],
    ['GATHERED, ALL TOLD', G.stats.gathered], ['RAISED, ALL TOLD', G.stats.built],
    ['TURNED BACK', G.stats.turned], ['FEATS', Object.keys(G.feats).length + ' OF ' + FEATS.length],
    ['BOONS', G.boons.length + ' OF ' + BOONS.length], ['BEACON', G.beaconLit ? 'LIT' : 'STAGE ' + G.beacon + ' OF 5'],
  ]);
  $('winFoot').textContent = MANIFEST();
}

const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if ((e.code === 'Enter' || e.code === 'Space') && (G.screen === 'title' || G.screen === 'death' || G.screen === 'won' || G.screen === 'victory')) { e.preventDefault(); startGame(); return; }
  if (e.code === 'Enter' && G.screen === 'craft') { const r = craft(G, selRecipe); say(r, r === 'OK'); if (r === 'OK') sfx.craft(); buildCraft(); return; }
  if (G.screen === 'dawn' && /^Digit[1-3]$/.test(e.code)) { const c = G.boonOffer[Number(e.code.slice(5)) - 1]; if (c) { chooseBoon(G, c); sfx.dawn(); show('play'); } return; }
  if (e.code === 'Space') { e.preventDefault(); if (G.screen === 'play') { useSelected(G); sfx.swing(); } }
  if (e.code === 'KeyE' && G.screen === 'play') {
    if (Math.abs(dist(0, G.player.pos)) < 8) { const r = buildBeacon(G); say(r, r === 'OK'); if (r === 'OK') sfx.beacon(); }
    else { gather(G); sfx.pickup(); }
  }
  if (e.code === 'KeyF' && G.screen === 'play') { const r = feedFire(G); say(r, r === 'OK'); }
  if (e.code === 'KeyC') { if (G.screen === 'play') show('craft'); else if (G.screen === 'craft') show('play'); }
  if (e.code === 'KeyM') { if (G.screen === 'play') show('run'); else if (G.screen === 'run') show('play'); }
  if (e.code === 'Escape') { if (G.screen === 'craft' || G.screen === 'run') show('play'); }
  if (/^Digit[1-8]$/.test(e.code)) G.sel = Number(e.code.slice(5)) - 1;
});
addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('click', () => { if (G.screen === 'play') { useSelected(G); sfx.swing(); } });
$('btnStart').addEventListener('click', () => { startGame(); });
$('btnRetry').addEventListener('click', () => { startGame(); });
$('btnAgain').addEventListener('click', () => { startGame(); });
$('btnCraft').addEventListener('click', () => { const r = craft(G, selRecipe); say(r, r === 'OK'); if (r === 'OK') sfx.craft(); buildCraft(); });
$('btnCraftClose').addEventListener('click', () => show('play'));
for (const id of ['titleFoot', 'craftFoot', 'runFoot', 'dawnFoot', 'deathFoot', 'winFoot']) $(id).textContent = MANIFEST();
$('titleMani').innerHTML = MANIFEST().replace(/ · /g, '<br>');

function startGame(staged) {
  G = createGame();
  if (staged) staged(G);
  show('play');
}

function campKit(g, rich) {
  const put = (id, pos, fuel) => { const r = RECIPE[id]; g.structures.push({ id, pos, hp: r.fx.hp || 9999, fuel: fuel ?? r.fx.fuel ?? 0, maxFuel: r.fx.fuel || 0 }); };
  put('campfire', 30, 210); put('palisade', 14); put('leanto', 40); put('bench', 36); put('lamppost', 48);
  Object.assign(g.inv, rich
    ? { wood: 18, fibre: 6, flint: 4, stone: 8, shell: 3, bone: 2, hide: 2, meat: 2, berry: 4, moss: 3, resin: 2, sand: 4, clay: 3, salt: 2, feather: 3, sinew: 2 }
    : { wood: 9, fibre: 4, flint: 2, stone: 3, meat: 1, berry: 2 });
  g.owned.axe = true; g.inHand = 'axe';
}
function stageFromQuery() {
  const shot = new URLSearchParams(location.search).get('shot');
  if (!shot) { campKit(G, false); return; }
  if (shot === 'craft') { campKit(G, true); G.screen = 'craft'; show('craft'); return; }
  if (shot === 'day') {
    campKit(G, false); G.nightNum = 8; G.stats.nights = 8; G.day = 9; G.weather = 'SNOW';
    G.edge = mod(G.player.pos - 118, 1200); G.dayPin = true; G.screen = 'play';
    for (const [cid, off] of [['umbraling', -110], ['hound', -84], ['crab', -34], ['boar', 54], ['stag', 80]]) {
      const def = CREATURE[cid];
      G.creatures.push({ cid, pos: mod(G.player.pos + off, 1200), hp: def.hp, maxhp: def.hp, atkT: 0, dead: false, wob: Math.abs(off) });
    }
    const nd = G.nodes.sort((a, b) => dist(a.pos, G.player.pos) ** 2 - dist(b.pos, G.player.pos) ** 2)[0];
    if (nd) { G.player.pos = nd.pos; G.dayPop = { pos: nd.pos, text: '+1 ' + Object.keys(nd.yields)[0].toUpperCase(), col: '#b7e26b', t: 0.55 }; }
    return;
  }
  if (shot === 'lord') {
    campKit(G, true);
    const put = (id, pos, fuel) => { const r = RECIPE[id]; G.structures.push({ id, pos, hp: r.fx.hp || 9999, fuel: fuel ?? r.fx.fuel ?? 0, maxFuel: r.fx.fuel || 0 }); };
    put('stonewall', 1156); put('rack', 1182); put('snare', 58); put('perch', 70);
    put('chest', 84); put('thornrow', 108);
    const cf = G.structures.find(s => s.id === 'campfire'); if (cf) cf.fuel = 75;
    for (const [cid, off] of [['hound', -42], ['wisp', 36], ['drowner', -60], ['ashmoth', 14]]) {
      const def = CREATURE[cid];
      G.creatures.push({ cid, pos: mod(30 + off, 1200), hp: def.hp, maxhp: def.hp, atkT: 0, dead: false, wob: Math.abs(off) });
    }
    G.nightNum = 8; G.stats.nights = 8; G.day = 9; G.beacon = 2;
    G.player.pos = 44; G.player.face = -1;
    G.edge = mod(G.player.pos + 28, 1200);
    G.coverPin = true;
    G.screen = 'play';
    return;
  }
  if (shot === 'run') {
    campKit(G, false); G.nightNum = 8; G.stats.nights = 8; G.day = 9; G.beacon = 2;
    for (const f of ['firstcut', 'firstflame', 'wallwright', 'hunter', 'campchef', 'feddark', 'stonemason', 'outrunner', 'longlap', 'untouched', 'rainproof', 'glassblower']) G.feats[f] = true;
    G.boons = ['WK', 'FT', 'EM', 'FW', 'NL', 'TH', 'BR', 'ST'];
    G.grade = 'A'; G.screen = 'run'; show('run'); return;
  }
  if (shot === 'dawn') {
    campKit(G, false); G.nightNum = 3; G.stats.nights = 3; G.day = 4;
    G.lastNight = { n: 3, gathered: 14, built: 2, turned: 5, hurt: 9 };
    G.boonOffer = ['FT', 'FW', 'NL']; G.grade = 'D'; G.screen = 'dawn'; show('dawn'); return;
  }
  campKit(G, false);
}
stageFromQuery();
if (G.screen === 'title') show('title');

window.__EMBER2 = {
  get g() { return G; },
  start: () => startGame(),
  give: (id, n = 5) => { G.inv[id] = (G.inv[id] || 0) + n; },
  craft: id => craft(G, id),
  gather: () => gather(G),
  feed: () => feedFire(G),
  beacon: () => buildBeacon(G),
  use: () => useSelected(G),
  boon: code => { chooseBoon(G, code); show('play'); },
  setPos: p => { G.player.pos = mod(p, 1200); },
  forceNight: () => { G.edge = mod(G.player.pos + 26, 1200); },
  setNight: n => { G.nightNum = n - 1; G.stats.nights = n - 1; },
  hurt: n => { G.player.hp -= n; },
  tick: s => { for (let i = 0; i < s * 20; i++) update(G, 0.05); },
  state: () => ({ screen: G.screen, night: G.nightNum, inNight: G.inNight, hp: Math.round(G.player.hp), hunger: Math.round(G.player.hunger),
    beacon: G.beacon, lit: G.beaconLit, feats: Object.keys(G.feats).length, boons: G.boons.length,
    structures: G.structures.length, creatures: G.creatures.filter(c => !c.dead).length, lord: G.lord ? G.lord.lid : null,
    over: G.over, inv: { ...G.inv }, offer: [...G.boonOffer] }),
};

function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  if (!frame.last) frame.last = now;
  const dt = Math.min(0.05, now - frame.last); frame.last = now;
  const p = G.player;
  p.move = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  p.run = !!(keys.ShiftLeft || keys.ShiftRight);
  if (G.stageRun) { p.move = 1; p.run = true; }
  if (G.screen === 'play') {
    const wasLord = !!G.lord, wasNight = G.inNight;
    update(G, dt);
    if (G.coverPin) {
      const lc = G.creatures.find(c => c.lid && !c.dead);
      if (lc) {
        lc.pos = 8;
        const near = [-38, 36, -54, 58, -26, 68, -72, 78, -8, 24], far = [-104, 108, -118, 118, 100, -96];
        const NOWAIT = { umbraling: 1, ashmoth: 1, bat: 1, thornback: 1 };
        let ni = 0, fi = 0;
        const fire = G.structures.find(s => s.id === 'campfire');
        for (const c of G.creatures) {
          if (c === lc || c.dead) continue;
          if (c.coverPos == null) c.coverPos = mod(30 + (NOWAIT[c.cid] ? far[fi++ % far.length] : near[ni++ % near.length]), 1200);
          c.pos = c.coverPos;
        }
        const h = G.creatures.find(c => c.cid === 'hound' && !c.dead);
        if (h && fire) { h.pos = mod(fire.pos + 34, 1200); h.waitAt = fire; }
        G.player.hp = G.player.maxhp || 100; G.player.hurtT = 0; G.popups.length = 0;
        const am = G.creatures.find(c => c.cid === 'ashmoth');
        if (am) { am.pos = mod(G.player.pos - 3, 1200); G.player.swingT = 0.3; G.popups.push({ pos: am.pos, text: '-8', col: '#ff9a5e', t: 0.4 }); }
      }
    }
    if (G.dayPin) {
      G.edge = mod(G.player.pos - 118, 1200);
      for (const c of G.creatures) {
        if (c.dead) continue;
        if (c.pinOff == null) c.pinOff = dist(c.pos, G.player.pos);
        c.pos = mod(G.player.pos + c.pinOff, 1200);
      }
      G.player.hurtT = 0;
      if (G.dayPop) { G.dayPop.t = 0.55; G.popups.length = 0; G.popups.push(G.dayPop); }
    }
    if (G.lord && !wasLord) sfx.lord();
    if (G.inNight && !wasNight) sfx.night();
    if (G.screen !== 'play' && G.screen !== lastScreen) show(G.screen === 'won' ? 'victory' : G.screen);
  }
  cv.width = innerWidth; cv.height = innerHeight;
  drawWorld(cv, G);
  if (G.screen === 'craft') {
    const cc = $('campCv');
    if (cc) cc.getContext('2d').drawImage(cv, cv.width * 0.14, cv.height * 0.34, cv.width * 0.72, cv.height * 0.48, 0, 0, cc.width, cc.height);
  }
  if (G.screen !== 'title') updateHUD(G);
  if (G.screen === 'run') drawRingDial(G);
  lastScreen = G.screen;
}
requestAnimationFrame(frame);
