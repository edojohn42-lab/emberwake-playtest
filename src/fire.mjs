// fire.mjs — the fire system: every flame's fuel, light radius and warmth radius.
// Rain shrinks a fire, storm wind can kill an unshielded one, and the Hollow will
// not cross a lit radius — this module is the single source of truth for "is this
// point inside firelight?", which creatures.mjs obeys.

export const FIRE_KINDS = {
  campfire: { light: 11, warmth: 13, burn: 1.0, shielded: false },
  brazier:  { light: 17, warmth: 18, burn: 0.8, shielded: true },
  lamp:     { light: 30, warmth: 20, burn: 0, shielded: true },   // the lighthouse itself
  torch:    { light: 6.5, warmth: 6, burn: 0, shielded: true },   // carried flame (radius handled by caller)
};

export function makeFire(kind, x, z, fuel) {
  const def = FIRE_KINDS[kind];
  return { kind, x, z, fuel, maxFuel: fuel, light: def.light, warmth: def.warmth, lit: fuel > 0, flick: Math.random() * 9 };
}

// Burn a fire down for dt seconds. weatherMul comes from weather.mjs (rain 0.55,
// storm 0.34 applied to radius, and storm also eats fuel faster if unshielded).
export function burnFire(f, dt, weather, pyro) {
  if (!f.lit) return;
  const def = FIRE_KINDS[f.kind];
  let rate = def.burn * (pyro ? 0.7 : 1);
  if (weather === 'STORM' && !def.shielded) rate *= 1.9;
  if (weather === 'RAIN' && !def.shielded) rate *= 1.35;
  f.fuel -= rate * dt * 0.055;
  if (f.fuel <= 0) { f.fuel = 0; f.lit = false; }
}

// Effective light radius right now (weather squeezes unshielded flames).
export function lightRadius(f, weather) {
  if (!f.lit) return 0;
  const def = FIRE_KINDS[f.kind];
  const mul = def.shielded ? 1 : (weather === 'STORM' ? 0.4 : weather === 'RAIN' ? 0.6 : 1);
  return f.light * mul * (0.35 + 0.65 * Math.min(1, f.fuel / 25 + 0.35));
}

// Is point (x,z) inside any lit radius? extra: [{x,z,r}] for the carried torch.
export function inFirelight(fires, weather, x, z, extra = []) {
  for (const f of fires) {
    const r = lightRadius(f, weather);
    if (r > 0 && Math.hypot(x - f.x, z - f.z) < r) return true;
  }
  for (const e of extra) if (Math.hypot(x - e.x, z - e.z) < e.r) return true;
  return false;
}

// Warmth pull at a point: 0..1 of "standing in good fire warmth".
export function warmthAt(fires, weather, x, z) {
  let best = 0;
  for (const f of fires) {
    if (!f.lit) continue;
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < f.warmth) best = Math.max(best, 1 - d / f.warmth);
  }
  return best;
}
