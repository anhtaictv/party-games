// Game cho tới 8 người: vua đồi, zombie, hái sao, đảo co lại, đua vịt.
import * as K from './kit.js';
const { rand, clamp, disc, ring, rect, text, line, panel, TAU } = K;
const F = 360, C = F / 2;
// xếp người thành vòng tròn quanh giữa sân, đủ chỗ cho 8
const circle = (R = 120) => (i, n) => ({ x: C + Math.cos((i / n) * TAU - Math.PI / 2) * R, y: C + Math.sin((i / n) * TAU - Math.PI / 2) * R });
// âm thanh phát ở phần vẽ (máy chủ chạy logic, người xem chỉ vẽ): đếm sự kiện trong state, số đổi thì kêu
const heard = new Map();
const cue = (key, n, name) => { if (heard.get(key) !== n) { if ((heard.get(key) ?? 0) < n) K.sfx(name); heard.set(key, n); } };
const TOUCH = 31;
// B: xô, nghỉ 0.8 giây giữa hai lần (bot bấm liên tục cũng không xô loạn được)
const push = (s, p, dt) => { p.scd = (p.scd || 0) - dt; if (p.tap.b && p.scd <= 0) { p.scd = 0.8; K.shove(s, p, 34, 210, 0.5); } }; // K.separate giữ hai người cách nhau ≥ 28px
const grass = (ctx, c = '#3d7a46') => { rect(ctx, 0, 0, F, F, c); for (let i = 0; i < 9; i++) rect(ctx, 0, i * 40, F, 20, K.shade(c, 0.05)); };

// ---------- Vua đồi ----------
const HR = 46, HMOVE = 9;
export const hill = K.make(
  { id: 'hill', name: 'Vua Đồi', desc: 'Đứng trong vòng sáng để ghi điểm, càng đông người chen vào thì mỗi người càng ít điểm. Xô người khác ra, vòng đổi chỗ liên tục', help: 'Cần: chạy · B: xô', min: 2, max: 8, buttons: ['B'] },
  {
    jump: false, limit: 60, pos: circle(), move: push,
    init(s) { s.hx = C; s.hy = C; s.ht = 0; },
    update(s, dt, a) {
      s.ht += dt;
      if (s.ht > HMOVE) { s.ht = 0; s.hx = rand(70, F - 70); s.hy = rand(80, F - 70); }
      const inside = a.filter(p => Math.hypot(p.x - s.hx, p.y - s.hy) < HR);
      s.owner = inside.length === 1 ? inside[0].id : null;
      for (const p of inside) p.score += dt / inside.length;
    },
    end: s => K.timeUp(s, 60, p => Math.floor(p.score)),
    val: p => Math.floor(p.score),
    bot(s, p) {
      const near = K.nearest(p, K.others(s, p));
      const mine = Math.hypot(p.x - s.hx, p.y - s.hy) < HR;
      const push = near && K.dist(p, near) < 36 && Math.random() < 0.3;
      if (mine && near && K.dist(p, near) < 60) return K.go(p, near.x, near.y, { b: K.press(p, 'b', push) });
      return K.go(p, s.hx + (p.ox ??= rand(-15, 15)), s.hy + (p.oy ??= rand(-15, 15)), { b: K.press(p, 'b', push) });
    },
    floor(ctx, s) {
      grass(ctx);
      const owner = K.byId(s, s.owner), pulse = 1 + Math.sin(s.t * 6) * 0.04;
      disc(ctx, s.hx, s.hy, HR * pulse, (owner ? owner.color : '#ffe066') + '55');
      ring(ctx, s.hx, s.hy, HR * pulse, owner ? owner.color : '#ffe066', 3);
      if (s.ht > HMOVE - 2) text(ctx, '↻', s.hx, s.hy, 22, '#fff');
    },
  },
);

