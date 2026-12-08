// The ball: dribble stickiness, rolling friction (heavier in mud), the shot arc (z/vz under
// gravity — "a shot that rises"), bounces off the touchlines and goal posts, and pickup by
// the nearest player. Goal-line crossing is NOT bounced here: the ball may cross inside the
// goal mouth and match.js detects the goal.
import { CONFIG } from './config.js';
import { PITCH } from './pitch.js';
import { isInMud } from './mud.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    vx: 0,
    vy: 0,
    /** Height above the pitch (px) and vertical speed — the shot arc. */
    z: 0,
    vz: 0,
    owner: null,
    /** Seconds until anyone may pick the ball up again (after a kick/pass). */
    freeT: 0,
    lastOwnerId: null,
    lastTeam: null,
    lastKickerId: null,
  };
}

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > CONFIG.BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * CONFIG.BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * CONFIG.BALL.maxSpeed;
  }
}

/**
 * Kick the ball from `player` toward (tx, ty). `power` is px/s; `opts.arc` is the initial
 * upward speed (the rising arc); `opts.shot` counts it as a shot for the stats. The ball
 * becomes free and cannot be picked up again for a moment, so a pass actually travels.
 * Used by the AI and by the rising-shot / pass-chain modules for the human player.
 */
export function kickBall(world, player, tx, ty, power, opts = {}) {
  const ball = world.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * power;
  ball.vy = (dy / dist) * power;
  ball.vz = opts.arc || 0;
  ball.z = Math.max(ball.z, 0);
  ball.owner = null;
  ball.freeT = CONFIG.BALL.freeTime;
  ball.lastKickerId = player.id;
  ball.lastTeam = player.team;
  player.hasBall = false;
  if (opts.shot) world.stats.shots[player.team] += 1;
  clampSpeed(ball);
  return ball;
}

function setOwner(world, player) {
  const ball = world.ball;
  for (const p of world.players) p.hasBall = false;
  player.hasBall = true;
  ball.owner = player;
  ball.lastOwnerId = player.id;
  ball.lastTeam = player.team;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
}

function bounceOffPost(ball, post) {
  const dx = ball.x - post.x;
  const dy = ball.y - post.y;
  const dist = Math.hypot(dx, dy);
  const min = CONFIG.BALL.radius + CONFIG.GOAL.postRadius;
  if (dist === 0 || dist >= min) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    ball.vx *= CONFIG.BALL.postBounce;
    ball.vy *= CONFIG.BALL.postBounce;
  }
  ball.x = post.x + nx * min;
  ball.y = post.y + ny * min;
}

export function updateBall(world, dt) {
  const ball = world.ball;
  if (ball.freeT > 0) ball.freeT -= dt;

  const owner = ball.owner;
  if (owner) {
    // Dribble: the ball rides just ahead of its owner, in the direction they move
    // (or toward the goal they attack when standing still).
    let dx = owner.vx;
    let dy = owner.vy;
    if (Math.hypot(dx, dy) < 1) {
      dx = owner.team === 'home' ? 1 : -1;
      dy = 0;
    }
    const len = Math.hypot(dx, dy);
    ball.x = owner.x + (dx / len) * (CONFIG.PLAYER.radius + 6);
    ball.y = owner.y + (dy / len) * (CONFIG.PLAYER.radius + 6);
    ball.z = 0;
    ball.vz = 0;
    return;
  }

  // Free ball: roll, friction (heavier in mud), and the vertical arc.
  const inMud = isInMud(world, ball.x, ball.y);
  const friction = ball.z > 0 ? CONFIG.BALL.airFriction : inMud ? CONFIG.MUD.ballFriction : CONFIG.BALL.friction;
  const damp = Math.exp(-friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (Math.hypot(ball.vx, ball.vy) < CONFIG.BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= CONFIG.BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Goal posts.
  for (const post of PITCH.posts.home) bounceOffPost(ball, post);
  for (const post of PITCH.posts.away) bounceOffPost(ball, post);

  // Touchlines: bounce back, except through the goal mouth (a goal, not a bounce).
  const r = CONFIG.BALL.radius;
  if (ball.y < PITCH.y + r) {
    ball.y = PITCH.y + r;
    ball.vy = Math.abs(ball.vy) * CONFIG.BALL.bounce;
  } else if (ball.y > PITCH.bottom - r) {
    ball.y = PITCH.bottom - r;
    ball.vy = -Math.abs(ball.vy) * CONFIG.BALL.bounce;
  }
  if (ball.x < PITCH.x + r) {
    if (!PITCH.inGoalMouth('home', ball.y)) {
      ball.x = PITCH.x + r;
      ball.vx = Math.abs(ball.vx) * CONFIG.BALL.bounce;
    }
  } else if (ball.x > PITCH.right - r) {
    if (!PITCH.inGoalMouth('away', ball.y)) {
      ball.x = PITCH.right - r;
      ball.vx = -Math.abs(ball.vx) * CONFIG.BALL.bounce;
    }
  }

  // Pickup: the nearest player within reach takes a loose, low ball.
  if (ball.freeT <= 0 && ball.z < 26) {
    let best = null;
    let bestDist = CONFIG.PLAYER.pickupRadius;
    for (const p of world.players) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (best) setOwner(world, best);
  }
}
