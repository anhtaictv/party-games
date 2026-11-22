// Nhóm game chạy theo làn / bay ngang / qua cầu.
import * as K from './kit.js';
const { rand, randi, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;
const face = (ctx, p, x, y, me, r = 14, z = 0) => K.char(ctx, { ...p, x, y, z, stun: 0, punch: 0 }, me, r);
const laneH = s => F / s.players.length;

// ---------- Chim vỗ cánh ----------
export const flappy = K.simple(
  { id: 'flappy', name: 'Chim Vỗ Cánh', desc: 'Vỗ cánh bay qua khe giữa các ống, đụng ống hay chạm đất mất 1 mạng', help: 'Y: vỗ cánh bay lên', buttons: ['Y'] },
  {
    init: s => { s.pipes = []; s.next = 0.5; s.players.forEach((p, i) => Object.assign(p, { x: 70 + i * 22, y: 160, vy: 0, fx: 1, fy: 0 })); },
    update(s, dt) {
      if ((s.next -= dt) <= 0) { s.pipes.push({ x: F + 30, gy: rand(90, 270), gw: Math.max(85, 120 - s.t) }); s.next = 1.7; }
      const sp = 110 + s.t;
      for (const o of s.pipes) o.x -= sp * dt;
      s.pipes = s.pipes.filter(o => o.x > -40);
      for (const p of K.alive(s)) {
        K.tick(p, dt);
        if (p.tap.y) p.vy = -230;
        p.vy += 700 * dt; p.y += p.vy * dt;
        const hitPipe = s.pipes.some(o => Math.abs(o.x - p.x) < 28 && Math.abs(p.y - o.gy) > o.gw / 2 - 10);
        if (p.y > F - 22 || p.y < 10 || hitPipe) { if (K.hurt(p, 1.5)) { p.y = 160; p.vy = 0; } else if (p.y > F - 22) { p.y = F - 22; p.vy = 0; } }
      }
      K.lastStanding(s, 60);
    },
    bot(s, p) {
      const o = s.pipes.find(o => o.x > p.x - 25) ?? { gy: 180 };
      return { y: K.press(p, 'y', p.y > o.gy + 8 && p.vy > -40) };
    },
    val: K.hearts,
    extraHud: s => `⏱ ${K.left(s, 60)}`,
    bg: '#4fc3f7',
    draw(ctx, s, me) {
      for (const o of s.pipes) { rect(ctx, o.x - 22, 0, 44, o.gy - o.gw / 2, '#43a047'); rect(ctx, o.x - 22, o.gy + o.gw / 2, 44, F, '#43a047'); }
      rect(ctx, 0, F - 10, F, 10, '#8d6e63');
      for (const p of s.players) if (p.alive) K.char(ctx, { ...p, fy: clamp(p.vy / 400, -0.6, 0.6), fx: 1 }, me, 12);
    },
  },
);

// ---------- Phi công ----------
export const pilots = K.simple(
  { id: 'pilots', name: 'Phi Công', desc: 'Lái máy bay xuyên qua vòng tròn, né đá. Nhiều điểm nhất thắng', help: 'Cần lên/xuống: bay lên, chúi xuống', buttons: [] },
  {
    init: s => { s.obj = []; s.next = 0; s.players.forEach((p, i) => Object.assign(p, { x: 60 + i * 26, y: 100 + i * 50, fx: 1, fy: 0 })); },
    update(s, dt) {
      if ((s.next -= dt) <= 0) { s.obj.push({ x: F + 20, y: rand(30, F - 30), rock: Math.random() < 0.35, hit: [] }); s.next = rand(0.4, 0.8); }
      for (const o of s.obj) o.x -= (120 + s.t) * dt;
      s.obj = s.obj.filter(o => o.x > -30);
      for (const p of s.players) {
        K.tick(p, dt);
        p.y = clamp(p.y + p.in.dy * 170 * dt, 15, F - 15); p.fy = p.in.dy * 0.5;
        for (const o of s.obj) {
          if (o.hit.includes(p.id) || Math.hypot(o.x - p.x, o.y - p.y) > (o.rock ? 22 : 20)) continue;
          o.hit.push(p.id);
          if (o.rock) { if (p.inv <= 0) { p.score = Math.max(0, p.score - 2); p.inv = 1; } } else p.score++;
        }
      }
      K.timeUp(s, 60, p => p.score);
    },
    bot(s, p) {
      const o = s.obj.filter(o => o.x > p.x && !o.rock && !o.hit.includes(p.id)).sort((a, b) => a.x - b.x)[0];
      const rock = s.obj.find(o => o.rock && o.x > p.x && o.x - p.x < 70 && Math.abs(o.y - p.y) < 30);
      if (rock) return { dy: p.y > rock.y ? 1 : -1 };
      return o ? { dy: clamp((o.y - p.y) / 25, -1, 1) } : {};
    },
    extraHud: s => `⏱ ${K.left(s, 60)}`,
    bg: '#81d4fa',
    draw(ctx, s, me) {
      for (const o of s.obj) o.rock ? disc(ctx, o.x, o.y, 16, '#6d4c41') : ring(ctx, o.x, o.y, 18, '#ffd54f', 5);
      for (const p of s.players) {
        rect(ctx, p.x - 16, p.y - 3, 32, 6, p.color); rect(ctx, p.x - 4, p.y - 12, 8, 24, p.color); rect(ctx, p.x - 16, p.y - 8, 4, 10, p.color);
        if (p.id === me) ring(ctx, p.x, p.y, 20, '#fff', 1.5);
        text(ctx, p.name, p.x, p.y - 20, 9);
      }
    },
  },
);

// ---------- Né ong (mỗi người một làn) ----------
const RX = 70;
export const dodgeBees = K.simple(
  { id: 'bees', name: 'Né Ong', desc: 'Nhảy qua đá lăn, cúi người né ong. Mỗi lần trúng mất 1 mạng', help: 'Y: nhảy qua đá · giữ A: cúi né ong', buttons: ['A', 'Y'] },
  {
    init: s => { s.obs = []; s.next = 1; s.dist = 0; },
    update(s, dt) {
      const sp = 150 + s.t * 3;
      if ((s.next -= dt) <= 0) { s.obs.push({ x: F + 20, bee: Math.random() < 0.45 }); s.next = rand(0.8, 1.6) * Math.max(0.55, 1 - s.t / 100); }
      for (const o of s.obs) o.x -= sp * dt;
      s.obs = s.obs.filter(o => o.x > -20);
      for (const p of K.alive(s)) {
        K.tick(p, dt); K.jump(p, dt, 320);
        p.duck = p.in.a && !K.air(p);
        for (const o of s.obs) if (Math.abs(o.x - RX) < 14 && (o.bee ? !p.duck : !K.air(p))) K.hurt(p);
      }
      K.lastStanding(s, 70);
    },
    bot(s, p) {
      const o = s.obs.find(o => o.x > RX - 10);
      const near = o && o.x - RX < 55 + rand(-10, 10);
      return { y: K.press(p, 'y', near && !o.bee), a: near && o.bee };
    },
    val: K.hearts,
    extraHud: s => `⏱ ${K.left(s, 70)}`,
    bg: '#a5d6a7',
    draw(ctx, s, me) {
      const h = laneH(s);
      s.players.forEach((p, i) => {
        const gy = (i + 1) * h - 8;
        rect(ctx, 0, gy, F, 3, '#5d4037');
        for (const o of s.obs) o.bee ? text(ctx, '🐝', o.x, gy - 34, 18) : disc(ctx, o.x, gy - 9, 9, '#795548');
        if (p.alive) { const r = p.duck ? 9 : 13; face(ctx, p, RX, gy - r, me, r, p.z); }
      });
    },
  },
);

// ---------- Nhảy dây ----------
export const jumpRope = K.simple(
  { id: 'jumprope', name: 'Nhảy Dây', desc: 'Dây quay càng lúc càng nhanh, nhảy đúng lúc dây chạm đất', help: 'Y: nhảy', buttons: ['Y'] },
  {
    init: s => { s.ra = 0; s.rs = 3; s.chg = 5; s.flash = 0; },
    update(s, dt) {
      if ((s.chg -= dt) <= 0) { s.rs = clamp(3 + s.t * 0.06 + rand(-0.8, 1.2), 2.5, 9); s.chg = rand(3, 6); }
      const old = s.ra; s.ra += s.rs * dt;
      const crossed = Math.floor((old + Math.PI) / K.TAU) !== Math.floor((s.ra + Math.PI) / K.TAU); // dây đi qua đáy
      for (const p of K.alive(s)) { K.tick(p, dt); K.jump(p, dt, 260); if (crossed && p.z < 8) K.hurt(p, 0.5); }
      K.lastStanding(s, 70);
    },
    bot(s, p) {
      const toBottom = (K.TAU - ((s.ra + Math.PI) % K.TAU)) / s.rs;
      if (p.jt === undefined || toBottom > 0.5) p.jt = rand(0.12, 0.24);
      return { y: K.press(p, 'y', toBottom < p.jt && p.z === 0) };
    },
    val: K.hearts,
    extraHud: s => `⏱ ${K.left(s, 70)}`,
    bg: '#ffe0b2',
    draw(ctx, s, me) {
      const gy = 280, n = s.players.length;
      rect(ctx, 0, gy + 14, F, 66, '#bcaaa4');
      const h = Math.cos(s.ra);
      ctx.beginPath(); ctx.moveTo(30, gy - 20); ctx.quadraticCurveTo(F / 2, gy - 20 + h * 150, F - 30, gy - 20);
      ctx.strokeStyle = h > 0 ? '#e65100' : '#e6510088'; ctx.lineWidth = 4; ctx.stroke();
      s.players.forEach((p, i) => { if (p.alive) face(ctx, p, F / 2 + (i - (n - 1) / 2) * 45, gy, me, 14, p.z); });
      text(ctx, '🧍', 22, gy - 10, 26); text(ctx, '🧍', F - 22, gy - 10, 26);
    },
  },
);

// ---------- Chạy kịp (màn hình cuộn lên) ----------
const LEN = 1700;
export const runForIt = K.make(
  { id: 'runforit', name: 'Chạy Kịp', desc: 'Màn hình cuộn lên liên tục, chạy kịp và né tường gai, nhảy qua hố. Ai tới đích trước thắng', help: 'Cần: chạy · Y: nhảy qua hố' },
  {
    noWalk: true, limit: 90,
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * 50, y: LEN - 40 }),
    init(s) {
      s.cam = LEN - F; s.obs = [];
      for (let y = LEN - 160; y > 120; y -= 105) s.obs.push(Math.random() < 0.55 ? { y, wall: true, gx: rand(50, F - 50), gw: 70 } : { y, wall: false, x: rand(0, F - 150), w: 150 });
    },
    move(s, p, dt) {
      K.walk(p, dt, 120, 14, s.cam + 14, F - 14, LEN - 14);
      for (const o of s.obs) {
        if (Math.abs(p.y - o.y) > 10) continue;
        const hit = o.wall ? Math.abs(p.x - o.gx) > o.gw / 2 - 10 : !K.air(p) && p.x > o.x && p.x < o.x + o.w;
        if (hit && K.hurt(p, 1)) p.y = o.y + 30;
      }
      if (p.y > s.cam + F - 8 && K.hurt(p, 1.5)) p.y = s.cam + F / 2;
      if (p.y > s.cam + F) p.y = s.cam + F - 10;
      if (p.y < 60) K.finish(s, [p.id]);
    },
    update(s, dt) { s.cam = Math.max(0, s.cam - (40 + s.t * 0.6) * dt); },
    end: s => K.lastStanding(s, 90, p => -p.y),
    bot(s, p) {
      const o = s.obs.filter(o => o.y < p.y).sort((a, b) => b.y - a.y)[0];
      if (!o) return { dy: -1 };
      if (o.wall) return { dx: clamp((o.gx - p.x) / 20, -1, 1), dy: Math.abs(o.gx - p.x) < 20 || p.y - o.y > 40 ? -1 : 0 };
      return { dy: -1, y: K.press(p, 'y', p.y - o.y < 28 && p.x > o.x - 10 && p.x < o.x + o.w + 10) };
    },
    floor(ctx, s) {
      ctx.translate(0, -s.cam);
      rect(ctx, 0, s.cam, F, F, '#37474f');
      rect(ctx, 0, 40, F, 20, '#fff'); text(ctx, 'ĐÍCH', F / 2, 50, 14, '#222');
      for (const o of s.obs) {
        if (o.wall) { rect(ctx, 0, o.y - 6, o.gx - o.gw / 2, 12, '#b71c1c'); rect(ctx, o.gx + o.gw / 2, o.y - 6, F, 12, '#b71c1c'); }
        else rect(ctx, o.x, o.y - 10, o.w, 20, '#000');
      }
    },
    over(ctx, s) { ctx.translate(0, s.cam); },
  },
);

