// Nhóm game đặt bom trên sân lưới có cột.
import * as K from './kit.js';
const { rand, randi, pick, clamp, disc, ring, rect, text } = K;
const N = 9, C = 40, F = N * C;
const cellOf = (x, y) => [clamp(Math.floor(x / C), 0, N - 1), clamp(Math.floor(y / C), 0, N - 1)];
const mid = c => (c + 0.5) * C;
const pillar = (x, y) => x % 2 === 1 && y % 2 === 1;
const solid = (s, x, y) => x < 0 || y < 0 || x >= N || y >= N || pillar(x, y) || !!s.crates?.[y * N + x];
function blocked(s, x, y, r = 11) {
  for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { const cx = Math.floor((x + dx) / C), cy = Math.floor((y + dy) / C); if (solid(s, cx, cy)) return true; }
  return false;
}
// bị góc cột chặn thì tự trượt vào giữa làn còn trống phía trước, không kẹt khi cần lệch vài px
function slide(s, p, ax, v, dt, r = 11) {
  const bx = ax === 'x' ? 'y' : 'x', dir = Math.sign(v), step = Math.abs(v) * dt;
  const ahead = Math.floor((p[ax] + dir * (r + 1)) / C);
  let best = null;
  for (const c of new Set([Math.floor((p[bx] - r) / C), Math.floor((p[bx] + r) / C)])) {
    const free = ax === 'x' ? !solid(s, ahead, c) : !solid(s, c, ahead);
    if (free && (best === null || Math.abs(mid(c) - p[bx]) < Math.abs(mid(best) - p[bx]))) best = c;
  }
  if (best === null) return;
  const d = mid(best) - p[bx], n = p[bx] + Math.sign(d) * Math.min(step, Math.abs(d));
  if (ax === 'x' ? !blocked(s, p.x, n, r) : !blocked(s, n, p.y, r)) p[bx] = n;
}
function gridWalk(s, p, dt, speed) {
  const vx = p.in.dx * speed + p.kx, vy = p.in.dy * speed + p.ky;
  const nx = p.x + vx * dt;
  if (!blocked(s, nx, p.y)) p.x = nx; else if (Math.abs(p.in.dx) > 0.3) slide(s, p, 'x', vx, dt);
  const ny = p.y + vy * dt; // tính sau bước x, vì slide có thể đã đổi p.y
  if (!blocked(s, p.x, ny)) p.y = ny; else if (Math.abs(p.in.dy) > 0.3) slide(s, p, 'y', vy, dt);
  const k = Math.exp(-6 * dt); p.kx *= k; p.ky *= k;
}
export const _test = { gridWalk };
// ô bị lửa của một quả bom quét qua
function blast(s, b) {
  const out = [[b.cx, b.cy]];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= b.r; k++) {
    const x = b.cx + dx * k, y = b.cy + dy * k;
    if (x < 0 || y < 0 || x >= N || y >= N || pillar(x, y)) break;
    out.push([x, y]);
    if (s.crates?.[y * N + x]) break;
  }
  return out;
}
function tickBombs(s, dt, onCell) {
  for (const b of s.bombs) if ((b.t -= dt) <= 0) {
    const cells = blast(s, b);
    s.flames.push({ cells, t: 0.45, o: b.o, hit: [] });
    for (const [x, y] of cells) { if (s.crates) s.crates[y * N + x] = 0; for (const o of s.bombs) if (o.cx === x && o.cy === y && o.t > 0.05) o.t = 0.05; }
  }
  s.bombs = s.bombs.filter(b => b.t > 0);
  for (const f of s.flames) { f.t -= dt; for (const [x, y] of f.cells) onCell(f, x, y); }
  s.flames = s.flames.filter(f => f.t > 0);
}
const inFlame = (f, p) => { const [x, y] = cellOf(p.x, p.y); return f.cells.some(([a, b]) => a === x && b === y); };
function drop(s, p, range = 2) {
  const [cx, cy] = cellOf(p.x, p.y);
  if (s.bombs.filter(b => b.o === p.id).length >= 2 || s.bombs.some(b => b.cx === cx && b.cy === cy)) return;
  s.bombs.push({ cx, cy, t: 2, o: p.id, r: range });
}
// ---------- máy chơi: tìm đường BFS trên lưới ----------
function danger(s) {
  const d = new Set();
  for (const b of s.bombs) for (const [x, y] of blast(s, b)) d.add(y * N + x);
  for (const f of s.flames) for (const [x, y] of f.cells) d.add(y * N + x);
  return d;
}
function bfs(s, from, goal) { // goal(x,y) -> bool; trả về ô đầu tiên trên đường đi
  const [sx, sy] = from, prev = new Map([[sy * N + sx, -1]]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    if (goal(x, y)) {
      let k = y * N + x;
      while (prev.get(k) !== -1 && prev.get(prev.get(k)) !== -1) k = prev.get(k);
      return [k % N, Math.floor(k / N)];
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = ny * N + nx;
      if (!solid(s, nx, ny) && !prev.has(k)) { prev.set(k, y * N + x); q.push([nx, ny]); }
    }
  }
  return null;
}
function botMove(s, p, target, wantBomb) {
  const here = cellOf(p.x, p.y), d = danger(s), hk = here[1] * N + here[0];
  if (d.has(hk)) { const c = bfs(s, here, (x, y) => !d.has(y * N + x)); return c ? K.go(p, mid(c[0]), mid(c[1])) : {}; }
  const goal = target ? cellOf(target.x, target.y) : null;
  const near = goal && Math.abs(goal[0] - here[0]) + Math.abs(goal[1] - here[1]) <= 1;
  if (near && wantBomb) return { b: K.press(p, 'b', true) };
  if (!goal) return {};
  const c = bfs(s, here, (x, y) => x === goal[0] && y === goal[1]);
  if (!c || d.has(c[1] * N + c[0])) return {};
  return K.go(p, mid(c[0]), mid(c[1]));
}
const CORN = [[0, 0], [N - 1, N - 1], [0, N - 1], [N - 1, 0]];
function drawGrid(ctx, s) {
  rect(ctx, 0, 0, F, F, '#7cb342');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (pillar(x, y)) rect(ctx, x * C + 2, y * C + 2, C - 4, C - 4, '#546e7a');
    else if (s.crates?.[y * N + x]) { rect(ctx, x * C + 4, y * C + 4, C - 8, C - 8, '#a1887f'); rect(ctx, x * C + 8, y * C + 8, C - 16, C - 16, '#8d6e63'); }
  }
  for (const b of s.bombs) { disc(ctx, mid(b.cx), mid(b.cy), 12 + Math.sin(b.t * 20) * 1.5, '#212121'); disc(ctx, mid(b.cx) + 5, mid(b.cy) - 8, 3, b.t % 0.3 < 0.15 ? '#ff5722' : '#ffc107'); }
}
const drawFlames = (ctx, s) => { for (const f of s.flames) for (const [x, y] of f.cells) rect(ctx, x * C + 3, y * C + 3, C - 6, C - 6, '#ff9800cc'); };
const base = {
  fw: F, fh: F, jump: false, noWalk: true,
  pos: i => ({ x: mid(CORN[i][0]), y: mid(CORN[i][1]) }),
  floor: drawGrid, over: drawFlames,
};

