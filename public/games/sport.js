// Thể thao vui: ném ky, khúc côn cầu bàn, bóng chuyền bãi biển, trượt đá băng, ném rổ tốc độ.
import * as K from './kit.js';
const { rand, randi, clamp, disc, ring, rect, text, line, panel, TAU } = K;
const F = 360;
const cue = new Map();
const onChange = (key, v, f) => { if (cue.get(key) !== v) { cue.set(key, v); f(v); } };
// đội: người 0,2 một đội, 1,3 đội kia
const teamOf = (s, p) => s.players.indexOf(p) % 2;
const teamSpot = (i, n) => ({ t: i % 2, k: Math.floor(i / 2), m: Math.ceil((n - (i % 2)) / 2) });
function teamWin(s, names, w) {
  if (w === undefined) w = s.sc[0] === s.sc[1] ? -1 : s.sc[0] > s.sc[1] ? 0 : 1;
  K.finish(s, w < 0 ? [] : s.players.filter(p => teamOf(s, p) === w).map(p => p.id), w < 0 ? 'Hòa!' : `Đội ${names[w]} thắng!`);
}

// ---------- Ném ky ----------
const PIN_SP = 13, BY = 318;
const pinSet = cx => { const a = []; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) a.push({ x: cx + (k - r / 2) * PIN_SP, y: 92 - r * PIN_SP, vx: 0, vy: 0, d: 0 }); return a; };
// a đang lăn trúng ky q: ky văng theo hướng va chạm
function hitPin(a, q, R, k) {
  const dx = q.x - a.x, dy = q.y - a.y, d = Math.hypot(dx, dy);
  if (d >= R || d === 0) return;
  const sp = Math.hypot(a.vx, a.vy) * k, nx = dx / d, ny = dy / d;
  q.vx += nx * sp + a.vx * 0.2; q.vy += ny * sp + a.vy * 0.2; q.d = 1;
  q.x = a.x + nx * R; q.y = a.y + ny * R;
  a.vx *= 0.93; a.vy *= 0.93;
}
function slidePins(p, dt) {
  const k = Math.exp(-3 * dt);
  for (const q of p.pins) { q.x = clamp(q.x + q.vx * dt, p.cx - p.lw / 2, p.cx + p.lw / 2); q.y = clamp(q.y + q.vy * dt, 0, F); q.vx *= k; q.vy *= k; }
  for (const q of p.pins) if (Math.hypot(q.vx, q.vy) > 25) for (const o of p.pins) if (o !== q) hitPin(q, o, 8, 0.7);
}
export const bowling = K.make(
  { id: 'bowling', name: 'Ném Ky', desc: 'Mỗi người một đường lăn, ném 3 lượt. Canh hướng rồi canh lực cho bóng đổ nhiều ky nhất. Đổ hết 10 ky (strike) được thưởng 5 điểm', help: 'Cần trái/phải: dời chỗ đứng · B lần 1: chốt hướng · B lần 2: chốt lực và ném', buttons: ['B'] },
  {
    jump: false, noWalk: true, noSeparate: true, limit: 75, bg: '#263238',
    pos: (i, n) => {
      const lw = Math.min(F / n, 110), cx = F / 2 + (i - (n - 1) / 2) * lw;
      return { cx, lw, x: cx, y: 342, st: 'aim', ot: rand(0, 3), throws: 0, ang: 0, pow: 0, ball: null, pins: pinSet(cx), wait: 0, last: -1 };
    },
    init() {},
    move(s, p, dt) {
      p.ot += dt;
      const x0 = p.cx - p.lw / 2 + 12, x1 = p.cx + p.lw / 2 - 12;
      if (p.st === 'aim') {
        p.x = clamp(p.x + p.in.dx * 60 * dt, x0, x1);
        p.ang = Math.sin(p.ot * 2.4) * 0.3;
        if (p.tap.b) { p.st = 'power'; p.ot = 0; }
      } else if (p.st === 'power') {
        p.pow = Math.abs(Math.sin(p.ot * 2.2));
        if (p.tap.b) { const v = 150 + p.pow * 230; p.ball = { x: p.x, y: BY, vx: Math.sin(p.ang) * v, vy: -Math.cos(p.ang) * v, g: 0 }; p.st = 'roll'; }
      } else if (p.st === 'roll') {
        const b = p.ball;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (!b.g && (b.x < x0 - 4 || b.x > x1 + 4)) { b.g = 1; b.vx = 0; b.x = clamp(b.x, x0 - 8, x1 + 8); } // lọt rãnh
        if (!b.g) for (const q of p.pins) hitPin(b, q, 11, 0.85);
        slidePins(p, dt);
        if (b.y < 10 || Math.hypot(b.vx, b.vy) < 20) { p.st = 'settle'; p.wait = 1.2; }
      } else if (p.st === 'settle') {
        slidePins(p, dt);
        if ((p.wait -= dt) <= 0) {
          const n = p.pins.filter(q => q.d).length;
          p.score += n + (n === 10 ? 5 : 0); p.last = n; p.throws++;
          p.pins = pinSet(p.cx); p.ball = null; p.x = p.cx;
          p.st = p.throws >= 3 ? 'done' : 'aim'; p.ot = rand(0, 3);
        }
      }
    },
    update(s) { if (s.players.every(p => p.st === 'done')) K.finish(s, K.top(s.players, p => p.score)); },
    end: s => K.timeUp(s, 75, p => p.score),
    val: p => `${p.score} (${p.throws}/3)`,
    bot(s, p) {
      if (p.bk !== p.throws) { p.bk = p.throws; p.off = rand(-8, 8); p.err = rand(-0.06, 0.06); p.wp = rand(0.55, 0.95); }
      if (p.st === 'aim') {
        const tx = p.cx + p.off;
        if (Math.abs(p.x - tx) > 2) return { dx: Math.sign(tx - p.x) };
        const want = Math.atan2(p.pins[0].x - p.x, BY - p.pins[0].y) + p.err;
        return { b: K.press(p, 'b', Math.abs(p.ang - want) < 0.03) };
      }
      if (p.st === 'power') return { b: K.press(p, 'b', p.pow > p.wp) };
      return {};
    },
    floor(ctx, s) {
      for (const p of s.players) {
        rect(ctx, p.cx - p.lw / 2 + 2, 0, p.lw - 4, F, '#5d4037');
        rect(ctx, p.cx - p.lw / 2 + 8, 0, p.lw - 16, F, '#e0b07a');
        for (let k = -1; k <= 1; k++) text(ctx, '▲', p.cx + k * 14, 220, 9, '#a1887f');
      }
    },
    under(ctx, s, me) {
      for (const p of s.players) {
        for (const q of p.pins) {
          ctx.globalAlpha = q.d ? 0.45 : 1;
          disc(ctx, q.x, q.y, 4.5, '#fafafa'); ring(ctx, q.x, q.y, 4.5, '#e53935', 1.5);
        }
        ctx.globalAlpha = 1;
        const b = p.ball;
        if (b) disc(ctx, b.x, b.y, 7, K.shade(p.color, -0.2));
        else if (p.st === 'aim' || p.st === 'power') {
          disc(ctx, p.x, BY, 7, K.shade(p.color, -0.2));
          line(ctx, p.x, BY, p.x + Math.sin(p.ang) * 55, BY - Math.cos(p.ang) * 55, p.st === 'aim' ? '#fff' : '#fff8', 2);
        }
        if (p.st === 'power') { rect(ctx, p.cx + p.lw / 2 - 14, 230, 6, 80, '#0008'); rect(ctx, p.cx + p.lw / 2 - 14, 310 - p.pow * 80, 6, p.pow * 80, p.pow > 0.8 ? '#ff5252' : '#ffeb3b'); }
        if (p.last >= 0 && p.st !== 'roll' && p.st !== 'settle') {
          onChange('bowl' + p.id, p.throws, () => K.sfx(p.last === 10 ? 'win' : 'hit'));
          text(ctx, p.last === 10 ? 'STRIKE!' : `+${p.last}`, p.cx, 140, p.last === 10 ? 14 : 12, '#ffe066');
        }
      }
    },
    drawChar(ctx, p, me) { K.char(ctx, p, me, 10); },
  },
);

