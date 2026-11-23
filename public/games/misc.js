// Bi-a, đào vàng, lăn trứng, mê cung sương mù, lùa vịt, bắt chó.
import * as K from './kit.js';
const { rand, randi, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;

// ---------- Bi-a loạn ----------
const TW = 360, TH = 240, BR = 9, POCKETS = [[0, 0], [TW / 2, 0], [TW, 0], [0, TH], [TW / 2, TH], [TW, TH]];
const freeSpot = s => { for (;;) { const b = { x: rand(30, TW - 30), y: rand(30, TH - 30) }; if (s.balls.every(o => Math.hypot(o.x - b.x, o.y - b.y) > 22)) return b; } };
export const poolFrenzy = K.simple(
  { id: 'pool', name: 'Bi-a Loạn', desc: 'Mỗi người một bi màu, đánh bi đen xuống lỗ để ghi điểm, đừng để bi của mình rơi xuống', help: 'Cần: ngắm · giữ B: lấy lực, thả để đánh', buttons: ['B'] },
  {
    fw: TW, fh: TH,
    init(s) {
      s.balls = [];
      s.players.forEach((p, i) => { s.balls.push({ x: 50 + (i % 2) * 260, y: 60 + Math.floor(i / 2) * 120, vx: 0, vy: 0, o: p.id, last: p.id }); Object.assign(p, { aim: i % 2 ? Math.PI : 0, pow: 0, back: 0 }); });
      for (let k = 0; k < 6; k++) s.balls.push({ ...freeSpot(s), vx: 0, vy: 0, o: 0, last: 0 });
    },
    update(s, dt) {
      for (const p of s.players) {
        const b = s.balls.find(b => b.o === p.id);
        if (Math.hypot(p.in.dx, p.in.dy) > 0.3) p.aim = Math.atan2(p.in.dy, p.in.dx);
        if (!b) { if ((p.back -= dt) <= 0) s.balls.push({ ...freeSpot(s), vx: 0, vy: 0, o: p.id, last: p.id }); continue; }
        if (p.in.b) p.pow = Math.min(1, p.pow + dt);
        else if (p.pow > 0) { if (Math.hypot(b.vx, b.vy) < 25) { const v = 90 + p.pow * 430; b.vx = Math.cos(p.aim) * v; b.vy = Math.sin(p.aim) * v; } p.pow = 0; }
      }
      const k = Math.exp(-0.9 * dt);
      for (const b of s.balls) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= k; b.vy *= k;
        if (b.x < BR || b.x > TW - BR) { b.vx *= -0.9; b.x = clamp(b.x, BR, TW - BR); }
        if (b.y < BR || b.y > TH - BR) { b.vy *= -0.9; b.y = clamp(b.y, BR, TH - BR); }
      }
      for (let i = 0; i < s.balls.length; i++) for (let j = i + 1; j < s.balls.length; j++) {
        const a = s.balls[i], c = s.balls[j];
        let nx = c.x - a.x, ny = c.y - a.y; const d = Math.hypot(nx, ny) || 0.01;
        if (d >= BR * 2) continue;
        nx /= d; ny /= d; const o = (BR * 2 - d) / 2;
        a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
        const rel = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
        if (rel <= 0) continue;
        a.vx -= rel * nx; a.vy -= rel * ny; c.vx += rel * nx; c.vy += rel * ny;
        if (!c.o) c.last = a.last; if (!a.o) a.last = c.last;
      }
      s.balls = s.balls.filter(b => {
        if (!POCKETS.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 16)) return true;
        const owner = K.byId(s, b.o), hitter = K.byId(s, b.last);
        if (owner) { owner.score = Math.max(0, owner.score - 1); owner.back = 1; } else if (hitter) hitter.score++;
        return false;
      });
      while (s.balls.filter(b => !b.o).length < 4) s.balls.push({ ...freeSpot(s), vx: 0, vy: 0, o: 0, last: 0 });
      K.timeUp(s, 60, p => p.score);
    },
    bot(s, p) {
      const me = s.balls.find(b => b.o === p.id);
      if (!me) return {};
      if (p.pow > 0) return { b: p.pow < p.want };
      if (Math.hypot(me.vx, me.vy) > 25 || Math.random() > 0.05) return {};
      let best = null;
      for (const b of s.balls.filter(b => !b.o)) for (const [px, py] of POCKETS) {
        const dx = px - b.x, dy = py - b.y, d = Math.hypot(dx, dy);
        const gx = b.x - (dx / d) * BR * 2, gy = b.y - (dy / d) * BR * 2, ad = Math.hypot(gx - me.x, gy - me.y);
        const cut = ((gx - me.x) * dx + (gy - me.y) * dy) / (ad * d);
        const sc = cut - (d + ad) / 600;
        if (!best || sc > best.sc) best = { sc, a: Math.atan2(gy - me.y, gx - me.x), dist: ad + d };
      }
      if (!best) return {};
      p.want = clamp(best.dist / 450 + rand(-0.08, 0.15), 0.15, 1);
      const a = best.a + rand(-0.06, 0.06);
      return { dx: Math.cos(a), dy: Math.sin(a), b: true };
    },
    extraHud: s => `⏱ ${K.left(s, 60)}`,
    bg: '#3e2723',
    draw(ctx, s, me) {
      rect(ctx, 0, 0, TW, TH, '#2e7d32');
      for (const [x, y] of POCKETS) disc(ctx, x, y, 15, '#111');
      for (const b of s.balls) { const o = K.byId(s, b.o); disc(ctx, b.x, b.y, BR, o ? o.color : '#212121'); if (o) disc(ctx, b.x - 3, b.y - 3, 2.5, '#fff8'); }
      for (const p of s.players) {
        const b = s.balls.find(b => b.o === p.id);
        if (!b) continue;
        const len = 20 + p.pow * 50;
        line(ctx, b.x - Math.cos(p.aim) * 14, b.y - Math.sin(p.aim) * 14, b.x - Math.cos(p.aim) * (14 + len), b.y - Math.sin(p.aim) * (14 + len), p.id === me ? '#fff' : '#d7ccc8aa', 3);
        if (p.id === me) ring(ctx, b.x, b.y, 13, '#fff', 1.5);
      }
    },
  },
);

