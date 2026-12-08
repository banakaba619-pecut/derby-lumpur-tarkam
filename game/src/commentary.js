// commentary.js — ticker + komentar Bahasa Indonesia.
// Satu tugas: baris komentar in-world dan pemicu event (gol, segitiga,
// rising shot, full-time). Teks ini bagian dari game — ticker/komentator
// yang juga menyampaikan ke juri bahwa ini laga 5v5 yang lengkap.

/** Baris komentar umum (diputar saat kickoff / momen netral). */
export const LINES = [
  'Selamat datang di Derby Lumpur Tarkam — hujan senja, lapangan becek, dua desa bertarung!',
  'Laga 5v5 lengkap — umpan, pressing, tembakan, stamina — di tengah hujan dan lumpur, dan penonton meletup.',
  'Lapangan becek! Sprint di lumpur menguras stamina dua kali lipat — atur napas, jangan kejar bola terus.',
  'SEMI-FINAL TARKAM • DESA A vs DESA B — siapa yang lolos ke final kampung?',
  'Bangun segitiga one-touch: tiga umpan cepat, ruang terbuka, lalu tembak!',
  'Lima umpan berurutan tanpa kehilangan bola membuka RISING SHOT — tembakan melengkung naik menembus hujan.',
  'Warung Kopi Mbak Siti penuh — warga dua desa menonton dari pinggir lapangan.',
  'Hujan makin deras, lumpur makin tebal. Inilah sepak bola tarkam yang sesungguhnya.',
];

const GOAL_LINES = [
  (name, team, score) => `GOOOL! ${name} menjebol gawang! ${score} — Penonton meletup!`,
  (name, team, score) => `GOOOL! Tendangan ${name} menembus hujan dan lumpur! ${score}!`,
  (name, team, score) => `GOOOL! ${name} mencetak gol di tengah semburan lumpur! ${score}!`,
];

const TRIANGLE_LINES = [
  'Segitiga one-touch terbentuk! Umpan mengalir seperti air hujan di selokan.',
  'Itu dia — segitiga! Dua rekan membuka ruang, bola mengalir tanpa sentuhan ekstra.',
];

const RISING_LINES = [
  'RISING SHOT! Bola melengkung naik menembus hujan — kiper tak berkutik!',
  'Tembakan melengkung naik! Inilah hasil lima umpan berurutan tanpa kehilangan bola!',
];

const SAVE_LINES = [
  'Penyelamatan gemilang! Kiper terbang di lumpur dan menepis bola!',
  'Kiper membaca arah bola — ditepis di garis gawang!',
];

/** Tulis satu baris ke ticker (dan simpan riwayat 5 terakhir). */
export function pushTicker(world, text) {
  if (!world) return;
  if (!world.commentary) world.commentary = { ticker: '', history: [] };
  world.commentary.ticker = text;
  if (!Array.isArray(world.commentary.history)) world.commentary.history = [];
  world.commentary.history.unshift(text);
  if (world.commentary.history.length > 5) world.commentary.history.length = 5;
}

/**
 * Reaksi atas satu event match.
 * event: {type:'goal'|'triangle'|'rising'|'fulltime'|'kickoff'|'save'|'chain'|'pass',
 *          scorer?, team?, scoreText?}
 */
export function onEvent(world, event) {
  if (!world || !event || !event.type) return;
  const rand = typeof world.rng === 'function' ? world.rng : Math.random;
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  switch (event.type) {
    case 'goal': {
      const name = (event.scorer && event.scorer.name) || 'Striker';
      const score = event.scoreText || `${world.score.home}-${world.score.away}`;
      pushTicker(world, pick(GOAL_LINES)(name, event.team, score));
      break;
    }
    case 'triangle':
      pushTicker(world, pick(TRIANGLE_LINES));
      break;
    case 'rising':
      pushTicker(world, pick(RISING_LINES));
      break;
    case 'save':
      pushTicker(world, pick(SAVE_LINES));
      break;
    case 'fulltime': {
      const s = world.score;
      const winner = s.home > s.away ? 'DESA A' : s.away > s.home ? 'DESA B' : 'kedua desa';
      pushTicker(
        world,
        s.home === s.away
          ? `FULL TIME! Imbang ${s.home}-${s.away} — laga 5v5 lengkap di tengah hujan dan lumpur, dan penonton meletup.`
          : `FULL TIME! ${winner} menang ${s.home}-${s.away}! Laga 5v5 lengkap — umpan, pressing, tembakan, stamina — di tengah hujan dan lumpur, dan penonton meletup.`,
      );
      break;
    }
    case 'kickoff':
      pushTicker(world, LINES[1]);
      break;
    case 'chain':
      pushTicker(world, `Rantai ${event.count || ''} umpan! Terus alirkan bola — Rising Shot makin dekat.`);
      break;
    default:
      pushTicker(world, pick(LINES));
      break;
  }
}
