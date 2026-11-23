// Trò dân gian & phản xạ: tranh ghế, rồng rắn lên mây, bịt mắt bắt dê, ô ăn quan, oẳn tù tì, đập chuột, trốn tìm.
import * as K from './kit.js';
import { fog } from './extra.js';
const { rand, randi, clamp, disc, ring, rect, text, line, panel, TAU } = K;
const F = 360;
const CORN = [[40, 40], [F - 40, F - 40], [40, F - 40], [F - 40, 40]];
const corner = i => ({ x: CORN[i][0], y: CORN[i][1] });
// vai đặc biệt (người bắt, người tìm…) đổi mỗi ván
const roleOf = s => s.players[(s.round - 1) % s.players.length];
// báo tiếng khi trạng thái đổi; gọi trong render nên chỉ kêu ở máy người xem
const cue = new Map();
const onChange = (key, v, f) => { if (cue.get(key) !== v) { cue.set(key, v); f(v); } };
// chạy trốn nhưng không lao vào tường
const away = (p, x, y, k = 50) => { const m = K.flee(p, x, y); return K.go(p, clamp(p.x + m.dx * k, 30, F - 30), clamp(p.y + m.dy * k, 30, F - 30)); };

// ---------- Tranh ghế ----------
function drawChair(ctx, x, y, c) {
  panel(ctx, x - 11, y - 17, 22, 7, K.shade(c, -0.3), 3);
  panel(ctx, x - 12, y - 9, 24, 16, c, 4);
  rect(ctx, x - 10, y + 7, 3, 8, '#4e342e'); rect(ctx, x + 7, y + 7, 3, 8, '#4e342e');
}
export const chairs = K.make(
  { id: 'chairs', name: 'Tranh Ghế', desc: 'Nhạc chạy thì đi lòng vòng, nhạc tắt là ghế hiện ra: chạy tới chạm ghế để ngồi. Ghế luôn thiếu một cái, ai không có ghế bị loại', help: 'Cần: chạy, chạm ghế là ngồi · B: xô người khác', min: 2, buttons: ['B'] },
  {
    jump: false, punch: true, speed: 125, limit: 120, bg: '#4e342e',
    pos: (i, n) => ({ x: F / 2 + Math.cos((i / n) * TAU) * 110, y: F / 2 + Math.sin((i / n) * TAU) * 110, seat: -1 }),
    init(s) { s.mode = 'music'; s.mt = rand(3, 6); s.chairs = []; },
    update(s, dt, a) {
      s.mt -= dt;
      if (s.mode === 'music' && s.mt <= 0) {
        s.mode = 'grab'; s.mt = 5; s.chairs = [];
        while (s.chairs.length < a.length - 1) {
          let c, k = 0;
          do c = { x: Math.round(rand(40, F - 40)), y: Math.round(rand(40, F - 40)), by: 0 };
          while (k++ < 40 && s.chairs.some(d => Math.hypot(d.x - c.x, d.y - c.y) < 60));
          s.chairs.push(c);
        }
      } else if (s.mode === 'grab') {
        for (const p of a) {
          if (p.seat >= 0) { p.x = s.chairs[p.seat].x; p.y = s.chairs[p.seat].y; continue; }
          const i = s.chairs.findIndex(c => !c.by && Math.hypot(c.x - p.x, c.y - p.y) < 18);
          if (i >= 0) { s.chairs[i].by = p.id; p.seat = i; }
        }
        if (s.mt <= 0 || s.chairs.every(c => c.by)) {
          for (const p of a) if (p.seat < 0) p.alive = false;
          s.mode = 'gap'; s.mt = 1.6;
        }
      } else if (s.mode === 'gap' && s.mt <= 0) {
        s.mode = 'music'; s.mt = rand(3, 7); s.chairs = [];
        for (const p of s.players) p.seat = -1;
      }
    },
    end: s => K.lastStanding(s, 120, () => 1),
    val: p => (!p.alive ? '✖' : p.seat >= 0 ? '🪑' : '🙂'),
    extraHud: s => (s.mode === 'music' ? '🎵 Nhạc đang chạy…' : s.mode === 'grab' ? `🪑 NGỒI XUỐNG! ${Math.ceil(s.mt)}` : '…'),
    bot(s, p) {
      const q = K.nearest(p, K.others(s, p).filter(q => q.seat < 0));
      const push = !!q && K.dist(p, q) < 30 && Math.random() < 0.15;
      if (s.mode !== 'grab') { p.rd = rand(0.15, 0.7); return K.wander(p, 50, 50, F - 50, F - 50, { b: K.press(p, 'b', push && Math.random() < 0.2) }); }
      if (p.seat >= 0 || (p.rd -= 1 / 30) > 0) return {}; // phản xạ chậm như người
      const c = K.nearest(p, s.chairs.filter(c => !c.by));
      return c ? K.go(p, c.x, c.y, { b: K.press(p, 'b', push) }) : {};
    },
    floor(ctx, s) {
      onChange('chairs', s.mode, m => K.sfx(m === 'grab' ? 'go' : m === 'music' ? 'tick' : 'tap'));
      rect(ctx, 0, 0, F, F, '#8d6e63');
      for (let i = 0; i < 12; i++) rect(ctx, 0, i * 30, F, 2, '#7b5e55');
      if (s.mode === 'music') for (let i = 0; i < 6; i++) {
        const a = s.t * 0.8 + (i * TAU) / 6;
        text(ctx, i % 2 ? '♪' : '♫', F / 2 + Math.cos(a) * 70, F / 2 + Math.sin(a) * 70 - ((s.t * 30 + i * 9) % 25), 22, '#ffe082aa');
      }
    },
    under(ctx, s) { for (const c of s.chairs) drawChair(ctx, c.x, c.y, c.by ? K.byId(s, c.by).color : '#bcaaa4'); },
  },
);