// ---------- Đào vàng ----------
const RAIL = 40, KINDS = [{ e: '🪙', pts: 2, w: 0.4 }, { e: '🥇', pts: 5, w: 1.6 }, { e: '💎', pts: 8, w: 0.3 }, { e: '🪨', pts: 1, w: 2.5 }];
const newItem = () => ({ ...pick([KINDS[0], KINDS[0], KINDS[1], KINDS[2], KINDS[3], KINDS[3]]), x: rand(20, F - 20), y: rand(130, F - 20) });
export const goldRush = K.simple(
  { id: 'goldrush', name: 'Đào Vàng', desc: 'Thả móc câu vàng và đá quý, được cướp đồ từ móc của người khác. Hết giờ nhiều điểm nhất thắng', help: 'Cần trái/phải: chạy dọc thanh ray · B: thả móc', buttons: ['B'] },
  {
    init(s) { s.items = Array.from({ length: 12 }, newItem); s.players.forEach((p, i) => Object.assign(p, { x: 50 + i * 85, hy: RAIL, hs: 0, item: null })); },
    update(s, dt) {
      for (const p of s.players) {
        if (p.hs === 0) { p.x = clamp(p.x + p.in.dx * 130 * dt, 14, F - 14); if (p.tap.b) p.hs = 1; continue; }
        if (p.hs === 1) {
          p.hy += 230 * dt;
          const it = s.items.find(it => Math.abs(it.x - p.x) < 16 && Math.abs(it.y - p.hy) < 16);
          if (it) { p.item = it; s.items.splice(s.items.indexOf(it), 1); p.hs = 2; }
          const q = s.players.find(q => q !== p && q.hs === 2 && q.item && Math.abs(q.x - p.x) < 14 && Math.abs(q.hy - p.hy) < 16);
          if (q) { p.item = q.item; q.item = null; p.hs = 2; }
          if (p.hy > F - 10) p.hs = 2;
        } else {
          p.hy -= (230 / (1 + (p.item?.w ?? 0))) * dt;
          if (p.item) { p.item.x = p.x; p.item.y = p.hy + 14; }
          if (p.hy <= RAIL) { p.hy = RAIL; p.hs = 0; if (p.item) { p.score += p.item.pts; p.item = null; s.items.push(newItem()); } }
        }
      }
      K.timeUp(s, 60, p => p.score);
    },
    bot(s, p) {
      if (p.hs) return {};
      if (!p.tg || !s.items.includes(p.tg)) p.tg = s.items.reduce((a, b) => (b.pts / (1 + b.w) - Math.abs(b.x - p.x) / 300 > a.pts / (1 + a.w) - Math.abs(a.x - p.x) / 300 ? b : a));
      const dx = p.tg.x - p.x;
      return Math.abs(dx) < 6 ? { b: K.press(p, 'b', true) } : { dx: clamp(dx / 15, -1, 1) };
    },
    extraHud: s => `⏱ ${K.left(s, 60)}`,
    bg: '#4e342e',
    draw(ctx, s, me) {
      rect(ctx, 0, 0, F, RAIL + 8, '#81d4fa'); rect(ctx, 0, RAIL - 2, F, 4, '#555');
      rect(ctx, 0, RAIL + 8, F, F, '#795548');
      for (const it of s.items) text(ctx, it.e, it.x, it.y, 22);
      for (const p of s.players) {
        line(ctx, p.x, RAIL, p.x, p.hy, '#ddd', 1.5); text(ctx, '⚓', p.x, p.hy + 4, 14);
        if (p.item) text(ctx, p.item.e, p.item.x, p.item.y, 22);
        K.char(ctx, { ...p, y: RAIL - 12, z: 0, fy: 1, fx: 0, stun: 0, punch: 0 }, me, 11);
      }
    },
  },
);

