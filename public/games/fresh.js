// Game cho tới 8 người: ông bảo, gõ trống, bịt mắt đập niêu, loạn hướng, nhảy bao bố.
import * as K from './kit.js';
const { rand, clamp, disc, ring, rect, text, line, panel, pick, TAU } = K;
const F = 360, C = F / 2;
export const circle = (R = 120) => (i, n) => ({ x: C + Math.cos((i / n) * TAU - Math.PI / 2) * R, y: C + Math.sin((i / n) * TAU - Math.PI / 2) * R });
// âm thanh phát ở phần vẽ: đếm sự kiện trong state, số tăng thì kêu
const heard = new Map();
export const cue = (key, n, name) => { if (heard.get(key) !== n) { if ((heard.get(key) ?? 0) < n) K.sfx(name); heard.set(key, n); } };
const tapped = p => ['a', 'b', 'x', 'y'].find(k => p.tap[k]);
// bot bấm một nút đúng một khung rồi nhả
export const once = (p, tag, key) => (p.sent === tag ? {} : ((p.sent = tag), { [key]: true }));
const lanes = (s, top = 70) => (F - top - 10) / s.players.length;

// ---------- Ông bảo ----------
// lệnh có chữ "Ông bảo" thì bấm đúng nút, không có thì đứng im. Bấm sai, bấm khi không được bảo, hay bỏ lỡ đều mất mạng.
const KEYS = ['a', 'b', 'x', 'y'], SLIMIT = 70, GAP = 0.7;
const cmdTime = s => Math.max(0.9, 1.8 - s.t / 60);
export const simon = K.simple(
  { id: 'simon', name: 'Ông Bảo', desc: 'Chỉ làm theo lệnh có chữ "Ông bảo". Lệnh không có chữ đó thì đứng im, bấm là mất mạng. Lệnh nhanh dần, ai còn mạng cuối cùng thắng', help: 'A, B, X, Y: bấm đúng nút ông bảo', min: 1, max: 8, buttons: ['A', 'B', 'X', 'Y'] },
  {
    init(s) { s.cmd = null; s.gap = 1; s.n = 0; s.fails = 0; s.oks = 0; },
    update(s, dt) {
      const a = K.alive(s);
      if (!s.cmd) {
        if ((s.gap -= dt) > 0) return;
        s.n++;
        s.cmd = { key: pick(KEYS), real: Math.random() < 0.7, t: 0, dur: cmdTime(s), id: s.n };
        for (const p of a) p.done = null;
        return;
      }
      const c = s.cmd;
      c.t += dt;
      for (const p of a) {
        const k = p.done ? null : tapped(p);
        if (!k) continue;
        const ok = c.real && k === c.key;
        p.done = ok ? 'ok' : 'bad';
        if (ok) { p.score++; s.oks++; } else { K.hurt(p, 0); s.fails++; }
      }
      if (c.t < c.dur) return;
      if (c.real) for (const p of a) if (!p.done) { p.done = 'late'; K.hurt(p, 0); s.fails++; }
      s.cmd = null; s.gap = GAP;
      if (s.players.length > 1 ? a.filter(p => p.alive).length <= 1 : !a.some(p => p.alive)) K.finish(s, K.top(a, p => p.lives * 1000 + p.score));
      else if (s.t >= SLIMIT) K.finish(s, K.top(K.alive(s), p => p.lives * 1000 + p.score));
    },
    bot(s, p) {
      const c = s.cmd;
      if (!c || p.done) return {};
      if (c.t < (p.react ??= rand(0.35, 0.75))) return {};
      if (c.real) return once(p, c.id, Math.random() < 0.94 ? c.key : pick(KEYS));
      // lệnh bẫy: mỗi lệnh quyết định một lần có bị lừa hay không (~12%)
      if (p.judged !== c.id) { p.judged = c.id; p.fooled = Math.random() < 0.12; }
      return p.fooled ? once(p, c.id, c.key) : {};
    },
    val: p => `${K.hearts(p)} ${p.score}`,
    extraHud: s => `⏱ ${K.left(s, SLIMIT)}`,
    draw(ctx, s, me) {
      cue('simon-bad', s.fails, 'hit'); cue('simon-ok', s.oks, 'tap'); cue('simon-cmd', s.n, 'tick');
      rect(ctx, 0, 0, F, F, '#3b2a4a');
      const c = s.cmd;
      panel(ctx, 30, 60, F - 60, 120, '#000a', 16);
      if (c) {
        if (c.real) text(ctx, 'Ông bảo:', C, 88, 16, '#ffe066');
        text(ctx, `Bấm ${c.key.toUpperCase()}!`, C, 130, 38, '#fff');
        rect(ctx, 50, 166, (F - 100) * (1 - c.t / c.dur), 6, c.real ? '#5ad17a' : '#ff8c3a');
      } else text(ctx, '…', C, 120, 30, '#aaa');
      const n = s.players.length, cols = Math.min(4, n), w = (F - 20) / cols;
      s.players.forEach((p, i) => {
        const x = 10 + (i % cols) * w + w / 2, y = 230 + Math.floor(i / cols) * 70;
        K.char(ctx, { ...p, x, y, fx: 0, fy: 1 }, me, 16);
        const mark = { ok: '✓', bad: '✗', late: '⌛' }[p.done];
        if (mark) text(ctx, mark, x + 18, y - 16, 16, p.done === 'ok' ? '#5ad17a' : '#ff5a5f');
      });
    },
  },
);

