// Batik Grand Prix — Rice-Terrace Kart Cup
// An original top-down kart racer: 8 karts, 3 laps around a batik-bannered
// circuit through rice terraces, palm groves and warung stalls at dawn.
// Items: Sambal Boost, Coconut Shield, Durian Drop, Gamelan Gong.
// Static files only, no network, no assets — everything is drawn in code.

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const WORLD_W = 2800, WORLD_H = 2000;
const TRACK_HALF = 112;           // half the asphalt width
const LAPS = 3;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');  // grid | race | item | finish (screenshot staging)
const DEMO = params.has('demo');  // attract mode: AI drives your kart

// ---------- deterministic rng (scenery + staging are reproducible) ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261223);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function fmtTime(s) {
  if (!isFinite(s)) return '--:--.-';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return m + ':' + sec.toFixed(1).padStart(4, '0');
}
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');

// ---------- track spline ----------
const CTRL = [
  [620, 1620], [1250, 1680], [1850, 1620], [2280, 1420], [2380, 1010],
  [2120, 660], [2320, 360], [1870, 225], [1320, 395], [960, 225],
  [560, 305], [355, 660], [665, 955], [430, 1265],
];
const SAMPLES = 1100;
const track = []; // {x,y,tx,ty,nx,ny,s} s = arc length
{
  const pts = CTRL, n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const seg = Math.ceil(SAMPLES / n);
    for (let j = 0; j < seg; j++) {
      const t = j / seg, t2 = t * t, t3 = t2 * t;
      raw.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  let s = 0;
  for (let i = 0; i < raw.length; i++) {
    const [x, y] = raw[i], [px, py] = raw[(i - 1 + raw.length) % raw.length], [qx, qy] = raw[(i + 1) % raw.length];
    if (i > 0) s += Math.hypot(x - raw[i - 1][0], y - raw[i - 1][1]);
    let tx = qx - px, ty = qy - py; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    track.push({ x, y, tx, ty, nx: -ty, ny: tx, s });
  }
}
const TRACK_LEN = track[track.length - 1].s + Math.hypot(track[0].x - track[track.length - 1].x, track[0].y - track[track.length - 1].y);
function pointAt(frac, lane = 0) {
  const d = ((frac % 1) + 1) % 1 * TRACK_LEN;
  let lo = 0, hi = track.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (track[mid].s < d) lo = mid + 1; else hi = mid; }
  const p = track[lo];
  return { x: p.x + p.nx * lane, y: p.y + p.ny * lane, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny, idx: lo };
}
function nearestIdx(x, y, hint) {
  let best = hint, bd = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((hint + k) % track.length + track.length) % track.length;
    const dx = track[i].x - x, dy = track[i].y - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bd) };
}

// ---------- racers ----------
const RACERS = [
  { name: 'YOU',   color: '#e63b2e', accent: '#ffd23f', helmet: '#fff3d6' },
  { name: 'Sari',  color: '#0e9aa7', accent: '#e0fbfc', helmet: '#073b4c' },
  { name: 'Bimo',  color: '#f4a259', accent: '#5b2a86', helmet: '#2d1b4e' },
  { name: 'Dewi',  color: '#7b2d8b', accent: '#ffd6ff', helmet: '#ffe45e' },
  { name: 'Joko',  color: '#2a9d4f', accent: '#fefae0', helmet: '#1b4332' },
  { name: 'Putri', color: '#ef6f9c', accent: '#fff0f3', helmet: '#590d22' },
  { name: 'Arif',  color: '#4361ee', accent: '#caf0f8', helmet: '#ffd60a' },
  { name: 'Rina',  color: '#f2e8cf', accent: '#bc4749', helmet: '#386641' },
];
const ITEMS = {
  sambal:  { label: 'SAMBAL BOOST',   icon: '🌶', color: '#e63b2e' },
  coconut: { label: 'COCONUT SHIELD', icon: '🥥', color: '#8a5a33' },
  durian:  { label: 'DURIAN DROP',    icon: '🦔', color: '#6a994e' },
  gong:    { label: 'GAMELAN GONG',   icon: '🔔', color: '#d9a441' },
};

