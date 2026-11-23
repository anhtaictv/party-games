// Game cho tới 8 người: thợ lặn, bưng mâm, tìm con lạ, dừng đồng hồ, rắn và thang.
import * as K from './kit.js';
import { cue, once } from './fresh.js';
const { rand, clamp, disc, ring, rect, text, line, panel, pick, shuffle } = K;
const F = 360;
// xếp người thành một hàng ngang ở độ cao y
const row = y => (i, n) => ({ x: n > 1 ? 30 + (i * (F - 60)) / (n - 1) : F / 2, y });
// lưới ô cho game mỗi người một khung (tối đa 4 cột)
const cells = (n, top = 60) => { const cols = Math.min(4, n), rows = Math.ceil(n / cols); return { cols, w: F / cols, h: (F - top) / rows, top }; };

// ---------- Thợ lặn mò ngọc ----------
// lặn xuống mò ngọc (càng sâu càng quý), phải ngoi lên mặt nước mới cất được ngọc và lấy lại dưỡng khí.
// hết dưỡng khí là ngất: mất hết ngọc đang cầm.
const SURF = 40, DLIMIT = 60, PEARLS = 10, AIR_TIME = 8, REFILL = 0.7;
const pearlAt = () => { const y = rand(75, F - 20); return { x: rand(20, F - 20), y, v: y > 260 ? 3 : y > 160 ? 2 : 1 }; };
const diveSpeed = p => Math.max(70, 125 - p.bag * 8);
export const diver = K.make(
  { id: 'diver', name: 'Thợ Lặn Mò Ngọc', desc: 'Lặn xuống mò ngọc, càng sâu ngọc càng quý. Phải ngoi lên mặt nước mới cất được ngọc và lấy lại dưỡng khí, hết dưỡng khí là ngất và rơi hết ngọc. Tránh sứa', help: 'Cần: bơi (mang càng nhiều ngọc bơi càng chậm)', min: 1, max: 8, buttons: [] },
  {
    jump: false, limit: DLIMIT, noWalk: true, noSeparate: true, pos: row(20),
    extra: { air: 1, bag: 0 },
    init(s) {
      s.pearls = Array.from({ length: PEARLS }, pearlAt);
      s.jelly = Array.from({ length: 3 }, (_, i) => ({ x: rand(30, F - 30), y: 130 + i * 75, vx: pick([-1, 1]) * rand(40, 70) }));
      s.banked = 0; s.faints = 0; s.grabs = 0;
    },
    move(s, p, dt) {
      K.walk(p, dt, diveSpeed(p), 12, 12, F - 12, F - 12);
      if (p.y < SURF) {
        p.air = Math.min(1, p.air + REFILL * dt);
        if (p.bag) { p.score += p.bag; p.bag = 0; s.banked++; }
        return;
      }
      p.air -= dt / AIR_TIME;
      if (p.air > 0) return;
      // ngất: rơi hết ngọc, được kéo lên mặt nước
      Object.assign(p, { air: 1, bag: 0, y: 20, stun: 1.5 });
      s.faints++;
    },
    update(s, dt, a) {
      for (const j of s.jelly) { j.x += j.vx * dt; if (j.x < 20 || j.x > F - 20) { j.vx *= -1; j.x = clamp(j.x, 20, F - 20); } }
      for (const p of a) {
        if (p.stun > 0) continue;
        const i = s.pearls.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < 17);
        if (i >= 0) { p.bag += s.pearls[i].v; s.pearls[i] = pearlAt(); s.grabs++; }
        if (p.inv <= 0 && s.jelly.some(j => Math.hypot(j.x - p.x, j.y - p.y) < 22)) { p.stun = 1; p.inv = 2; }
      }
    },
    end: s => K.timeUp(s, DLIMIT, p => p.score),
    val: p => p.score + (p.bag ? ` +${p.bag}` : ''),
    bot(s, p) {
      const up = K.go(p, p.x, 12);
      // dưỡng khí cần để ngoi lên + dự phòng (mỗi bot liều một kiểu)
      const need = (p.y - SURF) / diveSpeed(p) / AIR_TIME + (p.margin ??= rand(0.08, 0.25));
      if (p.y >= SURF - 4 && (p.air < need || p.bag >= (p.greed ??= K.randi(3, 6)))) return up;
      if (p.y < SURF && p.air < 0.95) return K.go(p, p.x, 18);
      let best = null, bv = -1;
      for (const q of s.pearls) { const v = q.v / (Math.hypot(q.x - p.x, q.y - p.y) + 40); if (v > bv) { bv = v; best = q; } }
      const want = K.go(p, best.x, best.y);
      const j = K.nearest(p, s.jelly);
      if (j && Math.hypot(j.x - p.x, j.y - p.y) < 45) { const f = K.flee(p, j.x, j.y); return { dx: (want.dx || 0) * 0.4 + f.dx, dy: (want.dy || 0) * 0.4 + f.dy }; }
      return want;
    },
    floor(ctx, s) {
      cue('dive-bank', s.banked, 'win'); cue('dive-faint', s.faints, 'ko'); cue('dive-grab', s.grabs, 'tap');
      rect(ctx, 0, 0, F, SURF, '#8fd3ff');
      [['#2a86c7', 0], ['#1e6fa8', 110], ['#155489', 200], ['#0b2f55', 270]].forEach(([c, y]) => rect(ctx, 0, SURF + y, F, F, c));
      for (let x = 0; x < F; x += 24) disc(ctx, x + ((s.t * 20) % 24), SURF, 7, '#8fd3ff');
      for (const q of s.pearls) { disc(ctx, q.x, q.y, 3 + q.v * 1.6, '#f5f1ff'); disc(ctx, q.x - 1.5, q.y - 1.5, 1.5, '#fff'); }
      for (const j of s.jelly) {
        for (let k = -1; k <= 1; k++) line(ctx, j.x + k * 5, j.y, j.x + k * 5 + Math.sin(s.t * 6 + k) * 3, j.y + 16, '#ffb6e1', 2);
        disc(ctx, j.x, j.y, 11, '#ff7ac8cc');
      }
    },
    drawChar(ctx, p, me) {
      K.char(ctx, p, me, 13);
      rect(ctx, p.x - 13, p.y - 32, 26, 4, '#0008');
      rect(ctx, p.x - 13, p.y - 32, 26 * p.air, 4, p.air < 0.3 ? '#ff5a5f' : '#5ad1ff');
      if (p.bag) text(ctx, `⚪${p.bag}`, p.x + 18, p.y + 10, 9, '#fff');
    },
  },
);

