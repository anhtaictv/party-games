// Đồ dùng chung cho các game: vòng đời trận, đọc nút, di chuyển, nhảy, mạng, vẽ.
// Quy ước module game: meta, init(players), step(s, inputs, dt), bot(s, id), render(ctx, s, W, H, me).

export const TAU = Math.PI * 2;
// màu người chơi theo thứ tự vào phòng (tối đa 8)
export const COLORS = ['#ff5a5f', '#3fa7ff', '#ffc93c', '#5ad17a', '#b072ff', '#ff8c3a', '#3fe0d0', '#ff7ac8'];
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const byId = (s, id) => s.players.find(p => p.id === id);
export const alive = s => s.players.filter(p => p.alive);
export const others = (s, p) => s.players.filter(q => q !== p && q.alive);
export function nearest(p, list) {
  let best = null, bd = Infinity;
  for (const q of list) { if (q === p) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } }
  return best;
}

// ---------- Vòng đời trận: ready -> play -> over -> ván mới ----------
export function setup(players, place, extra = {}) {
  const s = { players: players.map(p => ({ id: p.id, name: p.name, color: p.color, wins: 0 })), round: 1, ...extra };
  place(s);
  return s;
}
export function reset(s, ready = s.round > 1 ? 3 : 5) { Object.assign(s, { t: 0, phase: 'ready', wait: ready, winners: null, msg: null }); }
// trả về true khi đang chơi; tự chuyển ván khi hết màn kết quả
export function flow(s, dt, place) {
  if (s.phase === 'ready') { s.wait -= dt; if (s.wait <= 0) s.phase = 'play'; return false; }
  if (s.phase === 'over') { s.wait -= dt; if (s.wait <= 0) { s.round++; place(s); } return false; }
  s.t += dt;
  return true;
}
export function finish(s, ids, msg = null) {
  if (s.phase !== 'play') return;
  s.phase = 'over'; s.wait = 4; s.winners = ids; s.msg = msg;
  for (const p of s.players) if (ids.includes(p.id)) p.wins++;
}
export const top = (list, f) => { if (!list.length) return []; const m = Math.max(...list.map(f)); return list.filter(p => f(p) === m).map(p => p.id); };
// kết thúc khi còn 1 người (hoặc không ai), hoặc hết giờ thì ai nhiều f() nhất thắng
export function lastStanding(s, limit, f = p => p.lives) {
  const a = alive(s);
  if ((s.players.length > 1 && a.length <= 1) || a.length === 0 || s.t >= limit) finish(s, top(a, f));
}
export function timeUp(s, limit, f) { if (s.t >= limit) finish(s, top(s.players, f)); }
export const left = (s, limit) => Math.max(0, Math.ceil(limit - s.t));

