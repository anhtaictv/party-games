// Nhóm game né: sân vuông, mỗi người 3 mạng, người cuối cùng còn trụ (hoặc nhiều mạng nhất khi hết giờ) thắng.
import * as K from './kit.js';
const { rand, pick, clamp, disc, ring, line, rect, text } = K;
const F = 360;

const dodge = K.make;

const arena = (ctx, c = '#2b3263') => rect(ctx, 0, 0, F, F, c);
const ramp = (s, a, b, per) => Math.max(b, a - s.t * per); // thời gian giữa hai đợt giảm dần
// máy: sắp bị vật bay trúng trong thời gian tMax thì báo
function incoming(p, o, tMax, miss = 18) {
  const rx = p.x - o.x, ry = p.y - o.y, v2 = o.vx * o.vx + o.vy * o.vy;
  if (!v2) return false;
  const tc = (rx * o.vx + ry * o.vy) / v2;
  if (tc < 0 || tc > tMax) return false;
  return Math.hypot(rx - o.vx * tc, ry - o.vy * tc) < miss;
}
const jumpBot = (p, want, mv) => ({ ...(mv ?? K.wander(p, 60, 60, F - 60, F - 60)), y: K.press(p, 'y', want) });

// ---------- Nhảy laser ----------
export const laserDodge = dodge(
  { id: 'laser', name: 'Nhảy Laser', desc: 'Tia laser quét qua sân, nhảy qua để không mất mạng', help: 'Cần: chạy · Y: nhảy' },
  {
    init: s => { s.beams = []; s.next = 1; },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0) {
        const dir = pick([1, -1]);
        s.beams.push({ h: Math.random() < 0.5, pos: dir > 0 ? 0 : F, dir, sp: 110 + s.t * 2.5 });
        s.next = ramp(s, 2.2, 0.7, 0.03);
      }
      for (const b of s.beams) {
        const old = b.pos; b.pos += b.dir * b.sp * dt;
        for (const p of a) {
          const c = b.h ? p.y : p.x;
          if (!K.air(p) && Math.min(old, b.pos) - 4 <= c && c <= Math.max(old, b.pos) + 4) K.hurt(p);
        }
      }
      s.beams = s.beams.filter(b => b.pos >= -5 && b.pos <= F + 5);
    },
    bot: (s, p) => jumpBot(p, s.beams.some(b => { const d = ((b.h ? p.y : p.x) - b.pos) * b.dir; return d > 0 && d < b.sp * 0.22; })),
    floor: ctx => arena(ctx),
    over(ctx, s) {
      for (const b of s.beams) {
        if (b.h) { line(ctx, 0, b.pos, F, b.pos, '#ff3b3b88', 8); line(ctx, 0, b.pos, F, b.pos, '#ffb3b3', 2); }
        else { line(ctx, b.pos, 0, b.pos, F, '#ff3b3b88', 8); line(ctx, b.pos, 0, b.pos, F, '#ffb3b3', 2); }
      }
    },
  },
);

// ---------- Bóng nảy ----------
const addBall = s => { const a = rand(0, K.TAU), sp = 120 + s.t * 1.5; s.balls.push({ x: pick([20, F - 20]), y: rand(20, F - 20), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }); };
export const cannonball = dodge(
  { id: 'cannonball', name: 'Bóng Nảy', desc: 'Né những quả bóng sắt nảy khắp sân, càng lúc càng nhiều', help: 'Cần: chạy · Y: nhảy qua bóng' },
  {
    init: s => { s.balls = []; s.next = 6; addBall(s); addBall(s); },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0 && s.balls.length < 9) { addBall(s); s.next = 6; }
      for (const b of s.balls) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 10 || b.x > F - 10) { b.vx *= -1; b.x = clamp(b.x, 10, F - 10); }
        if (b.y < 10 || b.y > F - 10) { b.vy *= -1; b.y = clamp(b.y, 10, F - 10); }
        for (const p of a) if (!K.air(p) && K.dist(p, b) < 22) K.hurt(p);
      }
    },
    bot(s, p) {
      const b = K.nearest(p, s.balls);
      if (!b) return null;
      return jumpBot(p, incoming(p, b, 0.25, 22), K.dist(p, b) < 90 ? K.flee(p, b.x, b.y) : null);
    },
    floor: ctx => arena(ctx),
    over(ctx, s) { for (const b of s.balls) { disc(ctx, b.x, b.y, 10, '#222'); disc(ctx, b.x - 3, b.y - 3, 3, '#888'); } },
  },
);

