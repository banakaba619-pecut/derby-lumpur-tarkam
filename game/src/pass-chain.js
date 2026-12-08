// pass-chain.js — logika rantai umpan + segitiga one-touch + Rising Shot.
// Satu tugas: melacak umpan berurutan tanpa kehilangan bola. 5 umpan berurutan
// mengisi 5 kotak progres dan membuka RISING SHOT (world.passChain.risingReady).
// Kehilangan bola (lawan merebut) mereset hitungan; rekor terbaik tetap disimpan.
import { pushTicker } from './commentary.js';

/** Jumlah umpan berurutan yang membuka Rising Shot. */
export const CHAIN_TARGET = 5;
/** Jeda maksimum antar umpan agar masih dihitung satu sentuhan cepat. */
const ONE_TOUCH_WINDOW = 2.5;
/** Luas segitiga minimum (px^2) agar tiga umpan dihitung membentuk segitiga. */
const TRIANGLE_MIN_AREA = 1500;

function ensureChain(world) {
  if (!world.passChain) {
    world.passChain = { count: 0, best: 0, triangleCount: 0, risingReady: false };
  }
  const pc = world.passChain;
  if (typeof pc.count !== 'number') pc.count = 0;
  if (typeof pc.best !== 'number') pc.best = 0;
  if (typeof pc.triangleCount !== 'number') pc.triangleCount = 0;
  if (typeof pc.risingReady !== 'boolean') pc.risingReady = false;
  if (!Array.isArray(pc.passes)) pc.passes = [];
  if (!world.stats) world.stats = { shots: { home: 0, away: 0 }, possession: { home: 0, away: 0 }, triangles: 0, bestChain: 0, staminaUsed: 0 };
  return pc;
}

function triangleArea(a, b, c) {
  return Math.abs(a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)) / 2;
}

/** Periksa apakah 3 umpan terakhir membentuk segitiga one-touch. */
function checkTriangle(world, now) {
  const pc = world.passChain;
  const recent = pc.passes.slice(-3);
  if (recent.length < 3) return;
  const [p0, p1, p2] = recent;
  // Tiga pengumpan berbeda, berurutan cepat, dan posisinya membentuk segitiga.
  if (p0.fromId === p1.fromId || p1.fromId === p2.fromId || p0.fromId === p2.fromId) return;
  if (p1.t - p0.t > ONE_TOUCH_WINDOW || p2.t - p1.t > ONE_TOUCH_WINDOW) return;
  if (triangleArea(p0, p1, p2) < TRIANGLE_MIN_AREA) return;
  pc.triangleCount += 1;
  world.stats.triangles = pc.triangleCount;
  world.triangle = { a: { x: p0.x, y: p0.y }, b: { x: p1.x, y: p1.y }, c: { x: p2.x, y: p2.y }, t: 1.8 };
  world.triangleFlash = 1.8;
  pushTicker(world, `+TRIANGLE! Segitiga one-touch ke-${pc.triangleCount} — umpan mengalir, ruang terbuka!`);
}

/**
 * Daftarkan satu umpan yang berhasil sampai ke rekan setim.
 * @param {object} world - state match (kontrak world)
 * @param {object} from - pemain pengumpan {id, team, x, y}
 * @param {object} to - pemain penerima {id, team, x, y}
 */
export function registerPass(world, from, to) {
  if (!world || !from || !to) return;
  const pc = ensureChain(world);
  // Umpan dari tim lain setelah rantai berjalan = rantai putus, mulai dari tim baru.
  if (pc.team && from.team !== pc.team && pc.count > 0) resetChain(world);
  pc.team = from.team;
  pc.count += 1;
  if (pc.count > pc.best) {
    pc.best = pc.count;
    world.stats.bestChain = pc.best;
  }
  const now = typeof world.elapsed === 'number' ? world.elapsed : 0;
  pc.passes.push({ x: from.x, y: from.y, t: now, fromId: from.id, toId: to.id });
  if (pc.passes.length > 6) pc.passes.shift();
  checkTriangle(world, now);
  if (pc.count >= CHAIN_TARGET && !pc.risingReady) {
    pc.risingReady = true;
    pushTicker(world, 'RISING SHOT READY! Lima umpan berurutan — tahan SPASI untuk tembakan melengkung naik!');
  } else if (pc.count === CHAIN_TARGET - 1) {
    pushTicker(world, `Umpan keempat mengalir — satu lagi menuju Rising Shot!`);
  }
}

/** Reset hitungan rantai (rekor terbaik + jumlah segitiga tetap). */
export function resetChain(world) {
  if (!world) return;
  const pc = ensureChain(world);
  pc.count = 0;
  pc.risingReady = false;
  pc.team = null;
  pc.passes = [];
}

/**
 * Dipanggil tiap frame: memudarkan penanda segitiga dan mendeteksi kehilangan bola.
 * Bila pemilik bola berganti ke tim lawan, rantai direset.
 */
export function updatePassChain(world, dt) {
  if (!world) return;
  const pc = ensureChain(world);
  if (world.triangleFlash > 0) world.triangleFlash = Math.max(0, world.triangleFlash - dt);
  if (world.triangle) {
    world.triangle.t -= dt;
    if (world.triangle.t <= 0) world.triangle = null;
  }
  const owner = world.ball && world.ball.owner;
  if (owner && owner.team) {
    if (pc.team && owner.team !== pc.team && pc.count > 0) {
      resetChain(world);
      pc.team = owner.team;
    } else if (!pc.team) {
      pc.team = owner.team;
    }
  }
}