// ---------- Khúc côn cầu bàn ----------
const GW = 140, MR = 16, PR = 10, HLIM = 90, HOCKEY = ['Dưới', 'Trên'];
export const airHockey = K.make(
  { id: 'airhockey', name: 'Khúc Côn Cầu Bàn', desc: 'Đánh cái đĩa trượt vào khung thành đối diện, chỉ được đứng trên nửa sân mình. 2-4 người chia đội trên dưới, đội nào 5 bàn trước thắng', help: 'Cần: di chuyển chày, lao vào đĩa để đánh mạnh', min: 2, buttons: [] },
  {
    jump: false, noWalk: true, limit: HLIM, bg: '#0d47a1',
    pos: (i, n) => { const { t, k, m } = teamSpot(i, n); return { x: m > 1 ? (k ? 250 : 110) : F / 2, y: t ? 60 : F - 60, mvx: 0, mvy: 0 }; },
    // đĩa không đặt đúng vạch giữa, kẻo không đội nào coi là bóng mình
    init(s) { s.sc = [0, 0]; s.puck = { x: F / 2, y: F / 2 + K.pick([-40, 40]), vx: 0, vy: 0 }; s.pause = 1.2; s.goal = -9; },
    move(s, p, dt) {
      const t = teamOf(s, p), ox = p.x, oy = p.y;
      K.walk(p, dt, 240, MR, t ? MR : F / 2 + MR, F - MR, t ? F / 2 - MR : F - MR);
      p.mvx = (p.x - ox) / dt; p.mvy = (p.y - oy) / dt;
    },
    update(s, dt, a) {
      for (const p of s.players) p.score = s.sc[teamOf(s, p)];
      const P = s.puck;
      if (s.pause > 0) { s.pause -= dt; return; }
      P.x += P.vx * dt; P.y += P.vy * dt;
      const k = Math.exp(-0.3 * dt); P.vx *= k; P.vy *= k;
      for (const p of a) {
        const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy);
        if (d >= MR + PR || d === 0) continue;
        const nx = dx / d, ny = dy / d, rv = (P.vx - p.mvx) * nx + (P.vy - p.mvy) * ny;
        P.x = p.x + nx * (MR + PR); P.y = p.y + ny * (MR + PR);
        if (rv < 0) { P.vx -= 1.9 * rv * nx + rand(-25, 25); P.vy -= 1.9 * rv * ny; } // chút lệch cho khỏi đánh qua lại một đường thẳng
      }
      const sp = Math.hypot(P.vx, P.vy);
      if (sp > 430) { P.vx *= 430 / sp; P.vy *= 430 / sp; }
      if (P.x < PR || P.x > F - PR) { P.vx *= -0.9; P.x = clamp(P.x, PR, F - PR); }
      if (P.y < PR || P.y > F - PR) {
        if (Math.abs(P.x - F / 2) < GW / 2) {
          const t = P.y < PR ? 0 : 1; // vào khung trên là đội dưới ghi bàn
          s.sc[t]++; s.goal = s.t;
          if (s.sc[t] >= 5) return teamWin(s, HOCKEY, t);
          Object.assign(P, { x: F / 2, y: t ? F / 2 + 40 : F / 2 - 40, vx: 0, vy: 0 }); s.pause = 1;
        } else { P.vy *= -0.9; P.y = clamp(P.y, PR, F - PR); }
      }
    },
    end: s => { if (s.t >= HLIM) teamWin(s, HOCKEY); },
    val: p => p.score,
    extraHud: s => `Dưới ${s.sc[0]} : ${s.sc[1]} Trên · ⏱ ${K.left(s, HLIM)}`,
    bot(s, p) {
      const t = teamOf(s, p), P = s.puck, gy = t ? 0 : F, oy = t ? F : 0;
      const mates = s.players.filter(q => teamOf(s, q) === t), def = mates.length > 1 && mates.indexOf(p) === 1;
      const mine = t ? P.y < F / 2 : P.y > F / 2;
      if (!mine || p.ax === undefined) p.ax = rand(-55, 55); // mỗi lượt ngắm một góc khung khác
      if (mine && (!def || Math.abs(P.y - gy) < 100)) {
        // vòng ra sau đĩa (phía khung mình) rồi lao lên đánh về khung đối diện
        const ux = F / 2 + p.ax - P.x, uy = oy - P.y, l = Math.hypot(ux, uy) || 1;
        const bx = P.x - (ux / l) * 42, by = P.y - (uy / l) * 42, behind = (p.y - P.y) * (gy - P.y) > 0;
        return behind && Math.hypot(bx - p.x, by - p.y) < 18 ? K.go(p, P.x + (ux / l) * 30, P.y + (uy / l) * 30) : K.go(p, bx, by);
      }
      const g = K.go(p, F / 2 + clamp(P.x - F / 2, -60, 60) * 0.6, t ? 40 : F - 40); // thủ môn máy chậm hơn cho có bàn thắng
      return { dx: (g.dx || 0) * 0.5, dy: (g.dy || 0) * 0.5 };
    },
    floor(ctx, s) {
      onChange('hockey', s.goal, () => s.goal > 0 && K.sfx('win'));
      rect(ctx, 0, 0, F, F, '#e3f2fd');
      line(ctx, 0, F / 2, F, F / 2, '#ef5350', 3); ring(ctx, F / 2, F / 2, 40, '#ef535088', 3);
      rect(ctx, F / 2 - GW / 2, 0, GW, 5, '#263238'); rect(ctx, F / 2 - GW / 2, F - 5, GW, 5, '#263238');
      ring(ctx, F / 2, 0, GW / 2, '#42a5f588', 2); ring(ctx, F / 2, F, GW / 2, '#42a5f588', 2);
    },
    over(ctx, s) {
      const P = s.puck;
      disc(ctx, P.x, P.y, PR, '#212121'); ring(ctx, P.x, P.y, PR - 3, '#616161', 2);
      if (s.t - s.goal < 1) text(ctx, 'VÀO!', F / 2, F / 2, 40, '#ffe066');
    },
    drawChar(ctx, p, me) { K.char(ctx, p, me, MR); },
  },
);

