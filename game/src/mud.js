// Mud: seeded patches that slow players and the ball, plus the fading slide-tackle trails
// (decals) left behind when a player slides through a patch.
import { CONFIG } from './config.js';
import { createMudPatches } from './pitch.js';

/** Fill world.mud.patches from the world's seeded RNG (fixed for a given seed). */
export function createMud(world) {
  world.mud.patches = createMudPatches(world.rng);
  world.mud.trails = [];
  return world.mud;
}

/** True when the point is inside any mud patch. */
export function isInMud(world, x, y) {
  const patches = world.mud.patches;
  for (let i = 0; i < patches.length; i += 1) {
    const p = patches[i];
    const dx = x - p.x;
    const dy = y - p.y;
    if (dx * dx + dy * dy < p.r * p.r) return true;
  }
  return false;
}

/** Leave a muddy slide trail at (x, y) pointing along `angle`. Capped so it can't grow. */
export function addSlideTrail(world, x, y, angle) {
  const trails = world.mud.trails;
  trails.push({ x, y, angle, alpha: 0.9 });
  if (trails.length > CONFIG.MUD.maxTrails) trails.splice(0, trails.length - CONFIG.MUD.maxTrails);
}

/** Fade trails out; a fully faded trail is removed. */
export function updateMud(world, dt) {
  const trails = world.mud.trails;
  const fade = dt / CONFIG.MUD.trailFade;
  for (let i = trails.length - 1; i >= 0; i -= 1) {
    trails[i].alpha -= fade;
    if (trails[i].alpha <= 0) trails.splice(i, 1);
  }
}
