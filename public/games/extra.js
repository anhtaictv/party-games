// Chiếm đất, cầu băng, bắt đom đóm, đuổi hình bắt bóng, rắn săn mồi, ném bóng né.
import * as K from './kit.js';
const { rand, clamp, disc, ring, rect, text, line, TAU } = K;
const F = 360;
const CORN = [[40, 40], [F - 40, F - 40], [40, F - 40], [F - 40, 40]];
const corner = i => ({ x: CORN[i][0], y: CORN[i][1] });
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const setc = (str, i, ch) => str.slice(0, i) + ch + str.slice(i + 1);
// sương tối: chỉ chừa vòng sáng quanh người xem
export function fog(ctx, s, me, r, c = '#000000ea') {
  const p = K.byId(s, me);
  if (!p || s.phase !== 'play') return;
  ctx.save(); ctx.beginPath(); ctx.rect(-50, -50, F + 100, F + 100);
  ctx.arc(p.x, p.y, r, 0, TAU, true); ctx.fillStyle = c; ctx.fill('evenodd'); ctx.restore();
}

// ---------- Chiếm đất ----------
// đất và vệt lưu dạng chuỗi '0'..'4' (số thứ tự người + 1) cho gói mạng nhỏ
const LG = 24, LC = F / LG;
const lcell = p => clamp(Math.floor(p.y / LC), 0, LG - 1) * LG + clamp(Math.floor(p.x / LC), 0, LG - 1);
const LHOME = [[2, 2], [LG - 3, LG - 3], [2, LG - 3], [LG - 3, 2]];
function home(s, k) {
  const [cx, cy] = LHOME[k], p = s.players[k];
  for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) s.land = setc(s.land, y * LG + x, String(k + 1));
  p.x = (cx + 0.5) * LC; p.y = (cy + 0.5) * LC;
}
// về tới đất mình: vệt thành đất, ô nào bị bao kín (không thông ra mép sân) cũng thành đất
export function claim(s, ch) {
  let land = '';
  for (let i = 0; i < LG * LG; i++) land += s.trail[i] === ch ? ch : s.land[i];
  s.trail = s.trail.replaceAll(ch, '0');
  const out = new Uint8Array(LG * LG), q = [];
  const visit = k => { if (!out[k] && land[k] !== ch) { out[k] = 1; q.push(k); } };
  for (let i = 0; i < LG; i++) { visit(i); visit((LG - 1) * LG + i); visit(i * LG); visit(i * LG + LG - 1); }
  while (q.length) {
    const k = q.pop(), x = k % LG, y = (k - x) / LG;
    for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < LG && ny < LG) visit(ny * LG + nx); }
  }
  let res = '';
  for (let i = 0; i < LG * LG; i++) res += out[i] ? land[i] : ch;
  s.land = res;
}
export const landGrab = K.make(
  { id: 'landgrab', name: 'Chiếm Đất', desc: 'Ra khỏi đất mình để lại vệt, vòng về khép kín là chiếm hết phần bên trong. Bị dẫm lên vệt là mất vệt và về nhà', help: 'Cần: chạy vòng ra ngoài rồi quay về đất mình', buttons: [] },
  {
    jump: false, speed: 115, limit: 60, noSeparate: true,
    init(s) { s.land = '0'.repeat(LG * LG); s.trail = '0'.repeat(LG * LG); s.players.forEach((p, k) => home(s, k)); },
    update(s, dt, a) {
      for (const p of a) {
        const k = s.players.indexOf(p), ch = String(k + 1), i = lcell(p), t = s.trail[i];
        if (t !== '0' && t !== ch) { // dẫm vệt người khác: người đó bị cắt
          const v = s.players[+t - 1];
          s.trail = s.trail.replaceAll(t, '0'); v.stun = 1; v.inv = 1; home(s, +t - 1);
        }
        if (s.land[i] === ch) { if (s.trail.includes(ch)) claim(s, ch); }
        else if (s.trail[i] === '0') s.trail = setc(s.trail, i, ch);
      }
      s.players.forEach((p, k) => { const ch = String(k + 1); p.score = 0; for (const c of s.land) if (c === ch) p.score++; });
    },
    end: s => K.timeUp(s, 60, p => p.score),
    val: p => p.score,
    bot(s, p) {
      const k = s.players.indexOf(p), ch = String(k + 1), i = lcell(p);
      let tl = 0; for (const c of s.trail) if (c === ch) tl++;
      const rival = K.nearest(p, K.others(s, p));
      const atHome = s.land[i] === ch;
      if (!atHome && (tl > 14 || (rival && K.dist(p, rival) < 55 && tl > 2))) {
        p.way = null; // về nhà gấp: tìm ô đất mình gần nhất
        let best = null, bd = Infinity;
        for (let j = 0; j < LG * LG; j++) if (s.land[j] === ch) { const x = (j % LG + 0.5) * LC, y = (Math.floor(j / LG) + 0.5) * LC, d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = [x, y]; } }
        return best ? K.go(p, ...best) : {};
      }
      if (!p.way?.length) {
        if (!atHome) { p.way = null; return K.go(p, ...LHOME[k].map(c => (c + 0.5) * LC)); }
        // đi hai cạnh của một hình vuông rồi về, khép được vòng
        const ang = rand(0, TAU), L = rand(40, 75), A = { x: clamp(p.x + Math.cos(ang) * L, 10, F - 10), y: clamp(p.y + Math.sin(ang) * L, 10, F - 10) };
        p.way = [A, { x: clamp(A.x + Math.cos(ang + Math.PI / 2) * L, 10, F - 10), y: clamp(A.y + Math.sin(ang + Math.PI / 2) * L, 10, F - 10) }];
      }
      const w = p.way[0];
      if (Math.hypot(w.x - p.x, w.y - p.y) < 8) p.way.shift();
      return K.go(p, w.x, w.y);
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#e9e4d4');
      for (let i = 0; i < LG * LG; i++) {
        const l = s.land[i], t = s.trail[i], x = (i % LG) * LC, y = Math.floor(i / LG) * LC;
        if (l !== '0') rect(ctx, x, y, LC, LC, s.players[+l - 1].color);
        if (t !== '0') rect(ctx, x + 3, y + 3, LC - 6, LC - 6, K.shade(s.players[+t - 1].color, 0.45));
      }
    },
  },
);