// ---------- Rồng rắn lên mây ----------
const ROPE = 24, DLIM = 30;
const chainOf = s => s.players.filter(p => !p.doc);
export const dragon = K.make(
  { id: 'dragon', name: 'Rồng Rắn Lên Mây', desc: 'Một người làm thầy thuốc đi bắt khúc đuôi, cả đoàn nắm tay nhau thành con rồng: đầu dang ra che, đuôi né. Giữ được đuôi tới hết giờ là rồng thắng. Mỗi ván đổi vai', help: 'Cần: chạy (cả đoàn bị dây kéo theo nhau) · B (thầy thuốc): lao tới', min: 2, buttons: ['B'] },
  {
    jump: false, noWalk: true, limit: DLIM, bg: '#283593',
    extra: { cd: 0, dash: 0 },
    init(s) {
      const d = roleOf(s);
      for (const p of s.players) p.doc = p === d;
      const c = chainOf(s);
      d.x = F / 2; d.y = 60; d.tag = '🩺';
      c.forEach((p, k) => { p.x = F / 2; p.y = 210 + k * ROPE; p.tag = k === c.length - 1 ? 'đuôi' : k === 0 ? 'đầu' : 'thân'; });
    },
    move(s, p, dt) {
      p.cd -= dt; p.dash = Math.max(0, p.dash - dt);
      if (p.doc && p.tap.b && p.cd <= 0) { p.cd = 1.8; p.dash = 0.25; }
      K.walk(p, dt, p.doc ? (p.dash > 0 ? 320 : 126) : 116, 14, 14, F - 14, F - 14);
    },
    update(s) {
      const c = chainOf(s), d = roleOf(s), tail = c[c.length - 1];
      for (let it = 0; it < 3; it++) for (let k = 1; k < c.length; k++) {
        const A = c[k - 1], B = c[k], dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1;
        if (l > ROPE) { const o = (l - ROPE) / l; A.x += dx * o * 0.4; A.y += dy * o * 0.4; B.x -= dx * o * 0.6; B.y -= dy * o * 0.6; }
      }
      for (const p of c) { p.x = clamp(p.x, 14, F - 14); p.y = clamp(p.y, 14, F - 14); }
      if (K.dist(d, tail) < 31) K.finish(s, [d.id], 'Bắt được đuôi!');
      else if (s.t >= DLIM) K.finish(s, c.map(p => p.id), 'Rồng bay lên mây!');
    },
    end: () => {},
    val: p => p.tag,
    extraHud: s => `🩺 ${roleOf(s).name} bắt đuôi · ⏱ ${K.left(s, DLIM)}`,
    bot(s, p) {
      const d = roleOf(s), c = chainOf(s), tail = c[c.length - 1];
      if (p.doc) {
        // thân rồng chắn giữa thì vòng sang bên sườn đuôi, không lao thẳng vào đầu
        const ex = d.x - tail.x, ey = d.y - tail.y, el = Math.hypot(ex, ey) || 1;
        const block = c.some(q => q !== tail && K.dist(q, d) < el && Math.abs((q.x - tail.x) * ey - (q.y - tail.y) * ex) / el < 26);
        if (!p.side || Math.random() < 0.005) p.side = K.pick([-1, 1]);
        const tx = block ? tail.x + (-ey / el) * p.side * 45 : tail.x, ty = block ? tail.y + (ex / el) * p.side * 45 : tail.y;
        return K.go(p, clamp(tx, 20, F - 20), clamp(ty, 20, F - 20), { b: K.press(p, 'b', !block && K.dist(p, tail) < 70 && Math.random() < 0.2) });
      }
      if (p === c[0] && c.length > 1) { // đầu rồng đứng chắn giữa thầy thuốc và đuôi
        // phản xạ như người: chậm một nhịp mới nhìn lại thầy thuốc đứng đâu
        if ((p.rt = (p.rt || 0) - 1 / 30) <= 0) { p.rt = rand(0.25, 0.45); p.seen = { x: d.x, y: d.y }; }
        const dx = p.seen.x - tail.x, dy = p.seen.y - tail.y, l = Math.hypot(dx, dy) || 1;
        return K.go(p, clamp(tail.x + (dx / l) * 45, 20, F - 20), clamp(tail.y + (dy / l) * 45, 20, F - 20));
      }
      return away(p, d.x, d.y, 60);
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, F, '#5c6bc0');
      for (let i = 0; i < 7; i++) disc(ctx, (i * 131) % F, (i * 71) % F, 28 + (i % 3) * 10, '#7986cb55');
    },
    under(ctx, s) {
      const c = chainOf(s);
      for (let k = 1; k < c.length; k++) line(ctx, c[k - 1].x, c[k - 1].y, c[k].x, c[k].y, '#ffca28', 5);
    },
    drawChar(ctx, p, me) {
      K.char(ctx, p, me, 13);
      const e = p.doc ? '🩺' : p.tag === 'đuôi' ? '🎯' : p.tag === 'đầu' ? '🐲' : '';
      if (e) text(ctx, e, p.x, p.y - 32, 13);
    },
  },
);