// ---------- Bom bong bóng ----------
export const bombFrenzy = K.make(
  { id: 'bombfrenzy', name: 'Bom Bong Bóng', desc: 'Đặt bom hoặc chạm vào bong bóng để làm vỡ ghi điểm. Dính lửa bom là choáng và mất điểm', help: 'Cần: chạy, chạm bong bóng để làm vỡ · B: đặt bom', min: 1, buttons: ['B'] },
  {
    ...base,
    init: s => { s.bombs = []; s.flames = []; s.bubbles = []; },
    move(s, p, dt) { gridWalk(s, p, dt, 120); if (p.tap.b) drop(s, p); },
    update(s, dt, a) {
      while (s.bubbles.length < 8) {
        const x = randi(0, N - 1), y = randi(0, N - 1);
        if (!pillar(x, y) && !s.bubbles.some(b => b.x === x && b.y === y)) s.bubbles.push({ x, y });
      }
      for (const p of a) { const [x, y] = cellOf(p.x, p.y); const i = s.bubbles.findIndex(b => b.x === x && b.y === y); if (i >= 0) { s.bubbles.splice(i, 1); p.score++; } }
      tickBombs(s, dt, (f, x, y) => {
        const i = s.bubbles.findIndex(b => b.x === x && b.y === y);
        if (i >= 0) { s.bubbles.splice(i, 1); K.byId(s, f.o).score++; }
      });
      for (const f of s.flames) for (const p of a) if (!f.hit.includes(p.id) && p.inv <= 0 && inFlame(f, p)) { f.hit.push(p.id); p.stun = 1.5; p.inv = 2.5; p.score = Math.max(0, p.score - 2); }
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const t = K.nearest(p, s.bubbles.map(b => ({ x: mid(b.x), y: mid(b.y) })));
      return botMove(s, p, t, Math.random() < 0.02);
    },
    under(ctx, s) { for (const b of s.bubbles) { disc(ctx, mid(b.x), mid(b.y), 13, '#81d4fa99'); ring(ctx, mid(b.x), mid(b.y), 13, '#e1f5fe', 2); } },
  },
);