// ---------- Zombie ----------
const ZLIMIT = 45;
const firstZ = s => s.players[(s.round - 1) % s.players.length];
export const zombie = K.make(
  { id: 'zombie', name: 'Zombie Đuổi Bắt', desc: 'Một người là zombie, chạm ai người đó cũng thành zombie. Còn người thường sống tới hết giờ là người thường thắng, không thì zombie đầu tiên thắng', help: 'Cần: chạy (zombie chạy chậm hơn một chút)', min: 2, max: 8, buttons: [] },
  {
    jump: false, limit: ZLIMIT, noWalk: true, pos: circle(130),
    init(s) { const z = firstZ(s); z.zom = true; z.x = C; z.y = C; z.stun = 1.5; },
    move(s, p, dt) { K.walk(p, dt, p.zom ? 108 : 130, 14, 14, F - 14, F - 14); },
    update(s, dt, a) {
      for (const z of a) if (z.zom && z.stun <= 0) for (const h of a) if (!h.zom && K.dist(z, h) < TOUCH) {
        h.zom = true; h.stun = 1.5; z.score += 1; s.bites = (s.bites || 0) + 1;
      }
      for (const h of a) if (!h.zom) h.score = Math.floor(s.t);
    },
    end(s) {
      const humans = s.players.filter(p => !p.zom);
      if (!humans.length) K.finish(s, [firstZ(s).id], `🧟 ${firstZ(s).name} biến cả nhóm thành zombie!`);
      else if (s.t >= ZLIMIT) K.finish(s, humans.map(p => p.id));
    },
    val: p => (p.zom ? '🧟' : '🙂'),
    extraHud: s => `⏱ ${K.left(s, ZLIMIT)} · còn ${s.players.filter(p => !p.zom).length} người`,
    bot(s, p) {
      const humans = s.players.filter(q => !q.zom), zs = s.players.filter(q => q.zom && q !== p);
      if (p.zom) { const h = K.nearest(p, humans); return h ? K.go(p, h.x + h.in.dx * 25, h.y + h.in.dy * 25) : {}; }
      const z = K.nearest(p, zs);
      if (!z || K.dist(p, z) > 120) return K.wander(p, 50, 50, F - 50, F - 50);
      // chạy ra xa nhưng tránh dồn vào góc: kéo nhẹ về giữa sân
      const m = K.flee(p, z.x, z.y), tx = p.x + m.dx * 60 + (C - p.x) * 0.25, ty = p.y + m.dy * 60 + (C - p.y) * 0.25;
      return K.go(p, clamp(tx, 25, F - 25), clamp(ty, 25, F - 25));
    },
    floor(ctx, s) { cue('zombie', s.bites || 0, 'hit'); rect(ctx, 0, 0, F, F, '#2b2a3a'); for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) rect(ctx, i * 30, j * 30, 30, 30, '#302f42'); },
    drawChar(ctx, p, me) {
      K.char(ctx, p, me, 14, p.zom ? '#6f9a3c' : p.color);
      if (p.zom) text(ctx, '🧟', p.x, p.y - 30, 11);
    },
  },
);

// ---------- Hái sao ----------
const FALL = 1.3, SLIMIT = 45;
export const starfall = K.make(
  { id: 'starfall', name: 'Hái Sao Rơi', desc: 'Sao và bom rơi từ trời xuống chỗ có vòng tròn. Nhặt sao ghi điểm, đứng dưới bom là bị choáng và mất 2 sao', help: 'Cần: chạy tới chỗ sao sắp rơi', min: 1, max: 8, buttons: [] },
  {
    jump: false, limit: SLIMIT, pos: circle(),
    init(s) { s.drops = []; s.next = 0; },
    update(s, dt, a) {
      s.next -= dt;
      if (s.next <= 0) {
        s.next = 0.55 - Math.min(0.25, s.t / 200);
        s.drops.push({ x: rand(25, F - 25), y: rand(70, F - 25), t: 0, bomb: Math.random() < 0.25 });
      }
      for (const d of s.drops) d.t += dt;
      for (const d of s.drops) {
        if (d.t < FALL || d.done) continue;
        if (d.bomb) {
          d.done = true;
          for (const p of a) if (Math.hypot(p.x - d.x, p.y - d.y) < 34 && p.stun <= 0) { p.stun = 1.5; p.score = Math.max(0, p.score - 2); s.booms = (s.booms || 0) + 1; }
        } else {
          const p = a.find(q => q.stun <= 0 && Math.hypot(q.x - d.x, q.y - d.y) < 20);
          if (p) { d.done = true; p.score++; s.gots = (s.gots || 0) + 1; }
          else if (d.t > FALL + 4) d.done = true;
        }
      }
      s.drops = s.drops.filter(d => !d.done || d.t < FALL + 0.3);
    },
    end: s => K.timeUp(s, SLIMIT, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const danger = s.drops.find(d => d.bomb && !d.done && d.t > FALL - 0.8 && Math.hypot(p.x - d.x, p.y - d.y) < 40);
      if (danger) return K.flee(p, danger.x, danger.y);
      let best = null, bd = Infinity;
      for (const d of s.drops) if (!d.bomb && !d.done) { const v = Math.hypot(d.x - p.x, d.y - p.y) - d.t * 40; if (v < bd) { bd = v; best = d; } }
      return best ? K.go(p, best.x, best.y) : K.wander(p, 50, 60, F - 50, F - 50);
    },
    floor(ctx, s) {
      cue('boom', s.booms || 0, 'hit'); cue('star', s.gots || 0, 'tap');
      rect(ctx, 0, 0, F, F, '#1a2350');
      for (let i = 0; i < 40; i++) disc(ctx, (i * 97) % F, (i * 53) % F, 1, '#ffffff55');
      for (const d of s.drops) {
        if (d.done && !d.bomb) continue;
        const k = clamp(d.t / FALL, 0, 1), col = d.bomb ? '#ff5a5f' : '#ffe066';
        if (k < 1) { ring(ctx, d.x, d.y, (d.bomb ? 34 : 20) * (1.4 - k * 0.4), col, 2); text(ctx, d.bomb ? '💣' : '⭐', d.x, d.y - (1 - k) * 220, 16); }
        else if (d.bomb) disc(ctx, d.x, d.y, 34 * (1 - (d.t - FALL) / 0.3), '#ff8c3a99');
        else text(ctx, '⭐', d.x, d.y, 18 + Math.sin(d.t * 8) * 2);
      }
    },
  },
);