// ---------- Bưng mâm ----------
// mỗi người bưng một mâm có hòn bi, gió thổi lệch liên tục. Nghiêng cần để giữ bi trong mâm, bi rơi là mất mạng.
const TLIMIT = 60, TILT = 1.6, CENTER = 0.35;
export const tray = K.simple(
  { id: 'tray', name: 'Bưng Mâm', desc: 'Giữ hòn bi nằm trên mâm khi gió thổi lệch liên tục, càng về sau gió càng mạnh. Bi lăn khỏi mâm là mất mạng. Giữ bi ở giữa mâm được cộng điểm', help: 'Cần: nghiêng mâm', min: 1, max: 8, buttons: [] },
  {
    init(s) {
      Object.assign(s, { gx: 0, gy: 0, gt: 1, drops: 0 });
      for (const p of s.players) Object.assign(p, { bx: 0, by: 0, vx: 0, vy: 0 });
    },
    update(s, dt) {
      if ((s.gt -= dt) <= 0) {
        const m = 0.5 + s.t / 40, a = rand(0, K.TAU); // khoảng giây 44 gió mạnh hơn sức nghiêng mâm
        Object.assign(s, { gt: rand(1, 2), gx: Math.cos(a) * m, gy: Math.sin(a) * m });
      }
      const a = K.alive(s), damp = Math.exp(-0.8 * dt);
      for (const p of a) {
        p.vx = (p.vx + (p.in.dx * TILT + s.gx + rand(-0.3, 0.3)) * dt) * damp;
        p.vy = (p.vy + (p.in.dy * TILT + s.gy + rand(-0.3, 0.3)) * dt) * damp;
        p.bx += p.vx * dt; p.by += p.vy * dt;
        const d = Math.hypot(p.bx, p.by);
        if (d > 1) { K.hurt(p, 0); Object.assign(p, { bx: 0, by: 0, vx: 0, vy: 0 }); s.drops++; }
        else if (d < CENTER) p.score += dt;
      }
      const f = p => p.lives * 1000 + p.score;
      if (s.players.length > 1 ? a.filter(p => p.alive).length <= 1 : !a[0]?.alive) K.finish(s, K.top(a, f));
      else if (s.t >= TLIMIT) K.finish(s, K.top(K.alive(s), f));
    },
    bot(s, p) {
      // điều khiển kiểu người: nhìn bi rồi mới phản ứng, mỗi bot khéo một kiểu
      if ((p.rt = (p.rt ?? 0) - 1 / 30) > 0) return p.hold ?? {};
      p.rt = rand(0.12, 0.35);
      const k = (p.skill ??= rand(0.45, 1.3));
      const wx = -(2.4 * p.bx + 1.5 * p.vx) * k - s.gx * 0.8, wy = -(2.4 * p.by + 1.5 * p.vy) * k - s.gy * 0.8;
      return (p.hold = { dx: clamp(wx / TILT, -1, 1), dy: clamp(wy / TILT, -1, 1) });
    },
    val: p => `${K.hearts(p)} ${Math.floor(p.score)}`,
    extraHud: s => `⏱ ${K.left(s, TLIMIT)}`,
    draw(ctx, s, me) {
      cue('tray-drop', s.drops, 'hit');
      rect(ctx, 0, 0, F, F, '#5b3a29');
      const g = cells(s.players.length, 70), m = Math.hypot(s.gx, s.gy);
      text(ctx, `💨 ${'›'.repeat(Math.ceil(m * 2))}`, F / 2, 52, 14, '#cfe8ff');
      line(ctx, F / 2, 40, F / 2 + s.gx * 30, 40 + s.gy * 10, '#cfe8ff', 2);
      s.players.forEach((p, i) => {
        const cx = (i % g.cols) * g.w + g.w / 2, cy = g.top + Math.floor(i / g.cols) * g.h + g.h / 2 - 6, R = Math.min(g.w, g.h) * 0.36;
        ctx.globalAlpha = p.alive ? 1 : 0.3;
        disc(ctx, cx + p.in.dx * 3, cy + p.in.dy * 3 + 4, R, '#0006');
        disc(ctx, cx, cy, R, '#d8b06a'); ring(ctx, cx, cy, R, p.id === me ? '#fff' : '#8a6532', 3);
        ring(ctx, cx, cy, R * CENTER, '#ffffff55', 1.5);
        disc(ctx, cx + p.bx * R * 0.92, cy + p.by * R * 0.92, Math.max(4, R * 0.17), p.color);
        text(ctx, `${p.name} ${K.hearts(p)}`, cx, cy + R + 9, 9, '#fff');
        ctx.globalAlpha = 1;
      });
    },
  },
);

