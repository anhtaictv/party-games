// Nhóm game đối đầu: bóng bàn, đấu kiếm, đua xe, bắn máy bay, pháo binh, gõ chữ, bóng đá.
import * as K from './kit.js';
const { rand, randi, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;

// ---------- Bóng bàn ----------
const PH = 300, PAD = 60;
const serve = (s, dir) => { const a = rand(-0.5, 0.5); s.ball = { x: F / 2, y: PH / 2, vx: Math.cos(a) * 170 * dir, vy: Math.sin(a) * 170, wait: 1 }; };
export const pong = K.simple(
  { id: 'pong', name: 'Bóng Bàn', desc: 'Đỡ bóng bằng vợt, đánh bằng mép vợt để bóng đi chéo. Ai được 5 điểm trước thắng', help: 'Cần lên/xuống: di chuyển vợt', min: 2, max: 2, buttons: [] },
  {
    fh: PH,
    init(s) { s.players.forEach((p, i) => Object.assign(p, { x: i ? F - 18 : 18, y: PH / 2 })); serve(s, pick([1, -1])); },
    update(s, dt) {
      for (const p of s.players) p.y = clamp(p.y + p.in.dy * 230 * dt, PAD / 2, PH - PAD / 2);
      const b = s.ball;
      if ((b.wait -= dt) > 0) return;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < 6 || b.y > PH - 6) { b.vy *= -1; b.y = clamp(b.y, 6, PH - 6); }
      for (const p of s.players) {
        if (Math.abs(b.x - p.x) < 10 && Math.abs(b.y - p.y) < PAD / 2 + 6 && Math.sign(b.vx) === Math.sign(p.x - F / 2)) {
          const sp = Math.min(520, Math.hypot(b.vx, b.vy) * 1.07), off = (b.y - p.y) / (PAD / 2);
          b.vx = -Math.sign(b.vx) * sp * Math.cos(off * 0.9); b.vy = sp * Math.sin(off * 0.9);
        }
      }
      if (b.x < -10 || b.x > F + 10) {
        const w = s.players[b.x < 0 ? 1 : 0]; w.score++;
        if (w.score >= 5) return K.finish(s, [w.id]);
        serve(s, b.x < 0 ? 1 : -1);
      }
    },
    bot(s, p) { const b = s.ball, coming = Math.sign(b.vx) === Math.sign(p.x - F / 2); if (coming && Math.random() < 0.02) p.err = rand(-45, 45); const ty = coming ? b.y + (p.err || 0) : PH / 2; return { dy: clamp((ty - p.y) / 25, -1, 1) * 0.75 }; },
    bg: '#004d40',
    draw(ctx, s, me) {
      rect(ctx, 0, 0, F, PH, '#00695c');
      for (let y = 0; y < PH; y += 20) rect(ctx, F / 2 - 1, y, 2, 10, '#fff8');
      for (const p of s.players) { rect(ctx, p.x - 5, p.y - PAD / 2, 10, PAD, p.color); if (p.id === me) ring(ctx, p.x, p.y, 8, '#fff', 2); }
      disc(ctx, s.ball.x, s.ball.y, 6, '#fff');
    },
  },
);

