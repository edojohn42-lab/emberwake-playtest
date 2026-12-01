// crafting.mjs — the island's economy: 14 resources, 22 recipes, the keepsack
// inventory, and the 10 Keeper's Lessons in their 3 tracks.

export const RESOURCES = {
  wood:      { name: 'Wood',       icon: '🪵' },
  fibre:     { name: 'Fibre',      icon: '🌿' },
  stone:     { name: 'Stone',      icon: '🪨' },
  flint:     { name: 'Flint',      icon: '🔷' },
  coconut:   { name: 'Coconut',    icon: '🥥' },
  berries:   { name: 'Berries',    icon: '🫐' },
  mushroom:  { name: 'Mushroom',   icon: '🍄' },
  driftwood: { name: 'Driftwood',  icon: '🪵' },
  shell:     { name: 'Shells',     icon: '🐚' },
  crabmeat:  { name: 'Crab Meat',  icon: '🦀' },
  boarmeat:  { name: 'Boar Meat',  icon: '🥩' },
  feathers:  { name: 'Feathers',   icon: '🪶' },
  sulfur:    { name: 'Sulfur',     icon: '🟡' },
  lampoil:   { name: 'Lamp Oil',   icon: '🛢️' },
};

// Edibles eaten raw from the keepsack or the MEAL hotbar slot: hunger restored.
export const RAW_FOOD = { berries: 16, coconut: 22, mushroom: 10, crabmeat: 14, boarmeat: 18 };

// kind: 'tool' | 'food' | 'kit' (a structure kit placed with C) | 'item'
// tier 2 recipes need a placed workbench nearby. `needsFire` cooks at any lit fire.
export const RECIPES = [
  { id: 'axe',      name: 'Stone Axe',     icon: '🪓', cat: 'TOOLS', kind: 'tool', cost: { wood: 2, stone: 2, fibre: 1 }, desc: 'Fells palms and pines twice as fast.' },
  { id: 'pick',     name: 'Stone Pick',    icon: '⛏️', cat: 'TOOLS', kind: 'tool', cost: { wood: 2, stone: 3, fibre: 1 }, desc: 'Cracks boulders and sulfur rock.' },
  { id: 'spear',    name: 'Spear',         icon: '🔱', cat: 'TOOLS', kind: 'tool', cost: { wood: 3, flint: 1, fibre: 2 }, desc: 'A long answer to the Hollow.' },
  { id: 'bow',      name: 'Bow',           icon: '🏹', cat: 'TOOLS', kind: 'tool', tier: 2, cost: { wood: 4, fibre: 4 }, desc: 'Strike before the dark reaches you.' },
  { id: 'arrows',   name: 'Arrows ×4',     icon: '➶', cat: 'TOOLS', kind: 'item', cost: { wood: 1, feathers: 2, flint: 1 }, desc: 'Four feathered shafts.' },
  { id: 'torch',    name: 'Torch',         icon: '🔦', cat: 'LIGHT', kind: 'tool', cost: { wood: 1, fibre: 2 }, desc: 'A carried flame. The Hollow hate it.' },
  { id: 'rod',      name: 'Fishing Rod',   icon: '🎣', cat: 'TOOLS', kind: 'tool', cost: { wood: 2, fibre: 3 }, desc: 'Work the shallows for crab and shell.' },
  { id: 'rope',     name: 'Rope',          icon: '🪢', cat: 'TOOLS', kind: 'item', cost: { fibre: 4 }, desc: 'Bound fibre, ready for building.' },
  { id: 'bandage',  name: 'Bandage',       icon: '🩹', cat: 'FOOD', kind: 'item', cost: { fibre: 2, mushroom: 1 }, desc: 'Press Q to bind a wound (+35 health).' },
  { id: 'cookcrab', name: 'Cooked Crab',   icon: '🍤', cat: 'FOOD', kind: 'food', needsFire: true, cost: { crabmeat: 1 }, heal: 34, desc: 'Sweet over open flame.' },
  { id: 'cookboar', name: 'Cooked Boar',   icon: '🍖', cat: 'FOOD', kind: 'food', needsFire: true, cost: { boarmeat: 1 }, heal: 48, desc: 'A keeper\'s feast.' },
  { id: 'stew',     name: 'Berry Stew',    icon: '🍲', cat: 'FOOD', kind: 'food', needsFire: true, cost: { berries: 2, mushroom: 1, coconut: 1 }, heal: 44, desc: 'Warm all the way down.' },
  { id: 'campfire', name: 'Campfire Kit',  icon: '🔥', cat: 'BUILD', kind: 'kit', cost: { wood: 3, stone: 2 }, desc: 'Light, warmth and safety in one ring of stones.' },
  { id: 'workbench', name: 'Workbench Kit', icon: '🛠️', cat: 'BUILD', kind: 'kit', cost: { wood: 5, stone: 2 }, desc: 'Unlocks tier-two craft nearby.' },
  { id: 'leanto',   name: 'Lean-To Kit',   icon: '⛺', cat: 'BUILD', kind: 'kit', cost: { wood: 5, fibre: 3 }, desc: 'A roof against rain; warmth holds near it.' },
  { id: 'hut',      name: 'Hut Kit',       icon: '🛖', cat: 'BUILD', kind: 'kit', tier: 2, cost: { wood: 10, fibre: 5, stone: 4 }, desc: 'Real walls. The night stays outside.' },
  { id: 'palisade', name: 'Palisade Kit',  icon: '🚧', cat: 'BUILD', kind: 'kit', cost: { wood: 4 }, desc: 'A sharpened wall section. The Hollow must break it or turn.' },
  { id: 'gate',     name: 'Gate Kit',      icon: '🚪', cat: 'BUILD', kind: 'kit', cost: { wood: 3, fibre: 2 }, desc: 'A wall that lets the keeper through.' },
  { id: 'spiketrap', name: 'Spike Trap Kit', icon: '🪤', cat: 'BUILD', kind: 'kit', cost: { wood: 3, flint: 2 }, desc: 'The ground itself bites what crosses it.' },
  { id: 'snaretrap', name: 'Snare Trap Kit', icon: '🎯', cat: 'BUILD', kind: 'kit', cost: { fibre: 3, wood: 1 }, desc: 'Slows and wounds whatever it catches.' },
  { id: 'raincatcher', name: 'Rain Catcher Kit', icon: '🌧️', cat: 'BUILD', kind: 'kit', cost: { wood: 3, shell: 4 }, desc: 'Fills in rain; drink with E for hunger and warmth.' },
  { id: 'brazier',  name: 'Beacon Brazier Kit', icon: '🏮', cat: 'LIGHT', kind: 'kit', tier: 2, cost: { stone: 5, sulfur: 2, wood: 3 }, desc: 'A storm-proof flame with a great light.' },
];

