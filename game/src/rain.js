// Rain: slanted falling drops (wind) and the ripples they leave in the puddles. Purely
// visual, but seeded: the same seed and step count give the same drops.
import { CONFIG } from './config.js';
import { PITCH } from './pitch.js';

export function createRain(world) {
  const drops = [];
  for (let i = 0; i < CONFIG.RAIN.dropCount; i += 1) {
    const heavy = world.rng() < 0.12; // segelintir streak lebat yang lebih panjang
    drops.push({
      x: world.rng() * CONFIG.W,
      y: world.rng() * CONFIG.H,
      len: heavy ? 22 + world.rng() * 10 : 10 + world.rng() * 10,
      speed: CONFIG.RAIN.speedMin + world.rng() * (CONFIG.RAIN.speedMax - CONFIG.RAIN.speedMin),
      a: 0.28 + world.rng() * 0.45,
      w: heavy ? 2 : 1 + world.rng() * 0.9,
      drift: 0.2 + world.rng() * 0.22,
    });
  }
  world.rain.drops = drops;
  world.rain.ripples = [];
  world.rain.rippleTimer = 0;
  return world.rain;
}

export function updateRain(world, dt) {
  const drops = world.rain.drops;
  for (let i = 0; i < drops.length; i += 1) {
    const d = drops[i];
    d.y += d.speed * dt;
    d.x -= d.speed * (d.drift == null ? CONFIG.RAIN.slant : d.drift) * dt;
    if (d.y > CONFIG.H + 20 || d.x < -20) {
      d.y = -20 - world.rng() * 40;
      d.x = world.rng() * (CONFIG.W + 120);
      d.speed = CONFIG.RAIN.speedMin + world.rng() * (CONFIG.RAIN.speedMax - CONFIG.RAIN.speedMin);
    }
  }
  // Ripples bloom in the puddles on the pitch.
  world.rain.rippleTimer -= dt;
  if (world.rain.rippleTimer <= 0) {
    world.rain.rippleTimer += 1 / CONFIG.RAIN.rippleRate;
    if (world.rain.ripples.length < CONFIG.RAIN.maxRipples) {
      world.rain.ripples.push({
        x: PITCH.x + world.rng() * PITCH.width,
        y: PITCH.y + world.rng() * PITCH.height,
        r: 2,
        alpha: 0.6,
      });
    }
  }
  const ripples = world.rain.ripples;
  for (let i = ripples.length - 1; i >= 0; i -= 1) {
    const r = ripples[i];
    r.r += 26 * dt;
    r.alpha -= 0.55 * dt;
    if (r.alpha <= 0 || r.r > 26) ripples.splice(i, 1);
  }
}