// ---------- Đấu kiếm ----------
const FY = 220;
const enGarde = s => { s.players.forEach((p, i) => Object.assign(p, { x: i ? 240 : 120, lunge: 0, cd: 0, fx: i ? -1 : 1, fy: 0 })); s.pause = 1; s.hit = null; };
export const fencing = K.simple(
  { id: 'fencing', name: 'Đấu Kiếm', desc: 'Tiến lùi và đâm trúng đối thủ trước. Ai được 5 điểm thắng', help: 'Cần trái/phải: tiến/lùi · B: đâm tới', min: 2, max: 2, buttons: ['B'] },
  {
    init: s => enGarde(s),
    update(s, dt) {
      if ((s.pause -= dt) > 0) return;
      const [a, b] = s.players;
      for (const p of s.players) {
        p.fx = s.players.indexOf(p) ? -1 : 1; p.fy = 0; // luôn nhìn về phía đối thủ
        p.cd -= dt; p.lunge = Math.max(0, p.lunge - dt);
        if (p.lunge <= 0) p.x = clamp(p.x + p.in.dx * 90 * dt, 20, F - 20);
        if (p.tap.b && p.cd <= 0) { p.lunge = 0.25; p.cd = 0.7; p.x += p.fx * 14; }
      }
      if (a.x > b.x - 24) { const m = (a.x + b.x) / 2; a.x = m - 12; b.x = m + 12; }
      const reach = p => (p.lunge > 0 ? 58 : 0);
      const ha = reach(a) > 0 && b.x - a.x < reach(a), hb = reach(b) > 0 && b.x - a.x < reach(b);
      if (ha !== hb) { const w = ha ? a : b; w.score++; s.hit = w.id; if (w.score >= 5) return K.finish(s, [w.id]); enGarde(s); s.hit = w.id; s.pause = 1.2; }
      else if (ha && hb) { enGarde(s); }
    },
    bot(s, p) {
      const q = s.players.find(q => q !== p), d = Math.abs(q.x - p.x);
      if (q.lunge > 0 && d < 70) return { dx: -p.fx };
      return { dx: d > 60 ? p.fx : Math.random() < 0.3 ? -p.fx * 0.5 : 0, b: K.press(p, 'b', d < 66 && Math.random() < 0.25) };
    },
    bg: '#263238',
    draw(ctx, s, me) {
      rect(ctx, 0, FY + 14, F, 6, '#90a4ae');
      for (const p of s.players) {
        K.char(ctx, { ...p, y: FY, z: 0, stun: 0, punch: 0 }, me, 16);
        const len = p.lunge > 0 ? 46 : 28;
        line(ctx, p.x + p.fx * 10, FY + 2, p.x + p.fx * (10 + len), FY - 2, '#eceff1', 3);
      }
      if (s.pause > 0 && s.hit) text(ctx, `${K.byId(s, s.hit).name} ghi điểm!`, F / 2, 120, 20, K.byId(s, s.hit).color);
    },
  },
);

// ---------- Đua xe ----------
const CX = F / 2, CY = F / 2, RX = 135, RY = 120, TW = 34;
const onTrack = p => { const e = Math.hypot((p.x - CX) / RX, (p.y - CY) / RY); return Math.abs(e - 1) * Math.min(RX, RY) < TW; };
const angAt = p => Math.atan2((p.y - CY) / RY, (p.x - CX) / RX);
const OIL = [0.9, 2.3, 3.6, 5.1].map(a => ({ x: CX + Math.cos(a) * RX * rand(0.85, 1.15), y: CY + Math.sin(a) * RY * rand(0.85, 1.15) }));
export const kartRace = K.make(
  { id: 'kart', name: 'Đua Xe', desc: 'Xe tự chạy, bạn chỉ việc lái. Đua 3 vòng, né vũng dầu', help: 'Cần: chọn hướng lái · B: tăng tốc (hồi 3 giây)', buttons: ['B'] },
  {
    jump: false, noWalk: true, limit: 120,
    pos: (i, n) => ({ x: CX + RX + (i - (n - 1) / 2) * 14, y: CY - 10 - i * 10, h: Math.PI / 2, prog: 0, boost: 0, bcd: 0, spin: 0, last: 0 }),
    init(s) { s.oil = OIL; for (const p of s.players) p.last = angAt(p); },
    move(s, p, dt) {
      p.bcd -= dt; p.boost -= dt; p.spin -= dt;
      if (p.tap.b && p.bcd <= 0) { p.boost = 1; p.bcd = 3; }
      if (p.spin > 0) p.h += 9 * dt;
      else if (Math.hypot(p.in.dx, p.in.dy) > 0.3) {
        let d = Math.atan2(p.in.dy, p.in.dx) - p.h;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        p.h += clamp(d, -3.2 * dt, 3.2 * dt);
      }
      const sp = p.spin > 0 ? 30 : (p.boost > 0 ? 170 : 115) * (onTrack(p) ? 1 : 0.45);
      p.x = clamp(p.x + Math.cos(p.h) * sp * dt, 8, F - 8); p.y = clamp(p.y + Math.sin(p.h) * sp * dt, 8, F - 8);
      p.fx = Math.cos(p.h); p.fy = Math.sin(p.h);
      if (p.spin <= -0.5 && s.oil.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 14)) p.spin = 1;
      const a = angAt(p); let d = a - p.last; d = Math.atan2(Math.sin(d), Math.cos(d)); p.prog += d; p.last = a;
      p.score = Math.max(0, Math.floor(p.prog / K.TAU));
      if (p.prog >= K.TAU * 3) K.finish(s, [p.id]);
    },
    update() {},
    end: s => K.timeUp(s, 120, p => p.prog),
    val: p => `vòng ${Math.min(3, p.score + 1)}/3`,
    bot(s, p) {
      const a = angAt(p) + 0.55, tx = CX + Math.cos(a) * RX, ty = CY + Math.sin(a) * RY;
      return K.go(p, tx, ty, { b: K.press(p, 'b', Math.random() < 0.02) });
    },
    bg: '#33691e',
    floor(ctx, s) {
      ctx.fillStyle = '#558b2f'; ctx.fillRect(0, 0, F, F);
      ctx.beginPath(); ctx.ellipse(CX, CY, RX + TW, RY + TW, 0, 0, K.TAU); ctx.fillStyle = '#616161'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(CX, CY, RX - TW, RY - TW, 0, 0, K.TAU); ctx.fillStyle = '#558b2f'; ctx.fill();
      for (let k = 0; k < 6; k++) rect(ctx, CX + RX - TW + k * 11.3, CY - 3, 11.3, 6, k % 2 ? '#fff' : '#222');
      for (const o of s.oil) { ctx.beginPath(); ctx.ellipse(o.x, o.y, 13, 8, 0.5, 0, K.TAU); ctx.fillStyle = '#111c'; ctx.fill(); }
    },
    drawChar(ctx, p, me) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.h);
      rect(ctx, -10, -6, 20, 12, p.color); rect(ctx, 2, -4, 5, 8, '#cfd8dc');
      if (p.boost > 0) rect(ctx, -16, -3, 6, 6, '#ffab00');
      ctx.restore();
      if (p.id === me) ring(ctx, p.x, p.y, 14, '#fff', 1.5);
      text(ctx, p.name, p.x, p.y - 16, 9);
    },
  },
);

