// Batik Grand Prix: Archipelago Cup — a complete kart-racing championship in one module.
// 4 themed circuits, 12 named racers with distinct stats, 8 usable items, three modes
// (4-race Cup with points + trophy, Quick Race, Time Trial with a best-lap ghost),
// 3 difficulty tiers, 11 AI opponents per race, minimap, live standings and lap timing.
// Static, offline, zero assets: every sprite is drawn with canvas paths at runtime.
// The simulation core (createRace/stepRace) is DOM-free and deterministic under a seed,
// so Node can play whole races headlessly and screenshots stage from real race state.

export const W = 1280, H = 720;
export const POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 1, 1];
export const DIFFS = [
  { name: 'ROOKIE', ai: 0.90, itemDelay: 2.6, blurb: 'gentle rivals' },
  { name: 'PRO', ai: 0.97, itemDelay: 1.5, blurb: 'a real fight' },
  { name: 'LEGEND', ai: 1.035, itemDelay: 0.8, blurb: 'no mercy' },
];

// 12 racers: speed / acceleration / handling, 1..10, traded off against each other.
export const RACERS = [
  { name: 'Sari',  color: '#e63946', dark: '#8d1d28', spd: 7, acc: 7, hnd: 7 },
  { name: 'Bimo',  color: '#f4841f', dark: '#9c4d08', spd: 9, acc: 5, hnd: 5 },
  { name: 'Dewi',  color: '#ffd23f', dark: '#a8841a', spd: 6, acc: 8, hnd: 7 },
  { name: 'Joko',  color: '#3fae4a', dark: '#1f6528', spd: 8, acc: 6, hnd: 6 },
  { name: 'Putri', color: '#17b6a6', dark: '#0b6e64', spd: 6, acc: 6, hnd: 10 },
  { name: 'Arif',  color: '#2f7fe0', dark: '#174a86', spd: 8, acc: 8, hnd: 4 },
  { name: 'Rina',  color: '#7b4fd0', dark: '#472a7d', spd: 7, acc: 9, hnd: 5 },
  { name: 'Bagus', color: '#e0519e', dark: '#8a2a5e', spd: 10, acc: 4, hnd: 5 },
  { name: 'Laras', color: '#8ac926', dark: '#527a12', spd: 5, acc: 7, hnd: 9 },
  { name: 'Dimas', color: '#00a8cc', dark: '#046a82', spd: 7, acc: 6, hnd: 8 },
  { name: 'Ayu',   color: '#ff6b6b', dark: '#a13232', spd: 6, acc: 10, hnd: 5 },
  { name: 'Raka',  color: '#5a4a3a', dark: '#33291e', spd: 9, acc: 7, hnd: 4 },
];

// 8 items. `glyph` is drawn in the slot; every effect is implemented in useItem().
export const ITEMS = [
  { id: 'boost',  name: 'Sambal Boost',    glyph: '▲', color: '#e63946', blurb: 'fiery speed burst' },
  { id: 'shield', name: 'Coconut Shield',  glyph: '◉', color: '#a9743f', blurb: 'blocks one hit' },
  { id: 'husk',   name: 'Durian Husk',     glyph: '✸', color: '#7a9a2e', blurb: 'spiky trap behind you' },
  { id: 'dart',   name: 'Garuda Dart',     glyph: '➤', color: '#f4841f', blurb: 'homing shot at rival ahead' },
  { id: 'swap',   name: 'Wayang Swap',     glyph: '⇄', color: '#7b4fd0', blurb: 'trade places with rival ahead' },
  { id: 'magnet', name: 'Batik Magnet',    glyph: '🧲', color: '#2f7fe0', blurb: 'pulls item crates to you' },
  { id: 'smoke',  name: 'Volcano Smoke',   glyph: '☁', color: '#6b7280', blurb: 'blinding, slowing cloud' },
  { id: 'star',   name: 'Golden Starfruit', glyph: '★', color: '#ffb703', blurb: 'invincible + fast, bumps spin rivals' },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id);

// 4 circuits. Control points are smoothed with a closed Catmull-Rom spline into a
// sampled centreline; theme drives ground, asphalt, kerbs and scenery type.
export const TRACKS = [
  {
    name: 'Sawa Terrace Circuit', tag: 'rice terraces · dawn', width: 168, laps: 3,
    ground: '#5da653', ground2: '#4a8f42', asphalt: '#4b4f57', kerb: '#e63946', deco: 'palm',
    pts: [[400, 800], [650, 420], [1050, 300], [1500, 380], [1850, 300], [2100, 600],
          [1950, 950], [2150, 1250], [1700, 1400], [1200, 1250], [800, 1420], [450, 1200]],
  },
  {
    name: 'Ashfall Volcano Circuit', tag: 'volcanic ash · lava cracks', width: 156, laps: 3,
    ground: '#3d3833', ground2: '#2f2b27', asphalt: '#5a534c', kerb: '#f4841f', deco: 'rock',
    pts: [[420, 1150], [500, 650], [850, 850], [900, 400], [1300, 600], [1550, 320],
          [1900, 550], [1750, 900], [2050, 1200], [1600, 1380], [1150, 1150], [750, 1380]],
  },
  {
    name: 'Moonlit Harbour Circuit', tag: 'harbour night · dock lights', width: 172, laps: 3,
    ground: '#173a5e', ground2: '#102c47', asphalt: '#3c4450', kerb: '#ffd23f', deco: 'lamp',
    pts: [[380, 420], [1000, 320], [1750, 380], [2080, 650], [1900, 950], [2100, 1250],
          [1500, 1400], [900, 1300], [450, 1380], [300, 950], [520, 700]],
  },
  {
    name: 'Bamboo Forest Circuit', tag: 'bamboo groves · mist', width: 152, laps: 3,
    ground: '#2e6b46', ground2: '#215237', asphalt: '#54504a', kerb: '#e9f5db', deco: 'bamboo',
    pts: [[400, 800], [700, 380], [1150, 550], [1450, 300], [1900, 450], [2050, 850],
          [1650, 1050], [1850, 1350], [1300, 1420], [900, 1150], [550, 1350], [320, 1100]],
  },
];

// Deterministic RNG (mulberry32): same seed, same race, same screenshot.
export function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angDiff(a, b) { // b - a wrapped to [-PI, PI]
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export const fmtTime = (s) => {
  if (!isFinite(s)) return '--:--.-';
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
};
export const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

// ---- track geometry -------------------------------------------------------
const SAMPLES_PER_SEG = 40;
export function buildCenterline(track) {
  const pts = track.pts, n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEG; j++) {
      const t = j / SAMPLES_PER_SEG, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]) });
    }
  }
  let length = 0;
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    a.ang = Math.atan2(b.y - a.y, b.x - a.x);
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples: out, length, spacing: length / out.length };
}
export function sampleAt(samples, prog) {
  const n = samples.length;
  const p = ((prog % n) + n) % n, i = Math.floor(p), f = p - i;
  const a = samples[i], b = samples[(i + 1) % n];
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), ang: a.ang + angDiff(a.ang, b.ang) * f };
}

// ---- race construction ----------------------------------------------------
export function createRace({ trackIdx = 0, mode = 'quick', diffIdx = 1, playerIdx = 0, seed = 12345 } = {}) {
  const track = TRACKS[trackIdx];
  const { samples, length, spacing } = buildCenterline(track);
  const rng = rng32(seed);
  const solo = mode === 'timetrial';
  const order = RACERS.map((_, i) => i);
  // Grid: player starts 6th (mid-pack) in races; rivals shuffled deterministically.
  const rivals = order.filter((i) => i !== playerIdx);
  for (let i = rivals.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rivals[i], rivals[j]] = [rivals[j], rivals[i]]; }
  const grid = solo ? [playerIdx] : [...rivals.slice(0, 5), playerIdx, ...rivals.slice(5)];
  const karts = grid.map((racerIdx, slot) => {
    const r = RACERS[racerIdx];
    const row = Math.floor(slot / 2), lane = slot % 2 === 0 ? -42 : 42;
    const prog = -row * 6 - 2;
    const s = sampleAt(samples, prog);
    const nx = -Math.sin(s.ang), ny = Math.cos(s.ang);
    return {
      racerIdx, name: r.name, color: r.color, dark: r.dark, stats: r,
      isPlayer: racerIdx === playerIdx, slot,
      x: s.x + nx * lane, y: s.y + ny * lane, ang: s.ang, speed: 0,
      prog, lane: (rng() * 2 - 1) * 46, skill: 0.96 + rng() * 0.07,
      lap: 1, lapStart: 0, lastLap: Infinity, bestLap: Infinity,
      finished: false, finishTime: Infinity, rank: slot + 1,
      item: null, itemTimer: 0, boostT: 0, shieldT: 0, starT: 0, spinT: 0,
      smokeT: 0, magnetT: 0, driftCharge: 0, drifting: false, offTrack: false, distC: 0,
    };
  });
  // Item crates: a row of three every 40 samples, lanes rotating.
  const crates = [];
  // (rows stop short of the wrap so no crate sits on the start grid)
  for (let p = 36; p < samples.length - 44; p += 72) {
    for (const lane of [-48, 0, 48]) {
      const s = sampleAt(samples, p), nx = -Math.sin(s.ang), ny = Math.cos(s.ang);
      crates.push({ x: s.x + nx * lane, y: s.y + ny * lane, hx: s.x + nx * lane, hy: s.y + ny * lane, active: true, respawn: 0, spin: rng() * 6.28 });
    }
  }
  return {
    track, trackIdx, mode, diffIdx, playerIdx, samples, length, spacing, rng,
    karts, crates, hazards: [], darts: [], smokes: [], particles: [],
    time: 0, phase: 'countdown', countdown: 3.2, laps: track.laps,
    banner: '', bannerT: 0, shake: 0, itemLog: [],
    ghost: { rec: [], best: [], bestTime: Infinity, recT: 0 },
    player: karts.find((k) => k.isPlayer),
  };
}
export function setBanner(race, text, secs = 2.2) { race.banner = text; race.bannerT = secs; }

