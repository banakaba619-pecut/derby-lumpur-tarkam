// main.js — boot + game loop Derby Lumpur Tarkam.
// Satu tugas: rakit world dari modul-modul game, jalankan loop fixed-step
// 1/60 dtk, baca ?shot= & seed dari URL, dan set window.__shotReady saat
// frame screenshot siap (pola starter).
//
// Arsitektur (modul saudara, ditulis worker lain): createMatch(seed) di
// match.js membangun world lengkap dan updateMatch(world, dt, input) adalah
// state machine + sim (AI, pemain, bola, lumpur, hujan, gol, jam). Modul ini
// menambahkan yang belum dimiliki siapa pun: wiring input manusia — umpan
// (X, via kickBall + registerPass saat sampai) dan tembakan (Spasi: charge
// via chargeShot, lepas = doRisingShot / shootBall) — lalu modul-modul
// sendiri (pass-chain, shape-meter, crowd, commentary) tiap frame.
// Semua creator saudara dimuat dengan dynamic import + fallback inline,
// supaya game tetap jalan bila sebuah creator belum ada / berbeda bentuk.

import { render } from './render.js';
import { stageShot } from './shots.js';
import { createCrowd, updateCrowd, eruptCrowd } from './crowd.js';
import { updatePassChain, registerPass, resetChain } from './pass-chain.js';
import { computeShape } from './shape-meter.js';
import { chargeShot, doRisingShot, shootBall } from './rising-shot.js';
import { pushTicker, onEvent } from './commentary.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const MATCH_SECONDS = 120;
const PITCH = { x: 70, y: 96, w: 1140, h: 528 };
const GOAL = { top: 275, bottom: 445 };
const CX = 640;
const CY = 360;