// ---------- Diệt trùm (cùng phe) ----------
export const bossBlast = K.make(
  { id: 'bossblast', name: 'Diệt Trùm', desc: 'Cả nhóm cùng phe, đặt bom hạ trùm trong 90 giây. Bị trùm bắt thì kẹt trong bong bóng 8 giây, đồng đội chạm vào để cứu sớm', help: 'Cần: chạy, chạm bạn bị kẹt để cứu · B: đặt bom', min: 1, buttons: ['B'] },
  {
    ...base, limit: 90,
    init: s => { s.bombs = []; s.flames = []; s.boss = { x: mid(4), y: mid(4), hp: 10, stomp: 6, tx: mid(4), ty: mid(4), hurt: 0 }; for (const p of s.players) p.trapped = false; },
    move(s, p, dt) {
      if (p.trapped) return;
      gridWalk(s, p, dt, 120);
      if (p.tap.b) drop(s, p);
      for (const q of s.players) if (q.trapped && K.dist(p, q) < 28) { q.trapped = false; q.inv = 2; }
    },
    update(s, dt, a) {
      const b = s.boss;
      b.hurt = Math.max(0, b.hurt - dt);
      const free = a.filter(p => !p.trapped);
      const t = K.nearest(b, free);
      if (t) { const g = K.go(b, t.x, t.y), sp = 32 + (10 - b.hp) * 1.5; b.x = clamp(b.x + (g.dx || 0) * sp * dt, 26, F - 26); b.y = clamp(b.y + (g.dy || 0) * sp * dt, 26, F - 26); }
      if ((b.stomp -= dt) <= 0) { b.stomp = 6; b.wave = 0.4; for (const p of free) if (K.dist(p, b) < 58 && p.inv <= 0) p.trapped = true; }
      b.wave = Math.max(0, (b.wave || 0) - dt);
      for (const p of free) if (K.dist(p, b) < 26 && p.inv <= 0) p.trapped = true;
      for (const p of a) { if (!p.trapped) { p.tt = 0; continue; } if ((p.tt = (p.tt || 0) + dt) > 8) { p.trapped = false; p.inv = 2; } } // bong bóng tự vỡ sau 8 giây
      tickBombs(s, dt, (f, x, y) => { const [bx, by] = cellOf(b.x, b.y); if (!f.hit.includes('boss') && Math.abs(bx - x) + Math.abs(by - y) === 0) { f.hit.push('boss'); b.hp--; b.hurt = 0.3; } });
      for (const p of s.players) p.score = 10 - b.hp;
      const ids = s.players.map(p => p.id);
      if (b.hp <= 0) K.finish(s, ids, 'Cả đội hạ được trùm!');
      else if (s.t >= 90) K.finish(s, [], 'Hết giờ, trùm còn sống!');
    },
    end: () => {},
    val: p => (p.trapped ? `🫧${Math.ceil(8 - (p.tt || 0))}` : ''),
    extraHud: s => `Trùm ${s.boss.hp}/10 · ⏱ ${K.left(s, 90)}`,
    bot(s, p) {
      const stuck = K.nearest(p, s.players.filter(q => q.trapped && q !== p));
      if (stuck && K.dist(p, stuck) < 160 && K.dist(stuck, s.boss) > 40) return K.dist(p, stuck) < 40 ? K.go(p, stuck.x, stuck.y) : botMove(s, p, stuck, false);
      const d = K.dist(p, s.boss);
      if (d < 55 || (s.boss.stomp < 1 && d < 80)) return { ...K.flee(p, s.boss.x, s.boss.y), b: K.press(p, 'b', d < 55) };
      return botMove(s, p, s.boss, d < 90);
    },
    under(ctx, s) {
      const b = s.boss;
      if (b.wave) ring(ctx, b.x, b.y, 75 * (1 - b.wave / 0.4) + 10, '#fff', 3);
      disc(ctx, b.x, b.y, 26, b.hurt ? '#fff' : '#6a1b9a'); text(ctx, '😈', b.x, b.y, 28);
      for (const p of s.players) if (p.trapped) { disc(ctx, p.x, p.y, 18, '#b3e5fc88'); ring(ctx, p.x, p.y, 18, '#e1f5fe', 2); }
    },
  },
);