// ---------- Lăn trứng ----------
const NEST = [[34, 34], [F - 34, F - 34], [34, F - 34], [F - 34, 34]];
const newEgg = (o) => ({ x: F / 2 + rand(-20, 20), y: F / 2 + rand(-20, 20), vx: 0, vy: 0, o });
export const eggRoll = K.make(
  { id: 'eggroll', name: 'Lăn Trứng', desc: 'Đẩy quả trứng màu của mình về tổ ở góc sân, đẩy trứng người khác đi chỗ khác', help: 'Cần: chạy, chạm vào trứng để đẩy', buttons: [] },
  {
    jump: false, speed: 125,
    pos: i => ({ x: NEST[i][0], y: NEST[i][1] }),
    init: s => { s.eggs = s.players.map(p => newEgg(p.id)); },
    update(s, dt, a) {
      for (const e of s.eggs) {
        for (const p of a) {
          const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
          if (d < 26 && d > 0) { e.vx += (dx / d) * 260 * dt * 8; e.vy += (dy / d) * 260 * dt * 8; e.x = p.x + (dx / d) * 26; e.y = p.y + (dy / d) * 26; }
        }
        const sp = Math.hypot(e.vx, e.vy); if (sp > 220) { e.vx *= 220 / sp; e.vy *= 220 / sp; }
        const k = Math.exp(-2.5 * dt); e.vx *= k; e.vy *= k;
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < 12 || e.x > F - 12) { e.vx *= -0.6; e.x = clamp(e.x, 12, F - 12); }
        if (e.y < 12 || e.y > F - 12) { e.vy *= -0.6; e.y = clamp(e.y, 12, F - 12); }
      }
      s.eggs = s.eggs.map(e => {
        const i = s.players.findIndex(p => p.id === e.o);
        if (Math.hypot(e.x - NEST[i][0], e.y - NEST[i][1]) < 28) { s.players[i].score++; return newEgg(e.o); }
        return e;
      });
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const i = s.players.indexOf(p), e = s.eggs.find(e => e.o === p.id), [nx, ny] = NEST[i];
      const dx = nx - e.x, dy = ny - e.y, d = Math.hypot(dx, dy) || 1;
      const bx = e.x - (dx / d) * 24, by = e.y - (dy / d) * 24;
      if (Math.hypot(bx - p.x, by - p.y) > 10) {
        const ahead = (e.x - p.x) * dx + (e.y - p.y) * dy < 0;
        return ahead && K.dist(p, e) < 40 ? K.go(p, bx + (dy / d) * 30, by - (dx / d) * 30) : K.go(p, bx, by);
      }
      return K.go(p, nx, ny);
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#9ccc65');
      s.players.forEach((p, i) => { disc(ctx, NEST[i][0], NEST[i][1], 28, '#8d6e63'); ring(ctx, NEST[i][0], NEST[i][1], 28, p.color, 3); });
    },
    under(ctx, s) { for (const e of s.eggs) { ctx.fillStyle = '#fffde7'; ctx.beginPath(); ctx.ellipse(e.x, e.y, 10, 13, 0, 0, K.TAU); ctx.fill(); ring(ctx, e.x, e.y, 9, K.byId(s, e.o).color, 3); } },
  },
);