// ---------- Người chơi ----------
export function spawn(s, pos, extra = {}) {
  const n = s.players.length;
  s.players.forEach((p, i) => Object.assign(p, {
    x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, fx: 0, fy: 1, z: 0, vz: 0,
    inv: 0, stun: 0, alive: true, lives: 3, score: 0, prev: {}, tap: {}, in: { dx: 0, dy: 0 },
  }, typeof extra === 'function' ? extra(p, i, n) : structuredClone(extra), pos(i, n)));
}
// đọc nút của người chơi trong khung này; p.tap = vừa bấm xuống
export function read(p, inputs) {
  const i = inputs[p.id] || {};
  let dx = +i.dx || 0, dy = +i.dy || 0;
  const l = Math.hypot(dx, dy);
  if (l > 1) { dx /= l; dy /= l; }
  const prev = p.prev || {};
  p.tap = { a: !!i.a && !prev.a, b: !!i.b && !prev.b, x: !!i.x && !prev.x, y: !!i.y && !prev.y };
  p.prev = { a: !!i.a, b: !!i.b, x: !!i.x, y: !!i.y };
  p.in = { dx, dy, a: !!i.a, b: !!i.b, x: !!i.x, y: !!i.y };
  if (l > 0.2) { const m = Math.hypot(dx, dy); p.fx = dx / m; p.fy = dy / m; }
  if (p.stun > 0) { p.in.dx = p.in.dy = 0; p.tap = {}; }
  return p.in;
}
export function tick(p, dt) { p.inv = Math.max(0, p.inv - dt); p.stun = Math.max(0, p.stun - dt); }
export function walk(p, dt, speed, x0, y0, x1, y1) {
  p.x = clamp(p.x + (p.in.dx * speed + p.kx) * dt, x0, x1);
  p.y = clamp(p.y + (p.in.dy * speed + p.ky) * dt, y0, y1);
  const k = Math.exp(-6 * dt); p.kx *= k; p.ky *= k;
}
export function jump(p, dt, power = 300) {
  if (p.tap.y && p.z === 0) p.vz = power;
  if (p.z > 0 || p.vz > 0) { p.vz -= 1000 * dt; p.z = Math.max(0, p.z + p.vz * dt); if (p.z === 0) p.vz = 0; }
}
export const air = p => p.z > 6;
export function hurt(p, inv = 1.2) {
  if (!p.alive || p.inv > 0) return false;
  p.lives--; p.inv = inv;
  if (p.lives <= 0) p.alive = false;
  return true;
}
// đấm/xô người đứng trước mặt
export function shove(s, p, range = 34, force = 320, stun = 0.6) {
  let hit = null;
  for (const q of others(s, p)) {
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d < range && d > 0 && (dx * p.fx + dy * p.fy) / d > 0.2) {
      q.kx += (dx / d) * force; q.ky += (dy / d) * force; q.stun = Math.max(q.stun, stun); hit = q;
    }
  }
  p.punch = 0.2;
  return hit;
}
// đẩy hai người chồng nhau ra
export function separate(list, r = 14) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 0.01;
    if (d >= r * 2) continue;
    dx /= d; dy /= d; const o = (r * 2 - d) / 2;
    a.x -= dx * o; a.y -= dy * o; b.x += dx * o; b.y += dy * o;
  }
}

// ---------- Máy chơi ----------
export function go(p, x, y, extra = {}) {
  const dx = x - p.x, dy = y - p.y, l = Math.hypot(dx, dy);
  if (l < 3) return { ...extra };
  return { dx: dx / l, dy: dy / l, ...extra };
}
export function flee(p, x, y, extra = {}) {
  const dx = p.x - x, dy = p.y - y, l = Math.hypot(dx, dy) || 1;
  return { dx: dx / l, dy: dy / l, ...extra };
}
// đi lang thang tới điểm ngẫu nhiên trong khung
export function wander(p, x0, y0, x1, y1, extra = {}) {
  if (p.wx === undefined || Math.hypot(p.wx - p.x, p.wy - p.y) < 10 || Math.random() < 0.005) { p.wx = rand(x0, x1); p.wy = rand(y0, y1); }
  return go(p, p.wx, p.wy, extra);
}
// bấm nút kiểu người: bấm rồi nhả (để p.tap nhận được lần sau)
export const press = (p, k, want) => { const v = want && !p['_' + k]; p['_' + k] = v; return v; };

