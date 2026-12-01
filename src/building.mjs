// building.mjs — the 10 placeable structures: what they cost in kits, their health,
// what they do. Placement, ghost preview and repair are driven from main.mjs; the
// meshes live in render.mjs. One kit in the keepsack becomes one structure.

export const STRUCTURES = {
  campfire:    { name: 'Campfire',    icon: '🔥', hp: 60,  fire: 'campfire', desc: 'Light & warmth' },
  workbench:   { name: 'Workbench',   icon: '🛠️', hp: 80,  desc: 'Tier-two craft nearby' },
  leanto:      { name: 'Lean-To',     icon: '⛺', hp: 90,  shelter: 0.5, desc: 'Rain shelter' },
  hut:         { name: 'Hut',         icon: '🛖', hp: 220, shelter: 1, blocks: true, desc: 'Real walls' },
  palisade:    { name: 'Palisade',    icon: '🚧', hp: 160, blocks: true, desc: 'A wall the Hollow must break' },
  gate:        { name: 'Gate',        icon: '🚪', hp: 120, blocks: true, gate: true, desc: 'A wall you can pass' },
  spiketrap:   { name: 'Spike Trap',  icon: '🪤', hp: 40,  trap: { dmg: 26, slow: 0 }, desc: 'Bites what crosses' },
  snaretrap:   { name: 'Snare Trap',  icon: '🎯', hp: 40,  trap: { dmg: 8, slow: 3.2 }, desc: 'Slows and wounds' },
  raincatcher: { name: 'Rain Catcher', icon: '🌧️', hp: 70, desc: 'Fills in rain — drink with E' },
  brazier:     { name: 'Beacon Brazier', icon: '🏮', hp: 140, fire: 'brazier', desc: 'Storm-proof great light' },
};
export const STRUCTURE_IDS = Object.keys(STRUCTURES);

export function makeStructure(kind, x, z, rot) {
  const def = STRUCTURES[kind];
  return { kind, x, z, rot: rot || 0, hp: def.hp, maxhp: def.hp, water: 0, trapCd: 0 };
}

// Does this structure stop a creature walking through point (x,z)?
export function blocksAt(structures, x, z, forPlayer) {
  for (const s of structures) {
    const def = STRUCTURES[s.kind];
    if (!def.blocks) continue;
    if (s.kind === 'gate' && forPlayer) continue;
    const r = s.kind === 'hut' ? 2.6 : 1.5;
    if (Math.hypot(x - s.x, z - s.z) < r) return s;
  }
  return null;
}

// Shelter factor 0..1 at a point (lean-to / hut roofs keep warmth in).
export function shelterAt(structures, x, z) {
  let best = 0;
  for (const s of structures) {
    const def = STRUCTURES[s.kind];
    if (!def.shelter) continue;
    const r = s.kind === 'hut' ? 3.4 : 2.6;
    if (Math.hypot(x - s.x, z - s.z) < r) best = Math.max(best, def.shelter);
  }
  return best;
}
