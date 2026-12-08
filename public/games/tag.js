// Vồ Đuôi: mỗi người kéo một túm đuôi lê phía sau. Chạy vồ trúng đuôi người khác thì họ mất mạng;
// giữ đuôi mình. Người trụ lại cuối cùng (hoặc nhiều mạng/vồ nhất khi hết giờ) thắng.
import * as K from './kit.js';
const { disc, ring, line, panel, shade } = K;
const F = 360, TAIL = 30, GRAB = 16, SPEED = 150, LIMIT = 45;

export const tailtag = K.make(
  {
    id: 'tailtag', name: 'Vồ Đuôi',
    desc: 'Mỗi người kéo một túm đuôi lê phía sau. Chạy vồ trúng đuôi người khác là họ mất mạng, còn đuôi mình thì phải giữ. Trụ lại cuối cùng thì thắng',
    help: 'Cần: chạy vồ đuôi người khác · giữ đuôi của mình',
    min: 2, max: 8, buttons: [],
  },
  {
    jump: false, speed: SPEED, limit: LIMIT, bg: '#1f3b2a',
    extra: { tx: 0, ty: 0, catches: 0, lives: 2 }, // make() không đọc cfg.lives, đặt mạng ở đây
    // xếp vòng tròn, đuôi chĩa ra ngoài tâm
    pos: (i, n) => { const a = (i / n) * K.TAU - Math.PI / 2; return { x: F / 2 + Math.cos(a) * 120, y: F / 2 + Math.sin(a) * 120 }; },
    init(s) {
      for (const p of s.players) {
        const dx = p.x - F / 2, dy = p.y - F / 2, d = Math.hypot(dx, dy) || 1;
        p.tx = p.x + (dx / d) * TAIL; p.ty = p.y + (dy / d) * TAIL; // đuôi ban đầu chĩa ra ngoài
      }
    },
    // đuôi lê theo: luôn cách người TAIL px, bị kéo về phía sau hướng di chuyển
    move(s, p) {
      let dx = p.x - p.tx, dy = p.y - p.ty, d = Math.hypot(dx, dy);
      if (d > TAIL) { p.tx = p.x - (dx / d) * TAIL; p.ty = p.y - (dy / d) * TAIL; }
    },
    update(s, dt, a) {
      for (const c of a) for (const v of a) {
        if (c === v || v.inv > 0) continue;
        // thân người vồ chạm túm đuôi nạn nhân → nạn nhân mất mạng (hiệu ứng do char tự nổ khi tụt mạng)
        if (Math.hypot(c.x - v.tx, c.y - v.ty) < GRAB && K.hurt(v, 1.4)) {
          v.stun = Math.max(v.stun, 0.7); c.catches++;
        }
      }
    },
    // hết giờ thì xếp hạng theo mạng, hoà mạng thì ai vồ nhiều hơn thắng
    end: s => K.lastStanding(s, LIMIT, p => p.lives * 100 + p.catches),
    val: p => `${K.hearts(p)}${p.catches ? ' ✋' + p.catches : ''}`,
    bot(s, p) {
      // ai đó sắp vồ đuôi mình → chạy tránh
      let threat = null, td = 42;
      for (const q of K.others(s, p)) { const d = Math.hypot(q.x - p.tx, q.y - p.ty); if (d < td) { td = d; threat = q; } }
      if (threat) return K.flee(p, threat.x, threat.y);
      // nếu không, đuổi túm đuôi gần nhất
      let target = null, bd = Infinity;
      for (const q of K.others(s, p)) { const d = Math.hypot(q.tx - p.x, q.ty - p.y); if (d < bd) { bd = d; target = q; } }
      return target ? K.go(p, target.tx, target.ty) : K.wander(p, 40, 40, F - 40, F - 40);
    },
    floor(ctx) {
      panel(ctx, 6, 6, F - 12, F - 12, '#2e7d4f', 18);
      ring(ctx, F / 2, F / 2, 2, '#ffffff22', 2);
    },
    // đuôi vẽ dưới nhân vật
    under(ctx, s) {
      for (const p of s.players) {
        if (!p.alive) continue;
        line(ctx, p.x, p.y, p.tx, p.ty, shade(p.color, -0.25), 5);
        disc(ctx, p.tx, p.ty, 8, shade(p.color, 0.35));
        ring(ctx, p.tx, p.ty, 8, shade(p.color, -0.4), 2);
      }
    },
  },
);

export default [tailtag];
