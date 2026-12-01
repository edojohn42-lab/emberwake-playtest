// weather.mjs — the island's four weathers, the forecast, and the scripted day table
// (events, objectives, storms on Days 3 and 6, the longest night on Day 7).

export const WEATHERS = {
  CLEAR: { name: 'CLEAR', icon: '☀', warmth: 0, fireMul: 1, sight: 1 },
  RAIN:  { name: 'RAIN',  icon: '🌧', warmth: -16, fireMul: 0.55, sight: 0.9 },
  STORM: { name: 'STORM', icon: '⛈', warmth: -26, fireMul: 0.34, sight: 0.8 },
  FOG:   { name: 'FOG',   icon: '🌫', warmth: -6, fireMul: 0.9, sight: 0.55 },
};

// Weather per day-phase slot, rolled ahead so the HUD can forecast honestly.
// Days 3 and 6 are storm days by script; fog haunts the pines' mornings.
export function planWeather(rnd, day) {
  if (day === 3 || day === 6) return { day: 'STORM', night: 'STORM' };
  const roll = rnd();
  const dayW = roll < 0.5 ? 'CLEAR' : roll < 0.72 ? 'RAIN' : roll < 0.88 ? 'FOG' : 'CLEAR';
  const roll2 = rnd();
  const nightW = dayW === 'RAIN' && roll2 < 0.4 ? 'STORM' : roll2 < 0.55 ? dayW : roll2 < 0.8 ? 'CLEAR' : 'FOG';
  return { day: dayW, night: nightW };
}

// One scripted event per day, bannered at dawn, with the night's objective line.
export const DAY_SCRIPT = {
  1: { event: 'THE WRECK', banner: 'DAY 1 — THE WRECK', sub: 'The skiff is gone. The island is not.',
       objective: 'Gather wood and stone. Raise a fire before dark — the Hollow fear its light.' },
  2: { event: 'THE CRATE', banner: 'DAY 2 — SOMETHING WASHED ASHORE', sub: 'A supply crate rides the tide, somewhere on the coast.',
       objective: 'Find the washed-up crate on the shore. Tonight the Hollow come closer.' },
  3: { event: 'FIRST STORM', banner: 'DAY 3 — THE FIRST STORM', sub: 'Wind worries every flame. Keep the fires fed and shielded.',
       objective: 'Storm! Fires shrink and gutter. Stay near light and hold the camp.' },
  4: { event: 'BOLD BOARS', banner: 'DAY 4 — THE BOARS GROW BOLD', sub: 'Hunger makes them brave. Watch the flats and grove.',
       objective: 'Boars charge freely today. Tonight the first Brute walks.' },
  5: { event: 'THE TESTING', banner: 'DAY 5 — THEY TEST THE WALLS', sub: 'The Hollow have learned your palisades. They will push them.',
       objective: 'The Hollow test your walls in number. Keep every gap lit.' },
  6: { event: 'THE GREAT STORM', banner: 'DAY 6 — THE GREAT STORM', sub: 'The sea gives up its secret: lamp oil, sealed in the Tidal Caves.',
       objective: 'Ride out the great storm — then fetch the LAMP OIL from the Tidal Caves.' },
  7: { event: 'THE LONGEST NIGHT', banner: 'DAY 7 — THE LONGEST NIGHT', sub: 'Carry the oil to the point. Light the lamp. Hold till dawn.',
       objective: 'LIGHT THE LAMP (F at the lighthouse) and survive beside it. The Ash Wraith comes.' },
};