// ---------- Hiệu ứng: chỉ ở phần vẽ, không đụng logic/mạng ----------
// fx sống ở máy người xem; mỗi khung bg() gọi clock() một lần
const fx = { frame: 0, now: 0, dt: 0, shake: 0, parts: [], seen: new Map(), phase: null, phaseT: 0 };
function clock() {
  const n = performance.now() / 1000;
  fx.dt = Math.min(0.05, n - (fx.now || n)); fx.now = n; fx.frame++;
  fx.shake = Math.max(0, fx.shake - fx.dt * 2.5);
  fx.phaseT += fx.dt;
}
// xoá hiệu ứng cũ (khi vào game mới hoặc sau khi vẽ ảnh xem trước)
export function fxReset() { fx.parts = []; fx.seen.clear(); fx.phase = null; fx.shake = 0; }
export const shake = (a = 0.4) => { fx.shake = Math.max(fx.shake, a); };
// hạt lưu theo pixel màn hình nên vẽ được dù game đang ở khung nhìn nào
export function burst(ctx, x, y, color, n = 10, speed = 140, size = 3, up = 0) {
  const m = ctx.getTransform(), k = Math.hypot(m.a, m.b) || 1;
  const sx = m.a * x + m.c * y + m.e, sy = m.b * x + m.d * y + m.f;
  for (let i = 0; i < n && fx.parts.length < 400; i++) {
    const a = rand(0, TAU), v = rand(0.3, 1) * speed * k;
    fx.parts.push({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up * k, t: 0, life: rand(0.35, 0.8), r: size * k * rand(0.6, 1.3), c: Array.isArray(color) ? pick(color) : color, g: 380 * k });
  }
}
function drawParts(ctx) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  fx.parts = fx.parts.filter(q => (q.t += fx.dt) < q.life);
  for (const q of fx.parts) {
    q.vy += q.g * fx.dt; q.vx *= 0.98; q.x += q.vx * fx.dt; q.y += q.vy * fx.dt;
    ctx.globalAlpha = 1 - q.t / q.life;
    disc(ctx, q.x, q.y, q.r * (1 - 0.5 * q.t / q.life), q.c);
  }
  ctx.restore();
}
// ---------- Âm thanh: tự sinh bằng WebAudio, không cần file; trên Node (server/test) thì im ----------
let ac = null, master = null, musicBus = null;
const lastPlay = {};
export const sound = { on: globalThis.localStorage?.sound !== '0', quiet: false };
export function setSound(on) { sound.on = on; try { localStorage.sound = on ? '1' : '0'; } catch {} }
// phải gọi trong một cú chạm thì trình duyệt mới cho phát tiếng
export function unlockAudio() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return;
  if (!ac) {
    ac = new AC();
    // tiếng hiệu ứng + nhạc -> bộ nén (to đều, không rè) -> loa; thêm chút tiếng vọng cho đầy tiếng
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = 0.35; master.connect(comp);
    const echo = ac.createDelay(), fb = ac.createGain(), wet = ac.createGain();
    echo.delayTime.value = 0.14; fb.gain.value = 0.22; wet.gain.value = 0.18;
    master.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(comp);
    musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(comp);
    setInterval(schedule, 25);
  }
  if (ac.state === 'suspended') ac.resume();
}
function env(vol, dur, delay, out = master, at = null) {
  const g = ac.createGain(), t = at ?? ac.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return [g, t];
}
// lp: lọc bớt tiếng chói (cho kèn trombone, bass)
function tone(f0, f1, dur, type = 'square', vol = 0.4, delay = 0, out = master, at = null, lp = 0) {
  const [g, t] = env(vol, dur, delay, out, at), o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); f.connect(g); } else o.connect(g);
  o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, vol = 0.4, freq = 1000, delay = 0, out = master, at = null, type = 'lowpass') {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const [g, t] = env(vol, dur, delay, out, at), src = ac.createBufferSource(), f = ac.createBiquadFilter();
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  src.connect(f); f.connect(g); src.start(t); src.stop(t + dur + 0.02);
}
const hz = m => 440 * 2 ** ((m - 69) / 12);
const SFX = {
  tap: () => tone(900, 1400, 0.05, 'sine', 0.25),
  jump: () => { tone(300, 760, 0.14, 'triangle', 0.3); tone(600, 1500, 0.1, 'square', 0.06); },
  land: () => { noise(0.07, 0.2, 400); tone(140, 70, 0.08, 'sine', 0.3); },
  punch: () => { noise(0.08, 0.35, 2600); tone(180, 90, 0.08, 'triangle', 0.3); },
  hit: () => { noise(0.14, 0.5, 1400); tone(420, 90, 0.2, 'square', 0.22); },
  ko: () => { noise(0.4, 0.5, 700); tone(520, 50, 0.55, 'sawtooth', 0.25, 0, master, null, 1800); },
  tick: () => tone(660, 660, 0.09, 'triangle', 0.35),
  go: () => { tone(880, 880, 0.1, 'square', 0.2); tone(1320, 1320, 0.35, 'square', 0.2, 0.1); tone(1760, 1760, 0.3, 'triangle', 0.15, 0.1); },
  // kèn chiến thắng: rải hợp âm rồi ngân cả hợp âm
  win: () => {
    [60, 64, 67, 72].forEach((m, i) => tone(hz(m + 12), hz(m + 12), 0.14, 'square', 0.18, i * 0.09));
    [72, 76, 79, 84].forEach(m => tone(hz(m), hz(m), 0.7, 'triangle', 0.22, 0.38));
  },
  // kèn trombone "wah wah wah waaah" cho vui
  lose: () => {
    for (const [m, d] of [[62, 0], [61, 0.32], [60, 0.64]]) tone(hz(m - 12), hz(m - 12.4), 0.28, 'sawtooth', 0.32, d, master, null, 900);
    tone(hz(47), hz(44), 0.9, 'sawtooth', 0.32, 0.96, master, null, 700);
  },
};
// game nào muốn tiếng riêng cũng gọi được: K.sfx('hit')
export function sfx(name) {
  if (!ac || !sound.on || sound.quiet || ac.state !== 'running') return;
  const n = ac.currentTime;
  if (n - (lastPlay[name] ?? -1) < 0.07) return; // nhiều người trúng cùng lúc thì chỉ kêu một lần
  lastPlay[name] = n;
  SFX[name]?.();
}

