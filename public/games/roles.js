// Game phân vai / đổi điều khiển: bốn chân, ai là người thật, quán trà sữa, buộc dây, đổi máy.
import * as K from './kit.js';
const { rand, randi, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;

// ---------- Bốn chân (cùng phe) ----------
const DIRS = [['lên', 0, -1], ['phải', 1, 0], ['xuống', 0, 1], ['trái', -1, 0]];
const myDirs = (s, p) => DIRS.filter((_, k) => k % s.players.length === s.players.indexOf(p));
const WALLS4 = [[100, 90, 160, 14], [40, 200, 100, 14], [220, 200, 100, 14], [150, 280, 14, 70]];
const TRAPS = [[60, 300], [300, 300], [180, 138], [300, 60]].map(([x, y]) => ({ x, y }));
const hitWall = (x, y, r = 16) => x < r || y < r || x > F - r || y > F - r || WALLS4.some(([wx, wy, ww, wh]) => x > wx - r && x < wx + ww + r && y > wy - r && y < wy + wh + r);
export const fourLegs = K.simple(
  { id: 'fourlegs', name: 'Bốn Chân', desc: 'Cả nhóm cùng điều khiển một con vật, mỗi người chỉ đẩy được theo hướng của mình. Nhặt sao, đụng tường hay dính bẫy là rơi sao', help: 'Cần: chỉ hướng được giao cho a mới có tác dụng', buttons: [] },
  {
    init(s) { s.pet = { x: 180, y: 330, fx: 0, fy: -1, bump: 0 }; s.star = { x: 60, y: 60 }; s.stars = 0; },
    update(s, dt) {
      const pet = s.pet;
      let vx = 0, vy = 0;
      for (const p of s.players) for (const [, dx, dy] of myDirs(s, p)) { const v = Math.max(0, p.in.dx * dx + p.in.dy * dy); vx += dx * v; vy += dy * v; }
      const l = Math.hypot(vx, vy); if (l > 1) { vx /= l; vy /= l; }
      if (l > 0.2) { pet.fx = vx / l; pet.fy = vy / l; }
      pet.bump = Math.max(0, pet.bump - dt);
      // trượt dọc tường; chỉ rơi sao khi lao thẳng vào tường
      const nx = pet.x + vx * 110 * dt, ny = pet.y + vy * 110 * dt;
      const bx = hitWall(nx, pet.y), by = hitWall(pet.x, ny);
      if (!bx) pet.x = nx;
      if (!by) pet.y = ny;
      if (pet.bump <= 0 && ((bx && Math.abs(vx) > 0.8) || (by && Math.abs(vy) > 0.8))) { s.stars = Math.max(0, s.stars - 1); pet.bump = 1; }
      if (pet.bump <= 0 && TRAPS.some(t => K.dist(t, pet) < 20)) { s.stars = Math.max(0, s.stars - 2); pet.bump = 1.5; }
      if (K.dist(pet, s.star) < 22) { s.stars++; do { s.star = { x: rand(30, F - 30), y: rand(30, F - 30) }; } while (hitWall(s.star.x, s.star.y, 20) || TRAPS.some(t => K.dist(t, s.star) < 40)); }
      for (const p of s.players) p.score = s.stars;
      if (s.t >= 60) { const st = s.stars >= 12 ? 3 : s.stars >= 8 ? 2 : s.stars >= 4 ? 1 : 0; K.finish(s, st ? s.players.map(p => p.id) : [], `${'⭐'.repeat(st) || 'Chưa được sao nào'} · nhặt ${s.stars} sao`); }
    },
    bot(s, p) {
      // tìm đường trên lưới 20px, tránh tường và bẫy
      const pet = s.pet, G = 18, cs = F / G, cell = o => [clamp(Math.floor(o.x / cs), 0, G - 1), clamp(Math.floor(o.y / cs), 0, G - 1)];
      const bad = (x, y) => hitWall((x + 0.5) * cs, (y + 0.5) * cs, 18) || TRAPS.some(t => Math.hypot(t.x - (x + 0.5) * cs, t.y - (y + 0.5) * cs) < 26);
      const [sx, sy] = cell(pet), [gx, gy] = cell(s.star), prev = new Map([[sy * G + sx, -1]]), q = [[sx, sy]];
      while (q.length) {
        const [x, y] = q.shift();
        if (x === gx && y === gy) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = ny * G + nx; if (nx >= 0 && ny >= 0 && nx < G && ny < G && !prev.has(k) && !bad(nx, ny)) { prev.set(k, y * G + x); q.push([nx, ny]); } }
      }
      let k = gy * G + gx;
      if (!prev.has(k)) return {};
      while (prev.get(k) !== -1 && prev.get(prev.get(k)) !== -1) k = prev.get(k);
      const t = prev.get(k) === -1 ? s.star : { x: ((k % G) + 0.5) * cs, y: (Math.floor(k / G) + 0.5) * cs };
      if (Math.random() < 0.1) return {};
      return K.go(pet, t.x, t.y);
    },
    val: () => '',
    extraHud: s => `⭐ ${s.stars} · ⏱ ${K.left(s, 60)}`,
    draw(ctx, s, me) {
      rect(ctx, 0, 0, F, F, '#c5e1a5');
      for (const [x, y, w, h] of WALLS4) rect(ctx, x, y, w, h, '#6d4c41');
      for (const t of TRAPS) text(ctx, '🪤', t.x, t.y, 22);
      text(ctx, '⭐', s.star.x, s.star.y, 22);
      const pet = s.pet;
      DIRS.forEach(([, dx, dy], k) => { const o = s.players[k % s.players.length]; disc(ctx, pet.x + dx * 18, pet.y + dy * 18, 7, o.color); });
      K.char(ctx, { ...pet, z: 0, inv: pet.bump, stun: 0, punch: 0, id: -1, name: '' }, me, 17, '#ffcc80');
      const mine = K.byId(s, me);
      if (mine) text(ctx, `A đẩy: ${myDirs(s, mine).map(d => d[0]).join(', ')}`, F / 2, F - 10, 12, mine.color);
    },
  },
);
fourLegs.meta.max = 4;