// ---------- Cầu băng ----------
// ô băng: 2 = nguyên, 1 = nứt, 0 = đang vỡ, -1 = hố nước
const IG = 8, IC = F / IG;
const icell = p => clamp(Math.floor(p.y / IC), 0, IG - 1) * IG + clamp(Math.floor(p.x / IC), 0, IG - 1);
export const iceBridge = K.make(
  { id: 'icebridge', name: 'Cầu Băng', desc: 'Sàn băng trơn trượt, ô nào bị dẫm hai lần là vỡ thành hố. Xô người khác trượt xuống nước, ai đứng lại cuối cùng thắng', help: 'Cần: trượt (có quán tính) · B: xô', min: 1, buttons: ['B'] },
  {
    jump: false, noWalk: true, limit: 60,
    pos: i => ({ x: [IC * 1.5, F - IC * 1.5, IC * 1.5, F - IC * 1.5][i], y: [IC * 1.5, F - IC * 1.5, F - IC * 1.5, IC * 1.5][i], cell: -1, scd: 0 }),
    init(s) { s.ice = Array(IG * IG).fill(2); s.crack = Array(IG * IG).fill(0); },
    move(s, p, dt) {
      p.vx += p.in.dx * 380 * dt; p.vy += p.in.dy * 380 * dt;
      const k = Math.exp(-0.9 * dt), sp = Math.hypot(p.vx, p.vy);
      p.vx *= k; p.vy *= k;
      if (sp > 170) { p.vx *= 170 / sp; p.vy *= 170 / sp; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 12 || p.x > F - 12) { p.x = clamp(p.x, 12, F - 12); p.vx *= -0.5; }
      if (p.y < 12 || p.y > F - 12) { p.y = clamp(p.y, 12, F - 12); p.vy *= -0.5; }
      p.scd -= dt;
      if (p.tap.b && p.scd <= 0) {
        p.scd = 1; p.punch = 0.2;
        for (const q of K.others(s, p)) {
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
          if (d < 38 && d > 0 && (dx * p.fx + dy * p.fy) / d > 0.2) { q.vx += (dx / d) * 240; q.vy += (dy / d) * 240; q.stun = 0.35; }
        }
      }
    },
    update(s, dt, a) {
      for (let i = 0; i < IG * IG; i++) if (s.ice[i] === 0 && (s.crack[i] -= dt) <= 0) s.ice[i] = -1;
      for (const p of a) {
        const c = icell(p);
        if (c !== p.cell) { p.cell = c; if (s.ice[c] > 0 && --s.ice[c] === 0) s.crack[c] = 0.7; }
        if (s.ice[c] === -1) { p.alive = false; }
      }
    },
    end: s => K.lastStanding(s, 60, () => 1),
    val: p => (p.alive ? '🧊' : '✖'),
    bot(s, p) {
      p.rt = (p.rt || 0) - 1 / 30;
      if (p.rt <= 0 || s.ice[p.tg] < 1) {
        p.rt = rand(1, 2);
        let best = 0, bs = -Infinity;
        for (let i = 0; i < IG * IG; i++) {
          if (s.ice[i] < 1) continue;
          const x = i % IG, y = Math.floor(i / IG);
          let sc = s.ice[i] * 4 - Math.hypot((x + 0.5) * IC - p.x, (y + 0.5) * IC - p.y) / 50 + rand(0, 2);
          for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < IG && ny < IG && s.ice[ny * IG + nx] < 1) sc -= 2; }
          if (sc > bs) { bs = sc; best = i; }
        }
        p.tg = best;
      }
      const tx = (p.tg % IG + 0.5) * IC, ty = (Math.floor(p.tg / IG) + 0.5) * IC;
      // lái có tính tới quán tính: hướng về đích trừ bớt vận tốc đang có
      let dx = (tx - p.x) / 50 - p.vx / 110, dy = (ty - p.y) / 50 - p.vy / 110;
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      const q = K.nearest(p, K.others(s, p));
      const hit = q && K.dist(p, q) < 34 && ((q.x - p.x) * p.fx + (q.y - p.y) * p.fy) > 0;
      return { dx, dy, b: K.press(p, 'b', hit && Math.random() < 0.3) };
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#0d3b66');
      for (let i = 0; i < IG * IG; i++) {
        const x = (i % IG) * IC, y = Math.floor(i / IG) * IC, v = s.ice[i];
        if (v === -1) { rect(ctx, x + 2, y + 2, IC - 4, IC - 4, '#0a2a4a'); continue; }
        const flash = v === 0 && Math.floor(s.crack[i] * 12) % 2;
        rect(ctx, x + 2, y + 2, IC - 4, IC - 4, flash ? '#ff8a80' : v === 2 ? '#d6f1ff' : '#a9dcf5');
        rect(ctx, x + 6, y + 6, IC * 0.35, 4, '#ffffffaa');
        if (v <= 1) { line(ctx, x + 8, y + 10, x + IC / 2, y + IC / 2, '#4a7fa8', 2); line(ctx, x + IC / 2, y + IC / 2, x + IC - 10, y + IC - 14, '#4a7fa8', 2); line(ctx, x + IC / 2, y + IC / 2, x + 12, y + IC - 8, '#4a7fa8', 1.5); }
      }
    },
  },
);

