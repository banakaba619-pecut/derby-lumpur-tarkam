// Teams and the 1-2-1 formation: 1 goalkeeper + 2 defenders + 1 midfielder + 1 striker per
// side. Home (DESA A, red-white) defends the left goal; away (DESA B, blue) the right.
// `homeX/homeY` is the formation anchor the AI returns to; x/y is the live position.
import { CONFIG } from './config.js';
import { PITCH } from './pitch.js';

const HOME_NAMES = ['Slamet', 'Budi', 'Agus', 'Joko', 'Rudi'];
const AWAY_NAMES = ['Andi', 'Dedi', 'Eko', 'Fajar', 'Hendra'];
const HOME_NUMBERS = [1, 4, 5, 8, 9];
const AWAY_NUMBERS = [1, 3, 6, 7, 10];

/** Base speed per role (px/s); a small seeded jitter keeps players distinct. */
const ROLE_SPEED = { GK: 205, DF: 232, MF: 250, FW: 266 };

/** Formation anchors as fractions of the pitch, measured from the team's own goal line. */
const SPOTS = {
  GK: { fx: 0.03, fy: 0.5 },
  DF: [
    { fx: 0.24, fy: 0.3 },
    { fx: 0.24, fy: 0.7 },
  ],
  MF: { fx: 0.44, fy: 0.5 },
  FW: { fx: 0.62, fy: 0.5 },
};

function makePlayer(rng, id, team, role, number, name, spot) {
  const fromLeft = team === 'home';
  const fx = fromLeft ? spot.fx : 1 - spot.fx;
  const x = PITCH.x + fx * PITCH.width;
  const y = PITCH.y + spot.fy * PITCH.height;
  return {
    id,
    team,
    role,
    number,
    name,
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    stamina: 100,
    staminaUsed: 0,
    speed: ROLE_SPEED[role] + (rng() - 0.5) * 12,
    hasBall: false,
    sprinting: false,
    sliding: false,
    slideT: 0,
    tackleCd: 0,
    diving: false,
    diveT: 0,
  };
}

export function createTeams(rng) {
  const players = [];
  const roles = ['GK', 'DF', 'DF', 'MF', 'FW'];
  for (let i = 0; i < 5; i += 1) {
    const role = roles[i];
    const spot = role === 'DF' ? SPOTS.DF[i - 1] : SPOTS[role];
    players.push(makePlayer(rng, `home-${i}`, 'home', role, HOME_NUMBERS[i], HOME_NAMES[i], spot));
  }
  for (let i = 0; i < 5; i += 1) {
    const role = roles[i];
    const spot = role === 'DF' ? SPOTS.DF[i - 1] : SPOTS[role];
    players.push(makePlayer(rng, `away-${i}`, 'away', role, AWAY_NUMBERS[i], AWAY_NAMES[i], spot));
  }
  return players;
}
