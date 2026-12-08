import { DIFFICULTY, TITLE_BUTTONS, difficultyOf } from './config.js';

// render.js — semua gambar Derby Lumpur Tarkam.
// Satu tugas: world + ctx masuk, piksel keluar. Menggambar pitch hijau
// bergaris + marking putih lengkap, patch lumpur + jejak slide, gawang,
// ad boards fiktif, figur pemain humanoid + nama, bola (terbaca saat
// cepat, dengan z/arc), garis segitiga one-touch, HUD lengkap (scoreboard,
// stamina, shape meter, kotak progres rantai 5, ticker, kontrol), hujan +
// riak, crowd dot + confetti, banner GOOOL!, title screen TERANG (pitch
// tetap terlihat), FULL TIME + stats, dan panel jeda.
// Lapangan logis 1280x720; skala ke ukuran canvas apa pun.
// Geometri mengikuti pitch.js / CONFIG: PITCH x70 y96 w1140 h528,
// tengah (640,360), mulut gawang 275-445 (lebar 170), kedalaman 26.

const W = 1280;
const H = 720;
const PITCH = { x: 70, y: 96, w: 1140, h: 528 }; // x 70-1210, y 96-624
const CX = PITCH.x + PITCH.w / 2; // 640
const CY = PITCH.y + PITCH.h / 2; // 360
const GOAL = { top: 275, bottom: 445, depth: 26 };
const ADS = ['WARUNG KOPI MBAK SITI', 'TOKO KELONTONG', 'MAKE.FUN CUP', 'ES TEH MANIS', 'BAKSO PAK DE'];
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