// ---------- Ai là người thật ----------
const STATIONS = [[60, 60], [300, 60], [60, 300], [300, 300]].map(([x, y]) => ({ x, y }));
const hunterOf = s => s.players[(s.round - 1) % s.players.length];
const crowdStep = (c, dt, speed) => {
  if (c.pause > 0) { c.pause -= dt; return; }
  const g = K.go(c, c.wx, c.wy);
  if (!g.dx && !g.dy) { c.pause = rand(0.5, 2.5); c.wx = rand(20, F - 20); c.wy = rand(20, F - 20); if (Math.random() < 0.25) { const st = pick(STATIONS); c.wx = st.x + rand(-8, 8); c.wy = st.y + rand(-8, 8); } return; }
  c.x += g.dx * speed * dt; c.y += g.dy * speed * dt; c.fx = g.dx; c.fy = g.dy;
};
export const realOne = K.simple(
  { id: 'realone', name: 'Ai Là Người Thật', desc: 'Người trốn trà trộn giữa đám người máy và làm nhiệm vụ ở 4 ngôi sao. Thợ săn chỉ có 3 phát, bắn nhầm máy là phí đạn', help: 'Người trốn: cần đi, giữ B ở ngôi sao, Y vẫy tay · Thợ săn: cần ngắm, B bắn', min: 2, buttons: ['B', 'Y'] },
  {
    init(s) {
      s.npcs = Array.from({ length: 10 }, () => ({ x: rand(20, F - 20), y: rand(20, F - 20), wx: rand(20, F - 20), wy: rand(20, F - 20), pause: rand(0, 2), fx: 0, fy: 1, wave: 0 }));
      s.done = [0, 0, 0, 0]; s.shots = 3; s.flash = null; s.aim = { x: F / 2, y: F / 2 };
      for (const p of s.players) Object.assign(p, { x: rand(40, F - 40), y: rand(40, F - 40), wave: 0, hold: 0 });
    },
    update(s, dt) {
      const h = hunterOf(s);
      for (const c of s.npcs) { crowdStep(c, dt, 45); c.wave = Math.max(0, c.wave - dt); if (Math.random() < 0.002) c.wave = 1; }
      s.flash = s.flash && s.flash.t > 0 ? { ...s.flash, t: s.flash.t - dt } : null;
      s.aim.x = clamp(s.aim.x + h.in.dx * 170 * dt, 0, F); s.aim.y = clamp(s.aim.y + h.in.dy * 170 * dt, 0, F);
      if (h.tap.b && s.shots > 0) {
        const all = [...s.npcs, ...s.players.filter(p => p !== h && p.alive)];
        const t = K.nearest(s.aim, all);
        s.shots--;
        if (t && K.dist(t, s.aim) < 16) {
          if (t.id) { t.alive = false; s.flash = { t: 1, txt: `Trúng ${t.name}!`, c: '#ff5a5f' }; }
          else { s.npcs.splice(s.npcs.indexOf(t), 1); s.flash = { t: 1, txt: 'Bắn nhầm người máy!', c: '#ffd166' }; }
        } else s.flash = { t: 1, txt: 'Trượt!', c: '#aaa' };
      }
      for (const p of s.players) {
        if (p === h || !p.alive) continue;
        K.walk(p, dt, 45, 10, 10, F - 10, F - 10);
        p.wave = p.tap.y ? 1 : Math.max(0, p.wave - dt);
        const st = STATIONS.findIndex(o => K.dist(o, p) < 18);
        p.hold = st >= 0 && p.in.b && s.done[st] < 1 ? p.hold + dt : 0;
        if (st >= 0 && p.in.b) s.done[st] = Math.min(1, s.done[st] + dt / 3);
      }
      const hiders = s.players.filter(p => p !== h);
      if (s.done.every(d => d >= 1)) K.finish(s, hiders.map(p => p.id), 'Người trốn hoàn thành nhiệm vụ!');
      else if (hiders.every(p => !p.alive)) K.finish(s, [h.id], 'Thợ săn bắt được hết!');
      else if (s.shots <= 0 && !s.flash) K.finish(s, hiders.filter(p => p.alive).map(p => p.id), 'Thợ săn hết đạn!');
      else if (s.t >= 75) K.finish(s, [h.id], 'Hết giờ, nhiệm vụ chưa xong!');
    },
    bot(s, p) {
      const h = hunterOf(s);
      if (p === h) {
        const sus = [...s.players.filter(q => q !== h && q.alive && q.hold > 1.2), ...s.npcs.filter(c => c.pause > 0 && STATIONS.some(o => K.dist(o, c) < 18) && Math.random() < 0.004)];
        const t = sus[0] ?? (s.t > 50 ? pick([...s.npcs, ...s.players.filter(q => q !== h && q.alive)]) : null);
        if (!t) return K.go(s.aim, F / 2 + Math.sin(s.t) * 100, F / 2 + Math.cos(s.t * 0.7) * 100);
        const g = K.go(s.aim, t.x, t.y);
        return { ...g, b: K.press(p, 'b', K.dist(s.aim, t) < 8) };
      }
      const st = STATIONS.find((o, i) => s.done[i] < 1 && K.dist(o, p) < 120) ?? STATIONS.find((o, i) => s.done[i] < 1);
      if (st && K.dist(st, p) < 14) return { b: true };
      return st ? { ...K.go(p, st.x, st.y), y: K.press(p, 'y', Math.random() < 0.003) } : {};
    },
    val: (p) => (p.alive ? '' : '✖'),
    extraHud: s => `🎯 ${hunterOf(s).name} · ${s.shots} phát · ⏱ ${K.left(s, 75)}`,
    draw(ctx, s, me) {
      const h = hunterOf(s);
      rect(ctx, 0, 0, F, F, '#b0bec5');
      STATIONS.forEach((o, i) => { disc(ctx, o.x, o.y, 18, s.done[i] >= 1 ? '#66bb6a' : '#fff59d'); ctx.beginPath(); ctx.arc(o.x, o.y, 20, -Math.PI / 2, -Math.PI / 2 + K.TAU * s.done[i]); ctx.strokeStyle = '#43a047'; ctx.lineWidth = 4; ctx.stroke(); text(ctx, '⭐', o.x, o.y, 14); });
      const crowd = [...s.npcs, ...s.players.filter(p => p !== h && p.alive)];
      for (const c of crowd) {
        K.char(ctx, { ...c, z: 0, stun: 0, punch: 0, inv: 0, alive: true }, null, 12, '#78909c', '');
        if (c.wave > 0) text(ctx, '👋', c.x + 12, c.y - 12, 12);
        if (c.id && c.id === me) ring(ctx, c.x, c.y, 15, '#fff', 2);
      }
      ring(ctx, s.aim.x, s.aim.y, 14, h.color, 2); line(ctx, s.aim.x - 18, s.aim.y, s.aim.x + 18, s.aim.y, h.color, 1.5); line(ctx, s.aim.x, s.aim.y - 18, s.aim.x, s.aim.y + 18, h.color, 1.5);
      if (s.flash) text(ctx, s.flash.txt, F / 2, 30, 18, s.flash.c);
      if (me === h.id) text(ctx, 'A là thợ săn', F / 2, F - 10, 12, h.color);
      else if (K.byId(s, me)) text(ctx, 'A là người trốn (viền trắng)', F / 2, F - 10, 12);
    },
  },
);

