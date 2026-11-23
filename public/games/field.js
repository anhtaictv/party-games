// Nhóm game chạy trên sân: đua tới đích, né tường, xe tăng, mang đồ về nhà.
import * as K from './kit.js';
const { rand, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;

// ---------- Đèn xanh đèn đỏ ----------
const START = 330, GOAL = 34;
export const redLight = K.make(
  { id: 'redlight', name: 'Đèn Xanh Đèn Đỏ', desc: 'Đèn xanh thì chạy, đèn đỏ mà còn nhúc nhích là về vạch xuất phát', help: 'Cần: chạy, buông ra để đứng yên · B: đấm làm choáng', buttons: ['B'] },
  {
    jump: false, punch: true, speed: 75,
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * Math.min(60, 320 / n), y: START }),
    init: s => { s.light = 'green'; s.lt = rand(2, 4); s.grace = 0; },
    update(s, dt, a) {
      s.lt -= dt; s.grace -= dt;
      if (s.lt <= 0) {
        if (s.light === 'green') { s.light = 'yellow'; s.lt = 0.8; }
        else if (s.light === 'yellow') { s.light = 'red'; s.lt = rand(1.5, 3); s.grace = 0.3; }
        else { s.light = 'green'; s.lt = rand(1.2, 4); }
      }
      for (const p of a) {
        if (s.light === 'red' && s.grace <= 0 && (Math.hypot(p.in.dx, p.in.dy) > 0.15 || p.tap.b)) { p.y = START; p.stun = 0.6; p.caught = 1; }
        p.caught = Math.max(0, (p.caught || 0) - dt);
        if (p.y <= GOAL) return K.finish(s, [p.id]);
      }
    },
    end: s => K.timeUp(s, 60, p => -p.y),
    val: p => `${Math.max(0, Math.round((p.y - GOAL) / 3))}m`,
    bot(s, p) {
      if (s.light === 'green') return { dx: rand(-0.3, 0.3), dy: -1 };
      if (s.light === 'yellow' && Math.random() < 0.7) return { dx: 0, dy: -1 };
      return Math.random() < 0.01 ? { dx: 0, dy: -1 } : {};
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, F, '#c2a46b');
      for (let x = 0; x < F; x += 20) rect(ctx, x, GOAL - 4, 10, 8, (x / 20) % 2 ? '#fff' : '#222');
      line(ctx, 0, START + 14, F, START + 14, '#fff', 2);
    },
    over(ctx, s) { for (const p of s.players) if (p.caught > 0) text(ctx, 'Bị bắt!', p.x, p.y - 30, 11, '#ff5a5f'); },
    screen(ctx, s, W) {
      const c = { green: '#2ecc71', yellow: '#f1c40f', red: '#e74c3c' }[s.light];
      disc(ctx, W - 26, 52, 18, '#111'); disc(ctx, W - 26, 52, 14, c);
    },
  },
);

// ---------- Lỗ trên tường ----------
const newWall = s => {
  const n = s.t > 25 ? 1 : pick([1, 2]), w = Math.max(48, 80 - s.t);
  return { y: -10, sp: 70 + s.t * 1.5, gaps: Array.from({ length: n }, (_, i) => ({ x: n === 1 ? rand(40, F - 40) : i ? rand(220, F - 40) : rand(40, 140), w })) };
};
const inGap = (w, p) => w.gaps.some(g => Math.abs(p.x - g.x) < g.w / 2 - 8);
export const holeInWall = K.make(
  { id: 'holewall', name: 'Lỗ Trên Tường', desc: 'Bức tường lao tới, lách vào lỗ hổng cho kịp', help: 'Cần: chạy tới lỗ hổng · B: lao tới xô người khác', buttons: ['B'] },
  {
    jump: false, punch: true, speed: 140,
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * 50, y: 280 }),
    bounds: [14, 200, F - 14, F - 14],
    init: s => { s.walls = []; s.next = 0.5; },
    update(s, dt, a) {
      if ((s.next -= dt) <= 0) { s.walls.push(newWall(s)); s.next = Math.max(2, 4.5 - s.t * 0.05); }
      for (const w of s.walls) {
        const old = w.y; w.y += w.sp * dt;
        for (const p of a) if (old < p.y && w.y >= p.y && !inGap(w, p) && K.hurt(p, 0.6)) p.ky += 200;
      }
      s.walls = s.walls.filter(w => w.y < F + 20);
    },
    bot(s, p) {
      const w = s.walls.filter(w => w.y < p.y).sort((u, v) => v.y - u.y)[0];
      if (!w) return K.go(p, F / 2, 280);
      const g = w.gaps.reduce((a, b) => (Math.abs(a.x - p.x) < Math.abs(b.x - p.x) ? a : b));
      return K.go(p, g.x, clamp(p.y, 230, 300));
    },
    floor: ctx => rect(ctx, 0, 0, F, F, '#3c4f76'),
    over(ctx, s) {
      for (const w of s.walls) {
        const gs = [...w.gaps].sort((a, b) => a.x - b.x);
        let x = 0;
        for (const g of gs) { rect(ctx, x, w.y - 8, g.x - g.w / 2 - x, 16, '#e0a96d'); x = g.x + g.w / 2; }
        rect(ctx, x, w.y - 8, F - x, 16, '#e0a96d');
      }
    },
  },
);

