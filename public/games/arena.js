// Nhóm game đấu trên sân phẳng.
import * as K from './kit.js';
const { rand, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;
const field = (c = '#2b3263') => ctx => rect(ctx, 0, 0, F, F, c);

// ---------- Giữ vương miện ----------
export const crown = K.make(
  { id: 'crown', name: 'Giữ Vương Miện', desc: 'Đội vương miện càng lâu càng nhiều điểm, 10 giây cuối điểm nhân đôi', help: 'Cần: chạy, chạm vương miện để đội · B: xô rơi vương miện', min: 2, buttons: ['B'] },
  {
    jump: false, punch: true,
    pos: (i, n) => ({ x: [40, F - 40, 40, F - 40][i], y: [40, F - 40, F - 40, 40][i] }),
    init: s => { s.crown = { x: F / 2, y: F / 2, holder: null, cd: 0 }; },
    update(s, dt, a) {
      const c = s.crown;
      c.cd -= dt;
      const h = K.byId(s, c.holder);
      if (h && h.stun > 0) { c.holder = null; c.x = clamp(h.x + rand(-40, 40), 20, F - 20); c.y = clamp(h.y + rand(-40, 40), 20, F - 20); c.cd = 0.5; }
      else if (h) { c.x = h.x; c.y = h.y; h.score += dt * (s.t > 50 ? 2 : 1); }
      else if (c.cd <= 0) { const p = a.find(p => p.stun <= 0 && K.dist(p, c) < 22); if (p) c.holder = p.id; }
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => Math.floor(p.score),
    bot(s, p) {
      const c = s.crown, h = K.byId(s, c.holder);
      if (h === p) { const q = K.nearest(p, K.others(s, p)); return q && K.dist(p, q) < 120 ? K.flee(p, q.x, q.y) : K.wander(p, 40, 40, F - 40, F - 40); }
      return K.go(p, c.x, c.y, { b: K.press(p, 'b', h && K.dist(p, h) < 30) });
    },
    floor: field('#2e5e3a'),
    over(ctx, s) { const c = s.crown; text(ctx, '👑', c.x, c.holder ? c.y - 26 : c.y, 20); },
    extraHud: s => `⏱ ${K.left(s, 60)}${s.t > 50 ? ' · x2!' : ''}`,
  },
);

// ---------- Chuyền bom ----------
const newBomb = s => { const a = K.alive(s); s.bomb = { holder: pick(a).id, fuse: rand(10, 18), cd: 0.5 }; };
export const passBomb = K.make(
  { id: 'passbomb', name: 'Chuyền Bom', desc: 'Húc vào người khác để chuyền bom, đừng để bom nổ trên tay mình', help: 'Cần: chạy · B: lao tới · Y: nhảy (trên không thì không bị chuyền)', min: 2, buttons: ['B', 'Y'] },
  {
    speed: 140,
    pos: (i, n) => ({ x: F / 2 + Math.cos((i / n) * K.TAU) * 110, y: F / 2 + Math.sin((i / n) * K.TAU) * 110 }),
    extra: { dash: 0 },
    init: s => { newBomb(s); s.booms = []; },
    move(s, p, dt) { p.dash -= dt; if (p.tap.b && p.dash <= 0) { p.kx += p.fx * 380; p.ky += p.fy * 380; p.dash = 1; } },
    update(s, dt, a) {
      const b = s.bomb, h = K.byId(s, b.holder);
      b.cd -= dt; b.fuse -= dt;
      if (b.cd <= 0 && !K.air(h)) {
        const q = a.find(q => q !== h && !K.air(q) && K.dist(q, h) < 30);
        if (q) { b.holder = q.id; b.cd = 0.6; q.stun = 0.3; }
      }
      if (b.fuse <= 0) {
        h.alive = false; s.booms.push({ x: h.x, y: h.y, t: 0.5 });
        if (K.alive(s).length > 1) newBomb(s);
      }
      for (const o of s.booms) o.t -= dt;
      s.booms = s.booms.filter(o => o.t > 0);
    },
    end: s => K.lastStanding(s, 600),
    val: p => (p.alive ? '' : '✖'),
    bot(s, p) {
      const h = K.byId(s, s.bomb.holder);
      if (h === p) { const q = K.nearest(p, K.others(s, p)); return q ? K.go(p, q.x, q.y, { b: K.press(p, 'b', K.dist(p, q) < 70) }) : {}; }
      const d = K.dist(p, h);
      return d < 130 ? { ...K.flee(p, h.x + rand(-30, 30), h.y + rand(-30, 30)), y: K.press(p, 'y', d < 36) } : K.wander(p, 40, 40, F - 40, F - 40);
    },
    floor: field('#3b3054'),
    over(ctx, s) {
      const h = K.byId(s, s.bomb.holder);
      if (h?.alive) { text(ctx, '💣', h.x, h.y - h.z - 26, 20); text(ctx, s.bomb.fuse < 3 ? '!!!' : '', h.x, h.y - h.z - 42, 12, '#ff5a5f'); }
      for (const o of s.booms) disc(ctx, o.x, o.y, 60 * (1 - o.t), '#ffb347aa');
    },
    extraHud: s => (s.bomb.fuse < 4 ? '⚠ Sắp nổ!' : ''),
  },
);

// ---------- Đấm bay ----------
const P0 = 50, P1 = F - 50;
export const brawl = K.make(
  { id: 'brawl', name: 'Đấm Bay', desc: 'Đấm đối thủ văng khỏi sàn. Càng bị đấm nhiều càng văng xa', help: 'Cần: di chuyển · B: đấm · Y: né (bất tử chốc lát)', min: 2, buttons: ['B', 'Y'] },
  {
    jump: false, bounds: [0, 0, F, F], limit: 90,
    pos: (i, n) => ({ x: [110, 250, 110, 250][i], y: [110, 250, 250, 110][i] }),
    extra: { dmg: 0, cd: 0, dodge: 0 },
    init: () => {},
    move(s, p, dt) {
      p.cd -= dt; p.dodge -= dt;
      if (p.tap.y && p.dodge <= 0) { p.inv = 0.35; p.dodge = 1; p.kx += p.fx * 200; p.ky += p.fy * 200; }
      if (p.tap.b && p.cd <= 0) {
        p.cd = 0.4; p.punch = 0.15;
        for (const q of K.others(s, p)) {
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
          if (q.inv > 0 || d > 36 || d === 0 || (dx * p.fx + dy * p.fy) / d < 0.3) continue;
          const f = 160 + q.dmg * 5;
          q.kx += (dx / d) * f; q.ky += (dy / d) * f; q.dmg += 9; q.stun = 0.25;
        }
      }
      if (p.x < P0 || p.x > P1 || p.y < P0 || p.y > P1) p.alive = false;
    },
    update() {},
    end: s => K.lastStanding(s, 90, p => -p.dmg),
    val: p => (p.alive ? `${Math.round(p.dmg)}%` : '✖'),
    bot(s, p) {
      const c = F / 2;
      if (Math.abs(p.x - c) > 95 || Math.abs(p.y - c) > 95) return K.go(p, c, c);
      const q = K.nearest(p, K.others(s, p));
      if (!q) return {};
      const d = K.dist(p, q);
      return K.go(p, q.x, q.y, { b: K.press(p, 'b', d < 34), y: K.press(p, 'y', q.punch > 0 && d < 40 && Math.random() < 0.3) });
    },
    floor(ctx) { rect(ctx, 0, 0, F, F, '#0d1024'); rect(ctx, P0, P0, P1 - P0, P1 - P0, '#7a6a8a'); rect(ctx, P0 + 6, P0 + 6, P1 - P0 - 12, P1 - P0 - 12, '#8d7da0'); },
  },
);

// ---------- Sơn sân ----------
const G = 12, GC = F / G;
export const paintBattle = K.make(
  { id: 'paint', name: 'Sơn Sân', desc: 'Chạy tới đâu sơn màu tới đó, ai sơn nhiều ô nhất thắng', help: 'Cần: chạy và sơn', buttons: [] },
  {
    jump: false, limit: 45, speed: 140,
    pos: (i, n) => ({ x: [GC / 2, F - GC / 2, GC / 2, F - GC / 2][i], y: [GC / 2, F - GC / 2, F - GC / 2, GC / 2][i] }),
    init: s => { s.grid = Array(G * G).fill(0); },
    update(s, dt, a) {
      for (const p of a) s.grid[clamp(Math.floor(p.y / GC), 0, G - 1) * G + clamp(Math.floor(p.x / GC), 0, G - 1)] = p.id;
      for (const p of s.players) p.score = 0;
      for (const id of s.grid) if (id) K.byId(s, id).score++;
    },
    end: s => K.timeUp(s, 45, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const tg = p.tg !== undefined && s.grid[p.tg] !== p.id ? p.tg : null;
      if (tg === null) {
        let best = null, bd = Infinity;
        for (let k = 0; k < 25; k++) {
          const i = K.randi(0, G * G - 1);
          if (s.grid[i] === p.id) continue;
          const d = Math.hypot((i % G + 0.5) * GC - p.x, (Math.floor(i / G) + 0.5) * GC - p.y);
          if (d < bd) { bd = d; best = i; }
        }
        p.tg = best ?? 0;
      }
      return K.go(p, (p.tg % G + 0.5) * GC, (Math.floor(p.tg / G) + 0.5) * GC);
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#ddd');
      s.grid.forEach((id, i) => { if (id) rect(ctx, (i % G) * GC, Math.floor(i / G) * GC, GC, GC, K.byId(s, id).color); });
      for (let i = 1; i < G; i++) { line(ctx, i * GC, 0, i * GC, F, '#0001', 1); line(ctx, 0, i * GC, F, i * GC, '#0001', 1); }
    },
    drawChar: (ctx, p, me) => K.char(ctx, p, me, 14, p.color, p.name),
  },
);

// ---------- Vệt sáng ----------
const T = 60, TC = F / T;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function freeRun(s, cx, cy, d, max = 18) {
  let n = 0;
  for (let k = 1; k <= max; k++) {
    const x = cx + d[0] * k, y = cy + d[1] * k;
    if (x < 0 || y < 0 || x >= T || y >= T || s.grid[y * T + x] !== '0') break;
    n++;
  }
  return n;
}
export const lightTrails = K.make(
  { id: 'trails', name: 'Vệt Sáng', desc: 'Xe để lại vệt sáng phía sau, đâm vào tường hay vệt sáng là bị loại', help: 'Cần: rẽ (không quay đầu được) · B: tăng tốc', min: 1, buttons: ['B'] },
  {
    jump: false, noWalk: true, noSeparate: true, limit: 90,
    pos: (i, n) => ({ cx: [8, T - 9, 8, T - 9][i], cy: [8, T - 9, T - 9, 8][i], d: [[1, 0], [-1, 0], [0, -1], [0, 1]][i], acc: 0, boost: 0, bcd: 0 }),
    init(s) {
      s.grid = '0'.repeat(T * T);
      for (const p of s.players) { p.nd = p.d; p.x = (p.cx + 0.5) * TC; p.y = (p.cy + 0.5) * TC; }
    },
    move(s, p, dt) {
      const i = p.in;
      let w = null;
      if (Math.abs(i.dx) > Math.abs(i.dy) && Math.abs(i.dx) > 0.5) w = [Math.sign(i.dx), 0];
      else if (Math.abs(i.dy) > 0.5) w = [0, Math.sign(i.dy)];
      if (w && !(w[0] === -p.d[0] && w[1] === -p.d[1])) p.nd = w;
      p.bcd -= dt; p.boost -= dt;
      if (p.tap.b && p.bcd <= 0) { p.boost = 1.5; p.bcd = 4; }
      p.acc += (p.boost > 0 ? 22 : 13) * dt;
    },
    update(s, dt, a) {
      const steps = Math.max(...a.map(p => Math.floor(p.acc)), 0);
      for (let k = 0; k < steps; k++) {
        for (const p of K.alive(s)) {
          if (p.acc < 1) continue;
          p.acc--;
          p.d = p.nd;
          const i0 = p.cy * T + p.cx, idx = s.players.indexOf(p) + 1;
          s.grid = s.grid.slice(0, i0) + idx + s.grid.slice(i0 + 1);
          p.cx += p.d[0]; p.cy += p.d[1]; p.score++;
          if (p.cx < 0 || p.cy < 0 || p.cx >= T || p.cy >= T || s.grid[p.cy * T + p.cx] !== '0') p.alive = false;
          p.x = (clamp(p.cx, 0, T - 1) + 0.5) * TC; p.y = (clamp(p.cy, 0, T - 1) + 0.5) * TC;
          p.fx = p.d[0]; p.fy = p.d[1];
        }
        const live = K.alive(s);
        for (const p of live) for (const q of live) if (p !== q && p.cx === q.cx && p.cy === q.cy) p.alive = q.alive = false;
      }
    },
    end: s => K.lastStanding(s, 90, p => p.score),
    val: p => (p.alive ? p.score : '✖'),
    bot(s, p) {
      const opts = DIRS.filter(d => !(d[0] === -p.d[0] && d[1] === -p.d[1]));
      const run = d => freeRun(s, p.cx, p.cy, d) + (d === p.d ? 0.5 : 0) + Math.random();
      const straight = freeRun(s, p.cx, p.cy, p.d);
      const d = straight > 6 && Math.random() > 0.03 ? p.d : opts.reduce((a, b) => (run(a) >= run(b) ? a : b));
      return { dx: d[0], dy: d[1] };
    },
    bg: '#05060d',
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#0b0f24');
      for (let i = 0; i < T * T; i++) { const c = s.grid[i]; if (c !== '0') rect(ctx, (i % T) * TC, Math.floor(i / T) * TC, TC, TC, s.players[c - 1].color); }
    },
    drawChar(ctx, p, me) { disc(ctx, p.x, p.y, TC * 1.2, '#fff'); disc(ctx, p.x, p.y, TC * 0.9, p.color); if (p.id === me) ring(ctx, p.x, p.y, TC * 2.2, '#fff', 1.5); },
  },
);

// ---------- Đội quân ----------
export const army = K.make(
  { id: 'army', name: 'Chiêu Mộ Quân', desc: 'Chạm vào người xám để chiêu mộ, chạm lính của người khác để cướp. Đội quân lớn nhất thắng', help: 'Cần: dẫn đội quân đi', min: 2, buttons: [] },
  {
    jump: false, speed: 120,
    pos: (i, n) => ({ x: [40, F - 40, 40, F - 40][i], y: [40, F - 40, F - 40, 40][i], scd: 0 }),
    init(s) { s.npcs = Array.from({ length: 30 }, () => ({ x: rand(30, F - 30), y: rand(30, F - 30), owner: 0, k: 0, wx: rand(0, F), wy: rand(0, F) })); s.k = 0; },
    update(s, dt, a) {
      for (const p of a) {
        p.scd -= dt;
        for (const n of s.npcs) {
          if (n.owner === p.id || Math.hypot(n.x - p.x, n.y - p.y) > 18) continue;
          if (n.owner && p.scd > 0) continue;
          if (n.owner) p.scd = 0.3;
          n.owner = p.id; n.k = ++s.k;
        }
      }
      for (const p of s.players) {
        const mine = s.npcs.filter(n => n.owner === p.id).sort((u, v) => u.k - v.k);
        p.score = mine.length;
        let lead = p;
        for (const n of mine) {
          const dx = lead.x - n.x, dy = lead.y - n.y, d = Math.hypot(dx, dy);
          if (d > 14) { n.x += (dx / d) * (d - 14) * Math.min(1, dt * 8); n.y += (dy / d) * (d - 14) * Math.min(1, dt * 8); }
          lead = n;
        }
      }
      for (const n of s.npcs) if (!n.owner) {
        const dx = n.wx - n.x, dy = n.wy - n.y, d = Math.hypot(dx, dy);
        if (d < 5) { n.wx = rand(20, F - 20); n.wy = rand(20, F - 20); } else { n.x += (dx / d) * 25 * dt; n.y += (dy / d) * 25 * dt; }
      }
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const rivals = K.others(s, p);
      const closest = n => Math.min(...rivals.map(q => Math.hypot(q.x - n.x, q.y - n.y)));
      // vừa cướp xong thì chạy ra xa, không đứng xoắn vào đội người khác
      if ((p.bf = (p.bf || 0) - 1 / 30) > 0) { const q = K.nearest(p, rivals); return q ? K.flee(p, q.x, q.y) : {}; }
      const free = s.npcs.filter(n => !n.owner);
      if (free.length) {
        // ưu tiên người xám mà mình tới trước, để các bot tản ra mỗi đứa một góc
        const mine = free.filter(n => Math.hypot(n.x - p.x, n.y - p.y) < closest(n));
        const t = K.nearest(p, mine.length ? mine : free);
        return K.go(p, t.x, t.y);
      }
      // hết người xám: cướp lính cuối hàng của đội đông nhất (xa chủ, dễ lấy)
      const top = rivals.reduce((a, q) => (q.score > (a?.score ?? -1) ? q : a), null);
      const tail = top && s.npcs.filter(n => n.owner === top.id).sort((u, v) => v.k - u.k)[0];
      if (!tail) return {};
      if (Math.hypot(tail.x - p.x, tail.y - p.y) < 20) p.bf = 1.2;
      return K.go(p, tail.x, tail.y);
    },
    floor: field('#4a6b3a'),
    under(ctx, s) { for (const n of s.npcs) { disc(ctx, n.x, n.y, 7, '#9aa0a6'); if (n.owner) ring(ctx, n.x, n.y, 8, K.byId(s, n.owner).color, 2.5); } },
  },
);

// ---------- Cá lớn nuốt cá bé ----------
const fr = w => 5 + Math.sqrt(w) * 2;
const newFish = (s, big) => { const side = Math.random() < 0.5, w = big ? rand(40, 120) : rand(2, 30); return { x: side ? -10 : F + 10, y: rand(20, F - 20), vx: (side ? 1 : -1) * rand(30, 70), vy: rand(-10, 10), w }; };
export const bigFish = K.make(
  { id: 'bigfish', name: 'Cá Lớn Nuốt Cá Bé', desc: 'Ăn cá nhỏ hơn để lớn lên, tránh cá to hơn. Hết giờ ai nặng nhất thắng', help: 'Cần: bơi 8 hướng · B: lướt nhanh', buttons: ['B'] },
  {
    jump: false, noWalk: true, noSeparate: true,
    extra: { w: 10, dash: 0 },
    pos: (i, n) => ({ x: [90, 270, 90, 270][i], y: [90, 270, 270, 90][i] }),
    init(s) { s.fish = Array.from({ length: 14 }, (_, i) => ({ ...newFish(s, i < 3), x: rand(0, F) })); },
    move(s, p, dt) {
      p.dash -= dt;
      if (p.tap.b && p.dash <= 0) { p.kx += p.fx * 300; p.ky += p.fy * 300; p.dash = 1.5; }
      K.walk(p, dt, 150 * (1 - Math.min(0.5, p.w / 400)), 10, 10, F - 10, F - 10);
    },
    update(s, dt, a) {
      for (const f of s.fish) { f.x += f.vx * dt; f.y = clamp(f.y + f.vy * dt, 10, F - 10); }
      s.fish = s.fish.map(f => (f.x < -30 || f.x > F + 30 ? newFish(s, Math.random() < 0.2) : f));
      for (const p of a) {
        const r = fr(p.w);
        s.fish = s.fish.map(f => {
          const fr2 = fr(f.w), d = Math.hypot(f.x - p.x, f.y - p.y);
          if (d > r + fr2 * 0.5) return f;
          if (r > fr2 * 1.15) { p.w += f.w * 0.6; return newFish(s, Math.random() < 0.25); }
          if (fr2 > r * 1.15 && p.inv <= 0) { p.w = Math.max(5, p.w / 2); p.inv = 2; }
          return f;
        });
        for (const q of a) if (q !== p && q.inv <= 0 && K.dist(p, q) < r && r > fr(q.w) * 1.15) { p.w += q.w * 0.5; q.w = Math.max(5, q.w / 2); q.inv = 2; q.x = rand(20, F - 20); q.y = rand(20, F - 20); }
      }
    },
    end: s => K.timeUp(s, 60, p => p.w),
    val: p => Math.round(p.w),
    bot(s, p) {
      const r = fr(p.w);
      const all = [...s.fish.map(f => ({ x: f.x, y: f.y, r: fr(f.w) })), ...K.others(s, p).map(q => ({ x: q.x, y: q.y, r: fr(q.w) }))];
      const danger = all.filter(o => o.r > r * 1.15 && Math.hypot(o.x - p.x, o.y - p.y) < 70 + o.r);
      if (danger.length && p.inv <= 0) { const o = K.nearest(p, danger); return K.flee(p, o.x, o.y, { b: K.press(p, 'b', Math.random() < 0.1) }); }
      const food = K.nearest(p, all.filter(o => r > o.r * 1.15));
      return food ? K.go(p, food.x, food.y) : K.wander(p, 30, 30, F - 30, F - 30);
    },
    bg: '#0a3d62',
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#1e6091');
      for (const f of s.fish) {
        const r = fr(f.w), dir = Math.sign(f.vx);
        ctx.fillStyle = f.w > 40 ? '#c0392b' : '#f6b93b';
        ctx.beginPath(); ctx.ellipse(f.x, f.y, r * 1.3, r, 0, 0, K.TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(f.x - dir * r, f.y); ctx.lineTo(f.x - dir * r * 2, f.y - r * 0.7); ctx.lineTo(f.x - dir * r * 2, f.y + r * 0.7); ctx.fill();
        disc(ctx, f.x + dir * r * 0.6, f.y - r * 0.2, r * 0.18, '#fff');
      }
    },
    drawChar: (ctx, p, me) => K.char(ctx, p, me, fr(p.w)),
  },
);

// ---------- Lăn cầu tuyết ----------
const SR = 170, SC = F / 2;
export const snowballRoll = K.make(
  { id: 'snowball', name: 'Lăn Cầu Tuyết', desc: 'Lăn cho quả cầu tuyết to dần rồi húc đối thủ rơi khỏi sân băng', help: 'Cần: lăn quả cầu tuyết', min: 2, buttons: [] },
  {
    jump: false, noWalk: true, noSeparate: true, limit: 90,
    extra: { size: 11 },
    pos: (i, n) => ({ x: SC + Math.cos((i / n) * K.TAU) * 100, y: SC + Math.sin((i / n) * K.TAU) * 100 }),
    init: s => { s.r = SR; },
    move(s, p, dt) {
      p.vx += p.in.dx * 520 * dt; p.vy += p.in.dy * 520 * dt;
      const k = Math.exp(-1.6 * dt); p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.size = Math.min(30, p.size + Math.hypot(p.vx, p.vy) * dt * 0.012);
    },
    update(s, dt, a) {
      s.r = Math.max(80, SR - Math.max(0, s.t - 30) * 3);
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
        const p = a[i], q = a[j];
        let nx = q.x - p.x, ny = q.y - p.y; const d = Math.hypot(nx, ny) || 0.01, rr = p.size + q.size;
        if (d >= rr) continue;
        nx /= d; ny /= d;
        const mp = p.size ** 2, mq = q.size ** 2, o = rr - d;
        p.x -= nx * o * mq / (mp + mq); p.y -= ny * o * mq / (mp + mq); q.x += nx * o * mp / (mp + mq); q.y += ny * o * mp / (mp + mq);
        const rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (rel <= 0) continue;
        const j2 = (2 * rel) / (mp + mq) * 1.1;
        p.vx -= j2 * mq * nx; p.vy -= j2 * mq * ny; q.vx += j2 * mp * nx; q.vy += j2 * mp * ny;
      }
      for (const p of a) if (Math.hypot(p.x - SC, p.y - SC) > s.r) p.alive = false;
    },
    end: s => K.lastStanding(s, 90, p => p.size),
    val: p => (p.alive ? Math.round(p.size) : '✖'),
    bot(s, p) {
      const d = Math.hypot(p.x - SC, p.y - SC);
      if (d > s.r - 50) return K.go(p, SC, SC);
      const q = K.nearest(p, K.others(s, p));
      if (!q) return {};
      return q.size < p.size * 1.1 || Math.random() < 0.5 ? K.go(p, q.x, q.y) : K.wander(p, SC - 80, SC - 80, SC + 80, SC + 80);
    },
    bg: '#0b1d33',
    floor(ctx, s) { disc(ctx, SC, SC, s.r, '#cfe8ff'); ring(ctx, SC, SC, s.r, '#7fb2e5', 4); },
    drawChar(ctx, p, me) { disc(ctx, p.x, p.y, p.size, '#fdfdfd'); ring(ctx, p.x, p.y, p.size, p.color, 4); if (p.id === me) ring(ctx, p.x, p.y, p.size + 4, '#fff', 2); text(ctx, p.name, p.x, p.y, 9, p.color); },
  },
);

export default [crown, passBomb, brawl, paintBattle, lightTrails, army, bigFish, snowballRoll];