// ---------- Bắn máy bay ----------
const ship = (ctx, p, me) => {
  ctx.globalAlpha = p.inv > 0 && Math.floor(p.inv * 10) % 2 ? 0.4 : 1;
  ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(p.x, p.y - 14); ctx.lineTo(p.x + 12, p.y + 10); ctx.lineTo(p.x - 12, p.y + 10); ctx.fill();
  disc(ctx, p.x, p.y, 3.5, '#fff');
  if (p.id === me) ring(ctx, p.x, p.y, 17, '#fff', 1.5);
  text(ctx, p.name, p.x, p.y + 20, 9);
  ctx.globalAlpha = 1;
};
export const skyShooter = K.make(
  { id: 'skyshooter', name: 'Phi Đội Bắn Máy Bay', desc: 'Bay và tự động bắn hạ máy bay địch, cuối trận có phi thuyền trùm. Nhiều điểm nhất thắng', help: 'Cần: bay 8 hướng (tự bắn)', buttons: [] },
  {
    jump: false, noSeparate: true, speed: 160, bounds: [14, 180, F - 14, F - 14],
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * Math.min(60, 320 / n), y: 320, fcd: 0 }),
    init: s => { s.foes = []; s.shots = []; s.ebul = []; s.next = 1; s.boss = null; },
    update(s, dt, a) {
      if (s.t > 35 && !s.boss) s.boss = { x: F / 2, y: 50, hp: 80, dir: 1, cd: 1 };
      if (!s.boss && (s.next -= dt) <= 0) { s.foes.push({ x: rand(20, F - 20), y: -10, vy: rand(50, 90), hp: 2, cd: rand(1, 2.5) }); s.next = Math.max(0.35, 1 - s.t / 60); }
      for (const p of a) if ((p.fcd -= dt) <= 0) { p.fcd = 0.28; s.shots.push({ x: p.x, y: p.y - 14, o: p.id }); }
      for (const b of s.shots) b.y -= 380 * dt;
      for (const f of s.foes) { f.y += f.vy * dt; if ((f.cd -= dt) <= 0) { f.cd = rand(1.5, 3); s.ebul.push({ x: f.x, y: f.y, vx: 0, vy: 160 }); } }
      const bo = s.boss;
      if (bo) {
        bo.x += bo.dir * 60 * dt; if (bo.x < 60 || bo.x > F - 60) bo.dir *= -1;
        if ((bo.cd -= dt) <= 0) { bo.cd = 0.9; for (let k = -2; k <= 2; k++) s.ebul.push({ x: bo.x, y: bo.y + 20, vx: k * 50, vy: 150 }); }
      }
      for (const b of s.ebul) { b.x += b.vx * dt; b.y += b.vy * dt; }
      for (const b of s.shots) {
        const f = s.foes.find(f => Math.abs(f.x - b.x) < 14 && Math.abs(f.y - b.y) < 14);
        const p = K.byId(s, b.o);
        if (f) { b.dead = true; if (--f.hp <= 0) { f.dead = true; p.score++; } }
        else if (bo && Math.abs(bo.x - b.x) < 45 && Math.abs(bo.y - b.y) < 22) { b.dead = true; p.score++; if (--bo.hp <= 0) { p.score += 10; s.boss = null; s.t = Math.max(s.t, 59); } }
      }
      for (const p of a) {
        if (p.inv > 0) continue;
        const hit = s.ebul.find(b => Math.hypot(b.x - p.x, b.y - p.y) < 9) ?? s.foes.find(f => Math.hypot(f.x - p.x, f.y - p.y) < 18);
        if (hit) { hit.dead = true; p.score = Math.max(0, p.score - 2); p.inv = 1.5; }
      }
      s.shots = s.shots.filter(b => !b.dead && b.y > -10);
      s.foes = s.foes.filter(f => !f.dead && f.y < F + 20);
      s.ebul = s.ebul.filter(b => !b.dead && b.y < F + 10 && b.x > -10 && b.x < F + 10);
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const b = s.ebul.find(b => Math.abs(b.x - p.x) < 22 && b.y < p.y && p.y - b.y < 60);
      if (b) return { dx: p.x < b.x ? -1 : 1, dy: 0.3 };
      const t = s.boss ?? K.nearest(p, s.foes);
      return t ? { dx: clamp((t.x - p.x) / 20, -1, 1), dy: clamp((300 - p.y) / 40, -1, 1) } : {};
    },
    bg: '#0d1b2a',
    under(ctx, s) {
      for (const f of s.foes) { ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.moveTo(f.x, f.y + 12); ctx.lineTo(f.x + 12, f.y - 8); ctx.lineTo(f.x - 12, f.y - 8); ctx.fill(); }
      if (s.boss) { rect(ctx, s.boss.x - 45, s.boss.y - 18, 90, 36, '#6a1b9a'); rect(ctx, s.boss.x - 45, s.boss.y - 28, 90 * (s.boss.hp / 80), 5, '#ff5a5f'); }
      for (const b of s.shots) rect(ctx, b.x - 1.5, b.y - 6, 3, 10, '#fff59d');
      for (const b of s.ebul) disc(ctx, b.x, b.y, 4, '#ff8a80');
    },
    drawChar: ship,
  },
);