// ---- items ----------------------------------------------------------------
// Position-weighted draw: leaders get defence/traps, trailers get comebacks.
function drawItem(race, kart) {
  const r = race.rng(), rank = kart.rank, field = race.karts.length;
  const back = field > 1 ? (rank - 1) / (field - 1) : 0; // 0 leader .. 1 last
  const pool = [
    ['boost', 0.14 + back * 0.22], ['shield', 0.20 - back * 0.08],
    ['husk', 0.18 - back * 0.06], ['dart', 0.08 + back * 0.14],
    ['swap', back * 0.13], ['magnet', 0.12], ['smoke', 0.14 - back * 0.04],
    ['star', 0.02 + back * 0.10],
  ];
  let acc = 0; const total = pool.reduce((s, p) => s + p[1], 0);
  for (const [id, w] of pool) { acc += w / total; if (r <= acc) return id; }
  return 'boost';
}
function spinKart(race, kart, by) {
  if (kart.starT > 0) return false;
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    if (kart.isPlayer) setBanner(race, 'COCONUT SHIELD BLOCKED IT!');
    burst(race, kart.x, kart.y, '#a9743f', 14);
    return false;
  }
  kart.spinT = Math.max(kart.spinT, 0.95);
  kart.speed *= 0.25;
  if (kart.isPlayer) { setBanner(race, by ? `SPUN OUT BY ${by.toUpperCase()}!` : 'SPUN OUT!'); race.shake = 0.5; }
  burst(race, kart.x, kart.y, '#ffffff', 12);
  return true;
}
function burst(race, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = race.rng() * 6.283, v = 40 + race.rng() * 130;
    race.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + race.rng() * 0.4, color, size: 2 + race.rng() * 3 });
  }
}
export function useItem(race, kart) {
  if (!kart.item || kart.spinT > 0) return false;
  const id = kart.item; kart.item = null;
  race.itemLog.push(`${kart.name}:${id}`);
  const behind = { x: kart.x - Math.cos(kart.ang) * 44, y: kart.y - Math.sin(kart.ang) * 44 };
  const ahead = race.karts.filter((k) => k !== kart && k.prog > kart.prog && !k.finished)
    .sort((a, b) => a.prog - b.prog)[0];
  switch (id) {
    case 'boost': kart.boostT = Math.max(kart.boostT, 1.7); break;
    case 'shield': kart.shieldT = 9; break;
    case 'star': kart.starT = 6; kart.boostT = Math.max(kart.boostT, 2.5); break;
    case 'magnet': kart.magnetT = 6; break;
    case 'husk': race.hazards.push({ ...behind, owner: kart, life: 28 }); break;
    case 'smoke': race.smokes.push({ ...behind, owner: kart, life: 6, r: 95 }); break;
    case 'dart': {
      const target = ahead || race.karts.filter((k) => k !== kart).sort((a, b) => b.prog - a.prog)[0];
      race.darts.push({ x: kart.x + Math.cos(kart.ang) * 30, y: kart.y + Math.sin(kart.ang) * 30, ang: kart.ang, owner: kart, target, life: 7 });
      break;
    }
    case 'swap': {
      if (!ahead) { kart.boostT = Math.max(kart.boostT, 1.2); break; }
      const keep = { x: kart.x, y: kart.y, ang: kart.ang, prog: kart.prog, speed: kart.speed };
      kart.x = ahead.x; kart.y = ahead.y; kart.ang = ahead.ang; kart.prog = ahead.prog; kart.speed = Math.max(ahead.speed, 200);
      ahead.x = keep.x; ahead.y = keep.y; ahead.ang = keep.ang; ahead.prog = keep.prog; ahead.speed = keep.speed;
      burst(race, kart.x, kart.y, '#b79ced', 22); burst(race, ahead.x, ahead.y, '#b79ced', 22);
      if (kart.isPlayer) setBanner(race, `WAYANG SWAP WITH ${ahead.name.toUpperCase()}!`);
      else if (ahead.isPlayer) { setBanner(race, `${kart.name.toUpperCase()} SWAPPED WITH YOU!`); race.shake = 0.4; }
      break;
    }
  }
  if (kart.isPlayer && id !== 'swap') setBanner(race, itemById(id).name.toUpperCase() + '!', 1.2);
  return true;
}