// ---------- Mê cung sương mù ----------
const MN = 9, MC = F / MN;
function maze() {
  // mỗi ô: bit 1 = tường phải, 2 = tường dưới
  const w = Array(MN * MN).fill(3), seen = new Set([0]), st = [0];
  while (st.length) {
    const c = st[st.length - 1], x = c % MN, y = Math.floor(c / MN);
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < MN && b < MN && !seen.has(b * MN + a));
    if (!nb.length) { st.pop(); continue; }
    const [a, b] = pick(nb), n = b * MN + a;
    if (a > x) w[c] &= ~1; else if (a < x) w[n] &= ~1; else if (b > y) w[c] &= ~2; else w[n] &= ~2;
    seen.add(n); st.push(n);
  }
  for (let k = 0; k < 10; k++) { const c = randi(0, MN * MN - 1); if (c % MN < MN - 1) w[c] &= ~1; } // thêm vài lối tắt
  return w;
}
const open = (w, x, y, dx, dy) => {
  const nx = x + dx, ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= MN || ny >= MN) return false;
  if (dx === 1) return !(w[y * MN + x] & 1);
  if (dx === -1) return !(w[ny * MN + nx] & 1);
  if (dy === 1) return !(w[y * MN + x] & 2);
  return !(w[ny * MN + nx] & 2);
};
const MCORN = [[0, 0], [MN - 1, MN - 1], [0, MN - 1], [MN - 1, 0]];
export const foggyMaze = K.simple(
  { id: 'maze', name: 'Mê Cung Sương Mù', desc: 'Tìm ngôi sao giữa mê cung đầy sương, chỉ thấy được quanh mình. Ai tới trước thắng ván', help: 'Cần: đi trong mê cung', buttons: [] },
  {
    init(s) { s.w = maze(); s.star = [4, 4]; s.players.forEach((p, i) => Object.assign(p, { cx: MCORN[i][0], cy: MCORN[i][1], mt: 0 })); },
    update(s, dt) {
      for (const p of s.players) {
        p.mt -= dt;
        if (p.mt > 0) continue;
        const { dx, dy } = p.in;
        let d = null;
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 0.5) d = [Math.sign(dx), 0]; else if (Math.abs(dy) > 0.5) d = [0, Math.sign(dy)];
        if (d && open(s.w, p.cx, p.cy, ...d)) { p.cx += d[0]; p.cy += d[1]; p.mt = 0.17; p.fx = d[0]; p.fy = d[1]; }
        if (p.cx === s.star[0] && p.cy === s.star[1]) return K.finish(s, [p.id]);
      }
      K.timeUp(s, 90, p => -Math.hypot(p.cx - 4, p.cy - 4));
    },
    bot(s, p) {
      if (p.mt > -0.1 - Math.random() * 0.2) return {};
      const prev = new Map([[p.cy * MN + p.cx, -1]]), q = [[p.cx, p.cy]];
      while (q.length) {
        const [x, y] = q.shift();
        if (x === s.star[0] && y === s.star[1]) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (y + dy) * MN + x + dx; if (open(s.w, x, y, dx, dy) && !prev.has(k)) { prev.set(k, y * MN + x); q.push([x + dx, y + dy]); } }
      }
      let k = s.star[1] * MN + s.star[0];
      while (prev.get(k) !== undefined && prev.get(k) !== p.cy * MN + p.cx && prev.get(k) !== -1) k = prev.get(k);
      return Math.random() < 0.15 ? { dx: rand(-1, 1) } : { dx: (k % MN) - p.cx, dy: Math.floor(k / MN) - p.cy };
    },
    val: p => p.wins,
    bg: '#000',
    draw(ctx, s, me) {
      const mine = K.byId(s, me);
      rect(ctx, 0, 0, F, F, '#1b5e20');
      for (let i = 0; i < MN * MN; i++) {
        const x = i % MN, y = Math.floor(i / MN);
        if (s.w[i] & 1) rect(ctx, (x + 1) * MC - 2, y * MC, 4, MC + 2, '#e8f5e9');
        if (s.w[i] & 2) rect(ctx, x * MC, (y + 1) * MC - 2, MC + 2, 4, '#e8f5e9');
      }
      rect(ctx, 0, 0, F, 2, '#e8f5e9'); rect(ctx, 0, 0, 2, F, '#e8f5e9');
      text(ctx, '⭐', (s.star[0] + 0.5) * MC, (s.star[1] + 0.5) * MC, 22);
      for (const p of s.players) K.char(ctx, { ...p, x: (p.cx + 0.5) * MC, y: (p.cy + 0.5) * MC, z: 0, stun: 0, punch: 0 }, me, 11);
      if (mine && s.phase === 'play') {
        // sương mù: chỉ chừa vòng sáng quanh mình
        ctx.save(); ctx.beginPath(); ctx.rect(-50, -50, F + 100, F + 100);
        ctx.arc((mine.cx + 0.5) * MC, (mine.cy + 0.5) * MC, MC * 1.7, 0, K.TAU, true);
        ctx.fillStyle = '#0d0d0dee'; ctx.fill('evenodd'); ctx.restore();
      }
    },
  },
);