/** mulberry32 — RNG seeded, pola starter (dipakai bila random.js belum ada). */
function mulberry32(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Muat satu export dari modul saudara; null bila file/export tak ada. */
async function loadCreator(path, name) {
  try {
    const mod = await import(path);
    return typeof mod[name] === 'function' ? mod[name] : null;
  } catch {
    return null;
  }
}

// ---------- builder inline (fallback bila modul saudara belum tersedia) ----------

const HOME_ROSTER = [
  { id: 'h-gk', team: 'home', role: 'GK', number: 1, name: 'Bambang', x: 110, y: 360 },
  { id: 'h-df1', team: 'home', role: 'DF', number: 4, name: 'Slamet', x: 344, y: 252 },
  { id: 'h-df2', team: 'home', role: 'DF', number: 5, name: 'Joko', x: 344, y: 468 },
  { id: 'h-mf', team: 'home', role: 'MF', number: 8, name: 'Agus', x: 560, y: 360 },
  { id: 'h-fw', team: 'home', role: 'FW', number: 10, name: 'Budi', x: 780, y: 360 },
];
const AWAY_ROSTER = [
  { id: 'a-gk', team: 'away', role: 'GK', number: 1, name: 'Eko', x: 1170, y: 360 },
  { id: 'a-df1', team: 'away', role: 'DF', number: 3, name: 'Dedi', x: 936, y: 252 },
  { id: 'a-df2', team: 'away', role: 'DF', number: 2, name: 'Andi', x: 936, y: 468 },
  { id: 'a-mf', team: 'away', role: 'MF', number: 7, name: 'Fajar', x: 720, y: 360 },
  { id: 'a-fw', team: 'away', role: 'FW', number: 9, name: 'Rizki', x: 500, y: 360 },
];

function fallbackPlayers() {
  return [...HOME_ROSTER, ...AWAY_ROSTER].map((p) => ({
    ...p, homeX: p.x, homeY: p.y, vx: 0, vy: 0, stamina: 100, speed: 230, hasBall: false,
  }));
}

function fallbackMud(rng) {
  const patches = [];
  for (let i = 0; i < 14; i += 1) {
    patches.push({
      x: PITCH.x + 60 + rng() * (PITCH.w - 120),
      y: PITCH.y + 40 + rng() * (PITCH.h - 80),
      r: 26 + rng() * 42,
    });
  }
  return { patches, trails: [] };
}

function fallbackRain(rng) {
  const drops = [];
  for (let i = 0; i < 130; i += 1) {
    drops.push({ x: rng() * 1280, y: rng() * 720, len: 12 + rng() * 10, speed: 480 + rng() * 260 });
  }
  return { drops, ripples: [], rippleTimer: 0 };
}

function fallbackWorld(seed, rng) {
  const players = fallbackPlayers();
  const world = {
    seed,
    rng,
    elapsed: 0,
    time: MATCH_SECONDS,
    half: 1,
    phase: 'title',
    difficulty: 'pro',
    score: { home: 0, away: 0 },
    ball: { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, freeT: 0, lastOwnerId: null, lastTeam: null, lastKickerId: null },
    players,
    passChain: { count: 0, best: 0, triangleCount: 0, risingReady: false, team: null, passes: [] },
    shape: { value: 50, label: 'SHAPE 2-1-1 BALANCE' },
    mud: fallbackMud(rng),
    rain: fallbackRain(rng),
    crowd: createCrowd(rng),
    commentary: { ticker: 'Selamat datang di Derby Lumpur Tarkam!', history: [] },
    stats: { shots: { home: 0, away: 0 }, possession: { home: 0, away: 0 }, triangles: 0, bestChain: 0, staminaUsed: 0 },
    input: { up: false, down: false, left: false, right: false, pass: false, shoot: false, sprint: false, tackle: false, pause: false, start: false, difficulty: null },
    goalBanner: { active: false, text: '', t: 0 },
    shotCharge: 0,
    triangle: null,
    triangleFlash: 0,
    controlledId: null,
    activePlayerId: null,
    lastScorer: null,
    step: null,
  };
  return world;
}

/** Lengkapi field kontrak yang hilang (tanpa menimpa yang sudah ada). */
function ensureWorld(world, seed, rng) {
  const fb = fallbackWorld(seed, rng);
  for (const key of Object.keys(fb)) {
    if (world[key] === undefined || world[key] === null) world[key] = fb[key];
  }
  if (!Array.isArray(world.players) || world.players.length === 0) world.players = fb.players;
  if (!world.ball || typeof world.ball.x !== 'number') world.ball = fb.ball;
  if (!world.mud || !Array.isArray(world.mud.patches)) world.mud = fb.mud;
  if (!world.rain || !Array.isArray(world.rain.drops)) world.rain = fb.rain;
  if (!world.crowd || !Array.isArray(world.crowd.dots)) world.crowd = fb.crowd;
  if (!world.input) world.input = fb.input;
  if (!world.stats) world.stats = fb.stats;
  if (!world.passChain) world.passChain = fb.passChain;
  if (!world.shape) world.shape = fb.shape;
  if (!world.goalBanner) world.goalBanner = fb.goalBanner;
  if (!world.commentary) world.commentary = fb.commentary;
  if (typeof world.time !== 'number') world.time = MATCH_SECONDS;
  if (typeof world.elapsed !== 'number') world.elapsed = 0;
  if (!world.rng) world.rng = rng;
  return world;
}

/** Rakit world: creator saudara dulu (hanya bila datanya belum ada), fallback inline. */
async function buildWorld(seed, rng, canvas) {
  let world = null;
  const createMatch = await loadCreator('./match.js', 'createMatch');
  if (createMatch) {
    try {
      const made = createMatch(seed);
      if (made && typeof made === 'object') world = made;
    } catch { /* coba bentuk lain */ }
    if (!world) {
      try {
        const made = createMatch(rng);
        if (made && typeof made === 'object') world = made;
      } catch { /* jatuh ke fallback */ }
    }
  }
  if (!world) world = fallbackWorld(seed, rng);
  world = ensureWorld(world, seed, rng);
  world.seed = seed;
  world.rng = rng;

  // Creator lain hanya dipanggil bila datanya belum diisi createMatch.
  if (!Array.isArray(world.players) || world.players.length < 10) {
    const createTeams = await loadCreator('./teams.js', 'createTeams');
    if (createTeams) {
      try {
        const teams = createTeams(rng);
        if (Array.isArray(teams) && teams.length >= 10) world.players = teams;
        else if (teams && Array.isArray(teams.players) && teams.players.length >= 10) world.players = teams.players;
      } catch { /* pakai pemain yang sudah ada */ }
    }
  }
  if (!world.ball || typeof world.ball.x !== 'number') {
    const createBall = await loadCreator('./ball.js', 'createBall');
    if (createBall) {
      try {
        const b = createBall();
        if (b && typeof b === 'object') world.ball = { ...world.ball, ...b };
      } catch { /* abaikan */ }
    }
  }
  if (!world.mud || !Array.isArray(world.mud.patches) || world.mud.patches.length === 0) {
    const createMud = await loadCreator('./mud.js', 'createMud');
    if (createMud) {
      try {
        createMud(world);
      } catch { /* abaikan */ }
    }
  }
  if (!world.rain || !Array.isArray(world.rain.drops) || world.rain.drops.length === 0) {
    const createRain = await loadCreator('./rain.js', 'createRain');
    if (createRain) {
      try {
        createRain(world);
      } catch { /* abaikan */ }
    }
  }
  if (!world.crowd || !Array.isArray(world.crowd.dots) || world.crowd.dots.length === 0) {
    world.crowd = createCrowd(rng);
  }

  // Input: pakai objek dari createMatch bila ada; pasang listener-nya lewat
  // attachInput (input.js), atau binder fallback bila modul tak ada.
  let inputObj = world.input || null;
  if (!inputObj) {
    const createInput = await loadCreator('./input.js', 'createInput');
    if (createInput) {
      try {
        inputObj = createInput(canvas, world) ?? createInput();
      } catch { inputObj = null; }
    }
  }
  if (inputObj && typeof inputObj === 'object') {
    if (typeof inputObj.direction === 'function' && typeof inputObj.takeActions === 'function') {
      world._starterInput = inputObj; // gaya starter: diadaptasi tiap frame
      world.input = {
        up: false, down: false, left: false, right: false, pass: false,
        shoot: false, sprint: false, tackle: false, pause: false, start: false,
      };
    } else {
      world.input = inputObj; // sudah berbentuk kontrak
    }
  }
  const attachInput = await loadCreator('./input.js', 'attachInput');
  if (world.input && attachInput && !world._starterInput) {
    try {
      attachInput(world.input, canvas);
    } catch { bindFallbackInput(world, canvas); }
  } else if (!world._starterInput) {
    bindFallbackInput(world, canvas);
  }
  return world;
}

// ---------- input fallback (WASD/panah, X, Spasi, Shift, C, P, Enter, klik) ----------

function bindFallbackInput(world, canvas) {
  const input = world.input;
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    KeyX: 'pass', Space: 'shoot', ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyC: 'tackle', KeyP: 'pause', Escape: 'pause', Enter: 'start',
  };
  const DIFFMAP = { Digit1: 'amateur', Digit2: 'pro', Digit3: 'legend' };
  window.addEventListener('keydown', (event) => {
    const diff = DIFFMAP[event.code];
    if (diff) {
      if (!event.repeat) input.difficulty = diff;
      return;
    }
    const field = KEYMAP[event.code];
    if (!field) return;
    input[field] = true;
    if (field === 'shoot' || field === 'pass' || field === 'start') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const field = KEYMAP[event.code];
    if (field) input[field] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(input)) input[k] = false;
  });
  canvas.addEventListener('pointerdown', () => {
    input.start = true;
    window.setTimeout(() => { input.start = false; }, 120);
  });
}