// ---------- Xe tăng ----------
const BLOCKS = [[80, 80, 50, 20], [230, 80, 50, 20], [80, 260, 50, 20], [230, 260, 50, 20], [165, 150, 30, 60]];
const inBlock = (x, y, pad = 0) => BLOCKS.some(([bx, by, bw, bh]) => x > bx - pad && x < bx + bw + pad && y > by - pad && y < by + bh + pad);
const CORNERS = [[30, 30], [F - 30, F - 30], [30, F - 30], [F - 30, 30]];
export const tanks = K.make(
  { id: 'tanks', name: 'Xe Tăng', desc: 'Lái xe tăng bắn đối thủ, đạn nảy được một lần. Nhiều điểm nhất thắng', help: 'Cần: lái và xoay nòng · B: bắn', buttons: ['B'] },
  {
    jump: false, noWalk: true,
    extra: { cd: 0 },
    pos: i => ({ x: CORNERS[i][0], y: CORNERS[i][1] }),
    init: s => { s.shots = []; },
    move(s, p, dt) {
      const ox = p.x, oy = p.y;
      K.walk(p, dt, 95, 12, 12, F - 12, F - 12);
      if (inBlock(p.x, p.y, 12)) { p.x = ox; p.y = oy; }
      p.cd -= dt;
      if (p.tap.b && p.cd <= 0) { p.cd = 0.6; s.shots.push({ x: p.x + p.fx * 16, y: p.y + p.fy * 16, vx: p.fx * 260, vy: p.fy * 260, o: p.id, b: 1, age: 0 }); }
    },
    update(s, dt, a) {
      for (const b of s.shots) {
        b.age += dt;
        const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
        let hitX = nx < 0 || nx > F || inBlock(nx, b.y), hitY = ny < 0 || ny > F || inBlock(b.x, ny);
        if (hitX || hitY) { if (b.b-- <= 0) { b.dead = true; continue; } if (hitX) b.vx *= -1; if (hitY) b.vy *= -1; continue; }
        b.x = nx; b.y = ny;
        for (const p of a) {
          if (p.inv > 0 || (p.id === b.o && b.age < 0.3) || Math.hypot(p.x - b.x, p.y - b.y) > 14) continue;
          b.dead = true;
          if (p.id !== b.o) K.byId(s, b.o).score++;
          const c = pick(CORNERS); p.x = c[0]; p.y = c[1]; p.inv = 1.5;
        }
      }
      s.shots = s.shots.filter(b => !b.dead);
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const q = K.nearest(p, K.others(s, p).filter(q => q.inv <= 0));
      if (!q) return K.wander(p, 30, 30, F - 30, F - 30);
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      const aim = (dx * p.fx + dy * p.fy) / d;
      const mv = d > 120 || aim < 0.9 ? K.go(p, q.x, q.y) : { dx: (dx / d) * 0.25, dy: (dy / d) * 0.25 };
      return { ...mv, b: K.press(p, 'b', aim > 0.97 && Math.random() < 0.5) };
    },
    floor(ctx) { rect(ctx, 0, 0, F, F, '#6b705c'); for (const [x, y, w, h] of BLOCKS) rect(ctx, x, y, w, h, '#3d405b'); },
    under(ctx, s) { for (const b of s.shots) disc(ctx, b.x, b.y, 4, '#222'); },
    drawChar(ctx, p, me) {
      ctx.globalAlpha = p.inv > 0 && Math.floor(p.inv * 10) % 2 ? 0.4 : 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.fy, p.fx));
      rect(ctx, -13, -11, 26, 22, p.color); rect(ctx, -13, -13, 26, 4, '#222'); rect(ctx, -13, 9, 26, 4, '#222');
      disc(ctx, 0, 0, 7, '#0004'); rect(ctx, 0, -2.5, 18, 5, '#333');
      ctx.restore();
      if (p.id === me) ring(ctx, p.x, p.y, 19, '#fff', 1.5);
      text(ctx, p.name, p.x, p.y - 22, 9);
      ctx.globalAlpha = 1;
    },
  },
);