// ---------- Gõ trống ----------
// cả nhóm cùng một bản nhạc: nốt A (đỏ) và B (xanh) rơi xuống, bấm đúng lúc chạm vạch
const NOTES = 56, SPEED = 170, HITY = 320, PERFECT = 0.07, GOOD = 0.15;
export const drums = K.simple(
  { id: 'drums', name: 'Gõ Trống', desc: 'Nốt đỏ (A) và nốt xanh (B) rơi xuống, bấm đúng nút lúc nốt chạm vạch. Trúng chuẩn 3 điểm, hơi lệch 1 điểm, chuỗi 10 nốt liền được cộng thêm. Hết bài ai nhiều điểm nhất thắng', help: 'A: nốt đỏ · B: nốt xanh', min: 1, max: 8, buttons: ['A', 'B'] },
  {
    init(s) {
      let t = 1.5;
      s.notes = Array.from({ length: NOTES }, () => { t += pick([0.3, 0.45, 0.45, 0.6, 0.9]); return { t, k: Math.random() < 0.5 ? 'a' : 'b' }; });
      s.hits = 0;
      for (const p of s.players) Object.assign(p, { next: 0, combo: 0, fb: null, fbt: 0 });
    },
    update(s, dt) {
      for (const p of s.players) {
        p.fbt = Math.max(0, p.fbt - dt);
        while (p.next < NOTES && s.notes[p.next].t < s.t - GOOD) { p.next++; p.combo = 0; p.fb = 'Trượt'; p.fbt = 0.5; }
        const k = p.tap.a ? 'a' : p.tap.b ? 'b' : null, n = s.notes[p.next];
        if (!k || !n || n.t - s.t > GOOD) continue; // bấm sớm quá thì bỏ qua, không phạt
        const off = Math.abs(n.t - s.t);
        p.next++; p.fbt = 0.5;
        if (k !== n.k) { p.combo = 0; p.fb = 'Sai nút'; continue; }
        p.combo++; s.hits++;
        p.score += (off < PERFECT ? 3 : 1) + (p.combo >= 10 ? 1 : 0);
        p.fb = off < PERFECT ? 'Chuẩn!' : 'Được';
      }
      if (s.t > s.notes[NOTES - 1].t + 1) K.finish(s, K.top(s.players, p => p.score));
    },
    bot(s, p) {
      const n = s.notes[p.next];
      if (!n) return {};
      // mỗi nốt bot lệch một chút, thỉnh thoảng bấm nhầm nút
      if (p.aim !== p.next) { p.aim = p.next; p.err = rand(-0.1, 0.1) * (p.skill ??= rand(0.4, 1.2)); p.key = Math.random() < 0.05 ? (n.k === 'a' ? 'b' : 'a') : n.k; }
      return s.t >= n.t + p.err ? once(p, p.next, p.key) : {};
    },
    val: p => p.score,
    draw(ctx, s, me) {
      if (K.byId(s, me)) cue('drum' + me, s.hits, 'tap');
      rect(ctx, 0, 0, F, F, '#241b35');
      const n = s.players.length, w = F / n;
      s.players.forEach((p, i) => {
        const x0 = i * w, cx = x0 + w / 2;
        rect(ctx, x0 + 2, 0, w - 4, F, p.id === me ? '#ffffff14' : '#ffffff08');
        for (let j = p.next; j < NOTES; j++) {
          const nt = s.notes[j], y = HITY - (nt.t - s.t) * SPEED;
          if (y < -20) break;
          disc(ctx, cx, y, Math.min(12, w * 0.3), nt.k === 'a' ? '#ff5a5f' : '#3fa7ff');
          text(ctx, nt.k.toUpperCase(), cx, y, 9, '#fff');
        }
        disc(ctx, cx, HITY, Math.min(15, w * 0.36), '#ffffff22');
        ring(ctx, cx, HITY, Math.min(15, w * 0.36), p.color, 2);
        text(ctx, p.name, cx, HITY + 24, 8, p.color);
        if (p.combo >= 5) text(ctx, `x${p.combo}`, cx, HITY + 36, 9, '#ffe066');
        if (p.fbt > 0) text(ctx, p.fb, cx, HITY - 34, Math.min(12, w * 0.24), p.fb === 'Chuẩn!' ? '#ffe066' : p.fb === 'Được' ? '#fff' : '#ff8c3a');
      });
      line(ctx, 0, HITY, F, HITY, '#ffffff55', 2);
    },
  },
);