// ---------- Bắt đom đóm ----------
const LIT = 0.8, CYCLE = 3.4;
const lit = f => f.ph % CYCLE < LIT;
const newFly = () => ({ x: rand(20, F - 20), y: rand(20, F - 20), vx: rand(-25, 25), vy: rand(-25, 25), ph: rand(0, CYCLE), seen: -9 });
export const fireflies = K.make(
  { id: 'fireflies', name: 'Bắt Đom Đóm', desc: 'Sân tối om, chỉ thấy quanh mình. Đom đóm lúc sáng lúc tắt, nhớ chỗ nó vừa chớp mà chạy tới bắt. Bắt nhiều nhất thắng', help: 'Cần: chạy tới chỗ đom đóm', buttons: [] },
  {
    jump: false, speed: 125, limit: 45, bg: '#05070d',
    init(s) { s.flies = Array.from({ length: 4 }, newFly); },
    update(s, dt, a) {
      for (const f of s.flies) {
        f.ph += dt;
        if (Math.random() < dt * 0.6) { f.vx = rand(-30, 30); f.vy = rand(-30, 30); }
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.x < 15 || f.x > F - 15) { f.vx *= -1; f.x = clamp(f.x, 15, F - 15); }
        if (f.y < 15 || f.y > F - 15) { f.vy *= -1; f.y = clamp(f.y, 15, F - 15); }
        if (lit(f)) f.seen = s.t;
      }
      for (const p of a) for (let i = 0; i < s.flies.length; i++) if (K.dist(p, s.flies[i]) < 17) { p.score++; s.flies[i] = newFly(); }
    },
    end: s => K.timeUp(s, 45, p => p.score),
    val: p => p.score,
    bot(s, p) {
      // máy cũng chỉ biết đom đóm đang sáng hoặc vừa sáng (người thấy được gì máy thấy nấy)
      p.rt = (p.rt || 0) - 1 / 30;
      if (p.rt <= 0) { p.rt = rand(0.3, 0.6); p.tg = K.nearest(p, s.flies.filter(f => s.t - f.seen < 1.5 || K.dist(p, f) < 60)); }
      if (p.tg && !s.flies.includes(p.tg)) p.tg = null;
      return p.tg ? K.go(p, p.tg.x, p.tg.y) : K.wander(p, 40, 40, F - 40, F - 40);
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, F, '#12301f');
      for (let i = 0; i < 40; i++) disc(ctx, (i * 97) % F, (i * 61) % F, 6 + (i % 3) * 3, '#0f2a1b');
    },
    under(ctx, s) { for (const f of s.flies) if (!lit(f)) disc(ctx, f.x, f.y, 3, '#5d6b3a'); },
    over(ctx, s, me) {
      fog(ctx, s, me, 58);
      for (const f of s.flies) if (lit(f)) {
        const g = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, 18);
        g.addColorStop(0, '#fff9c4'); g.addColorStop(0.3, '#e6ee9c99'); g.addColorStop(1, '#e6ee9c00');
        disc(ctx, f.x, f.y, 18, g); disc(ctx, f.x, f.y, 3, '#fffde7');
      }
    },
  },
);

