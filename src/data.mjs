// EMBERWAKE v2 — data.mjs: every counted list the game prints on its banners.
// Materials, recipes, structures, creatures, biomes, nights, night lords, feats and
// dawn boons live here and nowhere else, so the manifest numbers on screen are the
// real lengths of these tables. All names and prose are this game's own.

export const RING = 1200; // paces around the whole island ring
export const RUN_SPEED = 62, WALK_SPEED = 30, NIGHT_SPEED = 11, NIGHT_WIDTH = 640;

// ---------------------------------------------------------------- materials
// id: [name, chip code, colour]
export const MATERIALS = {
  wood:     ['WOOD', 'WD', '#b5772e'], fibre: ['PALM FIBRE', 'FB', '#7fae4c'],
  flint:    ['FLINT', 'FL', '#9aa3ad'], stone: ['STONE', 'ST', '#7d8590'],
  shell:    ['SHELL', 'SH', '#e8dcc3'], bone:  ['BONE', 'BN', '#efe9dc'],
  hide:     ['HIDE', 'HD', '#a9713f'],  meat:  ['RAW MEAT', 'MT', '#c14b4b'],
  berry:    ['BERRIES', 'BR', '#8e4bb5'], moss: ['LAMPMOSS', 'LM', '#57d977'],
  resin:    ['RESIN', 'RS', '#d98a2b'], sand:  ['SAND', 'SA', '#e3cf8f'],
  clay:     ['CLAY', 'CL', '#b0603c'], brick: ['BRICK', 'BK', '#a44a32'],
  glass:    ['GLASS', 'GL', '#9fd8e8'], ore:   ['CINDER ORE', 'OR', '#5c4a52'],
  iron:     ['CINDER IRON', 'IR', '#c96f2e'], salt: ['SALT', 'SL', '#f2f2f2'],
  oil:      ['LAMP OIL', 'OL', '#e8c93c'], feather: ['FEATHER', 'FT', '#cfd6dd'],
  sinew:    ['SINEW', 'SN', '#d9a05a'], charcoal: ['CHARCOAL', 'CH', '#3a3f45'],
};
export const MAT_IDS = Object.keys(MATERIALS);

// ---------------------------------------------------------------- biomes
// 8 stretches of 150 paces each, starting at the beacon ruin.
export const BIOMES = [
  { name: 'THE POINT',       ground: '#8a7a4a', dark: '#5d5233', note: 'THE OLD LIGHT STATION' },
  { name: 'PALMREACH',       ground: '#4d8f3f', dark: '#2f5c27', note: 'PALMS AND FALLEN FRUIT' },
  { name: 'ASHFEN',          ground: '#6b6f5e', dark: '#454839', note: 'GREY REEDS, LAMPMOSS' },
  { name: 'THORNWOOD',       ground: '#3f7038', dark: '#274a23', note: 'RESIN PINES, THORN ROWS' },
  { name: 'BRIMSTONE FLATS', ground: '#a8894a', dark: '#6e5830', note: 'CINDER ORE IN OPEN SEAMS' },
  { name: 'GULLCLIFF',       ground: '#7c8a94', dark: '#4e5a61', note: 'NESTS ON THE LEDGES' },
  { name: 'MOSSMERE',        ground: '#4a7a63', dark: '#2e4f3f', note: 'STILL WATER, CAVE MOUTHS' },
  { name: 'WRECKSHORE',      ground: '#c2a86b', dark: '#84703f', note: 'THE WRECK THAT BROUGHT YOU' },
];
export const biomeAt = p => BIOMES[Math.floor(((p % RING) + RING) % RING / 150) % 8];