// ---------- scenery (pre-rendered once to an offscreen world canvas) ----------
const world = document.createElement('canvas');
world.width = WORLD_W; world.height = WORLD_H;
function drawScenery() {
  const g = world.getContext('2d');
  const grad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  grad.addColorStop(0, '#2e6b3e'); grad.addColorStop(0.55, '#256138'); grad.addColorStop(1, '#1d5230');
  g.fillStyle = grad; g.fillRect(0, 0, WORLD_W, WORLD_H);
  // mowing stripes
  g.save(); g.globalAlpha = 0.07; g.fillStyle = '#ffffff';
  for (let x = -WORLD_H; x < WORLD_W; x += 180) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 90, 0); g.lineTo(x + 90 + WORLD_H, WORLD_H); g.lineTo(x + WORLD_H, WORLD_H); g.fill(); }
  g.restore();
  // rice-terrace contour bands (infield west + south-east)
  const terrace = (cx, cy, r0, rings) => {
    for (let i = rings; i >= 1; i--) {
      const r = r0 * i / rings;
      g.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) {
        const wob = 1 + 0.16 * Math.sin(a * 3 + i) + 0.08 * Math.sin(a * 5 - i * 2);
        const x = cx + Math.cos(a) * r * 1.35 * wob, y = cy + Math.sin(a) * r * 0.8 * wob;
        a === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.closePath();
      g.fillStyle = i % 2 ? '#7fb069' : '#a7c957'; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(240,255,220,.5)'; g.lineWidth = 3; g.stroke();
    }
    g.beginPath(); g.ellipse(cx, cy, r0 * 0.32, r0 * 0.2, 0, 0, Math.PI * 2);
    g.fillStyle = '#8ecae6'; g.fill(); g.strokeStyle = '#e0fbfc'; g.lineWidth = 4; g.stroke();
  };
  terrace(1080, 830, 330, 7);
  terrace(2450, 1780, 260, 6);
  terrace(240, 1780, 220, 5);
  // stepped stone temple (candi) on the infield east
  {
    const cx = 1720, cy = 880;
    g.beginPath(); g.ellipse(cx, cy + 130, 300, 90, 0, 0, Math.PI * 2);
    g.fillStyle = '#57a773'; g.fill();
    for (let i = 0; i < 5; i++) {
      const w = 340 - i * 58, h = 240 - i * 42;
      g.fillStyle = ['#6c757d', '#7d8590', '#8d99ae', '#9aa5b1', '#adb5bd'][i];
      g.strokeStyle = '#343a40'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, 14); g.fill(); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(cx - w / 2, cy + h / 2 - 12, w, 12);
    }
    g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.fillStyle = '#ffd23f'; g.fill();
    g.strokeStyle = '#9a6b12'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#9a6b12'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('✦', cx, cy + 1);
    // temple steps south
    g.fillStyle = '#8d99ae'; g.fillRect(cx - 42, cy + 118, 84, 90);
    g.strokeStyle = '#343a40'; g.strokeRect(cx - 42, cy + 118, 84, 90);
  }
  // dirt aprons under stalls + flower speckle
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    g.fillStyle = ['#ffd6ff', '#ffe45e', '#ffffff', '#ffb4a2'][i % 4];
    g.globalAlpha = 0.5; g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;

  // ---- track ribbon ----
  const ribbon = (width, style) => {
    g.beginPath();
    track.forEach((p, i) => i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y));
    g.closePath(); g.strokeStyle = style; g.lineWidth = width;
    g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
  };
  ribbon(TRACK_HALF * 2 + 44, '#e9d8a6');            // sandy shoulder
  ribbon(TRACK_HALF * 2 + 26, '#9d2c2c');            // batik-red border
  ribbon(TRACK_HALF * 2 + 10, '#f4ead5');            // cream pinstripe
  ribbon(TRACK_HALF * 2, '#3d4451');                 // asphalt
  ribbon(TRACK_HALF * 2 - 26, '#454e5c');            // worn centre
  // batik dots along both edges
  for (let i = 0; i < track.length; i += 7) {
    const p = track[i];
    for (const side of [-1, 1]) {
      g.beginPath();
      g.arc(p.x + p.nx * side * (TRACK_HALF + 8), p.y + p.ny * side * (TRACK_HALF + 8), 4.2, 0, Math.PI * 2);
      g.fillStyle = (i / 7) % 2 ? '#ffd23f' : '#f4ead5'; g.fill();
    }
  }
  // kerbs: alternating red/cream blocks just inside the edge
  for (let i = 0; i < track.length; i += 5) {
    const p = track[i], q = track[(i + 5) % track.length];
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(p.x + p.nx * side * TRACK_HALF, p.y + p.ny * side * TRACK_HALF);
      g.lineTo(q.x + q.nx * side * TRACK_HALF, q.y + q.ny * side * TRACK_HALF);
      g.lineTo(q.x + q.nx * side * (TRACK_HALF - 13), q.y + q.ny * side * (TRACK_HALF - 13));
      g.lineTo(p.x + p.nx * side * (TRACK_HALF - 13), p.y + p.ny * side * (TRACK_HALF - 13));
      g.closePath();
      g.fillStyle = ((i / 5) | 0) % 2 ? '#e63b2e' : '#f4ead5'; g.fill();
    }
  }
  // centre dashes + direction chevrons
  g.strokeStyle = 'rgba(244,234,213,.75)'; g.lineWidth = 5; g.setLineDash([34, 40]);
  g.beginPath(); track.forEach((p, i) => i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y));
  g.closePath(); g.stroke(); g.setLineDash([]);
  for (const f of [0.09, 0.24, 0.4, 0.55, 0.7, 0.86]) {
    const p = pointAt(f);
    g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.ty, p.tx));
    g.fillStyle = 'rgba(255,210,63,.85)';
    for (const off of [-52, 52]) {
      g.beginPath(); g.moveTo(26, off); g.lineTo(-16, off - 20); g.lineTo(-4, off); g.lineTo(-16, off + 20); g.closePath(); g.fill();
    }
    g.restore();
  }
  // start / finish checker
  {
    const p = pointAt(0);
    g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.ty, p.tx));
    const cols = 8, rows = 3, cw = (TRACK_HALF * 2) / cols, ch = 15;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      g.fillStyle = (r + c) % 2 ? '#14181f' : '#ffffff';
      g.fillRect(-ch * rows / 2 + r * ch, -TRACK_HALF + c * cw, ch, cw);
    }
    g.restore();
  }
  // grid slots painted behind the line
  for (let i = 0; i < 8; i++) {
    const back = 70 + Math.floor(i / 2) * 86, lane = (i % 2 ? 1 : -1) * 52;
    const p = pointAt(1 - back / TRACK_LEN, lane);
    g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.ty, p.tx));
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4;
    g.strokeRect(-30, -24, 60, 48);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = 'bold 22px Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), 0, 1);
    g.restore();
  }

  // ---- warung stalls with batik awnings ----
  const awningCols = [['#e63b2e', '#f4ead5'], ['#0e9aa7', '#f4ead5'], ['#f4a259', '#7b2d8b'], ['#2a9d4f', '#ffe45e']];
  for (let k = 0; k < 14; k++) {
    const f = (k + 0.35) / 14, side = k % 2 ? 1 : -1;
    const p = pointAt(f, side * (TRACK_HALF + 105));
    g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.ty, p.tx) + (side > 0 ? 0 : Math.PI));
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(6, 10, 62, 42, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8a5a33'; g.fillRect(-52, -30, 104, 60);
    const [a, b] = awningCols[k % 4];
    for (let sIdx = 0; sIdx < 6; sIdx++) { g.fillStyle = sIdx % 2 ? a : b; g.fillRect(-58 + sIdx * 19.4, -40, 19.4, 80); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.strokeRect(-58, -40, 116, 80);
    g.fillStyle = '#ffd23f';
    for (let sIdx = 0; sIdx < 5; sIdx++) { g.beginPath(); g.arc(-40 + sIdx * 20, 0, 5, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  // bunting strung across the track
  for (const f of [0.015, 0.19, 0.36, 0.52, 0.68, 0.84]) {
    const a = pointAt(f, -TRACK_HALF - 26), b = pointAt(f, TRACK_HALF + 26);
    g.strokeStyle = 'rgba(20,24,31,.8)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(a.x, a.y);
    g.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 16, b.x, b.y); g.stroke();
    const cols = ['#e63b2e', '#ffd23f', '#0e9aa7', '#ef6f9c', '#2a9d4f'];
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t) + Math.sin(t * Math.PI) * 16;
      g.fillStyle = cols[i % 5];
      g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.lineTo(x, y + 24); g.closePath(); g.fill();
    }
    for (const p of [a, b]) { g.fillStyle = '#5b3a1e'; g.beginPath(); g.arc(p.x, p.y, 7, 0, Math.PI * 2); g.fill(); }
  }
  // palm trees + round trees, kept off the asphalt
  let planted = 0, guard = 0;
  while (planted < 170 && guard++ < 4000) {
    const x = 60 + rng() * (WORLD_W - 120), y = 60 + rng() * (WORLD_H - 120);
    let near = false;
    for (let i = 0; i < track.length; i += 6) {
      const dx = track[i].x - x, dy = track[i].y - y;
      if (dx * dx + dy * dy < 185 * 185) { near = true; break; }
    }
    if (near) continue;
    planted++;
    const s = 0.8 + rng() * 0.7;
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.beginPath(); g.ellipse(x + 12 * s, y + 14 * s, 30 * s, 16 * s, 0, 0, Math.PI * 2); g.fill();
    if (rng() < 0.55) { // palm
      g.strokeStyle = '#7a4a21'; g.lineWidth = 7 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8 * s, y - 16 * s, x + 16 * s, y - 26 * s); g.stroke();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + rng() * 0.4;
        g.strokeStyle = i % 2 ? '#2a9d4f' : '#38b25c'; g.lineWidth = 6 * s;
        g.beginPath(); g.moveTo(x + 16 * s, y - 26 * s);
        g.quadraticCurveTo(x + 16 * s + Math.cos(a) * 26 * s, y - 26 * s + Math.sin(a) * 26 * s - 8 * s,
                           x + 16 * s + Math.cos(a) * 44 * s, y - 26 * s + Math.sin(a) * 44 * s + 6 * s);
        g.stroke();
      }
      g.fillStyle = '#8a5a33';
      g.beginPath(); g.arc(x + 12 * s, y - 20 * s, 5 * s, 0, Math.PI * 2); g.arc(x + 21 * s, y - 19 * s, 5 * s, 0, Math.PI * 2); g.fill();
    } else { // round canopy
      g.fillStyle = '#5b3a1e'; g.beginPath(); g.arc(x, y, 7 * s, 0, Math.PI * 2); g.fill();
      for (const [ox, oy, r, c] of [[0, -8, 30, '#1e6b3a'], [-18, 4, 21, '#27824a'], [18, 4, 21, '#2f9e57'], [0, 8, 22, '#35a85e']]) {
        g.fillStyle = c; g.beginPath(); g.arc(x + ox * s, y + oy * s, r * s, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.beginPath(); g.arc(x - 9 * s, y - 16 * s, 11 * s, 0, Math.PI * 2); g.fill();
    }
  }
}
drawScenery();

