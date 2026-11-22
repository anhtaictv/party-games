// Sumo: xô đối thủ ra khỏi võ đài. Logic dùng chung cho trình duyệt (chơi với máy) và server (chơi online).
import * as K from './kit.js';
export const meta = {
  id: 'sumo',
  name: 'Sumo',
  desc: 'Xô đối thủ ra khỏi võ đài, người cuối cùng còn đứng thắng',
  help: 'Cần điều khiển: di chuyển · B: lao tới xô',
  min: 2,
  max: 4,
  buttons: ['B'],
};

const R0 = 200, PR = 20, ACC = 900, DAMP = 2.5, DASH = 420, CD = 0.9;

function place(s) {
  const n = s.players.length;
  s.players.forEach((p, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    Object.assign(p, {
      x: Math.cos(a) * R0 * 0.55, y: Math.sin(a) * R0 * 0.55, vx: 0, vy: 0,
      fx: -Math.cos(a), fy: -Math.sin(a), alive: true, cd: 0, push: 0, prevB: false, fall: 0,
    });
  });
  Object.assign(s, { t: 0, r: R0, phase: 'ready', winner: null, wait: s.round > 1 ? 3 : 5 });
}

export function init(players) {
  const s = { players: players.map(p => ({ id: p.id, name: p.name, color: p.color, score: 0 })), round: 1 };
  place(s);
  return s;
}

export function step(s, inputs, dt) {
  if (s.phase === 'ready') { s.wait -= dt; if (s.wait <= 0) s.phase = 'play'; return; }
  if (s.phase === 'over') {
    s.wait -= dt;
    if (s.wait <= 0) { s.round++; place(s); }
    return;
  }
  s.t += dt;
  s.r = Math.max(90, R0 - Math.max(0, s.t - 20) * 6); // sau 20s võ đài thu nhỏ để ván không kéo dài mãi

  for (const p of s.players) {
    if (!p.alive) { p.fall += dt; continue; }
    const i = inputs[p.id] || {};
    const dx = i.dx || 0, dy = i.dy || 0, len = Math.hypot(dx, dy);
    if (len > 0.1) { p.fx = dx / len; p.fy = dy / len; p.vx += dx * ACC * dt; p.vy += dy * ACC * dt; }
    p.cd -= dt; p.push -= dt;
    if (i.b && !p.prevB && p.cd <= 0) { p.vx += p.fx * DASH; p.vy += p.fy * DASH; p.cd = CD; p.push = 0.25; }
    p.prevB = !!i.b;
    const k = Math.exp(-DAMP * dt);
    p.vx *= k; p.vy *= k;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }

  const alive = s.players.filter(p => p.alive);
  for (let a = 0; a < alive.length; a++) for (let b = a + 1; b < alive.length; b++) {
    const p = alive[a], q = alive[b];
    let nx = q.x - p.x, ny = q.y - p.y;
    const d = Math.hypot(nx, ny) || 0.01;
    if (d >= PR * 2) continue;
    nx /= d; ny /= d;
    const o = (PR * 2 - d) / 2;
    p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o;
    const rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
    if (rel <= 0) continue;
    // người đang lao (B) đẩy mạnh hơn và ít bị dội lại hơn
    const fp = p.push > 0, fq = q.push > 0;
    const toQ = rel * (fp ? 1.4 : 1) * (fq ? 0.6 : 1), toP = rel * (fq ? 1.4 : 1) * (fp ? 0.6 : 1);
    q.vx += nx * toQ; q.vy += ny * toQ; p.vx -= nx * toP; p.vy -= ny * toP;
  }

  for (const p of alive) if (Math.hypot(p.x, p.y) > s.r) p.alive = false;

  const left = s.players.filter(p => p.alive);
  if (s.players.length >= 2 && left.length <= 1) {
    s.phase = 'over'; s.wait = 3;
    s.winner = left[0]?.id ?? null;
    if (left[0]) left[0].score++;
  }
}

export function bot(s, id) {
  const p = s.players.find(p => p.id === id);
  if (!p || !p.alive || s.phase !== 'play') return {};
  const d = Math.hypot(p.x, p.y);
  if (d > s.r - 60) return { dx: -p.x / d, dy: -p.y / d };
  let best = null, bd = Infinity;
  for (const q of s.players) if (q !== p && q.alive) {
    const e = Math.hypot(q.x - p.x, q.y - p.y);
    if (e < bd) { bd = e; best = q; }
  }
  if (!best) return {};
  return { dx: (best.x - p.x) / bd, dy: (best.y - p.y) / bd, b: bd < 70 && Math.random() < 0.15 };
}

export function render(ctx, s, W, H, me) {
  K.bg(ctx, W, H, '#2a1f3d');
  const F = R0 * 2 + 60;
  K.view(ctx, W, H, F, F);
  ctx.translate(F / 2, F / 2);
  // bục đất và võ đài cát
  K.disc(ctx, 0, 10, R0 + 22, '#00000055');
  K.disc(ctx, 0, 0, R0 + 22, '#8d6e63');
  const g = ctx.createRadialGradient(-40, -50, 20, 0, 0, R0);
  g.addColorStop(0, '#f7e7bf'); g.addColorStop(1, '#d9bf86');
  K.disc(ctx, 0, 0, R0, g);
  // vòng thu nhỏ: dây rơm, đỏ nhấp nháy khi đang thu
  const shrink = s.r < R0 - 1;
  K.ring(ctx, 0, 0, s.r, shrink && Math.sin(performance.now() / 120) > 0 ? '#e53935' : '#a1887f', 7);
  ctx.setLineDash([10, 8]); K.ring(ctx, 0, 0, s.r, '#6d4c41', 2); ctx.setLineDash([]);
  K.line(ctx, -40, -30, -40, -10, '#6d4c4188', 5); K.line(ctx, 40, 10, 40, 30, '#6d4c4188', 5);
  for (const p of s.players) {
    if (!p.alive && p.fall > 1) continue;
    const r = PR * (p.alive ? 1 : 1 - p.fall * 0.6);
    if (p.push > 0) K.burst(ctx, p.x - p.fx * r, p.y - p.fy * r, '#fff8', 1, 40, 3);
    K.char(ctx, { ...p, z: 0, stun: 0, punch: p.push > 0 ? 1 : 0, lives: 1 }, me, r);
  }
  ctx.restore();
  // dùng HUD/màn kết quả chung: điểm sumo = số ván thắng
  const v = { ...s, winners: s.winner != null ? [s.winner] : [], msg: s.phase === 'over' && s.winner == null ? 'Hòa!' : null, players: s.players.map(p => ({ ...p, wins: p.score })) };
  K.hud(ctx, v, W, p => `🏆${p.score}`, `Ván ${s.round}`, me);
  K.overlay(ctx, v, W, H, me);
}
