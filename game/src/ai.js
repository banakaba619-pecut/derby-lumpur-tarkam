// AI: home teammates hold the 1-2-1 shape, drift toward the ball and open triangle lanes;
// away players press the carrier, win the ball and shoot when close to goal; both keepers
// track the ball and dive to save. The human-controlled player (see players.js) is skipped.
import { CONFIG, difficultyOf } from './config.js';
import { PITCH } from './pitch.js';
import { getActivePlayer } from './players.js';
import { kickBall } from './ball.js';
import { drainStamina, sprintCost } from './stamina.js';
import { isInMud } from './mud.js';

function clampToPitch(p) {
  const r = CONFIG.PLAYER.radius;
  p.x = Math.min(PITCH.right - r, Math.max(PITCH.x + r, p.x));
  p.y = Math.min(PITCH.bottom - r, Math.max(PITCH.y + r, p.y));
}

/** Steer `p` toward (tx, ty) at a fraction of its speed; mud slows it, sprint costs stamina. */
function moveToward(world, p, tx, ty, speedMul, dt, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  let speed = p.speed * speedMul;
  if (isInMud(world, p.x, p.y)) speed *= difficultyOf(world).mudPlayerSlow;
  if (p.stamina < CONFIG.STAMINA.lowThreshold) speed *= CONFIG.STAMINA.exhaustedMultiplier;
  const wantSprint = sprint && p.stamina > 0;
  if (wantSprint) speed *= CONFIG.PLAYER.sprintMultiplier;
  p.vx = (dx / dist) * speed;
  p.vy = (dy / dist) * speed;
  p.sprinting = wantSprint;
  if (wantSprint) world.stats.staminaUsed += drainStamina(p, sprintCost(dt, isInMud(world, p.x, p.y), world));
}

/** Where this player stands when the team has no ball: anchor shifted toward the ball. */
function anchorTarget(world, p) {
  const ball = world.ball;
  const shift = CONFIG.AI.anchorShift;
  return {
    x: p.homeX + (ball.x - p.homeX) * shift,
    y: p.homeY + (ball.y - p.homeY) * shift,
  };
}

function nearestTeammate(world, p, excludeBallCarrier) {
  let best = null;
  let bestDist = Infinity;
  for (const q of world.players) {
    if (q.team !== p.team || q === p) continue;
    if (excludeBallCarrier && q.hasBall) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = q;
    }
  }
  return best;
}

function updateKeeper(world, gk, dt) {
  const ball = world.ball;
  const ownGoal = gk.team === 'home' ? PITCH.goals.home : PITCH.goals.away;
  const lineX = gk.team === 'home' ? PITCH.x + 26 : PITCH.right - 26;
  if (gk.diveT > 0) {
    gk.diveT -= dt;
    if (gk.diveT <= 0) gk.diving = false;
    return;
  }
  // Diving save: a fast ball heading for our goal, close enough to reach.
  // Difficulty tuning applies ONLY to the away keeper (home keeper untouched).
  const diff = difficultyOf(world);
  const keeperMul = gk.team === 'away' ? diff.keeper : 1;
  const towardGoal =
    (gk.team === 'home' && ball.vx < -200) || (gk.team === 'away' && ball.vx > 200);
  const distToBall = Math.hypot(ball.x - gk.x, ball.y - gk.y);
  if (!ball.owner && towardGoal && distToBall < CONFIG.AI.diveRange * keeperMul) {
    const t = Math.abs((lineX - ball.x) / (ball.vx || 1));
    const interceptY = ball.y + ball.vy * Math.min(t, 0.6);
    if (Math.abs(interceptY - ownGoal.cy) < CONFIG.GOAL.width / 2 + 30) {
      gk.diving = true;
      gk.diveT = 0.45;
      const dx = lineX - gk.x;
      const dy = interceptY - gk.y;
      const len = Math.hypot(dx, dy) || 1;
      gk.vx = (dx / len) * CONFIG.AI.diveSpeed * keeperMul;
      gk.vy = (dy / len) * CONFIG.AI.diveSpeed * keeperMul;
      return;
    }
  }
  // Save on contact: parry the ball away from goal.
  if (!ball.owner && distToBall < CONFIG.AI.saveRadius && towardGoal) {
    const away = gk.team === 'home' ? 1 : -1;
    ball.vx = away * (260 + world.rng() * 160);
    ball.vy = (world.rng() - 0.5) * 420;
    ball.vz = 130;
    ball.freeT = 0.3;
    ball.lastTeam = gk.team;
    return;
  }
  // Otherwise shuffle along the goal line, tracking the ball.
  const targetY = Math.min(
    ownGoal.cy + CONFIG.GOAL.width / 2 - 10,
    Math.max(ownGoal.cy - CONFIG.GOAL.width / 2 + 10, ball.y),
  );
  moveToward(world, gk, lineX, targetY, 0.75, dt, false);
}