// ---------- Bịt mắt bắt dê ----------
const BELL = 2.3, GLIM = 35, SEE = 45;
export const blindGoat = K.make(
  { id: 'blindgoat', name: 'Bịt Mắt Bắt Dê', desc: 'Một người bị bịt mắt, chỉ thấy một vòng nhỏ quanh mình và nghe chuông dê kêu. Dê né cho tới hết giờ, bị chạm là bị bắt. Mỗi ván đổi vai', help: 'Cần: chạy · B (người bịt mắt): vồ tới · Chuông dê tự kêu, lộ chỗ đứng', min: 2, buttons: ['B'] },
  {
    jump: false, noWalk: true, limit: GLIM, bg: '#33691e',
    pos: i => ({ ...corner(i), bell: rand(0.5, BELL), cd: 0, dash: 0 }),
    init(s) { const b = roleOf(s); for (const p of s.players) p.blind = p === b; b.x = F / 2; b.y = F / 2; s.rings = []; },
    move(s, p, dt) {
      p.cd -= dt; p.dash = Math.max(0, p.dash - dt);
      if (p.blind && p.tap.b && p.cd <= 0) { p.cd = 2.2; p.dash = 0.22; }
      K.walk(p, dt, p.dash > 0 ? 340 : 112, 14, 14, F - 14, F - 14);
      if (!p.blind && (p.bell -= dt) <= 0) { p.bell = BELL + rand(-0.5, 0.5); s.rings.push({ x: Math.round(p.x), y: Math.round(p.y), t: 1.2 }); }
    },
    update(s, dt, a) {
      for (const r of s.rings) r.t -= dt;
      s.rings = s.rings.filter(r => r.t > 0);
      const b = roleOf(s), goats = s.players.filter(p => !p.blind);
      for (const p of a) if (!p.blind && K.dist(p, b) < 31) p.alive = false; // separate() giữ cách nhau 28px nên ngưỡng bắt phải lớn hơn
      if (!goats.some(p => p.alive)) K.finish(s, [b.id], 'Bắt hết dê!');
      else if (s.t >= GLIM) K.finish(s, goats.filter(p => p.alive).map(p => p.id), 'Dê thoát!');
    },
    end: () => {},
    val: p => (p.blind ? '🙈' : p.alive ? '🐐' : '✖'),
    extraHud: s => `🙈 ${roleOf(s).name} bịt mắt · ⏱ ${K.left(s, GLIM)}`,
    bot(s, p) {
      const b = roleOf(s);
      if (p.blind) {
        // máy bịt mắt cũng chỉ biết tiếng chuông mới nhất và những gì trong vòng nhìn
        const r = K.nearest(p, K.others(s, p).filter(q => K.dist(p, q) < SEE)) || s.rings.reduce((m, r) => (!m || r.t > m.t ? r : m), null);
        if (!r) return K.wander(p, 40, 40, F - 40, F - 40);
        return K.go(p, r.x, r.y, { b: K.press(p, 'b', Math.hypot(r.x - p.x, r.y - p.y) < 75 && Math.random() < 0.3) });
      }
      return K.dist(p, b) < 130 ? away(p, b.x, b.y) : K.wander(p, 40, 40, F - 40, F - 40);
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, F, '#7cb342');
      for (let i = 0; i < 30; i++) text(ctx, 'ᐞ', (i * 89) % F, (i * 53) % F, 12, '#558b2f');
    },
    drawChar(ctx, p, me) {
      K.char(ctx, p, me, 13);
      if (p.blind) panel(ctx, p.x - 14, p.y - 6, 28, 7, '#212121', 3);
      else text(ctx, '🔔', p.x + 11, p.y + 9, 9);
    },
    over(ctx, s, me) {
      if (K.byId(s, me)?.blind) fog(ctx, s, me, SEE);
      for (const r of s.rings) { ctx.globalAlpha = r.t / 1.2; ring(ctx, r.x, r.y, 8 + (1.2 - r.t) * 30, '#ffeb3b', 3); text(ctx, '🔔', r.x, r.y, 12); }
      ctx.globalAlpha = 1;
    },
  },
);