// ---------- audio (WebAudio synth, created on first user gesture) ----------
let AC = null, muted = false, engineOsc = null, engineGain = null;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = AC.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 60;
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    engineGain = AC.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt).connect(engineGain).connect(AC.destination);
    engineOsc.start();
  } catch { AC = null; }
  return AC;
}
function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!AC || muted) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), gn = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gn.gain.setValueAtTime(vol, t);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn).connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  count: last => tone(last ? 880 : 440, last ? 0.45 : 0.18, 'square', 0.12),
  pickup: () => { tone(660, 0.12, 'triangle', 0.18); tone(990, 0.16, 'triangle', 0.18, null, 0.09); },
  boost: () => tone(220, 0.55, 'sawtooth', 0.1, 880),
  shield: () => tone(520, 0.35, 'sine', 0.16, 780),
  drop: () => tone(300, 0.2, 'triangle', 0.14, 140),
  gong: () => { tone(196, 1.1, 'sine', 0.3); tone(294, 0.9, 'sine', 0.16); tone(98, 1.3, 'sine', 0.2); },
  spin: () => tone(700, 0.5, 'square', 0.1, 180),
  lap: () => { tone(784, 0.14, 'triangle', 0.18); tone(1046, 0.22, 'triangle', 0.18, null, 0.13); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.2, null, i * 0.16)),
};

// ---------- game state ----------
let state = 'title'; // title | countdown | race | paused | finish
let raceTime = 0, countT = 0, lastCount = 4, banner = '', bannerT = 0;
let cam = { x: 900, y: 1500, shake: 0 };
let karts = [], boxes = [], slicks = [], particles = [], skids = [], rings = [];
let finishOrder = [];

function makeKart(i) {
  const back = 70 + Math.floor(i / 2) * 86, lane = (i % 2 ? 1 : -1) * 52;
  const p = pointAt(1 - back / TRACK_LEN, lane);
  return {
    i, ...RACERS[i], x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx),
    vx: 0, vy: 0, speed: 0, idx: p.idx, prog: -back - (i % 2) * 3, lap: 1, lapStart: 0,
    bestLap: Infinity, lastLap: null, item: null, roulette: 0,
    boost: 0, shield: 0, spin: 0, slow: 0, drift: 0, driftCharge: 0,
    skill: i === 0 ? 1 : 0.9 + rng() * 0.13, laneBias: (rng() - 0.5) * 90,
    aiItemT: 4 + rng() * 7, finished: false, finishTime: null, offTrack: false,
    steerVis: 0,
  };
}
function resetRace() {
  karts = RACERS.map((_, i) => makeKart(i));
  // player starts 4th on the grid — a race to win, not a procession
  const order = [1, 2, 3, 0, 4, 5, 6, 7];
  const slots = karts.map(k => ({ x: k.x, y: k.y, angle: k.angle, idx: k.idx, prog: k.prog }));
  order.forEach((kartIdx, slot) => Object.assign(karts[kartIdx], slots[slot]));
  boxes = [];
  for (let gIdx = 0; gIdx < 8; gIdx++) {
    for (const lane of [-58, 0, 58]) {
      const p = pointAt([0.07,0.19,0.31,0.44,0.56,0.69,0.81,0.90][gIdx], lane);
      boxes.push({ x: p.x, y: p.y, lane, active: true, respawn: 0, phase: rng() * 6.28 });
    }
  }
  slicks = []; particles = []; skids = []; rings = []; finishOrder = [];
  raceTime = 0; banner = ''; bannerT = 0;
  const pl = karts[0]; cam.x = pl.x; cam.y = pl.y; cam.shake = 0;
}
resetRace();

function standings() {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return b.prog - a.prog;
  });
}
function positionOf(k) { return standings().indexOf(k) + 1; }
function showBanner(text, dur = 2.2) { banner = text; bannerT = dur; }

function giveItem(k) {
  const pos = positionOf(k);
  const pool = pos <= 2 ? ['durian', 'coconut', 'durian', 'sambal']
    : pos <= 5 ? ['sambal', 'durian', 'coconut', 'gong']
    : ['sambal', 'sambal', 'gong', 'coconut'];
  k.roulette = 0.75;
  k.pendingItem = pool[(Math.random() * pool.length) | 0];
}
function useItem(k) {
  if (!k.item || k.spin > 0 || state !== 'race') return;
  const item = k.item; k.item = null;
  if (item === 'sambal') { k.boost = Math.max(k.boost, 2.3); if (k.i === 0) { sfx.boost(); showBanner('🌶 SAMBAL BOOST!'); } }
  if (item === 'coconut') { k.shield = 9; if (k.i === 0) { sfx.shield(); showBanner('🥥 COCONUT SHIELD UP'); } }
  if (item === 'durian') {
    slicks.push({ x: k.x - Math.cos(k.angle) * 46, y: k.y - Math.sin(k.angle) * 46, owner: k.i, age: 0 });
    if (k.i === 0) { sfx.drop(); showBanner('🦔 DURIAN DROPPED!'); }
  }
  if (item === 'gong') {
    rings.push({ x: k.x, y: k.y, r: 30, owner: k.i });
    if (k.i === 0) { sfx.gong(); showBanner('🔔 GAMELAN GONG!'); cam.shake = Math.max(cam.shake, 7); }
    for (const o of karts) {
      if (o === k || o.finished) continue;
      if (Math.hypot(o.x - k.x, o.y - k.y) < 300) hitKart(o, 'gong');
    }
  }
}
function hitKart(k, kind) {
  if (k.shield > 0) { k.shield = 0; burst(k.x, k.y, '#b7e4c7', 16, 130); if (k.i === 0) showBanner('🥥 SHIELD SAVED YOU!'); return; }
  if (kind === 'gong') { k.slow = Math.max(k.slow, 1.6); burst(k.x, k.y, '#ffd23f', 12, 110); }
  else { k.spin = 1.25; k.boost = 0; if (k.i === 0) { sfx.spin(); showBanner('💫 DURIAN! YOU SPUN OUT'); cam.shake = Math.max(cam.shake, 6); } }
}
function burst(x, y, color, n, spd) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = spd * (0.35 + rng() * 0.85);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55 + rng() * 0.4, max: 0.95, color, r: 3 + rng() * 4 });
  }
}

// ---------- input ----------
const keys = {};
let mouse = { x: W / 2, y: H / 2, down: false };
addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true; audio();
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'Enter' && state === 'title') startCountdown();
  if (e.code === 'KeyR' && (state === 'finish' || state === 'paused')) { resetRace(); startCountdown(); }
  if ((e.code === 'KeyP' || e.code === 'Escape') && (state === 'race' || state === 'paused'))
    state = state === 'race' ? 'paused' : 'race';
  if ((e.code === 'Space' || e.code === 'KeyE') && state === 'race') useItem(karts[0]);
});
addEventListener('keyup', e => { keys[e.code] = false; });
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
cv.addEventListener('pointermove', e => { mouse = { ...mouse, ...canvasPos(e) }; });
cv.addEventListener('pointerdown', e => {
  audio(); mouse = { ...mouse, ...canvasPos(e), down: true };
  if (state === 'title' && hitBtn(mouse, BTN.start)) startCountdown();
  else if (state === 'finish' && hitBtn(mouse, BTN.again)) { resetRace(); startCountdown(); }
  else if (state === 'paused' && hitBtn(mouse, BTN.resume)) state = 'race';
});
addEventListener('pointerup', () => { mouse.down = false; });
const BTN = {
  start: { x: W / 2 - 150, y: 512, w: 300, h: 62 },
  again: { x: W / 2 - 150, y: 592, w: 300, h: 58 },
  resume: { x: W / 2 - 130, y: 400, w: 260, h: 56 },
};
const hitBtn = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;

