// gathering.mjs — taking from the island: swinging at nodes, working the shallows
// with a rod, and the two story pickups (the Day-2 crate, the Day-6 oil barrel).
// Yields roll here and fly to the keepsack with a popup; main.mjs owns the state.

import { NODE_KINDS } from './world.mjs';

// One landed swing on a node. Returns { yields: {res: n}, broke: bool }.
export function swingNode(node, toolTier, perks, rnd) {
  const def = NODE_KINDS[node.kind];
  const dmg = (def.tool && toolTier[def.tool] ? 2 : 1) + (perks.has('timberback') ? 1 : 0);
  node.hp -= dmg;
  const yields = {};
  for (const [res, lo, hi] of def.yields) {
    let n = lo + Math.floor(rnd() * (hi - lo + 1));
    if ((node.kind === 'berry' || node.kind === 'mushroom') && perks.has('forager')) n += 1;
    if (n > 0) yields[res] = (yields[res] || 0) + n;
  }
  return { yields, broke: node.hp <= 0 };
}

// Fishing the shallows with a rod: mostly crab meat and shells, sometimes nothing.
export function fishOnce(perks, rnd) {
  const roll = rnd();
  if (perks.has('fisher') && roll < 0.72) return { crabmeat: 1 };
  if (roll < 0.42) return { crabmeat: 1 };
  if (roll < 0.62) return { shell: 2 };
  if (roll < 0.74) return { feathers: 1 };
  return {};
}

export const CRATE_LOOT = { wood: 6, stone: 4, fibre: 3, berries: 3, bandageKit: 1 };
export const CRATE_TEXT = 'A keeper\'s crate: timber, stone, fibre, berries — and a bandage.';