// ---------- simulasi fallback (dipakai bila match.js tak menyediakan updateMatch) ----------

function onMud(world, x, y) {
  for (const p of world.mud.patches || []) {
    const dx = (x - p.x) / p.r;
    const dy = (y - p.y) / (p.r * 0.62);
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}

function nearestTo(list, x, y) {
  let best = null;
  let bd = Infinity;
  for (const p of list) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

function kickoff(world) {
  const snap = world._kickoff;
  if (snap) {
    world.players.forEach((p, i) => {
      if (snap[i]) {
        p.x = snap[i].x;
        p.y = snap[i].y;
        p.vx = 0;
        p.vy = 0;
        p.hasBall = false;
      }
    });
  }
  const mf = world.players.find((p) => p.team === 'home' && p.role === 'MF');
  world.ball.x = CX;
  world.ball.y = CY;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = mf || null;
  if (mf) mf.hasBall = true;
  world.controlledId = mf ? mf.id : null;
  world.goalBanner = { active: false, text: '', t: 0 };
  world.shotCharge = 0;
  world._passTarget = null;
  resetChain(world);
  world.phase = 'play';
  onEvent(world, { type: 'kickoff' });
}

function handleGoal(world, team, scorer) {
  world.score[team] += 1;
  world.phase = 'goal';
  world.goalBanner = { active: true, text: 'GOOOL!', t: 0 };
  world.lastScorer = scorer || null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  eruptCrowd(world);
  onEvent(world, { type: 'goal', scorer, team, scoreText: `${world.score.home}-${world.score.away}` });
  if (world.ball.owner) world.ball.owner.hasBall = false;
  world.ball.owner = null;
}

/** Satu fixed step simulasi arcade bila updateMatch tidak tersedia. */
function simStep(world, dt) {
  const input = world.input;
  const ball = world.ball;
  const players = world.players;
  const home = players.filter((p) => p.team === 'home');
  const away = players.filter((p) => p.team === 'away');

  const fielders = home.filter((p) => p.role !== 'GK');
  const controlled = nearestTo(fielders, ball.x, ball.y) || fielders[0];
  if (controlled) world.controlledId = controlled.id;

  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mlen = Math.hypot(mx, my) || 1;
  mx /= mlen;
  my /= mlen;
  const sprinting = input.sprint && (mx !== 0 || my !== 0) && controlled && controlled.stamina > 1;
  if (controlled) {
    const inMud = onMud(world, controlled.x, controlled.y);
    const speed = (sprinting ? 330 : 230) * (inMud ? 0.55 : 1);
    controlled.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, controlled.x + mx * speed * dt));
    controlled.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, controlled.y + my * speed * dt));
    if (sprinting) {
      controlled.stamina = Math.max(0, controlled.stamina - dt * (inMud ? 44 : 22));
      world.stats.staminaUsed += dt * (inMud ? 44 : 22) * 0.12;
    } else {
      controlled.stamina = Math.min(100, controlled.stamina + dt * (mx === 0 && my === 0 ? 10 : 6));
    }
  }

  for (const p of home) {
    if (p === controlled || p === ball.owner) continue;
    const anchorX = p._homeX + (ball.x - CX) * 0.22;
    const anchorY = p._homeY + (ball.y - CY) * 0.12;
    const dx = anchorX - p.x;
    const dy = anchorY - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      const sp = Math.min(150, d * 2.4);
      p.x += (dx / d) * sp * dt;
      p.y += (dy / d) * sp * dt;
    }
  }
  const carrier = ball.owner;
  const chasers = [...away].filter((p) => p.role !== 'GK')
    .sort((a, b) => (a.x - ball.x) ** 2 + (a.y - ball.y) ** 2 - ((b.x - ball.x) ** 2 + (b.y - ball.y) ** 2))
    .slice(0, 2);
  for (const p of away) {
    if (p.role === 'GK') {
      p.y += ((ball.y - p.y) * 1.4) * dt;
      p.y = Math.max(GOAL.top + 10, Math.min(GOAL.bottom - 10, p.y));
      continue;
    }
    if (chasers.includes(p) && carrier) {
      const dx = carrier.x - p.x;
      const dy = carrier.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = onMud(world, p.x, p.y) ? 105 : 185;
      p.x += (dx / d) * sp * dt;
      p.y += (dy / d) * sp * dt;
      if (d < 24 && carrier.team === 'home' && !world._stealCd) {
        ball.owner = p;
        carrier.hasBall = false;
        p.hasBall = true;
        world._stealCd = 0.9;
        world._passTarget = null;
      }
    } else {
      const anchorX = p._homeX + (ball.x - CX) * 0.22;
      const anchorY = p._homeY + (ball.y - CY) * 0.12;
      const dx = anchorX - p.x;
      const dy = anchorY - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        p.x += (dx / d) * Math.min(140, d * 2.2) * dt;
        p.y += (dy / d) * Math.min(140, d * 2.2) * dt;
      }
    }
  }
  if (world._stealCd > 0) world._stealCd -= dt;
  const homeGk = home.find((p) => p.role === 'GK');
  if (homeGk) {
    homeGk.y += ((ball.y - homeGk.y) * 1.4) * dt;
    homeGk.y = Math.max(GOAL.top + 10, Math.min(GOAL.bottom - 10, homeGk.y));
  }

  if (world._prevPass === false && input.pass && ball.owner && ball.owner.team === 'home') {
    const from = ball.owner;
    const mates = home.filter((p) => p !== from && p.role !== 'GK');
    let target = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const dx = m.x - from.x;
      const dy = m.y - from.y;
      const d = Math.hypot(dx, dy) || 1;
      const align = (dx * mx + dy * my) / d;
      const score = align * 2 - d / 500;
      if (score > bestScore) {
        bestScore = score;
        target = m;
      }
    }
    if (target) {
      world._passFrom = from;
      world._passTarget = target;
      const dx = target.x - from.x;
      const dy = target.y - from.y;
      const d = Math.hypot(dx, dy) || 1;
      ball.owner = null;
      from.hasBall = false;
      ball.vx = (dx / d) * 520;
      ball.vy = (dy / d) * 520;
      ball.vz = 40;
      ball.z = 1;
    }
  }
  world._prevPass = input.pass;

  if (world._prevShoot === true && !input.shoot && ball.owner && ball.owner.team === 'home') {
    const shooter = ball.owner;
    const charge = world.shotCharge || 0;
    if (world.passChain.risingReady && charge >= 0.35) doRisingShot(world, shooter);
    else shootBall(world, shooter, 0.35 + 0.65 * charge);
  }
  world._prevShoot = input.shoot;

  if (world._prevTackle === false && input.tackle && controlled) {
    world.mud.trails.push({ x: controlled.x, y: controlled.y, angle: Math.atan2(my, mx), alpha: 0.85 });
    if (world.mud.trails.length > 40) world.mud.trails.shift();
    const opp = ball.owner && ball.owner.team === 'away' ? ball.owner : null;
    if (opp && Math.hypot(opp.x - controlled.x, opp.y - controlled.y) < 40) {
      ball.owner = controlled;
      opp.hasBall = false;
      controlled.hasBall = true;
      world._passTarget = null;
    }
    controlled.stamina = Math.max(0, controlled.stamina - 6);
  }
  world._prevTackle = input.tackle;

  if (ball.owner && ball.owner.team === 'away') {
    const p = ball.owner;
    const dx = (PITCH.x + 10) - p.x;
    const dy = CY - p.y;
    const d = Math.hypot(dx, dy) || 1;
    p.x += (dx / d) * 165 * dt;
    p.y += (dy / d) * 165 * dt;
    if (p.x < 300 && Math.abs(p.y - CY) < 90) shootBall(world, p, 0.7);
  }

  if (ball.owner) {
    ball.x = ball.owner.x;
    ball.y = ball.owner.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = Math.max(0, (ball.z || 0) - dt * 30);
  } else {
    const inMud = onMud(world, ball.x, ball.y);
    const friction = inMud ? 2.6 : 1.4;
    ball.vx *= Math.max(0, 1 - friction * dt);
    ball.vy *= Math.max(0, 1 - friction * dt);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vz = (ball.vz || 0) - 900 * dt;
    ball.z = Math.max(0, (ball.z || 0) + ball.vz * dt);
    if (ball.z === 0 && ball.vz < 0) ball.vz = 0;
    if (world._passTarget) {
      const t = world._passTarget;
      if (Math.hypot(t.x - ball.x, t.y - ball.y) < 26) {
        const from = world._passFrom;
        ball.owner = t;
        t.hasBall = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.z = 0;
        if (from) registerPass(world, from, t);
        world._passTarget = null;
      } else if (Math.hypot(ball.vx, ball.vy) < 60) {
        world._passTarget = null;
      }
    }
    if (!world._passTarget) {
      for (const p of away) {
        if (p.role !== 'GK' && Math.hypot(p.x - ball.x, p.y - ball.y) < 20 && Math.hypot(ball.vx, ball.vy) < 420) {
          ball.owner = p;
          p.hasBall = true;
          ball.vx = 0;
          ball.vy = 0;
          break;
        }
      }
    }
    if (ball.y < PITCH.y + 8) {
      ball.y = PITCH.y + 8;
      ball.vy = Math.abs(ball.vy) * 0.5;
    }
    if (ball.y > PITCH.y + PITCH.h - 8) {
      ball.y = PITCH.y + PITCH.h - 8;
      ball.vy = -Math.abs(ball.vy) * 0.5;
    }
    if (ball.x < PITCH.x + 8 && !(ball.y > GOAL.top && ball.y < GOAL.bottom)) {
      ball.x = PITCH.x + 8;
      ball.vx = Math.abs(ball.vx) * 0.5;
    }
    if (ball.x > PITCH.x + PITCH.w - 8 && !(ball.y > GOAL.top && ball.y < GOAL.bottom)) {
      ball.x = PITCH.x + PITCH.w - 8;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
    if (ball.x <= PITCH.x - 2 && ball.y > GOAL.top && ball.y < GOAL.bottom) {
      handleGoal(world, 'away', ball.owner);
      return;
    }
    if (ball.x >= PITCH.x + PITCH.w + 2 && ball.y > GOAL.top && ball.y < GOAL.bottom) {
      handleGoal(world, 'home', world._lastShooter || nearestTo(home, ball.x, ball.y));
      return;
    }
    if (ball.x < PITCH.x - 30 || ball.x > PITCH.x + PITCH.w + 30) {
      ball.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, ball.x));
      ball.vx = 0;
    }
  }

  if (!ball.owner && Math.hypot(ball.vx, ball.vy) > 300) {
    const gk = ball.vx < 0 ? homeGk : away.find((p) => p.role === 'GK');
    if (gk && Math.abs(ball.x - gk.x) < 40 && Math.abs(ball.y - gk.y) < 46) {
      ball.vx = -ball.vx * 0.45;
      ball.vy = (ball.y - gk.y) * 6;
      ball.vz = 160;
      onEvent(world, { type: 'save' });
    }
  }

  world.time -= dt;
  if (ball.owner) {
    if (ball.owner.team === 'home') world.stats.possession.home += dt;
    else world.stats.possession.away += dt;
  }
  if (world.time <= 0) {
    world.time = 0;
    world.phase = 'fulltime';
    if (ball.owner) ball.owner.hasBall = false;
    ball.owner = null;
    onEvent(world, { type: 'fulltime' });
  }
}

