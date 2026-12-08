// Stamina: sprinting drains it (twice as fast in mud), resting regenerates it. The numbers
// live in CONFIG.STAMINA; this module is the only place that mutates p.stamina.
// Difficulty tuning (config.js DIFFICULTY, via difficultyOf): the mud stamina multiplier
// comes from the level (mudStamina), and the human player's sprint drain is scaled by
// staminaDrain. PRO matches the old numbers exactly (mud 2x, drain 1x).
import { CONFIG, difficultyOf } from './config.js';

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

/**
 * Sprint cost for `dt` seconds. Mud multiplies the cost by the difficulty's mudStamina
 * (PRO 2x, as before); when `isHuman` is true the human player's drain is additionally
 * scaled by the difficulty's staminaDrain. AI sprinters pass no `world`/human flag and
 * keep the PRO mud cost. `world` may be omitted → PRO baseline.
 */
export function sprintCost(dt, inMud, world, isHuman = false) {
  const diff = difficultyOf(world);
  const drain = STAMINA.sprintDrain * (inMud ? diff.mudStamina : 1) * (isHuman ? diff.staminaDrain : 1);
  return drain * dt;
}
