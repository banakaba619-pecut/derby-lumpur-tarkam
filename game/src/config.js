// Derby Lumpur Tarkam — all tuning numbers, palette and field dimensions in one place.
// The logical field is a fixed 1280x720 area; the renderer scales it to the window, so no
// rule below depends on the screen size. Every other module reads tuning from here.
export const CONFIG = {
  /** Logical field size (renderer scale target). */
  W: 1280,
  H: 720,
  /** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
  STEP: 1 / 60,
  /** Match length, in seconds (2:00, counts down). */
  MATCH_LENGTH: 120,

  /** Pitch rectangle inside the field (room around it for crowd + ad boards). */
  PITCH: { x: 70, y: 96, width: 1140, height: 528 },

  /** Goals: mouth width along the goal line, depth of the net. */
  GOAL: { width: 170, depth: 26, postRadius: 6 },

  PLAYER: {
    radius: 16,
    /** Base walk/run speed, px/s. Role speed offsets live in teams.js. */
    speed: 235,
    sprintMultiplier: 1.45,
    /** Slide-tackle burst speed multiplier and how long the slide lasts (s). */
    slideSpeed: 2.2,
    slideTime: 0.35,
    tackleCooldown: 2.5,
    tackleRadius: 36,
    pickupRadius: 24,
    /** How fast a player is slowed while sliding through mud (friction). */
    slideFriction: 1.4,
  },

  BALL: {
    radius: 9,
    /** Exponential friction (1/s) on grass; mud uses MUD.ballFriction. */
    friction: 0.9,
    airFriction: 0.25,
    /** Bounce damping off the touchlines and goal posts. */
    bounce: 0.55,
    postBounce: 0.7,
    /** Gravity for the shot arc (px/s^2); a rising shot gets vz from SHOT below. */
    gravity: 900,
    /** Below this speed the ball is treated as stopped. */
    stopSpeed: 12,
    /** Seconds after a kick/pass during which nobody can pick the ball up. */
    freeTime: 0.18,
    /** Max ball speed, px/s (hard clamp). */
    maxSpeed: 980,
  },

  SHOT: {
    /** Base shot speed and arc for a normal shot. */
    power: 640,
    arc: 240,
    /** Charged / rising shot: faster and climbs higher ("a shot that rises"). */
    risingPower: 860,
    risingArc: 430,
    /** Pass speed scales with distance; this is the base. */
    passPower: 420,
    passPowerPerPx: 0.55,
  },

  STAMINA: {
    /** Stamina drained per second of sprinting on grass. */
    sprintDrain: 22,
    /** Sprinting in mud costs this many times more. */
    mudMultiplier: 2,
    /** Stamina recovered per second while not sprinting. */
    regen: 9,
    /** Below this, the player is exhausted and runs slower. */
    lowThreshold: 20,
    exhaustedMultiplier: 0.8,
  },

  MUD: {
    /** Player speed multiplier while standing in a mud patch. */
    playerSlow: 0.55,
    /** Ball friction (1/s) while rolling through mud. */
    ballFriction: 2.4,
    patchCount: 14,
    minRadius: 26,
    maxRadius: 70,
    /** Slide trails fade out over this many seconds. */
    trailFade: 4,
    maxTrails: 40,
  },

  RAIN: {
    dropCount: 110,
    speedMin: 520,
    speedMax: 820,
    /** Horizontal drift as a fraction of fall speed (wind slants the rain). */
    slant: 0.32,
    rippleRate: 6,
    maxRipples: 24,
  },

  AI: {
    /** How far (px) an AI player strays from its formation anchor toward the ball. */
    anchorShift: 0.3,
    pressRadius: 320,
    /** Second presser only closes in this close to the carrier. */
    secondPressRadius: 150,
    /** Opponent shoots when this close (px) to the goal it attacks. */
    shootRange: 300,
    /** Opponent passes when a defender gets this close (px). */
    passUnderPressure: 42,
    /** Goalkeeper starts diving when a fast ball is this close (px). */
    diveRange: 260,
    diveSpeed: 520,
    saveRadius: 30,
  },

  CROWD: {
    dots: 260,
    /** Seconds the eruption (confetti + noise) lasts after a goal. */
    eruptionTime: 3,
  },

  PALETTE: {
    backdrop: '#1c2436',
    sky: '#2b3a55',
    dusk: '#e8915a',
    pitchA: '#3f8f3a',
    pitchB: '#378233',
    pitchLine: '#eef3e6',
    mud: '#6b4a2f',
    mudDark: '#54371f',
    mudLight: '#8a6742',
    home: '#d7263d',
    homeTrim: '#f4f1e6',
    away: '#2563eb',
    awayTrim: '#dbeafe',
    ball: '#f8fafc',
    ballShadow: 'rgba(0,0,0,0.35)',
    rain: 'rgba(174,194,224,0.55)',
    ripple: 'rgba(190,210,235,0.5)',
    adBoard: '#f8e16c',
    adBoardText: '#1f2937',
    hudBg: 'rgba(12,18,32,0.82)',
    text: '#f4f1e6',
    muted: '#b8c0cc',
    gold: '#f2c94c',
    goalBanner: '#f2c94c',
    crowd: ['#e2622b', '#f2c94c', '#4fc3f7', '#e5534b', '#f4f1e6', '#7bc96f', '#c084fc'],
  },

  FONT: 'system-ui, -apple-system, "Segoe UI", sans-serif',

  /** Home / away display names used by the HUD and commentary. */
  TEAMS: {
    home: { name: 'DESA A', short: 'DSA', color: '#d7263d' },
    away: { name: 'DESA B', short: 'DSB', color: '#2563eb' },
  },
};