// ---------- Bóng chuyền bãi biển (nhìn ngang) ----------
const GY = 320, NETX = F / 2, NETTOP = GY - 85, BR = 9, G = 400, VLIM = 90, VOLLEY = ['Trái', 'Phải'];
function serve(s, t) { s.ball = { x: t ? 270 : 90, y: 140, vx: 0, vy: 0, cool: 0, last: 0 }; s.pause = 1; }
export const volley = K.make(
  { id: 'volley', name: 'Bóng Chuyền Bãi Biển', desc: 'Chạy đỡ bóng qua lưới, nhảy lên lúc bóng trên đầu là đập mạnh. Bóng rơi xuống cát bên nào thì bên kia được điểm. Đội nào 5 điểm trước thắng', help: 'Cần trái/phải: chạy · B: nhảy (đang nhảy chạm bóng là đập)', min: 2, buttons: ['B'] },
  {
    jump: false, noWalk: true, limit: VLIM, bg: '#4fc3f7',
    pos: (i, n) => { const { t, k, m } = teamSpot(i, n); return { x: (t ? 270 : 90) + (m > 1 ? (k ? 40 : -40) : 0), y: GY }; },
    init(s) { s.sc = [0, 0]; s.pt = -9; serve(s, randi(0, 1)); },
    move(s, p, dt) {
      const t = teamOf(s, p);
      K.walk(p, dt, 150, t ? NETX + 14 : 14, GY, t ? F - 14 : NETX - 14, GY);
      if (p.tap.b) p.tap.y = true; // B cũng là nhảy
      K.jump(p, dt, 400);
    },
    update(s, dt, a) {
      for (const p of s.players) p.score = s.sc[teamOf(s, p)];
      const b = s.ball;
      if (s.pause > 0) { s.pause -= dt; return; }
      b.cool -= dt;
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < BR || b.x > F - BR) { b.vx *= -0.8; b.x = clamp(b.x, BR, F - BR); }
      if (b.y > NETTOP - BR && Math.abs(b.x - NETX) < 3 + BR) { // chạm lưới
        if (b.y < NETTOP) { b.vy = -Math.abs(b.vy) * 0.5; b.y = NETTOP - BR; }
        else { b.x = NETX + Math.sign(b.x - NETX || 1) * (3 + BR); b.vx *= -0.5; }
      }
      for (const p of a) {
        const cy = GY - p.z - 14, dx = b.x - p.x, dy = b.y - cy;
        if (b.cool > 0 || Math.hypot(dx, dy) > 14 + BR + 2) continue;
        const dir = teamOf(s, p) ? -1 : 1;
        if (p.z > 25 && dy < 0) { b.vx = dir * 290; b.vy = -60; p.punch = 0.2; } // đập
        else { b.vx = dir * rand(100, 160) + dx * 3; b.vy = -rand(340, 400); }
        b.cool = 0.25; b.last = p.id;
      }
      if (b.y > GY + 11 - BR) {
        const t = b.x < NETX ? 1 : 0;
        s.sc[t]++; s.pt = s.t;
        if (s.sc[t] >= 5) return teamWin(s, VOLLEY, t);
        serve(s, t);
      }
    },
    end: s => { if (s.t >= VLIM) teamWin(s, VOLLEY); },
    val: p => p.score,
    extraHud: s => `Trái ${s.sc[0]} : ${s.sc[1]} Phải · ⏱ ${K.left(s, VLIM)}`,
    bot(s, p) {
      const t = teamOf(s, p), b = s.ball, dir = t ? -1 : 1, mates = s.players.filter(q => teamOf(s, q) === t);
      // đoán chỗ bóng rơi tới tầm đầu (bỏ qua lưới)
      let x = b.x, y = b.y, vx = b.vx, vy = b.vy;
      for (let k = 0; k < 120 && !(vy > 0 && y > GY - 30); k++) {
        vy += G / 30; x += vx / 30; y += vy / 30;
        if (x < BR || x > F - BR) { vx = -vx * 0.8; x = clamp(x, BR, F - BR); }
      }
      if (p.seen !== b.last) { p.seen = b.last; p.err = rand(-26, 26); } // máy đỡ hụt chút ít, không thì đánh qua lại mãi
      const chaser = mates.reduce((m, q) => (Math.abs(q.x - x) < Math.abs(m.x - x) ? q : m));
      if ((t ? x < NETX : x > NETX) || chaser !== p) return K.go(p, (t ? 270 : 90) + (mates.length > 1 ? (mates.indexOf(p) ? 40 : -40) : 0), GY);
      const tx = x - dir * 6 + p.err;
      const near = Math.abs(b.x - p.x) < 30 && b.y < GY - 70 && b.y > GY - 140 && b.vy > 0;
      return { dx: Math.abs(tx - p.x) < 3 ? 0 : Math.sign(tx - p.x), b: K.press(p, 'b', near && Math.random() < 0.3) };
    },
    floor(ctx, s) {
      onChange('volley', s.pt, () => s.pt > 0 && K.sfx('hit'));
      rect(ctx, 0, 0, F, GY - 40, '#81d4fa');
      rect(ctx, 0, GY - 40, F, 30, '#29b6f6');
      disc(ctx, 300, 50, 22, '#fff59d');
      rect(ctx, 0, GY + 8, F, F - GY, '#ffe0b2');
      for (let i = 0; i < 20; i++) disc(ctx, (i * 67) % F, GY + 14 + (i * 13) % 30, 1.5, '#d7b58f');
      rect(ctx, NETX - 2, NETTOP, 4, GY + 10 - NETTOP, '#5d4037');
      for (let y = NETTOP + 6; y < GY; y += 10) line(ctx, NETX - 3, y, NETX + 3, y, '#ffffffaa', 1);
      rect(ctx, NETX - 4, NETTOP - 2, 8, 4, '#fff');
    },
    over(ctx, s) {
      const b = s.ball;
      ctx.fillStyle = '#0004'; ctx.beginPath(); ctx.ellipse(b.x, GY + 12, 8, 3, 0, 0, TAU); ctx.fill();
      disc(ctx, b.x, b.y, BR, '#fff'); ring(ctx, b.x, b.y, BR, '#ffb300', 2); line(ctx, b.x - BR, b.y, b.x + BR, b.y, '#ffb300', 1.5);
      if (s.t - s.pt < 1) text(ctx, `${s.sc[0]} : ${s.sc[1]}`, F / 2, 110, 36, '#fff');
    },
  },
);

