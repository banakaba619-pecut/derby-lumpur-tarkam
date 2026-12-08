// rising-shot.js — mekanik tembakan charge + Rising Shot.
// Satu tugas: Spasi ditahan = charge 0-1; bila rantai 5 umpan sudah terisi
// (world.passChain.risingReady), tembakan dilepas sebagai Rising Shot:
// lebih cepat + arc naik (vz besar) menembus hujan. Setelah dipakai,
// risingReady mati dan rantai direset. Tendangan dieksekusi lewat
// kickBall (ball.js) supaya bola benar-benar lepas, punya freeT, dan
// tercatat sebagai tembakan + penendang terakhir.
import { kickBall } from './ball.js';
import { resetChain } from './pass-chain.js';
import { onEvent } from './commentary.js';

/** Waktu tahan Spasi untuk charge penuh (detik). */
const CHARGE_TIME = 0.9;
/** Kecepatan bola Rising Shot (px/detik) — di bawah maxSpeed 980. */
const RISING_SPEED = 860;
/** Arc Rising Shot (kecepatan vertikal awal) — "a shot that rises". */
const RISING_ARC = 430;
/** Kecepatan dasar tembakan biasa (px/detik). */
const NORMAL_SPEED = 640;
const GOAL_X = { home: 1210, away: 70 };
const GOAL_Y = 360;

function ballOwner(world) {
  return world && world.ball ? world.ball.owner : null;
}

/**
 * Dipanggil tiap frame: isi charge selama Spasi ditahan oleh pembawa bola,
 * kosongkan dengan cepat bila dilepas.
 * @returns {number} charge saat ini 0-1
 */
export function chargeShot(world, dt) {
  if (!world) return 0;
  if (typeof world.shotCharge !== 'number') world.shotCharge = 0;
  const owner = ballOwner(world);
  const charging =
    world.phase === 'play' &&
    world.input && world.input.shoot &&
    owner && owner.team === 'home';
  if (charging) {
    world.shotCharge = Math.min(1, world.shotCharge + dt / CHARGE_TIME);
  } else {
    world.shotCharge = Math.max(0, world.shotCharge - dt * 3);
  }
  return world.shotCharge;
}

/**
 * Tembakan biasa (bukan rising): kecepatan + arc naik bersama charge.
 * @returns {boolean} true bila tembakan dilepas
 */
export function shootBall(world, player, power) {
  if (!world || !world.ball || !player) return false;
  const p = typeof power === 'number' ? power : 0.5;
  const goalX = GOAL_X[player.team];
  const goalY = GOAL_Y + (world.rng ? (world.rng() - 0.5) * 70 : 0);
  kickBall(world, player, goalX, goalY, NORMAL_SPEED * (0.55 + 0.45 * p), {
    arc: 60 + 180 * p,
    shot: true,
  });
  world.shotCharge = 0;
  return true;
}

/**
 * Rising Shot: hanya bila risingReady. Lebih cepat + arc naik, lalu
 * risingReady=false dan rantai direset.
 * @returns {boolean} true bila Rising Shot dilepas
 */
export function doRisingShot(world, player) {
  if (!world || !world.ball || !world.passChain || !world.passChain.risingReady) return false;
  const p = player || ballOwner(world);
  if (!p || ballOwner(world) !== p) return false;
  const goalX = GOAL_X[p.team];
  // Bidik sudut gawang: atas bila charge penuh, tengah bila setengah.
  const goalY = GOAL_Y + (p.team === 'home' ? -38 : 38) * (world.shotCharge > 0.6 ? 1 : 0.4);
  kickBall(world, p, goalX, goalY, RISING_SPEED, { arc: RISING_ARC, shot: true });
  world.passChain.risingReady = false;
  resetChain(world);
  world.shotCharge = 0;
  onEvent(world, { type: 'rising', player: p });
  return true;
}