// ---- driving --------------------------------------------------------------
function aiControl(race, kart) {
  const look = 10 + kart.speed * 0.04;
  const laneWander = kart.lane + Math.sin(race.time * 0.35 + kart.slot * 1.7) * 16;
  const t = sampleAt(race.samples, kart.prog + look);
  const tx = t.x - Math.sin(t.ang) * laneWander, ty = t.y + Math.cos(t.ang) * laneWander;
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = angDiff(kart.ang, want);
  // Brake for curvature ahead: compare heading now vs ~45 samples on.
  const curve = Math.abs(angDiff(race.samples[((Math.round(kart.prog) % race.samples.length) + race.samples.length) % race.samples.length].ang,
    sampleAt(race.samples, kart.prog + 48).ang));
  const cornerCap = clamp(1.08 - curve * 0.34, 0.68, 1);
  return { steer: clamp(diff * 2.8, -1, 1), throttle: Math.abs(diff) > 2.2 ? 0.15 : Math.abs(diff) > 1.15 ? 0.45 : 1, cornerCap, diff };
}
function maxSpeedOf(race, kart) {
  let v = 292 + kart.stats.spd * 9.5;
  if (!kart.isPlayer) {
    v *= DIFFS[race.diffIdx].ai * kart.skill;
    // Mild rubber-banding keeps the pack honest without teleporting anyone.
    const gap = race.player.prog - kart.prog;
    v *= 1 + clamp(gap / 1800, -0.05, 0.10);
  }
  if (kart.boostT > 0 || kart.starT > 0) v *= 1.42;
  if (kart.offTrack) v = Math.min(v, 158);
  if (kart.smokeT > 0) v *= 0.66;
  return v;
}
function nearestProg(race, kart) {
  const n = race.samples.length, base = Math.round(kart.prog);
  let best = Infinity, bestDelta = 0;
  for (let d = -36; d <= 36; d++) {
    const s = race.samples[(((base + d) % n) + n) % n];
    const dx = kart.x - s.x, dy = kart.y - s.y, dist = dx * dx + dy * dy;
    if (dist < best) { best = dist; bestDelta = d; }
  }
  kart.prog = base + bestDelta;
  kart.distC = Math.sqrt(best);
  kart.offTrack = kart.distC > race.track.width / 2;
}
export function rankKarts(race) {
  const sorted = [...race.karts].sort((a, b) =>
    (a.finished && b.finished) ? a.finishTime - b.finishTime
    : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
  sorted.forEach((k, i) => { k.rank = i + 1; });
  return sorted;
}

// One fixed simulation step. playerInput: {steer:-1..1, throttle:-1..1, drift, useItem}
// or null to let the AI drive the player kart too (demo / headless verification).
export function stepRace(race, dt, playerInput) {
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.phase = 'race'; setBanner(race, 'GO!', 0.9); }
    return;
  }
  race.time += dt;
  if (race.bannerT > 0) race.bannerT -= dt;
  race.shake = Math.max(0, race.shake - dt * 1.4);
  const n = race.samples.length;

  for (const kart of race.karts) {
    for (const key of ['boostT', 'shieldT', 'starT', 'spinT', 'smokeT', 'magnetT']) kart[key] = Math.max(0, kart[key] - dt);
    const ctrl = (kart.isPlayer && playerInput) ? playerInput : aiControl(race, kart);
    const cornerCap = ctrl.cornerCap ?? 1;
    const vmax = maxSpeedOf(race, kart) * (kart.isPlayer && playerInput ? 1 : Math.max(cornerCap, kart.boostT > 0 ? 0.85 : 0));
    if (kart.spinT > 0) {
      kart.ang += 8.5 * dt;
      kart.speed = Math.max(0, kart.speed - 320 * dt);
    } else {
      const grip = clamp(Math.abs(kart.speed) / 170, 0.35, 1) * (kart.speed < 0 ? -1 : 1);
      const drifting = !!(ctrl.drift && Math.abs(ctrl.steer) > 0.25 && kart.speed > 190);
      if (drifting) kart.driftCharge += dt;
      else {
        if (kart.driftCharge > 0.65) kart.boostT = Math.max(kart.boostT, 0.7 + Math.min(kart.driftCharge, 1.6) * 0.55);
        kart.driftCharge = 0;
      }
      kart.drifting = drifting;
      kart.ang += ctrl.steer * (1.75 + kart.stats.hnd * 0.085) * (drifting ? 1.45 : 1) * grip * dt;
      const accel = 150 + kart.stats.acc * 17;
      if (ctrl.throttle > 0) kart.speed += accel * ctrl.throttle * dt * clamp(1 - kart.speed / (vmax * 1.35), 0, 1);
      else if (ctrl.throttle < 0) kart.speed += (kart.speed > 12 ? -330 : -130) * dt;
      kart.speed -= kart.speed * (kart.offTrack ? 0.85 : 0.13) * dt; // drag / rough ground
      if (kart.speed > vmax) kart.speed = Math.max(vmax, kart.speed - 260 * dt);
      kart.speed = clamp(kart.speed, -95, 560);
    }
    kart.x += Math.cos(kart.ang) * kart.speed * dt;
    kart.y += Math.sin(kart.ang) * kart.speed * dt;
    const prevLap = Math.floor(Math.max(kart.prog, 0) / n);
    nearestProg(race, kart);
    const lapNow = Math.floor(Math.max(kart.prog, 0) / n);
    if (lapNow > prevLap && !kart.finished) {
      const lapTime = race.time - kart.lapStart;
      kart.lastLap = lapTime; kart.bestLap = Math.min(kart.bestLap, lapTime); kart.lapStart = race.time;
      if (kart.isPlayer) {
        if (race.mode === 'timetrial' && lapTime < race.ghost.bestTime) {
          race.ghost.bestTime = lapTime; race.ghost.best = race.ghost.rec.slice();
        }
        race.ghost.rec = [];
        if (lapNow < race.laps) setBanner(race, lapNow === race.laps - 1 ? 'FINAL LAP!' : `LAP ${lapNow + 1}`, 1.6);
      }
    }
    kart.lap = Math.min(race.laps, Math.floor(Math.max(kart.prog, 0) / n) + 1);
    if (!kart.finished && kart.prog >= race.laps * n) {
      kart.finished = true; kart.finishTime = race.time;
      if (kart.isPlayer) setBanner(race, 'FINISH!', 2.4);
    }
    // AI item use, with conditions so darts/swaps are not wasted.
    if (!kart.isPlayer && kart.item && !kart.finished) {
      kart.itemTimer -= dt;
      if (kart.itemTimer <= 0) {
        const ahead = race.karts.some((k) => k !== kart && k.prog > kart.prog && k.prog - kart.prog < 90);
        const wants = (kart.item === 'dart' || kart.item === 'swap') ? ahead : true;
        if (wants && useItem(race, kart)) { /* spent */ }
        else kart.itemTimer = 0.6;
      }
    }
    if (kart.boostT > 0 || kart.starT > 0) {
      race.particles.push({ x: kart.x - Math.cos(kart.ang) * 24, y: kart.y - Math.sin(kart.ang) * 24,
        vx: -Math.cos(kart.ang) * 60, vy: -Math.sin(kart.ang) * 60, life: 0.32, color: kart.starT > 0 ? '#ffd23f' : '#ff7b33', size: 5 });
    }
  }
  if (playerInput && playerInput.useItem) useItem(race, race.player);

  // Kart-vs-kart bumps; a star kart spins whoever it touches.
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 > 34 * 34 || d2 === 0) continue;
    const d = Math.sqrt(d2), push = (34 - d) / 2, ux = dx / d, uy = dy / d;
    a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    if (a.starT > 0 && b.starT <= 0) spinKart(race, b, a.name);
    else if (b.starT > 0 && a.starT <= 0) spinKart(race, a, b.name);
    else { const s = Math.min(a.speed, b.speed); a.speed = Math.max(a.speed * 0.995, s * 0.97); b.speed = Math.max(b.speed * 0.995, s * 0.97); }
  }

  // Crates: pickup, magnet pull, respawn.
  for (const crate of race.crates) {
    if (!crate.active) {
      crate.respawn -= dt;
      if (crate.respawn <= 0) { crate.active = true; crate.x = crate.hx; crate.y = crate.hy; }
      continue;
    }
    for (const kart of race.karts) {
      const dx = kart.x - crate.x, dy = kart.y - crate.y, d = Math.hypot(dx, dy);
      if (kart.magnetT > 0 && d < 280 && d > 1) { crate.x += (dx / d) * 330 * dt; crate.y += (dy / d) * 330 * dt; }
      if (d < 32 && !kart.item && !kart.finished) {
        kart.item = drawItem(race, kart);
        kart.itemTimer = DIFFS[race.diffIdx].itemDelay * (1 + race.rng() * 1.6);
        crate.active = false; crate.respawn = 8;
        if (kart.isPlayer) setBanner(race, `GOT ${itemById(kart.item).name.toUpperCase()} — SPACE TO USE`, 1.4);
        burst(race, crate.x, crate.y, '#ffd23f', 8);
        break;
      }
    }
  }
  // Hazards, smoke, homing darts.
  race.hazards = race.hazards.filter((hz) => (hz.life -= dt) > 0);
  for (const hz of race.hazards) for (const kart of race.karts) {
    if (kart !== hz.owner && kart.spinT <= 0 && Math.hypot(kart.x - hz.x, kart.y - hz.y) < 30) {
      if (spinKart(race, kart, hz.owner.name)) hz.life = 0;
    }
  }
  race.smokes = race.smokes.filter((sm) => (sm.life -= dt) > 0);
  for (const sm of race.smokes) for (const kart of race.karts) {
    if (kart !== sm.owner && Math.hypot(kart.x - sm.x, kart.y - sm.y) < sm.r) kart.smokeT = Math.max(kart.smokeT, 0.4);
  }
  race.darts = race.darts.filter((d) => (d.life -= dt) > 0);
  for (const dart of race.darts) {
    if (dart.target && !dart.target.finished) {
      const want = Math.atan2(dart.target.y - dart.y, dart.target.x - dart.x);
      dart.ang += clamp(angDiff(dart.ang, want), -3.4 * dt, 3.4 * dt);
    }
    dart.x += Math.cos(dart.ang) * 540 * dt;
    dart.y += Math.sin(dart.ang) * 540 * dt;
    for (const kart of race.karts) {
      if (kart !== dart.owner && Math.hypot(kart.x - dart.x, kart.y - dart.y) < 30) {
        spinKart(race, kart, dart.owner.name); dart.life = 0; break;
      }
    }
  }
  race.particles = race.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of race.particles) { p.x += p.vx * dt; p.y += p.vy * dt; }

  // Time-trial ghost: record the player's current lap at 10 Hz.
  if (race.mode === 'timetrial' && !race.player.finished) {
    race.ghost.recT += dt;
    if (race.ghost.recT >= 0.1) {
      race.ghost.recT = 0;
      race.ghost.rec.push({ t: race.time - race.player.lapStart, x: race.player.x, y: race.player.y, ang: race.player.ang });
    }
  }
  rankKarts(race);
  if (race.karts.every((k) => k.finished) || race.time > 300) race.phase = 'done';
}
export function ghostAt(race) {
  const g = race.ghost;
  if (!g.best.length) return null;
  const t = race.time - race.player.lapStart;
  let lo = 0, hi = g.best.length - 1;
  if (t >= g.best[hi].t) return g.best[hi];
  while (lo < hi) { const mid = (lo + hi) >> 1; if (g.best[mid].t < t) lo = mid + 1; else hi = mid; }
  return g.best[lo];
}
// Fast-forward the rest of the field after the player finishes, for real result times.
export function finishField(race) {
  let guard = 0;
  while (race.phase !== 'done' && guard++ < 30 * 180) stepRace(race, 1 / 30, null);
  return rankKarts(race);
}