// ---------- Ô ăn quan ----------
// 12 ô theo vòng: 0 = quan trái, 1..5 = hàng trên (trái->phải), 6 = quan phải, 7..11 = hàng dưới (phải->trái)
const OQ_STEP = 0.16, OQ_LIM = 150;
const isQ = i => i % 6 === 0;
const nx = (i, d) => (i + d + 12) % 12;
const cellAt = (k, col) => (k ? 1 + col : 11 - col); // người 0 giữ hàng dưới, người 1 hàng trên
// một bước rải: trả về số quân ăn được, -1 = hết lượt
function stepSow(c, w) {
  if (w.hand > 0) { w.pos = nx(w.pos, w.d); c[w.pos]++; w.hand--; return 0; }
  const n = nx(w.pos, w.d), nn = nx(n, w.d);
  if (c[n] > 0) { if (w.cap || isQ(n)) return -1; w.hand = c[n]; c[n] = 0; w.pos = n; return 0; }
  if (c[nn] > 0) { const g = c[nn]; c[nn] = 0; w.pos = nn; w.cap = true; return g; }
  return -1;
}
const startSow = (c, i, d) => { const w = { pos: i, d, hand: c[i], cap: false }; c[i] = 0; return w; };
function simGain(cells, i, d) {
  const c = cells.slice(), w = startSow(c, i, d);
  let g = 0;
  for (let k = 0; k < 400; k++) { const r = stepSow(c, w); if (r < 0) break; g += r; }
  return g;
}
function oqEnd(s) {
  for (let i = 1; i <= 5; i++) { s.players[1].score += s.cells[i]; s.players[0].score += s.cells[i + 6]; s.cells[i] = s.cells[i + 6] = 0; }
  K.finish(s, K.top(s.players, p => p.score));
}
// đầu lượt: hết quan thì hết ván; hàng mình trống thì lấy vốn rải ra, hết vốn thì thua
function oqTurn(s) {
  s.sow = null; s.tt = 0;
  if (!s.cells[0] && !s.cells[6]) return oqEnd(s);
  const p = s.players[s.turn], row = [0, 1, 2, 3, 4].map(c => cellAt(s.turn, c));
  if (row.every(i => !s.cells[i])) {
    if (p.score <= 0) return oqEnd(s);
    for (const i of row) if (p.score > 0) { s.cells[i]++; p.score--; }
  }
}
const cellXY = i => (i === 0 ? [27, 150] : i === 6 ? [333, 150] : i < 6 ? [76 + (i - 1) * 52, 116] : [76 + (11 - i) * 52, 184]);
export const oanQuan = K.simple(
  { id: 'oanquan', name: 'Ô Ăn Quan', desc: 'Trò dân gian 2 người: bốc quân ở một ô của mình rải từng viên. Hết quân mà cách một ô trống là ăn ô kế tiếp. Hết cả hai quan thì đếm, ai nhiều quân hơn thắng', help: 'Cần trái/phải: chọn ô · B: rải sang trái · X: rải sang phải', min: 2, max: 2, buttons: ['B', 'X'] },
  {
    fh: 300, bg: '#3e2723',
    extra: { cur: 2, mcd: 0 },
    init(s) { s.cells = [10, 5, 5, 5, 5, 5, 10, 5, 5, 5, 5, 5]; s.turn = (s.round - 1) % 2; s.st = 0; s.got = null; oqTurn(s); },
    update(s, dt) {
      if (s.t >= OQ_LIM) return oqEnd(s);
      const p = s.players[s.turn];
      for (const q of s.players) q.mcd -= dt;
      if (!s.sow) {
        if (Math.abs(p.in.dx) > 0.5 && p.mcd <= 0) { p.cur = clamp(p.cur + Math.sign(p.in.dx), 0, 4); p.mcd = 0.22; }
        let dir = p.tap.b ? -1 : p.tap.x ? 1 : 0;
        if ((s.tt += dt) > 15) { // để lâu quá thì tự đi giùm
          p.cur = K.pick([0, 1, 2, 3, 4].filter(c => s.cells[cellAt(s.turn, c)])); dir = K.pick([-1, 1]);
        }
        const i = cellAt(s.turn, p.cur);
        // hàng dưới đánh số ngược nên "sang phải trên màn hình" là lùi số ô
        if (dir && s.cells[i]) { s.sow = startSow(s.cells, i, s.turn ? dir : -dir); s.st = 0; }
        return;
      }
      if ((s.st += dt) < OQ_STEP) return;
      s.st = 0;
      const g = stepSow(s.cells, s.sow);
      if (g > 0) { p.score += g; s.got = { i: s.sow.pos, n: g, t: s.t }; }
      if (g < 0) { s.turn = 1 - s.turn; oqTurn(s); }
    },
    bot(s, p) {
      const k = s.players.indexOf(p);
      if (s.turn !== k || s.sow) { p.plan = null; return {}; }
      if (!p.plan) {
        let best = -1;
        for (let col = 0; col < 5; col++) {
          const i = cellAt(k, col);
          if (s.cells[i]) for (const dir of [-1, 1]) { const g = simGain(s.cells, i, k ? dir : -dir) + rand(0, 2); if (g > best) { best = g; p.plan = { col, dir }; } }
        }
        p.wait = rand(0.4, 1);
      }
      if (!p.plan || (p.wait -= 1 / 30) > 0) return {};
      if (p.cur !== p.plan.col) return p.mcd <= 0 ? { dx: Math.sign(p.plan.col - p.cur) } : {};
      return { [p.plan.dir < 0 ? 'b' : 'x']: K.press(p, 'k', true) };
    },
    draw(ctx, s, me) {
      onChange('oq', s.sow ? s.sow.pos : -1, v => v >= 0 && K.sfx('tap'));
      if (s.got) onChange('oqgot', s.got.t, () => K.sfx('go'));
      panel(ctx, 2, 80, 356, 140, '#5d4037', 16);
      for (let i = 0; i < 12; i++) {
        const [x, y] = cellXY(i), n = s.cells[i];
        if (isQ(i)) panel(ctx, x - 23, 86, 46, 128, '#8d6e63', 23);
        else panel(ctx, x - 24, y - 31, 48, 62, '#795548', 8);
        if (isQ(i) && n >= 5) disc(ctx, x, y, 11, '#ffb74d'); // viên quan to
        for (let k = 0; k < Math.min(n - (isQ(i) && n >= 5 ? 5 : 0), 16); k++) {
          const a = k * 2.4, r = 3 + Math.sqrt(k) * 4.3;
          disc(ctx, x + Math.cos(a) * r * (isQ(i) ? 0.8 : 1), y + Math.sin(a) * r * (isQ(i) ? 2 : 1.1), 3.2, '#d7ccc8');
        }
        text(ctx, n, x + (isQ(i) ? 0 : 16), y + (isQ(i) ? 52 : 22), 11, '#fff59d');
      }
      const p = s.players[s.turn];
      if (!s.sow && s.phase === 'play') { const [x, y] = cellXY(cellAt(s.turn, p.cur)); ring(ctx, x, y, 30, p.color, 4); }
      if (s.sow) { const [x, y] = cellXY(s.sow.pos); text(ctx, `✋${s.sow.hand || ''}`, x, y - 36, 16); }
      if (s.got && s.t - s.got.t < 0.8) { const [x, y] = cellXY(s.got.i); text(ctx, `+${s.got.n}`, x, y - 10 - (s.t - s.got.t) * 30, 18, '#ffe066'); }
      s.players.forEach((q, k) => {
        const y = k ? 56 : 246;
        text(ctx, `${s.turn === k ? '▶ ' : ''}${q.name}${q.id === me ? ' (bạn)' : ''} · 💰 ${q.score}`, F / 2, y, 14, s.turn === k ? K.shade(q.color, 0.3) : '#bbb');
      });
    },
    extraHud: s => `Lượt: ${s.players[s.turn].name} · ⏱ ${K.left(s, OQ_LIM)}`,
  },
);