// ---------------------------------------------------------------- recipes
// cat: EDGE | FLAME | KITCHEN | RIM | STATIONS | GEAR counts as its own column set:
// the craft screen shows six columns: EDGE, FLAME, KITCHEN, RIM & CAMP, STATIONS, GEAR.
// use: where the thing works. kind: tool | light | food | care | structure | station | process | gear
// fx: effect numbers read by world.mjs (dmg, light radius, fuel, hp block, heal, eat...)
export const CATS = ['EDGE', 'FLAME', 'KITCHEN', 'RIM & CAMP', 'STATIONS', 'GEAR'];
export const RECIPES = [
  // EDGE — tools and weapons, stone tier then cinder tier
  { id: 'knife',   name: 'FLINT KNIFE',   cat: 'EDGE', use: 'IN THE HAND', kind: 'tool', cost: { flint: 1 }, role: 'CUTS FIBRE AND SINEW FAST', fx: { dmg: 6, gather: 1.4 } },
  { id: 'axe',     name: 'STONE AXE',     cat: 'EDGE', use: 'IN THE HAND', kind: 'tool', cost: { flint: 1, wood: 1 }, role: 'FELLS PALMS, SPLITS DEADWOOD', fx: { dmg: 8, gather: 1.8 } },
  { id: 'pick',    name: 'STONE PICK',    cat: 'EDGE', use: 'IN THE HAND', kind: 'tool', cost: { flint: 2, wood: 1 }, role: 'CRACKS BOULDERS AND ORE SEAMS', fx: { dmg: 7, mine: 1.8 } },
  { id: 'spear',   name: 'REED SPEAR',    cat: 'EDGE', use: 'IN THE HAND', kind: 'tool', cost: { wood: 2, sinew: 1 }, role: 'REACHES PAST A HOUND’S TEETH', fx: { dmg: 12, reach: 1.5 } },
  { id: 'sling',   name: 'HIDE SLING',    cat: 'EDGE', use: 'IN THE HAND', kind: 'tool', cost: { hide: 1, sinew: 1 }, role: 'STONES FROM OUTSIDE THE DARK', fx: { dmg: 9, ranged: 1 } },
  { id: 'caxe',    name: 'CINDER AXE',    cat: 'EDGE', use: 'AT THE FORGE', kind: 'tool', cost: { iron: 1, wood: 1 }, role: 'EVERY TREE FALLS IN TWO SWINGS', fx: { dmg: 14, gather: 2.6 } },
  { id: 'cpick',   name: 'CINDER PICK',   cat: 'EDGE', use: 'AT THE FORGE', kind: 'tool', cost: { iron: 1, wood: 1 }, role: 'ORE AND STONE COME EASY', fx: { dmg: 12, mine: 2.6 } },
  { id: 'cspear',  name: 'CINDER SPEAR',  cat: 'EDGE', use: 'AT THE FORGE', kind: 'tool', cost: { iron: 1, wood: 2 }, role: 'ANSWERS THE SPIRE WRAITH', fx: { dmg: 20, reach: 1.6 } },
  { id: 'harpoon', name: 'BONE HARPOON',  cat: 'EDGE', use: 'IN THE HAND', kind: 'tool', cost: { bone: 2, sinew: 1 }, role: 'ANSWERS THE DROWNER AT THE SHORE', fx: { dmg: 16, reach: 1.4 } },
  // FLAME — light, the one thing the dark respects
  { id: 'torch',     name: 'TORCH',        cat: 'FLAME', use: 'IN THE HAND', kind: 'light', cost: { wood: 1, resin: 1 }, role: 'A SMALL SUN YOU CARRY', fx: { light: 55, burn: 90 } },
  { id: 'campfire',  name: 'CAMPFIRE',     cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { stone: 2, wood: 2 }, role: 'THE HEART OF EVERY CAMP', fx: { light: 95, fuel: 240, cook: 1 } },
  { id: 'brazier',   name: 'EMBER BRAZIER', cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { stone: 3, charcoal: 2 }, role: 'BURNS SLOW, HOLDS A WIDE RING', fx: { light: 120, fuel: 420 } },
  { id: 'lamppost',  name: 'LAMP POST',    cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 2, moss: 2 }, role: 'LAMPMOSS NEVER GOES OUT IN RAIN', fx: { light: 80, fuel: 0 } },
  { id: 'falsedawn', name: 'FALSE DAWN',   cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 3, oil: 1 }, role: 'DRAWS LORDS AND MOTHS AWAY FROM YOU', fx: { light: 150, fuel: 130, decoy: 1 } },
  { id: 'lantern',   name: 'DAWNGLASS LANTERN', cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { glass: 2, iron: 1 }, role: 'A POSTED LIGHT THAT OUTSHINES TORCHES', fx: { light: 130, fuel: 300 } },
  { id: 'sunlens',   name: 'SUNLENS',      cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { glass: 3, stone: 2 }, role: 'STORES THE DAY, SPENDS IT AT NIGHT', fx: { light: 105, fuel: 0, solar: 1 } },
  { id: 'hearth',    name: 'ROOFED HEARTH', cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { stone: 4, wood: 2 }, role: 'RAIN CANNOT REACH THIS FIRE', fx: { light: 110, fuel: 360, cook: 1, roofed: 1 } },
  { id: 'mothlamp',  name: 'MOTH LANTERN', cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { glass: 1, moss: 1 }, role: 'ASHMOTHS COME HERE AND STAY', fx: { light: 60, fuel: 0, mothtrap: 1 } },
  { id: 'pyre',      name: 'SIGNAL PYRE', cat: 'FLAME', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 6, resin: 2 }, role: 'THE WIDEST LIGHT ON THE RING, BRIEF AND BRAVE', fx: { light: 170, fuel: 150 } },
  // KITCHEN — food and care, cooked at a fire
  { id: 'cooked',  name: 'COOKED MEAT',  cat: 'KITCHEN', use: 'AT A FIRE', kind: 'food', cost: { meat: 1 }, role: 'RESTORES 34 HUNGER', fx: { eat: 34 } },
  { id: 'stew',    name: 'HEARTH STEW',  cat: 'KITCHEN', use: 'AT A FIRE', kind: 'food', cost: { meat: 1, berry: 2, salt: 1 }, role: 'RESTORES 55 HUNGER, WARMS YOU', fx: { eat: 55, warm: 20 } },
  { id: 'salted',  name: 'SALTED MEAT',  cat: 'KITCHEN', use: 'AT A FIRE', kind: 'food', cost: { meat: 1, salt: 1 }, role: 'KEEPS ALL WATCH, RESTORES 40', fx: { eat: 40 } },
  { id: 'waybread', name: 'WAYBREAD',    cat: 'KITCHEN', use: 'AT A FIRE', kind: 'food', cost: { berry: 2, fibre: 1 }, role: 'LIGHT FOOD FOR THE LONG LAP', fx: { eat: 22 } },
  { id: 'dried',   name: 'DRIED MEAT',   cat: 'KITCHEN', use: 'AT THE DRYING RACK', kind: 'food', cost: { meat: 1 }, role: 'RESTORES 26, NEVER SPOILS', fx: { eat: 26 } },
  { id: 'bandage', name: 'FIBRE BANDAGE', cat: 'KITCHEN', use: 'IN THE HAND', kind: 'care', cost: { fibre: 2 }, role: 'MENDS 25 HEALTH', fx: { heal: 25 } },
  { id: 'poultice', name: 'MOSS POULTICE', cat: 'KITCHEN', use: 'IN THE HAND', kind: 'care', cost: { moss: 2, berry: 1 }, role: 'MENDS 45 HEALTH, SLOWLY', fx: { heal: 45 } },
  { id: 'saltpack', name: 'SALT PACK',   cat: 'KITCHEN', use: 'IN THE HAND', kind: 'care', cost: { salt: 1, fibre: 1 }, role: 'STOPS A WRAITH’S CHILL, +WARMTH', fx: { heal: 12, warm: 30 } },
  // RIM & CAMP — walls and camp structures placed on the ring
  { id: 'palisade', name: 'PALISADE',    cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 3 }, role: 'HOUNDS MUST STOP AND CLAW', fx: { hp: 60, wall: 1 } },
  { id: 'stonewall', name: 'STONE WALL', cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { stone: 6 }, role: 'ONLY A LORD STEPS OVER THIS', fx: { hp: 160, wall: 1 } },
  { id: 'thornrow', name: 'THORN ROW',   cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { fibre: 2, flint: 1 }, role: 'ANSWERS THE CANDLE-EATER', fx: { hp: 30, thorn: 6 } },
  { id: 'leanto',  name: 'LEAN-TO',      cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 3, fibre: 2 }, role: 'REST HERE: HEALTH AND WARMTH RETURN', fx: { rest: 1 } },
  { id: 'perch',   name: 'WATCH PERCH',  cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 4, stone: 1 }, role: 'SEE THE NIGHT EDGE FROM FAR OFF', fx: { sight: 1 } },
  { id: 'bellpost', name: 'BELL POST',   cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 2, shell: 3 }, role: 'RINGS BEFORE THE DARK ARRIVES', fx: { bell: 1 } },
  { id: 'chest',   name: 'STORE CHEST',  cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 4 }, role: 'CAMP KEEPS WHAT YOUR PACK CANNOT', fx: { store: 1 } },
  { id: 'cache',   name: 'WAY CACHE',    cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 2, stone: 1 }, role: 'A STASH FOR THE FAR SIDE OF THE RING', fx: { store: 1 } },
  { id: 'rack',    name: 'DRYING RACK',  cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 2, fibre: 1 }, role: 'UNLOCKS DRIED MEAT', fx: { station: 'rack' } },
  { id: 'garden',  name: 'GARDEN BED',   cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 2, berry: 2 }, role: 'BERRIES RETURN EVERY DAWN', fx: { garden: 1 } },
  { id: 'snare',   name: 'SNARE LINE',   cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { sinew: 2, wood: 1 }, role: 'CATCHES RATS AND CRABS BY ITSELF', fx: { snare: 1 } },
  { id: 'roof',    name: 'RAIN ROOF',    cat: 'RIM & CAMP', use: 'PLACED ON THE RIM', kind: 'structure', cost: { wood: 3, hide: 1 }, role: 'FIRES UNDER IT IGNORE THE RAIN', fx: { roof: 1 } },
  // STATIONS — the bench, the kiln, the forge, and what they make
  { id: 'bench',   name: 'MAKER’S BENCH', cat: 'STATIONS', use: 'PLACED ON THE RIM', kind: 'station', cost: { wood: 3, stone: 1 }, role: 'UNLOCKS BENCH WORK', fx: { station: 'bench' } },
  { id: 'kiln',    name: 'KILN',         cat: 'STATIONS', use: 'PLACED ON THE RIM', kind: 'station', cost: { stone: 6, clay: 2 }, role: 'FIRES BRICK, GLASS AND CHARCOAL', fx: { station: 'kiln' } },
  { id: 'forge',   name: 'FORGE',        cat: 'STATIONS', use: 'PLACED ON THE RIM', kind: 'station', cost: { brick: 4, stone: 4, ore: 2 }, role: 'SMELTS CINDER IRON', fx: { station: 'forge' } },
  { id: 'brick',   name: 'BRICK',        cat: 'STATIONS', use: 'AT THE KILN', kind: 'process', cost: { clay: 2 }, role: 'FIRED CLAY FOR WALLS AND FORGES', fx: { gives: 'brick' } },
  { id: 'glass',   name: 'GLASS',        cat: 'STATIONS', use: 'AT THE KILN', kind: 'process', cost: { sand: 2 }, role: 'FOR LANTERNS, LENSES AND THE LAMP', fx: { gives: 'glass' } },
  { id: 'iron',    name: 'CINDER IRON',  cat: 'STATIONS', use: 'AT THE FORGE', kind: 'process', cost: { ore: 2, charcoal: 1 }, role: 'THE CINDER TIER OF EVERY TOOL', fx: { gives: 'iron' } },
  { id: 'charcoal', name: 'CHARCOAL',    cat: 'STATIONS', use: 'AT THE KILN', kind: 'process', cost: { wood: 2 }, role: 'HOT FUEL FOR BRAZIERS AND FORGES', fx: { gives: 'charcoal' } },
  // GEAR — worn things
  { id: 'coat',    name: 'HIDE COAT',    cat: 'GEAR', use: 'WORN', kind: 'gear', cost: { hide: 3, sinew: 1 }, role: 'WARMTH FALLS HALF AS FAST', fx: { coat: 1 } },
  { id: 'cloak',   name: 'FEATHER CLOAK', cat: 'GEAR', use: 'WORN', kind: 'gear', cost: { feather: 4, fibre: 2 }, role: 'RUN QUIET: HUNTERS NOTICE YOU LATE', fx: { cloak: 1 } },
  { id: 'boots',   name: 'SINEW BOOTS',  cat: 'GEAR', use: 'WORN', kind: 'gear', cost: { sinew: 2, hide: 1 }, role: '+5 TO YOUR RUN, PRINTED AND TRUE', fx: { boots: 1 } },
  { id: 'satchel', name: 'WIDE SATCHEL', cat: 'GEAR', use: 'WORN', kind: 'gear', cost: { hide: 2, fibre: 2 }, role: 'STACKS GROW HALF AGAIN AS DEEP', fx: { satchel: 1 } },
];
export const RECIPE = Object.fromEntries(RECIPES.map(r => [r.id, r]));
export const STRUCTURES = RECIPES.filter(r => r.kind === 'structure' || r.kind === 'station');

