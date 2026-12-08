// shots.js — staging scene deterministik untuk ?shot=cover|play|end.
// Satu tugas: menata world ke satu frame yang persis seperti game sungguhan
// (pola starter: autopilot + seed). cover = momen GOAL dengan SEMUA elemen
// kriteria 1 terlihat; play = live play dengan mekanik tergambar; end =
// FULL TIME + stats di atas pitch. Deterministik: posisi memakai world.rng
// (seeded) dalam urutan tetap, tanpa Math.random dan tanpa jam dinding.
import { eruptCrowd } from './crowd.js';
import { pushTicker } from './commentary.js';
import { computeShape } from './shape-meter.js';

const FORMATION_HOME = [
  { x: 110, y: 360 }, // GK
  { x: 344, y: 252 }, // DF
  { x: 344, y: 468 }, // DF
  { x: 560, y: 360 }, // MF
  { x: 780, y: 360 }, // FW
];
const FORMATION_AWAY = [
  { x: 1170, y: 360 }, // GK
  { x: 936, y: 252 }, // DF
  { x: 936, y: 468 }, // DF
  { x: 720, y: 360 }, // MF
  { x: 500, y: 360 }, // FW
];

/** Tempatkan pemain pada formasi (+ jitter kecil dari rng, deterministik). */
function placePlayers(world, homeSpots, awaySpots) {
  const rand = typeof world.rng === 'function' ? world.rng : Math.random;
  const players = Array.isArray(world.players) ? world.players : [];
  for (const p of players) {
    const spots = p.team === 'home' ? homeSpots : awaySpots;
    const idx = p.role === 'GK' ? 0 : p.role === 'DF' ? (p.number % 2 === 0 ? 1 : 2) : p.role === 'MF' ? 3 : 4;
    const spot = spots[Math.min(idx, spots.length - 1)];
    p.x = spot.x + (rand() - 0.5) * 24;
    p.y = spot.y + (rand() - 0.5) * 24;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
  }
}

function setBall(world, x, y, owner, vx, vy, z) {
  if (!world.ball) world.ball = { x: 640, y: 360, vx: 0, vy: 0, z: 0, vz: 0, owner: null };
  world.ball.x = x;
  world.ball.y = y;
  world.ball.vx = vx || 0;
  world.ball.vy = vy || 0;
  world.ball.z = z || 0;
  world.ball.vz = 0;
  world.ball.owner = owner || null;
  if (owner) owner.hasBall = true;
}

function findPlayer(world, team, role) {
  return (world.players || []).find((p) => p.team === team && p.role === role) || null;
}

/**
 * Tata world ke scene bernama: 'cover' | 'play' | 'end'.
 * @param {object} world - state match (kontrak world)
 * @param {string} shotName - nama scene
 * @returns {{phase:string}} fase yang ditata
 */