// ---------- Bịt mắt đập niêu ----------
// sân tối, chỉ thấy quanh mình. Vòng dưới chân càng đỏ là càng gần niêu. B: vung gậy, trượt là chóng mặt.
const PLIMIT = 60, REACH = 22, SEE = 46;
const tip = p => ({ x: p.x + p.fx * REACH, y: p.y + p.fy * REACH });
const newPot = s => { s.pot = { x: rand(40, F - 40), y: rand(60, F - 40) }; };
export const potsmash = K.make(
  { id: 'potsmash', name: 'Bịt Mắt Đập Niêu', desc: 'Ai cũng bị bịt mắt, chỉ thấy quanh mình. Vòng dưới chân càng đỏ là càng gần cái niêu. Vung gậy trúng niêu được 1 điểm, vung trượt là chóng mặt, vụt trúng người khác thì họ choáng', help: 'Cần: dò đường · B: vung gậy', min: 1, max: 8, buttons: ['B'] },
  {
    jump: false, limit: PLIMIT, pos: circle(130),
    init(s) { newPot(s); s.smash = 0; s.flash = 0; s.swings = 0; },
    move(s, p) {
      if (!p.tap.b) return;
      p.punch = 0.25; s.swings++;
      const t = tip(p);
      if (Math.hypot(t.x - s.pot.x, t.y - s.pot.y) < 20) { p.score++; s.smash++; s.flash = 1; s.last = { ...s.pot }; newPot(s); return; }
      const q = K.others(s, p).find(o => Math.hypot(o.x - t.x, o.y - t.y) < 18);
      if (q) q.stun = Math.max(q.stun, 1);
      else p.stun = 0.7;
    },
    update(s, dt) { s.flash = Math.max(0, s.flash - dt); },
    end: s => K.timeUp(s, PLIMIT, p => p.score),
    val: p => p.score,
    bot(s, p) {
      // bot cũng "dò": đi về phía niêu nhưng lệch nhiều khi còn xa, càng gần càng chuẩn
      const d = Math.hypot(p.x - s.pot.x, p.y - s.pot.y);
      if ((p.rt = (p.rt || 0) - 1 / 30) <= 0) { p.rt = 1.2; p.ox = rand(-1, 1) * d * 0.6; p.oy = rand(-1, 1) * d * 0.6; }
      const t = tip(p), hit = Math.hypot(t.x - s.pot.x, t.y - s.pot.y) < 18, b = K.press(p, 'b', hit && Math.random() < 0.2);
      // tới gần thì đứng cách một tầm gậy, nhích chậm về phía niêu cho mặt quay vào niêu
      if (d < REACH + 8) { const k = d < REACH - 4 ? -0.3 : 0.3; return { dx: ((s.pot.x - p.x) / (d || 1)) * k, dy: ((s.pot.y - p.y) / (d || 1)) * k, b }; }
      return K.go(p, s.pot.x + p.ox, s.pot.y + p.oy, { b });
    },
    floor(ctx, s) {
      cue('pot', s.smash, 'win'); cue('swing', s.swings, 'punch');
      rect(ctx, 0, 0, F, F, '#6b4a2b');
      for (let i = 0; i < 10; i++) rect(ctx, 0, i * 36, F, 18, '#71502f');
      text(ctx, '🏺', s.pot.x, s.pot.y, 22);
      if (s.flash > 0 && s.last) K.burst(ctx, s.last.x, s.last.y, ['#c97b3a', '#ffe066', '#fff'], 3, 160, 3);
    },
    over(ctx, s, me) {
      const p = K.byId(s, me);
      if (!p || s.phase === 'over') return;
      // màn tối có lỗ sáng quanh mình
      const g = ctx.createRadialGradient(p.x, p.y, SEE * 0.6, p.x, p.y, SEE * 1.6);
      g.addColorStop(0, '#0000'); g.addColorStop(1, '#000f');
      ctx.fillStyle = g; ctx.fillRect(0, 0, F, F);
      const d = Math.hypot(p.x - s.pot.x, p.y - s.pot.y), heat = clamp(1 - d / 260, 0, 1);
      ring(ctx, p.x, p.y + 6, 22 + Math.sin(s.t * (4 + heat * 14)) * 2, `hsl(${220 - heat * 220}, 90%, 55%)`, 3);
      line(ctx, p.x, p.y, tip(p).x, tip(p).y, '#d9b27c', 3);
    },
  },
);