export const COOKED_FOOD = { cookcrab: 34, cookboar: 48, stew: 44 };

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
}
export function payCost(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] = (inv[k] || 0) - v;
}
export function costText(inv, cost) {
  return Object.entries(cost).map(([k, v]) => {
    const have = inv[k] || 0;
    return `<span class="${have >= v ? 'have' : 'lack'}">${RESOURCES[k].icon}${RESOURCES[k].name} ${have}/${v}</span>`;
  }).join(' · ');
}

// The 10 Keeper's Lessons, three tracks. `apply` names the perk id the sim checks.
export const LESSONS = [
  { id: 'forager',   track: 'SHORE', name: 'Forager',     desc: 'Berry thickets and mushroom rings yield +1 more.' },
  { id: 'fisher',    track: 'SHORE', name: 'Fisher',      desc: 'The shallows give up their crab twice as often.' },
  { id: 'stormborn', track: 'SHORE', name: 'Stormborn',   desc: 'Rain and storm no longer steal your warmth.' },
  { id: 'timberback', track: 'WOODS', name: 'Timberback', desc: 'Every felling blow lands harder: nodes take +1 damage.' },
  { id: 'strongback', track: 'WOODS', name: 'Strong Back', desc: 'Sprinting and working drain half the stamina.' },
  { id: 'herbalist', track: 'WOODS', name: 'Herbalist',   desc: 'Bandages restore +25 more health.' },
  { id: 'quickhands', track: 'WOODS', name: 'Quick Hands', desc: 'Crafting is instant in a blink — gather swings are faster.' },
  { id: 'pyro',      track: 'FLAME', name: 'Pyro',        desc: 'Fires burn their fuel 30% slower.' },
  { id: 'nighteyes', track: 'FLAME', name: 'Night Eyes',  desc: 'Your carried light burns wider in the dark.' },
  { id: 'thickskin', track: 'FLAME', name: 'Thick Skin',  desc: 'Creature bites and charges hurt a third less.' },
];