// ---------- Đuổi hình bắt bóng ----------
const ghostOf = s => s.players[(s.round - 1) % s.players.length];
const CONE = 115, HALF = 0.38, EXPOSE = 2.4, GLIMIT = 35, HIDE = 3;
const inCone = (h, g) => { const dx = g.x - h.x, dy = g.y - h.y, d = Math.hypot(dx, dy); return d < CONE && d > 0 && (dx * h.fx + dy * h.fy) / d > Math.cos(HALF); };
export const ghostHunt = K.make(
  { id: 'ghost', name: 'Đuổi Hình Bắt Bóng', desc: 'Một người làm bóng ma vô hình, chỉ hiện ra khi đứng yên. Những người khác soi đèn pin tìm, soi trúng đủ lâu là bắt được. Mỗi ván đổi vai', help: 'Thợ săn: giữ B soi đèn · Bóng ma: B hù cho thợ săn đứng hình', min: 2, buttons: ['B'] },
  {
    jump: false, noWalk: true, limit: GLIMIT, bg: '#0b0a18',
    pos: (i, n) => ({ ...corner(i), still: 0, cd: 0, pt: 0, lamp: false, bat: 2 }),
    init(s) {
      s.prints = []; s.expose = 0; s.lit = false;
      const g = ghostOf(s);
      for (const p of s.players) p.ghost = p === g;
      g.x = F / 2; g.y = F / 2;
    },
    move(s, p, dt) {
      if (!p.ghost && s.t < HIDE) return; // thợ săn nhắm mắt đếm cho bóng ma trốn
      K.walk(p, dt, p.ghost ? 128 : 108, 14, 14, F - 14, F - 14);
      p.cd -= dt; p.wave = Math.max(0, (p.wave || 0) - dt);
      if (p.ghost) {
        const moving = Math.hypot(p.in.dx, p.in.dy) > 0.2;
        p.still = moving ? 0 : p.still + dt;
        if (moving && (p.pt -= dt) <= 0) { s.prints.push({ x: Math.round(p.x), y: Math.round(p.y), t: 1.3 }); p.pt = 0.9; }
        if (p.tap.b && p.cd <= 0) { p.cd = 5; p.wave = 0.3; for (const q of K.others(s, p)) if (K.dist(p, q) < 48) q.stun = 1.5; }
      } else {
        // pin đèn: sáng tối đa 2 giây, tắt thì sạc lại
        p.empty = p.empty ? p.bat < 2 : p.bat <= 0; // cạn pin: chờ sạc đầy mới bật lại được
        p.lamp = p.in.b && p.stun <= 0 && !p.empty;
        p.bat = clamp(p.bat + (p.lamp ? -dt : dt * 0.6), 0, 2);
      }
    },
    update(s, dt, a) {
      for (const o of s.prints) o.t -= dt;
      s.prints = s.prints.filter(o => o.t > 0);
      const g = ghostOf(s);
      s.lit = a.some(h => !h.ghost && h.lamp && inCone(h, g));
      s.expose = Math.max(0, s.expose + (s.lit ? dt : -dt * 0.8));
      const hunters = s.players.filter(p => !p.ghost).map(p => p.id);
      if (s.expose >= EXPOSE) K.finish(s, hunters, 'Bắt được bóng ma!');
      else if (s.t >= GLIMIT) K.finish(s, [g.id], 'Bóng ma thoát!');
    },
    end: () => {},
    val: p => (p.ghost ? '👻' : p.empty ? '🪫' : p.lamp ? '🔦' : '🔋'),
    extraHud: s => s.t < HIDE ? `🙈 Thợ săn nhắm mắt… ${K.left(s, HIDE)}` : `👻 ${ghostOf(s).name} · lộ ${Math.round((s.expose / EXPOSE) * 100)}% · ⏱ ${K.left(s, GLIMIT)}`,
    bot(s, p) {
      const g = ghostOf(s);
      if (p.ghost) {
        const hs = K.others(s, p), q = K.nearest(p, hs);
        if (q && K.dist(p, q) < 40 && p.cd <= 0) return { b: K.press(p, 'b', true) };
        // bị đẩy ra xa mọi thợ săn và tường; đang bị soi thì chạy ngang thoát khỏi luồng đèn
        let dx = 0, dy = 0;
        for (const h of hs) {
          const ex = p.x - h.x, ey = p.y - h.y, d = Math.hypot(ex, ey) || 1, w = 4000 / (d * d);
          dx += (ex / d) * w; dy += (ey / d) * w;
          if (h.lamp && inCone(h, p)) { const side = h.fx * ey - h.fy * ex > 0 ? 1 : -1; dx += -h.fy * side * 3; dy += h.fx * side * 3; }
        }
        dx += 300 / (p.x * p.x) - 300 / ((F - p.x) ** 2); dy += 300 / (p.y * p.y) - 300 / ((F - p.y) ** 2);
        const l = Math.hypot(dx, dy);
        return l < 0.15 ? K.wander(p, 40, 40, F - 40, F - 40) : { dx: dx / l, dy: dy / l };
      }
      // thợ săn chỉ biết những gì người thấy: lúc bóng ma lộ, hoặc dấu chân mới nhất
      // phản xạ như người: nửa giây mới cập nhật chỗ đoán, đoán lệch một chút
      if ((p.rt = (p.rt || 0) - 1 / 30) <= 0) {
        p.rt = 0.5;
        const seen = s.lit || g.still > 0.6, last = s.prints.filter(o => Math.hypot(o.x - p.x, o.y - p.y) < 150).pop(), e = seen ? g : last;
        p.est = e ? { x: e.x + rand(-20, 20), y: e.y + rand(-20, 20) } : null;
      }
      const est = p.est;
      if (!est) return K.wander(p, 40, 40, F - 40, F - 40, { b: Math.random() < 0.3 });
      const d = Math.hypot(est.x - p.x, est.y - p.y);
      const m = K.go(p, est.x, est.y);
      if (d < 55) { m.dx *= 0.3; m.dy *= 0.3; } // đủ gần thì đi chậm lại, vẫn quay đèn về phía đó
      return { ...m, b: d < CONE };
    },
    floor(ctx, s, me) {
      rect(ctx, 0, 0, F, F, '#1a1830');
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) rect(ctx, i * 40, j * 40, 40, 40, '#1f1d3a');
      for (const o of s.prints) { ctx.globalAlpha = Math.min(1, o.t) * 0.6; disc(ctx, o.x - 3, o.y, 2.5, '#b39ddb'); disc(ctx, o.x + 3, o.y + 4, 2.5, '#b39ddb'); }
      ctx.globalAlpha = 1;
      for (const h of s.players) if (h.alive && h.lamp) {
        const a = Math.atan2(h.fy, h.fx);
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.arc(h.x, h.y, CONE, a - HALF, a + HALF); ctx.closePath();
        ctx.fillStyle = '#fff59d44'; ctx.fill();
      }
    },
    drawChar(ctx, p, me, s) {
      if (!p.ghost) { K.char(ctx, p, me, 13); if (p.wave) ring(ctx, p.x, p.y, 10, '#fff', 2); return; }
      const a = p.id === me ? 0.55 : s.lit || s.phase !== 'play' ? 1 : clamp((p.still - 0.6) / 0.6, 0, 1);
      if (p.wave) ring(ctx, p.x, p.y, 48 * (1 - p.wave / 0.3) + 8, '#ce93d8', 3);
      if (a <= 0) return;
      ctx.globalAlpha = a;
      disc(ctx, p.x, p.y, 15, s.lit ? '#fff' : '#e8eaf6'); text(ctx, '👻', p.x, p.y, 22);
      if (p.id === me || a > 0.5) text(ctx, p.name, p.x, p.y - 22, 9, '#fff');
      ctx.globalAlpha = 1;
    },
  },
);