// ---------- Né đèn ----------
const addLight = s => s.lights.push({ x: rand(60, F - 60), y: rand(60, F - 60), tx: rand(40, F - 40), ty: rand(40, F - 40), r: 44 });
export const lightsOut = dodge(
  { id: 'lights', name: 'Né Đèn Rọi', desc: 'Đèn rọi lùng sục trong bóng tối, bị chiếu trúng là mất mạng', help: 'Cần: chạy trong bóng tối', buttons: [] },
  {
    jump: false,
    init: s => { s.lights = []; s.next = 12; addLight(s); addLight(s); },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0 && s.lights.length < 5) { addLight(s); s.next = 12; }
      const sp = 70 + s.t * 1.2;
      for (const l of s.lights) {
        const dx = l.tx - l.x, dy = l.ty - l.y, d = Math.hypot(dx, dy);
        if (d < 5) { l.tx = rand(40, F - 40); l.ty = rand(40, F - 40); } else { l.x += (dx / d) * sp * dt; l.y += (dy / d) * sp * dt; }
        for (const p of a) if (K.dist(p, l) < l.r) K.hurt(p, 1.5);
      }
    },
    bot(s, p) { const l = K.nearest(p, s.lights); return l && K.dist(p, l) < l.r + 50 ? K.flee(p, l.x, l.y) : null; },
    bg: '#05060d',
    floor(ctx, s) { arena(ctx, '#0b0d1c'); for (const l of s.lights) { disc(ctx, l.x, l.y, l.r, '#fff3b055'); ring(ctx, l.x, l.y, l.r, '#fff3b0', 2); } },
  },
);

// ---------- Pháo biên ----------
export const cannonChaos = dodge(
  { id: 'cannons', name: 'Pháo Biên', desc: 'Pháo quanh mép sân bắn thẳng vào, nhảy hoặc chạy né', help: 'Cần: chạy · Y: nhảy qua đạn' },
  {
    init: s => { s.shots = []; s.warn = []; s.next = 1; },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0) {
        const side = K.randi(0, 3), at = rand(30, F - 30), sp = 170 + s.t * 2;
        const [x, y, vx, vy] = [[at, 0, 0, sp], [F, at, -sp, 0], [at, F, 0, -sp], [0, at, sp, 0]][side];
        s.warn.push({ x, y, vx, vy, t: 0.7 });
        s.next = ramp(s, 1.2, 0.35, 0.015);
      }
      for (const w of s.warn) if ((w.t -= dt) <= 0) s.shots.push({ x: w.x, y: w.y, vx: w.vx, vy: w.vy });
      s.warn = s.warn.filter(w => w.t > 0);
      for (const b of s.shots) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        for (const p of a) if (!K.air(p) && K.dist(p, b) < 20) K.hurt(p);
      }
      s.shots = s.shots.filter(b => b.x > -10 && b.x < F + 10 && b.y > -10 && b.y < F + 10);
    },
    bot(s, p) {
      const danger = s.shots.find(b => incoming(p, b, 0.9, 26));
      // né sang ngang so với hướng đạn bay, về phía giữa sân
      const mv = !danger ? null : danger.vx ? { dx: 0, dy: Math.sign(F / 2 - p.y) || 1 } : { dx: Math.sign(F / 2 - p.x) || 1, dy: 0 };
      return jumpBot(p, s.shots.some(b => incoming(p, b, 0.2, 20)), mv);
    },
    floor: ctx => arena(ctx),
    over(ctx, s) {
      for (const w of s.warn) disc(ctx, clamp(w.x, 6, F - 6), clamp(w.y, 6, F - 6), 9, w.t % 0.2 < 0.1 ? '#ff5a5f' : '#555');
      for (const b of s.shots) disc(ctx, b.x, b.y, 8, '#111');
    },
  },
);