// ---------- Quán trà sữa ----------
const TOPS = [['🧋', 'Trân châu'], ['🍓', 'Dâu'], ['🥭', 'Xoài'], ['🍵', 'Matcha'], ['🍫', 'Sô cô la'], ['🥥', 'Dừa']];
const SPOTS = [[40, 70], [180, 40], [320, 70], [40, 210], [320, 210], [180, 160]].map(([x, y]) => ({ x, y }));
const COUNTER = { x: 180, y: 320 };
const newOrder = s => { s.order = [randi(0, 5), randi(0, 5), randi(0, 5)]; s.show = 3.5; s.served = []; s.ot = 0; for (const p of s.players) { p.cup = []; p.memo = s.order.map(t => (Math.random() < 0.9 ? t : randi(0, 5))); } };
const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
export const bubbleTea = K.make(
  { id: 'bubbletea', name: 'Quán Trà Sữa', desc: 'Nhớ đơn hàng, chạy lấy đúng topping rồi mang ra quầy. Phục vụ trước được nhiều điểm hơn. 5 đơn', help: 'Cần: chạy tới quầy topping · B: lấy topping / phục vụ ở quầy thu ngân', buttons: ['B'] },
  {
    jump: false, speed: 140, limit: 200,
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * 40, y: 280, cup: [], bad: 0 }),
    init: s => { s.n = 1; newOrder(s); },
    update(s, dt, a) {
      s.show -= dt; s.ot += dt;
      for (const p of a) {
        p.bad = Math.max(0, p.bad - dt);
        if (!p.tap.b || s.show > 0 || s.served.includes(p.id)) continue;
        const sp = SPOTS.findIndex(o => K.dist(o, p) < 26);
        if (sp >= 0 && p.cup.length < 3) p.cup.push(sp);
        else if (K.dist(COUNTER, p) < 34 && p.cup.length) {
          if (same(p.cup, s.order)) { p.score += [3, 2, 1, 1][s.served.length]; s.served.push(p.id); } else p.bad = 1;
          p.cup = [];
        }
      }
      if (s.served.length >= a.length || s.ot > 30) { if (++s.n > 5) return K.finish(s, K.top(s.players, p => p.score)); newOrder(s); }
    },
    end: () => {},
    val: p => p.score,
    extraHud: s => `Đơn ${Math.min(5, s.n)}/5${s.show > 0 ? ' · Nhớ đơn!' : ` · ⏱ ${Math.max(0, Math.ceil(30 - s.ot))}`}`,
    bot(s, p) {
      if (s.show > 0 || s.served.includes(p.id)) return {};
      const need = [...p.memo];
      for (const t of p.cup) { const i = need.indexOf(t); if (i >= 0) need.splice(i, 1); }
      const t = need.length && p.cup.length < 3 ? SPOTS[need[0]] : COUNTER;
      return K.go(p, t.x, t.y, { b: K.press(p, 'b', K.dist(t, p) < 20) });
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#ffe0b2');
      SPOTS.forEach((o, i) => { disc(ctx, o.x, o.y, 24, '#fff'); text(ctx, TOPS[i][0], o.x, o.y, 22); });
      rect(ctx, COUNTER.x - 50, COUNTER.y - 12, 100, 30, '#8d6e63'); text(ctx, 'QUẦY', COUNTER.x, COUNTER.y + 3, 12);
      if (s.show > 0) { rect(ctx, 60, 100, 240, 80, '#000c'); text(ctx, 'Đơn hàng:', 180, 118, 13); s.order.forEach((t, i) => text(ctx, TOPS[t][0], 130 + i * 50, 155, 30)); }
    },
    over(ctx, s) {
      for (const p of s.players) {
        p.cup.forEach((t, i) => text(ctx, TOPS[t][0], p.x - 14 + i * 14, p.y + 22, 11));
        if (p.bad) text(ctx, 'Sai đơn!', p.x, p.y - 30, 11, '#ff5a5f');
        if (s.served.includes(p.id)) text(ctx, '✔', p.x, p.y - 30, 14, '#43a047');
      }
    },
  },
);

