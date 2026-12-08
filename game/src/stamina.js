// Stamina: sprinting drains it (twice as fast in mud), resting regenerates it. The numbers
// live in CONFIG.STAMINA; this module is the only place that mutates p.stamina.
import { CONFIG } from './config.js';

export const STAMINA = {
  sprintDrain: CONFIG.STAMINA.sprintDrain,
  mudMultiplier: CONFIG.STAMINA.mudMultiplier,
  regen: CONFIG.STAMINA.regen,
};

/** Remove `amt` stamina (clamped at 0). Returns how much was actually drained. */
export function drainStamina(p, amt) {
  const before = p.stamina;
  p.stamina = Math.max(0, p.stamina - amt);
  const drained = before - p.stamina;
  p.staminaUsed = (p.staminaUsed || 0) + drained;
  return drained;
}

/** Recover stamina over `dt` seconds while the player is not sprinting. */
export function regenStamina(p, dt) {
  if (p.stamina >= 100) return 0;
  const before = p.stamina;
  p.stamina = Math.min(100, p.stamina + STAMINA.regen * dt);
  return p.stamina - before;
}

/** Sprint cost for `dt` seconds, doubled when the player is standing in mud. */
export function sprintCost(dt, inMud) {
  return STAMINA.sprintDrain * (inMud ? STAMINA.mudMultiplier : 1) * dt;
}