// ---------- Mưa đạn cối ----------
export const mortarRain = dodge(
  { id: 'mortar', name: 'Mưa Đạn Cối', desc: 'Tránh khỏi vòng đỏ, đạn cối sắp rơi xuống đó', help: 'Cần: chạy · B: đấm làm choáng', buttons: ['B'] },
  {
    jump: false, punch: true,
    init: s => { s.marks = []; s.booms = []; s.next = 0.8; },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0) {
        const t = Math.random() < 0.5 && a.length ? pick(a) : { x: rand(30, F - 30), y: rand(30, F - 30) };
        s.marks.push({ x: clamp(t.x + rand(-20, 20), 20, F - 20), y: clamp(t.y + rand(-20, 20), 20, F - 20), r: rand(28, 40), t: 1.3 });
        s.next = ramp(s, 0.7, 0.18, 0.01);
      }
      for (const m of s.marks) if ((m.t -= dt) <= 0) {
        for (const p of a) if (K.dist(p, m) < m.r + 6) K.hurt(p);
        s.booms.push({ x: m.x, y: m.y, r: m.r, t: 0.25 });
      }
      s.marks = s.marks.filter(m => m.t > 0);
      for (const b of s.booms) b.t -= dt;
      s.booms = s.booms.filter(b => b.t > 0);
    },
    bot(s, p) {
      const m = s.marks.find(m => K.dist(p, m) < m.r + 14);
      const near = K.nearest(p, K.others(s, p));
      return { ...(m ? K.flee(p, m.x, m.y) : K.wander(p, 60, 60, F - 60, F - 60)), b: K.press(p, 'b', near && K.dist(p, near) < 30 && Math.random() < 0.3) };
    },
    floor: ctx => arena(ctx, '#3a3f2b'),
    under(ctx, s) {
      for (const m of s.marks) { disc(ctx, m.x, m.y, m.r, '#ff3b3b33'); ring(ctx, m.x, m.y, m.r * (m.t / 1.3), '#ff5a5f', 3); ring(ctx, m.x, m.y, m.r, '#ff5a5f', 1.5); }
    },
    over(ctx, s) { for (const b of s.booms) disc(ctx, b.x, b.y, b.r * (1.2 - b.t), '#ffb34799'); },
  },
);

// ---------- Gạch vỡ ----------
const N = 8, C = F / N;
const cellOf = p => [clamp(Math.floor(p.x / C), 0, N - 1), clamp(Math.floor(p.y / C), 0, N - 1)];
export const crumblingTiles = dodge(
  { id: 'tiles', name: 'Gạch Vỡ', desc: 'Gạch nhấp nháy đỏ sắp vỡ thành hố, đứng trên hố là mất mạng', help: 'Cần: chạy · Y: nhảy qua hố · B: đấm', buttons: ['B', 'Y'] },
  {
    punch: true,
    init: s => { s.tiles = Array.from({ length: N * N }, () => ({ f: 0, h: 0 })); s.next = 1; },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0) {
        const solid = s.tiles.filter(t => !t.f && !t.h);
        for (let k = 0; k < Math.min(solid.length - 6, 3 + Math.floor(s.t / 10)); k++) pick(solid).f = 1.1;
        s.next = ramp(s, 2.5, 1.2, 0.02);
      }
      for (const t of s.tiles) {
        if (t.f > 0 && (t.f -= dt) <= 0) { t.f = 0; t.h = 3; }
        else if (t.h > 0) t.h = Math.max(0, t.h - dt);
      }
      for (const p of a) {
        const [cx, cy] = cellOf(p);
        if (!K.air(p) && s.tiles[cy * N + cx].h > 0 && K.hurt(p, 1.5)) {
          const ok = s.tiles.map((t, i) => [t, i]).filter(([t]) => !t.f && !t.h);
          const [, i] = pick(ok);
          p.x = (i % N + 0.5) * C; p.y = (Math.floor(i / N) + 0.5) * C;
        }
      }
    },
    bot(s, p) {
      const [cx, cy] = cellOf(p);
      const t = s.tiles[cy * N + cx];
      if (!t.f && !t.h) return null;
      let best = null, bd = Infinity;
      s.tiles.forEach((u, i) => { if (u.f || u.h) return; const x = (i % N + 0.5) * C, y = (Math.floor(i / N) + 0.5) * C, d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = { x, y }; } });
      return best ? K.go(p, best.x, best.y) : null;
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#05060d');
      s.tiles.forEach((t, i) => {
        if (t.h) return;
        const c = t.f > 0 && t.f % 0.25 < 0.12 ? '#ff5a5f' : (i + Math.floor(i / N)) % 2 ? '#8d7b68' : '#a4907c';
        rect(ctx, (i % N) * C + 1, Math.floor(i / N) * C + 1, C - 2, C - 2, c);
      });
    },
  },
);