// ---------- Né phi thuyền ----------
export const skyDodge = K.make(
  { id: 'skydodge', name: 'Né Phi Thuyền', desc: 'Phi thuyền khổng lồ xả đạn, chỉ trúng buồng lái mới mất mạng. Người cuối cùng còn bay thắng', help: 'Cần: bay 8 hướng', buttons: [] },
  {
    jump: false, noSeparate: true, speed: 140, bounds: [12, 110, F - 12, F - 12],
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * Math.min(60, 320 / n), y: 300 }),
    init: s => { s.boss = { x: F / 2, y: 50, dir: 1 }; s.bul = []; s.cd = 1; s.pat = 0; s.spin = 0; },
    update(s, dt, a) {
      const b = s.boss; b.x += b.dir * 50 * dt; if (b.x < 70 || b.x > F - 70) b.dir *= -1;
      s.spin += dt * 2.2;
      if ((s.cd -= dt) <= 0) {
        const sp = 110 + s.t * 1.5;
        s.pat = (s.pat + 1) % 3;
        if (s.pat === 0) for (let k = 0; k < 12; k++) { const t = (k / 12) * K.TAU + s.spin; s.bul.push({ x: b.x, y: b.y, vx: Math.cos(t) * sp, vy: Math.sin(t) * sp }); }
        else if (s.pat === 1) { const p = pick(a); const t = Math.atan2(p.y - b.y, p.x - b.x); for (const o of [-0.2, 0, 0.2]) s.bul.push({ x: b.x, y: b.y, vx: Math.cos(t + o) * sp * 1.3, vy: Math.sin(t + o) * sp * 1.3 }); }
        else for (let k = 0; k < 7; k++) s.bul.push({ x: rand(10, F - 10), y: 0, vx: 0, vy: sp });
        s.cd = Math.max(0.5, 1.4 - s.t / 60);
      }
      for (const o of s.bul) { o.x += o.vx * dt; o.y += o.vy * dt; for (const p of a) if (Math.hypot(o.x - p.x, o.y - p.y) < 8) K.hurt(p, 1.5); }
      s.bul = s.bul.filter(o => o.x > -10 && o.x < F + 10 && o.y > -10 && o.y < F + 10);
    },
    bot(s, p) {
      const o = s.bul.filter(o => Math.hypot(o.x - p.x, o.y - p.y) < 50 && (o.x - p.x) * o.vx + (o.y - p.y) * o.vy < 0);
      if (o.length) { const c = K.nearest(p, o); return K.flee(p, c.x, c.y); }
      return K.wander(p, 40, 180, F - 40, F - 30);
    },
    bg: '#1a1033',
    under(ctx, s) {
      const b = s.boss;
      ctx.fillStyle = '#4a148c'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 70, 28, 0, 0, K.TAU); ctx.fill(); disc(ctx, b.x, b.y, 12, '#ff5a5f');
      for (const o of s.bul) disc(ctx, o.x, o.y, 4.5, '#ffd54f');
    },
    drawChar: ship,
  },
);