// ---------------------------------------------------------------- creatures
// when: day | night | dusk. fears: light radius stops it. label: the live tag line.
export const CREATURES = [
  { id: 'crab',    name: 'SHORE CRAB',   when: 'day',   speed: 8,  hp: 10, dmg: 0,  fears: false, label: 'PINCHES ONLY IF CORNERED', drops: { meat: 1, shell: 1 }, col: '#c8553d', size: 12 },
  { id: 'gull',    name: 'SKY GULL',     when: 'day',   speed: 22, hp: 6,  dmg: 0,  fears: false, label: 'STEALS NOTHING. THIS TIME', drops: { feather: 2 }, col: '#dfe6ea', size: 11 },
  { id: 'rat',     name: 'PALM RAT',     when: 'day',   speed: 26, hp: 8,  dmg: 2,  fears: false, label: 'FAST, TASTY, UNASHAMED', drops: { meat: 1, sinew: 1 }, col: '#8a6f4d', size: 10 },
  { id: 'boar',    name: 'FERAL BOAR',   when: 'day',   speed: 40, hp: 34, dmg: 9,  fears: false, label: 'CHARGES WHAT IT CAN SEE', drops: { meat: 2, hide: 1 }, col: '#6e4f35', size: 18 },
  { id: 'tortoise', name: 'MOSS TORTOISE', when: 'day', speed: 5,  hp: 40, dmg: 0,  fears: false, label: 'OLDER THAN THE LIGHT STATION', drops: { shell: 2 }, col: '#5f7d4f', size: 17 },
  { id: 'bat',     name: 'CAVE BAT',     when: 'dusk',  speed: 48, hp: 6,  dmg: 3,  fears: true,  label: 'FEARS LIGHT, LOVES CAVES', drops: { sinew: 1 }, col: '#4a4458', size: 10 },
  { id: 'stag',    name: 'PALE STAG',    when: 'day',   speed: 55, hp: 18, dmg: 0,  fears: false, label: 'OUTRUNS YOU. BARELY MATTERS', drops: { meat: 2, hide: 1, bone: 1 }, col: '#cfc4a5', size: 20 },
  { id: 'thornback', name: 'THORNBACK',  when: 'dusk',  speed: 34, hp: 26, dmg: 8,  fears: false, label: 'ITS BACK ANSWERS YOUR SPEAR', drops: { hide: 1, bone: 1 }, col: '#54683c', size: 16 },
  { id: 'ashmoth', name: 'ASHMOTH',      when: 'night', speed: 30, hp: 6,  dmg: 2,  fears: false, label: 'COMES TO ANY LIGHT', drops: { feather: 1 }, col: '#b8b0c8', size: 9 },
  { id: 'umbraling', name: 'UMBRALING',  when: 'night', speed: 46, hp: 16, dmg: 7,  fears: true,  label: 'FEARS LIGHT', drops: { bone: 1 }, col: '#2c2733', size: 13 },
  { id: 'hound',   name: 'GLOOMHOUND',   when: 'night', speed: 54, hp: 24, dmg: 11, fears: true,  label: 'FEARS LIGHT', drops: { hide: 1, sinew: 1 }, col: '#23202b', size: 16 },
  { id: 'wisp',    name: 'WISP',         when: 'night', speed: 38, hp: 10, dmg: 4,  fears: true,  label: 'DRINKS YOUR WARMTH', drops: { moss: 1 }, col: '#7fe3d0', size: 11 },
  { id: 'drowner', name: 'DROWNER',      when: 'night', speed: 50, hp: 30, dmg: 12, fears: true,  label: 'FEARS LIGHT, WALKS THE SHORE', drops: { shell: 1, bone: 2 }, col: '#31424e', size: 18 },
  { id: 'wraith',  name: 'SPIRE WRAITH', when: 'night', speed: 58, hp: 36, dmg: 14, fears: true,  label: 'FEARS LIGHT, ALMOST AS FAST AS YOU', drops: { glass: 1 }, col: '#a8c8e8', size: 17 },
];
export const CREATURE = Object.fromEntries(CREATURES.map(c => [c.id, c]));