function updateAway(world, p, dt) {
  const ball = world.ball;
  const carrier = ball.owner;
  // Difficulty tuning, away side only: movement speed, press radii, shot range/power.
  const diff = difficultyOf(world);
  if (carrier && carrier.team === 'away' && carrier === p) {
    // We have the ball: dribble at the home goal, shoot when close, pass when pressed.
    const goal = PITCH.goals.home;
    const distGoal = Math.hypot(goal.cx - p.x, goal.cy - p.y);
    let nearestFoe = Infinity;
    for (const q of world.players) {
      if (q.team !== 'home') continue;
      nearestFoe = Math.min(nearestFoe, Math.hypot(q.x - p.x, q.y - p.y));
    }
    if (distGoal < CONFIG.AI.shootRange * diff.shootRange) {
      const cornerY = goal.cy + (p.y > goal.cy ? -1 : 1) * (CONFIG.GOAL.width / 2 - 18);
      kickBall(world, p, goal.cx - 10, cornerY, (CONFIG.SHOT.power + world.rng() * 120) * diff.awayShot, {
        arc: CONFIG.SHOT.arc,
        shot: true,
      });
      return;
    }
    if (nearestFoe < CONFIG.AI.passUnderPressure) {
      const mate = nearestTeammate(world, p, true);
      if (mate) {
        const d = Math.hypot(mate.x - p.x, mate.y - p.y);
        kickBall(world, p, mate.x, mate.y, CONFIG.SHOT.passPower + d * CONFIG.SHOT.passPowerPerPx, {});
        return;
      }
    }
    moveToward(world, p, goal.cx, goal.cy + (p.y - goal.cy) * 0.4, 0.95 * diff.awaySpeed, dt, distGoal > 420);
    return;
  }
  // No ball: press. The closest away player hunts the carrier, the second closes in too.
  const distBall = Math.hypot(ball.x - p.x, ball.y - p.y);
  let pressRank = 0;
  for (const q of world.players) {
    if (q.team !== 'away' || q.role === 'GK') continue;
    if (Math.hypot(ball.x - q.x, ball.y - q.y) < distBall) pressRank += 1;
  }
  if (pressRank === 0 && distBall < CONFIG.AI.pressRadius * diff.press * 1.6) {
    moveToward(world, p, ball.x, ball.y, 1.0 * diff.awaySpeed, dt, distBall > 130);
  } else if (pressRank === 1 && distBall < CONFIG.AI.secondPressRadius * diff.press) {
    moveToward(world, p, ball.x, ball.y, 0.95 * diff.awaySpeed, dt, false);
  } else {
    const t = anchorTarget(world, p);
    moveToward(world, p, t.x, t.y, 0.7 * diff.awaySpeed, dt, false);
  }
  clampToPitch(p);
}

function updateHomeMate(world, p, dt) {
  const ball = world.ball;
  // Open a triangle lane: drift to the open side of the carrier, ahead of the ball.
  if (ball.owner && ball.owner.team === 'home') {
    const carrier = ball.owner;
    const side = p.y < carrier.y ? -1 : 1;
    const tx = carrier.x + (p.role === 'FW' ? 170 : 90);
    const ty = carrier.y + side * 120;
    const dist = Math.hypot(tx - p.x, ty - p.y);
    if (dist > 26) {
      moveToward(world, p, tx, ty, 0.85, dt, false);
      clampToPitch(p);
      return;
    }
  }
  const t = anchorTarget(world, p);
  moveToward(world, p, t.x, t.y, 0.7, dt, false);
  clampToPitch(p);
}

export function updateAI(world, dt) {
  if (world.phase !== 'play') return;
  const active = getActivePlayer(world);
  for (const p of world.players) {
    if (p === active) continue;
    if (p.sliding) continue;
    if (p.role === 'GK') updateKeeper(world, p, dt);
    else if (p.team === 'away') updateAway(world, p, dt);
    else updateHomeMate(world, p, dt);
  }
}