function startCountdown() {
  if (state === 'race' || state === 'countdown') return;
  state = 'countdown'; countT = 3.6; lastCount = 4;
}

// ---------- simulation ----------
function stepKart(k, dt, input) {
  const near = nearestIdx(k.x, k.y, k.idx);
  k.idx = near.idx; k.offTrack = near.dist > TRACK_HALF - 6;
  // progress along the spline (unwrap laps)
  const sHere = track[k.idx].s;
  let delta = sHere - (k.lastS ?? sHere);
  if (delta < -TRACK_LEN / 2) delta += TRACK_LEN;
  if (delta > TRACK_LEN / 2) delta -= TRACK_LEN;
  k.lastS = sHere;
  if (state === 'race' && !k.finished) k.prog += delta;

  if (k.spin > 0) {
    k.spin -= dt; k.angle += dt * 11;
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
  } else if (state === 'race') {
    const maxSpeed = (k.boost > 0 ? 560 : 385) * (k.i === 0 ? 1 : k.skill)
      * (k.offTrack ? 0.52 : 1) * (k.slow > 0 ? 0.55 : 1);
    const accel = k.boost > 0 ? 520 : 330;
    if (input.throttle > 0) {
      k.vx += Math.cos(k.angle) * accel * input.throttle * dt;
      k.vy += Math.sin(k.angle) * accel * input.throttle * dt;
    } else if (input.throttle < 0) {
      const fwd = k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle);
      if (fwd > 24) { k.vx -= Math.cos(k.angle) * 460 * dt; k.vy -= Math.sin(k.angle) * 460 * dt; }
      else { k.vx -= Math.cos(k.angle) * 190 * dt; k.vy -= Math.sin(k.angle) * 190 * dt; }
    }
    const spd = Math.hypot(k.vx, k.vy);
    const steerAuthority = clamp(spd / 130, 0, 1) * (input.throttle < 0 && spd > 10 ? -1 : 1);
    const turnRate = (input.drift ? 3.5 : 2.55) * steerAuthority;
    k.angle += input.steer * turnRate * dt;
    k.steerVis = lerp(k.steerVis, input.steer, 1 - Math.pow(0.001, dt));
    // grip: pull velocity toward heading; drifting loosens it and charges a boost
    const grip = input.drift && Math.abs(input.steer) > 0.2 && spd > 170 ? 2.1 : 7.5;
    const fwd = k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle);
    const latX = k.vx - Math.cos(k.angle) * fwd, latY = k.vy - Math.sin(k.angle) * fwd;
    const keep = Math.pow(0.5, grip * dt);
    k.vx -= latX * (1 - keep); k.vy -= latY * (1 - keep);
    if (input.drift && Math.abs(input.steer) > 0.2 && spd > 190) {
      k.drift = 1; k.driftCharge = Math.min(1.4, k.driftCharge + dt);
      if (rng() < 0.75) particles.push({ x: k.x - Math.cos(k.angle) * 22, y: k.y - Math.sin(k.angle) * 22, vx: -k.vx * 0.12 + (rng() - 0.5) * 40, vy: -k.vy * 0.12 + (rng() - 0.5) * 40, life: 0.5, max: 0.5, color: k.driftCharge > 0.75 ? '#ffd23f' : '#e9ecef', r: 5 + rng() * 5 });
      skids.push({ x: k.x, y: k.y, a: k.angle, life: 5 });
      if (skids.length > 700) skids.splice(0, skids.length - 700);
    } else {
      if (k.drift && k.driftCharge > 0.75) { k.boost = Math.max(k.boost, 1.15); if (k.i === 0) { sfx.boost(); showBanner('💨 DRIFT BOOST!', 1.2); } }
      k.drift = 0; k.driftCharge = 0;
    }
    // drag + soft top speed
    const drag = Math.pow(k.offTrack ? 0.32 : 0.62, dt);
    k.vx *= drag; k.vy *= drag;
    const sp2 = Math.hypot(k.vx, k.vy);
    if (sp2 > maxSpeed) { const f = lerp(1, maxSpeed / sp2, 1 - Math.pow(0.02, dt)); k.vx *= f; k.vy *= f; }
    if (k.boost > 0 && rng() < 0.9)
      particles.push({ x: k.x - Math.cos(k.angle) * 30, y: k.y - Math.sin(k.angle) * 30, vx: -Math.cos(k.angle) * 190 + (rng() - 0.5) * 60, vy: -Math.sin(k.angle) * 190 + (rng() - 0.5) * 60, life: 0.34, max: 0.34, color: rng() < 0.5 ? '#ff8500' : '#ffd23f', r: 6 + rng() * 6 });
    if (k.offTrack && spd > 120 && rng() < 0.6)
      particles.push({ x: k.x, y: k.y + 14, vx: (rng() - 0.5) * 90, vy: (rng() - 0.5) * 90, life: 0.45, max: 0.45, color: '#95b26b', r: 4 + rng() * 4 });
  }
  k.x = clamp(k.x + k.vx * dt, 40, WORLD_W - 40);
  k.y = clamp(k.y + k.vy * dt, 40, WORLD_H - 40);
  k.speed = Math.hypot(k.vx, k.vy);
  k.boost = Math.max(0, k.boost - dt);
  k.shield = Math.max(0, k.shield - dt);
  k.slow = Math.max(0, k.slow - dt);
  if (k.roulette > 0) {
    k.roulette -= dt;
    if (k.roulette <= 0) { k.item = k.pendingItem; if (k.i === 0) { sfx.pickup(); showBanner(ITEMS[k.item].icon + ' ' + ITEMS[k.item].label + ' — SPACE!', 1.7); } }
  }
  // lap crossing
  const lapNow = Math.floor(k.prog / TRACK_LEN) + 1;
  if (state === 'race' && lapNow > k.lap && !k.finished) {
    const lapTime = raceTime - k.lapStart;
    k.lastLap = lapTime; k.bestLap = Math.min(k.bestLap, lapTime); k.lapStart = raceTime;
    k.lap = lapNow;
    if (lapNow > LAPS) {
      k.finished = true; k.finishTime = raceTime; finishOrder.push(k);
      if (k.i === 0) {
        state = 'finish'; sfx.finish();
        for (let i = 0; i < 5; i++) burst(k.x + (rng() - 0.5) * 260, k.y + (rng() - 0.5) * 200, ['#e63b2e', '#ffd23f', '#0e9aa7', '#ef6f9c'][i % 4], 26, 240);
      } else if (finishOrder.length === 1) showBanner('🏁 ' + k.name + ' finished — chase them!', 2.4);
    } else if (k.i === 0) {
      sfx.lap();
      showBanner(lapNow === LAPS ? '🔔 FINAL LAP!' : 'LAP ' + lapNow + ' / ' + LAPS + '  ·  ' + fmtTime(lapTime), 2.2);
    }
  }
}