// ---------- Vua bom ----------
const king = s => s.players[(s.round - 1) % s.players.length];
export const bombKing = K.make(
  { id: 'bombking', name: 'Vua Bom', desc: 'Một người làm Vua khổng lồ, những người còn lại đặt bom vào Vua. Vua trụ hết giờ là thắng', help: 'Người thường: B đặt bom · Vua: B dậm đất, Y lao tới (đâm tường thì choáng)', min: 2, buttons: ['B', 'Y'] },
  {
    ...base,
    pos: (i, n) => ({ x: mid(CORN[i][0]), y: mid(CORN[i][1]), cd: 0, charge: 0 }),
    init(s) {
      s.bombs = []; s.flames = []; s.crates = Array(N * N).fill(0);
      for (let i = 0; i < N * N; i++) { const x = i % N, y = Math.floor(i / N); if (!pillar(x, y) && Math.random() < 0.3 && Math.min(x, N - 1 - x) + Math.min(y, N - 1 - y) > 1) s.crates[i] = 1; }
      const k = king(s); k.x = mid(4); k.y = mid(4); k.lives = 5; s.crates[4 * N + 4] = 0;
      for (const p of s.players) if (p !== k) p.lives = 3;
    },
    move(s, p, dt) {
      const k = king(s);
      p.cd -= dt;
      if (p !== k) { gridWalk(s, p, dt, 120); if (p.tap.b) drop(s, p); return; }
      p.charge -= dt;
      if (p.tap.y && p.cd <= 0) { p.charge = 0.6; p.cd = 2; }
      if (p.charge > 0) {
        const nx = p.x + p.fx * 260 * dt, ny = p.y + p.fy * 260 * dt;
        const [cx, cy] = cellOf(nx + p.fx * 12, ny + p.fy * 12);
        if (s.crates[cy * N + cx]) s.crates[cy * N + cx] = 0;
        if (blocked(s, nx, ny, 12)) { p.charge = 0; p.stun = 1.5; } else { p.x = nx; p.y = ny; }
      } else gridWalk(s, p, dt, 90);
      if (p.tap.b && p.cd <= 0) { p.cd = 1.5; p.wave = 0.3; for (const q of K.others(s, p)) if (K.dist(p, q) < 55) K.hurt(q); }
      p.wave = Math.max(0, (p.wave || 0) - dt);
      for (const q of K.others(s, p)) if (p.charge > 0 && K.dist(p, q) < 30) K.hurt(q);
    },
    update(s, dt, a) {
      const k = king(s);
      tickBombs(s, dt, () => {});
      for (const f of s.flames) for (const p of a) if (!f.hit.includes(p.id) && inFlame(f, p)) { f.hit.push(p.id); if (p === k) K.hurt(p, 1); else p.stun = 1; }
      const others = a.filter(p => p !== k);
      if (!k.alive) K.finish(s, s.players.filter(p => p !== k).map(p => p.id), 'Vua đã bị hạ!');
      else if (!others.length || s.t >= 60) K.finish(s, [k.id], 'Vua trụ vững!');
    },
    end: () => {},
    val: K.hearts,
    extraHud: s => `👑 ${king(s).name} · ⏱ ${K.left(s, 60)}`,
    bot(s, p) {
      const k = king(s);
      if (p === k) {
        const q = K.nearest(p, K.others(s, p));
        if (!q) return {};
        const d = K.dist(p, q);
        return { ...botMove(s, p, q, false), b: K.press(p, 'b', d < 50), y: K.press(p, 'y', d < 110 && Math.random() < 0.05) };
      }
      return K.dist(p, k) < 45 ? { ...K.flee(p, k.x, k.y) } : botMove(s, p, k, Math.random() < 0.5);
    },
    drawChar(ctx, p, me, s) {
      const k = king(s);
      K.char(ctx, p, me, p === k ? 20 : 13);
      if (p === k) { text(ctx, '👑', p.x, p.y - 30, 16); if (p.wave) ring(ctx, p.x, p.y, 55 * (1 - p.wave / 0.3) + 10, '#fff', 3); }
    },
  },
);

