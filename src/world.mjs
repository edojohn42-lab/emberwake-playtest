// world.mjs — the tidal isle: seeded terrain heights, the six named zones, and every
// gatherable node scattered over them. Pure data + geometry; rendering lives in render.mjs.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ISLE_R = 96; // playable radius; the sea takes everything beyond

export const ZONES = [
  { id: 'wreck',   name: 'THE WRECK SHORE',    x: 4,   z: 64,  r: 30, tint: 0xc2b280, danger: 0 },
  { id: 'palm',    name: 'PALM GROVE',         x: 50,  z: 36,  r: 30, tint: 0x77a24b, danger: 0 },
  { id: 'pines',   name: 'THE HOLLOW PINES',   x: -8,  z: -58, r: 32, tint: 0x39543a, danger: 2 },
  { id: 'sulfur',  name: 'SULFUR FLATS',       x: -58, z: 10,  r: 28, tint: 0xb8a24e, danger: 1 },
  { id: 'caves',   name: 'THE TIDAL CAVES',    x: 54,  z: -44, r: 24, tint: 0x5d5a63, danger: 1 },
  { id: 'point',   name: 'THE LIGHTHOUSE POINT', x: -54, z: -50, r: 26, tint: 0x8b8f7a, danger: 1 },
];

export function zoneAt(x, z) {
  let best = null, bd = 1e9;
  for (const zn of ZONES) {
    const d = Math.hypot(x - zn.x, z - zn.z) - zn.r;
    if (d < bd) { bd = d; best = zn; }
  }
  return best;
}

// Terrain height: a smooth dome island with a raised lighthouse point, a rocky cave
// shoulder in the north-east and a sulfur pan worn flat in the west. The sea floor
// falls away past the shore so the water plane meets a real beach.
export function groundHeight(x, z) {
  const d = Math.hypot(x, z);
  const dome = Math.max(0, 1 - (d / 118) ** 2);
  let h = dome * 9 - 2.6;
  h += Math.max(0, 1 - Math.hypot(x + 54, z + 50) / 34) * 6.5;   // lighthouse point rises
  h += Math.max(0, 1 - Math.hypot(x - 54, z + 44) / 30) * 4.5;   // cave shoulder
  h -= Math.max(0, 1 - Math.hypot(x + 58, z - 10) / 30) * 2.2;   // sulfur pan dips
  h += Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.55 * Math.max(0, dome);
  h += Math.sin(x * 0.31 + z * 0.23) * 0.18 * Math.max(0, dome);
  return h;
}

export function inShallows(x, z) {
  const d = Math.hypot(x, z);
  return d > 88 && d < 108 && groundHeight(x, z) < 0.6;
}

// Node kinds: what a gatherable is, what it yields, how hard it is, which tool helps.
// yields: [resourceId, min, max] rolled per hit that lands.
export const NODE_KINDS = {
  palm:     { label: 'Palm',        hp: 5, tool: 'axe',  yields: [['wood', 1, 2], ['coconut', 0, 1]] },
  pine:     { label: 'Hollow Pine', hp: 6, tool: 'axe',  yields: [['wood', 1, 2], ['fibre', 0, 1]] },
  boulder:  { label: 'Boulder',     hp: 6, tool: 'pick', yields: [['stone', 1, 2], ['flint', 0, 1]] },
  sulfurrock: { label: 'Sulfur Rock', hp: 5, tool: 'pick', yields: [['sulfur', 1, 2], ['stone', 0, 1]] },
  berry:    { label: 'Berry Thicket', hp: 2, tool: null, yields: [['berries', 1, 3]] },
  mushroom: { label: 'Mushroom Ring', hp: 2, tool: null, yields: [['mushroom', 1, 2]] },
  drift:    { label: 'Driftwood',   hp: 2, tool: null,   yields: [['driftwood', 1, 2], ['wood', 0, 1]] },
  shells:   { label: 'Shell Bed',   hp: 2, tool: null,   yields: [['shell', 1, 3]] },
  wreck:    { label: 'Wreck Timber', hp: 4, tool: 'axe', yields: [['wood', 1, 3], ['fibre', 0, 2]] },
};

// Scatter nodes deterministically: each zone grows its own kind of wealth.
export function scatterNodes(seed) {
  const rnd = mulberry32(seed);
  const nodes = [];
  const put = (kind, x, z) => {
    if (Math.hypot(x, z) > 92) return;
    const y = groundHeight(x, z);
    if (y < 0.4) return;
    nodes.push({ kind, x, z, y, hp: NODE_KINDS[kind].hp, maxhp: NODE_KINDS[kind].hp, alive: true, sway: rnd() * 6.28 });
  };
  const ring = (cx, cz, r, n, fn) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = 4 + rnd() * r; fn(cx + Math.cos(a) * d, cz + Math.sin(a) * d); } };
  ring(50, 36, 26, 15, (x, z) => put('palm', x, z));            // Palm Grove
  ring(50, 36, 24, 5, (x, z) => put('berry', x, z));
  ring(-8, -58, 28, 20, (x, z) => put('pine', x, z));           // Hollow Pines
  ring(-8, -58, 26, 7, (x, z) => put('mushroom', x, z));
  ring(-58, 10, 24, 9, (x, z) => put('sulfurrock', x, z));      // Sulfur Flats
  ring(-58, 10, 24, 5, (x, z) => put('boulder', x, z));
  ring(54, -44, 18, 7, (x, z) => put('boulder', x, z));         // Tidal Caves mouth
  ring(4, 64, 26, 8, (x, z) => put('drift', x, z));             // Wreck Shore
  ring(4, 64, 26, 6, (x, z) => put('shells', x, z));
  ring(4, 64, 10, 3, (x, z) => put('wreck', x, z));             // the skiff's bones
  ring(0, 0, 70, 10, (x, z) => put('boulder', x, z));           // island-wide scatter
  ring(0, 0, 70, 8, (x, z) => put('berry', x, z));
  ring(-54, -50, 20, 4, (x, z) => put('pine', x, z));           // a few pines at the point
  return nodes;
}

// Fixed story props the finale hangs on (positions the renderer dresses up).
export const PROPS = {
  lighthouse: { x: -54, z: -50 },
  caveMouth: { x: 54, z: -44 },
  wreck: { x: 2, z: 70 },
  campStart: { x: 6, z: 58 },
};
