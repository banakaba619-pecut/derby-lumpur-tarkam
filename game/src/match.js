// The match state machine: the world object, kickoff, the 2:00 clock, goal detection,
// full-time and stats. One fixed step (1/60 s) advances the AI, the players, the ball,
// the mud trails and the rain; the pass-chain / shape / crowd / commentary modules (other
// files) read this same world and are driven by main.js after updateMatch.
import { CONFIG, DIFFICULTY, TITLE_BUTTONS } from './config.js';
import { makeRng } from './random.js';
import { PITCH } from './pitch.js';
import { createTeams } from './teams.js';
import { createBall, updateBall } from './ball.js';
import { updatePlayers } from './players.js';
import { updateAI } from './ai.js';
import { createMud, updateMud } from './mud.js';
import { createRain, updateRain } from './rain.js';
import { createInput } from './input.js';

const TICKER_LINES = [
  'Laga 5v5 lengkap — umpan, pressing, tembakan, stamina — di tengah hujan dan lumpur, dan penonton meletup.',
  'SEMI-FINAL TARKAM • DESA A vs DESA B — lapangan becek, hujan senja, siapa yang pulang bawa piala?',
  'Rantai 5 umpan mengisi RISING SHOT — tembakan yang naik menembus hujan.',
  'Sprint di lumpur menguras stamina dua kali lipat — jaga napas, jaga shape 2-1-1.',
  'Slide tackle tinggalkan jejak lumpur — rebut bola, jangan rebut kaki.',
];

const GOAL_LINES = [
  'GOOOL! Penonton meletup! Kampung bergemuruh di tengah hujan!',
  'GOOOL! Semburan lumpur ke angkasa! Gol di Derby Lumpur Tarkam!',
  'GOOOL! Kiper tak berkutik — bola menembus hujan dan lumpur!',
];

export function createMatch(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    time: CONFIG.MATCH_LENGTH,
    half: 1,
    phase: 'title',
    difficulty: 'pro',
    score: { home: 0, away: 0 },
    ball: createBall(),
    players: createTeams(rng),
    passChain: { count: 0, best: 0, triangleCount: 0, risingReady: false },
    shape: { value: 0, label: 'SHAPE 2-1-1 BALANCE' },
    mud: { patches: [], trails: [] },
    rain: { drops: [], ripples: [], rippleTimer: 0 },
    crowd: { dots: [], eruption: 0 },
    commentary: { ticker: TICKER_LINES[0], t: 0 },
    stats: {
      shots: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
      triangles: 0,
      bestChain: 0,
      staminaUsed: 0,
    },
    input: createInput(),
    goalBanner: { active: false, text: '', t: 0 },
    // Internal bookkeeping (not part of the render contract).
    activePlayerId: null,
    kickoffTeam: 'home',
    goalT: 0,
    pausedFrom: null,
    elapsed: 0,
  };
  createMud(world);
  createRain(world);
  // Crowd dots in the stands band around the pitch (all four sides).
  const colors = CONFIG.PALETTE.crowd;
  for (let i = 0; i < CONFIG.CROWD.dots; i += 1) {
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) {
      x = 16 + rng() * (CONFIG.W - 32);
      y = 14 + rng() * (PITCH.y - 30);
    } else if (side === 1) {
      x = 16 + rng() * (CONFIG.W - 32);
      y = PITCH.bottom + 16 + rng() * (CONFIG.H - PITCH.bottom - 30);
    } else if (side === 2) {
      x = 14 + rng() * (PITCH.x - 28);
      y = PITCH.y + rng() * PITCH.height;
    } else {
      x = PITCH.right + 14 + rng() * (CONFIG.W - PITCH.right - 28);
      y = PITCH.y + rng() * PITCH.height;
    }
    world.crowd.dots.push({ x, y, color: colors[Math.floor(rng() * colors.length)] });
  }
  return world;
}

/** Put every player on its formation anchor; the kickoff team's striker takes the centre. */
export function resetKickoff(world, kickoffTeam) {
  for (const p of world.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.sliding = false;
    p.slideT = 0;
    p.diving = false;
    p.diveT = 0;
  }
  const taker = world.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  const support = world.players.find((p) => p.team === kickoffTeam && p.role === 'MF');
  if (taker) {
    taker.x = PITCH.centerX - (kickoffTeam === 'home' ? 26 : -26);
    taker.y = PITCH.centerY;
  }
  if (support) {
    support.x = PITCH.centerX - (kickoffTeam === 'home' ? 70 : -70);
    support.y = PITCH.centerY + 30;
  }
  world.ball.x = PITCH.centerX;
  world.ball.y = PITCH.centerY;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.z = 0;
  world.ball.owner = taker || null;
  world.ball.freeT = 0;
  if (taker) {
    taker.hasBall = true;
    world.ball.lastOwnerId = taker.id;
    world.ball.lastTeam = taker.team;
  }
  world.kickoffTeam = kickoffTeam;
  world.passChain.count = 0;
  world.passChain.risingReady = false;
}