// ---------- Nhạc nền: tự sáng tác, phát bằng bộ hẹn giờ nhìn trước (không lệch nhịp) ----------
// 8 ô nhịp x 8 nốt móc đơn, vòng hợp âm C - Am - F - G; số = nửa cung tính từ C5, null = nghỉ
const _ = null;
const MELODY = [
  [7, _, 4, _, 7, 9, 7, _], [4, _, 0, _, 4, 7, 4, _], [5, _, 9, _, 12, _, 9, 7], [7, _, 11, _, 14, 12, 11, 7],
  [12, _, _, 7, 12, 14, 16, _], [14, 12, 9, _, 12, _, 9, _], [9, _, 12, 9, 5, _, 9, _], [7, 9, 11, 14, _, 12, _, _],
];
const ROOTS = [48, 45, 41, 43, 48, 45, 41, 43]; // C3 A2 F2 G2
const CHORD = r => (r === 45 ? [57, 60, 64] : r === 41 ? [53, 57, 60] : r === 43 ? [55, 59, 62] : [55, 60, 64]);
const STEP = 60 / 128 / 2;
export const music = { on: globalThis.localStorage?.music === '1', mode: null, step: 0, next: 0, loop: 0 };
export function setMusic(on) { music.on = on; try { localStorage.music = on ? '1' : '0'; } catch {} }
// 'menu' = nhỏ, không trống · 'play' = đủ dàn · null = tắt
export const musicMode = mode => { music.mode = mode; };
function playStep(i, t) {
  const bar = i >> 3, k = i & 7, root = ROOTS[bar], full = music.mode === 'play', out = musicBus;
  // bass nhảy quãng tám
  tone(hz(root + (k % 2 ? 12 : 0)), hz(root + (k % 2 ? 12 : 0)), STEP * 0.9, 'triangle', 0.55, 0, out, t, 900);
  // hợp âm đánh phách (umm-PA)
  if (k % 2) for (const m of CHORD(root)) tone(hz(m), hz(m), STEP * 0.5, 'square', 0.05, 0, out, t, 2500);
  const m = MELODY[bar][k];
  if (m !== null) tone(hz(72 + m), hz(72 + m), STEP * 1.6, music.loop % 2 ? 'triangle' : 'square', music.loop % 2 ? 0.3 : 0.12, 0, out, t, 3200);
  // vòng lẻ: thêm tiếng chuông lấp lánh rải hợp âm
  if (music.loop % 2 && k % 2 === 0) tone(hz(CHORD(root)[(k >> 1) % 3] + 24), hz(CHORD(root)[(k >> 1) % 3] + 24), 0.12, 'sine', 0.08, 0, out, t);
  if (!full) return;
  if (k === 0 || k === 4 || (bar % 4 === 3 && k === 7)) tone(150, 45, 0.18, 'sine', 0.9, 0, out, t); // trống cái
  if (k === 2 || k === 6) noise(0.12, 0.35, 1800, 0, out, t, 'bandpass'); // vỗ tay
  noise(0.03, k % 2 ? 0.12 : 0.06, 7000, 0, out, t, 'highpass'); // hi-hat
}
function schedule() {
  const want = music.on && music.mode && !globalThis.document?.hidden && ac.state === 'running';
  musicBus.gain.setTargetAtTime(want ? (music.mode === 'play' ? 0.3 : 0.16) : 0, ac.currentTime, 0.3);
  if (!want) { music.step = 0; music.next = 0; return; }
  if (music.next < ac.currentTime) music.next = ac.currentTime + 0.06;
  while (music.next < ac.currentTime + 0.15) {
    playStep(music.step, music.next);
    music.next += STEP;
    if (++music.step === 64) { music.step = 0; music.loop++; }
  }
}
// sáng/tối màu hex: amt > 0 sáng hơn, < 0 tối hơn
export function shade(c, amt) {
  if (typeof c !== 'string' || c[0] !== '#') return c;
  let h = c.slice(1); if (h.length <= 4) h = [...h.slice(0, 3)].map(d => d + d).join('');
  const t = amt > 0 ? 255 : 0, f = Math.abs(amt);
  return '#' + [0, 2, 4].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - f) + t * f).toString(16).padStart(2, '0')).join('');
}
export function panel(ctx, x, y, w, h, c, r = 8) {
  ctx.fillStyle = c; ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
  ctx.fill();
}
const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const back = t => { t = clamp(t, 0, 1); return 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); };