// ---------- Mang đồ về nhà (3 game) ----------
const HOME = 70;
const homeOf = i => [[0, 0], [F - HOME, F - HOME], [0, F - HOME], [F - HOME, 0]][i];
const inHome = (p, i) => { const [hx, hy] = homeOf(i); return p.x > hx && p.x < hx + HOME && p.y > hy && p.y < hy + HOME; };
function carry(meta, { steal, chickens, goal, icon }) {
  const newItem = () => ({ x: rand(110, F - 110), y: rand(110, F - 110), by: 0, cd: 0, wx: rand(90, F - 90), wy: rand(90, F - 90) });
  return K.make(
    { buttons: ['B'], ...meta },
    {
      jump: false, punch: true, speed: 125,
      pos: i => ({ x: homeOf(i)[0] + HOME / 2, y: homeOf(i)[1] + HOME / 2 }),
      init: s => { s.items = Array.from({ length: 6 }, newItem); },
      update(s, dt, a) {
        for (const it of s.items) {
          it.cd -= dt;
          const c = K.byId(s, it.by);
          if (c && (c.stun > 0 || !c.alive)) { it.by = 0; it.cd = 0.5; it.x = clamp(c.x + rand(-30, 30), 20, F - 20); it.y = clamp(c.y + rand(-30, 30), 20, F - 20); }
          else if (c) { it.x = c.x; it.y = c.y - 18; }
          else if (chickens) {
            const q = K.nearest(it, a);
            if (q && K.dist(q, it) < 50) { const f = K.flee(it, q.x, q.y); it.x += f.dx * 70 * dt; it.y += f.dy * 70 * dt; }
            else { const g = K.go(it, it.wx, it.wy); it.x += (g.dx || 0) * 30 * dt; it.y += (g.dy || 0) * 30 * dt; if (!g.dx) { it.wx = rand(40, F - 40); it.wy = rand(40, F - 40); } }
            it.x = clamp(it.x, 10, F - 10); it.y = clamp(it.y, 10, F - 10);
          }
        }
        s.players.forEach((p, i) => {
          if (!p.alive) return;
          const mine = s.items.find(it => it.by === p.id);
          if (mine && inHome(p, i)) { p.score++; s.items.splice(s.items.indexOf(mine), 1); s.items.push(newItem()); return; }
          if (mine || p.stun > 0) return;
          const it = s.items.find(it => !it.by && it.cd <= 0 && !s.players.some((q, j) => inHome(it, j)) && Math.hypot(it.x - p.x, it.y - (p.y)) < 20);
          if (it) { it.by = p.id; return; }
          if (steal) s.players.forEach((q, j) => { if (q !== p && q.score > 0 && inHome(p, j) && !s.items.some(it => it.by === p.id)) { q.score--; s.items.push({ ...newItem(), by: p.id }); } });
        });
        if (goal) { const w = s.players.find(p => p.score >= goal); if (w) K.finish(s, [w.id]); }
      },
      end: s => K.timeUp(s, 60, p => p.score),
      val: p => (goal ? `${p.score}/${goal}` : p.score),
      bot(s, p) {
        const i = s.players.indexOf(p), [hx, hy] = homeOf(i);
        if (s.items.some(it => it.by === p.id)) return K.go(p, hx + HOME / 2, hy + HOME / 2);
        const carrier = K.nearest(p, K.others(s, p).filter(q => s.items.some(it => it.by === q.id)));
        if (carrier && K.dist(p, carrier) < 60) return K.go(p, carrier.x, carrier.y, { b: K.press(p, 'b', K.dist(p, carrier) < 30) });
        const free = K.nearest(p, s.items.filter(it => !it.by));
        if (steal && (!free || K.dist(p, free) > 150)) {
          const rich = s.players.filter(q => q !== p && q.score > 0).sort((u, v) => v.score - u.score)[0];
          if (rich) { const [rx, ry] = homeOf(s.players.indexOf(rich)); return K.go(p, rx + HOME / 2, ry + HOME / 2); }
        }
        return free ? K.go(p, free.x, free.y) : K.wander(p, 60, 60, F - 60, F - 60);
      },
      floor(ctx, s) {
        rect(ctx, 0, 0, F, F, '#5b8c51');
        s.players.forEach((p, i) => { const [hx, hy] = homeOf(i); rect(ctx, hx, hy, HOME, HOME, p.color + '66'); text(ctx, `${p.score}`, hx + HOME / 2, hy + HOME / 2, 18, '#fff'); });
      },
      over(ctx, s) { for (const it of s.items) text(ctx, icon, it.x, it.y, 18); },
      extraHud: s => (goal ? '' : `⏱ ${K.left(s, 60)}`),
    },
  );
}
export const fruitThief = carry(
  { id: 'fruitthief', name: 'Trộm Trái Cây', desc: 'Mang trái cây về nhà và trộm của nhà người khác, ai đủ 5 quả trước thắng', help: 'Cần: nhặt và chạy về nhà · vào nhà người khác để trộm · B: xô rơi đồ', min: 2 },
  { steal: true, goal: 5, icon: '🍎' },
);
export const harvest = carry(
  { id: 'harvest', name: 'Mùa Thu Hoạch', desc: 'Thu hoạch rau quả mang về nhà, hết giờ ai nhiều nhất thắng', help: 'Cần: nhặt và chạy về nhà · B: xô rơi đồ' },
  { steal: false, icon: '🥕' },
);
export const chickenCatch = carry(
  { id: 'chicken', name: 'Bắt Gà', desc: 'Bắt gà chạy lung tung mang về chuồng, được trộm gà chuồng khác', help: 'Cần: lại gần gà để bắt, mang về chuồng · B: xô rơi gà', min: 2 },
  { steal: true, chickens: true, icon: '🐔' },
);

