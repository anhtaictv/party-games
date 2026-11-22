// Xếp gạch: đua từng người một giếng, và cả đội chung một giếng.
import * as K from './kit.js';
const { randi, clamp, rect, text } = K;
const H = 18;
const SHAPES = [
  [[0, 1], [1, 1], [2, 1], [3, 1]], // I
  [[0, 0], [1, 0], [0, 1], [1, 1]], // O
  [[1, 0], [0, 1], [1, 1], [2, 1]], // T
  [[1, 0], [2, 0], [0, 1], [1, 1]], // S
  [[0, 0], [1, 0], [1, 1], [2, 1]], // Z
  [[0, 0], [0, 1], [1, 1], [2, 1]], // J
  [[2, 0], [0, 1], [1, 1], [2, 1]], // L
];
const PC = ['#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#64b5f6', '#ffb74d'];
const rot = (k, cells) => (k === 1 ? cells : cells.map(([x, y]) => (k === 0 ? [3 - y, x] : [2 - y, x])));
const newPiece = (x0) => { const k = randi(0, 6); return { k, c: SHAPES[k], x: x0, y: -1, r: 0, id: Math.random() }; };
const at = (g, W, x, y) => (y < 0 ? '.' : g[y * W + x]);
function fits(g, W, c, px, py, others = []) {
  for (const [x, y] of c) {
    const gx = px + x, gy = py + y;
    if (gx < 0 || gx >= W || gy >= H || at(g, W, gx, gy) !== '.') return false;
    for (const o of others) if (o.c.some(([ox, oy]) => o.x + ox === gx && o.y + oy === gy)) return false;
  }
  return true;
}
function lock(g, W, pc) {
  const a = g.split('');
  for (const [x, y] of pc.c) if (pc.y + y >= 0) a[(pc.y + y) * W + pc.x + x] = String(pc.k);
  let rows = [];
  for (let y = 0; y < H; y++) { const r = a.slice(y * W, y * W + W); if (r.includes('.')) rows.push(r.join('')); }
  const cleared = H - rows.length;
  return { g: '.'.repeat(W * cleared) + rows.join(''), cleared };
}
// máy chơi: thử mọi kiểu xoay và vị trí, chấm điểm mặt giếng
function plan(g, W, pc, x0 = 0, x1 = W) {
  let best = null;
  let c = pc.c;
  for (let r = 0; r < 4; r++, c = rot(pc.k, c)) {
    for (let x = x0 - 3; x < x1; x++) {
      if (!fits(g, W, c, x, 0)) continue;
      let y = 0; while (fits(g, W, c, x, y + 1)) y++;
      const { g: ng, cleared } = lock(g, W, { ...pc, c, x, y });
      let agg = 0, holes = 0, bump = 0, prev = null;
      for (let cx = 0; cx < W; cx++) {
        let h = 0, seen = false;
        for (let cy = 0; cy < H; cy++) { if (ng[cy * W + cx] !== '.') { if (!seen) { h = H - cy; seen = true; } } else if (seen) holes++; }
        agg += h; if (prev !== null) bump += Math.abs(h - prev); prev = h;
      }
      const sc = cleared * 0.76 - agg * 0.51 - holes * 0.36 - bump * 0.18 + Math.random() * 0.3;
      if (!best || sc > best.sc) best = { sc, r, x };
    }
  }
  return best;
}
// điều khiển một khối: trái/phải lặp phím, xuống rơi nhanh, B xoay, A thả rơi ngay
function control(p, g, W, pc, dt, fall, others = []) {
  const dir = Math.abs(p.in.dx) > 0.5 ? Math.sign(p.in.dx) : 0;
  if (dir !== p.dir) { p.dir = dir; p.rep = 0; if (dir && fits(g, W, pc.c, pc.x + dir, pc.y, others)) pc.x += dir; }
  else if (dir && (p.rep += dt) > 0.18) { p.rep = 0.11; if (fits(g, W, pc.c, pc.x + dir, pc.y, others)) pc.x += dir; }
  if (p.tap.b) { const c = rot(pc.k, pc.c); for (const k of [0, -1, 1, -2, 2]) if (fits(g, W, c, pc.x + k, pc.y, others)) { pc.c = c; pc.x += k; pc.r = (pc.r + 1) % 4; break; } }
  if (p.tap.a) { while (fits(g, W, pc.c, pc.x, pc.y + 1, others)) pc.y++; p.ft = 99; }
  p.ft = (p.ft || 0) + dt * (p.in.dy > 0.5 ? 12 : 1);
  if (p.ft < fall) return false;
  p.ft = 0;
  if (fits(g, W, pc.c, pc.x, pc.y + 1, others)) { pc.y++; return false; }
  if (others.length && fits(g, W, pc.c, pc.x, pc.y + 1)) return false; // chỉ vướng khối đang rơi của bạn: chờ, không khoá
  return true; // chạm đáy, cần khoá
}
function botInput(p, g, W, pc, x0, x1) {
  if (!pc) return {};
  if (p.planId !== pc.id) { p.planId = pc.id; p.plan = plan(g, W, pc, x0, x1); }
  const pl = p.plan;
  if (!pl) return { a: K.press(p, 'a', true) };
  if (pc.r !== pl.r) return { b: K.press(p, 'b', true) };
  if (pc.x !== pl.x) return Math.random() < 0.5 ? { dx: Math.sign(pl.x - pc.x) } : {};
  return { a: K.press(p, 'a', Math.random() < 0.3) };
}
function drawWell(ctx, g, W, pcs, x0, y0, cs) {
  rect(ctx, x0 - 2, y0 - 2, W * cs + 4, H * cs + 4, '#90a4ae');
  rect(ctx, x0, y0, W * cs, H * cs, '#101322');
  for (let i = 0; i < W * H; i++) if (g[i] !== '.') rect(ctx, x0 + (i % W) * cs + 0.5, y0 + Math.floor(i / W) * cs + 0.5, cs - 1, cs - 1, PC[+g[i]]);
  for (const { pc, color } of pcs) if (pc) for (const [x, y] of pc.c) if (pc.y + y >= 0) { rect(ctx, x0 + (pc.x + x) * cs + 0.5, y0 + (pc.y + y) * cs + 0.5, cs - 1, cs - 1, PC[pc.k]); if (color) { ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + (pc.x + x) * cs + 1, y0 + (pc.y + y) * cs + 1, cs - 2, cs - 2); } }
}