// ---------- Trượt đá băng ----------
const HX = F / 2, HY = 80, SR = 10, START = 330, CLIM = 150;
const pts = st => { const d = Math.hypot(st.x - HX, st.y - HY); return d < 15 ? 3 : d < 35 ? 2 : d < 60 ? 1 : 0; };
function curlEnd(s) {
  const best = Math.max(...s.players.map(p => p.score));
  K.finish(s, best > 0 ? K.top(s.players, p => p.score) : [], best > 0 ? null : 'Không ai vào vòng');
}
export const curling = K.simple(
  { id: 'curling', name: 'Trượt Đá Băng', desc: 'Lần lượt đẩy đá trượt về tâm vòng tròn, giữ B để chà băng cho đá trượt xa hơn. Đá có thể hất văng đá người khác. Đá càng gần tâm càng nhiều điểm', help: 'Cần trái/phải: dời chỗ · B lần 1: chốt hướng · B lần 2: chốt lực · giữ B lúc đá trượt: chà băng', buttons: ['B'] },
  {
    bg: '#90a4ae',
    init(s) {
      const n = s.players.length;
      Object.assign(s, { order: Array.from({ length: n * 2 }, (_, k) => k % n), k: 0, stones: [], mode: 'aim', ot: 0, sx: HX, ang: 0, pow: 0, sweep: false });
    },
    update(s, dt) {
      if (s.t >= CLIM) return curlEnd(s);
      const p = s.players[s.order[s.k]];
      s.ot += dt;
      if (s.mode === 'aim') {
        s.sx = clamp(s.sx + p.in.dx * 70 * dt, 110, 250);
        s.ang = Math.sin(s.ot * 2) * 0.14;
        if (p.tap.b) { s.mode = 'power'; s.ot = 0; }
      } else if (s.mode === 'power') {
        s.pow = Math.abs(Math.sin(s.ot * 1.8));
        if (p.tap.b) { const v = 105 + s.pow * 110; s.stones.push({ x: s.sx, y: START, vx: Math.sin(s.ang) * v, vy: -Math.cos(s.ang) * v, o: s.order[s.k] }); s.mode = 'slide'; }
      } else if (s.mode === 'slide') {
        s.sweep = p.in.b;
        let moving = false;
        const mine = s.stones[s.stones.length - 1];
        for (const st of s.stones) {
          const sp = Math.hypot(st.vx, st.vy);
          if (sp < 0.5) { st.vx = st.vy = 0; continue; }
          moving = true;
          const k = Math.max(0, sp - (st === mine && s.sweep ? 30 : 55) * dt) / sp;
          st.vx *= k; st.vy *= k; st.x += st.vx * dt; st.y += st.vy * dt;
        }
        for (let i = 0; i < s.stones.length; i++) for (let j = i + 1; j < s.stones.length; j++) {
          const a = s.stones[i], b = s.stones[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d >= SR * 2 || d === 0) continue;
          const nx = dx / d, ny = dy / d, o = (SR * 2 - d) / 2, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
          if (rel > 0) { a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny; s.clack = s.t; } // cùng nặng: đổi vận tốc theo hướng va
        }
        s.stones = s.stones.filter(st => st.x > SR && st.x < F - SR && st.y > SR);
        if (!moving) {
          if (++s.k >= s.order.length) { s.mode = 'end'; s.ot = 0; s.k--; }
          else { s.mode = 'aim'; s.ot = 0; s.sx = HX; }
        }
      } else if (s.mode === 'end' && s.ot > 1.5) return curlEnd(s);
      s.players.forEach((q, i) => { q.score = s.stones.filter(st => st.o === i).reduce((n, st) => n + pts(st), 0); });
    },
    val: p => p.score,
    extraHud: s => `🥌 ${s.players[s.order[s.k]].name} · viên ${s.k + 1}/${s.order.length}`,
    bot(s, p) {
      if (s.players[s.order[s.k]] !== p) return {};
      if (p.bk !== s.k) { p.bk = s.k; p.wa = rand(-0.03, 0.03); p.wp = 0.5 + rand(0, 0.1); }
      if (s.mode === 'aim') return { b: K.press(p, 'b', Math.abs(s.ang - p.wa) < 0.015) };
      if (s.mode === 'power') return { b: K.press(p, 'b', s.pow > p.wp) };
      if (s.mode === 'slide') { // chà băng nếu đá sắp dừng trước tâm
        const st = s.stones[s.stones.length - 1];
        return { b: !!st && st.y - (st.vx ** 2 + st.vy ** 2) / 110 > HY + 4 };
      }
      return {};
    },
    draw(ctx, s, me) {
      if (s.clack) onChange('clack', s.clack, () => K.sfx('punch'));
      rect(ctx, 60, 0, 240, F, '#eceff1');
      ring(ctx, HX, HY, 52, '#1e88e5', 16); ring(ctx, HX, HY, 30, '#fff', 12); ring(ctx, HX, HY, 15, '#e53935', 10); disc(ctx, HX, HY, 5, '#fff');
      line(ctx, 60, 200, 300, 200, '#90caf9', 2);
      const p = s.players[s.order[s.k]];
      for (const st of s.stones) {
        const c = s.players[st.o].color;
        disc(ctx, st.x, st.y, SR, '#78909c'); disc(ctx, st.x, st.y, SR - 3, c); rect(ctx, st.x - 4, st.y - 2, 8, 4, K.shade(c, -0.4));
      }
      if (s.mode === 'aim' || s.mode === 'power') {
        disc(ctx, s.sx, START, SR, '#78909c'); disc(ctx, s.sx, START, SR - 3, p.color);
        line(ctx, s.sx, START, s.sx + Math.sin(s.ang) * 120, START - Math.cos(s.ang) * 120, s.mode === 'aim' ? '#37474f' : '#37474f55', 2);
      }
      if (s.mode === 'power') { rect(ctx, 290, 230, 8, 100, '#0006'); rect(ctx, 290, 330 - s.pow * 100, 8, s.pow * 100, '#ffeb3b'); }
      if (s.mode === 'slide' && s.sweep) { const st = s.stones[s.stones.length - 1]; if (st) text(ctx, '🧹', st.x + Math.sin(s.t * 20) * 6, st.y - 18, 16); }
      text(ctx, `Lượt: ${p.name}${p.id === me ? ' (bạn)' : ''}`, HX, 350, 13, K.shade(p.color, 0.3));
    },
  },
);

