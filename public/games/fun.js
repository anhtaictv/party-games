// Hai game mới: Sàn Đổi Màu (phản xạ đứng đúng ô màu) và Đá Cầu (giữ cầu không rơi).
import * as K from './kit.js';
const { disc, ring, line, panel, clamp, rand, randi, pick } = K;
const F = 360;

// ---------- Sàn Đổi Màu ----------
// Sàn chia ô nhiều màu. Mỗi nhịp hô một màu kèm đồng hồ đếm ngược; hết giờ ai không đứng trên ô
// đúng màu thì mất một mạng. Đồng hồ ngắn dần. Người trụ lại cuối cùng thắng.
const COLS = 4, CELL = F / COLS;
const PAL = ['#e5484d', '#3fa7ff', '#ffc93c', '#5ad17a'];
const EMO = ['🔴', '🔵', '🟡', '🟢'];
function newCall(s) {
  s.grid = Array.from({ length: COLS * COLS }, () => randi(0, 3));
  s.target = pick([...new Set(s.grid)]);
  // ép đủ ô màu mục tiêu để nhiều người cùng đứng được
  let cnt = s.grid.filter(c => c === s.target).length;
  while (cnt < 3) { const i = randi(0, s.grid.length - 1); if (s.grid[i] !== s.target) { s.grid[i] = s.target; cnt++; } }
  s.span = Math.max(1.4, 4 - s.calls * 0.25);
  s.timer = s.span; s.calls++;
}
const tileAt = p => clamp(Math.floor(p.y / CELL), 0, COLS - 1) * COLS + clamp(Math.floor(p.x / CELL), 0, COLS - 1);
export const colorfloor = K.make(
  {
    id: 'colorfloor', name: 'Sàn Đổi Màu',
    desc: 'Sàn chia ô nhiều màu. Mỗi nhịp hô một màu kèm đồng hồ đếm ngược, hết giờ ai không đứng trên ô đúng màu thì mất mạng. Đồng hồ ngắn dần, trụ lại cuối cùng thì thắng',
    help: 'Cần: chạy tới ô đúng màu được hô trước khi hết giờ',
    min: 2, max: 8, buttons: [],
  },
  {
    jump: false, speed: 160, limit: 70, noSeparate: true,
    extra: { lives: 2 },
    init(s) { s.calls = 0; newCall(s); },
    update(s, dt, a) {
      s.timer -= dt;
      if (s.timer > 0) return;
      for (const p of a) if (s.grid[tileAt(p)] !== s.target) K.hurt(p, 0.1); // inv ngắn: nhịp sau lại tính
      newCall(s);
    },
    end: s => K.lastStanding(s, 70),
    val: K.hearts,
    extraHud: s => `Đứng ô ${EMO[s.target]} · ${Math.max(0, Math.ceil(s.timer))}`,
    bot(s, p) {
      if (s.grid[tileAt(p)] === s.target) return {}; // đã đứng đúng thì ở yên
      let bx = p.x, by = p.y, bd = Infinity;
      for (let i = 0; i < s.grid.length; i++) if (s.grid[i] === s.target) {
        const cx = (i % COLS) * CELL + CELL / 2, cy = Math.floor(i / COLS) * CELL + CELL / 2, d = Math.hypot(cx - p.x, cy - p.y);
        if (d < bd) { bd = d; bx = cx; by = cy; }
      }
      return K.go(p, bx, by);
    },
    floor(ctx, s) {
      const warn = s.timer < 1.2 && Math.sin(performance.now() / 90) > 0;
      for (let i = 0; i < s.grid.length; i++) {
        const cx = (i % COLS) * CELL, cy = Math.floor(i / COLS) * CELL, isT = s.grid[i] === s.target;
        panel(ctx, cx + 2, cy + 2, CELL - 4, CELL - 4, isT ? PAL[s.grid[i]] : K.shade(PAL[s.grid[i]], -0.15), 8);
        if (isT) ring(ctx, cx + CELL / 2, cy + CELL / 2, CELL / 2 - 7, warn ? '#fff' : '#ffffffaa', 3);
      }
    },
  },
);

// ---------- Đá Cầu ----------
// Giữ quả cầu không chạm đất: chạy tới dưới cầu để đá bật lên, mỗi cú đá được một điểm.
// Cầu rơi chạm đất thì tung quả mới (không ai được điểm). Hết giờ ai nhiều điểm nhất thắng.
const G = 520, KICK = 360, LIMIT = 50;
const serve = s => (s.ball = { x: rand(60, F - 60), y: 40, vx: rand(-40, 40), vy: 0, hot: 0 });
export const keepup = K.make(
  {
    id: 'keepup', name: 'Đá Cầu',
    desc: 'Giữ quả cầu không chạm đất: chạy tới dưới cầu để đá bật lên, mỗi cú đá được một điểm. Cầu rơi là tung quả mới. Hết giờ ai nhiều điểm nhất thắng',
    help: 'Cần: chạy tới dưới cầu để đá lên (+1 mỗi cú)',
    min: 1, max: 8, buttons: [],
  },
  {
    jump: false, speed: 165, bg: '#243b1f', limit: LIMIT,
    init: serve,
    update(s, dt, a) {
      const b = s.ball;
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.hot = Math.max(0, b.hot - dt);
      if (b.x < 16) { b.x = 16; b.vx = Math.abs(b.vx); }
      if (b.x > F - 16) { b.x = F - 16; b.vx = -Math.abs(b.vx); }
      if (b.vy > 0) for (const p of a) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < 28) { b.vy = -KICK; b.vx += (b.x - p.x) * 3 + rand(-30, 30); b.hot = 0.2; p.score++; break; }
      }
      if (b.y > F - 12) serve(s); // chạm đất: quả mới
    },
    end: s => K.timeUp(s, LIMIT, p => p.score),
    val: p => p.score,
    bot(s, p) { return K.go(p, s.ball.x, Math.min(F - 20, s.ball.y + 8)); },
    over(ctx, s) {
      const b = s.ball;
      ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(b.x, F - 10, 10, 3, 0, 0, K.TAU); ctx.fill(); // bóng đổ dưới đất
      for (let i = -1; i <= 1; i++) line(ctx, b.x, b.y, b.x + i * 7, b.y - 16, '#fff', 2); // lông cầu
      disc(ctx, b.x, b.y, b.hot > 0 ? 10 : 8, b.hot > 0 ? '#fff' : '#ffe066');
      ring(ctx, b.x, b.y, 8, '#b8860b', 2);
    },
  },
);

export default [colorfloor, keepup];