// ---------- Tìm con lạ ----------
// lưới toàn hình giống nhau, chỉ một hình khác. Chạy tới đứng lên hình lạ rồi bấm B. Chọn sai là bị choáng.
const PAIRS = [['😀', '😃'], ['🍎', '🍅'], ['🌲', '🌳'], ['⭐', '🌟'], ['🍊', '🍑'], ['💙', '💚'], ['🐢', '🐊'], ['🌕', '🌝'], ['🐝', '🐞'], ['🍋', '🍌'], ['😺', '😸'], ['🚗', '🚕']];
const GC = 6, GR = 5, OLIMIT = 75, OWIN = 5;
const tileXY = i => ({ x: 40 + (i % GC) * 56, y: 78 + Math.floor(i / GC) * 52 });
const newBoard = s => { const [base, odd] = shuffle([...pick(PAIRS)]); Object.assign(s, { base, odd, oi: K.randi(0, GC * GR - 1), reveal: 0, bid: (s.bid || 0) + 1 }); };
const tileUnder = p => { for (let i = 0; i < GC * GR; i++) { const t = tileXY(i); if (Math.abs(t.x - p.x) < 26 && Math.abs(t.y - p.y) < 24) return i; } return -1; };
export const oddone = K.make(
  { id: 'oddone', name: 'Tìm Con Lạ', desc: 'Cả lưới toàn hình giống nhau, chỉ có một hình hơi khác. Chạy tới đứng lên hình lạ rồi bấm B, chọn sai là bị choáng. Ai tìm được 5 hình trước thắng', help: 'Cần: chạy · B: chọn hình dưới chân', min: 1, max: 8, buttons: ['B'] },
  {
    jump: false, limit: OLIMIT, pos: row(342),
    init(s) { newBoard(s); s.found = 0; s.wrong = 0; },
    move(s, p) {
      if (!p.tap.b || s.reveal > 0) return;
      const i = tileUnder(p);
      if (i < 0) return;
      if (i === s.oi) { p.score++; s.found++; s.reveal = 1.3; s.by = p.id; }
      else { p.stun = 1.2; s.wrong++; }
    },
    update(s, dt) { if (s.reveal > 0 && (s.reveal -= dt) <= 0) newBoard(s); },
    end(s) {
      const w = s.players.filter(p => p.score >= OWIN);
      if (w.length) K.finish(s, w.map(p => p.id));
      else K.timeUp(s, OLIMIT, p => p.score);
    },
    val: p => p.score,
    bot(s, p) {
      if (s.reveal > 0) return {};
      // mỗi bảng bot mất một lúc mới "nhìn ra", thỉnh thoảng nhìn nhầm
      if (p.board !== s.bid) { p.board = s.bid; p.look = rand(1.2, 4.5); p.aim = Math.random() < 0.1 ? K.randi(0, GC * GR - 1) : s.oi; }
      if ((p.look -= 1 / 30) > 0) return {};
      const t = tileXY(p.aim);
      return K.go(p, t.x, t.y, { b: K.press(p, 'b', Math.hypot(t.x - p.x, t.y - p.y) < 10) });
    },
    floor(ctx, s) {
      cue('odd-found', s.found, 'win'); cue('odd-wrong', s.wrong, 'hit');
      rect(ctx, 0, 0, F, F, '#2b3a55');
      for (let i = 0; i < GC * GR; i++) {
        const t = tileXY(i);
        panel(ctx, t.x - 25, t.y - 23, 50, 46, i === s.oi && s.reveal > 0 ? '#ffe06655' : '#ffffff12', 8);
        text(ctx, i === s.oi ? s.odd : s.base, t.x, t.y, 26);
      }
      if (s.reveal > 0) { const t = tileXY(s.oi); ring(ctx, t.x, t.y, 30, '#ffe066', 3); }
    },
    drawChar(ctx, p, me) { ctx.globalAlpha = 0.85; K.char(ctx, p, me, 10); ctx.globalAlpha = 1; },
  },
);