function aiInput(k, dt) {
  const look = 130 + k.speed * 0.55;
  const targetFrac = (track[k.idx].s + look) / TRACK_LEN;
  const wobble = Math.sin(raceTime * 0.35 + k.i * 1.7) * 34;
  const tp = pointAt(targetFrac, clamp(k.laneBias + wobble, -72, 72));
  const want = Math.atan2(tp.y - k.y, tp.x - k.x);
  const diff = angDiff(want, k.angle);
  // slow for curvature ahead
  const ahead = pointAt((track[k.idx].s + 330) / TRACK_LEN);
  const curve = Math.abs(angDiff(Math.atan2(ahead.ty, ahead.tx), Math.atan2(track[k.idx].ty, track[k.idx].tx)));
  let throttle = curve > 0.85 && k.speed > 265 ? -0.35 : 1;
  // gentle rubber-banding keeps the pack — and the fight — together
  const gap = karts[0].prog - k.prog;
  k.skill = clamp(k.skill + clamp(gap, -900, 900) * 0.00000035, 0.86, 1.06);
  // use items
  k.aiItemT -= dt;
  if (k.item && k.aiItemT <= 0) { useItem(k); k.aiItemT = 5 + rng() * 8; }
  return { steer: clamp(diff * 2.4, -1, 1), throttle, drift: Math.abs(diff) > 0.55 && k.speed > 240 };
}

function playerInput() {
  if (DEMO) return aiInput(karts[0], 1 / 60);
  let steer = (keys.ArrowLeft || keys.KeyA ? -1 : 0) + (keys.ArrowRight || keys.KeyD ? 1 : 0);
  let throttle = (keys.ArrowUp || keys.KeyW ? 1 : 0) + (keys.ArrowDown || keys.KeyS ? -1 : 0);
  if (mouse.down && state === 'race') {
    throttle = 1;
    steer = clamp((mouse.x - W / 2) / 260, -1, 1);
  }
  return { steer, throttle, drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyK) };
}

function update(dt) {
  if (bannerT > 0) bannerT -= dt;
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
  for (const s of skids) s.life -= dt;
  skids = skids.filter(s => s.life > 0);
  for (const r of rings) r.r += dt * 620;
  rings = rings.filter(r => r.r < 340);
  cam.shake = Math.max(0, cam.shake - dt * 26);

  if (state === 'countdown') {
    countT -= dt;
    const c = Math.ceil(countT - 0.6);
    if (c !== lastCount && c >= 0) { lastCount = c; sfx.count(c === 0); }
    if (countT <= 0.6) { state = 'race'; raceTime = 0; karts.forEach(k => { k.lapStart = 0; }); showBanner('GO! 🏁', 1.1); }
  }
  if (state !== 'race') { updateCamera(dt); updateEngine(); return; }
  raceTime += dt;

  for (const k of karts) stepKart(k, dt, k.i === 0 ? playerInput() : aiInput(k, dt));

  // kart-vs-kart soft collisions
  for (let a = 0; a < karts.length; a++) for (let b = a + 1; b < karts.length; b++) {
    const A = karts[a], B = karts[b];
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 52) {
      const push = (52 - d) / 2, ux = dx / d, uy = dy / d;
      A.x -= ux * push; A.y -= uy * push; B.x += ux * push; B.y += uy * push;
      const rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy;
      if (rel < 0) {
        A.vx += ux * rel * 0.55; A.vy += uy * rel * 0.55;
        B.vx -= ux * rel * 0.55; B.vy -= uy * rel * 0.55;
        if ((A.i === 0 || B.i === 0) && rel < -70) { cam.shake = Math.max(cam.shake, 4); tone(140, 0.12, 'square', 0.1); }
      }
    }
  }
  // item boxes
  for (const box of boxes) {
    if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; continue; }
    for (const k of karts) {
      if (!k.item && k.roulette <= 0 && !k.finished && Math.hypot(k.x - box.x, k.y - box.y) < 44) {
        box.active = false; box.respawn = 6; giveItem(k);
        burst(box.x, box.y, '#ffd23f', 14, 150);
        break;
      }
    }
  }
  // durian slicks
  for (const s of slicks) {
    s.age += dt;
    for (const k of karts) {
      if (k.i === s.owner && s.age < 1.2) continue;
      if (k.spin <= 0 && !k.finished && Math.hypot(k.x - s.x, k.y - s.y) < 34) {
        hitKart(k, 'durian'); s.age = 999;
        burst(s.x, s.y, '#6a994e', 16, 160);
      }
    }
  }
  slicks = slicks.filter(s => s.age < 26);
  updateCamera(dt); updateEngine();
}
function updateCamera(dt) {
  const pl = karts[0];
  const lead = 0.32;
  const tx = pl.x + pl.vx * lead, ty = pl.y + pl.vy * lead;
  const f = 1 - Math.pow(0.0015, dt);
  cam.x = lerp(cam.x, tx, f); cam.y = lerp(cam.y, ty, f);
  cam.x = clamp(cam.x, W / 2 - 130, WORLD_W - W / 2 + 130);
  cam.y = clamp(cam.y, H / 2 - 110, WORLD_H - H / 2 + 110);
}
function updateEngine() {
  if (!AC || !engineGain) return;
  const pl = karts[0];
  const on = state === 'race' && !muted;
  engineGain.gain.value = on ? 0.018 + Math.min(0.03, pl.speed / 14000) : 0;
  engineOsc.frequency.value = 55 + pl.speed * 0.42 + (pl.boost > 0 ? 38 : 0);
}

// ---------- rendering ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function panel(x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(16,28,22,${alpha})`; rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(str, x, y, size, color = '#fff8e7', align = 'left', weight = 'bold', font = 'Verdana, "DejaVu Sans", sans-serif') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}