// ---- rendering ------------------------------------------------------------
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, fill = 'rgba(12,16,28,0.82)') {
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
}
// Batik kawung-ish dot lattice used on menu / banners.
function batikDots(ctx, x, y, w, h, color, gap = 34) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = color;
  for (let row = 0, yy = y + gap / 2; yy < y + h; yy += gap, row++) {
    for (let xx = x + gap / 2 + (row % 2) * gap / 2; xx < x + w; xx += gap) {
      ctx.beginPath(); ctx.arc(xx, yy, 3.2, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(xx, yy, 8, 0, 6.283); ctx.globalAlpha = 0.35; ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// Pre-rendered scenery per track (ground pattern, deco, ribbon, kerbs, start line).
const sceneryCache = new Map();
function sceneryFor(trackIdx) {
  if (sceneryCache.has(trackIdx)) return sceneryCache.get(trackIdx);
  const track = TRACKS[trackIdx];
  const { samples } = buildCenterline(track);
  const c = document.createElement('canvas'); c.width = 2480; c.height = 1720;
  const ctx = c.getContext('2d');
  const rng = rng32(9000 + trackIdx * 777);
  ctx.fillStyle = track.ground; ctx.fillRect(0, 0, c.width, c.height);
  // Ground texture by theme.
  for (let i = 0; i < 900; i++) {
    const x = rng() * c.width, y = rng() * c.height;
    ctx.fillStyle = track.ground2; ctx.globalAlpha = 0.5;
    if (track.deco === 'palm') { ctx.beginPath(); ctx.ellipse(x, y, 46 + rng() * 60, 12 + rng() * 14, rng() * 3, 0, 6.283); ctx.fill(); }
    else if (track.deco === 'lamp') { ctx.strokeStyle = '#2c5f8a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14 + rng() * 22, 0.2, 2.6); ctx.stroke(); }
    else if (track.deco === 'rock') { ctx.beginPath(); ctx.arc(x, y, 3 + rng() * 9, 0, 6.283); ctx.fill(); }
    else { ctx.fillRect(x, y, 3, 16 + rng() * 22); }
  }
  ctx.globalAlpha = 1;
  if (track.deco === 'palm') { // flooded terrace mirrors
    ctx.fillStyle = 'rgba(140,205,235,0.35)';
    for (let i = 0; i < 46; i++) { ctx.beginPath(); ctx.ellipse(rng() * c.width, rng() * c.height, 60 + rng() * 110, 16 + rng() * 22, rng() * 3, 0, 6.283); ctx.fill(); }
  }
  if (track.deco === 'rock') { // lava cracks
    ctx.strokeStyle = '#ff6a1f'; ctx.lineWidth = 3; ctx.shadowColor = '#ff6a1f'; ctx.shadowBlur = 9;
    for (let i = 0; i < 34; i++) {
      let x = rng() * c.width, y = rng() * c.height;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += (rng() - 0.5) * 130; y += (rng() - 0.5) * 130; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }
  const tracePath = () => {
    ctx.beginPath();
    samples.forEach((s, i) => i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y));
    ctx.closePath();
  };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  tracePath(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = track.width + 30; ctx.stroke();
  tracePath(); ctx.strokeStyle = '#f4f1e8'; ctx.lineWidth = track.width + 20; ctx.stroke();
  tracePath(); ctx.strokeStyle = track.kerb; ctx.lineWidth = track.width + 20;
  ctx.setLineDash([42, 42]); ctx.stroke(); ctx.setLineDash([]);
  tracePath(); ctx.strokeStyle = track.asphalt; ctx.lineWidth = track.width; ctx.stroke();
  tracePath(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]); ctx.stroke(); ctx.setLineDash([]);
  // Chequered start line across the ribbon at sample 0.
  const s0 = samples[0], nx = -Math.sin(s0.ang), ny = Math.cos(s0.ang), tx = Math.cos(s0.ang), ty = Math.sin(s0.ang);
  for (let row = 0; row < 2; row++) for (let col = 0; col < 10; col++) {
    const off = -track.width / 2 + (col + 0.5) * track.width / 10, along = (row - 0.5) * 15;
    ctx.save();
    ctx.translate(s0.x + nx * off + tx * along, s0.y + ny * off + ty * along);
    ctx.rotate(s0.ang); ctx.fillStyle = (row + col) % 2 ? '#14161c' : '#f8f8f8';
    ctx.fillRect(-7.5, -track.width / 20, 15, track.width / 10);
    ctx.restore();
  }
  // Scenery objects kept clear of the ribbon.
  const clearOfTrack = (x, y) => {
    for (let i = 0; i < samples.length; i += 6) {
      const dx = x - samples[i].x, dy = y - samples[i].y;
      if (dx * dx + dy * dy < (track.width / 2 + 52) ** 2) return false;
    }
    return true;
  };
  let placed = 0, guard = 0;
  while (placed < 240 && guard++ < 4000) {
    const x = 40 + rng() * (c.width - 80), y = 40 + rng() * (c.height - 80);
    if (!clearOfTrack(x, y)) continue;
    placed++;
    const s = 0.75 + rng() * 0.7;
    if (track.deco === 'palm') {
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 5 * s;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8 * s, y - 18 * s, x + 14 * s, y - 34 * s); ctx.stroke();
      ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 4 * s;
      for (let f = 0; f < 6; f++) {
        const a = f / 6 * 6.283 + rng();
        ctx.beginPath(); ctx.moveTo(x + 14 * s, y - 34 * s);
        ctx.quadraticCurveTo(x + 14 * s + Math.cos(a) * 26 * s, y - 34 * s + Math.sin(a) * 16 * s - 8 * s,
          x + 14 * s + Math.cos(a) * 40 * s, y - 34 * s + Math.sin(a) * 26 * s + 8 * s);
        ctx.stroke();
      }
    } else if (track.deco === 'rock') {
      ctx.fillStyle = rng() > 0.82 ? '#8a3b16' : '#57504a';
      ctx.beginPath();
      for (let v = 0; v < 6; v++) { const a = v / 6 * 6.283, r = (13 + rng() * 15) * s; v === 0 ? ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
    } else if (track.deco === 'lamp') {
      if (rng() > 0.45) { // dock lamp with glow
        const g = ctx.createRadialGradient(x, y, 2, x, y, 44 * s);
        g.addColorStop(0, 'rgba(255,214,120,0.85)'); g.addColorStop(1, 'rgba(255,214,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 44 * s, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#ffe3a3'; ctx.beginPath(); ctx.arc(x, y, 6 * s, 0, 6.283); ctx.fill();
        ctx.strokeStyle = '#0d1b2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 6 * s); ctx.lineTo(x, y + 26 * s); ctx.stroke();
      } else { // little boat hull
        ctx.save(); ctx.translate(x, y); ctx.rotate(rng() * 6.283);
        ctx.fillStyle = ['#b5651d', '#2f7fe0', '#e63946'][Math.floor(rng() * 3)];
        ctx.beginPath(); ctx.moveTo(-30 * s, 0); ctx.lineTo(30 * s, 0); ctx.lineTo(18 * s, 13 * s); ctx.lineTo(-18 * s, 13 * s); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -30 * s); ctx.lineTo(17 * s, -2); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } else { // bamboo cluster
      for (let b = 0; b < 6; b++) {
        const bx = x + (rng() - 0.5) * 34 * s, bh = (44 + rng() * 40) * s;
        ctx.strokeStyle = b % 2 ? '#57a773' : '#3d8b5f'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + (rng() - 0.5) * 10, y - bh); ctx.stroke();
        ctx.strokeStyle = 'rgba(20,60,35,0.8)'; ctx.lineWidth = 2;
        for (let seg = 1; seg < 4; seg++) { ctx.beginPath(); ctx.moveTo(bx - 3 * s, y - bh * seg / 4); ctx.lineTo(bx + 3 * s, y - bh * seg / 4); ctx.stroke(); }
      }
    }
  }
  sceneryCache.set(trackIdx, c);
  return c;
}

function drawKart(ctx, kart, scale = 1, ghost = false) {
  ctx.save();
  ctx.translate(kart.x, kart.y); ctx.rotate(kart.ang); ctx.scale(scale, scale);
  if (ghost) ctx.globalAlpha = 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(2, 5, 25, 16, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#191b20'; // wheels
  for (const [wx, wy] of [[13, -15], [13, 15], [-14, -15], [-14, 15]]) { rr(ctx, wx - 7, wy - 5, 14, 10, 3); ctx.fill(); }
  ctx.fillStyle = ghost ? '#bfe9ff' : kart.color; // body
  rr(ctx, -21, -13, 42, 26, 9); ctx.fill();
  ctx.fillStyle = ghost ? '#e8f7ff' : kart.dark;
  rr(ctx, -21, -13, 15, 26, 8); ctx.fill(); // rear deck
  ctx.beginPath(); ctx.moveTo(21, -9); ctx.lineTo(30, 0); ctx.lineTo(21, 9); ctx.closePath();
  ctx.fillStyle = ghost ? '#bfe9ff' : kart.color; ctx.fill(); // nose
  ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.arc(-3, 0, 9.5, 0, 6.283); ctx.fill(); // number roundel
  text(ctx, String(kart.slot + 1), -3, 0.5, 12, '#191b20', 'center', 900);
  ctx.fillStyle = ghost ? '#ffffff' : kart.dark; // helmet
  ctx.beginPath(); ctx.arc(-13, 0, 8, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-15.5, -2.5, 2.6, 0, 6.283); ctx.fill();
  if (kart.shieldT > 0) {
    ctx.strokeStyle = 'rgba(150,220,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, 6.283); ctx.stroke();
    ctx.fillStyle = 'rgba(150,220,255,0.14)'; ctx.fill();
  }
  if (kart.starT > 0) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.283); ctx.stroke();
  }
  ctx.restore();
}
function drawCrate(ctx, crate, t) {
  const bob = Math.sin(t * 3 + crate.spin) * 3;
  ctx.save(); ctx.translate(crate.x, crate.y + bob); ctx.rotate(Math.sin(t * 1.6 + crate.spin) * 0.18);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 16 - bob, 17, 6, 0, 0, 6.283); ctx.fill();
  rr(ctx, -16, -16, 32, 32, 7); ctx.fillStyle = '#ffb703'; ctx.fill();
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3; ctx.stroke();
  rr(ctx, -16, -5, 32, 10, 3); ctx.fillStyle = '#e63946'; ctx.fill();
  text(ctx, '?', 0, 0.5, 22, '#ffffff', 'center', 900);
  ctx.restore();
}
function miniTrack(ctx, trackIdx, x, y, w, h, dots = null) {
  const { samples } = buildCenterline(TRACKS[trackIdx]);
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const s of samples) { minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); }
  const sc = Math.min(w / (maxX - minX), h / (maxY - minY));
  const px = (s) => x + (s.x - minX) * sc + (w - (maxX - minX) * sc) / 2;
  const py = (s) => y + (s.y - minY) * sc + (h - (maxY - minY) * sc) / 2;
  ctx.beginPath();
  samples.forEach((s, i) => i === 0 ? ctx.moveTo(px(s), py(s)) : ctx.lineTo(px(s), py(s)));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = TRACKS[trackIdx].asphalt; ctx.lineWidth = 4.5; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(px(samples[0]) - 3, py(samples[0]) - 3, 6, 6);
  if (dots) for (const d of dots) {
    ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(px(d), py(d), d.isPlayer ? 5 : 3.6, 0, 6.283); ctx.fill();
    if (d.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

function drawRace(ctx, app) {
  const race = app.race, p = race.player;
  const camX = clamp(p.x + Math.cos(p.ang) * 90 - W / 2, 0, 2480 - W);
  const camY = clamp(p.y + Math.sin(p.ang) * 60 - H / 2, 0, 1720 - H);
  const shX = race.shake > 0 ? (race.rng() - 0.5) * 14 * race.shake : 0;
  const shY = race.shake > 0 ? (race.rng() - 0.5) * 14 * race.shake : 0;
  ctx.drawImage(sceneryFor(race.trackIdx), camX, camY, W, H, shX, shY, W, H);
  ctx.save(); ctx.translate(-camX + shX, -camY + shY);
  for (const hz of race.hazards) {
    ctx.fillStyle = '#7a9a2e'; ctx.beginPath(); ctx.arc(hz.x, hz.y, 15, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#4c6414'; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ctx.beginPath(); ctx.moveTo(hz.x, hz.y); ctx.lineTo(hz.x + Math.cos(a) * 21, hz.y + Math.sin(a) * 21); ctx.stroke(); }
  }
  for (const sm of race.smokes) {
    const g = ctx.createRadialGradient(sm.x, sm.y, 8, sm.x, sm.y, sm.r);
    g.addColorStop(0, 'rgba(90,95,105,0.75)'); g.addColorStop(1, 'rgba(90,95,105,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, 6.283); ctx.fill();
  }
  for (const crate of race.crates) if (crate.active) drawCrate(ctx, crate, race.time);
  for (const pt of race.particles) {
    ctx.globalAlpha = clamp(pt.life * 2, 0, 1); ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (race.mode === 'timetrial') {
    const g = ghostAt(race);
    if (g) { drawKart(ctx, { ...p, x: g.x, y: g.y, ang: g.ang, shieldT: 0, starT: 0 }, 1, true); text(ctx, 'GHOST', g.x, g.y - 34, 12, '#bfe9ff', 'center', 900); }
  }
  for (const kart of race.karts) {
    drawKart(ctx, kart);
    text(ctx, kart.name, kart.x, kart.y - 32, 13, kart.isPlayer ? '#ffd23f' : 'rgba(255,255,255,0.92)', 'center', 800);
  }
  // Player marker.
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 44); ctx.lineTo(p.x - 9, p.y - 58); ctx.lineTo(p.x + 9, p.y - 58); ctx.closePath(); ctx.fill();
  for (const dart of race.darts) {
    ctx.save(); ctx.translate(dart.x, dart.y); ctx.rotate(dart.ang);
    ctx.fillStyle = '#f4841f'; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-12, -7); ctx.lineTo(-6, 0); ctx.lineTo(-12, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (p.smokeT > 0) { // smoked: grey blobs closing in
    ctx.fillStyle = 'rgba(80,85,95,0.45)';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc((i * 173) % W, (i * 211) % H, 150, 0, 6.283); ctx.fill(); }
    text(ctx, 'SMOKED!', W / 2, 172, 34, '#ffffff', 'center', 900);
  }

  // ---- HUD ----
  panel(ctx, 16, 14, 252, 104, 'rgba(12,16,28,0.94)');
  if (race.mode === 'timetrial') {
    text(ctx, 'TIME TRIAL', 32, 40, 17, '#8fd8ff');
    text(ctx, `LAP ${p.lap}/${race.laps}`, 32, 74, 34, '#ffffff', 'left', 900);
    text(ctx, `BEST ${fmtTime(race.ghost.bestTime)}${race.ghost.best.length ? ' · GHOST ON' : ''}`, 32, 102, 15, '#ffd23f');
  } else {
    text(ctx, `${ordinal(p.rank)}`, 32, 52, 46, '#ffd23f', 'left', 900);
    text(ctx, `/ ${race.karts.length}`, 152, 58, 24, '#ffffff', 'left', 800);
    text(ctx, `LAP ${p.lap}/${race.laps}`, 32, 96, 24, '#ffffff', 'left', 900);
    text(ctx, fmtTime(race.time), 160, 96, 22, '#8fd8ff', 'left', 800);
  }
  text(ctx, race.track.name.toUpperCase(), W / 2, 30, 19, 'rgba(255,255,255,0.95)', 'center', 900);
  const modeLabel = race.mode === 'cup' ? `ARCHIPELAGO CUP · RACE ${app.cup.raceIdx + 1}/4`
    : race.mode === 'timetrial' ? 'TIME TRIAL · BEAT YOUR GHOST' : 'QUICK RACE';
  text(ctx, `${modeLabel} · ${DIFFS[race.diffIdx].name}`, W / 2, 54, 14, '#ffd23f', 'center', 800);
  if (race.bannerT > 0 && race.phase === 'race') {
    ctx.save(); ctx.globalAlpha = clamp(race.bannerT, 0, 1);
    text(ctx, race.banner, W / 2, 112, 36, '#ffffff', 'center', 900);
    ctx.restore();
  }
  // Minimap + live standings (all 12).
  panel(ctx, W - 238, 14, 222, 158, 'rgba(12,16,28,0.94)');
  miniTrack(ctx, race.trackIdx, W - 226, 24, 198, 128, race.karts);
  text(ctx, 'MINIMAP', W - 127, 162, 12, '#8fd8ff', 'center', 800);
  if (race.mode !== 'timetrial') {
    panel(ctx, W - 238, 182, 222, 12 * 21 + 34, 'rgba(12,16,28,0.94)');
    text(ctx, 'LIVE STANDINGS', W - 127, 200, 13, '#ffd23f', 'center', 900);
    rankKarts(race).forEach((k, i) => {
      const y = 224 + i * 21;
      if (k.isPlayer) { rr(ctx, W - 230, y - 10, 206, 20, 6); ctx.fillStyle = 'rgba(255,210,63,0.22)'; ctx.fill(); }
      ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(W - 216, y, 6, 0, 6.283); ctx.fill();
      text(ctx, `${i + 1}. ${k.name}`, W - 204, y, 14, k.isPlayer ? '#ffd23f' : '#ffffff');
      const gap = k.finished ? fmtTime(k.finishTime) : i === 0 ? 'LEADER' : `+${Math.round((rankKarts(race)[0].prog - k.prog) * race.spacing / 9)}m`;
      text(ctx, gap, W - 32, y, 12, '#b9c6d8', 'right', 600);
    });
  } else {
    panel(ctx, W - 238, 182, 222, 118);
    text(ctx, 'GHOST LAP', W - 127, 204, 14, '#8fd8ff', 'center', 900);
    text(ctx, `BEST  ${fmtTime(race.ghost.bestTime)}`, W - 127, 234, 19, '#ffffff', 'center', 800);
    text(ctx, `LAST  ${fmtTime(p.lastLap)}`, W - 127, 262, 17, '#b9c6d8', 'center', 700);
    text(ctx, race.ghost.best.length ? 'ghost is on track — chase it!' : 'finish a lap to summon your ghost', W - 127, 288, 12, '#ffd23f', 'center', 600);
  }
  // Item slot + the full 8-item roster.
  panel(ctx, 16, H - 132, 118, 118);
  if (p.item) {
    const it = itemById(p.item);
    rr(ctx, 30, H - 118, 90, 62, 12); ctx.fillStyle = it.color; ctx.fill();
    text(ctx, it.glyph, 75, H - 86, 40, '#ffffff', 'center', 900);
    text(ctx, it.name, 75, H - 42, 13.5, '#ffffff', 'center', 800);
    text(ctx, 'SPACE / CLICK', 75, H - 24, 11, '#ffd23f', 'center', 700);
  } else {
    text(ctx, 'NO ITEM', 75, H - 86, 17, '#8b98ab', 'center', 800);
    text(ctx, 'hit a gold crate', 75, H - 58, 12.5, '#b9c6d8', 'center', 600);
    text(ctx, '8 items in play', 75, H - 34, 12.5, '#ffd23f', 'center', 700);
  }
  ITEMS.forEach((it, i) => {
    const x = 146 + i * 34, y = H - 46;
    rr(ctx, x, y, 30, 30, 7); ctx.fillStyle = p.item === it.id ? it.color : 'rgba(12,16,28,0.75)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.stroke();
    text(ctx, it.glyph, x + 15, y + 16, 16, '#ffffff', 'center', 900);
  });
  // Speed + drift/boost meter.
  panel(ctx, W - 238, H - 104, 222, 90);
  text(ctx, `${Math.round(Math.abs(p.speed) * 0.5)}`, W - 150, H - 66, 40, '#ffffff', 'right', 900);
  text(ctx, 'km/h', W - 140, H - 58, 16, '#8fd8ff');
  rr(ctx, W - 222, H - 36, 190, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
  const meter = p.boostT > 0 ? clamp(p.boostT / 1.7, 0, 1) : clamp(p.driftCharge / 1.4, 0, 1);
  if (meter > 0) { rr(ctx, W - 222, H - 36, 190 * meter, 12, 6); ctx.fillStyle = p.boostT > 0 ? '#ff7b33' : '#ffd23f'; ctx.fill(); }
  text(ctx, p.starT > 0 ? 'STARFRUIT POWER!' : p.shieldT > 0 ? 'SHIELD UP' : p.magnetT > 0 ? 'MAGNET ON' : p.boostT > 0 ? 'BOOST!' : 'SHIFT = DRIFT', W - 127, H - 96, 13, '#ffd23f', 'center', 800);
  // Race progress ribbon with every kart tick.
  const barX = 300, barW = W - 600;
  rr(ctx, barX, H - 30, barW, 10, 5); ctx.fillStyle = 'rgba(12,16,28,0.75)'; ctx.fill();
  for (const k of race.karts) {
    const f = clamp(k.prog / (race.laps * race.samples.length), 0, 1);
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(barX + f * barW, H - 25, k.isPlayer ? 7 : 5, 0, 6.283); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  text(ctx, 'WASD/arrows drive · SHIFT drift · SPACE item · hold mouse to steer · P pause', W / 2, H - 48, 13, 'rgba(255,255,255,0.85)', 'center', 600);

  if (race.phase === 'countdown') {
    const c = Math.ceil(race.countdown - 0.2);
    ctx.fillStyle = 'rgba(8,10,18,0.35)'; ctx.fillRect(0, 0, W, H);
    text(ctx, race.track.name.toUpperCase(), W / 2, 150, 42, '#ffffff', 'center', 900);
    text(ctx, `${race.karts.length} karts · ${race.laps} laps · ${race.mode === 'cup' ? `cup race ${app.cup.raceIdx + 1} of 4` : race.mode}`, W / 2, 192, 21, '#ffd23f', 'center', 800);
    ctx.beginPath(); ctx.arc(W / 2, 330, 78, 0, 6.283); ctx.fillStyle = 'rgba(12,16,28,0.88)'; ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.stroke();
    text(ctx, c > 0 ? String(c) : 'GO!', W / 2, 332, 72, '#ffd23f', 'center', 900);
    text(ctx, `You are ${p.name} — starting ${ordinal(p.slot + 1)} of ${race.karts.length}`, W / 2, 452, 22, '#ffffff', 'center', 800);
  }
  if (app.paused) {
    ctx.fillStyle = 'rgba(8,10,18,0.62)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, 300, 56, '#ffffff', 'center', 900);
    text(ctx, 'P / Esc resume · R restart race · Q quit to menu', W / 2, 356, 21, '#ffd23f', 'center', 700);
  }
}

// ---- menu / standings / final ---------------------------------------------
export const MODES = [
  { id: 'cup', name: '🏆 ARCHIPELAGO CUP', blurb: '4 races · points 15-12-10… · trophy' },
  { id: 'quick', name: '⚡ QUICK RACE', blurb: 'one circuit · 12 karts · 3 laps' },
  { id: 'timetrial', name: '👻 TIME TRIAL', blurb: 'solo · chase your best-lap ghost' },
];
function menuHits(app) {
  const hits = [];
  TRACKS.forEach((_, i) => hits.push({ x: 24, y: 196 + i * 108, w: 308, h: 98, act: () => { app.trackIdx = i; } }));
  MODES.forEach((m, i) => hits.push({ x: 356, y: 196 + i * 74, w: 548, h: 64, act: () => { app.mode = m.id; } }));
  DIFFS.forEach((_, i) => hits.push({ x: 356 + i * 186, y: 430, w: 176, h: 48, act: () => { app.diffIdx = i; } }));
  RACERS.forEach((_, i) => hits.push({ x: 928 + (i % 3) * 110, y: 196 + Math.floor(i / 3) * 108, w: 102, h: 98, act: () => { app.kartIdx = i; } }));
  hits.push({ x: 356, y: 614, w: 548, h: 62, act: () => startChampionship(app) });
  return hits;
}
function drawMenu(ctx, app) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#123a5e'); g.addColorStop(0.55, '#17573f'); g.addColorStop(1, '#0d2b1e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  batikDots(ctx, 0, 0, W, H, 'rgba(255,210,63,0.20)');
  text(ctx, 'BATIK GRAND PRIX', W / 2, 44, 54, '#ffffff', 'center', 900);
  text(ctx, 'A R C H I P E L A G O   C U P', W / 2, 84, 21, '#ffd23f', 'center', 900);
  rr(ctx, W / 2 - 430, 104, 860, 44, 22); ctx.fillStyle = '#e63946'; ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '4 TRACKS  •  12 KARTS  •  8 ITEMS  •  CUP + TIME TRIAL', W / 2, 127, 27, '#ffffff', 'center', 900);
  text(ctx, '1 · TRACK', 24, 172, 19, '#ffd23f', 'left', 900);
  text(ctx, app.mode === 'cup' ? '(cup runs all 4 in order)' : '(click to pick)', 150, 172, 14, '#b9c6d8', 'left', 600);
  text(ctx, '2 · MODE + DIFFICULTY', 356, 172, 19, '#ffd23f', 'left', 900);
  text(ctx, '3 · YOUR KART — 12 RACERS', 928, 172, 19, '#ffd23f', 'left', 900);

  TRACKS.forEach((t, i) => {
    const x = 24, y = 196 + i * 108, sel = app.trackIdx === i;
    panel(ctx, x, y, 308, 98, sel ? 'rgba(230,57,70,0.88)' : 'rgba(12,16,28,0.82)');
    if (sel) { rr(ctx, x, y, 308, 98, 14); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = t.ground; rr(ctx, x + 10, y + 10, 118, 78, 10); ctx.fill();
    miniTrack(ctx, i, x + 14, y + 14, 110, 70);
    text(ctx, `${i + 1}. ${t.name.replace(' Circuit', '')}`, x + 140, y + 26, 16.5, '#ffffff', 'left', 900);
    text(ctx, t.tag, x + 140, y + 50, 13, '#ffd9a0', 'left', 600);
    text(ctx, `${t.laps} laps · 12 karts`, x + 140, y + 74, 13, '#b9c6d8', 'left', 600);
  });
  MODES.forEach((m, i) => {
    const x = 356, y = 196 + i * 74, sel = app.mode === m.id;
    panel(ctx, x, y, 548, 64, sel ? 'rgba(230,57,70,0.88)' : 'rgba(12,16,28,0.82)');
    if (sel) { rr(ctx, x, y, 548, 64, 14); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke(); }
    text(ctx, m.name, x + 22, y + 24, 23, '#ffffff', 'left', 900);
    text(ctx, m.blurb, x + 22, y + 48, 15, '#ffd9a0', 'left', 600);
  });
  DIFFS.forEach((d, i) => {
    const x = 356 + i * 186, sel = app.diffIdx === i;
    panel(ctx, x, 430, 176, 48, sel ? 'rgba(255,183,3,0.92)' : 'rgba(12,16,28,0.82)');
    text(ctx, d.name, x + 88, 448, 19, sel ? '#231a00' : '#ffffff', 'center', 900);
    text(ctx, d.blurb, x + 88, 468, 12, sel ? '#5a4500' : '#b9c6d8', 'center', 600);
  });
  // The 8 items, named.
  panel(ctx, 356, 490, 548, 108);
  text(ctx, '8 ITEMS IN EVERY RACE', 630, 510, 15, '#ffd23f', 'center', 900);
  ITEMS.forEach((it, i) => {
    const x = 372 + (i % 4) * 134, y = 528 + Math.floor(i / 4) * 36;
    rr(ctx, x, y, 30, 30, 7); ctx.fillStyle = it.color; ctx.fill();
    text(ctx, it.glyph, x + 15, y + 16, 17, '#ffffff', 'center', 900);
    text(ctx, it.name.replace('Golden ', ''), x + 36, y + 16, 12.5, '#ffffff', 'left', 700);
  });
  RACERS.forEach((r, i) => {
    const x = 928 + (i % 3) * 110, y = 196 + Math.floor(i / 3) * 108, sel = app.kartIdx === i;
    panel(ctx, x, y, 102, 98, sel ? 'rgba(230,57,70,0.9)' : 'rgba(12,16,28,0.82)');
    if (sel) { rr(ctx, x, y, 102, 98, 14); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke(); }
    drawKart(ctx, { x: x + 51, y: y + 30, ang: 0, color: r.color, dark: r.dark, slot: i, shieldT: 0, starT: 0 }, 0.92);
    text(ctx, r.name, x + 51, y + 58, 15, '#ffffff', 'center', 900);
    [['S', r.spd], ['A', r.acc], ['H', r.hnd]].forEach(([lab, v], j) => {
      const bx = x + 10 + j * 30;
      rr(ctx, bx + 9, y + 71, 17, 8, 3); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fill();
      rr(ctx, bx + 9, y + 71, 17 * v / 10, 8, 3); ctx.fillStyle = '#ffd23f'; ctx.fill();
    });
    text(ctx, `S${r.spd} A${r.acc} H${r.hnd}`, x + 51, y + 91, 10.5, '#ffd9a0', 'center', 700);
  });
  rr(ctx, 356, 614, 548, 62, 16); ctx.fillStyle = '#ffb703'; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  const startLabel = app.mode === 'cup' ? 'START CUP — RACE 1: SAWA TERRACE →'
    : app.mode === 'timetrial' ? `START TIME TRIAL — ${TRACKS[app.trackIdx].name.toUpperCase()} →`
    : `START RACE — ${TRACKS[app.trackIdx].name.toUpperCase()} →`;
  text(ctx, startLabel, 630, 646, 21, '#231a00', 'center', 900);
  text(ctx, 'Click to choose · Enter start · WASD drive · SHIFT drift · SPACE item · mouse steer', W / 2, 700, 15, 'rgba(255,255,255,0.9)', 'center', 600);
}
function standingsRows(app) {
  // Cup: cumulative points. Quick/TT: last race order.
  if (app.mode === 'cup' && app.cup) {
    return RACERS.map((r, i) => ({ racerIdx: i, name: r.name, color: r.color, total: app.cup.points[i], last: app.cup.lastPoints[i] }))
      .sort((a, b) => b.total - a.total || b.last - a.last);
  }
  return (app.lastResults || []).map((k) => ({ racerIdx: k.racerIdx, name: k.name, color: k.color, total: k.finishTime, last: 0 }));
}
function drawStandings(ctx, app, final = false) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, final ? '#3a2a05' : '#123a5e'); g.addColorStop(1, '#0d2b1e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  batikDots(ctx, 0, 0, W, H, 'rgba(255,210,63,0.16)');
  const rows = standingsRows(app);
  const champ = rows[0];
  if (final && app.mode === 'cup') {
    text(ctx, '🏆 ARCHIPELAGO CUP CHAMPION 🏆', W / 2, 48, 40, '#ffd23f', 'center', 900);
    text(ctx, `${champ.name.toUpperCase()} — ${champ.total} POINTS OVER 4 RACES`, W / 2, 90, 24, '#ffffff', 'center', 900);
    // Podium with the top 3 karts.
    const podium = [[1, 470, 270], [0, 640, 234], [2, 810, 300]];
    for (const [ri, x, y] of podium) {
      const row = rows[ri], r = RACERS[row.racerIdx];
      rr(ctx, x - 78, y + 34, 156, 390 - (y + 34), 10);
      ctx.fillStyle = ri === 0 ? '#ffb703' : ri === 1 ? '#c0c8d4' : '#cd7f32'; ctx.fill();
      text(ctx, String(ri + 1), x, y + 78, 48, 'rgba(20,16,0,0.75)', 'center', 900);
      drawKart(ctx, { x, y, ang: 0, color: r.color, dark: r.dark, slot: row.racerIdx, shieldT: 0, starT: ri === 0 ? 1 : 0 }, 1.5);
      text(ctx, row.name, x, y - 48, 22, '#ffffff', 'center', 900);
      text(ctx, `${row.total} pts`, x, y - 24, 16, '#ffd23f', 'center', 800);
    }
    // Trophy.
    ctx.save(); ctx.translate(640, 128);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(-26, -22); ctx.lineTo(26, -22); ctx.quadraticCurveTo(24, 16, 0, 20); ctx.quadraticCurveTo(-24, 16, -26, -22); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(-32, -10, 13, 1.2, 4.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(32, -10, 13, -1.3, 1.9); ctx.stroke();
    ctx.fillRect(-5, 20, 10, 14); ctx.fillRect(-18, 34, 36, 8);
    ctx.restore();
  } else if (final) {
    text(ctx, app.mode === 'timetrial' ? 'TIME TRIAL COMPLETE' : 'RACE RESULTS', W / 2, 52, 42, '#ffffff', 'center', 900);
    const p = app.lastResults.find((k) => k.isPlayer);
    text(ctx, app.mode === 'timetrial'
      ? `Best lap ${fmtTime(app.race.ghost.bestTime)} · total ${fmtTime(p.finishTime)}`
      : `${champ.name} wins · you finished ${ordinal(p.rank)} of 12 in ${fmtTime(p.finishTime)}`,
      W / 2, 96, 23, '#ffd23f', 'center', 800);
  } else {
    text(ctx, `CUP STANDINGS — AFTER RACE ${app.cup.raceIdx + 1} OF 4`, W / 2, 48, 38, '#ffffff', 'center', 900);
    const winner = app.lastResults[0];
    text(ctx, `${winner.name} won ${TRACKS[app.cup.raceIdx].name} · points 15-12-10-8-6-5-4-3-2-1`, W / 2, 88, 20, '#ffd23f', 'center', 800);
  }
  // Table of all 12.
  const tx = final && app.mode === 'cup' ? 150 : 240, tw = final && app.mode === 'cup' ? 980 : 800;
  const ty = final && app.mode === 'cup' ? 424 : 132;
  const rowH = final && app.mode === 'cup' ? 17.5 : 32;
  panel(ctx, tx - 14, ty - 30, tw + 28, rowH * 12 + 48);
  text(ctx, 'POS', tx + 26, ty - 12, 13, '#8fd8ff', 'center', 900);
  text(ctx, 'RACER', tx + 120, ty - 12, 13, '#8fd8ff', 'left', 900);
  if (app.mode === 'cup') {
    text(ctx, final ? 'TOTAL' : 'THIS RACE', tx + tw - 210, ty - 12, 13, '#8fd8ff', 'center', 900);
    text(ctx, final ? 'FINAL RACE' : 'CUP TOTAL', tx + tw - 70, ty - 12, 13, '#ffd23f', 'center', 900);
  } else text(ctx, 'TIME', tx + tw - 70, ty - 12, 13, '#ffd23f', 'center', 900);
  rows.forEach((row, i) => {
    const y = ty + 12 + i * rowH, isP = row.racerIdx === app.kartIdx;
    if (isP) { rr(ctx, tx - 6, y - rowH / 2 + 2, tw + 12, rowH - 2, 7); ctx.fillStyle = 'rgba(255,210,63,0.22)'; ctx.fill(); }
    text(ctx, `${i + 1}`, tx + 26, y, rowH > 24 ? 19 : 15, i === 0 ? '#ffd23f' : '#ffffff', 'center', 900);
    ctx.fillStyle = row.color; ctx.beginPath(); ctx.arc(tx + 66, y, rowH > 24 ? 10 : 7, 0, 6.283); ctx.fill();
    text(ctx, row.name + (isP ? '  (YOU)' : ''), tx + 88, y, rowH > 24 ? 19 : 15, isP ? '#ffd23f' : '#ffffff', 'left', 800);
    if (app.mode === 'cup') {
      const maxPts = Math.max(...rows.map((r) => r.total), 1);
      rr(ctx, tx + 300, y - 6, (tw - 560) * row.total / maxPts, 12, 6);
      ctx.fillStyle = row.color; ctx.fill();
      text(ctx, final ? `${row.total}` : `+${row.last}`, tx + tw - 210, y, rowH > 24 ? 18 : 14, '#ffffff', 'center', 800);
      text(ctx, final ? `+${row.last}` : `${row.total}`, tx + tw - 70, y, rowH > 24 ? 19 : 15, '#ffd23f', 'center', 900);
    } else {
      text(ctx, fmtTime(row.total), tx + tw - 70, y, 18, '#ffffff', 'center', 800);
    }
  });
  if (!final && app.mode === 'cup') {
    const next = TRACKS[app.cup.raceIdx + 1];
    panel(ctx, 240, 596, 800, 92);
    ctx.fillStyle = next.ground; rr(ctx, 256, 608, 150, 68, 10); ctx.fill();
    miniTrack(ctx, app.cup.raceIdx + 1, 260, 612, 142, 60);
    text(ctx, `NEXT — RACE ${app.cup.raceIdx + 2}/4: ${next.name.replace(' Circuit', '').toUpperCase()}`, 430, 624, 19, '#ffffff', 'left', 900);
    text(ctx, `${next.tag} · ${next.laps} laps · Enter / click to race`, 430, 654, 15, '#ffd9a0', 'left', 600);
    rr(ctx, 880, 612, 144, 60, 12); ctx.fillStyle = '#ffb703'; ctx.fill();
    text(ctx, 'NEXT RACE →', 952, 643, 17, '#231a00', 'center', 900);
  } else {
    rr(ctx, W / 2 - 230, H - 64, 460, 50, 14); ctx.fillStyle = '#ffb703'; ctx.fill();
    text(ctx, 'BACK TO MENU — ENTER / CLICK', W / 2, H - 38, 19, '#231a00', 'center', 900);
  }
}

// ---- app flow ---------------------------------------------------------------
export function newApp() {
  return { screen: 'menu', mode: 'cup', trackIdx: 0, kartIdx: 0, diffIdx: 1, race: null, cup: null, lastResults: null, paused: false, seed: 20261223 };
}
export function startChampionship(app) {
  app.cup = app.mode === 'cup' ? { raceIdx: 0, points: RACERS.map(() => 0), lastPoints: RACERS.map(() => 0) } : null;
  startRace(app);
}
export function startRace(app) {
  const trackIdx = app.mode === 'cup' ? app.cup.raceIdx : app.trackIdx;
  app.race = createRace({
    trackIdx, mode: app.mode, diffIdx: app.diffIdx, playerIdx: app.kartIdx,
    seed: app.seed + trackIdx * 131 + (app.cup ? app.cup.raceIdx * 17 : 0),
  });
  app.paused = false;
  app.screen = 'race';
}
export function completeRace(app) {
  const results = finishField(app.race);
  app.lastResults = results;
  if (app.mode === 'cup') {
    app.cup.lastPoints = RACERS.map(() => 0);
    results.forEach((k, i) => { app.cup.points[k.racerIdx] += POINTS[i]; app.cup.lastPoints[k.racerIdx] = POINTS[i]; });
    app.screen = app.cup.raceIdx >= 3 ? 'final' : 'standings';
  } else app.screen = 'final';
  return results;
}
export function advanceCup(app) {
  if (app.mode === 'cup' && app.screen === 'standings') { app.cup.raceIdx++; startRace(app); }
  else { app.screen = 'menu'; app.race = null; }
}
export function drawApp(ctx, app) {
  if (app.screen === 'menu') drawMenu(ctx, app);
  else if (app.screen === 'race') drawRace(ctx, app);
  else if (app.screen === 'standings') drawStandings(ctx, app, false);
  else drawStandings(ctx, app, true);
}

// Screenshot staging (?shot=cover|race|standings|trophy): each frame is the real
// game state after simulating real races with the AI driving every kart.
export function stageShot(name) {
  const app = newApp();
  if (name === 'cover') return app;
  if (name === 'race') {
    app.mode = 'quick'; app.trackIdx = 1; app.seed += 17; // Ashfall Volcano: lava + ash reads instantly
    startChampionship(app);
    app.race.phase = 'race'; app.race.countdown = 0;
    for (let i = 0; i < 30 * 16; i++) stepRace(app.race, 1 / 30, null);
    const p = app.race.player;
    p.item = 'shield'; p.boostT = 1.6; // sambal flames + a held coconut shield in the slot
    for (let i = 0; i < 14; i++) stepRace(app.race, 1 / 30, null); // let boost particles trail
    setBanner(app.race, `LAP ${p.lap} — ${ordinal(p.rank)} OF 12 · ASHFALL VOLCANO`, 9);
    return app;
  }
  // Cup scenes: genuinely race the championship with autopilot on every kart.
  app.mode = 'cup';
  startChampionship(app);
  const racesToRun = name === 'trophy' ? 4 : 1;
  for (let r = 0; r < racesToRun; r++) {
    app.race.phase = 'race'; app.race.countdown = 0;
    let guard = 0;
    while (app.race.phase !== 'done' && guard++ < 30 * 240) stepRace(app.race, 1 / 30, null);
    completeRace(app);
    if (r < racesToRun - 1) advanceCup(app);
  }
  return app;
}

// ---- browser boot -----------------------------------------------------------
if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const app = shot ? stageShot(shot) : newApp();
  if (params.get('demo') === '1' && !shot) { startChampionship(app); app.demo = true; }
  window.BATIK_CUP = () => ({
    screen: app.screen, mode: app.mode,
    race: app.race ? { track: app.race.track.name, time: app.race.time, phase: app.race.phase,
      playerRank: app.race.player.rank, playerLap: app.race.player.lap,
      finished: app.race.karts.filter((k) => k.finished).length, itemsUsed: app.race.itemLog.slice() } : null,
    cup: app.cup ? { raceIdx: app.cup.raceIdx, points: app.cup.points.slice() } : null,
  });

  // Tiny WebAudio synth: countdown, pickup, item, finish. Starts on first gesture.
  let audio = null, muted = false;
  const beep = (freq, dur = 0.12, type = 'square', vol = 0.05) => {
    if (!audio || muted) return;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  };
  const ensureAudio = () => { if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } } };

  const keys = new Set();
  let mouse = { down: false, x: 0, y: 0 };
  let prevCountdown = 99, prevItem = null, prevPhase = '';
  addEventListener('keydown', (e) => {
    ensureAudio();
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys.add(k);
    if (k === 'm' && app.screen !== 'menu') muted = !muted;
    if (app.screen === 'menu') {
      if (k === 'enter') startChampionship(app);
      else if (k >= '1' && k <= '4') app.trackIdx = Number(k) - 1;
      else if (k === 'arrowleft') app.kartIdx = (app.kartIdx + 11) % 12;
      else if (k === 'arrowright') app.kartIdx = (app.kartIdx + 1) % 12;
      else if (k === 'm') app.mode = MODES[(MODES.findIndex((m) => m.id === app.mode) + 1) % 3].id;
      else if (k === 'd') app.diffIdx = (app.diffIdx + 1) % 3;
    } else if (app.screen === 'race') {
      if (k === 'p' || k === 'escape') app.paused = !app.paused;
      else if (k === 'r') startRace(app);
      else if (k === 'q' && app.paused) { app.screen = 'menu'; app.race = null; }
    } else if (k === 'enter' || k === ' ') advanceCup(app);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  };
  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    const pos = toGame(e); mouse = { down: true, ...pos };
    if (app.screen === 'menu') {
      for (const hit of menuHits(app)) {
        if (pos.x >= hit.x && pos.x <= hit.x + hit.w && pos.y >= hit.y && pos.y <= hit.y + hit.h) { hit.act(); beep(660, 0.07); break; }
      }
    } else if (app.screen === 'standings' || app.screen === 'final') advanceCup(app);
    else if (app.screen === 'race' && pos.x < 140 && pos.y > H - 140) app.itemQueued = true; // click item slot
  });
  canvas.addEventListener('pointermove', (e) => { if (mouse.down) mouse = { down: true, ...toGame(e) }; });
  addEventListener('pointerup', () => { mouse.down = false; });

  let last = 0, acc = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dtReal = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (app.screen === 'race' && app.race && !app.paused && !shot) {
      acc += dtReal;
      const step = 1 / 60;
      while (acc >= step) {
        acc -= step;
        let input = null;
        if (!app.demo) {
          const left = keys.has('a') || keys.has('arrowleft'), right = keys.has('d') || keys.has('arrowright');
          const up = keys.has('w') || keys.has('arrowup'), down = keys.has('s') || keys.has('arrowdown');
          input = {
            steer: (right ? 1 : 0) - (left ? 1 : 0),
            throttle: up ? 1 : down ? -1 : 0,
            drift: keys.has('shift'),
            useItem: keys.has(' ') || keys.has('e') || !!app.itemQueued,
          };
          if (mouse.down && app.race.phase === 'race') {
            const p = app.race.player;
            const want = Math.atan2(mouse.y - H / 2, mouse.x - W / 2);
            input.steer = clamp(angDiff(p.ang, want) * 2.2, -1, 1);
            input.throttle = 1;
          }
          app.itemQueued = false;
        }
        stepRace(app.race, step, input);
        if (app.race.player.finished || app.race.phase === 'done') { completeRace(app); beep(880, 0.3, 'triangle', 0.08); break; }
      }
      const race = app.race;
      if (race) {
        const c = Math.ceil(race.countdown - 0.2);
        if (race.phase === 'countdown' && c !== prevCountdown && c > 0) beep(440, 0.15);
        if (prevPhase === 'countdown' && race.phase === 'race') beep(880, 0.3);
        if (race.player.item && race.player.item !== prevItem) beep(990, 0.09, 'triangle');
        prevCountdown = c; prevPhase = race.phase; prevItem = race.player.item;
      }
    }
    drawApp(ctx, app);
  };
  requestAnimationFrame(frame);
}