// ---------- Pháo binh ----------
const AW = 360, AH = 300, NT = 37, G = 300;
const groundAt = (s, x) => { const i = clamp(x / 10, 0, NT - 1.001), k = Math.floor(i); return s.ter[k] + (s.ter[k + 1] - s.ter[k]) * (i - k); };
export const artillery = K.make(
  { id: 'artillery', name: 'Pháo Binh', desc: 'Canh góc, lực và hướng gió để bắn pháo trúng đối thủ. Người cuối cùng còn trụ thắng', help: 'Cần trái/phải: đi · lên/xuống: chỉnh nòng · giữ B: lấy lực, thả để bắn · X: phát POW khi đầy nộ · Y: nhảy', min: 2, buttons: ['B', 'X', 'Y'] },
  {
    fh: AH, noWalk: true, noSeparate: true, limit: 120,
    pos: (i, n) => ({ x: 30 + (i * (AW - 60)) / Math.max(1, n - 1), ang: i < n / 2 ? 0.8 : Math.PI - 0.8, pow: 0, cd: 0, rage: 0 }),
    init(s) {
      const a = rand(0, 6), b = rand(0, 6);
      s.ter = Array.from({ length: NT }, (_, i) => 200 + Math.sin(i * 0.3 + a) * 35 + Math.sin(i * 0.11 + b) * 30);
      s.wind = rand(-60, 60); s.wt = 8; s.shells = []; s.booms = [];
      for (const p of s.players) p.y = groundAt(s, p.x) - 10;
    },
    move(s, p, dt) {
      p.cd -= dt;
      p.x = clamp(p.x + p.in.dx * 40 * dt, 8, AW - 8);
      p.ang = clamp(p.ang - p.in.dy * 1.5 * dt * (Math.cos(p.ang) >= 0 ? 1 : -1), 0.05, Math.PI - 0.05);
      if (Math.abs(p.in.dx) > 0.3) { const right = p.in.dx > 0; if (right !== Math.cos(p.ang) > 0) p.ang = Math.PI - p.ang; }
      K.jump(p, dt, 160);
      const gy = groundAt(s, p.x) - 10;
      p.y = gy;
      const fire = (big) => { const v = 120 + p.pow * 300; s.shells.push({ x: p.x, y: p.y - p.z - 6, vx: Math.cos(p.ang) * v, vy: -Math.sin(p.ang) * v, o: p.id, r: big ? 50 : 28 }); p.pow = 0; p.cd = 1.5; };
      if (p.cd <= 0) {
        if (p.in.b) p.pow = Math.min(1, p.pow + dt / 1.2);
        else if (p.pow > 0) fire(false);
        if (p.tap.x && p.rage >= 1) { p.rage = 0; p.pow = Math.max(p.pow, 0.6); fire(true); }
      }
      p.fx = Math.cos(p.ang); p.fy = -Math.sin(p.ang);
    },
    update(s, dt, a) {
      if ((s.wt -= dt) <= 0) { s.wind = rand(-70, 70); s.wt = 8; }
      for (const sh of s.shells) {
        sh.vx += s.wind * dt; sh.vy += G * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt;
        const hitP = a.find(p => p.id !== sh.o && Math.hypot(p.x - sh.x, p.y - p.z - sh.y) < 12);
        if (sh.x < -40 || sh.x > AW + 40 || sh.y > AH + 20) { sh.dead = true; continue; }
        if (!hitP && (sh.x < 0 || sh.x > AW || sh.y < groundAt(s, sh.x))) continue;
        sh.dead = true;
        s.booms.push({ x: sh.x, y: sh.y, r: sh.r, t: 0.4 });
        for (let i = 0; i < NT; i++) { const d = Math.abs(i * 10 - sh.x); if (d < sh.r) s.ter[i] = Math.min(AH - 10, Math.max(s.ter[i], sh.y + Math.sqrt(sh.r * sh.r - d * d) * 0.6)); }
        for (const p of a) if (Math.hypot(p.x - sh.x, p.y - sh.y) < sh.r && K.hurt(p, 0.5)) { p.rage = Math.min(1, p.rage + 0.5); if (!p.alive) K.byId(s, sh.o).score++; }
      }
      s.shells = s.shells.filter(x => !x.dead);
      for (const b of s.booms) b.t -= dt;
      s.booms = s.booms.filter(b => b.t > 0);
    },
    bot(s, p) {
      const q = K.nearest(p, K.others(s, p));
      if (!q) return {};
      const dx = q.x - p.x, right = dx > 0;
      const want = right ? Math.PI / 4 : (3 * Math.PI) / 4;
      if (Math.abs(p.ang - want) > 0.08) return { dx: right === Math.cos(p.ang) > 0 ? 0 : right ? 0.4 : -0.4, dy: (p.ang < want) === right ? 1 : -1 };
      if (p.cd > 0) return {};
      if (p.target === undefined) { const v = Math.sqrt(Math.max(1, Math.abs(dx) * G * (1 - (s.wind * Math.sign(dx)) / 400))); p.target = clamp((v - 120) / 300 + rand(-0.07, 0.07), 0.05, 1); }
      if (p.pow < p.target) return { b: true, x: K.press(p, 'x', p.rage >= 1) };
      p.target = undefined;
      return {};
    },
    val: K.hearts,
    extraHud: s => `Gió ${s.wind > 0 ? '→' : '←'} ${Math.abs(Math.round(s.wind))}`,
    bg: '#90caf9',
    floor(ctx, s) {
      ctx.beginPath(); ctx.moveTo(0, AH);
      s.ter.forEach((h, i) => ctx.lineTo(i * 10, h));
      ctx.lineTo(AW, AH); ctx.closePath(); ctx.fillStyle = '#6d8b3a'; ctx.fill();
    },
    over(ctx, s) {
      for (const p of K.alive(s)) {
        line(ctx, p.x, p.y - p.z, p.x + Math.cos(p.ang) * 22, p.y - p.z - Math.sin(p.ang) * 22, '#333', 4);
        if (p.pow > 0) rect(ctx, p.x - 15, p.y + 14, 30 * p.pow, 4, '#ff7043');
        if (p.rage >= 1) text(ctx, 'POW', p.x, p.y + 24, 8, '#ff1744');
      }
      for (const sh of s.shells) disc(ctx, sh.x, sh.y, sh.r > 30 ? 6 : 4, '#222');
      for (const b of s.booms) disc(ctx, b.x, b.y, b.r * (1.1 - b.t), '#ffab40aa');
    },
  },
);