// ---------- Oẳn tù tì ----------
const RPS = ['✊', '✌️', '✋']; // búa thắng kéo, kéo thắng bao, bao thắng búa: i thắng (i+1)%3
export const rps = K.simple(
  { id: 'rps', name: 'Oẳn Tù Tì', desc: 'Oẳn tù tì ra cái gì ra cái này! Cả bàn cùng ra tay, nếu chỉ có hai kiểu thì phe thua bị loại, đủ ba kiểu hoặc giống hết thì ra lại. Còn một người là thắng', help: 'B: búa ✊ · X: kéo ✌️ · Y: bao ✋ (chọn trước khi đếm xong)', min: 2, buttons: ['B', 'X', 'Y'] },
  {
    fh: 300,
    extra: { pick: -1 },
    init(s) { s.mode = 'count'; s.mt = 3; s.n = 0; s.res = ''; },
    update(s, dt) {
      const a = K.alive(s);
      s.mt -= dt;
      if (s.mode === 'count') {
        for (const p of a) { if (p.tap.b) p.pick = 0; if (p.tap.x) p.pick = 1; if (p.tap.y) p.pick = 2; }
        if (s.mt > 0) return;
        for (const p of a) if (p.pick < 0) p.pick = randi(0, 2); // không chọn thì ra bừa
        const has = [0, 1, 2].filter(k => a.some(p => p.pick === k));
        s.res = 'Hòa, ra lại!';
        if (has.length === 2) {
          const win = (has[0] + 1) % 3 === has[1] ? has[0] : has[1];
          for (const p of a) if (p.pick !== win) p.alive = false;
          s.res = `${RPS[win]} thắng!`;
        }
        s.mode = 'show'; s.mt = 2; s.n++;
      } else if (s.mt <= 0) {
        if (a.length <= 1) return K.finish(s, a.map(p => p.id));
        for (const p of s.players) p.pick = -1;
        s.mode = 'count'; s.mt = 3;
      }
    },
    val: p => (p.alive ? '🙂' : '✖'),
    bot(s, p) {
      if (s.mode !== 'count' || p.pick >= 0 || Math.random() > 0.04) return {};
      return { ['bxy'[randi(0, 2)]]: true };
    },
    draw(ctx, s, me) {
      const word = s.mode === 'count' ? (s.mt > 2 ? 'Oẳn…' : s.mt > 1 ? 'tù…' : 'tì!') : s.res;
      onChange('rps', word + s.n, () => K.sfx(s.mode === 'count' ? 'tick' : 'go'));
      text(ctx, word, F / 2, 34, 26, '#ffe066');
      const n = s.players.length;
      s.players.forEach((p, i) => {
        const cx = 100 + (i % 2) * 160, cy = n <= 2 ? 160 : 110 + Math.floor(i / 2) * 125;
        panel(ctx, cx - 72, cy - 52, 144, 104, p.id === me ? '#ffffff22' : '#0006', 14);
        ctx.globalAlpha = p.alive ? 1 : 0.35;
        const shown = s.mode === 'show' || p.id === me ? p.pick : -1;
        const bob = s.mode === 'count' ? Math.abs(Math.sin(s.t * 9)) * -10 : 0;
        text(ctx, shown >= 0 ? RPS[shown] : p.alive ? '✊' : '✖', cx, cy - 6 + bob, 46);
        text(ctx, p.name, cx, cy + 36, 13, K.shade(p.color, 0.3));
        if (p.id === me && s.mode === 'count' && p.pick >= 0) text(ctx, 'đã chọn', cx, cy - 40, 10, '#aed581');
        ctx.globalAlpha = 1;
      });
    },
  },
);