// ---------- Loạn hướng ----------
// cứ 8 giây cần điều khiển bị xoay/lật kiểu khác (cả sân giống nhau). Nhặt sao, xô người khác.
const MAPS = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0], [-1, 0, 0, 1], [1, 0, 0, -1]];
const RLIMIT = 48, SWAP = 8, STARS = 4;
const arrow = (x, y) => (Math.abs(x) > Math.abs(y) ? (x > 0 ? '→' : '←') : y > 0 ? '↓' : '↑');
const apply = (m, x, y) => [m[0] * x + m[1] * y, m[2] * x + m[3] * y];
const addStar = s => s.stars.push({ x: rand(30, F - 30), y: rand(70, F - 30) });
export const scramble = K.make(
  { id: 'scramble', name: 'Loạn Hướng', desc: 'Cứ 8 giây cần điều khiển lại bị xoay hoặc lật ngược, cả sân cùng bị. Nhìn bảng hướng dẫn mà nhặt sao cho nhanh. Hết giờ ai nhiều sao nhất thắng', help: 'Cần: chạy (xem bảng "Lên = ?") · B: xô', min: 1, max: 8, buttons: ['B'] },
  {
    jump: false, limit: RLIMIT, noWalk: true, pos: circle(),
    init(s) { s.map = 0; s.swap = SWAP; s.stars = []; s.got = 0; s.swaps = 0; for (let i = 0; i < STARS; i++) addStar(s); },
    move(s, p, dt) {
      p.scd = (p.scd || 0) - dt;
      if (p.tap.b && p.scd <= 0) { p.scd = 0.8; K.shove(s, p, 34, 210, 0.5); }
      const [dx, dy] = apply(MAPS[s.map], p.in.dx, p.in.dy);
      p.in.dx = dx; p.in.dy = dy;
      if (Math.hypot(dx, dy) > 0.2) { const m = Math.hypot(dx, dy); p.fx = dx / m; p.fy = dy / m; }
      K.walk(p, dt, 135, 14, 14, F - 14, F - 14);
    },
    update(s, dt, a) {
      if ((s.swap -= dt) <= 0) {
        s.swap = SWAP; s.swaps++;
        s.map = pick(MAPS.map((_, i) => i).filter(i => i !== s.map));
      }
      for (const p of a) {
        const i = s.stars.findIndex(st => Math.hypot(st.x - p.x, st.y - p.y) < 20);
        if (i >= 0) { s.stars.splice(i, 1); p.score++; s.got++; addStar(s); }
      }
    },
    end: s => K.timeUp(s, RLIMIT, p => p.score),
    val: p => p.score,
    extraHud: s => `⏱ ${K.left(s, RLIMIT)} · Lên = ${arrow(...apply(MAPS[s.map], 0, -1))}`,
    bot(s, p) {
      // vừa đổi kiểu thì bot còn lóng ngóng vài giây (vẫn bấm theo kiểu cũ)
      if (p.known !== s.swaps) { p.known = s.swaps; p.lag = rand(0.4, 2.2); p.oldMap = p.seen ?? s.map; }
      p.lag -= 1 / 30;
      if (p.lag <= 0) p.oldMap = s.map;
      p.seen = s.map;
      const st = K.nearest(p, s.stars);
      const want = st ? K.go(p, st.x, st.y) : K.wander(p, 40, 60, F - 40, F - 40);
      const m = MAPS[p.oldMap], x = want.dx || 0, y = want.dy || 0;
      // ma trận xoay/lật nghịch đảo bằng chuyển vị
      return { dx: m[0] * x + m[2] * y, dy: m[1] * x + m[3] * y };
    },
    floor(ctx, s) {
      cue('scr-star', s.got, 'tap'); cue('scr-swap', s.swaps, 'go');
      rect(ctx, 0, 0, F, F, '#22324a');
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) rect(ctx, i * 40, j * 40, 40, 40, '#26385a');
      for (const st of s.stars) text(ctx, '⭐', st.x, st.y, 18 + Math.sin(s.t * 6 + st.x) * 2);
      if (s.swap < 1.2) text(ctx, 'SẮP ĐỔI!', C, 50, 20, Math.floor(s.t * 6) % 2 ? '#ffe066' : '#ff8c3a');
      if (s.swap > SWAP - 1.2) text(ctx, `Lên = ${arrow(...apply(MAPS[s.map], 0, -1))}   Phải = ${arrow(...apply(MAPS[s.map], 1, 0))}`, C, 50, 16, '#fff');
    },
  },
);