// ---------- Đảo co lại ----------
const R0 = 165, R1 = 38, SHRINK = 45;
const islandR = s => R0 - (R0 - R1) * clamp(s.t / SHRINK, 0, 1);
export const shrink = K.make(
  { id: 'shrink', name: 'Đảo Co Lại', desc: 'Hòn đảo nhỏ dần, rơi xuống biển là bị loại. Xô người khác ra mép, ai trụ lại cuối cùng thắng', help: 'Cần: chạy · B: xô', min: 2, max: 8, buttons: ['B'] },
  {
    jump: false, limit: 60, pos: circle(110), move: push,
    init() {},
    update(s, dt, a) {
      const r = islandR(s);
      for (const p of a) if (Math.hypot(p.x - C, p.y - C) > r + 4) { p.alive = false; s.falls = (s.falls || 0) + 1; }
    },
    end: s => K.lastStanding(s, 60, p => -Math.hypot(p.x - C, p.y - C)),
    val: p => (p.alive ? '🏝' : '✖'),
    bot(s, p) {
      const r = islandR(s), d = Math.hypot(p.x - C, p.y - C);
      if (d > r - 30) return K.go(p, C, C);
      const q = K.nearest(p, K.others(s, p));
      if (!q) return K.go(p, C, C);
      // tấn công người đứng gần mép hơn mình
      const qd = Math.hypot(q.x - C, q.y - C);
      if (K.dist(p, q) < 70 && qd > d) return K.go(p, q.x, q.y, { b: K.press(p, 'b', K.dist(p, q) < 36 && Math.random() < 0.12) });
      return K.go(p, C + (p.x - C) * 0.5, C + (p.y - C) * 0.5);
    },
    floor(ctx, s) {
      cue('shrink', s.falls || 0, 'ko');
      rect(ctx, 0, 0, F, F, '#1f6fa8');
      for (let i = 0; i < 6; i++) ring(ctx, C, C, islandR(s) + 14 + i * 22 + ((s.t * 12) % 22), '#ffffff22', 2);
      const r = islandR(s);
      disc(ctx, C, C, r + 6, '#f2dc9b');
      disc(ctx, C, C, r, '#7cc25e');
      if (r < 70) ring(ctx, C, C, r, '#ff5a5f', 2);
    },
  },
);