// ---------- Gõ chữ ----------
const ROWS_K = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const KEYPOS = {};
ROWS_K.forEach((r, j) => [...r].forEach((c, i) => (KEYPOS[c] = { x: 22 + i * 35 + j * 17, y: 140 + j * 70 })));
const WORDS = ['MEO', 'CHO', 'NHA', 'HOA', 'XE', 'VOI', 'CAY', 'SONG', 'NUOC', 'BAO', 'MUA', 'GIO', 'TRANG', 'BIEN', 'KEO', 'BANH'];
export const typingRace = K.make(
  { id: 'typing', name: 'Chạy Gõ Chữ', desc: 'Chạy tới từng phím trên bàn phím khổng lồ để gõ ra từ. Ai gõ xong 4 từ trước thắng', help: 'Cần: chạy tới phím · B: gõ phím đang đứng', buttons: ['B'] },
  {
    jump: false, speed: 140, noSeparate: true, limit: 120, bounds: [10, 100, F - 10, F - 10],
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * 40, y: 330, w: 0, c: 0, bad: 0 }),
    init: s => { s.words = K.shuffle([...WORDS]).slice(0, 4); },
    update(s, dt, a) {
      for (const p of a) {
        p.bad = Math.max(0, p.bad - dt);
        if (!p.tap.b) continue;
        const key = Object.keys(KEYPOS).find(k => Math.abs(KEYPOS[k].x - p.x) < 16 && Math.abs(KEYPOS[k].y - p.y) < 30);
        if (key && key === s.words[p.w][p.c]) { if (++p.c >= s.words[p.w].length) { p.c = 0; p.w++; p.score++; } if (p.w >= s.words.length) return K.finish(s, [p.id]); }
        else p.bad = 0.4;
      }
    },
    end: s => K.timeUp(s, 120, p => p.w * 10 + p.c),
    val: p => `${p.score}/4`,
    bot(s, p) {
      const k = KEYPOS[s.words[p.w]?.[p.c]];
      if (!k) return {};
      const there = Math.abs(k.x - p.x) < 8 && Math.abs(k.y - p.y) < 12;
      return there ? { b: K.press(p, 'b', Math.random() < 0.5) } : K.go(p, k.x, k.y);
    },
    floor(ctx, s, me) {
      rect(ctx, 0, 0, F, F, '#37474f');
      const mine = K.byId(s, me) ?? s.players[0], word = s.words[Math.min(mine.w, s.words.length - 1)];
      text(ctx, 'Gõ:', 60, 50, 14, '#aaa');
      [...word].forEach((ch, i) => text(ctx, ch, 110 + i * 28, 50, 26, i < mine.c && mine.w < s.words.length ? '#5ad17a' : '#fff'));
      for (const [k, { x, y }] of Object.entries(KEYPOS)) { rect(ctx, x - 15, y - 28, 30, 56, '#eceff1'); text(ctx, k, x, y, 16, '#263238'); }
    },
    over(ctx, s) { for (const p of s.players) if (p.bad) text(ctx, '✖', p.x, p.y - 26, 12, '#ff5a5f'); },
  },
);