// ---------- Dừng đồng hồ ----------
// đề bài cho một mốc giây, đồng hồ chạy công khai 3 giây rồi bị che. Bấm B đúng lúc nghĩ là tới mốc.
const SW_ROUNDS = 5, SHOWN = 3;
const swGain = err => (err < 0.1 ? 5 : err < 0.3 ? 3 : err < 0.7 ? 1 : 0);
const startTurn = s => {
  Object.assign(s, { k: (s.k || 0) + 1, target: Math.round(rand(5, 11) * 10) / 10, clock: 0, sub: 'run' });
  for (const p of s.players) Object.assign(p, { stop: null, gain: 0 });
};
export const stopwatch = K.simple(
  { id: 'stopwatch', name: 'Dừng Đồng Hồ', desc: 'Đề bài cho một mốc giây, đồng hồ chạy 3 giây đầu rồi bị che. Đếm thầm trong đầu, bấm B đúng lúc tới mốc. Lệch dưới 0,1 giây được 5 điểm, người sát nhất được thêm 2. Sau 5 lượt ai nhiều điểm nhất thắng', help: 'B: dừng đồng hồ', min: 1, max: 8, buttons: ['B'] },
  {
    init(s) { s.k = 0; s.reveals = 0; startTurn(s); },
    update(s, dt) {
      if (s.sub === 'reveal') {
        if ((s.rt -= dt) > 0) return;
        if (s.k >= SW_ROUNDS) return K.finish(s, K.top(s.players, p => p.score));
        return startTurn(s);
      }
      s.clock += dt;
      for (const p of s.players) if (p.stop === null && p.tap.b) p.stop = s.clock;
      if (!s.players.every(p => p.stop !== null) && s.clock < s.target + 4) return;
      const err = p => (p.stop === null ? Infinity : Math.abs(p.stop - s.target));
      for (const p of s.players) p.gain = swGain(err(p));
      const best = Math.min(...s.players.map(err));
      const close = s.players.filter(p => err(p) === best);
      if (s.players.length > 1 && close.length === 1 && best < 1) close[0].gain += 2;
      for (const p of s.players) p.score += p.gain;
      Object.assign(s, { sub: 'reveal', rt: 3 }); s.reveals++;
    },
    bot(s, p) {
      if (s.sub !== 'run' || p.stop !== null) return {};
      if (p.turn !== s.k) { p.turn = s.k; const sd = (p.sd ??= rand(0.15, 0.7)); p.plan = s.target + (rand(-1, 1) + rand(-1, 1)) * sd; }
      return s.clock >= p.plan ? once(p, s.k, 'b') : {};
    },
    val: p => p.score,
    extraHud: s => `Lượt ${s.k}/${SW_ROUNDS}`,
    draw(ctx, s, me) {
      cue('sw-reveal', s.reveals, 'tick');
      rect(ctx, 0, 0, F, F, '#1d2b3a');
      panel(ctx, 40, 56, F - 80, 110, '#000a', 16);
      text(ctx, `Dừng ở ${s.target.toFixed(1)} giây`, F / 2, 80, 16, '#ffe066');
      const shown = s.sub === 'reveal' || s.clock < SHOWN;
      text(ctx, shown ? (s.sub === 'reveal' ? s.target : s.clock).toFixed(2) : '?.??', F / 2, 128, 40, shown ? '#fff' : '#8899aa');
      const n = s.players.length, lh = Math.min(22, (F - 190) / n);
      s.players.forEach((p, i) => {
        const y = 190 + i * lh;
        if (p.id === me) rect(ctx, 20, y - lh / 2, F - 40, lh, '#ffffff14');
        disc(ctx, 34, y, 5, p.color);
        text(ctx, p.name, 46, y, 10, '#fff', 'left');
        const st = p.stop === null ? (s.sub === 'reveal' ? 'không bấm' : '…') : s.sub === 'reveal' ? `${p.stop.toFixed(2)}s` : '✋ đã dừng';
        text(ctx, st, 210, y, 10, '#cfe8ff');
        if (s.sub === 'reveal') text(ctx, `+${p.gain}`, F - 40, y, 11, p.gain ? '#5ad17a' : '#888');
      });
    },
  },
);