function drawKart(k, t) {
  ctx.save(); ctx.translate(k.x, k.y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath(); ctx.ellipse(5, 9, 34, 21, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  const wob = k.spin > 0 ? Math.sin(t * 30) * 0.08 : 0;
  ctx.rotate(wob);
  // wheels
  ctx.fillStyle = '#14181f';
  for (const [wx, wy] of [[19, -21], [19, 21], [-20, -22], [-20, 22]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(k.steerVis * 0.42);
    rr(-10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#495057'; rr(-4, -3, 8, 6, 3); ctx.fill(); ctx.fillStyle = '#14181f';
    ctx.restore();
  }
  // body: nose, tub, side pods, spoiler
  ctx.fillStyle = k.color;
  ctx.beginPath();
  ctx.moveTo(36, 0); ctx.quadraticCurveTo(34, -15, 14, -17); ctx.lineTo(-14, -19);
  ctx.quadraticCurveTo(-30, -18, -30, 0); ctx.quadraticCurveTo(-30, 18, -14, 19);
  ctx.lineTo(14, 17); ctx.quadraticCurveTo(34, 15, 36, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = k.accent;
  ctx.beginPath(); ctx.moveTo(36, 0); ctx.quadraticCurveTo(30, -11, 12, -12); ctx.lineTo(12, 12);
  ctx.quadraticCurveTo(30, 11, 36, 0); ctx.closePath(); ctx.fill();
  // batik stripe down the spine
  ctx.fillStyle = k.color;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(24 - i * 11, 0, 3.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = k.accent; rr(-34, -24, 10, 48, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.stroke();
  ctx.fillStyle = k.color; rr(-16, -20, 20, 7, 3); ctx.fill(); rr(-16, 13, 20, 7, 3); ctx.fill();
  // seat + driver
  ctx.fillStyle = '#212529'; rr(-18, -12, 22, 24, 7); ctx.fill();
  ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(-6, 0, 11, 0, Math.PI * 2); ctx.fill(); // shoulders
  ctx.fillStyle = k.helmet; ctx.beginPath(); ctx.arc(-4, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(-4, 0, 9.5, -0.7, 0.7); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#14181f'; rr(1, -6, 6, 12, 3); ctx.fill(); // visor
  // number roundel
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(17, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14181f'; ctx.font = 'bold 11px Verdana, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.i + 1), 17, 0.5);
  ctx.restore();
  // shield bubble + name plate
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(183,228,199,.95)'; ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(183,228,199,.16)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 46 + Math.sin(t * 6) * 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const label = k.i === 0 ? '▼ YOU' : k.name;
  ctx.font = 'bold 14px Verdana, sans-serif';
  const tw = ctx.measureText(label).width + 16;
  ctx.fillStyle = k.i === 0 ? 'rgba(230,59,46,.92)' : 'rgba(16,28,22,.72)';
  rr(k.x - tw / 2, k.y - 62, tw, 22, 8); ctx.fill();
  text(label, k.x, k.y - 50, 14, '#ffffff', 'center');
  if (k.spin > 0) text('💫', k.x, k.y - 84, 24, '#fff', 'center');
}

function drawWorld(t) {
  const sx = cam.x - W / 2 + (cam.shake ? (rng() - 0.5) * cam.shake : 0);
  const sy = cam.y - H / 2 + (cam.shake ? (rng() - 0.5) * cam.shake : 0);
  ctx.fillStyle = '#1d5230'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(world, sx, sy, W, H, 0, 0, W, H);
  ctx.save(); ctx.translate(-sx, -sy);
  // skid marks
  ctx.strokeStyle = 'rgba(10,12,16,.4)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = Math.min(0.5, s.life / 6);
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.a) * 16, s.y - Math.sin(s.a) * 16);
    ctx.lineTo(s.x + Math.cos(s.a) * 4, s.y + Math.sin(s.a) * 4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // durian slicks
  for (const s of slicks) {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6a994e'; ctx.beginPath(); ctx.arc(s.x, s.y, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#386641'; ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + s.x;
      ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * 12, s.y + Math.sin(a) * 12);
      ctx.lineTo(s.x + Math.cos(a) * 25, s.y + Math.sin(a) * 25); ctx.stroke();
    }
    text('🦔', s.x, s.y, 19, '#fff', 'center');
  }
  // item boxes: spinning batik gift crates
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(t * 3.4 + box.phase) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(3, 26 - bob, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(t * 2.2 + box.phase) * 0.16);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#ffd23f'); grad.addColorStop(0.55, '#f4a259'); grad.addColorStop(1, '#e63b2e');
    ctx.fillStyle = grad; rr(-25, -25, 50, 50, 11); ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,231,.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-25, 0); ctx.lineTo(25, 0); ctx.moveTo(0, -25); ctx.lineTo(0, 25); ctx.stroke();
    ctx.fillStyle = '#7b2d8b'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    text('?', 0, 1, 19, '#ffffff', 'center');
    ctx.restore();
  }
  // gong rings
  for (const r of rings) {
    ctx.strokeStyle = `rgba(255,210,63,${Math.max(0, 1 - r.r / 340)})`;
    ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * 0.72, 0, Math.PI * 2); ctx.stroke();
  }
  // particles under karts, then karts sorted by y
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  [...karts].sort((a, b) => a.y - b.y).forEach(k => drawKart(k, t));
  ctx.restore();
  // dawn vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(255,170,60,0)'); vg.addColorStop(1, 'rgba(30,16,40,.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function drawMinimap() {
  const mx = W - 252, my = 16, mw = 236, mh = 168;
  panel(mx, my, mw, mh, 0.72);
  const px = x => mx + 12 + x / WORLD_W * (mw - 24);
  const py = y => my + 12 + y / WORLD_H * (mh - 24);
  ctx.beginPath();
  track.forEach((p, i) => i === 0 ? ctx.moveTo(px(p.x), py(p.y)) : ctx.lineTo(px(p.x), py(p.y)));
  ctx.closePath();
  ctx.strokeStyle = '#f4ead5'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#3d4451'; ctx.lineWidth = 6; ctx.stroke();
  const sp = pointAt(0);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(px(sp.x) - 4, py(sp.y) - 4, 8, 8);
  for (const k of karts) {
    ctx.fillStyle = k.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(k.x), py(k.y), k.i === 0 ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  text('RICE-TERRACE CIRCUIT', mx + mw / 2, my + mh - 13, 11, '#ffd23f', 'center');
}

function drawHUD(t) {
  const pl = karts[0], pos = positionOf(pl);
  // position + lap (top-left)
  panel(16, 16, 218, 104);
  text(ordinal(pos), 34, 52, 52, pos === 1 ? '#ffd23f' : '#fff8e7');
  text('/ 8', 118, 62, 24, '#cfe3d4');
  text('LAP ' + Math.min(pl.lap, LAPS) + ' / ' + LAPS, 34, 98, 24, '#ffd23f');
  // race clock + lap progress (top-centre)
  panel(W / 2 - 150, 16, 300, 74);
  text('⏱ ' + fmtTime(raceTime), W / 2, 42, 30, '#fff8e7', 'center');
  const lapFrac = clamp(((pl.prog % TRACK_LEN) + TRACK_LEN) % TRACK_LEN / TRACK_LEN, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(W / 2 - 128, 64, 256, 11, 6); ctx.fill();
  ctx.fillStyle = '#ffd23f'; rr(W / 2 - 128, 64, Math.max(11, 256 * lapFrac), 11, 6); ctx.fill();
  text('🏁', W / 2 + 138, 69, 16, '#fff', 'center');
  drawMinimap();
  // standings (bottom-left)
  panel(16, H - 236, 196, 220, 0.7);
  text('STANDINGS', 32, H - 216, 14, '#ffd23f');
  standings().forEach((k, i) => {
    const y = H - 190 + i * 22;
    if (k.i === 0) { ctx.fillStyle = 'rgba(230,59,46,.35)'; rr(24, y - 10, 180, 20, 6); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(42, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    text((i + 1) + '. ' + k.name, 56, y, 16, k.i === 0 ? '#ffffff' : '#e6f2e8');
    text(k.finished ? '🏁' : 'L' + Math.min(k.lap, LAPS), 196, y, 13, '#cfe3d4', 'right');
  });
  // item slot + speed (bottom-right)
  const ix = W - 150, iy = H - 150;
  panel(ix, iy, 134, 134, 0.8);
  text('ITEM · SPACE', ix + 67, iy + 20, 12, '#ffd23f', 'center');
  if (pl.roulette > 0) {
    const icons = Object.values(ITEMS);
    const it = icons[Math.floor(t * 11) % icons.length];
    text(it.icon, ix + 67, iy + 66, 52, '#fff', 'center');
    text('···', ix + 67, iy + 108, 20, '#cfe3d4', 'center');
  } else if (pl.item) {
    const it = ITEMS[pl.item];
    ctx.fillStyle = it.color; ctx.beginPath(); ctx.arc(ix + 67, iy + 64, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff8e7'; ctx.lineWidth = 3; ctx.stroke();
    text(it.icon, ix + 67, iy + 66, 38, '#fff', 'center');
    text(it.label, ix + 67, iy + 114, 13, '#ffffff', 'center');
  } else {
    ctx.strokeStyle = 'rgba(255,248,231,.4)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.arc(ix + 67, iy + 64, 32, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    text('?', ix + 67, iy + 66, 34, 'rgba(255,248,231,.55)', 'center');
    text('GRAB A CRATE!', ix + 67, iy + 114, 12, '#cfe3d4', 'center');
  }
  panel(W - 292, H - 92, 126, 76, 0.7);
  text(String(Math.round(pl.speed * 0.36)), W - 229, H - 62, 38, pl.boost > 0 ? '#ffd23f' : '#fff8e7', 'center');
  text('km/h', W - 229, H - 30, 13, '#cfe3d4', 'center');
  if (pl.driftCharge > 0.08) {
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(W - 292, H - 112, 126, 12, 6); ctx.fill();
    ctx.fillStyle = pl.driftCharge > 0.75 ? '#ffd23f' : '#8ecae6';
    rr(W - 292, H - 112, 126 * clamp(pl.driftCharge / 1.2, 0, 1), 12, 6); ctx.fill();
    text('DRIFT', W - 229, H - 126, 11, '#cfe3d4', 'center');
  }
  if (pl.shield > 0) text('🥥 shield ' + Math.ceil(pl.shield) + 's', ix + 67, iy - 16, 14, '#b7e4c7', 'center');
  // controls hint
  ctx.fillStyle = 'rgba(16,28,22,.72)'; rr(W / 2 - 262, H - 34, 524, 26, 13); ctx.fill();
  text('W drive · A/D steer · SHIFT drift · SPACE item · P pause · M ' + (muted ? 'unmute' : 'mute'),
    W / 2, H - 20, 14, 'rgba(255,248,231,.92)', 'center');
  // centre banner
  if (bannerT > 0 && banner) {
    ctx.save();
    ctx.globalAlpha = clamp(bannerT / 0.35, 0, 1);
    ctx.font = 'bold 44px Verdana, sans-serif';
    const tw = ctx.measureText(banner).width + 64;
    panel(W / 2 - tw / 2, 118, tw, 68, 0.85);
    text(banner, W / 2, 153, 44, '#ffd23f', 'center');
    ctx.restore();
  }
}

function drawButton(b, label, sub) {
  const hover = hitBtn(mouse, b);
  ctx.fillStyle = hover ? '#f04a3a' : '#e63b2e';
  rr(b.x, b.y, b.w, b.h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3.5; ctx.stroke();
  text(label, b.x + b.w / 2, b.y + b.h / 2 - (sub ? 11 : 0), 27, '#ffffff', 'center');
  if (sub) text(sub, b.x + b.w / 2, b.y + b.h / 2 + 19, 14, '#ffe9c9', 'center');
}

function drawTitle(t) {
  // batik banner across the top
  ctx.fillStyle = 'rgba(20,16,34,.82)'; ctx.fillRect(0, 0, W, 196);
  const cols = ['#e63b2e', '#ffd23f', '#0e9aa7', '#ef6f9c', '#2a9d4f', '#f4a259'];
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = cols[i % 6];
    ctx.beginPath(); ctx.moveTo(i * 40, 196); ctx.lineTo(i * 40 + 40, 196); ctx.lineTo(i * 40 + 20, 228); ctx.closePath(); ctx.fill();
  }
  text('🏮 BATIK GRAND PRIX 🏮', W / 2, 62, 64, '#ffd23f', 'center', 'bold', 'Georgia, "DejaVu Serif", serif');
  text('Rice-Terrace Kart Cup · 8 karts · 3 laps · dawn over the terraces', W / 2, 122, 24, '#fff8e7', 'center');
  text('Beat Sari, Bimo, Dewi, Joko, Putri, Arif & Rina to the chequered flag', W / 2, 158, 19, '#cfe3d4', 'center');
  // item legend
  const legend = [['🌶', 'Sambal Boost'], ['🥥', 'Coconut Shield'], ['🦔', 'Durian Drop'], ['🔔', 'Gamelan Gong']];
  legend.forEach(([icon, label], i) => {
    const x = W / 2 - 390 + i * 262;
    panel(x - 118, 428, 236, 58, 0.8);
    text(icon, x - 82, 458, 32, '#fff', 'center');
    text(label, x + 22, 458, 18, '#fff8e7', 'center');
  });
  drawButton(BTN.start, '🏁 START RACE', 'or press Enter');
  text('W/↑ drive · S/↓ brake · A D / ← → steer · SHIFT drift for boost · SPACE use item · mouse: hold to drive, move to steer',
    W / 2, 606, 16, '#fff8e7', 'center');
  text('You start 4th on the grid. Grab the golden crates — items favour whoever is behind!',
    W / 2, 636, 16, '#ffd23f', 'center');
}

function drawCountdown() {
  const c = Math.ceil(countT - 0.6);
  const label = c > 0 ? String(c) : 'GO!';
  ctx.save();
  ctx.fillStyle = 'rgba(16,28,22,.55)';
  ctx.beginPath(); ctx.arc(W / 2 + 300, 272, 92, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = c > 0 ? '#ffd23f' : '#2a9d4f'; ctx.lineWidth = 7; ctx.stroke();
  text(label, W / 2 + 300, 274, c > 0 ? 96 : 66, c > 0 ? '#ffd23f' : '#7bf1a8', 'center');
  ctx.fillStyle = 'rgba(16,28,22,.78)'; rr(W / 2 + 92, 386, 416, 44, 12); ctx.fill();
  text('ON THE GRID — 8 KARTS · 3 LAPS', W / 2 + 300, 409, 22, '#ffffff', 'center');
  ctx.restore();
}

function drawFinish(t) {
  const pl = karts[0], pos = positionOf(pl);
  ctx.fillStyle = 'rgba(14,20,30,.62)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 330, 52, 660, 520, 0.92);
  const headline = pos === 1 ? '🏆 YOU WIN THE BATIK CUP!' : pos <= 3 ? '🥈 PODIUM FINISH!' : '🏁 RACE COMPLETE';
  text(headline, W / 2, 104, 36, '#ffd23f', 'center', 'bold', 'Georgia, "DejaVu Serif", serif');
  text('You crossed first ' + (pos === 1 ? '— champion of the terraces!' : 'in ' + ordinal(pos) + ' place') +
       ' · time ' + fmtTime(pl.finishTime) + ' · best lap ' + fmtTime(pl.bestLap),
    W / 2, 146, 17, '#fff8e7', 'center');
  // podium blocks for top 3
  const top = standings().slice(0, 3);
  const blocks = [{ x: W / 2 - 96, h: 118 }, { x: W / 2 - 288, h: 84 }, { x: W / 2 + 96, h: 62 }];
  const order = [0, 1, 2];
  order.forEach(rank => {
    const k = top[rank], b = blocks[rank];
    ctx.fillStyle = ['#d9a441', '#adb5bd', '#b07d4f'][rank];
    rr(b.x, 392 - b.h, 192, b.h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 3; ctx.stroke();
    text(String(rank + 1), b.x + 96, 392 - b.h / 2, 52, 'rgba(20,24,31,.75)', 'center');
    // mini kart swatch + name above the block
    ctx.save(); ctx.translate(b.x + 96, 392 - b.h - 44);
    ctx.fillStyle = '#14181f';
    for (const [wx, wy] of [[24,-24],[24,24],[-26,-25],[-26,25]]) { rr(wx - 11, wy - 7, 22, 14, 6); ctx.fill(); }
    ctx.fillStyle = k.color; rr(-42, -24, 84, 48, 16); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = k.accent; rr(14, -15, 26, 30, 10); ctx.fill();
    ctx.fillStyle = '#212529'; rr(-24, -14, 28, 28, 8); ctx.fill();
    ctx.fillStyle = k.helmet; ctx.beginPath(); ctx.arc(-9, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(24, 0, 9, 0, Math.PI * 2); ctx.fill();
    text(String(k.i + 1), 24, 0, 12, '#14181f', 'center');
    ctx.restore();
    text(k.name, b.x + 96, 392 - b.h - 88, 22, k.i === 0 ? '#ffd23f' : '#ffffff', 'center');
  });
  // full results list
  standings().forEach((k, i) => {
    const col = i < 4 ? 0 : 1, row = i % 4;
    const x = W / 2 - 300 + col * 330, y = 428 + row * 34;
    if (k.i === 0) { ctx.fillStyle = 'rgba(230,59,46,.4)'; rr(x - 12, y - 15, 312, 30, 8); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(x + 8, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    text((i + 1) + '. ' + k.name, x + 28, y, 19, '#fff8e7');
    text(k.finished ? fmtTime(k.finishTime) : (k.i === 0 ? fmtTime(pl.finishTime) : '+' + Math.max(0.1, (pl.prog - k.prog) / 340).toFixed(1) + 's'),
      x + 288, y, 17, '#cfe3d4', 'right');
  });
  drawButton(BTN.again, '↻ RACE AGAIN', 'or press R');
}

function drawPaused() {
  ctx.fillStyle = 'rgba(14,20,30,.6)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 240, 240, 480, 260, 0.92);
  text('⏸ PAUSED', W / 2, 306, 46, '#ffd23f', 'center');
  text('Lap ' + Math.min(karts[0].lap, LAPS) + ' / ' + LAPS + ' · ' + ordinal(positionOf(karts[0])) + ' of 8 · ' + fmtTime(raceTime),
    W / 2, 356, 20, '#fff8e7', 'center');
  drawButton(BTN.resume, '▶ RESUME', 'P / Esc');
  text('R — restart race', W / 2, 478, 16, '#cfe3d4', 'center');
}

// ---------- screenshot staging (?shot=grid|race|item|finish) ----------
// Deterministic scenes built from the game's own state — unedited renders.
function place(k, frac, lane, speed) {
  const p = pointAt(frac, lane);
  k.x = p.x; k.y = p.y; k.angle = Math.atan2(p.ty, p.tx);
  k.vx = p.tx * speed; k.vy = p.ty * speed; k.speed = speed;
  k.idx = p.idx; k.lastS = track[p.idx].s;
  k.steerVis = 0.35;
}
function stageShot(kind) {
  resetRace();
  const pl = karts[0];
  if (kind === 'grid') {
    state = 'countdown'; countT = 2.4; // shows "2"
    cam.x = pl.x + 190; cam.y = pl.y - 60;
  } else if (kind === 'race' || kind === 'item') {
    state = 'race'; raceTime = kind === 'race' ? 31.4 : 64.8;
    const base = kind === 'race' ? 0.293 : 0.668;
    // pack racing through a bend: player 3rd, boosting, rivals all around
    const layout = [
      [0, 0.000, -34, 430], [1, 0.026, 42, 385], [4, 0.014, -60, 372],
      [2, -0.015, 50, 390], [5, -0.028, -52, 378], [3, -0.042, 32, 366],
      [6, -0.057, -30, 358], [7, -0.073, 54, 350],
    ];
    for (const [i, df, lane, spd] of layout) {
      const k = karts[i];
      place(k, base + df, lane, spd);
      k.prog = TRACK_LEN * (1 + base + df); // lap 2
      k.lap = 2; k.lapStart = raceTime - 31;
    }
    pl.boost = 1.6; pl.driftCharge = 0.95; pl.drift = 1;
    pl.item = kind === 'race' ? 'sambal' : 'gong';
    if (kind === 'item') {
      pl.lap = 3; pl.prog += TRACK_LEN;
      karts.forEach(k => { if (k.i !== 0) { k.lap = 3; k.prog += TRACK_LEN; } });
      raceTime = 64.8;
      rings.push({ x: pl.x, y: pl.y, r: 150, owner: 0 }, { x: pl.x, y: pl.y, r: 95, owner: 0 });
      karts[1].slow = 1.4; karts[4].spin = 0.9;
      showBanner('🔔 GAMELAN GONG!', 3);
      slicks.push({ x: pl.x - Math.cos(pl.angle) * 130, y: pl.y - Math.sin(pl.angle) * 130, owner: 0, age: 2 });
    } else {
      showBanner('🌶 SAMBAL BOOST!', 3);
    }
    // exhaust / drift particles frozen mid-burst
    for (let i = 0; i < 26; i++) {
      particles.push({
        x: pl.x - Math.cos(pl.angle) * (34 + i * 5) + (rng() - 0.5) * 26,
        y: pl.y - Math.sin(pl.angle) * (34 + i * 5) + (rng() - 0.5) * 26,
        vx: 0, vy: 0, life: 0.34, max: 0.34,
        color: i % 3 ? '#ff8500' : '#ffd23f', r: 5 + rng() * 7,
      });
    }
    for (let i = 0; i < 12; i++)
      skids.push({ x: pl.x - Math.cos(pl.angle) * i * 17, y: pl.y - Math.sin(pl.angle) * i * 17 + 12, a: pl.angle, life: 5 });
    cam.x = pl.x + Math.cos(pl.angle) * 90; cam.y = pl.y + Math.sin(pl.angle) * 60;
  } else if (kind === 'finish') {
    state = 'finish'; raceTime = 72.6;
    const gaps = [0, 0.021, 0.038, 0.055, 0.074, 0.096, 0.12, 0.15];
    const orderIdx = [0, 1, 4, 2, 5, 3, 6, 7];
    orderIdx.forEach((kartIdx, rank) => {
      const k = karts[kartIdx];
      place(k, 0.012 - gaps[rank] * 0.4, (rank % 3 - 1) * 52, 300 - rank * 22);
      k.prog = rank < 3 ? TRACK_LEN * 3 + (8 - rank) * 40 : TRACK_LEN * 3 - (rank - 1) * 330;
      k.lap = 4; k.bestLap = 23.4 + rank * 0.6;
      if (rank < 3) { k.finished = true; k.finishTime = 72.6 + rank * 1.15; finishOrder.push(k); }
    });
    pl.finishTime = 72.6; pl.bestLap = 23.4;
    for (let i = 0; i < 60; i++)
      particles.push({ x: pl.x + (rng() - 0.5) * 620, y: pl.y + (rng() - 0.5) * 380, vx: 0, vy: 0, life: 0.8, max: 0.8, color: ['#e63b2e', '#ffd23f', '#0e9aa7', '#ef6f9c'][i % 4], r: 4 + rng() * 5 });
    cam.x = pl.x + 60; cam.y = pl.y - 30;
  }
  cam.x = clamp(cam.x, W / 2 - 130, WORLD_W - W / 2 + 130);
  cam.y = clamp(cam.y, H / 2 - 110, WORLD_H - H / 2 + 110);
}

// ---------- main loop ----------
let lastTs = performance.now(), simT = 0;
function frame(ts) {
  const dt = Math.min(0.033, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts; simT += dt;
  if (!SHOT) update(dt);
  drawWorld(simT);
  if (state === 'title') drawTitle(simT);
  else if (state === 'countdown') { drawHUD(simT); drawCountdown(); }
  else if (state === 'race') drawHUD(simT);
  else if (state === 'paused') { drawHUD(simT); drawPaused(); }
  else if (state === 'finish') drawFinish(simT);
  // tiny read-only hook so automated play-tests can assert race progress
window.BATIK = () => ({ state, raceTime, pos: positionOf(karts[0]), lap: karts[0].lap, prog: Math.round(karts[0].prog), speed: Math.round(karts[0].speed), item: karts[0].item });
requestAnimationFrame(frame);
}
if (SHOT) stageShot(SHOT);
else if (DEMO) { state = 'race'; raceTime = 0; }
else { state = 'title'; const pl = karts[0]; cam.x = pl.x + 150; cam.y = pl.y - 40; }
requestAnimationFrame(frame);
