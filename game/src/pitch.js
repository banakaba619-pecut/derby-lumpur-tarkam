// Pitch geometry: the rectangle, goals, markings, penalty boxes and arcs, plus the seeded
// mud patches and the fictional ad boards around the touchlines. All coordinates are in the
// logical 1280x720 field; home (DESA A) defends the left goal and attacks right.
import { CONFIG } from './config.js';

const { x: PX, y: PY, width: PW, height: PH } = CONFIG.PITCH;
const CX = PX + PW / 2;
const CY = PY + PH / 2;
const GOAL_W = CONFIG.GOAL.width;

export const PITCH = {
  x: PX,
  y: PY,
  width: PW,
  height: PH,
  right: PX + PW,
  bottom: PY + PH,
  centerX: CX,
  centerY: CY,
  centerCircleRadius: 80,
  centerSpot: { x: CX, y: CY },
  /** Penalty box: depth from the goal line, height across the pitch. */
  boxDepth: 150,
  boxHeight: 300,
  /** Six-yard box. */
  sixYardDepth: 62,
  sixYardHeight: 190,
  /** Penalty spot distance from the goal line; arc radius outside the box. */
  penaltySpot: 108,
  arcRadius: 92,
  goals: {
    home: { x: PX, y: CY - GOAL_W / 2, width: GOAL_W, depth: CONFIG.GOAL.depth, cx: PX, cy: CY },
    away: { x: PX + PW, y: CY - GOAL_W / 2, width: GOAL_W, depth: CONFIG.GOAL.depth, cx: PX + PW, cy: CY },
  },
  /** Goal-post positions (the two ends of each goal mouth). */
  posts: {
    home: [
      { x: PX, y: CY - GOAL_W / 2 },
      { x: PX, y: CY + GOAL_W / 2 },
    ],
    away: [
      { x: PX + PW, y: CY - GOAL_W / 2 },
      { x: PX + PW, y: CY + GOAL_W / 2 },
    ],
  },
  /** True when (x, y) is inside the goal mouth of the given side. */
  inGoalMouth(side, y) {
    const goal = this.goals[side];
    return y > goal.y && y < goal.y + goal.width;
  },
};

/** Fictional ad boards along the touchlines (in-world flavour, never real brands). */
export const AD_BOARDS = [
  'WARUNG KOPI MBAK SITI',
  'TOKO KELONTONG',
  'MAKE.FUN CUP',
  'ES TEH MANIS',
  'BAKSO PAK DE',
];

/**
 * Seeded mud patches: fixed for a given seed, scattered over the pitch but kept out of the
 * goal mouths and the centre spot so kickoff is never in a puddle.
 */
export function createMudPatches(rng) {
  const patches = [];
  const count = CONFIG.MUD.patchCount;
  let guard = 0;
  while (patches.length < count && guard < count * 40) {
    guard += 1;
    const r = CONFIG.MUD.minRadius + rng() * (CONFIG.MUD.maxRadius - CONFIG.MUD.minRadius);
    const x = PX + 40 + rng() * (PW - 80);
    const y = PY + 40 + rng() * (PH - 80);
    // Keep the centre spot clear for kickoff.
    if (Math.hypot(x - CX, y - CY) < 110) continue;
    // Keep both goal mouths clear.
    if (x < PX + 90 && Math.abs(y - CY) < GOAL_W / 2 + 40) continue;
    if (x > PX + PW - 90 && Math.abs(y - CY) < GOAL_W / 2 + 40) continue;
    patches.push({ x, y, r });
  }
  return patches;
}