// ---------- Vẽ ----------
export function view(ctx, W, H, fw, fh) {
  const top = 24, sc = Math.min(W / fw, (H - top) / fh), k = fx.shake * fx.shake * 10;
  ctx.save();
  ctx.translate((W - fw * sc) / 2 + rand(-k, k), top + (H - top - fh * sc) / 2 + rand(-k, k));
  ctx.scale(sc, sc);
  return sc;
}
export function bg(ctx, W, H, c = '#1b1f3b') {
  clock();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade(c, 0.12)); g.addColorStop(1, shade(c, -0.35));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
export function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
export function disc(ctx, x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.fillStyle = c; ctx.fill(); }
export function ring(ctx, x, y, r, c, w = 2) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); }
export function line(ctx, x1, y1, x2, y2, c, w = 2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); }
export function text(ctx, str, x, y, size = 12, c = '#fff', align = 'center') {
  ctx.font = `bold ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size * 0.22); ctx.strokeStyle = '#0008';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = c; ctx.fillText(str, x, y);
}
const hash = id => [...String(id)].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) % 1000 / 1000;
// theo dõi từng nhân vật giữa các khung để tạo nhún/bẹp/nổ hạt (mỗi id chỉ cập nhật 1 lần/khung)
function track(ctx, p, r, color, me) {
  if (p.id === undefined || p.id === null || p.id === -1) return { bob: 0, sq: 0 };
  let st = fx.seen.get(p.id);
  if (!st) fx.seen.set(p.id, st = { x: p.x, y: p.y, z: p.z || 0, lives: p.lives, alive: p.alive, walk: 0, mv: 0, sq: 0, frame: 0 });
  if (st.frame === fx.frame) return st;
  st.frame = fx.frame;
  const d = Math.hypot(p.x - st.x, p.y - st.y), z = p.z || 0;
  if (d < 40) { st.walk += d * 0.35; st.mv += (Math.min(1, d / (fx.dt || 1) / 90) - st.mv) * 0.25; } else st.mv = 0;
  if (st.z === 0 && z > 0 && (p.vz || 0) > 0) sfx('jump');
  if (st.z > 4 && z === 0) { st.sq = 1; burst(ctx, p.x, p.y + r * 0.8, '#ffffff88', 6, 60, 2); sfx('land'); }
  if (p.punch > 0 && !(st.punch > 0)) sfx('punch');
  if (p.lives < st.lives) { burst(ctx, p.x, p.y - z, [color, '#fff', '#ffe066'], 14, 180, 3); shake(p.id === me ? 0.55 : 0.3); sfx('hit'); }
  if (st.alive !== false && p.alive === false) { burst(ctx, p.x, p.y - z, [color, '#fff'], 28, 240, 4); shake(0.6); sfx('ko'); }
  st.sq *= Math.exp(-9 * fx.dt);
  Object.assign(st, { x: p.x, y: p.y, z, lives: p.lives, alive: p.alive, punch: p.punch, bob: Math.abs(Math.sin(st.walk * 0.25)) * st.mv * r * 0.18 });
  return st;
}
// nhân vật tròn có mắt nhìn theo hướng đi
export function char(ctx, p, me, r = 14, color = p.color, label = p.name) {
  const st = track(ctx, p, r, color, me);
  const blink = p.inv > 0 && Math.floor(p.inv * 10) % 2;
  ctx.globalAlpha = p.alive === false ? 0.25 : blink ? 0.45 : 1;
  const z = p.z || 0, x = p.x, y = p.y - z - st.bob;
  // bóng dưới đất: nhỏ dần khi nhảy cao
  const sh = 1 / (1 + z / 40);
  ctx.fillStyle = '#0006'; ctx.beginPath(); ctx.ellipse(x, p.y + r * 0.8, r * 0.85 * sh, r * 0.3 * sh, 0, 0, TAU); ctx.fill();
  // bẹp khi đáp đất, dãn khi bay lên
  const vz = clamp((p.vz || 0) / 900, -0.15, 0.2), sx = 1 + st.sq * 0.28 - vz, sy = 1 - st.sq * 0.25 + vz;
  ctx.save(); ctx.translate(x, y + r * (1 - sy)); ctx.scale(sx, sy);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, shade(color, 0.4)); g.addColorStop(0.6, color); g.addColorStop(1, shade(color, -0.3));
  disc(ctx, 0, 0, r, g);
  ring(ctx, 0, 0, r, shade(color, -0.5), Math.max(1.5, r * 0.1));
  ctx.globalAlpha *= 0.5; ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.48, r * 0.26, r * 0.14, -0.6, 0, TAU); ctx.fill();
  ctx.globalAlpha = p.alive === false ? 0.25 : blink ? 0.45 : 1;
  ctx.restore();
  if (p.id === me) ring(ctx, x, y, r + 3 + Math.sin(fx.now * 5) * 0.8, '#fff', 2);
  const fx_ = p.fx ?? 0, fy = p.fy ?? 1;
  const closed = (fx.now + hash(p.id) * 4) % 3.7 < 0.12;
  for (const side of [-1, 1]) {
    const ex = x + (fx_ * 0.42 - fy * 0.36 * side) * r, ey = y + (fy * 0.42 + fx_ * 0.36 * side) * r;
    if (p.stun > 0) { text(ctx, '×', ex, ey, r * 0.55, '#222'); continue; }
    if (closed) { line(ctx, ex - r * 0.2, ey, ex + r * 0.2, ey, '#222', Math.max(1.5, r * 0.1)); continue; }
    disc(ctx, ex, ey, r * 0.24, '#fff');
    disc(ctx, ex + fx_ * r * 0.09, ey + fy * r * 0.09, r * 0.12, '#222');
    disc(ctx, ex + fx_ * r * 0.09 - r * 0.04, ey + fy * r * 0.09 - r * 0.05, r * 0.04, '#fff');
  }
  if (p.stun > 0) for (let i = 0; i < 3; i++) {
    const a = fx.now * 4 + (i * TAU) / 3;
    text(ctx, '✦', x + Math.cos(a) * r * 0.8, y - r - 3 + Math.sin(a) * r * 0.25, r * 0.55, '#ffe066');
  }
  if (p.punch > 0) { disc(ctx, x + fx_ * r * 1.3, y + fy * r * 1.3, r * 0.45, color); ring(ctx, x + fx_ * r * 1.3, y + fy * r * 1.3, r * 0.45, shade(color, -0.5), 1.5); }
  if (label) text(ctx, label, x, y - r - (p.stun > 0 ? 14 : 7), 9, '#fff');
  ctx.globalAlpha = 1;
}
export const hearts = p => (p.alive === false ? '✖' : '♥'.repeat(Math.max(0, p.lives)));
// thanh trên cùng: mỗi người một viên
export function hud(ctx, s, W, val, extra, me) {
  // quá 4 người thì xuống hàng thứ hai
  const n = s.players.length, cols = Math.min(n, 4), w = W / cols, rows = Math.ceil(n / cols);
  s.players.forEach((p, i) => {
    const x = (i % cols) * w + 2, y = 2 + Math.floor(i / cols) * 21;
    panel(ctx, x, y, w - 4, 19, p.alive === false ? '#0006' : '#000a', 9.5);
    if (p.id === me) { ctx.strokeStyle = p.color; ctx.lineWidth = 1.5; ctx.stroke(); }
    disc(ctx, x + 10, y + 9.5, 4.5, p.color);
    text(ctx, `${p.name} ${val(p)}`, x + 18 + (w - 26) / 2, y + 9.5, 11, shade(p.color, 0.3));
  });
  if (extra) {
    const y = 4 + rows * 21;
    ctx.font = 'bold 12px system-ui, sans-serif';
    const tw = ctx.measureText(extra).width + 18;
    panel(ctx, W / 2 - tw / 2, y, tw, 18, '#0007', 9);
    text(ctx, extra, W / 2, y + 9, 12, '#fff');
  }
}
export function overlay(ctx, s, W, H, me) {
  if (s.phase !== fx.phase) {
    if (s.phase === 'over' && s.winners?.length) {
      const cols = s.players.filter(p => s.winners.includes(p.id)).map(p => p.color).concat('#fff', '#ffe066');
      for (let i = 0; i < 6; i++) burst(ctx, rand(0, W), rand(-10, H * 0.3), cols, 12, 160, 3.5, 60);
    }
    if (s.phase === 'over') sfx(s.winners?.includes(me) || (s.winners?.length && !s.players.some(p => p.id === me)) ? 'win' : 'lose');
    if (fx.phase === 'ready' && s.phase === 'play') sfx('go');
    fx.go = fx.phase === 'ready' && s.phase === 'play';
    fx.phase = s.phase; fx.phaseT = 0;
  }
  const t = fx.phaseT;
  if (s.phase === 'ready') {
    const n = Math.ceil(s.wait), f = s.wait - Math.floor(s.wait), k = 1 + 0.5 * f * f;
    if (n !== fx.count && n <= 3) sfx('tick');
    fx.count = n;
    panel(ctx, W / 2 - 80, H / 2 - 40, 160, 80, '#000a', 18);
    if (s.round > 1) text(ctx, `Ván ${s.round}`, W / 2, H / 2 - 24, 12, '#ccc');
    ctx.save(); ctx.translate(W / 2, H / 2 + 6); ctx.scale(k, k); ctx.globalAlpha = clamp(1.6 - f, 0, 1) * 0.5 + 0.5;
    text(ctx, n, 0, 0, 34, '#fff'); ctx.restore();
  } else if (s.phase === 'play' && fx.go && t < 0.8) {
    ctx.save(); ctx.translate(W / 2, H / 2); const k = back(t / 0.35) * (1 + t * 0.3); ctx.scale(k, k);
    ctx.globalAlpha = 1 - ease((t - 0.4) / 0.4); text(ctx, 'BẮT ĐẦU!', 0, 0, 34, '#ffe066'); ctx.restore();
  } else if (s.phase === 'over') {
    const ws = s.players.filter(p => s.winners.includes(p.id));
    const title = s.msg || (ws.length ? ws.map(p => p.name).join(', ') + ' thắng!' : 'Không ai thắng');
    const k = back(t / 0.4);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k);
    panel(ctx, -W * 0.42, -58, W * 0.84, 116, '#000c', 18);
    if (ws.length) text(ctx, '🏆', 0, -34, 22, '#fff');
    text(ctx, title, 0, -4, 20, ws.length === 1 ? shade(ws[0].color, 0.2) : '#fff');
    const sc = s.players.map(p => `${p.name}: ${p.wins}`);
    if (sc.length > 4) { text(ctx, sc.slice(0, 4).join('   '), 0, 24, 11, '#ccc'); text(ctx, sc.slice(4).join('   '), 0, 40, 11, '#ccc'); }
    else text(ctx, sc.join('   '), 0, 30, 12, '#ccc');
    ctx.restore();
  }
  drawParts(ctx);
}

// ---------- Khung game sân phẳng dùng chung ----------
// cfg: init, update(s,dt,alive), bot(s,p), pos(i,n), end(s), val(p), floor/under/over(ctx,s,me), fw, fh, speed, bounds,
//      jump(false = không nhảy), punch(B đấm), noWalk, limit, lives
export function make(meta, cfg) {
  const fw = cfg.fw ?? 360, fh = cfg.fh ?? 360, limit = cfg.limit ?? 60;
  const bounds = cfg.bounds ?? [14, 14, fw - 14, fh - 14];
  const place = s => {
    spawn(s, cfg.pos ?? ((i, n) => ({ x: fw / 2 + (i - (n - 1) / 2) * Math.min(60, 320 / n), y: fh / 2 })), cfg.extra ?? {});
    cfg.init(s);
    reset(s);
  };
  const end = cfg.end ?? (s => lastStanding(s, limit));
  return {
    meta: { min: 1, max: 4, buttons: cfg.buttons ?? ['Y'], ...meta },
    init: players => setup(players, place),
    step(s, inputs, dt) {
      for (const p of s.players) read(p, inputs);
      if (!flow(s, dt, place)) return;
      const a = alive(s);
      for (const p of a) {
        tick(p, dt);
        p.punch = Math.max(0, (p.punch || 0) - dt);
        if (p.tap.b && cfg.punch) shove(s, p, 34, 260, 0.8);
        if (cfg.jump !== false) jump(p, dt);
        if (!cfg.noWalk) walk(p, dt, cfg.speed ?? 130, ...bounds);
        cfg.move?.(s, p, dt);
      }
      if (!cfg.noSeparate) separate(a);
      cfg.update(s, dt, a);
      end(s);
    },
    bot(s, id) {
      const p = byId(s, id);
      if (!p?.alive || s.phase !== 'play') return {};
      return cfg.bot?.(s, p) ?? wander(p, 60, 60, fw - 60, fh - 60);
    },
    render(ctx, s, W, H, me) {
      bg(ctx, W, H, cfg.bg ?? '#1b1f3b');
      view(ctx, W, H, fw, fh);
      cfg.floor?.(ctx, s, me);
      cfg.under?.(ctx, s, me);
      for (const p of s.players) if (p.alive || cfg.ghosts) cfg.drawChar ? cfg.drawChar(ctx, p, me, s) : char(ctx, p, me);
      cfg.over?.(ctx, s, me);
      ctx.restore();
      hud(ctx, s, W, cfg.val ?? hearts, cfg.extraHud ? cfg.extraHud(s, me) : `⏱ ${left(s, limit)}`, me);
      cfg.screen?.(ctx, s, W, H, me);
      overlay(ctx, s, W, H, me);
    },
  };
}

// ---------- Khung game không chạy trên sân (phản xạ, theo lượt) ----------
export function simple(meta, cfg) {
  const place = s => { spawn(s, () => ({}), cfg.extra ?? {}); cfg.init(s); reset(s); };
  return {
    meta: { min: 1, max: 4, ...meta },
    init: players => setup(players, place),
    step(s, inputs, dt) {
      for (const p of s.players) read(p, inputs);
      if (flow(s, dt, place)) cfg.update(s, dt);
    },
    bot(s, id) {
      const p = byId(s, id);
      return p?.alive && s.phase === 'play' ? cfg.bot(s, p) ?? {} : {};
    },
    render(ctx, s, W, H, me) {
      bg(ctx, W, H, cfg.bg ?? '#1b1f3b');
      view(ctx, W, H, cfg.fw ?? 360, cfg.fh ?? 360);
      cfg.draw(ctx, s, me);
      ctx.restore();
      hud(ctx, s, W, cfg.val ?? (p => p.score), cfg.extraHud?.(s, me), me);
      overlay(ctx, s, W, H, me);
    },
  };
}