// ---------- Đua vịt ----------
// bấm A, B xen kẽ để chèo; bấm trùng nút là vịt chúi đầu, chậm lại
const GOAL = 100, DLIMIT = 40;
export const duckRace = K.simple(
  { id: 'duckrace', name: 'Đua Vịt', desc: 'Bấm A và B xen kẽ thật nhanh để vịt bơi tới đích. Bấm trùng một nút hai lần là vịt chúi đầu', help: 'A, B: bấm xen kẽ để chèo', min: 1, max: 8, buttons: ['A', 'B'] },
  {
    extra: { pos: 0, last: null, trip: 0 },
    init(s) { s.players.forEach(p => { p.pos = 0; p.last = null; p.trip = 0; p.score = 0; }); },
    update(s, dt) {
      for (const p of s.players) {
        p.trip = Math.max(0, p.trip - dt);
        const k = p.tap.a ? 'a' : p.tap.b ? 'b' : null;
        if (!k || p.trip > 0) continue;
        if (k === p.last) { p.trip = 0.5; s.trips = (s.trips || 0) + 1; }
        else p.pos = Math.min(GOAL, p.pos + 1.6);
        p.last = k;
        p.score = Math.floor(p.pos);
      }
      const done = s.players.filter(p => p.pos >= GOAL);
      if (done.length) K.finish(s, done.map(p => p.id));
      else if (s.t >= DLIMIT) K.finish(s, K.top(s.players, p => p.pos));
    },
    bot(s, p) {
      // nhịp tay ~6–8 lần/giây, thỉnh thoảng bấm trùng
      p.bt = (p.bt ?? 0) + 1;
      if (p.bt % (p.rate ??= K.randi(4, 5))) return {};
      const k = Math.random() < 0.06 ? p.last ?? 'a' : p.last === 'a' ? 'b' : 'a';
      return { [k]: true };
    },
    val: p => `${Math.floor(p.pos)}%`,
    extraHud: s => `⏱ ${K.left(s, DLIMIT)}`,
    draw(ctx, s, me) {
      cue('duck', s.trips || 0, 'hit');
      const n = s.players.length, top = 70, lh = (F - top - 10) / n;
      rect(ctx, 0, 0, F, F, '#2f8fcf');
      rect(ctx, F - 40, top, 6, F - top - 10, '#fff');
      for (let i = 0; i < 12; i++) rect(ctx, F - 40, top + i * ((F - top - 10) / 12), 6, (F - top - 10) / 24, '#222');
      s.players.forEach((p, i) => {
        const y = top + lh * (i + 0.5), x = 24 + (p.pos / GOAL) * (F - 80);
        if (i) line(ctx, 0, top + lh * i, F, top + lh * i, '#ffffff33', 1);
        if (p.id === me) rect(ctx, 0, y - lh / 2, F, lh, '#ffffff18');
        const r = Math.min(13, lh * 0.38);
        ctx.save(); ctx.translate(x, y); if (p.trip > 0) ctx.rotate(0.6);
        disc(ctx, 0, 0, r, p.color);
        disc(ctx, r * 0.7, -r * 0.6, r * 0.55, p.color);
        disc(ctx, r * 0.85, -r * 0.7, r * 0.12, '#222');
        panel(ctx, r * 1.15, -r * 0.6, r * 0.6, r * 0.3, '#ff9f1a', 2);
        ctx.restore();
        text(ctx, p.name, x, y + r + 6, 8, '#fff');
      });
    },
  },
);