// ---------- Lùa vịt (cùng phe) ----------
const PEN = { x: 130, y: 16, w: 100, h: 60 };
const inPen = d => d.x > PEN.x && d.x < PEN.x + PEN.w && d.y > PEN.y && d.y < PEN.y + PEN.h;
export const duckHerding = K.make(
  { id: 'ducks', name: 'Lùa Vịt', desc: 'Cả nhóm cùng lùa vịt vào chuồng. Đi chậm thôi kẻo vịt hoảng chạy tán loạn. 22 điểm được 3 sao', help: 'Cần: đẩy nhẹ để đi chậm, đẩy mạnh để chạy', buttons: [] },
  {
    jump: false, speed: 140,
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * Math.min(60, 320 / n), y: 330 }),
    init: s => { s.ducks = Array.from({ length: 14 }, () => ({ x: rand(30, F - 30), y: rand(130, F - 40), vx: 0, vy: 0, pen: false })); s.pts = 0; },
    update(s, dt, a) {
      for (const d of s.ducks) {
        if (d.pen) continue;
        let fx = 0, fy = 0;
        for (const p of a) {
          const fast = Math.hypot(p.in.dx, p.in.dy) > 0.7, r = fast ? 95 : 60, dist = Math.hypot(d.x - p.x, d.y - p.y);
          if (dist < r && dist > 0) { const k = (fast ? 160 : 70) * (1 - dist / r); fx += ((d.x - p.x) / dist) * k + (fast ? rand(-80, 80) : 0); fy += ((d.y - p.y) / dist) * k + (fast ? rand(-80, 80) : 0); }
        }
        d.vx += (fx - d.vx) * Math.min(1, dt * 4); d.vy += (fy - d.vy) * Math.min(1, dt * 4);
        d.x = clamp(d.x + d.vx * dt, 8, F - 8); d.y = clamp(d.y + d.vy * dt, 8, F - 8);
        // tường chuồng hai bên và phía trên: chỉ vào được từ cửa dưới
        if (d.y < PEN.y + PEN.h && d.y > PEN.y - 8 && Math.abs(d.x - PEN.x) < 6) d.x = d.x < PEN.x ? PEN.x - 6 : PEN.x + 6;
        if (d.y < PEN.y + PEN.h && d.y > PEN.y - 8 && Math.abs(d.x - PEN.x - PEN.w) < 6) d.x = d.x < PEN.x + PEN.w ? PEN.x + PEN.w - 6 : PEN.x + PEN.w + 6;
        if (inPen(d)) { d.pen = true; s.pts += 2; }
      }
      for (const p of s.players) p.score = s.pts;
      const stars = s.pts >= 22 ? 3 : s.pts >= 16 ? 2 : s.pts >= 10 ? 1 : 0;
      if (s.t >= 60 || s.ducks.every(d => d.pen)) K.finish(s, stars ? s.players.map(p => p.id) : [], `${'⭐'.repeat(stars) || 'Chưa được sao nào'} · ${s.pts} điểm`);
    },
    end: () => {},
    val: () => '',
    extraHud: s => `${s.pts} điểm · ⏱ ${K.left(s, 60)}`,
    bot(s, p) {
      const free = s.ducks.filter(d => !d.pen);
      const d = K.nearest(p, free);
      if (!d) return {};
      const gx = PEN.x + PEN.w / 2, gy = PEN.y + PEN.h + 10, dx = d.x - gx, dy = d.y - gy, l = Math.hypot(dx, dy) || 1;
      const bx = d.x + (dx / l) * 40, by = d.y + (dy / l) * 40;
      const g = K.go(p, bx, by);
      const far = Math.hypot(bx - p.x, by - p.y) > 30;
      return { dx: (g.dx || 0) * (far ? 0.95 : 0.5), dy: (g.dy || 0) * (far ? 0.95 : 0.5) };
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#8bc34a');
      rect(ctx, PEN.x, PEN.y, PEN.w, PEN.h, '#a1887f88');
      rect(ctx, PEN.x - 3, PEN.y - 3, 6, PEN.h + 3, '#5d4037'); rect(ctx, PEN.x + PEN.w - 3, PEN.y - 3, 6, PEN.h + 3, '#5d4037'); rect(ctx, PEN.x - 3, PEN.y - 3, PEN.w + 6, 6, '#5d4037');
    },
    under(ctx, s) { for (const d of s.ducks) text(ctx, '🦆', d.x, d.y, 18); },
  },
);