// ---------- Cướp ngân hàng ----------
const LANES = [90, 130, 170, 210, 250], VAULT = 50, BANK = 310;
export const cashGrab = K.make(
  { id: 'cashgrab', name: 'Chở Tiền Qua Phố', desc: 'Lấy túi tiền ở kho, băng qua đường đầy xe về ngân hàng', help: 'Cần: băng qua đường · B: lấy túi tiền ở kho', buttons: ['B'] },
  {
    jump: false, speed: 110,
    extra: { bag: false },
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * Math.min(60, 320 / n), y: 335 }),
    init(s) {
      s.cars = [];
      LANES.forEach((y, l) => { const dir = l % 2 ? 1 : -1, sp = rand(60, 130); for (let k = 0; k < 3; k++) s.cars.push({ x: rand(0, F), y, dir, sp, w: rand(34, 50) }); });
    },
    update(s, dt, a) {
      for (const c of s.cars) { c.x += c.dir * c.sp * (1 + s.t / 60) * dt; if (c.x > F + 40) c.x = -40; if (c.x < -40) c.x = F + 40; }
      for (const p of a) {
        if (p.tap.b && p.y < VAULT && !p.bag) p.bag = true;
        if (p.bag && p.y > BANK) { p.bag = false; p.score++; }
        if (p.inv <= 0 && s.cars.some(c => Math.abs(c.y - p.y) < 16 && Math.abs(c.x - p.x) < c.w / 2 + 10)) { p.bag = false; p.inv = 1.5; p.stun = 0.8; p.y = 335; }
      }
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => `${p.score}${p.bag ? '💰' : ''}`,
    bot(s, p) {
      const up = !p.bag, ty = up ? 25 : 335;
      const nextY = p.y + (up ? -26 : 26);
      const lane = LANES.find(y => Math.abs(y - nextY) < 18);
      const busy = lane && s.cars.some(c => c.y === lane && (p.x - c.x) * c.dir > -30 && (p.x - c.x) * c.dir < 90);
      if (busy && !LANES.some(y => Math.abs(y - p.y) < 18)) return { b: K.press(p, 'b', up && p.y < VAULT) };
      return K.go(p, p.x, ty, { b: K.press(p, 'b', up && p.y < VAULT) });
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, VAULT, '#b8860b'); text(ctx, 'KHO TIỀN', F / 2, VAULT / 2, 14, '#fff');
      rect(ctx, 0, VAULT, F, BANK - VAULT, '#555');
      for (const y of LANES) for (let x = 0; x < F; x += 30) rect(ctx, x, y + 19, 15, 2, '#ddd');
      rect(ctx, 0, BANK, F, F - BANK, '#2e86ab'); text(ctx, 'NGÂN HÀNG', F / 2, BANK + 10, 11, '#fff');
    },
    over(ctx, s) {
      for (const c of s.cars) { rect(ctx, c.x - c.w / 2, c.y - 12, c.w, 24, '#e63946'); rect(ctx, c.x - c.w / 4, c.y - 9, c.w / 2, 18, '#a8dadc'); }
      for (const p of s.players) if (p.bag && p.alive) text(ctx, '💰', p.x, p.y - 24, 14);
    },
  },
);

export default [redLight, holeInWall, tanks, fruitThief, harvest, chickenCatch, cashGrab];