export function startMatch(world) {
  world.score.home = 0;
  world.score.away = 0;
  world.time = CONFIG.MATCH_LENGTH;
  world.half = 1;
  world.elapsed = 0;
  world.phase = 'play';
  world.stats.shots.home = 0;
  world.stats.shots.away = 0;
  world.stats.possession.home = 0;
  world.stats.possession.away = 0;
  world.stats.triangles = 0;
  world.stats.bestChain = 0;
  world.stats.staminaUsed = 0;
  world.passChain.count = 0;
  world.passChain.best = 0;
  world.passChain.triangleCount = 0;
  world.passChain.risingReady = false;
  world.shape.value = 0;
  world.shape.label = 'SHAPE 2-1-1 BALANCE';
  world.goalBanner.active = false;
  world.goalBanner.text = '';
  world.goalBanner.t = 0;
  world.goalT = 0;
  world.crowd.eruption = 0;
  world.commentary.ticker = TICKER_LINES[0];
  world.commentary.t = 0;
  world.mud.trails = [];
  world.input.clearEdges();
  resetKickoff(world, 'home');
}

export function onGoal(world, team) {
  world.score[team] += 1;
  const scorer = team === 'home' ? CONFIG.TEAMS.home.name : CONFIG.TEAMS.away.name;
  world.goalBanner.active = true;
  world.goalBanner.text = `GOOOL! ${scorer} ${world.score.home}-${world.score.away}`;
  world.goalBanner.t = 0;
  world.goalT = 0;
  world.phase = 'goal';
  world.crowd.eruption = 1;
  world.commentary.ticker = GOAL_LINES[Math.floor(world.rng() * GOAL_LINES.length)];
  // The conceding team kicks off again.
  world.kickoffTeam = team === 'home' ? 'away' : 'home';
}

/** Has the ball fully crossed a goal line inside the goal mouth? */
function checkGoal(world) {
  const ball = world.ball;
  if (ball.owner) return null;
  if (ball.x < PITCH.x - CONFIG.BALL.radius && PITCH.inGoalMouth('home', ball.y)) return 'away';
  if (ball.x > PITCH.right + CONFIG.BALL.radius && PITCH.inGoalMouth('away', ball.y)) return 'home';
  return null;
}

export function updateMatch(world, dt, input) {
  const inp = input || world.input;

  if (inp.pause) {
    inp.pause = false;
    if (world.phase === 'play') {
      world.pausedFrom = 'play';
      world.phase = 'paused';
    } else if (world.phase === 'paused') {
      world.phase = world.pausedFrom || 'play';
      world.pausedFrom = null;
    }
  }

  if (world.phase === 'title') {
    updateRain(world, dt);
    updateMud(world, dt);
    // Difficulty pick (Digit1/2/3 edge from input.js): select only, no kickoff.
    if (inp.difficulty) {
      if (DIFFICULTY[inp.difficulty]) world.difficulty = inp.difficulty;
      inp.difficulty = null;
    }
    // Click: a hit on a difficulty button only selects it (and swallows the
    // start edge so the click does not kick off); a click elsewhere kicks off.
    if (inp.click) {
      inp.click = false;
      const hit = TITLE_BUTTONS.find(
        (b) => inp.clickX >= b.x && inp.clickX <= b.x + b.w && inp.clickY >= b.y && inp.clickY <= b.y + b.h,
      );
      if (hit) {
        world.difficulty = hit.difficulty;
        inp.start = false;
        inp.pass = false;
      }
    }
    if (inp.start) {
      inp.start = false;
      inp.pass = false;
      startMatch(world);
    }
    return;
  }

  if (world.phase === 'paused') {
    inp.clearEdges();
    return;
  }

  if (world.phase === 'fulltime') {
    updateRain(world, dt);
    updateMud(world, dt);
    if (world.crowd.eruption > 0) world.crowd.eruption = Math.max(0, world.crowd.eruption - dt / CONFIG.CROWD.eruptionTime);
    if (inp.start) {
      inp.start = false;
      inp.pass = false;
      startMatch(world);
    }
    return;
  }

  if (world.phase === 'goal') {
    updateRain(world, dt);
    updateMud(world, dt);
    world.goalT += dt;
    world.goalBanner.t += dt;
    if (world.crowd.eruption > 0) world.crowd.eruption = Math.max(0, world.crowd.eruption - dt / CONFIG.CROWD.eruptionTime);
    if (world.goalT >= 2.4) {
      world.goalBanner.active = false;
      if (world.time <= 0) {
        world.phase = 'fulltime';
      } else {
        resetKickoff(world, world.kickoffTeam);
        world.phase = 'play';
      }
    }
    return;
  }

  // Phase 'play': the clock, the sim, the goal check.
  world.time -= dt;
  world.elapsed += dt;
  if (world.time <= 0) {
    world.time = 0;
    world.phase = 'fulltime';
    world.goalBanner.active = false;
    return;
  }

  updateAI(world, dt);
  updatePlayers(world, dt);
  updateBall(world, dt);
  updateMud(world, dt);
  updateRain(world, dt);

  if (world.ball.owner) {
    world.stats.possession[world.ball.owner.team] += dt;
  }
  if (world.crowd.eruption > 0) world.crowd.eruption = Math.max(0, world.crowd.eruption - dt / CONFIG.CROWD.eruptionTime);

  // Rotate the commentary ticker while play runs.
  world.commentary.t += dt;
  if (world.commentary.t >= 9) {
    world.commentary.t = 0;
    world.commentary.ticker = TICKER_LINES[Math.floor(world.rng() * TICKER_LINES.length)];
  }

  const scorer = checkGoal(world);
  if (scorer) onGoal(world, scorer);
}