// ---------------------------------------------------------------- nights & lords
export const NIGHTS = [
  { n: 1,  hunters: 2,  mix: 'UMBRALINGS ONLY' },
  { n: 2,  hunters: 3,  mix: 'UMBRALINGS, ONE HOUND' },
  { n: 3,  hunters: 4,  mix: 'A LORD WALKS', lord: 'candleeater' },
  { n: 4,  hunters: 5,  mix: 'HOUNDS IN PAIRS' },
  { n: 5,  hunters: 6,  mix: 'WISPS DRINK THE FIRELIGHT' },
  { n: 6,  hunters: 8,  mix: 'A LORD WALKS THE SHORE', lord: 'talldrowner' },
  { n: 7,  hunters: 9,  mix: 'THE FIRST WRAITHS' },
  { n: 8,  hunters: 10, mix: 'HOUNDS AND WRAITHS' },
  { n: 9,  hunters: 12, mix: 'A LORD SINGS', lord: 'hollowchoir' },
  { n: 10, hunters: 13, mix: 'NO GAPS IN THE DARK' },
  { n: 11, hunters: 15, mix: 'EVERYTHING HUNTS' },
  { n: 12, hunters: 18, mix: 'THE LAST LORD', lord: 'unkindled' },
];
export const LORDS = {
  candleeater: { name: 'THE CANDLE-EATER', night: 3, keepsake: 'WAXEN HEART', answer: 'A FALSE DAWN, OR A THORN ROW',
    col: '#e8c93c', size: 34, hp: 90, speed: 13,
    moves: ['WALK TO THE BRIGHTEST LIGHT', 'SNIFF THE WALLS', 'EAT THE FIRE', 'LEAVE AT DAWN'] },
  talldrowner: { name: 'THE TALL DROWNER', night: 6, keepsake: 'TIDE PEARL', answer: 'A BELL POST, OR A FALSE DAWN',
    col: '#5fb8c9', size: 40, hp: 130, speed: 14,
    moves: ['RISE FROM THE SHORE', 'WALK TO THE BRIGHTEST LIGHT', 'STEP OVER THE WALL', 'DOUSE THE FIRE', 'LEAVE AT DAWN'] },
  hollowchoir: { name: 'THE HOLLOW CHOIR', night: 9, keepsake: 'CHOIR BONE', answer: 'A SUNLENS, OR A ROOFED HEARTH',
    col: '#b48ce8', size: 38, hp: 170, speed: 15,
    moves: ['SING THE HOUNDS IN', 'WALK TO THE BRIGHTEST LIGHT', 'STEP OVER THE WALL', 'SNUFF THE FIRE', 'LEAVE AT DAWN'] },
  unkindled: { name: 'THE UNKINDLED', night: 12, keepsake: 'THE FIRST SPARK', answer: 'LIGHT THE BEACON, OR OUTRUN THE DARK',
    col: '#f2f2f2', size: 46, hp: 240, speed: 16,
    moves: ['COME DOWN FROM THE SPIRE', 'WALK TO THE BRIGHTEST LIGHT', 'STEP OVER EVERY WALL', 'TAKE THE FIRE APART', 'LEAVE AT DAWN'] },
};