// ---------- Cướp cờ ----------
// hai đội trái/phải, cờ ở giữa. Cầm cờ chạy về vạch nhà mình là ghi điểm, bị đội kia chạm là rơi cờ.
const FLAG_WIN = 3, FLIMIT = 60, BASE = 50, FLAG_LOCK = 1.2, GRAB_SAFE = 0.5;
const side = (s, t) => s.players.filter(p => p.team === t);
const teamName = t => (t ? '🔵 Đội Phải' : '🔴 Đội Trái');
const lineUp = s => {
  const rows = Math.ceil(s.players.length / 2);
  s.players.forEach((p, i) => Object.assign(p, { x: p.team ? F - 30 : 30, y: 80 + (Math.floor(i / 2) + 0.5) * ((F - 100) / rows), kx: 0, ky: 0, stun: 0.6, fx: p.team ? -1 : 1, fy: 0 }));
  s.flag = { x: C, y: C + 10, by: null, lock: 0 };
};
export const flag = K.make(
  { id: 'flag', name: 'Cướp Cờ', desc: 'Hai đội tranh lá cờ giữa sân. Cầm cờ chạy về vạch nhà mình là ghi điểm, bị đội kia chạm vào là rơi cờ. Đội nào 3 điểm trước thắng', help: 'Cần: chạy · B: lao tới', min: 2, max: 8, buttons: ['B'] },
  {
    jump: false, limit: FLIMIT, noWalk: true,
    extra: (p, i) => ({ team: i % 2, dcd: 0 }),
    init(s) { s.pts = [0, 0]; lineUp(s); },
    move(s, p, dt) {
      p.dcd = Math.max(0, p.dcd - dt);
      if (p.tap.b && p.dcd <= 0) { p.dcd = 1.5; p.kx += p.fx * 300; p.ky += p.fy * 300; }
      K.walk(p, dt, 130, 14, 14, F - 14, F - 14);
    },
    update(s, dt, a) {
      const c = K.byId(s, s.flag.by);
      if (!c) {
        s.flag.lock = Math.max(0, s.flag.lock - dt);
        if (s.flag.lock > 0) return;
        // nhiều người cùng chạm một lúc thì bốc ngẫu nhiên, không ưu tiên ai vào phòng trước
        const hands = a.filter(p => p.stun <= 0 && Math.hypot(p.x - s.flag.x, p.y - s.flag.y) < 20);
        if (hands.length) Object.assign(s.flag, { by: K.pick(hands).id, safe: GRAB_SAFE });
        return;
      }
      s.flag.safe = Math.max(0, s.flag.safe - dt);
      if (s.flag.safe <= 0 && a.some(q => q.team !== c.team && q.stun <= 0 && K.dist(q, c) < TOUCH)) {
        c.stun = 1; s.flag = { x: C, y: C + 10, by: null, lock: FLAG_LOCK }; s.tags = (s.tags || 0) + 1;
      } else if (c.team ? c.x > F - BASE : c.x < BASE) {
        s.pts[c.team]++; c.score++; s.goals = (s.goals || 0) + 1; lineUp(s);
      }
    },
    end(s) {
      const w = s.pts.findIndex(v => v >= FLAG_WIN);
      if (w >= 0) return K.finish(s, side(s, w).map(p => p.id), `${teamName(w)} thắng!`);
      if (s.t < FLIMIT) return;
      if (s.pts[0] === s.pts[1]) return K.finish(s, [], 'Hoà!');
      const t = s.pts[0] > s.pts[1] ? 0 : 1;
      K.finish(s, side(s, t).map(p => p.id), `${teamName(t)} thắng!`);
    },
    val: p => (p.team ? '🔵' : '🔴') + p.score,
    extraHud: s => `🔴 ${s.pts[0]} : ${s.pts[1]} 🔵 · ⏱ ${K.left(s, FLIMIT)}`,
    bot(s, p) {
      const c = K.byId(s, s.flag.by), home = p.team ? F - 20 : 20;
      const foes = s.players.filter(q => q.team !== p.team);
      if (c === p) {
        // chạy về nhà, lách khỏi người đội kia gần nhất
        const e = K.nearest(p, foes);
        const dodge = e && K.dist(p, e) < 70 ? Math.sign(p.y - e.y || 1) * 60 : 0;
        return K.go(p, home, clamp(p.y + dodge, 30, F - 30));
      }
      if (!c) return K.go(p, s.flag.x + (p.ox ??= rand(-8, 8)), s.flag.y);
      if (c.team === p.team) {
        // hộ tống: chắn giữa người cầm cờ và đối thủ gần nhất
        const e = K.nearest(c, foes);
        return e ? K.go(p, (e.x + c.x) / 2, (e.y + c.y) / 2) : K.go(p, home, c.y);
      }
      // đuổi theo, đoán trước hướng chạy (mỗi bot đoán một kiểu), lao tới lúc ngẫu nhiên
      const d = K.dist(p, c), lead = (p.lead ??= rand(0, 30));
      return K.go(p, c.x + c.in.dx * lead, c.y + c.in.dy * lead, { b: K.press(p, 'b', d < 60 && d > 25 && Math.random() < 0.15) });
    },
    floor(ctx, s) {
      cue('flagtag', s.tags || 0, 'hit'); cue('flaggoal', s.goals || 0, 'win');
      rect(ctx, 0, 0, C, F, '#7a3b3b'); rect(ctx, C, 0, C, F, '#3b4f7a');
      rect(ctx, 0, 0, BASE, F, '#ff5a5f33'); rect(ctx, F - BASE, 0, BASE, F, '#3fa7ff33');
      line(ctx, BASE, 0, BASE, F, '#ff5a5f', 2); line(ctx, F - BASE, 0, F - BASE, F, '#3fa7ff', 2);
      line(ctx, C, 0, C, F, '#ffffff55', 2); ring(ctx, C, C + 10, 24, '#ffffff33', 2);
      if (!s.flag.by) { ctx.globalAlpha = s.flag.lock > 0 ? 0.4 : 1; drawFlag(ctx, s.flag.x, s.flag.y); ctx.globalAlpha = 1; }
    },
    drawChar(ctx, p, me, s) {
      ring(ctx, p.x, p.y + 11, 9, p.team ? '#3fa7ff' : '#ff5a5f', 3);
      K.char(ctx, p, me);
      if (s.flag.by === p.id) drawFlag(ctx, p.x + 8, p.y - 18);
    },
  },
);
function drawFlag(ctx, x, y) {
  line(ctx, x, y + 10, x, y - 14, '#ddd', 2);
  ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 14, y - 9); ctx.lineTo(x, y - 4); ctx.fill();
}

export default [hill, zombie, starfall, shrink, duckRace, flag];
