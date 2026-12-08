// shape-meter.js — menghitung LIVE SHAPE dari geometri tim di lapangan.
// Satu tugas: nilai 0-100 + label formasi, dari luas segitiga (pembawa bola +
// 2 rekan terdekat) dan sebaran seluruh tim. Dipanggil tiap frame; hasilnya
// disimpan di world.shape dan digambar render.js sebagai shape meter.

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function triangleArea(a, b, c) {
  return Math.abs(a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y)) / 2;
}

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Hitung shape tim yang sedang menguasai bola.
 * @param {object} world - state match (kontrak world)
 * @returns {{value:number,label:string}} nilai 0-100 + label mis. "SHAPE 2-1-1 BALANCE"
 */
export function computeShape(world) {
  const fallback = { value: 50, label: 'SHAPE 2-1-1 BALANCE' };
  if (!world || !Array.isArray(world.players) || world.players.length === 0) {
    world.shape = fallback;
    return world.shape;
  }
  const ball = world.ball || { x: 640, y: 360 };
  const owner = ball.owner || null;
  // Pembawa bola: pemilik bola, atau pemain terdekat bola bila bola lepas.
  let carrier = owner;
  if (!carrier) {
    let best = Infinity;
    for (const p of world.players) {
      const d = distance(p, ball);
      if (d < best) {
        best = d;
        carrier = p;
      }
    }
  }
  if (!carrier) {
    world.shape = fallback;
    return world.shape;
  }
  const mates = world.players
    .filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK')
    .sort((a, b) => distance(a, carrier) - distance(b, carrier));
  const m1 = mates[0] || carrier;
  const m2 = mates[1] || m1;
  // 1) Luas segitiga pembawa + 2 rekan terdekat (0..~12000 px^2 di lapangan ini).
  const area = triangleArea(carrier, m1, m2);
  const areaScore = clamp(area / 12000, 0, 1);
  // 2) Sebaran tim: jarak rata-rata pemain lapangan dari titik berat tim (0..~300 px).
  const fielders = world.players.filter((p) => p.team === carrier.team && p.role !== 'GK');
  const cx = fielders.reduce((s, p) => s + p.x, 0) / Math.max(1, fielders.length);
  const cy = fielders.reduce((s, p) => s + p.y, 0) / Math.max(1, fielders.length);
  const spread = fielders.reduce((s, p) => s + distance(p, { x: cx, y: cy }), 0) / Math.max(1, fielders.length);
  const spreadScore = clamp(spread / 300, 0, 1);
  const value = Math.round(clamp(15 + areaScore * 45 + spreadScore * 40, 15, 100));
  // Label: hitung pemain lapangan di tiap sepertiga lapangan (arah serang tim).
  const attackingRight = carrier.team === 'home';
  let def = 0;
  let mid = 0;
  let att = 0;
  for (const p of fielders) {
    // Progres serangan: 0 (gawang sendiri) .. 1 (gawang lawan).
    const prog = attackingRight ? (p.x - 70) / 1140 : (1210 - p.x) / 1140;
    if (prog < 0.33) def += 1;
    else if (prog < 0.66) mid += 1;
    else att += 1;
  }
  let word = 'BALANCE';
  if (att >= 2 && def <= 1) word = 'MENYERANG';
  else if (def >= 3) word = 'BERTAHAN';
  else if (Math.max(def, mid, att) - Math.min(def, mid, att) >= 2) word = 'TERBUKA';
  const label = `SHAPE ${def}-${mid}-${att} ${word}`;
  world.shape = { value, label };
  return world.shape;
}