// ---------- Đá bom ----------
const ZONE = F / 2;
const zoneOf = i => [[0, 0], [ZONE, ZONE], [0, ZONE], [ZONE, 0]][i];
export const bombKick = K.make(
  { id: 'bombkick', name: 'Đá Bom', desc: 'Mỗi người một khu, đặt bom rồi đá sang khu người khác. Hạ nhiều người nhất thắng', help: 'Cần: chạy trong khu mình · B: đặt bom · X: đá bom', min: 2, buttons: ['B', 'X'] },
  {
    fw: F, fh: F, jump: false, noWalk: true,
    pos: i => ({ x: zoneOf(i)[0] + ZONE / 2, y: zoneOf(i)[1] + ZONE / 2 }),
    init: s => { s.bombs = []; s.booms = []; },
    move(s, p, dt) {
      const [zx, zy] = zoneOf(s.players.indexOf(p));
      K.walk(p, dt, 130, zx + 12, zy + 12, zx + ZONE - 12, zy + ZONE - 12);
      if (p.tap.b && s.bombs.filter(b => b.o === p.id).length < 3) s.bombs.push({ x: p.x + p.fx * 16, y: p.y + p.fy * 16, vx: 0, vy: 0, t: 2.5, o: p.id });
      if (p.tap.x) { const b = K.nearest(p, s.bombs); if (b && K.dist(p, b) < 28) { b.vx = p.fx * 230; b.vy = p.fy * 230; b.o = p.id; } }
    },
    update(s, dt, a) {
      for (const b of s.bombs) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 8 || b.x > F - 8) { b.vx = 0; b.x = clamp(b.x, 8, F - 8); }
        if (b.y < 8 || b.y > F - 8) { b.vy = 0; b.y = clamp(b.y, 8, F - 8); }
        const k = Math.exp(-0.8 * dt); b.vx *= k; b.vy *= k;
        if ((b.t -= dt) <= 0) {
          s.booms.push({ x: b.x, y: b.y, t: 0.35 });
          for (const p of a) if (K.dist(p, b) < 48 && K.hurt(p) && p.id !== b.o) K.byId(s, b.o).score++;
        }
      }
      s.bombs = s.bombs.filter(b => b.t > 0);
      for (const o of s.booms) o.t -= dt;
      s.booms = s.booms.filter(o => o.t > 0);
    },
    end: s => K.lastStanding(s, 60, p => p.lives * 10 + p.score),
    val: p => `${K.hearts(p)} ${p.score}`,
    bot(s, p) {
      const i = s.players.indexOf(p), [zx, zy] = zoneOf(i);
      const b = s.bombs.find(b => K.dist(p, b) < 70 && b.t < 1.6);
      if (b) {
        if (K.dist(p, b) < 26 && b.o === p.id) return { ...K.go(p, b.x, b.y), x: K.press(p, 'x', true) };
        return K.flee(p, b.x, b.y);
      }
      const q = K.nearest(p, K.others(s, p));
      const tx = clamp(q ? q.x : zx + ZONE / 2, zx + 20, zx + ZONE - 20), ty = clamp(q ? q.y : zy + ZONE / 2, zy + 20, zy + ZONE - 20);
      return K.go(p, tx, ty, { b: K.press(p, 'b', Math.random() < 0.04) });
    },
    floor(ctx, s) {
      s.players.forEach((p, i) => { const [zx, zy] = zoneOf(i); rect(ctx, zx, zy, ZONE, ZONE, p.color + '44'); });
      for (let i = s.players.length; i < 4; i++) { const [zx, zy] = zoneOf(i); rect(ctx, zx, zy, ZONE, ZONE, '#333'); }
      rect(ctx, ZONE - 2, 0, 4, F, '#fff'); rect(ctx, 0, ZONE - 2, F, 4, '#fff');
    },
    under(ctx, s) { for (const b of s.bombs) { disc(ctx, b.x, b.y, 10, '#212121'); disc(ctx, b.x + 4, b.y - 7, 3, b.t % 0.3 < 0.15 ? '#ff5722' : '#ffc107'); } },
    over(ctx, s) { for (const o of s.booms) disc(ctx, o.x, o.y, 48 * (1.2 - o.t), '#ff9800aa'); },
  },
);

export default [bombFrenzy, bossBlast, bombKing, bombKick];