// ---------------------------------------------------------------- beacon
export const BEACON_STAGES = [
  { name: 'FOUNDATION', cost: { stone: 6 } },
  { name: 'MAST',       cost: { wood: 6, iron: 1 } },
  { name: 'LAMP ROOM',  cost: { glass: 3, brick: 2 } },
  { name: 'THE LENS',   cost: { glass: 4, moss: 2 } },
  { name: 'FIRST LIGHT', cost: { oil: 2, charcoal: 2 } },
];

// ---------------------------------------------------------------- feats
export const FEATS = [
  ['firstcut', 'FIRST CUT', 'Gather anything at all'], ['fullhands', 'FULL HANDS', 'Carry 10 kinds at once'],
  ['firstflame', 'FIRST FLAME', 'Light your first fire'], ['feddark', 'FED THE DARK', 'Feed a fire at night'],
  ['wallwright', 'WALLWRIGHT', 'Place your first wall'], ['stonemason', 'STONEMASON', 'Place a stone wall'],
  ['thornsetter', 'THORNSETTER', 'Place a thorn row'], ['campchef', 'CAMP CHEF', 'Cook 5 meals'],
  ['smokekeeper', 'SMOKEKEEPER', 'Make charcoal'], ['hunter', 'HUNTER', 'Turn back 5 creatures'],
  ['slayer', 'SLAYER', 'Turn back 20 creatures'], ['untouched', 'UNTOUCHED', 'Hold a night, take no hurt'],
  ['outrunner', 'OUTRUNNER', 'Outrun the night clean out of it'], ['nightwalker', 'NIGHTWALKER', 'Spend a whole night from camp'],
  ['firekeeper', 'FIREKEEPER', 'Feed a fire with under 10 s left'], ['lordanswered', 'LORD ANSWERED', 'A lord leaves, its answer built'],
  ['lordoutwalked', 'LORD OUTWALKED', 'Outwalk a lord till dawn'], ['mastup', 'MAST UP', 'Raise the beacon mast'],
  ['lamphung', 'LAMP HUNG', 'Build the lamp room'], ['lensset', 'LENS SET', 'Set the lens'],
  ['firstlight', 'FIRST LIGHT', 'Light the beacon'], ['twelveheld', 'TWELVE HELD', 'Survive the twelfth night'],
  ['rainproof', 'RAINPROOF', 'Hold a night in the rain'], ['glassblower', 'GLASSBLOWER', 'Make glass at the kiln'],
  ['ironhand', 'IRONHAND', 'Smelt cinder iron'], ['boonbound', 'BOONBOUND', 'Hold 6 dawn boons'],
  ['longlap', 'THE LONG LAP', 'Run the whole ring in one go'], ['saltborn', 'SALT OF THE SHORE', 'Gather salt from the pans'],
];