// ---------- boot ----------

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

async function boot() {
  const makeRng = (await loadCreator('./random.js', 'makeRng'))
    || (await loadCreator('./random.js', 'createRandom'));
  const rng = makeRng ? makeRng(seed) : mulberry32(seed);
  const world = await buildWorld(seed, rng, canvas);
  const updateMatchFn = await loadCreator('./match.js', 'updateMatch');
  const kickBallFn = await loadCreator('./ball.js', 'kickBall');
  world._kickBall = kickBallFn || null;
  window.__world = world; // bantuan debug/koordinator

  // Snapshot posisi kickoff (homeX/homeY bila ada) untuk reset fallback.
  world._kickoff = world.players.map((p) => ({ x: p.homeX ?? p.x, y: p.homeY ?? p.y }));
  world.players.forEach((p, i) => {
    p._homeX = world._kickoff[i].x;
    p._homeY = world._kickoff[i].y;
  });

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
  }
  resize();
  window.addEventListener('resize', resize);

  function announce(message) {
    if (status) status.textContent = message;
  }

  // ---- mode screenshot (?shot=cover|play|end) ----
  if (shot) {
    stageShot(world, shot);
    announce(`Derby Lumpur Tarkam — scene ${shot}.`);
    let painted = 0;
    function paint() {
      render(world, ctx);
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint);
      else window.__shotReady = true;
    }
    requestAnimationFrame(paint);
    return;
  }

  // ---- mode main ----
  let accumulator = 0;
  let last = performance.now();
  const prev = { pause: false, start: false, pass: false, shoot: false };

  function syncInput() {
    // Adaptor gaya starter: direction() + takeActions().
    const si = world._starterInput;
    if (!si) return;
    const dir = si.direction();
    world.input.left = dir < 0;
    world.input.right = dir > 0;
    const actions = si.takeActions();
    if (actions & 1) world.input.start = true;
    if (actions & 2) world.input.pause = true;
  }

  function resetMatch() {
    world.score = { home: 0, away: 0 };
    world.time = MATCH_SECONDS;
    world.elapsed = 0;
    world.stats = { shots: { home: 0, away: 0 }, possession: { home: 0, away: 0 }, triangles: 0, bestChain: 0, staminaUsed: 0 };
    world.passChain = { count: 0, best: 0, triangleCount: 0, risingReady: false, team: 'home', passes: [] };
    world.goalBanner = { active: false, text: '', t: 0 };
    world.triangle = null;
    world.triangleFlash = 0;
    kickoff(world);
  }

  /** Tendang bola lewat kickBall (ball.js) bila ada, manual bila tidak. */
  function kickOrManual(world, player, tx, ty, power, arc, isShot) {
    if (world._kickBall) {
      world._kickBall(world, player, tx, ty, power, { arc, shot: !!isShot });
      return;
    }
    const ball = world.ball;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.owner = null;
    player.hasBall = false;
    ball.x = player.x;
    ball.y = player.y;
    ball.vx = (dx / len) * power;
    ball.vy = (dy / len) * power;
    ball.vz = arc;
    ball.z = 2;
    if (isShot) world.stats.shots[player.team] += 1;
  }

  /** Aksi manusia (umpan X + tembakan Spasi) sebelum updateMatch jalan. */
  function handleHumanActions() {
    const input = world.input;
    const ball = world.ball;
    if (world.phase !== 'play') {
      if (input.pass) input.pass = false;
      prev.pass = false;
      prev.shoot = !!input.shoot;
      return;
    }
    // UMPAN (X): ke rekan searah input; dicatat, registerPass saat sampai.
    const passPressed = !!input.pass;
    if (passPressed) input.pass = false; // edge flag: konsumsi sekali
    if (passPressed && !prev.pass && ball.owner && ball.owner.team === 'home') {
      const from = ball.owner;
      const dir = (typeof input.direction === 'function' ? input.direction() : null) || { x: 1, y: 0 };
      let target = null;
      let bestScore = -Infinity;
      for (const m of world.players) {
        if (m.team !== 'home' || m === from) continue;
        const dx = m.x - from.x;
        const dy = m.y - from.y;
        const d = Math.hypot(dx, dy) || 1;
        const align = (dx * dir.x + dy * dir.y) / d;
        const score = align * 2 - d / 500 - (m.role === 'GK' ? 1 : 0);
        if (score > bestScore) {
          bestScore = score;
          target = m;
        }
      }
      if (target) {
        const d = Math.hypot(target.x - from.x, target.y - from.y);
        const power = 420 + d * 0.55;
        // Bidik posisi target saat bola tiba (lead): rekan terus bergerak
        // mengikuti lane segitiga, jadi umpan tanpa lead pasti meleset.
        const tFly = d / power;
        const aimX = target.x + (target.vx || 0) * tFly;
        const aimY = target.y + (target.vy || 0) * tFly;
        world._passFrom = from;
        world._passTarget = target;
        kickOrManual(world, from, aimX, aimY, power, 40, false);
      }
    }
    prev.pass = passPressed;
    // TEMBAKAN (Spasi dilepas): rising bila rantai penuh, biasa bila tidak.
    const shootHeld = !!input.shoot;
    if (prev.shoot && !shootHeld && ball.owner && ball.owner.team === 'home') {
      const shooter = ball.owner;
      const charge = world.shotCharge || 0;
      if (world.passChain.risingReady && charge >= 0.35) doRisingShot(world, shooter);
      else shootBall(world, shooter, 0.35 + 0.65 * charge);
    }
    prev.shoot = shootHeld;
  }

  /** Setelah updateMatch: umpan sampai / dicegat. */
  function settlePass() {
    if (!world._passTarget) return;
    const t = world._passTarget;
    const ball = world.ball;
    // Snap penerimaan: bola yang menggelinding sampai <36px dari target yang
    // dituju (dan target lebih dekat daripada lawan mana pun) diterima — tanpa
    // ini umpan meleset tipis karena target terus bergerak (radius pickup
    // ball.js hanya 24px).
    if (!ball.owner) {
      const d = Math.hypot(ball.x - t.x, ball.y - t.y);
      let oppD = Infinity;
      for (const p of world.players) {
        if (p.team !== 'home') oppD = Math.min(oppD, Math.hypot(ball.x - p.x, ball.y - p.y));
      }
      // (radius pickup ball.js hanya 24px, dan bola melintasi target justru
      // selama freeT 0,18 dtk — snap sengaja mengabaikan freeT karena hanya
      // berlaku untuk target yang dituju, bukan pengumpan).
      if (d < 36 && d <= oppD && (ball.z || 0) < 26) {
        for (const p of world.players) p.hasBall = false;
        t.hasBall = true;
        ball.owner = t;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        ball.z = 0;
        ball.x = t.x;
        ball.y = t.y;
        ball.lastOwnerId = t.id;
        ball.lastTeam = t.team;
      }
    }
    if (ball.owner === t) {
      if (world._passFrom) registerPass(world, world._passFrom, t);
      world._passTarget = null;
      world._passFrom = null;
    } else if (ball.owner && ball.owner.team !== 'home') {
      world._passTarget = null;
      world._passFrom = null;
    } else if (!ball.owner && Math.hypot(ball.vx, ball.vy) < 30) {
      world._passTarget = null;
      world._passFrom = null;
    }
  }

  /** Hujan: jatuh miring + riak genangan (hanya bila updateMatch tak ada). */
  function updateRainFallback(world, dt) {
    const rain = world.rain;
    if (!rain || !Array.isArray(rain.drops)) return;
    for (const d of rain.drops) {
      d.y += d.speed * dt;
      d.x += d.speed * 0.22 * dt;
      if (d.y > 720) {
        d.y = -20;
        d.x = (typeof world.rng === 'function' ? world.rng() : Math.random()) * 1280;
      }
      if (d.x > 1290) d.x = -10;
    }
    if (!Array.isArray(rain.ripples)) rain.ripples = [];
    if (rain.ripples.length < 14 && ((typeof world.rng === 'function' ? world.rng() : Math.random()) < dt * 14)) {
      rain.ripples.push({
        x: PITCH.x + (typeof world.rng === 'function' ? world.rng() : Math.random()) * PITCH.w,
        y: PITCH.y + (typeof world.rng === 'function' ? world.rng() : Math.random()) * PITCH.h,
        r: 2,
        alpha: 0.45,
      });
    }
    const alive = [];
    for (const r of rain.ripples) {
      r.r += 26 * dt;
      r.alpha -= dt * 0.5;
      if (r.alpha > 0 && r.r < 26) alive.push(r);
    }
    rain.ripples = alive;
  }

  const ANNOUNCE = {
    title: 'Derby Lumpur Tarkam. Tekan Enter atau klik untuk kickoff.',
    play: 'Kickoff! Derby Lumpur Tarkam dimulai.',
    paused: 'Jeda.',
    goal: 'GOOOL!',
    fulltime: 'Full time.',
  };

  function step(dt) {
    const prevPhase = world.phase;
    const prevScore = { home: world.score.home, away: world.score.away };
    syncInput();

    if (updateMatchFn) {
      // Jalur resmi: state machine + sim dari match.js.
      handleHumanActions();
      chargeShot(world, dt);
      updateMatchFn(world, dt, world.input);
      settlePass();
      if (world.phase === 'play') {
        updatePassChain(world, dt);
      }
      computeShape(world);
      updateCrowd(world, dt);
      if (world.activePlayerId) world.controlledId = world.activePlayerId;
      // Gol terdeteksi: confetti + banner pendek + ticker gol.
      if (prevPhase !== 'goal' && world.phase === 'goal') {
        world.goalBanner.text = 'GOOOL!';
        const scorerId = (world.ball && (world.ball.lastKickerId || world.ball.lastOwnerId)) || null;
        const scorer = world.players.find((p) => p.id === scorerId) || null;
        const team = world.score.home > prevScore.home ? 'home' : 'away';
        world.lastScorer = scorer;
        eruptCrowd(world);
        onEvent(world, { type: 'goal', scorer, team, scoreText: `${world.score.home}-${world.score.away}` });
      }
      if (prevPhase !== 'fulltime' && world.phase === 'fulltime') {
        onEvent(world, { type: 'fulltime' });
      }
    } else {
      // Jalur fallback: transisi + sim arcade sendiri.
      const input = world.input;
      if (input.pause && !prev.pause) {
        if (world.phase === 'play') {
          world.phase = 'paused';
          announce('Jeda.');
        } else if (world.phase === 'paused') {
          world.phase = 'play';
          announce('Lanjut main.');
        }
      }
      prev.pause = input.pause;
      if (input.start && !prev.start) {
        if (world.phase === 'title') {
          resetMatch();
          announce('Kickoff! Derby Lumpur Tarkam dimulai.');
        } else if (world.phase === 'fulltime') {
          resetMatch();
          announce('Kickoff! Pertandingan baru dimulai.');
        } else if (world.phase === 'goal') {
          kickoff(world);
        } else if (world.phase === 'paused') {
          world.phase = 'play';
        }
      }
      prev.start = input.start;

      if (world.phase === 'title') {
        updateCrowd(world, dt);
        updateRainFallback(world, dt);
      } else if (world.phase === 'paused') {
        // diam
      } else if (world.phase === 'goal') {
        world.goalBanner.t += dt;
        updateCrowd(world, dt);
        updateRainFallback(world, dt);
        if (world.goalBanner.t > 2.4) {
          if (world.time <= 0) {
            world.phase = 'fulltime';
            onEvent(world, { type: 'fulltime' });
          } else {
            kickoff(world);
          }
        }
      } else if (world.phase === 'fulltime') {
        updateCrowd(world, dt);
        updateRainFallback(world, dt);
      } else {
        simStep(world, dt);
        chargeShot(world, dt);
        updatePassChain(world, dt);
        computeShape(world);
        updateCrowd(world, dt);
        updateRainFallback(world, dt);
        for (const t of world.mud.trails || []) t.alpha = Math.max(0, t.alpha - dt * 0.12);
      }
    }

    if (world.phase !== prevPhase && ANNOUNCE[world.phase]) {
      announce(ANNOUNCE[world.phase]);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      step(STEP);
      accumulator -= STEP;
      guard += 1;
    }
    if (guard === 8) accumulator = 0;
    render(world, ctx);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.phase === 'play') {
      world.phase = 'paused';
      announce('Jeda.');
    }
  });

  announce('Derby Lumpur Tarkam. Tekan Enter atau klik untuk kickoff.');
  pushTicker(world, LINES_KICKOFF);
  requestAnimationFrame(frame);
}

const LINES_KICKOFF = 'Laga 5v5 lengkap — umpan, pressing, tembakan, stamina — di tengah hujan dan lumpur, dan penonton meletup.';

boot().catch((err) => {
  if (status) status.textContent = `Derby Lumpur Tarkam gagal dimuat: ${err.message}`;
  // eslint-disable-next-line no-console
  console.error(err);
});