// ---------- Rắn và thang ----------
// cả bàn gieo cùng lúc: xúc xắc quay, bấm B để dừng. Leo thang thì lên, gặp đầu rắn thì tụt. Ai tới ô 60 đúng số trước thắng (dư thì lùi lại).
const CELLS = 60, LCOLS = 10, CH = 44, BOTTOM = 300, ROLL = 2.5, MOVE = 1.3, LLIMIT = 120, FACES = 7;
const JUMPS = { 3: 17, 8: 26, 19: 38, 28: 47, 36: 55, 22: 6, 33: 12, 44: 25, 52: 31, 58: 40 };
const cellXY = n => {
  if (n < 1) return { x: 6, y: BOTTOM - CH / 2 };
  const r = Math.floor((n - 1) / LCOLS), c = r % 2 ? LCOLS - 1 - ((n - 1) % LCOLS) : (n - 1) % LCOLS;
  return { x: c * 36 + 18, y: BOTTOM - r * CH - CH / 2 };
};
const face = (s, p) => 1 + (Math.floor(s.t * FACES + p.ph) % 6);
const roll = s => { Object.assign(s, { sub: 'roll', rt: ROLL }); for (const p of s.players) p.face = null; };
export const ladders = K.simple(
  { id: 'ladders', name: 'Rắn và Thang', desc: 'Cả bàn gieo xúc xắc cùng lúc: xúc xắc quay, bấm B để dừng. Đứng chân thang thì leo lên, gặp đầu rắn thì tụt xuống đuôi. Ai tới đúng ô 60 trước thắng, dư thì phải lùi lại', help: 'B: dừng xúc xắc', min: 1, max: 8, buttons: ['B'] },
  {
    init(s) { s.slides = 0; s.climbs = 0; s.rolls = 0; for (const p of s.players) Object.assign(p, { pos: 0, from: 0, mid: 0, ph: rand(0, 6) }); roll(s); },
    update(s, dt) {
      s.rt -= dt;
      if (s.sub === 'roll') {
        for (const p of s.players) if (p.face === null && p.tap.b) p.face = face(s, p);
        if (s.rt > 0 && s.players.some(p => p.face === null)) return;
        for (const p of s.players) {
          p.face ??= face(s, p);
          let to = p.pos + p.face;
          if (to > CELLS) to = CELLS - (to - CELLS);
          Object.assign(p, { from: p.pos, mid: to, pos: JUMPS[to] ?? to });
          if (p.pos > to) s.climbs++; else if (p.pos < to) s.slides++;
        }
        Object.assign(s, { sub: 'move', rt: MOVE }); s.rolls++;
        return;
      }
      if (s.rt > 0) return;
      const w = s.players.filter(p => p.pos === CELLS);
      if (w.length) return K.finish(s, w.map(p => p.id));
      if (s.t >= LLIMIT) return K.finish(s, K.top(s.players, p => p.pos));
      roll(s);
    },
    bot(s, p) {
      if (s.sub !== 'roll' || p.face !== null) return {};
      if (p.r !== s.rolls) { p.r = s.rolls; p.wait = rand(0.3, 2); }
      return (p.wait -= 1 / 30) <= 0 ? once(p, 'r' + s.rolls, 'b') : {};
    },
    val: p => `ô ${p.pos}`,
    extraHud: s => `⏱ ${K.left(s, LLIMIT)}`,
    draw(ctx, s, me) {
      cue('lad-climb', s.climbs, 'jump'); cue('lad-slide', s.slides, 'hit'); cue('lad-roll', s.rolls, 'tap');
      rect(ctx, 0, 0, F, F, '#1e3b2c');
      for (let n = 1; n <= CELLS; n++) {
        const c = cellXY(n);
        rect(ctx, c.x - 18, c.y - CH / 2, 36, CH, (n + Math.floor((n - 1) / LCOLS)) % 2 ? '#f4e6c3' : '#e8d3a0');
        text(ctx, n, c.x - 11, c.y - 14, 7, '#7a6340');
      }
      for (const [a, b] of Object.entries(JUMPS)) {
        const p0 = cellXY(+a), p1 = cellXY(b);
        if (b > +a) { for (const o of [-5, 5]) line(ctx, p0.x + o, p0.y, p1.x + o, p1.y, '#8a5a2b', 3); }
        else { line(ctx, p0.x, p0.y, p1.x, p1.y, '#3fa34d', 6); disc(ctx, p0.x, p0.y, 6, '#2e7d32'); disc(ctx, p0.x + 2, p0.y - 2, 1.5, '#fff'); }
      }
      const k = s.sub === 'move' ? clamp(1 - s.rt / MOVE, 0, 1) : 1;
      s.players.forEach((p, i) => {
        // đi tới ô xúc xắc chỉ (70% đầu) rồi leo/tụt (30% cuối)
        const a = cellXY(k < 0.7 ? p.from : p.mid), b = cellXY(k < 0.7 ? p.mid : p.pos), t = k < 0.7 ? k / 0.7 : (k - 0.7) / 0.3;
        const x = a.x + (b.x - a.x) * t + ((i % 4) - 1.5) * 7, y = a.y + (b.y - a.y) * t + (Math.floor(i / 4) - 0.5) * 9;
        disc(ctx, x, y, 5.5, p.color);
        if (p.id === me) ring(ctx, x, y, 7, '#fff', 1.5);
      });
      const n = s.players.length, w = F / n;
      s.players.forEach((p, i) => {
        const x = i * w + w / 2, f = p.face ?? (s.sub === 'roll' ? face(s, p) : '-');
        panel(ctx, x - 13, 312, 26, 26, p.face === null && s.sub === 'roll' ? '#fff' : '#ffe066', 5);
        text(ctx, f, x, 325, 14, '#222');
        text(ctx, p.name, x, 348, 8, p.color);
      });
    },
  },
);

export default [diver, tray, oddone, stopwatch, ladders];