// ---------- Đập chuột ----------
const HOLES = Array.from({ length: 9 }, (_, i) => ({ x: 70 + (i % 3) * 110, y: 80 + Math.floor(i / 3) * 100 }));
const whacked = new Set();
export const whack = K.make(
  { id: 'whack', name: 'Đập Chuột', desc: 'Chuột ló lên khỏi hang, chạy búa tới đập trước người khác. Chuột vàng +3 điểm, đập nhầm bom bị trừ 2 và choáng', help: 'Cần: di chuyển búa · B: đập', buttons: ['B'] },
  {
    jump: false, noSeparate: true, speed: 240, limit: 45, bg: '#558b2f',
    pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * Math.min(60, 320 / n), y: 340, cd: 0, bonk: 0 }),
    init(s) { s.moles = []; s.next = 0.6; s.mid = 0; },
    move(s, p, dt) {
      p.cd -= dt; p.bonk = Math.max(0, p.bonk - dt);
      if (!p.tap.b || p.cd > 0) return;
      p.cd = 0.35; p.bonk = 0.15;
      const m = s.moles.find(m => !m.hit && m.l - m.t > 0.1 && Math.hypot(HOLES[m.h].x - p.x, HOLES[m.h].y - p.y) < 30);
      if (!m) return;
      m.hit = p.id; m.t = Math.min(m.t, 0.4); p.score += [1, 3, -2][m.kind];
      if (m.kind === 2) p.stun = 0.8;
    },
    update(s, dt) {
      for (const m of s.moles) m.t -= dt;
      s.moles = s.moles.filter(m => m.t > 0);
      if ((s.next -= dt) > 0) return;
      s.next = rand(0.3, 0.7);
      const free = HOLES.map((_, h) => h).filter(h => !s.moles.some(m => m.h === h));
      if (free.length) { const t = rand(0.9, 1.5); s.moles.push({ id: ++s.mid, h: K.pick(free), kind: Math.random() < 0.12 ? 1 : Math.random() < 0.15 ? 2 : 0, t, l: t, hit: 0 }); }
    },
    end: s => K.timeUp(s, 45, p => p.score),
    val: p => p.score,
    bot(s, p) {
      if ((p.rt = (p.rt || 0) - 1 / 30) <= 0) {
        p.rt = rand(0.2, 0.4);
        p.tg = K.nearest(p, s.moles.filter(m => !m.hit && m.kind !== 2 && m.t > 0.3).map(m => ({ ...HOLES[m.h], id: m.id })))?.id;
      }
      const m = s.moles.find(m => m.id === p.tg && !m.hit);
      if (!m) return {};
      const h = HOLES[m.h];
      return K.go(p, h.x, h.y, { b: K.press(p, 'b', Math.hypot(h.x - p.x, h.y - p.y) < 14) });
    },
    floor(ctx) {
      rect(ctx, 0, 0, F, F, '#7cb342');
      for (const h of HOLES) { ctx.fillStyle = '#3e2723'; ctx.beginPath(); ctx.ellipse(h.x, h.y + 8, 30, 12, 0, 0, TAU); ctx.fill(); }
    },
    under(ctx, s) {
      for (const m of s.moles) {
        const h = HOLES[m.h], up = clamp(Math.min(m.l - m.t, m.t) / 0.15, 0, 1);
        ctx.globalAlpha = up;
        if (m.kind === 1) disc(ctx, h.x, h.y - up * 14, 20, '#ffd54f88');
        text(ctx, m.hit ? '😵' : ['🐭', '🐹', '💣'][m.kind], h.x, h.y - up * 14, 30);
        if (m.hit) text(ctx, ['+1', '+3', '-2'][m.kind], h.x, h.y - 40, 16, m.kind === 2 ? '#ff5252' : '#ffe066');
        ctx.globalAlpha = 1;
        if (m.hit && !whacked.has(m.id)) {
          whacked.add(m.id); if (whacked.size > 100) whacked.clear();
          K.burst(ctx, h.x, h.y - 10, m.kind === 2 ? ['#ff5252', '#ffab40'] : ['#fff', '#ffe066'], 12, 150, 3); K.sfx(m.kind === 2 ? 'ko' : 'hit');
        }
        // mép hang che chân chuột
        ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.ellipse(h.x, h.y + 12, 30, 8, 0, 0, Math.PI); ctx.fill();
      }
    },
    drawChar(ctx, p, me) {
      onChange('bonk' + p.id, p.bonk > 0, v => v && K.sfx('tap'));
      ctx.globalAlpha = p.stun > 0 ? 0.5 : 1;
      ring(ctx, p.x, p.y, 15, p.color, p.id === me ? 4 : 2.5);
      ctx.save(); ctx.translate(p.x + 8, p.y - 10); ctx.rotate(p.bonk > 0 ? -0.9 : 0); text(ctx, '🔨', 0, 0, 26); ctx.restore();
      text(ctx, p.name, p.x, p.y + 24, 9, K.shade(p.color, 0.3));
      ctx.globalAlpha = 1;
    },
  },
);