// ---------- Vòng lửa ----------
const RC = F / 2, RR = 170;
export const ringOfFire = dodge(
  { id: 'ringfire', name: 'Vòng Lửa', desc: 'Vòng lửa lan ra từ giữa sân, nhảy qua và né lửa rơi', help: 'Cần: chạy · Y: nhảy qua vòng lửa' },
  {
    move(s, p) { const dx = p.x - RC, dy = p.y - RC, d = Math.hypot(dx, dy); if (d > RR - 12) { p.x = RC + (dx / d) * (RR - 12); p.y = RC + (dy / d) * (RR - 12); } },
    pos: (i, n) => ({ x: RC + Math.cos((i / n) * K.TAU) * 100, y: RC + Math.sin((i / n) * K.TAU) * 100 }),
    init: s => { s.rings = []; s.drops = []; s.next = 1; s.nextDrop = 3; },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0) { s.rings.push({ r: 0, sp: 80 + s.t * 1.5 }); s.next = ramp(s, 3, 1.3, 0.03); }
      if ((s.nextDrop -= dt) <= 0) { const t = pick(a); s.drops.push({ x: t.x, y: t.y, t: 1.1 }); s.nextDrop = ramp(s, 2.5, 0.8, 0.03); }
      for (const g of s.rings) {
        const old = g.r; g.r += g.sp * dt;
        for (const p of a) { const d = Math.hypot(p.x - RC, p.y - RC); if (!K.air(p) && d >= old - 6 && d <= g.r + 6) K.hurt(p); }
      }
      s.rings = s.rings.filter(g => g.r < RR + 10);
      for (const d of s.drops) if ((d.t -= dt) <= 0) for (const p of a) if (K.dist(p, d) < 26) K.hurt(p);
      s.drops = s.drops.filter(d => d.t > 0);
    },
    bot(s, p) {
      const d = Math.hypot(p.x - RC, p.y - RC);
      const want = s.rings.some(g => d > g.r && d - g.r < g.sp * 0.22);
      const drop = s.drops.find(o => K.dist(p, o) < 34);
      return jumpBot(p, want, drop ? K.flee(p, drop.x, drop.y) : K.wander(p, RC - 90, RC - 90, RC + 90, RC + 90));
    },
    floor(ctx) { disc(ctx, RC, RC, RR, '#4a2c2a'); ring(ctx, RC, RC, RR, '#ff7b00', 4); },
    under(ctx, s) { for (const d of s.drops) { disc(ctx, d.x, d.y, 26 * (1.1 - d.t), '#0006'); ring(ctx, d.x, d.y, 26, '#ff7b00', 1.5); } },
    over(ctx, s) { for (const g of s.rings) { ring(ctx, RC, RC, g.r, '#ff7b00aa', 10); ring(ctx, RC, RC, g.r, '#ffd166', 3); } },
  },
);