// ---------- Đua thuyền ----------
const GOALX = 1000, ROCKS_X = [180, 320, 470, 600, 740, 880];
export const rowingRace = K.simple(
  { id: 'rowing', name: 'Đua Thuyền', desc: 'Chèo hai mái cùng lúc để thuyền lao nhanh, bấm loạn chỉ làm nước bắn tung toé', help: 'Y: mái trên · A: mái dưới · bấm cả hai cùng lúc để lao thẳng · X: phanh', buttons: ['A', 'X', 'Y'] },
  {
    init(s) {
      s.rocks = ROCKS_X.map(x => ({ x, ly: pick([-0.6, 0, 0.6]) }));
      for (const p of s.players) Object.assign(p, { bx: 0, v: 0, ly: 0, ty: -9, ta: -9, splash: 0 });
    },
    update(s, dt) {
      for (const p of s.players) {
        K.tick(p, dt);
        p.splash = Math.max(0, p.splash - dt);
        const stroke = (side, other) => {
          if (s.t - p[side] < 0.35) { p.splash = 0.4; p.v *= 0.9; p[side] = s.t; return; }
          p[side] = s.t;
          if (s.t - p[other] < 0.15) p.v += 55; else { p.v += 22; p.ly = clamp(p.ly + (side === 'ty' ? 0.3 : -0.3), -1, 1); }
        };
        if (p.stun <= 0) { if (p.tap.y) stroke('ty', 'ta'); if (p.tap.a) stroke('ta', 'ty'); if (p.in.x) p.v *= Math.exp(-4 * dt); }
        p.v *= Math.exp(-0.9 * dt);
        const old = p.bx; p.bx += p.v * dt;
        for (const r of s.rocks) if (old < r.x - 14 && p.bx >= r.x - 14 && Math.abs(p.ly - r.ly) < 0.4) { p.bx = r.x - 30; p.v = 0; p.stun = 0.6; }
        p.score = Math.floor(p.bx);
        if (p.bx >= GOALX) return K.finish(s, [p.id]);
      }
      K.timeUp(s, 90, p => p.bx);
    },
    bot(s, p) {
      const r = s.rocks.find(r => r.x > p.bx && r.x - p.bx < 90 && Math.abs(p.ly - r.ly) < 0.45);
      if (s.t - Math.max(p.ty, p.ta) < rand(0.42, 0.6)) return {};
      if (r) { const up = r.ly >= p.ly; return up ? { a: K.press(p, 'a', true) } : { y: K.press(p, 'y', true) }; }
      return { y: K.press(p, 'y', true), a: K.press(p, 'a', true) };
    },
    val: p => `${Math.floor((p.bx / GOALX) * 100)}%`,
    extraHud: s => `⏱ ${K.left(s, 90)}`,
    bg: '#0277bd',
    draw(ctx, s, me) {
      const h = laneH(s), cam = Math.max(0, Math.max(...s.players.map(p => p.bx)) - 220);
      s.players.forEach((p, i) => {
        const cy = i * h + h / 2, X = x => 30 + x - cam;
        rect(ctx, 0, i * h + 2, F, h - 4, '#039be5');
        rect(ctx, X(GOALX), i * h, 6, h, '#fff');
        for (const r of s.rocks) disc(ctx, X(r.x), cy + r.ly * h * 0.35, 10, '#5d4037');
        const by = cy + p.ly * h * 0.35;
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(X(p.bx), by, 22, 8, 0, 0, K.TAU); ctx.fill();
        if (p.id === me) ring(ctx, X(p.bx), by, 24, '#fff', 1.5);
        if (p.splash) text(ctx, '💦', X(p.bx), by - 14, 14);
        text(ctx, p.name, X(p.bx), by - 16, 9);
      });
    },
  },
);