// ---------- Nhảy bao bố ----------
// thanh lực chạy lên xuống, bấm B lúc thanh trong vùng xanh để nhảy; càng gần đỉnh nhảy càng xa. Bấm ngoài vùng xanh là ngã.
const SGOAL = 100, SKLIMIT = 45, ZONE = 0.7, FALL = 0.8, MSPEED = 3.6, HOP_MIN = 2, HOP_MAX = 5;
const meter = p => (1 - Math.cos(p.mt * MSPEED)) / 2;
export const sackrace = K.simple(
  { id: 'sackrace', name: 'Nhảy Bao Bố', desc: 'Thanh lực chạy lên xuống, bấm lúc thanh trong vùng xanh để nhảy, càng gần đỉnh nhảy càng xa. Bấm ngoài vùng xanh là ngã sấp mặt. Ai tới đích trước thắng', help: 'B: nhảy (canh thanh lực)', min: 1, max: 8, buttons: ['B'] },
  {
    init(s) { s.falls = 0; s.hops = 0; for (const p of s.players) Object.assign(p, { pos: 0, mt: 0, down: 0, hop: 0 }); },
    update(s, dt) {
      for (const p of s.players) {
        p.hop = Math.max(0, p.hop - dt);
        if (p.down > 0) { p.down -= dt; if (p.down <= 0) p.mt = 0; continue; }
        p.mt += dt;
        if (!p.tap.b) continue;
        const v = meter(p);
        if (v < ZONE) { p.down = FALL; s.falls++; continue; }
        p.pos = Math.min(SGOAL, p.pos + HOP_MIN + (HOP_MAX - HOP_MIN) * (v - ZONE) / (1 - ZONE));
        p.mt = 0; p.hop = 0.3; s.hops++;
        p.score = Math.floor(p.pos);
      }
      const done = s.players.filter(p => p.pos >= SGOAL);
      if (done.length) K.finish(s, done.map(p => p.id));
      else if (s.t >= SKLIMIT) K.finish(s, K.top(s.players, p => p.pos));
    },
    bot(s, p) {
      if (p.down > 0) return {};
      const v = meter(p);
      p.goal ??= rand(0.78, 0.97);
      // thỉnh thoảng hấp tấp bấm sớm
      const want = v >= p.goal || (v > 0.4 && Math.random() < 0.004);
      if (want) p.goal = rand(0.78, 0.97);
      return { b: K.press(p, 'b', want) };
    },
    val: p => `${Math.floor(p.pos)}%`,
    extraHud: s => `⏱ ${K.left(s, SKLIMIT)}`,
    draw(ctx, s, me) {
      cue('sack-fall', s.falls, 'hit'); cue('sack-hop', s.hops, 'jump');
      const top = 70, lh = lanes(s, top);
      rect(ctx, 0, 0, F, F, '#4f8a3c');
      rect(ctx, F - 34, top, 6, F - top - 10, '#fff');
      s.players.forEach((p, i) => {
        const y = top + lh * (i + 0.5), x = 46 + (p.pos / SGOAL) * (F - 96), r = Math.min(13, lh * 0.36);
        if (i) line(ctx, 0, top + lh * i, F, top + lh * i, '#ffffff33', 1);
        if (p.id === me) rect(ctx, 0, y - lh / 2, F, lh, '#ffffff18');
        // thanh lực bên trái
        const mh = lh * 0.8, my = y + mh / 2;
        rect(ctx, 8, my - mh, 10, mh, '#0006');
        rect(ctx, 8, my - mh, 10, mh * (1 - ZONE), '#5ad17a88');
        if (p.down <= 0) rect(ctx, 8, my - mh * meter(p), 10, 2.5, '#fff');
        const lift = p.hop > 0 ? Math.sin((p.hop / 0.3) * Math.PI) * r : 0;
        ctx.save(); ctx.translate(x, y - lift); if (p.down > 0) ctx.rotate(1.3);
        panel(ctx, -r * 0.8, -r * 0.2, r * 1.6, r * 1.2, '#c9a46a', 4);
        disc(ctx, 0, -r * 0.5, r * 0.6, p.color);
        ctx.restore();
        text(ctx, p.name, x, y + r + 4, 8, '#fff');
      });
    },
  },
);

export default [simon, drums, potsmash, scramble, sackrace];
