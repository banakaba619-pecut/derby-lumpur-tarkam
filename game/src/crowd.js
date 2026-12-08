// crowd.js — penonton warga kampung + erupsi gol.
// Satu tugas: dot penonton warna-warni di semua sisi lapangan, bergoyang
// mengikuti bola, dan meletup (confetti + lompatan) saat gol.
// Geometri tribun mengikuti layout render.js + pitch.js (CONFIG.PITCH):
// atas y 64, bawah y 656, kiri x 8-62, kanan x 1218-1272, di luar pitch
// (x 70-1210, y 96-624).

const CROWD_COLORS = [
  '#f43f5e', '#f97316', '#facc15', '#22c55e', '#06b6d4',
  '#3b82f6', '#a855f7', '#ec4899', '#f8fafc', '#fb923c',
];
const CONFETTI_COLORS = ['#facc15', '#f43f5e', '#22c55e', '#3b82f6', '#ec4899', '#f8fafc', '#fb923c'];
const SKIN_TONES = ['#e8b88a', '#c98d5f', '#8d5a3b', '#f0c8a0'];

/**
 * Bangun tribun: ~340 dot penonton + kolam confetti kosong.
 * @param {function} rng - RNG seeded (mulberry32); bila tak ada, Math.random
 * @returns {{dots:Array,eruption:number,confetti:Array}}
 */
export function createCrowd(rng) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const dots = [];
  function row(y0, y1, x0, x1, gap) {
    for (let x = x0; x <= x1; x += gap) {
      for (let y = y0; y <= y1; y += 14) {
        dots.push({
          x: x + (rand() - 0.5) * 6,
          y: y + (rand() - 0.5) * 5,
          baseY: y,
          r: 3.5 + rand() * 2,
          color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
          skin: SKIN_TONES[Math.floor(rand() * SKIN_TONES.length)],
          cheer: rand() < 0.55,
          phase: rand() * Math.PI * 2,
        });
      }
    }
  }
  function column(x0, x1, y0, y1, gap) {
    for (let y = y0; y <= y1; y += gap) {
      for (let x = x0; x <= x1; x += 14) {
        dots.push({
          x: x + (rand() - 0.5) * 5,
          y: y + (rand() - 0.5) * 6,
          baseY: y,
          r: 3.5 + rand() * 2,
          color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
          skin: SKIN_TONES[Math.floor(rand() * SKIN_TONES.length)],
          cheer: rand() < 0.55,
          phase: rand() * Math.PI * 2,
        });
      }
    }
  }
  row(64, 64, 70, 1210, 12); // tribun atas (satu baris padat, di bawah scoreboard)
  row(656, 656, 70, 1210, 12); // tribun bawah (di atas HUD bawah)
  column(8, 62, 100, 620, 13); // tribun kiri
  column(1218, 1272, 100, 620, 13); // tribun kanan
  return { dots, eruption: 0, confetti: [] };
}

/** Goyang tribun + fisika confetti; dipanggil tiap frame. */
export function updateCrowd(world, dt) {
  if (!world || !world.crowd) return;
  const crowd = world.crowd;
  if (typeof crowd.eruption !== 'number') crowd.eruption = 0;
  if (!Array.isArray(crowd.confetti)) crowd.confetti = [];
  const t = typeof world.elapsed === 'number' ? world.elapsed : 0;
  // Erupsi memudar ~2 detik; goyangan membesar selama erupsi.
  crowd.eruption = Math.max(0, crowd.eruption - dt * 0.5);
  const amp = 1.2 + crowd.eruption * 6;
  for (const dot of crowd.dots) {
    // Normalisasi: dot dari modul lain (match.js) tak punya baseY/r/phase.
    if (typeof dot.baseY !== 'number') dot.baseY = dot.y;
    if (typeof dot.r !== 'number') dot.r = 4;
    if (typeof dot.phase !== 'number') dot.phase = (dot.x * 0.013 + dot.y * 0.029) % (Math.PI * 2);
    dot.y = dot.baseY + Math.sin(t * 3 + dot.phase) * amp;
  }
  // Confetti: jatuh + bergoyang, hilang di bawah layar atau saat habis masa.
  const alive = [];
  for (const piece of crowd.confetti) {
    piece.vy += 260 * dt;
    piece.x += piece.vx * dt + Math.sin(t * 6 + piece.phase) * 24 * dt;
    piece.y += piece.vy * dt;
    piece.rot += piece.vr * dt;
    piece.life -= dt;
    if (piece.y < 730 && piece.life > 0) alive.push(piece);
  }
  crowd.confetti = alive;
}

/** Ledakan gol: erupsi penuh + ~140 confetti dari atas layar. */
export function eruptCrowd(world) {
  if (!world || !world.crowd) return;
  const crowd = world.crowd;
  crowd.eruption = 1;
  if (!Array.isArray(crowd.confetti)) crowd.confetti = [];
  const rand = typeof world.rng === 'function' ? world.rng : Math.random;
  for (let i = 0; i < 140; i += 1) {
    crowd.confetti.push({
      x: rand() * 1280,
      y: -12 - rand() * 90,
      vx: (rand() - 0.5) * 120,
      vy: 60 + rand() * 160,
      size: 5 + rand() * 5,
      color: CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)],
      rot: rand() * Math.PI * 2,
      vr: (rand() - 0.5) * 10,
      phase: rand() * Math.PI * 2,
      life: 2.6 + rand() * 1.4,
    });
  }
}