const KIT = {
  home: { body: '#d7263d', trim: '#f4f1e6', number: '#ffffff' },
  away: { body: '#2563eb', trim: '#dbeafe', number: '#ffffff' },
  homeGK: { body: '#f2c94c', trim: '#7c2d12', number: '#1c1917' },
  awayGK: { body: '#14b8a6', trim: '#042f2e', number: '#ffffff' },
};

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function render(world, ctx) {
  if (!world || !ctx) return;
  const canvas = ctx.canvas || { width: W, height: H };
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const ox = (canvas.width - W * scale) / 2;
  const oy = (canvas.height - H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#171226';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.textBaseline = 'alphabetic';

  const fonts = new Map();
  function text(s, x, y, size, color, align, weight) {
    const key = `${weight || 'bold'} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 'bold'} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(s, x, y);
  }
  function textOutlined(s, x, y, size, color, align, weight) {
    const key = `${weight || 'bold'} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 'bold'} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.textAlign = align || 'left';
    ctx.lineWidth = Math.max(3, size / 7);
    ctx.strokeStyle = 'rgba(10,10,16,0.85)';
    ctx.strokeText(s, x, y);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // ---------- langit senja + tribun ----------
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#241a3d');
  sky.addColorStop(0.45, '#6b3a52');
  sky.addColorStop(1, '#c96f3b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const crowd = world.crowd || { dots: [], eruption: 0, confetti: [] };
  for (const dot of crowd.dots || []) {
    ctx.fillStyle = dot.color || '#f4f1e6';
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, typeof dot.r === 'number' ? dot.r : 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- ad boards fiktif ----------
  function adStrip(y, h) {
    const bw = PITCH.w / ADS.length;
    for (let i = 0; i < ADS.length; i += 1) {
      const x = PITCH.x + i * bw;
      ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#fde68a';
      ctx.fillRect(x + 2, y, bw - 4, h);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2, y, bw - 4, h);
      text(ADS[i], x + bw / 2, y + h / 2 + 5, 13, '#1e293b', 'center');
    }
  }
  adStrip(72, 22);
  adStrip(626, 22);

  // ---------- pitch hijau bergaris ----------
  const stripeW = PITCH.w / 10;
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3f8f3a' : '#378233';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }
  // Patch lumpur + genangan di bawah marking agar marking tetap terbaca.
  const mud = world.mud || { patches: [], trails: [] };
  for (const p of mud.patches || []) {
    ctx.fillStyle = 'rgba(107,74,47,0.85)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(84,55,31,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x - p.r * 0.2, p.y + p.r * 0.12, p.r * 0.55, p.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(147,197,253,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + p.r * 0.25, p.y - p.r * 0.15, p.r * 0.35, p.r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const t of mud.trails || []) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle || 0);
    ctx.globalAlpha = clamp(t.alpha == null ? 0.7 : t.alpha, 0, 1);
    ctx.fillStyle = '#5b3a1e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // ---------- marking putih lengkap (pitch.js: box 150x300, six-yard 62x190) ----------
  ctx.strokeStyle = 'rgba(238,243,230,0.95)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  line(CX, PITCH.y, CX, PITCH.y + PITCH.h);
  ctx.beginPath();
  ctx.arc(CX, CY, 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(238,243,230,0.95)';
  ctx.beginPath();
  ctx.arc(CX, CY, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - 150;
    ctx.strokeRect(bx, CY - 150, 150, 300);
    const gx = left ? PITCH.x : PITCH.x + PITCH.w - 62;
    ctx.strokeRect(gx, CY - 95, 62, 190);
    const spotX = left ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
    ctx.beginPath();
    ctx.arc(spotX, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, CY, 92, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }

  // ---------- gawang + jaring ----------
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gy = GOAL.top + 16; gy < GOAL.bottom; gy += 16) line(gx, gy, gx + GOAL.depth, gy);
    for (let gxx = gx + 8; gxx < gx + GOAL.depth; gxx += 8) line(gxx, GOAL.top, gxx, GOAL.bottom);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left ? PITCH.x - 3 : PITCH.x + PITCH.w - 3, GOAL.top - 3, 6, 6);
    ctx.fillRect(left ? PITCH.x - 3 : PITCH.x + PITCH.w - 3, GOAL.bottom - 3, 6, 6);
  }

  // ---------- garis segitiga one-touch ----------
  const players = Array.isArray(world.players) ? world.players : [];
  const ball = world.ball || { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null };
  function nearestMates(carrier, n) {
    return players
      .filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK')
      .sort((a, b) => (a.x - carrier.x) ** 2 + (a.y - carrier.y) ** 2 - ((b.x - carrier.x) ** 2 + (b.y - carrier.y) ** 2))
      .slice(0, n);
  }
  if (world.phase === 'play' || world.phase === 'goal') {
    const carrier = ball.owner || null;
    if (carrier) {
      const mates = nearestMates(carrier, 2);
      if (mates.length === 2) {
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(carrier.x, carrier.y);
        ctx.lineTo(mates[0].x, mates[0].y);
        ctx.lineTo(mates[1].x, mates[1].y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  // Segitiga yang baru terbentuk: garis tebal + label +TRIANGLE.
  if (world.triangle && world.triangle.t > 0) {
    const tr = world.triangle;
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(tr.a.x, tr.a.y);
    ctx.lineTo(tr.b.x, tr.b.y);
    ctx.lineTo(tr.c.x, tr.c.y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    const gx = (tr.a.x + tr.b.x + tr.c.x) / 3;
    const topY = Math.min(tr.a.y, tr.b.y, tr.c.y);
    textOutlined('+TRIANGLE', gx, topY - 16, 20, '#facc15', 'center');
  }

  // ---------- pemain: figur humanoid sederhana (kepala + badan + kaki) ----------
  // Figur ~37 px di canvas 1280x720 (~25 px di fit 1024) — kepala + badan +
  // kaki, kit dua warna kontras + nomor di badan, bayangan di bawah kaki,
  // ring seleksi + label nama di pemain aktif, kiper warna mencolok yang
  // diving (p.diving) / sliding (p.sliding) digambar rebah searah gerak.
  const controlledId = world.controlledId || world.activePlayerId;
  const SKIN = '#e8b88a';
  const HAIR = '#2f2320';
  const SOCKS = '#1f2937';
  const SHOES = '#111827';
  function drawFigure(p, kit) {
    // Bayangan di bawah kaki (tidak ikut rotasi).
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, p.diving || p.sliding ? 16 : 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y - 5);
    let rot = 0;
    if ((p.diving || p.sliding) && Math.hypot(p.vx || 0, p.vy || 0) > 30) {
      rot = Math.atan2(p.vy, p.vx) + Math.PI / 2;
    } else if (p.diving || p.sliding) {
      rot = p.team === 'home' ? -Math.PI / 2 : Math.PI / 2;
    }
    ctx.rotate(rot);
    // Lengan (di belakang badan).
    ctx.strokeStyle = kit.body;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    line(-9, -4, -13, 5);
    line(9, -4, 13, 5);
    // Kaki + sepatu.
    ctx.fillStyle = SOCKS;
    ctx.fillRect(-6.5, 8, 4.5, 9);
    ctx.fillRect(2, 8, 4.5, 9);
    ctx.fillStyle = SHOES;
    ctx.fillRect(-7.5, 16, 6, 3);
    ctx.fillRect(1.5, 16, 6, 3);
    // Badan (jersey) + garis trim + nomor.
    ctx.fillStyle = kit.body;
    roundRect(-10, -6, 20, 15, 5);
    ctx.fill();
    ctx.fillStyle = kit.trim;
    ctx.fillRect(-10, 4, 20, 2.5);
    text(String(p.number || ''), 0, 5, 11, kit.number, 'center');
    // Kepala + rambut.
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(0, -12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = HAIR;
    ctx.beginPath();
    ctx.arc(0, -12.5, 5.5, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }
  for (const p of players) {
    const kit = p.role === 'GK' ? (p.team === 'home' ? KIT.homeGK : KIT.awayGK) : (p.team === 'home' ? KIT.home : KIT.away);
    if (p.id === controlledId && world.phase === 'play') {
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y - 5, 23, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 27);
      ctx.lineTo(p.x - 6, p.y - 37);
      ctx.lineTo(p.x + 6, p.y - 37);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    if (ball.owner === p) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 5, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawFigure(p, kit);
    if (p.name) textOutlined(p.name, p.x, p.y + 29, 10, '#ffffff', 'center', '600');
  }

  // ---------- bola (terbaca saat cepat, dengan z/arc) ----------
  const speed = Math.hypot(ball.vx || 0, ball.vy || 0);
  const bx = ball.x;
  const by = ball.y - (ball.z || 0);
  if (speed > 420) {
    for (let i = 1; i <= 3; i += 1) {
      ctx.fillStyle = `rgba(255,255,255,${0.28 - i * 0.07})`;
      ctx.beginPath();
      ctx.arc(bx - (ball.vx / speed) * i * 14, by - (ball.vy / speed) * i * 14, 7 - i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(bx, ball.y + 6, 8 - clamp((ball.z || 0) / 12, 0, 4), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
  ctx.fill();
  if ((ball.z || 0) > 4) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    line(bx, by + 9, bx, ball.y + 4);
    ctx.setLineDash([]);
  }
  // Indikator charge di atas penembak.
  if (world.shotCharge > 0 && ball.owner && world.phase === 'play') {
    const p = ball.owner;
    const wBar = 56;
    ctx.fillStyle = 'rgba(10,14,24,0.8)';
    roundRect(p.x - wBar / 2, p.y - 56, wBar, 10, 5);
    ctx.fill();
    ctx.fillStyle = world.passChain && world.passChain.risingReady ? '#facc15' : '#fb923c';
    roundRect(p.x - wBar / 2 + 2, p.y - 54, (wBar - 4) * clamp(world.shotCharge, 0, 1), 6, 3);
    ctx.fill();
    if (world.passChain && world.passChain.risingReady) textOutlined('RISING!', p.x, p.y - 62, 13, '#facc15', 'center');
  }

  // ---------- hujan + riak ----------
  const rain = world.rain || { drops: [], ripples: [] };
  ctx.strokeStyle = 'rgba(190,205,255,0.5)';
  ctx.lineWidth = 1.5;
  for (const d of rain.drops || []) {
    line(d.x, d.y, d.x - (d.len || 14) * 0.28, d.y + (d.len || 14));
  }
  for (const r of rain.ripples || []) {
    ctx.strokeStyle = `rgba(190,205,255,${clamp(r.alpha == null ? 0.4 : r.alpha, 0, 1)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ---------- confetti ----------
  for (const piece of crowd.confetti || []) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot || 0);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }

  // ---------- HUD: scoreboard SELALU di atas ----------
  const score = world.score || { home: 0, away: 0 };
  ctx.fillStyle = 'rgba(8,12,22,0.88)';
  roundRect(340, 8, 600, 52, 12);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  roundRect(340, 8, 600, 52, 12);
  ctx.stroke();
  text(`DESA A  ${score.home} – ${score.away}  DESA B`, 640, 33, 26, '#ffffff', 'center');
  text(`SEMI-FINAL TARKAM  •  ${clockText(world.time == null ? 120 : world.time)}  •  BABAK ${world.half || 1}`, 640, 53, 14, '#facc15', 'center');

  // Tag difficulty kecil di kanan scoreboard (x 948-1036, y 12-56): scoreboard
  // berakhir x=940, ad boards mulai y=72 — pill ini tidak menabrak keduanya.
  ctx.fillStyle = 'rgba(8,12,22,0.88)';
  roundRect(948, 12, 88, 44, 10);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  roundRect(948, 12, 88, 44, 10);
  ctx.stroke();
  text(difficultyOf(world).label, 992, 41, 17, '#facc15', 'center');

  // ---------- HUD bawah: stamina, shape, rantai, ticker, kontrol ----------
  ctx.fillStyle = 'rgba(8,12,22,0.86)';
  roundRect(8, 668, 1264, 48, 10);
  ctx.fill();
  const pc = world.passChain || { count: 0, best: 0, risingReady: false };
  const shape = world.shape || { value: 50, label: 'SHAPE 2-1-1 BALANCE' };
  const controlled = players.find((p) => p.id === controlledId) || ball.owner || players[3] || null;
  const stamina = controlled ? clamp(controlled.stamina == null ? 100 : controlled.stamina, 0, 100) : 100;
  // Stamina bar.
  text('STAMINA', 24, 680, 12, '#94a3b8', 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(24, 686, 200, 12, 6);
  ctx.fill();
  ctx.fillStyle = stamina > 50 ? '#22c55e' : stamina > 25 ? '#facc15' : '#ef4444';
  if (stamina > 0) {
    roundRect(24, 686, 200 * (stamina / 100), 12, 6);
    ctx.fill();
  }
  text(controlled ? `#${controlled.number || ''} ${controlled.name || ''} ${Math.round(stamina)}%` : 'STAMINA 100%', 232, 697, 12, '#e2e8f0', 'left');
  // Shape meter.
  text('SHAPE', 420, 680, 12, '#94a3b8', 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(420, 686, 150, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#22d3ee';
  roundRect(420, 686, 150 * clamp(shape.value, 0, 100) / 100, 12, 6);
  ctx.fill();
  text(`${shape.value}  ${shape.label}`, 578, 697, 12, '#e2e8f0', 'left');
  // Kotak progres rantai 5.
  text('UMPAN', 830, 680, 12, '#94a3b8', 'left');
  for (let i = 0; i < 5; i += 1) {
    const filled = i < Math.min(5, pc.count);
    ctx.fillStyle = filled ? '#facc15' : 'rgba(255,255,255,0.15)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    roundRect(830 + i * 26, 686, 22, 12, 3);
    ctx.fill();
    ctx.stroke();
  }
  if (pc.risingReady) {
    textOutlined('RISING SHOT READY!', 966, 697, 13, '#facc15', 'left');
  } else {
    text(`${Math.min(5, pc.count)}/5 menuju Rising Shot`, 966, 697, 12, '#94a3b8', 'left');
  }
  // Ticker (berjalan) + kontrol.
  const ticker = (world.commentary && world.commentary.ticker) || 'Selamat datang di Derby Lumpur Tarkam!';
  const elapsed = typeof world.elapsed === 'number' ? world.elapsed : 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(16, 703, 800, 12);
  ctx.clip();
  const tickerText = `▶ ${ticker}`;
  const tw = ctx.measureText(tickerText).width;
  const offset = (elapsed * 42) % (tw + 240);
  text(tickerText, 816 - offset, 714, 13, '#fde68a', 'left', '600');
  ctx.restore();
  // Baris kontrol: huruf lebih kecil + margin kanan 24 px dari tepi frame
  // supaya tidak terpotong di tepi (dulu rata kanan di 1264, 12 px).
  text('WASD • X umpan • SPASI tembak • SHIFT sprint • C tackle • P jeda', 1256, 714, 11, '#94a3b8', 'right', '600');

  // ---------- banner GOOOL! + REPLAY ----------
  const banner = world.goalBanner || { active: false, text: '', t: 0 };
  if (banner.active && world.phase === 'goal') {
    const pulse = 1 + Math.sin((banner.t || 0) * 6) * 0.05;
    ctx.save();
    ctx.translate(CX, 300);
    ctx.scale(pulse, pulse);
    textOutlined(banner.text || 'GOOOL!', 0, 0, 92, '#facc15', 'center');
    ctx.restore();
    const scorer = world.lastScorer ? `${world.lastScorer.name} mencetak gol untuk ${world.lastScorer.team === 'home' ? 'DESA A' : 'DESA B'}!` : '';
    if (scorer) textOutlined(scorer, CX, 348, 22, '#ffffff', 'center');
    textOutlined(`DESA A ${score.home} – ${score.away} DESA B`, CX, 378, 20, '#fde68a', 'center');
    ctx.fillStyle = 'rgba(8,12,22,0.85)';
    roundRect(CX - 90, 400, 180, 40, 20);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    roundRect(CX - 90, 400, 180, 40, 20);
    ctx.stroke();
    text('▶ REPLAY', CX, 427, 20, '#facc15', 'center');
  }

  // ---------- panel: title TERANG, jeda, full-time ----------
  function panel(x, y, w, h) {
    // Panel tembus pandang: pitch tetap terlihat di baliknya.
    ctx.fillStyle = 'rgba(10,14,26,0.62)';
    roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(250,204,21,0.8)';
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 16);
    ctx.stroke();
  }
  if (world.phase === 'title') {
    panel(230, 128, 820, 420);
    textOutlined('DERBY LUMPUR TARKAM', 640, 196, 52, '#facc15', 'center');
    text('5v5 • Hujan Senja • Lapangan Becek', 640, 232, 20, '#ffffff', 'center');
    text('SEMI-FINAL TARKAM — DESA A vs DESA B', 640, 262, 18, '#fde68a', 'center');
    text('Bangun segitiga one-touch, rangkai 5 umpan, lepaskan Rising Shot.', 640, 300, 16, '#e2e8f0', 'center');
    text('Sprint di lumpur menguras stamina 2x — sliding tackle tinggalkan jejak.', 640, 326, 16, '#e2e8f0', 'center');
    text('WASD / Panah gerak  •  X umpan  •  SPASI tahan = charge tembakan', 640, 372, 16, '#ffffff', 'center');
    text('SHIFT sprint  •  C sliding tackle  •  P jeda', 640, 398, 16, '#ffffff', 'center');
    // Pilih kesulitan: caption kecil + 3 tombol (TITLE_BUTTONS, config.js).
    text('PILIH KESULITAN — tekan 1/2/3 atau klik', 640, 413, 12, '#fde68a', 'center');
    for (const btn of TITLE_BUTTONS) {
      const diff = DIFFICULTY[btn.difficulty];
      const selected = difficultyOf(world) === diff;
      ctx.fillStyle = selected ? '#facc15' : 'rgba(10,14,26,0.85)';
      roundRect(btn.x, btn.y, btn.w, btn.h, 9);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      roundRect(btn.x, btn.y, btn.w, btn.h, 9);
      ctx.stroke();
      text(`${diff.key} • ${diff.label}`, btn.x + btn.w / 2, btn.y + 24, 16, selected ? '#1c1917' : '#facc15', 'center');
    }
    const blink = Math.floor(elapsed * 2) % 2 === 0;
    if (blink) text('Tekan ENTER atau klik untuk KICKOFF', 640, 490, 22, '#facc15', 'center');
    text('Laga 5v5 lengkap — umpan, pressing, tembakan, stamina — di tengah hujan dan lumpur, dan penonton meletup.', 640, 524, 13, '#94a3b8', 'center');
  } else if (world.phase === 'paused') {
    panel(440, 240, 400, 190);
    textOutlined('JEDA', 640, 310, 48, '#ffffff', 'center');
    text('Hujan menunggu. Lumpur menunggu.', 640, 348, 16, '#e2e8f0', 'center');
    text('Tekan P / ENTER untuk lanjut', 640, 388, 16, '#facc15', 'center');
  } else if (world.phase === 'fulltime') {
    const stats = world.stats || { shots: { home: 0, away: 0 }, possession: { home: 0, away: 0 }, triangles: 0, bestChain: 0, staminaUsed: 0 };
    const possTotal = (stats.possession.home || 0) + (stats.possession.away || 0);
    const possHome = possTotal > 0 ? Math.round((stats.possession.home / possTotal) * 100) : 50;
    panel(280, 120, 720, 440);
    textOutlined('FULL TIME', 640, 182, 48, '#facc15', 'center');
    text(`DESA A  ${score.home} – ${score.away}  DESA B`, 640, 228, 30, '#ffffff', 'center');
    const winner = score.home > score.away ? 'DESA A lolos ke FINAL TARKAM!' : score.away > score.home ? 'DESA B lolos ke FINAL TARKAM!' : 'Imbang — dua desa berbagi lumpur!';
    text(winner, 640, 262, 18, '#fde68a', 'center');
    const rows = [
      ['Tembakan', `${stats.shots.home} – ${stats.shots.away}`],
      ['Penguasaan bola', `${possHome}% – ${100 - possHome}%`],
      ['Segitiga one-touch', `${stats.triangles}`],
      ['Rantai umpan terbaik', `${stats.bestChain} umpan`],
      ['Stamina terpakai', `${Math.round(stats.staminaUsed || 0)}%`],
    ];
    rows.forEach((row, i) => {
      const y = 306 + i * 30;
      text(row[0], 360, y, 17, '#cbd5e1', 'left');
      text(row[1], 920, y, 17, '#ffffff', 'right');
    });
    const blink = Math.floor(elapsed * 2) % 2 === 0;
    if (blink) text('Tekan ENTER untuk main lagi', 640, 500, 20, '#facc15', 'center');
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