/** Convenience aliases so other modules can import the small pieces directly. */
export const STEP = CONFIG.STEP;
export const FIELD = { width: CONFIG.W, height: CONFIG.H };
export const PALETTE = CONFIG.PALETTE;
export const STAMINA_CFG = CONFIG.STAMINA;

/**
 * Difficulty levels — pure parameter tuning, no new logic or modes.
 * PRO is the baseline exactly as shipped before (every multiplier 1, mud
 * playerSlow 0.55, mud stamina 2x), so default play is unchanged.
 * AMATEUR softens the away side and eases the human's stamina/mud cost;
 * LEGEND sharpens the away side and raises the human's stamina/mud cost.
 */
export const DIFFICULTY = {
  amateur: {
    label: 'AMATEUR', key: '1',
    awaySpeed: 0.82, press: 0.75, shootRange: 0.8, awayShot: 0.85,
    keeper: 0.85, staminaDrain: 0.7, mudPlayerSlow: 0.7, mudStamina: 1.2,
  },
  pro: {
    label: 'PRO', key: '2',
    awaySpeed: 1, press: 1, shootRange: 1, awayShot: 1,
    keeper: 1, staminaDrain: 1, mudPlayerSlow: 0.55, mudStamina: 2,
  },
  legend: {
    label: 'LEGEND', key: '3',
    awaySpeed: 1.18, press: 1.3, shootRange: 1.25, awayShot: 1.15,
    keeper: 1.15, staminaDrain: 1.35, mudPlayerSlow: 0.5, mudStamina: 2,
  },
};

/** The difficulty table entry for a world; unknown / missing → PRO baseline. */
export function difficultyOf(world) {
  if (world && typeof world.difficulty === 'string' && DIFFICULTY[world.difficulty]) {
    return DIFFICULTY[world.difficulty];
  }
  return DIFFICULTY.pro;
}

/**
 * Title-screen difficulty buttons, logical 1280x720 coords, shared by
 * render.js (draw) and match.js (hit-test). Row y 420-456, three 160-wide
 * buttons with 16px gaps, centred on x=640 (384 + 512 = 896, centre 640).
 * Panel is (230,128,820,420) → y 128-548; kickoff blink sits at ~490 and
 * the ticker at ~524, clear of the buttons.
 */
export const TITLE_BUTTONS = [
  { difficulty: 'amateur', x: 384, y: 420, w: 160, h: 36 },
  { difficulty: 'pro', x: 560, y: 420, w: 160, h: 36 },
  { difficulty: 'legend', x: 736, y: 420, w: 160, h: 36 },
];