// ---------- Rắn săn mồi ----------
// thân rắn lưu mảng phẳng [x0,y0,x1,y1,...] số nguyên cho gói mạng nhỏ
const SEG = 6, MAXLEN = 50;
const food = () => ({ x: Math.round(rand(15, F - 15)), y: Math.round(rand(15, F - 15)) });
export const snakes = K.make(
  { id: 'snake', name: 'Rắn Săn Mồi', desc: 'Ăn mồi để dài ra. Đâm đầu vào thân rắn khác là bị cắt mất nửa đuôi. Hết giờ rắn dài nhất thắng', help: 'Cần: lái rắn · giữ B: tăng tốc (tốn đuôi)', min: 1, buttons: ['B'] },
  {
    jump: false, noWalk: true, noSeparate: true, limit: 60,
    pos: i => ({ ...corner(i), len: 12, body: [], bt: 0 }),
    init(s) {
      s.food = Array.from({ length: 14 }, food);
      for (const p of s.players) { p.a = Math.atan2(F / 2 - p.y, F / 2 - p.x); p.fx = Math.cos(p.a); p.fy = Math.sin(p.a); p.body = [Math.round(p.x), Math.round(p.y)]; }
    },
    move(s, p, dt) {
      if (Math.hypot(p.in.dx, p.in.dy) > 0.3) {
        let d = Math.atan2(p.in.dy, p.in.dx) - p.a;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        p.a += clamp(d, -4.5 * dt, 4.5 * dt);
      }
      const boost = p.in.b && p.len > 6;
      if (boost && (p.bt += dt) > 0.4) { p.bt = 0; p.len--; }
      const sp = boost ? 150 : 88;
      p.x += Math.cos(p.a) * sp * dt; p.y += Math.sin(p.a) * sp * dt;
      if (p.x < 10 || p.x > F - 10) { p.a = Math.PI - p.a; p.x = clamp(p.x, 10, F - 10); }
      if (p.y < 10 || p.y > F - 10) { p.a = -p.a; p.y = clamp(p.y, 10, F - 10); }
      p.fx = Math.cos(p.a); p.fy = Math.sin(p.a);
      const b = p.body;
      if (Math.hypot(p.x - b[0], p.y - b[1]) >= SEG) b.unshift(Math.round(p.x), Math.round(p.y));
      if (b.length > p.len * 2) b.length = p.len * 2;
    },
    update(s, dt, a) {
      for (const p of a) for (let i = 0; i < s.food.length; i++) if (Math.hypot(p.x - s.food[i].x, p.y - s.food[i].y) < 13) { p.len = Math.min(MAXLEN, p.len + 2); s.food[i] = food(); }
      for (const p of a) {
        if (p.inv > 0) continue;
        hit: for (const q of a) {
          if (q === p) continue;
          for (let j = 4; j < q.body.length; j += 2) if (Math.hypot(p.x - q.body[j], p.y - q.body[j + 1]) < 9) {
            // đâm vào thân người khác: mình mất nửa đuôi, rơi ra thành mồi
            const keep = Math.max(4, Math.floor(p.len / 2));
            const lost = p.body.splice(keep * 2);
            for (let k = 0; k < lost.length && s.food.length < 30; k += 6) s.food.push({ x: lost[k], y: lost[k + 1] });
            p.len = keep; p.inv = 1.5; p.a += Math.PI;
            break hit;
          }
        }
      }
      for (const p of s.players) p.score = p.len;
    },
    end: s => K.timeUp(s, 60, p => p.len),
    val: p => p.len,
    bot(s, p) {
      const t = K.nearest(p, s.food);
      let ang = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.a;
      // nhìn trước 30px, có thân rắn khác thì bẻ lái
      const ax = p.x + Math.cos(p.a) * 30, ay = p.y + Math.sin(p.a) * 30;
      for (const q of K.others(s, p)) for (let j = 0; j < q.body.length; j += 2) if (Math.hypot(ax - q.body[j], ay - q.body[j + 1]) < 18) { ang = p.a + 1.4; break; }
      return { dx: Math.cos(ang), dy: Math.sin(ang), b: !!t && K.dist(p, t) < 70 && p.len > 10 && Math.random() < 0.5 };
    },
    floor(ctx) { rect(ctx, 0, 0, F, F, '#2e3d22'); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) rect(ctx, i * 40, j * 40, 40, 40, '#33452a'); },
    under(ctx, s) { s.food.forEach((f, i) => { disc(ctx, f.x, f.y, 5, ['#ff5252', '#ffd740', '#69f0ae', '#e040fb'][i % 4]); disc(ctx, f.x - 1.5, f.y - 1.5, 1.5, '#fff'); }); },
    drawChar(ctx, p, me) {
      const b = p.body;
      ctx.globalAlpha = p.inv > 0 && Math.floor(p.inv * 10) % 2 ? 0.45 : 1;
      for (let j = b.length - 2; j >= 2; j -= 2) disc(ctx, b[j], b[j + 1], 7, (j / 2) % 2 ? p.color : K.shade(p.color, -0.18));
      ctx.globalAlpha = 1;
      K.char(ctx, p, me, 10);
    },
  },
);