// ---------- Buộc dây ----------
const HALF = F / 2;
const partner = (s, p) => s.players[s.players.indexOf(p) ^ 1];
const teamOf = (s, p) => Math.floor(s.players.indexOf(p) / 2);
export const tiedTogether = K.make(
  { id: 'tied', name: 'Buộc Dây', desc: 'Hai người một đội buộc chung sợi dây thun, chạy lệch nhau quá xa là dây giật cả hai. Đội nào lên đích trước thắng', help: 'Cần: chạy 8 hướng · Y: nhảy qua rào, hố · B: kéo đồng đội / bấm liên tục để kéo bạn lên khỏi hố', min: 4, max: 4, buttons: ['B', 'Y'] },
  {
    noWalk: true, limit: 90,
    pos: (i) => ({ x: (Math.floor(i / 2) ? HALF : 0) + (i % 2 ? 120 : 60), y: 335, hole: 0, mash: 0 }),
    init(s) {
      s.obs = [];
      for (let y = 280; y > 60; y -= 55) {
        const fence = Math.random() < 0.5, x = rand(20, HALF - 70);
        s.obs.push(fence ? { y, fence: true } : { y, x, r: 18 }, ...(fence ? [] : [{ y: y - 10, x: HALF - 20 - (x - 20), r: 14 }]));
      }
    },
    move(s, p, dt) {
      const t = teamOf(s, p), x0 = t * HALF + 12, x1 = (t + 1) * HALF - 12;
      if (p.hole > 0) { p.hole -= dt; const q = partner(s, p); if (q.tap.b && ++p.mash >= 5) p.hole = 0; return; }
      K.walk(p, dt, 115, x0, 20, x1, F - 12);
      const q = partner(s, p), d = K.dist(p, q);
      if (d > 70) { const k = (d - 70) * 4; p.kx += ((q.x - p.x) / d) * k * dt * 10; p.ky += ((q.y - p.y) / d) * k * dt * 10; }
      if (p.tap.b && q.hole <= 0) { q.kx += ((p.x - q.x) / (d || 1)) * 200; q.ky += ((p.y - q.y) / (d || 1)) * 200; }
      for (const o of s.obs) {
        if (o.fence) { if (!K.air(p) && Math.abs(p.y - o.y) < 6) p.y = o.y + 7; }
        else if (!K.air(p) && Math.hypot(p.x - (t * HALF + o.x), p.y - o.y) < o.r) { p.hole = 4; p.mash = 0; p.y = o.y + o.r + 4; }
      }
    },
    update(s) {
      for (const t of [0, 1]) { const [a, b] = s.players.slice(t * 2, t * 2 + 2); if (a.y < 30 && b.y < 30) return K.finish(s, [a.id, b.id], `Đội ${t + 1} về đích!`); }
    },
    end: s => K.timeUp(s, 90, p => -(p.y + partner(s, p).y)),
    val: p => (p.hole > 0 ? 'kẹt hố!' : ''),
    bot(s, p) {
      const t = teamOf(s, p), q = partner(s, p);
      if (q.hole > 0) return { ...K.go(p, q.x, q.y), b: K.press(p, 'b', true) };
      if (K.dist(p, q) > 55) return K.go(p, q.x, q.y);
      const o = s.obs.filter(o => o.y < p.y).sort((a, b) => b.y - a.y)[0];
      if (!o) return { dy: -1 };
      if (o.fence) return { dy: -1, y: K.press(p, 'y', p.y - o.y < 22) };
      const ox = t * HALF + o.x, side = p.x < ox ? -1 : 1;
      return Math.abs(p.x - ox) < o.r + 14 && p.y - o.y < 50 ? { dx: side, dy: -0.3 } : { dy: -1 };
    },
    floor(ctx, s) {
      for (const t of [0, 1]) {
        rect(ctx, t * HALF, 0, HALF, F, t ? '#c8e6c9' : '#ffe0b2');
        rect(ctx, t * HALF, 16, HALF, 14, '#fff'); text(ctx, 'ĐÍCH', t * HALF + HALF / 2, 23, 10, '#222');
        for (const o of s.obs) o.fence ? rect(ctx, t * HALF + 4, o.y - 3, HALF - 8, 6, '#8d6e63') : disc(ctx, t * HALF + o.x, o.y, o.r, '#3e2723');
      }
      rect(ctx, HALF - 1, 0, 2, F, '#333');
    },
    under(ctx, s) { for (const t of [0, 1]) { const [a, b] = s.players.slice(t * 2, t * 2 + 2); line(ctx, a.x, a.y - a.z, b.x, b.y - b.z, K.dist(a, b) > 70 ? '#ff5a5f' : '#fff', 2); } },
  },
);