// ---------- Trốn tìm ----------
// người tìm thấy ai (không bị thùng che, trong bụi thì phải tới sát) là "thấy rồi": hai người đua về nhà,
// người tìm chạm nhà trước thì bắt được, người trốn về trước thì Ù. Hết giờ chưa bị thấy cũng là thoát.
const HIDE = 6, SEEK = 35;
const HOME = { x: F / 2, y: F / 2 };
const BOX = [[50, 60, 50, 30], [260, 50, 40, 50], [60, 250, 30, 60], [250, 260, 60, 30], [150, 90, 60, 20], [150, 260, 60, 20], [90, 160, 20, 40], [250, 160, 20, 40]];
const BUSH = [[30, 30], [330, 30], [30, 330], [330, 330], [180, 40], [180, 320], [40, 180], [320, 180]];
const inBox = (x, y, r = 0) => BOX.some(([bx, by, w, h]) => x > bx - r && x < bx + w + r && y > by - r && y < by + h + r);
const inBush = p => BUSH.some(([x, y]) => Math.hypot(p.x - x, p.y - y) < 20);
function clearLine(a, b) {
  const n = Math.ceil(K.dist(a, b) / 6);
  for (let k = 1; k < n; k++) if (inBox(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n)) return false;
  return true;
}
const sees = (sk, h) => { const d = K.dist(sk, h); return d < 150 && (!inBush(h) || d < 32) && clearLine(sk, h); };
function solid(p, r = 12) {
  for (const [x, y, w, h] of BOX) {
    const cx = clamp(p.x, x, x + w), cy = clamp(p.y, y, y + h), dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
    if (d < r) { if (d > 0) { p.x = cx + (dx / d) * r; p.y = cy + (dy / d) * r; } else p.y = y - r; }
  }
}
// ponytail: lách thùng bằng cách thử vài góc lệch, không tìm đường; đủ cho sân thưa
function steer(p, tx, ty) {
  if (Math.hypot(tx - p.x, ty - p.y) < 4) return {};
  const a0 = Math.atan2(ty - p.y, tx - p.x);
  for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
    const a = a0 + o;
    if (!inBox(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18, 12)) return { dx: Math.cos(a), dy: Math.sin(a) };
  }
  return K.go(p, tx, ty);
}
export const hideSeek = K.make(
  { id: 'hideseek', name: 'Trốn Tìm', desc: 'Một người nhắm mắt đếm, những người khác trốn sau thùng hoặc trong bụi. Bị thấy thì đua về nhà: người tìm chạm nhà trước là bắt được, người trốn về trước là Ù! Mỗi ván đổi vai', help: 'Cần: chạy · Người trốn: lẻn về chạm nhà giữa sân · Người tìm: thấy ai thì chạy về nhà hoặc chạm vào họ', min: 2, buttons: [] },
  {
    jump: false, noWalk: true, limit: HIDE + SEEK, bg: '#2e7d32',
    extra: { safe: false, spot: false },
    init(s) {
      const sk = roleOf(s);
      s.players.forEach((p, i) => {
        p.seek = p === sk;
        p.x = HOME.x + (p.seek ? 0 : Math.cos(i * 2) * 26); p.y = HOME.y + (p.seek ? 0 : Math.sin(i * 2) * 26);
        p.bush = (i * 3 + s.round) % BUSH.length; p.goT = HIDE + rand(10, SEEK - 3);
      });
    },
    move(s, p, dt) {
      if (p.seek && s.t < HIDE) return;
      K.walk(p, dt, p.seek ? 116 : 120, 14, 14, F - 14, F - 14);
      solid(p);
    },
    update(s, dt, a) {
      if (s.t < HIDE) return;
      const sk = roleOf(s), skHome = K.dist(sk, HOME) < 20;
      for (const p of a) {
        if (p.seek) continue;
        if (!p.spot && sees(sk, p) && K.dist(sk, p) < 90) p.spot = true;
        if (K.dist(p, HOME) < 20) { p.alive = false; p.safe = true; }
        else if (K.dist(p, sk) < 31 || (p.spot && skHome)) p.alive = false;
      }
      const hs = s.players.filter(p => !p.seek), left = hs.filter(p => p.alive);
      if (!left.length || s.t >= HIDE + SEEK) {
        const free = hs.filter(p => p.safe || (p.alive && !p.spot)), caught = hs.length - free.length;
        const ids = free.map(p => p.id);
        if (caught >= free.length) ids.push(sk.id);
        K.finish(s, ids, `Thoát ${free.length} · bị bắt ${caught}`);
      }
    },
    end: () => {},
    val: p => (p.seek ? '🔍' : p.safe ? '🏠' : !p.alive ? '✖' : p.spot ? '❗' : '🤫'),
    extraHud: s => (s.t < HIDE ? `🙈 ${roleOf(s).name} đang đếm… ${K.left(s, HIDE)}` : `🔍 ${roleOf(s).name} đi tìm · ⏱ ${K.left(s, HIDE + SEEK)}`),
    bot(s, p) {
      const sk = roleOf(s);
      if (p.seek) {
        if (s.t < HIDE) return {};
        const hs = s.players.filter(q => !q.seek && q.alive);
        if (hs.some(q => q.spot)) return steer(p, HOME.x, HOME.y);
        const v = K.nearest(p, hs.filter(q => sees(p, q)));
        if (v) return steer(p, v.x, v.y);
        if (p.wp === undefined || Math.hypot(BUSH[p.wp][0] - p.x, BUSH[p.wp][1] - p.y) < 25) p.wp = randi(0, BUSH.length - 1);
        return steer(p, ...BUSH[p.wp]);
      }
      const b = BUSH[p.bush];
      if (s.t < HIDE) return steer(p, b[0], b[1]);
      if (p.spot || s.t > p.goT || K.dist(sk, HOME) > K.dist(p, HOME) + 70 || K.dist(p, sk) < 55) return steer(p, HOME.x, HOME.y);
      return steer(p, b[0], b[1]);
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#66bb6a');
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) rect(ctx, i * 40, j * 40, 40, 40, '#5fb462');
      disc(ctx, HOME.x, HOME.y, 20, '#fff59d'); ring(ctx, HOME.x, HOME.y, 20, '#f9a825', 3); text(ctx, '🏠', HOME.x, HOME.y, 16);
      s.players.filter(p => p.safe).forEach((p, k) => disc(ctx, HOME.x - 18 + k * 12, HOME.y + 28, 5, p.color));
    },
    under(ctx) {
      for (const [x, y, w, h] of BOX) { rect(ctx, x, y, w, h, '#8d6e63'); rect(ctx, x + 3, y + 3, w - 6, h - 6, '#a1887f'); line(ctx, x + 3, y + 3, x + w - 3, y + h - 3, '#8d6e63', 2); }
    },
    drawChar(ctx, p, me, s) {
      const v = K.byId(s, me);
      if (v?.seek && !p.seek && s.phase === 'play' && !p.spot && !sees(v, p)) return; // người tìm chỉ thấy ai lộ ra
      K.char(ctx, p, me, 12);
      if (p.spot) text(ctx, '❗', p.x, p.y - 30, 14);
    },
    over(ctx, s, me) {
      for (const [x, y] of BUSH) { disc(ctx, x, y, 22, '#2e7d32ee'); disc(ctx, x - 8, y - 6, 12, '#388e3c'); disc(ctx, x + 9, y + 4, 11, '#43a047'); }
      const p = K.byId(s, me);
      if (p?.alive && !p.seek && inBush(p)) ring(ctx, p.x, p.y, 14, '#fff', 2);
    },
    screen(ctx, s, W, H, me) {
      if (!(K.byId(s, me)?.seek && s.phase === 'play' && s.t < HIDE)) return;
      rect(ctx, 0, 44, W, H - 44, '#000e');
      text(ctx, '🙈 Nhắm mắt đếm…', W / 2, H / 2 - 20, 22);
      text(ctx, K.left(s, HIDE), W / 2, H / 2 + 20, 40, '#ffe066');
    },
  },
);

export default [chairs, dragon, blindGoat, oanQuan, rps, whack, hideSeek];