// ---------- Bắt chó ----------
const BUSH = [[80, 90], [280, 100], [90, 270], [270, 260], [180, 180]].map(([x, y]) => ({ x, y }));
const dogOf = s => s.players[(s.round - 1) % s.players.length];
const hidden = (s, p) => p === dogOf(s) && BUSH.some(b => K.dist(b, p) < 26);
export const dogSnatchers = K.make(
  { id: 'dog', name: 'Bắt Chó', desc: 'Một người làm chó, những người khác đạp xe quăng xích bắt. Chó trụ được 60 giây là thắng', help: 'Xe: cần lái (trượt khi vào cua), B quăng xích · Chó: cần chạy, trốn vào bụi, bấm liên tục B để thoát xích', min: 2, buttons: ['B'] },
  {
    jump: false, noWalk: true, noSeparate: true,
    pos: (i, n) => ({ x: [F / 2, 40, F - 40, 40][i], y: [F / 2, 40, F - 40, F - 40][i], h: 0, sp: 0, cd: 0 }),
    init(s) {
      s.chains = []; s.caught = 0; s.mash = 0;
      const d = dogOf(s); d.x = F / 2; d.y = F / 2;
      s.players.filter(p => p !== d).forEach((p, i) => { p.x = [40, F - 40, 40][i]; p.y = [40, F - 40, F - 40][i]; p.h = Math.atan2(F / 2 - p.y, F / 2 - p.x); });
    },
    move(s, p, dt) {
      const d = dogOf(s);
      if (p === d) {
        if (s.caught > 0) { if (p.tap.b && ++s.mash >= 8) { s.caught = 0; s.mash = 0; p.inv = 1.5; } return; }
        K.walk(p, dt, 135, 10, 10, F - 10, F - 10);
        return;
      }
      if (Math.hypot(p.in.dx, p.in.dy) > 0.3) { let a = Math.atan2(p.in.dy, p.in.dx) - p.h; a = Math.atan2(Math.sin(a), Math.cos(a)); p.h += clamp(a, -3 * dt, 3 * dt); }
      p.vx += (Math.cos(p.h) * 125 - p.vx) * Math.min(1, dt * 2.2); p.vy += (Math.sin(p.h) * 125 - p.vy) * Math.min(1, dt * 2.2);
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 10 || p.x > F - 10) { p.vx *= -0.5; p.x = clamp(p.x, 10, F - 10); p.h = Math.PI - p.h; }
      if (p.y < 10 || p.y > F - 10) { p.vy *= -0.5; p.y = clamp(p.y, 10, F - 10); p.h = -p.h; }
      p.fx = Math.cos(p.h); p.fy = Math.sin(p.h);
      p.cd -= dt;
      if (p.tap.b && p.cd <= 0) { p.cd = 1.2; s.chains.push({ x: p.x, y: p.y, vx: p.fx * 280, vy: p.fy * 280, t: 0.4 }); }
    },
    update(s, dt) {
      const d = dogOf(s);
      for (const c of s.chains) {
        c.t -= dt; c.x += c.vx * dt; c.y += c.vy * dt;
        if (s.caught <= 0 && d.inv <= 0 && K.dist(c, d) < 18) { s.caught = 3; s.mash = 0; c.t = 0; }
      }
      s.chains = s.chains.filter(c => c.t > 0);
      if (s.caught > 0 && (s.caught -= dt) <= 0) return K.finish(s, s.players.filter(p => p !== d).map(p => p.id), 'Bắt được chó rồi!');
      if (s.t >= 60) K.finish(s, [d.id], 'Chó thoát được!');
    },
    end: () => {},
    val: p => p.wins,
    extraHud: s => `🐕 ${dogOf(s).name}${s.caught > 0 ? ` bị xích! (${s.mash}/8)` : ''} · ⏱ ${K.left(s, 60)}`,
    bot(s, p) {
      const d = dogOf(s);
      if (p === d) {
        if (s.caught > 0) return { b: K.press(p, 'b', true) };
        const b = K.nearest(p, K.others(s, p));
        const bush = K.nearest(p, BUSH);
        if (b && K.dist(p, b) < 90) return K.flee(p, b.x, b.y);
        return K.go(p, bush.x, bush.y);
      }
      const dd = K.dist(p, d), aim = ((d.x - p.x) * p.fx + (d.y - p.y) * p.fy) / (dd || 1);
      return K.go(p, d.x, d.y, { b: K.press(p, 'b', dd < 100 && aim > 0.9 && s.caught <= 0) });
    },
    floor(ctx) { rect(ctx, 0, 0, F, F, '#aed581'); },
    over(ctx, s, me) {
      for (const c of s.chains) text(ctx, '⛓', c.x, c.y, 14);
      for (const b of BUSH) disc(ctx, b.x, b.y, 28, '#33691ecc');
      const d = dogOf(s);
      if (s.caught > 0) text(ctx, '⛓', d.x, d.y, 26);
    },
    drawChar(ctx, p, me, s) {
      const d = dogOf(s);
      if (p === d) {
        if (hidden(s, p) && p.id !== me) return;
        ctx.globalAlpha = hidden(s, p) ? 0.5 : 1;
        text(ctx, '🐕', p.x, p.y, 24); if (p.id === me) ring(ctx, p.x, p.y, 16, '#fff', 1.5); text(ctx, p.name, p.x, p.y - 20, 9);
        ctx.globalAlpha = 1;
        return;
      }
      text(ctx, '🚲', p.x, p.y, 22); ring(ctx, p.x, p.y, 14, p.color, 2.5); if (p.id === me) ring(ctx, p.x, p.y, 17, '#fff', 1.5); text(ctx, p.name, p.x, p.y - 20, 9);
    },
  },
);

export default [poolFrenzy, goldRush, eggRoll, foggyMaze, duckHerding, dogSnatchers];