export function stageShot(world, shotName) {
  const name = shotName || 'cover';
  if (!world) return { phase: 'title' };
  if (!world.stats) world.stats = { shots: { home: 0, away: 0 }, possession: { home: 0, away: 0 }, triangles: 0, bestChain: 0, staminaUsed: 0 };
  if (!world.passChain) world.passChain = { count: 0, best: 0, triangleCount: 0, risingReady: false };
  if (!world.goalBanner) world.goalBanner = { active: false, text: '', t: 0 };
  if (world.crowd) world.crowd.eruption = 0;

  if (name === 'cover') {
    // MOMEN GOAL: bola melewati garis gawang kanan, banner GOOOL!, confetti,
    // semburan lumpur, segitiga tergambar, shape meter, scoreboard, ticker.
    world.phase = 'goal';
    world.difficulty = 'pro';
    world.score = { home: 2, away: 1 };
    world.time = 47;
    world.half = 1;
    world.elapsed = 73;
    world.passChain.count = 5;
    world.passChain.best = 5;
    world.passChain.triangleCount = 3;
    world.passChain.risingReady = true;
    world.stats.shots = { home: 8, away: 5 };
    world.stats.possession = { home: 58, away: 42 };
    world.stats.triangles = 3;
    world.stats.bestChain = 5;
    world.stats.staminaUsed = 41;
    const scorer = findPlayer(world, 'home', 'FW');
    const mate1 = findPlayer(world, 'home', 'MF');
    placePlayers(world, FORMATION_HOME, FORMATION_AWAY);
    if (scorer) {
      scorer.x = 1080;
      scorer.y = 320;
      world.lastScorer = scorer;
    }
    if (mate1) {
      mate1.x = 900;
      mate1.y = 430;
    }
    const df = (world.players || []).find((p) => p.team === 'home' && p.role === 'DF');
    if (df) {
      df.x = 830;
      df.y = 250;
    }
    // Zona banner GOOOL! (teks pencetak gol + skor + REPLAY, x 430-900,
    // y 220-445) harus bersih dari figur pemain — kalau tidak, label nama
    // tertutup teks skor (dulu: "Fajar" tertutup "DESA B").
    const fajar = findPlayer(world, 'away', 'MF');
    if (fajar) {
      fajar.x = 640;
      fajar.y = 540;
    }
    const hendra = findPlayer(world, 'away', 'FW');
    if (hendra) {
      hendra.x = 560;
      hendra.y = 170;
    }
    // Eko (bek #6) berdiri tepat di bawah label +TRIANGLE — geser supaya
    // kepala figur tidak menyentuh label.
    const eko = (world.players || []).find((p) => p.team === 'away' && p.role === 'DF' && p.number === 6);
    if (eko) {
      eko.x = 1020;
      eko.y = 170;
    }
    // Kiper Andi diving ke arah bola yang melewati garis gawang.
    const awayGk = findPlayer(world, 'away', 'GK');
    if (awayGk) {
      awayGk.diving = true;
      awayGk.diveT = 0.45;
      awayGk.vx = 320;
      awayGk.vy = 70;
    }
    setBall(world, 1218, 352, null, 520, -40, 24);
    // Segitiga yang baru tercipta sebelum gol — digambar render.js.
    world.triangle = {
      a: { x: 1080, y: 320 },
      b: { x: 900, y: 430 },
      c: { x: 830, y: 250 },
      t: 99,
    };
    world.triangleFlash = 99;
    // Semburan lumpur di sekitar gawang.
    if (!world.mud) world.mud = { patches: [], trails: [] };
    if (!Array.isArray(world.mud.trails)) world.mud.trails = [];
    for (let i = 0; i < 8; i += 1) {
      world.mud.trails.push({
        x: 1100 + i * 12,
        y: 306 + (i % 3) * 42,
        angle: (i * Math.PI) / 4,
        alpha: 0.85,
      });
    }
    world.goalBanner = { active: true, text: 'GOOOL!', t: 0.6 };
    world.controlledId = scorer ? scorer.id : null;
    if (scorer) scorer.stamina = 58;
    eruptCrowd(world);
    pushTicker(world, 'GOOOL! Rudi menjebol gawang Desa B! 2-1! Penonton meletup!');
    computeShape(world);
    return { phase: world.phase };
  }

  if (name === 'play') {
    // LIVE PLAY: segitiga digambar, rantai 3/5, stamina bar, hujan, lumpur, crowd.
    world.phase = 'play';
    world.difficulty = 'pro';
    world.score = { home: 1, away: 1 };
    world.time = 74;
    world.half = 1;
    world.elapsed = 46;
    world.passChain.count = 3;
    world.passChain.best = 4;
    world.passChain.triangleCount = 2;
    world.passChain.risingReady = false;
    world.shotCharge = 0.7; // charge aktif: bar charge + busur prediksi tembakan terlihat
    world.stats.shots = { home: 4, away: 3 };
    world.stats.possession = { home: 54, away: 46 };
    world.stats.triangles = 2;
    world.stats.bestChain = 4;
    world.stats.staminaUsed = 28;
    world.goalBanner = { active: false, text: '', t: 0 };
    const carrier = findPlayer(world, 'home', 'MF');
    const mate1 = findPlayer(world, 'home', 'FW');
    const mate2 = (world.players || []).find((p) => p.team === 'home' && p.role === 'DF');
    placePlayers(world, FORMATION_HOME, FORMATION_AWAY);
    if (carrier) {
      carrier.x = 620;
      carrier.y = 330;
      carrier.stamina = 64;
      world.controlledId = carrier.id;
    }
    if (mate1) {
      mate1.x = 760;
      mate1.y = 250;
    }
    if (mate2) {
      mate2.x = 520;
      mate2.y = 470;
    }
    setBall(world, carrier ? carrier.x : 620, carrier ? carrier.y : 330, carrier, 0, 0, 0);
    world.triangle = {
      a: { x: 620, y: 330 },
      b: { x: 760, y: 250 },
      c: { x: 520, y: 470 },
      t: 99,
    };
    world.triangleFlash = 99;
    pushTicker(world, 'Agus mengoper ke Budi — rantai ketiga! Satu lagi menuju Rising Shot!');
    computeShape(world);
    return { phase: world.phase };
  }

  if (name === 'end') {
    // FULL TIME + stats di atas pitch.
    world.phase = 'fulltime';
    world.difficulty = 'pro';
    world.score = { home: 3, away: 2 };
    world.time = 0;
    world.half = 1;
    world.elapsed = 120;
    world.passChain.count = 0;
    world.passChain.best = 5;
    world.passChain.triangleCount = 6;
    world.passChain.risingReady = false;
    world.stats.shots = { home: 9, away: 7 };
    world.stats.possession = { home: 58, away: 42 };
    world.stats.triangles = 6;
    world.stats.bestChain = 5;
    world.stats.staminaUsed = 47;
    world.goalBanner = { active: false, text: '', t: 0 };
    world.triangle = null;
    world.triangleFlash = 0;
    placePlayers(world, FORMATION_HOME, FORMATION_AWAY);
    setBall(world, 640, 360, null, 0, 0, 0);
    pushTicker(world, 'FULL TIME! Desa A menang 3-2! Laga 5v5 lengkap — umpan, pressing, tembakan, stamina — di tengah hujan dan lumpur, dan penonton meletup.');
    computeShape(world);
    return { phase: world.phase };
  }

  if (name === 'title') {
    // TITLE: panel judul + tombol difficulty di atas pitch, skor 0-0, bola
    // di tengah (owner MF home), ticker sambutan, tag HUD PRO.
    world.phase = 'title';
    world.difficulty = 'pro';
    world.score = { home: 0, away: 0 };
    world.time = 120;
    world.half = 1;
    world.elapsed = 0;
    world.passChain.count = 0;
    world.passChain.best = 0;
    world.passChain.triangleCount = 0;
    world.passChain.risingReady = false;
    world.goalBanner = { active: false, text: '', t: 0 };
    world.triangle = null;
    world.triangleFlash = 0;
    placePlayers(world, FORMATION_HOME, FORMATION_AWAY);
    setBall(world, 640, 360, findPlayer(world, 'home', 'MF'), 0, 0, 0);
    pushTicker(world, 'Selamat datang di Derby Lumpur Tarkam — hujan senja, lapangan becek, dua desa bertarung!');
    computeShape(world);
    return { phase: world.phase };
  }

  // Nama tak dikenal: kembali ke title.
  world.phase = 'title';
  world.difficulty = 'pro';
  world.time = 120;
  world.elapsed = 0;
  placePlayers(world, FORMATION_HOME, FORMATION_AWAY);
  setBall(world, 640, 360, findPlayer(world, 'home', 'MF'), 0, 0, 0);
  pushTicker(world, 'Selamat datang di Derby Lumpur Tarkam — hujan senja, lapangan becek, dua desa bertarung!');
  computeShape(world);
  return { phase: world.phase };
}