// ---------- Đua xếp gạch ----------
const W1 = 10;
export const blockRace = K.simple(
  { id: 'blockrace', name: 'Đua Xếp Gạch', desc: 'Xếp gạch lấp đầy hàng để xoá, ai xoá đủ 15 hàng trước thắng', help: 'Cần trái/phải: di chuyển · xuống: rơi nhanh · B: xoay · A: thả rơi ngay', buttons: ['A', 'B'] },
  {
    init: s => { for (const p of s.players) Object.assign(p, { g: '.'.repeat(W1 * H), pc: newPiece(3), lines: 0, ko: 0 }); },
    update(s, dt) {
      for (const p of s.players) {
        p.ko = Math.max(0, p.ko - dt);
        if (p.ko > 0) continue;
        if (control(p, p.g, W1, p.pc, dt, Math.max(0.12, 0.6 - p.lines * 0.025))) {
          const r = lock(p.g, W1, p.pc); p.g = r.g; p.lines += r.cleared; p.score = p.lines;
          p.pc = newPiece(3);
          if (!fits(p.g, W1, p.pc.c, p.pc.x, 0)) { p.g = '.'.repeat(W1 * H); p.ko = 1.5; } // tràn giếng: xoá giếng, đứng hình một chút
          if (p.lines >= 15) return K.finish(s, [p.id]);
        }
      }
      K.timeUp(s, 240, p => p.lines);
    },
    bot: (s, p) => (p.ko > 0 ? {} : botInput(p, p.g, W1, p.pc, 0, W1)),
    val: p => `${p.lines}/15`,
    draw(ctx, s, me) {
      const mine = K.byId(s, me) ?? s.players[0], rest = s.players.filter(p => p !== mine);
      drawWell(ctx, mine.g, W1, [{ pc: mine.pc }], 12, 14, 18);
      if (mine.ko) text(ctx, 'Tràn!', 102, 150, 22, '#ff5a5f');
      rest.forEach((p, i) => {
        const y0 = 14 + i * 116;
        drawWell(ctx, p.g, W1, [{ pc: p.pc }], 230, y0 + 10, 5.5);
        text(ctx, `${p.name} ${p.lines}`, 320, y0 + 50, 10, p.color, 'left');
      });
    },
  },
);

// ---------- Giếng gạch chung (cả đội) ----------
const wide = s => 4 + 4 * s.players.length;
const zone = (s, p) => [s.players.indexOf(p) * 4, s.players.indexOf(p) * 4 + 8];
export const superBlocks = K.simple(
  { id: 'superblocks', name: 'Giếng Gạch Chung', desc: 'Cả đội xếp chung một giếng rộng, mỗi người một khối. Xoá đủ 30 hàng trước khi hết giờ', help: 'Cần trái/phải: di chuyển · xuống: rơi nhanh · B: xoay · A: thả rơi ngay', buttons: ['A', 'B'] },
  {
    init(s) { s.W = wide(s); s.g = '.'.repeat(s.W * H); s.lines = 0; for (const p of s.players) p.pc = newPiece(zone(s, p)[0] + 2); },
    update(s, dt) {
      const W = s.W;
      for (const p of s.players) {
        if (!p.pc) {
          const pc = newPiece(zone(s, p)[0] + 2);
          if (fits(s.g, W, pc.c, pc.x, 0, s.players.filter(q => q.pc).map(q => q.pc))) p.pc = pc;
          else if (fits(s.g, W, pc.c, pc.x, 0)) continue; // vướng khối của bạn: chờ
          else { s.g = '.'.repeat(W * 6) + s.g.slice(W * 6); continue; } // giếng tràn: xoá 6 hàng trên, chơi tiếp
        }
        const others = s.players.filter(q => q !== p && q.pc).map(q => q.pc);
        if (control(p, s.g, W, p.pc, dt, Math.max(0.15, 0.7 - s.lines * 0.012), others)) {
          const r = lock(s.g, W, p.pc); s.g = r.g; s.lines += r.cleared; p.pc = null;
          if (r.cleared) for (const q of s.players) if (q.pc) q.pc.y = Math.max(-1, q.pc.y);
        }
      }
      for (const p of s.players) p.score = s.lines;
      if (s.lines >= 30) K.finish(s, s.players.map(p => p.id), 'Cả đội xoá đủ 30 hàng!');
      else if (s.t >= 150) K.finish(s, [], `Hết giờ, mới xoá ${s.lines}/30 hàng`);
    },
    bot(s, p) { const [x0, x1] = zone(s, p); return botInput(p, s.g, s.W, p.pc, x0, x1); },
    val: () => '',
    extraHud: s => `Cả đội ${s.lines}/30 hàng · ⏱ ${K.left(s, 150)}`,
    draw(ctx, s) {
      const cs = Math.min(340 / s.W, 330 / H);
      drawWell(ctx, s.g, s.W, s.players.map(p => ({ pc: p.pc, color: p.color })), (360 - s.W * cs) / 2, 20, cs);
    },
  },
);

export default [blockRace, superBlocks];