// ---------- Cầu kính ----------
const ROWS = 10;
export const glassBridge = K.simple(
  { id: 'glass', name: 'Cầu Kính', desc: 'Mỗi hàng có 2 tấm kính, chỉ 1 tấm chịu được. Nhảy sai là rơi về đầu cầu. Ai qua trước thắng', help: 'Y: nhảy lên tấm trên · A: nhảy lên tấm dưới', buttons: ['A', 'Y'] },
  {
    init(s) { s.safe = Array.from({ length: ROWS }, () => randi(0, 1)); s.broken = Array.from({ length: ROWS }, () => [false, false]); for (const p of s.players) Object.assign(p, { row: -1, lane: 0, fall: 0 }); },
    update(s, dt) {
      for (const p of s.players) {
        K.tick(p, dt);
        p.fall = Math.max(0, p.fall - dt);
        if (p.stun > 0) continue;
        const lane = p.tap.y ? 0 : p.tap.a ? 1 : -1;
        if (lane < 0) continue;
        const r = p.row + 1;
        if (s.safe[r] === lane) { p.row = r; p.lane = lane; } else { s.broken[r][lane] = true; p.row = -1; p.stun = 1; p.fall = 1; }
        if (p.row >= ROWS - 1) return K.finish(s, [p.id]);
      }
      K.timeUp(s, 60, p => p.row);
    },
    bot(s, p) {
      if (p.stun > 0 || Math.random() > 0.04) return {};
      const r = p.row + 1, known = s.broken[r].findIndex(b => b);
      const lane = known >= 0 ? 1 - known : randi(0, 1);
      return lane ? { a: K.press(p, 'a', true) } : { y: K.press(p, 'y', true) };
    },
    val: p => `${p.row + 1}/${ROWS}`,
    extraHud: s => `⏱ ${K.left(s, 60)}`,
    bg: '#263238',
    draw(ctx, s, me) {
      const h = laneH(s), cw = 300 / ROWS;
      s.players.forEach((p, i) => {
        const y0 = i * h;
        for (let r = 0; r < ROWS; r++) for (let l = 0; l < 2; l++) {
          const x = 40 + r * cw, y = y0 + 8 + l * (h / 2 - 4);
          s.broken[r][l] ? text(ctx, '✖', x + cw / 2, y + h / 4 - 4, 12, '#ff5a5f') : rect(ctx, x + 2, y, cw - 4, h / 2 - 12, '#b3e5fc88');
        }
        const px = p.row < 0 ? 22 : 40 + p.row * cw + cw / 2, py = p.row < 0 ? y0 + h / 2 : y0 + 8 + p.lane * (h / 2 - 4) + h / 4 - 6;
        face(ctx, p, px, py, me, Math.min(11, h / 5));
        if (p.fall) text(ctx, 'Rơi!', px + 24, py, 11, '#ff5a5f');
      });
    },
  },
);