// ---------- Đảo dung nham ----------
const ROCKS = [[100, 100], [260, 100], [100, 260], [260, 260], [180, 180]].map(([x, y]) => ({ x, y, r: 24 }));
export const lavaIsland = dodge(
  { id: 'lava', name: 'Đảo Dung Nham', desc: 'Cầu lửa bay từ biển dung nham vào, nấp sau tảng đá', help: 'Cần: chạy · Y: nhảy né' },
  {
    pos: (i, n) => ({ x: [140, 220, 140, 220][i], y: [140, 140, 220, 220][i] }),
    move(s, p) { for (const r of ROCKS) { const dx = p.x - r.x, dy = p.y - r.y, d = Math.hypot(dx, dy) || 1; if (d < r.r + 13) { p.x = r.x + (dx / d) * (r.r + 13); p.y = r.y + (dy / d) * (r.r + 13); } } },
    init: s => { s.balls = []; s.next = 1; },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0) {
        const t = pick(a), side = K.randi(0, 3), at = rand(0, F);
        const [x, y] = [[at, -10], [F + 10, at], [at, F + 10], [-10, at]][side];
        const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy), sp = 160 + s.t * 1.5;
        s.balls.push({ x, y, vx: (dx / d) * sp, vy: (dy / d) * sp });
        s.next = ramp(s, 1.1, 0.3, 0.013);
      }
      for (const b of s.balls) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (ROCKS.some(r => K.dist(b, r) < r.r + 6)) b.dead = true;
        for (const p of a) if (!b.dead && !K.air(p) && K.dist(p, b) < 20 && K.hurt(p)) b.dead = true;
      }
      s.balls = s.balls.filter(b => !b.dead && b.x > -20 && b.x < F + 20 && b.y > -20 && b.y < F + 20);
    },
    bot(s, p) {
      const b = s.balls.find(b => incoming(p, b, 1, 26));
      const r = K.nearest(p, ROCKS);
      let mv = null;
      if (b) { const v = Math.hypot(b.vx, b.vy); mv = K.go(p, r.x - (b.vx / v) * 40, r.y - (b.vy / v) * 40); }
      return jumpBot(p, s.balls.some(b => incoming(p, b, 0.2, 20)), mv);
    },
    bg: '#3b0d0d',
    floor(ctx) { rect(ctx, 0, 0, F, F, '#e2582266'); disc(ctx, F / 2, F / 2, 175, '#6b5b4b'); for (const r of ROCKS) { disc(ctx, r.x, r.y, r.r, '#3d3631'); disc(ctx, r.x - 6, r.y - 6, r.r * 0.4, '#57504a'); } },
    over(ctx, s) { for (const b of s.balls) { disc(ctx, b.x, b.y, 9, '#ff7b00'); disc(ctx, b.x, b.y, 5, '#ffe066'); } },
  },
);

// ---------- Mưa đạn (nhìn ngang) ----------
const GY = 300;
export const bulletRain = dodge(
  { id: 'bulletrain', name: 'Mưa Đạn', desc: 'Đạn rơi từ trời, lửa chạy dọc mặt đất. Chạy né và nhảy qua lửa', help: 'Cần trái/phải: chạy · Y: nhảy' },
  {
    fh: 320, bounds: [14, GY - 14, F - 14, GY - 14],
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * 50, y: GY - 14 }),
    init: s => { s.drops = []; s.fires = []; s.next = 0.5; s.nextFire = 4; },
    update(s, dt, a) {
      for (const p of a) p.fy = 0.3;
      if ((s.next -= dt) <= 0) { s.drops.push({ x: Math.random() < 0.4 && a.length ? pick(a).x : rand(10, F - 10), y: -40, warn: 0.6 }); s.next = ramp(s, 0.6, 0.15, 0.008); }
      if ((s.nextFire -= dt) <= 0) { const d = pick([1, -1]); s.fires.push({ x: d > 0 ? -10 : F + 10, vx: d * (140 + s.t * 1.5) }); s.nextFire = ramp(s, 5, 2, 0.05); }
      for (const d of s.drops) {
        if (d.warn > 0) { d.warn -= dt; continue; }
        d.y += 300 * dt;
        for (const p of a) if (Math.abs(d.x - p.x) < 12 && d.y > p.y - p.z - 16 && d.y < p.y - p.z + 14 && K.hurt(p)) d.y = 999;
      }
      s.drops = s.drops.filter(d => d.y < GY);
      for (const f of s.fires) { f.x += f.vx * dt; for (const p of a) if (!K.air(p) && Math.abs(f.x - p.x) < 14) K.hurt(p); }
      s.fires = s.fires.filter(f => f.x > -20 && f.x < F + 20);
    },
    bot(s, p) {
      const d = s.drops.find(d => Math.abs(d.x - p.x) < 22);
      const want = s.fires.some(f => (p.x - f.x) * Math.sign(f.vx) > 0 && (p.x - f.x) * Math.sign(f.vx) < Math.abs(f.vx) * 0.25);
      return jumpBot(p, want, d ? { dx: p.x < d.x ? -1 : 1, dy: 0 } : { dx: Math.sign(K.wander(p, 30, 0, F - 30, 0).dx || 0), dy: 0 });
    },
    bg: '#162447',
    floor(ctx) { rect(ctx, 0, 0, F, GY, '#1f4068'); rect(ctx, 0, GY, F, 20, '#3e6b48'); },
    over(ctx, s) {
      for (const d of s.drops) d.warn > 0 ? text(ctx, '▼', d.x, 8, 14, '#ff5a5f') : (disc(ctx, d.x, d.y, 6, '#ffe066'), line(ctx, d.x, d.y - 16, d.x, d.y - 4, '#ffe06688', 4));
      for (const f of s.fires) { disc(ctx, f.x, GY - 8, 10, '#ff7b00'); disc(ctx, f.x, GY - 12, 6, '#ffd166'); }
    },
  },
);