// ---------- Ném bóng né ----------
const BALL_LIVE = 90;
export const dodgeball = K.make(
  { id: 'dodgeball', name: 'Ném Bóng Né', desc: 'Nhặt bóng rồi ném trúng người khác để trừ mạng, bóng lăn chậm lại thì nhặt được. Ai còn mạng cuối cùng thắng', help: 'Cần: chạy và ngắm · B: nhặt / ném bóng', min: 2, buttons: ['B'] },
  {
    jump: false, speed: 125, limit: 60,
    pos: i => corner(i),
    init(s) { s.balls = [[F / 2 - 40, F / 2], [F / 2 + 40, F / 2], [F / 2, F / 2 - 40], [F / 2, F / 2 + 40]].map(([x, y]) => ({ x, y, vx: 0, vy: 0, h: null, o: null, live: false })); },
    move(s, p) {
      if (!p.tap.b) return;
      const held = s.balls.find(b => b.h === p.id);
      if (held) Object.assign(held, { h: null, o: p.id, live: true, x: p.x + p.fx * 16, y: p.y + p.fy * 16, vx: p.fx * 280, vy: p.fy * 280, r: Math.random() });
      else { const b = K.nearest(p, s.balls.filter(b => !b.h && !b.live)); if (b && K.dist(p, b) < 24) b.h = p.id; }
    },
    update(s, dt, a) {
      for (const b of s.balls) {
        if (b.h) {
          const p = K.byId(s, b.h);
          if (!p?.alive || p.stun > 0) { b.h = null; continue; }
          b.x = p.x + p.fx * 12; b.y = p.y + p.fy * 12; continue;
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 8 || b.x > F - 8) { b.vx *= -0.7; b.x = clamp(b.x, 8, F - 8); }
        if (b.y < 8 || b.y > F - 8) { b.vy *= -0.7; b.y = clamp(b.y, 8, F - 8); }
        const k = Math.exp(-1.1 * dt); b.vx *= k; b.vy *= k;
        if (b.live && Math.hypot(b.vx, b.vy) < BALL_LIVE) b.live = false;
        if (b.live) for (const q of a) if (q.id !== b.o && K.dist(q, b) < 15 && K.hurt(q, 1.5)) { b.live = false; b.vx *= -0.3; b.vy *= -0.3; q.stun = 0.4; break; }
      }
    },
    end: s => K.lastStanding(s, 60),
    bot(s, p) {
      const held = s.balls.find(b => b.h === p.id);
      // bóng đang bay về phía mình: né ngang
      for (const b of s.balls) if (b.live && b.o !== p.id && b.r < 0.55) { // máy không phải lúc nào cũng kịp né
        const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
        if (d < 100 && (dx * b.vx + dy * b.vy) / (d * Math.hypot(b.vx, b.vy)) > 0.8) return { dx: -b.vy / Math.hypot(b.vx, b.vy), dy: b.vx / Math.hypot(b.vx, b.vy) };
      }
      if (held) {
        const q = K.nearest(p, K.others(s, p));
        if (!q) return {};
        const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
        const aim = (dx * p.fx + dy * p.fy) / d > 0.985;
        if (d < 70) return K.flee(p, q.x, q.y); // gần quá thì lùi ra, ném sát người không tính
        const m = d > 150 ? 1 : 0.25; // xa thì lại gần, vừa tầm thì chỉ xoay người ngắm
        return { dx: (dx / d) * m, dy: (dy / d) * m, b: K.press(p, 'b', aim && d > 60 && d < 160 && Math.random() < 0.05) };
      }
      const b = K.nearest(p, s.balls.filter(b => !b.h && !b.live));
      if (!b) { const q = K.nearest(p, K.others(s, p)); return q ? K.flee(p, q.x, q.y) : {}; }
      return K.go(p, b.x, b.y, { b: K.press(p, 'b', K.dist(p, b) < 20) });
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, F, '#c97b4a');
      for (let i = 0; i < 12; i++) rect(ctx, 0, i * 30, F, 1, '#b56d40');
      ring(ctx, F / 2, F / 2, 50, '#ffffff66', 3); line(ctx, 0, F / 2, F, F / 2, '#ffffff66', 3);
    },
    over(ctx, s) {
      for (const b of s.balls) {
        if (b.live) disc(ctx, b.x - b.vx * 0.03, b.y - b.vy * 0.03, 8, '#ff525266');
        disc(ctx, b.x, b.y, 8, b.live ? '#ff1744' : '#e53935'); disc(ctx, b.x - 2.5, b.y - 2.5, 2.5, '#ffffffaa');
      }
    },
  },
);

export default [landGrab, iceBridge, fireflies, ghostHunt, snakes, dodgeball];
