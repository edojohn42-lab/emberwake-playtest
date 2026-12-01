// creatures.mjs — the island's six creatures: day grazers and the night Hollow.
// The Hollow press toward the keeper after dark but will not cross firelight:
// they halt at a lit radius and circle it, unless a wall stands in the way —
// then Brutes set to breaking it. The Ash Wraith alone scorns a mere torch.

import { groundHeight } from './world.mjs';
import { inFirelight, FIRE_KINDS } from './fire.mjs';
import { blocksAt } from './building.mjs';

export const CREATURES = {
  crab:    { name: 'Shore Crab',    hp: 12, speed: 1.6, dmg: 0,  day: true,  drops: [['crabmeat', 1, 1]], scale: 0.55 },
  boar:    { name: 'Feral Boar',    hp: 42, speed: 3.4, dmg: 11, day: true,  drops: [['boarmeat', 1, 2]], scale: 1.0 },
  gull:    { name: 'Gull',          hp: 8,  speed: 4.4, dmg: 0,  day: true,  drops: [['feathers', 1, 3]], scale: 0.6 },
  stalker: { name: 'Hollow Stalker', hp: 30, speed: 3.1, dmg: 9,  night: true, hollow: true, drops: [], scale: 1.05 },
  brute:   { name: 'Hollow Brute',  hp: 95, speed: 2.2, dmg: 17, night: true, hollow: true, drops: [], scale: 1.6 },
  wraith:  { name: 'Ash Wraith',    hp: 150, speed: 2.9, dmg: 21, night: true, hollow: true, wraith: true, drops: [], scale: 1.35 },
};

let NEXT_ID = 1;
export function makeCreature(kind, x, z) {
  const def = CREATURES[kind];
  return {
    id: NEXT_ID++, kind, x, z, y: groundHeight(x, z), hp: def.hp, maxhp: def.hp,
    heading: Math.random() * 6.28, state: 'wander', wt: 0, atkCd: 0, hitFlash: 0,
    slowT: 0, circleDir: Math.random() < 0.5 ? 1 : -1, fleeT: 0, dead: false, bob: Math.random() * 9,
  };
}

// Day population: crabs on the shore, boars in the flats and grove, gulls anywhere.
export function daySpawns(rnd, day) {
  const out = [];
  const spots = [
    ['crab', 14, 66], ['crab', -16, 70], ['crab', 30, 58], ['crab', -34, 52], ['crab', 66, 20],
    ['boar', -52, 16], ['boar', 44, 30], ['boar', -40, -2], ['gull', 20, 40], ['gull', -20, 20], ['gull', 58, -20],
  ];
  if (day >= 4) { spots.push(['boar', 30, 44], ['boar', -58, 26]); } // Day 4: boars grow bold
  for (const [kind, x, z] of spots) {
    const jx = x + (rnd() - 0.5) * 10, jz = z + (rnd() - 0.5) * 10;
    if (Math.hypot(jx, jz) < 92 && groundHeight(jx, jz) > 0.3) out.push(makeCreature(kind, jx, jz));
  }
  return out;
}