// ---------- Bóng đá ----------
const SW = 360, SH = 240, GT = 90, GB = 150;
const side = (s, p) => s.players.indexOf(p) % 2; // 0 = đội Trái (sút sang phải), 1 = đội Phải
const kickoff = s => {
  s.ball = { x: SW / 2, y: SH / 2, vx: 0, vy: 0 };
  s.players.forEach((p, i) => Object.assign(p, { x: side(s, p) ? SW - 70 - Math.floor(i / 2) * 40 : 70 + Math.floor(i / 2) * 40, y: SH / 2 + (i > 1 ? 50 : -20), kx: 0, ky: 0 }));
};
const GOLDEN = 45;
export const soccer = K.make(
  { id: 'soccer', name: 'Bóng Đá', desc: 'Sút vào gôn đối phương, xô người để cướp bóng. 25 giây cuối bàn thắng tính gấp đôi, hòa thì đá bàn thắng vàng', help: 'Cần: chạy, chạm bóng là dắt bóng · B: sút/chuyền · X: xô', min: 2, buttons: ['B', 'X'] },
  {
    fw: SW, fh: SH, jump: false, speed: 120, limit: 90,
    init(s) { s.goals = [0, 0]; s.golden = false; s.flash = 0; kickoff(s); },
    move(s, p) { if (p.tap.x) K.shove(s, p, 30, 260, 0.6); },
    update(s, dt, a) {
      const b = s.ball;
      s.flash = Math.max(0, s.flash - dt);
      for (const p of a) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < 22 && p.tap.b) { b.vx = p.fx * 330; b.vy = p.fy * 330; }
        else if (d < 20) { b.vx = p.fx * 150; b.vy = p.fy * 150; b.x = p.x + p.fx * 20; b.y = p.y + p.fy * 20; }
      }
      const k = Math.exp(-1.5 * dt); b.vx *= k; b.vy *= k;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < 6 || b.y > SH - 6) { b.vy *= -0.8; b.y = clamp(b.y, 6, SH - 6); }
      const inGoal = b.y > GT && b.y < GB;
      if ((b.x < 6 || b.x > SW - 6) && !inGoal) { b.vx *= -0.8; b.x = clamp(b.x, 6, SW - 6); }
      if (b.x < 0 || b.x > SW) {
        const t = b.x > SW ? 0 : 1;
        s.goals[t] += s.t > 65 ? 2 : 1; s.flash = 1.5; s.who = t;
        for (const p of s.players) p.score = s.goals[side(s, p)];
        if (s.golden) return K.finish(s, s.players.filter(p => side(s, p) === t).map(p => p.id), `Bàn thắng vàng! Đội ${t ? 'Phải' : 'Trái'} thắng`);
        kickoff(s);
      }
    },
    end(s) {
      if (s.t < 90) return;
      // bàn thắng vàng có hạn giờ, không thì ván có thể kéo mãi
      if (s.goals[0] === s.goals[1]) { s.golden = true; if (s.t >= 90 + GOLDEN) K.finish(s, [], 'Hoà!'); return; }
      const t = s.goals[0] > s.goals[1] ? 0 : 1;
      K.finish(s, s.players.filter(p => side(s, p) === t).map(p => p.id), `Đội ${t ? 'Phải' : 'Trái'} thắng ${s.goals[t]}-${s.goals[1 - t]}`);
    },
    val: () => '',
    extraHud: s => `Trái ${s.goals[0]} - ${s.goals[1]} Phải · ${s.golden ? `Bàn thắng vàng ⏱ ${K.left(s, 90 + GOLDEN)}` : `⏱ ${K.left(s, 90)}${s.t > 65 ? ' x2' : ''}`}`,
    bot(s, p) {
      const b = s.ball, gx = side(s, p) ? 0 : SW, dir = Math.sign(gx - b.x) || 1;
      const bx = b.x - dir * 16, by = b.y - ((SH / 2 - b.y) / SW) * 10;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < 22 && (gx - p.x) * dir > 0) return K.go(p, gx, SH / 2, { b: K.press(p, 'b', Math.abs(gx - p.x) < 150) });
      const foe = K.nearest(p, K.others(s, p).filter(q => side(s, q) !== side(s, p)));
      return K.go(p, bx, by, { x: K.press(p, 'x', foe && K.dist(p, foe) < 26 && Math.random() < 0.2) });
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, SW, SH, '#2e7d32');
      line(ctx, SW / 2, 0, SW / 2, SH, '#fff8', 2); ring(ctx, SW / 2, SH / 2, 30, '#fff8', 2);
      rect(ctx, 0, GT, 6, GB - GT, '#fff'); rect(ctx, SW - 6, GT, 6, GB - GT, '#fff');
    },
    over(ctx, s) {
      disc(ctx, s.ball.x, s.ball.y, 7, '#fff'); ring(ctx, s.ball.x, s.ball.y, 7, '#222', 1);
      if (s.flash) text(ctx, 'VÀOOO!', SW / 2, 40, 26, '#ffeb3b');
      s.players.forEach(p => text(ctx, side(s, p) ? 'P' : 'T', p.x, p.y + 20, 8, '#fff'));
    },
  },
);

export default [pong, fencing, kartRace, skyShooter, skyDodge, artillery, typingRace, soccer];