// ---------- Nhớ đường tìm kho báu ----------
const GW = 5, GH = 7, GC = 46;
function makePath() {
  for (;;) {
    let x = randi(0, GW - 1), y = GH - 1;
    const path = [[x, y]], seen = new Set([`${x},${y}`]);
    while (y > 0 && path.length < 30) {
      const opts = [[0, -1], [0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && a < GW && b >= 0 && !seen.has(`${a},${b}`));
      if (!opts.length) break;
      [x, y] = pick(opts); path.push([x, y]); seen.add(`${x},${y}`);
    }
    if (y === 0) return path;
  }
}
const STEP = { y: [0, -1], x: [-1, 0], b: [1, 0], a: [0, 1] };
export const treasureHunt = K.simple(
  { id: 'treasure', name: 'Nhớ Đường Tìm Kho Báu', desc: 'Nhớ con đường vừa sáng lên, bước sai là về vạch xuất phát. Ai tới rương trước thắng', help: 'Y: lên · X: trái · B: phải · A: xuống', buttons: ['A', 'B', 'X', 'Y'] },
  {
    init(s) { s.path = makePath(); s.show = 4; for (const p of s.players) Object.assign(p, { k: 0, cx: s.path[0][0], cy: s.path[0][1], wrong: 0 }); },
    update(s, dt) {
      if (s.show > 0) { s.show -= dt; return; }
      for (const p of s.players) {
        p.wrong = Math.max(0, p.wrong - dt);
        const k = Object.keys(STEP).find(k => p.tap[k]);
        if (!k || p.wrong > 0) continue;
        const nx = p.cx + STEP[k][0], ny = p.cy + STEP[k][1];
        const idx = s.path.findIndex(([a, b]) => a === nx && b === ny);
        if (idx === p.k + 1) { p.k = idx; p.cx = nx; p.cy = ny; } else { p.k = 0; [p.cx, p.cy] = s.path[0]; p.wrong = 0.8; }
        if (p.k === s.path.length - 1) return K.finish(s, [p.id]);
      }
      K.timeUp(s, 60, p => p.k);
    },
    bot(s, p) {
      if (s.show > 0 || p.wrong > 0 || Math.random() > 0.08) return {};
      const nxt = s.path[p.k + 1];
      let k = Object.keys(STEP).find(k => p.cx + STEP[k][0] === nxt[0] && p.cy + STEP[k][1] === nxt[1]);
      if (Math.random() < 0.08) k = pick(Object.keys(STEP));
      return { [k]: K.press(p, k, true) };
    },
    val: p => p.k,
    extraHud: s => (s.show > 0 ? `Nhớ đường! ${Math.ceil(s.show)}` : `⏱ ${K.left(s, 60)}`),
    bg: '#3e2723',
    draw(ctx, s, me) {
      const ox = (F - GW * GC) / 2, oy = 20;
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) rect(ctx, ox + x * GC + 2, oy + y * GC + 2, GC - 4, GC - 4, '#6d4c41');
      if (s.show > 0) s.path.forEach(([x, y]) => rect(ctx, ox + x * GC + 2, oy + y * GC + 2, GC - 4, GC - 4, '#ffd54f'));
      const [ex, ey] = s.path[s.path.length - 1];
      text(ctx, '🧰', ox + ex * GC + GC / 2, oy + ey * GC + GC / 2, 22);
      s.players.forEach((p, i) => face(ctx, p, ox + p.cx * GC + GC / 2 + (i % 2 ? 8 : -8), oy + p.cy * GC + GC / 2 + (i > 1 ? 8 : -8), me, 9));
    },
  },
);

export default [flappy, pilots, dodgeBees, jumpRope, runForIt, rowingRace, glassBridge, treasureHunt];