// Night population: the Hollow come down from the pines and the tree line.
export function nightSpawns(rnd, day) {
  const out = [];
  const stalkers = 2 + day + (day >= 5 ? 2 : 0);
  for (let i = 0; i < stalkers; i++) {
    const a = rnd() * 6.28, d = 55 + rnd() * 30;
    const x = Math.cos(a) * d * 0.8 - 6, z = Math.sin(a) * d * 0.8 - 20;
    if (groundHeight(x, z) > 0.2) out.push(makeCreature('stalker', x, z));
  }
  if (day >= 4) out.push(makeCreature('brute', -20 - rnd() * 14, -46 - rnd() * 10));
  if (day >= 6) out.push(makeCreature('brute', 26 + rnd() * 12, -40 - rnd() * 10));
  if (day >= 7) out.push(makeCreature('wraith', -44, -38)); // the Ash Wraith walks to the point
  return out;
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// One tick of creature behaviour. ctx carries everything the AI may touch:
// { player, fires, weather, structures, isNight, day, onAttackPlayer, onAttackStructure, onTurned }
export function updateCreature(c, dt, ctx) {
  const def = CREATURES[c.kind];
  if (c.dead) return;
  c.hitFlash = Math.max(0, c.hitFlash - dt * 5);
  c.atkCd = Math.max(0, c.atkCd - dt);
  const speedMul = c.slowT > 0 ? 0.35 : 1;
  c.slowT = Math.max(0, c.slowT - dt);
  const p = ctx.player;

  if (!def.hollow) {
    // ---- day creatures: graze, flee or charge ----
    if (c.fleeT > 0) {
      c.fleeT -= dt;
      moveToward(c, c.x + Math.cos(c.heading) * 8, c.z + Math.sin(c.heading) * 8, def.speed * 1.5 * speedMul, dt, ctx);
      return;
    }
    const dp = dist(c, p);
    if (c.kind === 'gull' && dp < 7) { c.fleeT = 1.4; c.heading = Math.atan2(c.z - p.z, c.x - p.x); return; }
    if (c.kind === 'crab' && dp < 3.2) { c.fleeT = 0.9; c.heading = Math.atan2(c.z - p.z, c.x - p.x); return; }
    if (c.kind === 'boar') {
      const bold = ctx.day >= 4;
      if (dp < (bold ? 11 : 6.5) && ctx.playerAlive) {
        if (dp > 1.7) moveToward(c, p.x, p.z, def.speed * speedMul, dt, ctx);
        else if (c.atkCd <= 0) { c.atkCd = 1.3; ctx.onAttackPlayer(def.dmg, c); }
        return;
      }
    }
    c.wt -= dt;
    if (c.wt <= 0) { c.wt = 2 + Math.random() * 3; c.heading = Math.random() * 6.28; }
    moveToward(c, c.x + Math.cos(c.heading) * 6, c.z + Math.sin(c.heading) * 6, def.speed * 0.35 * speedMul, dt, ctx);
    return;
  }

  // ---- the Hollow ----
  if (!ctx.isNight) { // dawn burns them back to the pines
    moveToward(c, -8, -70, def.speed * 1.2, dt, ctx);
    if (Math.hypot(c.x + 8, c.z + 70) < 6) c.dead = true;
    return;
  }
  const torchR = (ctx.torchLit && !def.wraith) ? FIRE_KINDS.torch.light * (ctx.nightEyes ? 1.45 : 1) : 0;
  const extras = torchR > 0 ? [{ x: p.x, z: p.z, r: torchR }] : [];
  const lit = (x, z) => inFirelight(ctx.fires, ctx.weather, x, z, extras);
  const dp = dist(c, p);

  // If we are standing in light, get out of it (only wraith endures a brazier's edge).
  if (lit(c.x, c.z)) {
    ctx.onTurned(c);
    c.heading = Math.atan2(c.z - p.z, c.x - p.x);
    moveToward(c, c.x + Math.cos(c.heading) * 10, c.z + Math.sin(c.heading) * 10, def.speed * 1.25, dt, ctx);
    return;
  }
  // Close enough to strike the keeper?
  if (dp < 1.9 && ctx.playerAlive) {
    if (c.atkCd <= 0) { c.atkCd = 1.15; ctx.onAttackPlayer(def.dmg, c); }
    return;
  }
  // A wall between us and the keeper? Brutes and stalkers set to breaking it.
  const aheadX = c.x + Math.cos(Math.atan2(p.z - c.z, p.x - c.x)) * 2.2;
  const aheadZ = c.z + Math.sin(Math.atan2(p.z - c.z, p.x - c.x)) * 2.2;
  const wall = dp < 26 ? blocksAt(ctx.structures, aheadX, aheadZ, false) : null;
  if (wall) {
    if (Math.hypot(wall.x - c.x, wall.z - c.z) > 2.4) moveToward(c, wall.x, wall.z, def.speed * speedMul, dt, ctx);
    else if (c.atkCd <= 0) { c.atkCd = 1.0; ctx.onAttackStructure(wall, def.dmg, c); }
    return;
  }
  // Press toward the keeper, but halt at the edge of his light and circle it.
  const stepX = c.x + Math.cos(Math.atan2(p.z - c.z, p.x - c.x)) * 2.0;
  const stepZ = c.z + Math.sin(Math.atan2(p.z - c.z, p.x - c.x)) * 2.0;
  if (lit(stepX, stepZ) && dp > 2.2) {
    ctx.onTurned(c);
    const ang = Math.atan2(c.z - p.z, c.x - p.x) + c.circleDir * dt * 0.55;
    const rr = Math.max(dp, 6);
    moveToward(c, p.x + Math.cos(ang) * rr, p.z + Math.sin(ang) * rr, def.speed * 0.8 * speedMul, dt, ctx);
    return;
  }
  moveToward(c, p.x, p.z, def.speed * speedMul, dt, ctx);
}

function moveToward(c, tx, tz, speed, dt, ctx) {
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
  if (d < 0.05) return;
  c.heading = Math.atan2(dz, dx);
  const nx = c.x + (dx / d) * speed * dt, nz = c.z + (dz / d) * speed * dt;
  if (Math.hypot(nx, nz) > 100) return;
  if (groundHeight(nx, nz) < -0.4) return; // nothing walks into the sea
  const block = blocksAt(ctx.structures, nx, nz, false);
  if (block && CREATURES[c.kind].hollow) return; // walls stop the Hollow cold
  c.x = nx; c.z = nz; c.y = groundHeight(nx, nz);
}