// ---------- Đổi máy ----------
function shuffleCtrl(s) {
  const n = s.players.length, idx = s.players.map((_, i) => i);
  if (n > 1) { do K.shuffle(idx); while (idx.some((v, i) => v === i)); }
  s.ctrl = Object.fromEntries(s.players.map((p, i) => [p.id, idx[i]]));
  s.swap = 10;
}
export const padSwap = K.simple(
  { id: 'padswap', name: 'Đổi Máy', desc: 'Mỗi người lái nhân vật của người khác, cứ 10 giây đổi một lần. Sao mà nhân vật màu của a nhặt được mới tính cho a', help: 'Cần: lái nhân vật có viền màu của a', buttons: [] },
  {
    init(s) { s.stars = []; shuffleCtrl(s); s.players.forEach((p, i) => Object.assign(p, { x: 60 + i * 80, y: 180 })); },
    update(s, dt) {
      if ((s.swap -= dt) <= 0) shuffleCtrl(s);
      while (s.stars.length < 5) s.stars.push({ x: rand(20, F - 20), y: rand(20, F - 20) });
      for (const d of s.players) {
        const c = s.players[s.ctrl[d.id]];
        c.x = clamp(c.x + d.in.dx * 130 * dt, 12, F - 12); c.y = clamp(c.y + d.in.dy * 130 * dt, 12, F - 12);
        if (Math.hypot(d.in.dx, d.in.dy) > 0.2) { const l = Math.hypot(d.in.dx, d.in.dy); c.fx = d.in.dx / l; c.fy = d.in.dy / l; }
      }
      for (const c of s.players) s.stars = s.stars.filter(st => (K.dist(st, c) < 18 ? (c.score++, false) : true));
      K.timeUp(s, 45, p => p.score);
    },
    bot(s, p) { const c = s.players[s.ctrl[p.id]], st = K.nearest(c, s.stars); return st ? K.go(c, st.x, st.y) : {}; },
    extraHud: (s, me) => { const d = K.byId(s, me); return d ? `A đang lái: ${s.players[s.ctrl[d.id]].name} · đổi sau ${Math.ceil(s.swap)}s` : ''; },
    draw(ctx, s, me) {
      rect(ctx, 0, 0, F, F, '#d1c4e9');
      for (const st of s.stars) text(ctx, '⭐', st.x, st.y, 18);
      for (const c of s.players) K.char(ctx, { ...c, z: 0, stun: 0, punch: 0, inv: 0 }, null, 14);
      const d = K.byId(s, me);
      if (d) { const c = s.players[s.ctrl[d.id]]; ring(ctx, c.x, c.y, 19, d.color, 4); ring(ctx, c.x, c.y, 23, '#fff', 1.5); }
    },
  },
);

export default [fourLegs, realOne, bubbleTea, tiedTogether, padSwap];