// ---------------------------------------------------------------- boons
// code, name, one-line effect. Effects are read by world.mjs through flags.
export const BOONS = [
  ['WK', 'WARM KITCHEN', 'Cooked food restores a quarter more'], ['HL', 'HARD LABOUR', 'Gathering brings +1 of the base stuff'],
  ['FT', 'FAST FEET', '+6 to your run, printed and true'], ['EM', 'EMBER SKIN', 'Warmth drains a third slower'],
  ['IR', 'IRON GUT', 'Hunger drains a quarter slower'], ['NL', 'NIGHT LORE', 'Labels name a hunter’s hurt and health'],
  ['FW', 'FIREWICK', 'Every fire burns a quarter longer'], ['SW', 'SWIFT HANDS', 'Your swing comes back sooner'],
  ['TH', 'THORN BLOOM', 'Thorn rows bite twice as deep'], ['GL', 'GLASS EYE', 'The night edge shows from farther off'],
  ['BR', 'BRIGHT BLOOD', 'Health returns slowly near a lit fire'], ['LN', 'LONG NIGHT', 'The dark walks 1 pace slower'],
  ['ST', 'STOUT HEART', '+20 to your most health'], ['PB', 'PACK BEAST', 'Stacks grow half again as deep'],
  ['MW', 'MOTH WARD', 'Ashmoths keep their distance'], ['TR', 'TRAIL SENSE', 'Gathering places glow through the dusk'],
  ['VK', 'VIGIL', 'No warmth lost while you stand still'], ['HT', 'HOT TEA HABIT', 'Stew warms you twice over'],
  ['DP', 'DAWN’S PROMISE', 'Each dawn mends 10 health'], ['WN', 'WIND NOSE', 'The bell posts ring 10 s earlier'],
  ['DG', 'DEEP POCKETS', 'Your first stack of anything is free of weight'], ['SL', 'SECOND LIGHT', 'Torches burn twice as long'],
];
export const BOON = Object.fromEntries(BOONS.map(b => [b[0], b]));

