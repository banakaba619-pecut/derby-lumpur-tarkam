// The human-controlled player: auto-switch to the home player nearest the ball, move them
// with the input direction, sprint (stamina drain, doubled in mud), and slide tackle
// (mud-trail decal + cooldown + steal). All players' positions are integrated here, and
// overlapping players are pushed apart, so the AI only has to set velocities.
import { CONFIG, difficultyOf } from './config.js';
import { PITCH } from './pitch.js';
import { drainStamina, regenStamina, sprintCost } from './stamina.js';
import { isInMud, addSlideTrail } from './mud.js';

/**
 * The home player the human controls this step: nearest to the ball, goalkeeper included
 * only when the ball is inside the home penalty area.
 */
export function getActivePlayer(world) {
  const ball = world.ball;
  const inHomeBox =
    ball.x < PITCH.x + PITCH.boxDepth && Math.abs(ball.y - PITCH.centerY) < PITCH.boxHeight / 2;
  let best = null;
  let bestDist = Infinity;
  for (const p of world.players) {
    if (p.team !== 'home') continue;
    if (p.role === 'GK' && !inHomeBox) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function clampToPitch(p) {
  const r = CONFIG.PLAYER.radius;
  p.x = Math.min(PITCH.right - r, Math.max(PITCH.x + r, p.x));
  p.y = Math.min(PITCH.bottom - r, Math.max(PITCH.y + r, p.y));
}

function separatePlayers(world) {
  const players = world.players;
  const min = CONFIG.PLAYER.radius * 2 - 4;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d >= min) continue;
      const push = (min - d) / 2;
      const nx = dx / d;
      const ny = dy / d;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
}

function tryTackle(world, p, dir) {
  if (p.tackleCd > 0 || p.sliding) return;
  p.tackleCd = CONFIG.PLAYER.tackleCooldown;
  p.sliding = true;
  p.slideT = CONFIG.PLAYER.slideTime;
  const speed = p.speed * CONFIG.PLAYER.slideSpeed;
  p.vx = dir.x * speed;
  p.vy = dir.y * speed;
  addSlideTrail(world, p.x, p.y, Math.atan2(dir.y, dir.x));
  // Steal: a sliding player who reaches the opposing carrier takes the ball.
  const ball = world.ball;
  if (ball.owner && ball.owner.team !== p.team) {
    const d = Math.hypot(ball.owner.x - p.x, ball.owner.y - p.y);
    if (d < CONFIG.PLAYER.tackleRadius + 10) {
      ball.owner.hasBall = false;
      ball.owner = p;
      p.hasBall = true;
      ball.lastOwnerId = p.id;
      ball.lastTeam = p.team;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 0;
      ball.vz = 0;
    }
  }
}

export function updatePlayers(world, dt) {
  const input = world.input;
  const active = getActivePlayer(world);
  world.activePlayerId = active ? active.id : null;

  for (const p of world.players) {
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.slideT > 0) {
      p.slideT -= dt;
      if (p.slideT <= 0) p.sliding = false;
      if (p.sliding) addSlideTrail(world, p.x, p.y, Math.atan2(p.vy, p.vx));
    }
  }

  if (active && world.phase === 'play') {
    const dir = input ? input.direction() : { x: 0, y: 0 };
    const inMud = isInMud(world, active.x, active.y);
    const wantSprint = !!(input && input.sprint) && active.stamina > 0 && !active.sliding;
    active.sprinting = wantSprint && (dir.x !== 0 || dir.y !== 0);
    let speed = active.speed;
    if (active.sprinting) speed *= CONFIG.PLAYER.sprintMultiplier;
    if (inMud) speed *= difficultyOf(world).mudPlayerSlow;
    if (active.stamina < CONFIG.STAMINA.lowThreshold) speed *= CONFIG.STAMINA.exhaustedMultiplier;
    if (active.sliding) {
      // A slide keeps its burst velocity; mud drags it down.
      const damp = Math.exp(-CONFIG.PLAYER.slideFriction * dt);
      active.vx *= damp;
      active.vy *= damp;
    } else {
      active.vx = dir.x * speed;
      active.vy = dir.y * speed;
    }
    if (active.sprinting) {
      world.stats.staminaUsed += drainStamina(active, sprintCost(dt, inMud, world, true));
    } else {
      regenStamina(active, dt);
    }
    if (input && input.tackle) {
      input.tackle = false;
      const tdir = dir.x !== 0 || dir.y !== 0 ? dir : { x: active.team === 'home' ? 1 : -1, y: 0 };
      tryTackle(world, active, tdir);
    }
  }

  // Integrate every player; the AI sets velocities for the rest in updateAI.
  for (const p of world.players) {
    if (p !== active && !p.sprinting) regenStamina(p, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
  }
  separatePlayers(world);
  for (const p of world.players) clampToPitch(p);
}