// ---------- Sàn sụp ba tầng ----------
const FN = 9, FC = F / FN, FLOORS = 3;
const fcell = p => clamp(Math.floor(p.y / FC), 0, FN - 1) * FN + clamp(Math.floor(p.x / FC), 0, FN - 1);
export const fallingFloors = dodge(
  { id: 'floors', name: 'Sàn Sụp Ba Tầng', desc: 'Gạch dưới chân nứt rồi vỡ, rơi xuống tầng dưới. Rơi khỏi tầng cuối cùng là thua', help: 'Cần: chạy · Y: nhảy qua hố', buttons: ['Y'] },
  {
    limit: 120, speed: 120,
    extra: { floor: 0 },
    init: s => { s.fl = Array.from({ length: FLOORS }, () => '1'.repeat(FN * FN)); s.crack = {}; },
    update(s, dt, a) {
      for (const k in s.crack) if ((s.crack[k] -= dt) <= 0) { delete s.crack[k]; const [f, i] = k.split(':').map(Number); s.fl[f] = s.fl[f].slice(0, i) + '0' + s.fl[f].slice(i + 1); }
      for (const p of a) {
        if (K.air(p)) continue;
        const i = fcell(p), k = `${p.floor}:${i}`;
        if (s.fl[p.floor][i] === '1') { if (!(k in s.crack)) s.crack[k] = 0.7; }
        else if (p.inv <= 0) { p.floor++; p.inv = 0.6; if (p.floor >= FLOORS) p.alive = false; }
      }
      for (const p of s.players) p.lives = FLOORS - p.floor;
    },
    end: s => K.lastStanding(s, 120, p => -p.floor),
    bot(s, p) {
      const f = s.fl[p.floor], i = fcell(p), safe = j => f[j] === '1' && !(`${p.floor}:${j}` in s.crack);
      if (safe(i) && Math.random() < 0.97) return {};
      let best = null, bd = Infinity;
      for (let j = 0; j < FN * FN; j++) if (safe(j)) { const x = (j % FN + 0.5) * FC, y = (Math.floor(j / FN) + 0.5) * FC, d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = { x, y }; } }
      return best ? { ...K.go(p, best.x, best.y), y: K.press(p, 'y', f[i] !== '1' || (s.crack[`${p.floor}:${i}`] ?? 1) < 0.25) } : {};
    },
    floor(ctx, s, me) {
      const mine = K.byId(s, me), f = mine?.alive ? mine.floor : Math.min(FLOORS - 1, Math.min(...K.alive(s).map(p => p.floor), FLOORS - 1));
      s.view = f;
      rect(ctx, 0, 0, F, F, '#05060d');
      const cols = ['#4fc3f7', '#ffb74d', '#e57373'];
      for (let i = 0; i < FN * FN; i++) {
        if (s.fl[f][i] !== '1') continue;
        const c = s.crack[`${f}:${i}`];
        rect(ctx, (i % FN) * FC + 1, Math.floor(i / FN) * FC + 1, FC - 2, FC - 2, c !== undefined && c % 0.2 < 0.1 ? '#fff' : cols[f]);
      }
      text(ctx, `Tầng ${f + 1}/${FLOORS}`, F / 2, F - 8, 11, '#fff');
    },
    ghosts: true,
    drawChar: (ctx, p, me, s) => { if (p.alive && p.floor === s.view) K.char(ctx, p, me); },
  },
);

export default [fallingFloors, laserDodge, cannonball, lightsOut, cannonChaos, mortarRain, crumblingTiles, ringOfFire, lavaIsland, bulletRain];