// ---------------------------------------------------------------- gather nodes
// kind: [display name, biome indexes it grows in, yields, seconds to work, tool bonus tag]
export const NODES = [
  ['palm', 'PALM', [0, 1, 7], { wood: 2, fibre: 1 }, 'gather'], ['deadwood', 'DEADWOOD', [1, 3, 7], { wood: 2 }, 'gather'],
  ['flints', 'FLINT SCATTER', [0, 4, 7], { flint: 2 }, 'gather'], ['boulder', 'BOULDER', [0, 4, 5], { stone: 3 }, 'mine'],
  ['shellbank', 'SHELLBANK', [0, 5, 7], { shell: 2, sand: 1 }, 'gather'], ['berrybush', 'BERRY BUSH', [1, 3, 6], { berry: 3 }, 'gather'],
  ['mosspatch', 'LAMPMOSS PATCH', [2, 6], { moss: 2 }, 'gather'], ['resinpine', 'RESIN PINE', [3], { wood: 1, resin: 2 }, 'gather'],
  ['claypit', 'CLAY PIT', [2, 6], { clay: 3 }, 'mine'], ['saltpan', 'SALT PAN', [4, 7], { salt: 2 }, 'gather'],
  ['bonepile', 'OLD BONES', [2, 4], { bone: 2 }, 'gather'], ['nest', 'GULL NEST', [5], { feather: 3 }, 'gather'],
  ['orevein', 'CINDER ORE VEIN', [4], { ore: 2 }, 'mine'], ['oilseep', 'OIL SEEP', [6], { oil: 1 }, 'gather'],
  ['crabrock', 'CRAB ROCK', [0, 7], { shell: 1, meat: 1 }, 'gather'], ['charlog', 'BURNT LOG', [2, 4], { charcoal: 1, wood: 1 }, 'gather'],
];
export const MANIFEST = () =>
  `12 NIGHTS · 4 NIGHT LORDS · ${CREATURES.length} CREATURES · ${RECIPES.length} RECIPES · ${STRUCTURES.length} STRUCTURES · ${MAT_IDS.length} MATERIALS · ${FEATS.length} FEATS · ${BOONS.length} BOONS · ${BIOMES.length} BIOMES · 4 WEATHERS`;