// ---------- Ném rổ tốc độ ----------
const HOOP = { x: F / 2, y: 44 }, R3 = 170, FLY = 0.6;
const ideal = d => clamp((d - 30) / 300, 0.12, 1);
export const hoops = K.make(
  { id: 'hoops', name: 'Ném Rổ Tốc Độ', desc: 'Giữ B lấy lực, thả ra để ném vào rổ: lực phải vừa với khoảng cách (vạch xanh trên thanh lực). Ném ngoài vạch cong được 3 điểm. Xô người khác cho trượt tay', help: 'Cần: chạy · giữ B: lấy lực, thả: ném · X: xô', buttons: ['B', 'X'] },
  {
    jump: false, speed: 120, limit: 45, bg: '#bf360c',
    bounds: [14, 110, F - 14, F - 14],
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * 70, y: 260, pow: 0, shot: null, made: -9 }),
    init() {},
    move(s, p, dt) {
      if (p.tap.x) K.shove(s, p, 34, 240, 0.6);
      if (p.stun > 0) { p.pow = 0; return; }
      if (p.shot) return;
      if (p.in.b) { p.pow = Math.min(1, p.pow + dt * 0.9); return; }
      if (p.pow > 0.05) {
        const d = K.dist(p, HOOP), w = ideal(d), ok = Math.abs(p.pow - w) < 0.08, k = p.pow / w;
        p.shot = { x0: Math.round(p.x), y0: Math.round(p.y), tx: ok ? HOOP.x : p.x + (HOOP.x - p.x) * k, ty: ok ? HOOP.y : p.y + (HOOP.y - p.y) * k, t: 0, ok, pts: d > R3 ? 3 : 2 };
      }
      p.pow = 0;
    },
    update(s, dt) {
      for (const p of s.players) if (p.shot && (p.shot.t += dt) >= FLY) { if (p.shot.ok) { p.score += p.shot.pts; p.made = s.t; p.mpts = p.shot.pts; } p.shot = null; }
    },
    end: s => K.timeUp(s, 45, p => p.score),
    val: p => p.score,
    bot(s, p) {
      if (p.shot) return {};
      if (!p.spot) { p.spot = { x: rand(40, F - 40), y: rand(130, 330) }; p.wp = null; }
      const q = K.nearest(p, K.others(s, p));
      const x = K.press(p, 'x', !!q && K.dist(p, q) < 30 && q.pow > 0.3 && Math.random() < 0.1);
      if (p.pow === 0 && K.dist(p, p.spot) > 6) return K.go(p, p.spot.x, p.spot.y, { x });
      if (p.wp === null) p.wp = ideal(K.dist(p, HOOP)) + rand(-0.1, 0.1);
      if (p.pow < p.wp) return { b: true };
      p.spot = null;
      return {};
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, F, '#d7a86e');
      for (let i = 0; i < 12; i++) rect(ctx, i * 30, 0, 1, F, '#c4935a');
      rect(ctx, HOOP.x - 40, 0, 80, 130, '#e5733a'); ring(ctx, HOOP.x, 130, 40, '#fff', 2);
      ctx.beginPath(); ctx.arc(HOOP.x, HOOP.y, R3, 0, Math.PI); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      rect(ctx, HOOP.x - 30, 22, 60, 5, '#fff');
    },
    over(ctx, s, me) {
      ring(ctx, HOOP.x, HOOP.y, 11, '#ff5722', 3);
      for (const p of s.players) {
        if (p.made > 0) onChange('hoop' + p.id, p.made, () => { K.burst(ctx, HOOP.x, HOOP.y, [p.color, '#fff', '#ffe066'], 14, 150, 3); K.sfx('go'); });
        if (s.t - p.made < 0.8) text(ctx, `+${p.mpts}`, HOOP.x + 24, HOOP.y + 10 - (s.t - p.made) * 30, 16, K.shade(p.color, 0.3));
        const b = p.shot;
        if (b) {
          const f = b.t / FLY, x = b.x0 + (b.tx - b.x0) * f, y = b.y0 + (b.ty - b.y0) * f, z = Math.sin(Math.PI * f) * (40 + Math.hypot(b.tx - b.x0, b.ty - b.y0) * 0.25);
          ctx.fillStyle = '#0004'; ctx.beginPath(); ctx.ellipse(x, y + 4, 6, 2.5, 0, 0, TAU); ctx.fill();
          disc(ctx, x, y - z, 7, '#ef6c00'); line(ctx, x - 7, y - z, x + 7, y - z, '#4e342e', 1);
        }
        if (p.pow > 0) { // thanh lực trên đầu; vạch xanh = lực vừa khoảng cách
          rect(ctx, p.x - 18, p.y - 34, 36, 5, '#0008');
          if (p.id === me) rect(ctx, p.x - 18 + (ideal(K.dist(p, HOOP)) - 0.08) * 36, p.y - 35, 0.16 * 36, 7, '#69f0ae99');
          rect(ctx, p.x - 18, p.y - 34, p.pow * 36, 5, '#ffeb3b');
        }
      }
    },
  },
);

export default [bowling, airHockey, volley, curling, hoops];
