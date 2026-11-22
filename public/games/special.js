// Phá két, vẽ lại, nối số, câu cá, chuyền trái cây, chuyển nhà, công viên leo trèo.
import * as K from './kit.js';
const { rand, randi, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;
const colX = (s, i) => (F / s.players.length) * (i + 0.5);

// ---------- Phá két (người xoay + người nghe) ----------
const teams = s => { const t = []; for (let i = 0; i < s.players.length; i += 2) t.push(s.players.slice(i, i + 2)); return t; };
const roleOf = (s, p) => (s.players.indexOf(p) % 2 ? 'listen' : 'turn');
const newSafe = t => { t.combo = [randi(0, 39), randi(0, 39), randi(0, 39)]; t.k = 0; };
export const safeCrackers = K.simple(
  { id: 'safe', name: 'Phá Két', desc: 'Hai người một đội. Người xoay thấy con số nhưng không nghe tiếng, người nghe thấy tiếng "tách" nhưng không thấy số. Nói chuyện với nhau để mở két', help: 'Người xoay: cần trái/phải xoay núm · Người nghe: cần lên/xuống chọn số, A nhập', min: 2, buttons: ['A'] },
  {
    init(s) { s.t2 = teams(s).map(m => { const t = { ids: m.map(p => p.id), dial: 0, sel: 0, safes: 0, bad: 0 }; newSafe(t); return t; }); for (const p of s.players) p.mv = false; },
    update(s, dt) {
      s.t2.forEach((t, ti) => {
        const m = t.ids.map(id => K.byId(s, id)), turner = m[0], listener = m[m.length - 1];
        t.bad = Math.max(0, t.bad - dt);
        t.dial = (t.dial + turner.in.dx * 10 * dt + 40) % 40;
        const want = Math.abs(listener.in.dy) > 0.6;
        if (want && !listener.mv) t.sel = (t.sel - Math.sign(listener.in.dy) + 40) % 40;
        listener.mv = want;
        t.click = Math.round(t.dial) % 40 === t.combo[t.k];
        if (listener.tap.a) {
          if (t.sel === t.combo[t.k]) { if (++t.k >= 3) { t.safes++; newSafe(t); } } else t.bad = 0.8;
        }
        for (const p of m) p.score = t.safes;
        if (t.safes >= 3) K.finish(s, t.ids, `Đội ${ti + 1} mở được 3 két!`);
      });
      K.timeUp(s, 120, p => p.score);
    },
    bot(s, p) {
      const t = s.t2.find(t => t.ids.includes(p.id));
      const solo = t.ids.length === 1;
      const out = {};
      if (roleOf(s, p) === 'turn') out.dx = t.click && Math.random() < 0.9 ? 0 : (t.k % 2 ? -0.5 : 0.5);
      if (roleOf(s, p) === 'listen' || solo) {
        const goal = t.click ? Math.round(t.dial) % 40 : t.sel;
        if (t.sel !== goal) out.dy = K.press(p, 'mv', true) ? ((goal - t.sel + 40) % 40 < 20 ? -1 : 1) : 0;
        else if (t.click) out.a = K.press(p, 'a', Math.random() < 0.3);
      }
      return out;
    },
    val: p => `${p.score} két`,
    extraHud: s => `⏱ ${K.left(s, 120)}`,
    draw(ctx, s, me) {
      const mine = K.byId(s, me) ?? s.players[0], t = s.t2.find(t => t.ids.includes(mine.id)), solo = t.ids.length === 1;
      const role = roleOf(s, mine);
      text(ctx, solo ? 'A vừa xoay vừa nghe' : role === 'turn' ? 'A là người XOAY: thấy số, không nghe tiếng' : 'A là người NGHE: nghe tiếng, không thấy số', F / 2, 14, 12);
      disc(ctx, F / 2, 150, 90, '#90a4ae'); disc(ctx, F / 2, 150, 70, '#37474f');
      const a = (t.dial / 40) * K.TAU - Math.PI / 2;
      line(ctx, F / 2, 150, F / 2 + Math.cos(a) * 66, 150 + Math.sin(a) * 66, '#ffd54f', 4);
      if (role === 'turn' || solo) text(ctx, `${Math.round(t.dial) % 40}`, F / 2, 150, 34);
      else text(ctx, '?', F / 2, 150, 34, '#78909c');
      if ((role === 'listen' || solo) && t.click) text(ctx, 'TÁCH!', F / 2, 265, 30, '#ffeb3b');
      text(ctx, `Số ${t.k + 1}/3`, 60, 270, 14);
      if (role === 'listen' || solo) { rect(ctx, 250, 245, 80, 50, '#263238'); text(ctx, `${t.sel}`, 290, 270, 26); text(ctx, '▲▼ chọn · A nhập', 290, 305, 9, '#aaa'); }
      if (t.bad) text(ctx, 'Sai rồi!', F / 2, 320, 16, '#ff5a5f');
    },
  },
);

// ---------- Vẽ lại ----------
const GN = 20; // lưới 20x20 cho mỗi bức vẽ
const PICS = {
  'Ngôi nhà': [[[3, 18], [3, 9], [10, 3], [17, 9], [17, 18], [3, 18]], [[8, 18], [8, 13], [12, 13], [12, 18]]],
  'Ngôi sao': [[[10, 2], [12, 8], [18, 8], [13, 12], [15, 18], [10, 14], [5, 18], [7, 12], [2, 8], [8, 8], [10, 2]]],
  'Con cá': [[[3, 10], [8, 5], [14, 7], [17, 10], [14, 13], [8, 15], [3, 10]], [[17, 10], [19, 6], [19, 14], [17, 10]]],
  'Trái tim': [[[10, 17], [3, 10], [3, 6], [6, 3], [10, 6], [14, 3], [17, 6], [17, 10], [10, 17]]],
  'Cái cây': [[[9, 18], [9, 12], [11, 12], [11, 18]], [[10, 2], [16, 12], [4, 12], [10, 2]]],
  'Mặt trời': [[[7, 7], [13, 7], [13, 13], [7, 13], [7, 7]], [[10, 1], [10, 4]], [[10, 16], [10, 19]], [[1, 10], [4, 10]], [[16, 10], [19, 10]]],
};
function raster(pic) {
  const g = Array(GN * GN).fill(0);
  for (const pl of pic) for (let i = 0; i < pl.length - 1; i++) {
    const [x0, y0] = pl[i], [x1, y1] = pl[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
    for (let k = 0; k <= n; k++) { const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n); if (x >= 0 && y >= 0 && x < GN && y < GN) g[y * GN + x] = 1; }
  }
  return g;
}
function grade(draw, target) {
  const near = i => { const x = i % GN, y = Math.floor(i / GN); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < GN && b < GN && target[b * GN + a]) return true; } return false; };
  const covered = target.filter((v, i) => v && [0, 1, -1, GN, -GN].some(o => draw[i + o] === '1')).length;
  const extra = [...draw].filter((c, i) => c === '1' && !near(i)).length;
  const total = target.filter(Boolean).length;
  return clamp(Math.round((100 * (covered - extra * 0.5)) / total), 0, 100);
}
const newDoodle = s => {
  s.pic = pick(Object.keys(PICS)); s.target = raster(PICS[s.pic]); s.dt = 25; s.st = 'draw';
  for (const p of s.players) Object.assign(p, { pen: { x: 10, y: 10 }, g: '0'.repeat(GN * GN), th: 0, last: null, bp: 0, bi: 0 });
};
export const doodleDuel = K.simple(
  { id: 'doodle', name: 'Vẽ Lại', desc: 'Vẽ lại bức tranh mẫu cho thật giống. Sau 4 bức ai giống nhất thắng', help: 'Cần: di chuyển bút · giữ B: vẽ · Y: nét dày · X: nét mảnh', buttons: ['B', 'X', 'Y'] },
  {
    init: s => { s.sub = 0; newDoodle(s); },
    update(s, dt) {
      s.dt -= dt;
      if (s.st === 'draw') {
        for (const p of s.players) {
          if (p.tap.y) p.th = 1; if (p.tap.x) p.th = 0;
          p.pen.x = clamp(p.pen.x + p.in.dx * 9 * dt, 0, GN - 1); p.pen.y = clamp(p.pen.y + p.in.dy * 9 * dt, 0, GN - 1);
          if (!p.in.b) continue;
          const a = p.g.split(''), cx = Math.round(p.pen.x), cy = Math.round(p.pen.y);
          for (let dy = -p.th; dy <= p.th; dy++) for (let dx = -p.th; dx <= p.th; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < GN && y < GN) a[y * GN + x] = '1'; }
          p.g = a.join('');
        }
        if (s.dt <= 0) { for (const p of s.players) { p.last = grade(p.g, s.target); p.score += p.last; } s.st = 'show'; s.dt = 4; }
      } else if (s.dt <= 0) { if (++s.sub >= 4) return K.finish(s, K.top(s.players, p => p.score)); newDoodle(s); }
    },
    bot(s, p) {
      if (s.st !== 'draw') return {};
      const pic = PICS[s.pic], pl = pic[p.bp % pic.length];
      if (!pl) return {};
      const tg = pl[Math.min(p.bi, pl.length - 1)];
      const dx = tg[0] - p.pen.x, dy = tg[1] - p.pen.y, d = Math.hypot(dx, dy);
      if (d < 0.6) { if (++p.bi >= pl.length) { p.bi = 0; p.bp++; } return {}; }
      return { dx: dx / d + rand(-0.25, 0.25), dy: dy / d + rand(-0.25, 0.25), b: p.bi > 0 && p.bp < pic.length };
    },
    extraHud: s => `Bức ${s.sub + 1}/4 · ${s.pic} · ${s.st === 'draw' ? `⏱ ${Math.ceil(s.dt)}` : 'Chấm điểm'}`,
    draw(ctx, s, me) {
      const mine = K.byId(s, me) ?? s.players[0];
      const big = (p, x0, y0, cs, ghost) => {
        rect(ctx, x0, y0, GN * cs, GN * cs, '#fafafa');
        if (ghost) s.target.forEach((v, i) => v && rect(ctx, x0 + (i % GN) * cs, y0 + Math.floor(i / GN) * cs, cs, cs, '#ffcdd2'));
        for (let i = 0; i < GN * GN; i++) if (p.g[i] === '1') rect(ctx, x0 + (i % GN) * cs, y0 + Math.floor(i / GN) * cs, cs, cs, p.color);
      };
      big(mine, 70, 4, 11, true);
      const pen = mine.pen; ring(ctx, 70 + pen.x * 11 + 5.5, 4 + pen.y * 11 + 5.5, 6, '#000', 2);
      if (s.st === 'show') text(ctx, `${mine.last} điểm`, F / 2, 120, 26, '#d32f2f');
      s.players.filter(p => p !== mine).forEach((p, i) => { big(p, 20 + i * 115, 232, 4.5, false); text(ctx, s.st === 'show' ? `${p.name}: ${p.last}` : p.name, 65 + i * 115, 330, 10, p.color); });
    },
  },
);

// ---------- Nối số ----------
const NP = 5;
function hamPath() {
  for (;;) {
    const start = randi(0, NP * NP - 1), path = [start], seen = new Set(path);
    const nb = c => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [c % NP + dx, Math.floor(c / NP) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < NP && y < NP).map(([x, y]) => y * NP + x);
    while (path.length < NP * NP) {
      const opts = nb(path[path.length - 1]).filter(c => !seen.has(c));
      if (!opts.length) break;
      opts.sort((a, b) => nb(a).filter(c => !seen.has(c)).length - nb(b).filter(c => !seen.has(c)).length + rand(-0.5, 0.5));
      path.push(opts[0]); seen.add(opts[0]);
    }
    if (path.length === NP * NP) return path;
  }
}
const newPuzzle = s => {
  s.sol = hamPath();
  s.clue = {};
  for (const k of [0, NP * NP - 1, ...K.shuffle([...Array(NP * NP - 2)].map((_, i) => i + 1)).slice(0, 5)]) s.clue[s.sol[k]] = k + 1;
  s.solved = []; s.pt = 0;
  for (const p of s.players) { p.path = [s.sol[0]]; p.mv = false; p.wait = 0; }
};
const canEnter = (s, p, c) => {
  const last = p.path[p.path.length - 1], k = p.path.length + 1;
  const adj = Math.abs((c % NP) - (last % NP)) + Math.abs(Math.floor(c / NP) - Math.floor(last / NP)) === 1;
  if (!adj || p.path.includes(c)) return false;
  if (s.clue[c] !== undefined) return s.clue[c] === k;
  return !Object.values(s.clue).includes(k);
};
export const numberPath = K.simple(
  { id: 'numberpath', name: 'Nối Số', desc: 'Đi qua mọi ô theo thứ tự 1, 2, 3… sao cho khớp với các số có sẵn. Giải xong trước được nhiều điểm. 3 câu đố', help: 'Cần: đi sang ô bên cạnh (đi lùi để xoá) · B: làm lại từ số 1', buttons: ['B'] },
  {
    init: s => { s.sub = 0; newPuzzle(s); },
    update(s, dt) {
      s.pt += dt;
      for (const p of s.players) {
        if (s.solved.includes(p.id)) continue;
        if (p.tap.b) p.path = [s.sol[0]];
        const { dx, dy } = p.in, want = Math.abs(dx) > 0.6 || Math.abs(dy) > 0.6;
        if (want && !p.mv) {
          const last = p.path[p.path.length - 1], x = last % NP, y = Math.floor(last / NP);
          const [nx, ny] = Math.abs(dx) > Math.abs(dy) ? [x + Math.sign(dx), y] : [x, y + Math.sign(dy)];
          const c = ny * NP + nx;
          if (nx >= 0 && ny >= 0 && nx < NP && ny < NP) { if (p.path.length > 1 && p.path[p.path.length - 2] === c) p.path.pop(); else if (canEnter(s, p, c)) p.path.push(c); }
          if (p.path.length === NP * NP) { s.solved.push(p.id); p.score += [3, 2, 1, 1][s.solved.length - 1]; }
        }
        p.mv = want;
      }
      if (s.solved.length === s.players.length || s.pt > 75) { if (++s.sub >= 3) return K.finish(s, K.top(s.players, p => p.score)); newPuzzle(s); }
    },
    bot(s, p) {
      if (s.solved.includes(p.id) || (p.wait -= 1 / 30) > 0) return {};
      p.wait = rand(0.3, 0.8);
      const k = p.path.length, ok = p.path.every((c, i) => c === s.sol[i]);
      const toward = c => { const last = p.path[p.path.length - 1]; return { dx: (c % NP) - (last % NP), dy: Math.floor(c / NP) - Math.floor(last / NP) }; };
      if (!ok) return toward(p.path[p.path.length - 2]);
      if (Math.random() < 0.08) { const last = p.path[p.path.length - 1]; return pick([{ dx: 1 }, { dx: -1 }, { dy: 1 }, { dy: -1 }].filter(d => canEnter(s, p, last + (d.dx || 0) + (d.dy || 0) * NP))) ?? {}; }
      return toward(s.sol[k]);
    },
    extraHud: s => `Câu ${s.sub + 1}/3 · ⏱ ${Math.max(0, Math.ceil(75 - s.pt))}`,
    draw(ctx, s, me) {
      const mine = K.byId(s, me) ?? s.players[0], cs = 60, ox = 30, oy = 20;
      for (let c = 0; c < NP * NP; c++) {
        const x = ox + (c % NP) * cs, y = oy + Math.floor(c / NP) * cs, k = mine.path.indexOf(c);
        rect(ctx, x + 2, y + 2, cs - 4, cs - 4, k >= 0 ? mine.color + '99' : '#eceff1');
        if (s.clue[c]) text(ctx, `${s.clue[c]}`, x + cs / 2, y + cs / 2, 22, '#263238');
        else if (k >= 0) text(ctx, `${k + 1}`, x + cs / 2, y + cs / 2, 16, '#fff');
      }
      for (let i = 1; i < mine.path.length; i++) { const a = mine.path[i - 1], b = mine.path[i]; line(ctx, ox + (a % NP) * cs + cs / 2, oy + Math.floor(a / NP) * cs + cs / 2, ox + (b % NP) * cs + cs / 2, oy + Math.floor(b / NP) * cs + cs / 2, mine.color, 3); }
      if (s.solved.includes(mine.id)) text(ctx, 'Xong!', F / 2, 340, 18, '#43a047');
      else text(ctx, s.players.filter(p => p !== mine).map(p => `${p.name} ${p.path.length}/25`).join('  '), F / 2, 340, 11, '#ccc');
    },
  },
);

// ---------- Câu cá ----------
export const goneFishing = K.simple(
  { id: 'fishing', name: 'Câu Cá', desc: 'Thả câu, đợi cá cắn thì giật, rồi kéo ngược chiều cá vùng vẫy. Tổng cân nặng nhiều nhất thắng', help: 'B: thả câu / giật cần khi có dấu ! · cần trái/phải: kéo ngược chiều cá · X: ném sỏi làm cá của người dẫn đầu sợ', buttons: ['B', 'X'] },
  {
    init: s => { for (const p of s.players) Object.assign(p, { st: 'idle', wt: 0, prog: 0, pull: 1, pt: 0, last: 0, pcd: 0, note: '' }); },
    update(s, dt) {
      for (const p of s.players) {
        p.pcd -= dt; p.wt -= dt;
        if (p.tap.x && p.pcd <= 0) {
          const lead = s.players.filter(q => q !== p).sort((a, b) => b.score - a.score)[0];
          if (lead && (lead.st === 'wait' || lead.st === 'bite')) { lead.st = 'wait'; lead.wt = rand(3, 6); lead.note = 'Bị ném sỏi!'; }
          p.pcd = 6;
        }
        if (p.st === 'idle') { if (p.tap.b) { p.st = 'wait'; p.wt = rand(2, 6); p.note = ''; } }
        else if (p.st === 'wait') { if (p.wt <= 0) { p.st = 'bite'; p.wt = 0.9; } else if (p.tap.b) { p.st = 'idle'; p.note = 'Giật sớm quá'; } }
        else if (p.st === 'bite') { if (p.tap.b) { p.st = 'fight'; p.prog = 0.2; p.pt = rand(0.6, 1.4); p.size = rand(1, 10); } else if (p.wt <= 0) { p.st = 'idle'; p.note = 'Cá chạy mất'; } }
        else if (p.st === 'fight') {
          if ((p.pt -= dt) <= 0) { p.pull = pick([1, -1]); p.pt = rand(0.6, 1.4); }
          const good = p.in.dx * p.pull < -0.4;
          p.prog += (good ? 0.45 : -0.25) * dt * (12 / (p.size + 6));
          if (p.prog >= 1) { p.score += Math.round(p.size * 10) / 10; p.last = p.size; p.st = 'idle'; p.note = `Được ${p.size.toFixed(1)}kg!`; }
          else if (p.prog <= -0.2) { p.st = 'idle'; p.note = 'Cá thoát rồi'; }
        }
      }
      K.timeUp(s, 60, p => p.score);
    },
    bot(s, p) {
      if (p.st === 'idle') return { b: K.press(p, 'b', Math.random() < 0.1) };
      if (p.st === 'bite') return { b: K.press(p, 'b', p.wt < 0.9 - rand(0.2, 0.5)) };
      if (p.st === 'fight') return { dx: Math.random() < 0.85 ? -p.pull : p.pull };
      return { x: K.press(p, 'x', Math.random() < 0.005) };
    },
    val: p => `${p.score.toFixed(1)}kg`,
    extraHud: s => `⏱ ${K.left(s, 60)}`,
    bg: '#0277bd',
    draw(ctx, s, me) {
      const h = F / s.players.length;
      s.players.forEach((p, i) => {
        const y0 = i * h, cy = y0 + h / 2;
        rect(ctx, 0, y0 + 1, F, h - 2, p.id === me ? '#0288d1' : '#03a9f4');
        K.char(ctx, { ...p, x: 30, y: cy, z: 0, fx: 1, fy: 0, stun: 0, punch: 0, inv: 0 }, me, 12);
        if (p.st !== 'idle') { line(ctx, 40, cy - 10, 200, cy, '#fff', 1); disc(ctx, 200, cy, 5, p.st === 'bite' ? '#ff1744' : '#fff'); }
        if (p.st === 'bite') text(ctx, '!', 200, cy - 20, 24, '#ffeb3b');
        if (p.st === 'fight') {
          text(ctx, '🐟', 200 + p.pull * 30, cy, 16 + p.size * 2);
          rect(ctx, 260, cy - 5, 80, 10, '#0008'); rect(ctx, 260, cy - 5, 80 * clamp(p.prog, 0, 1), 10, '#76ff03');
          text(ctx, p.pull > 0 ? '← kéo' : 'kéo →', 300, cy + 16, 10);
        }
        if (p.note) text(ctx, p.note, 120, cy + h / 2 - 10, 10, '#fff');
      });
    },
  },
);

// ---------- Chuyền trái cây (cùng phe) ----------
const TRAY = 70;
export const fruitRelay = K.simple(
  { id: 'relay', name: 'Chuyền Trái Cây', desc: 'Cả nhóm đứng thành hàng, nghiêng khay để chuyền trái cây vào giỏ cuối hàng. Lăn nhanh quá là văng ra ngoài', help: 'Cần trái/phải: nghiêng khay', buttons: [] },
  {
    init: s => { s.fruits = []; s.next = 0.5; s.ok = 0; s.lost = 0; for (const p of s.players) p.tilt = 0; },
    update(s, dt) {
      const n = s.players.length;
      if ((s.next -= dt) <= 0) { s.fruits.push({ tr: 0, u: -TRAY / 2 + 4, v: 30, e: pick(['🍎', '🍊', '🍐', '🍑']) }); s.next = rand(2.5, 4); }
      for (const p of s.players) p.tilt += (p.in.dx * 0.5 - p.tilt) * Math.min(1, dt * 6);
      for (const f of s.fruits) {
        const p = s.players[f.tr];
        f.v += 420 * Math.sin(p.tilt) * dt; f.v *= Math.exp(-0.6 * dt); f.u += f.v * dt;
        if (f.u > TRAY / 2) {
          if (f.v > 200) { f.dead = true; s.lost++; continue; }
          if (f.tr === n - 1) { f.dead = true; s.ok++; continue; }
          f.tr++; f.u = -TRAY / 2 + 2;
        } else if (f.u < -TRAY / 2) { f.dead = true; s.lost++; }
      }
      s.fruits = s.fruits.filter(f => !f.dead);
      for (const p of s.players) p.score = s.ok;
      if (s.t >= 60) { const st = s.ok >= 14 ? 3 : s.ok >= 9 ? 2 : s.ok >= 5 ? 1 : 0; K.finish(s, st ? s.players.map(p => p.id) : [], `${'⭐'.repeat(st) || 'Chưa được sao nào'} · ${s.ok} quả vào giỏ`); }
    },
    bot(s, p) {
      const i = s.players.indexOf(p), f = s.fruits.filter(f => f.tr === i).sort((a, b) => b.u - a.u)[0];
      if (!f) return {};
      const want = 120 + rand(-20, 20);
      return { dx: clamp((want - f.v) / 120, -1, 1) };
    },
    val: () => '',
    extraHud: s => `🧺 ${s.ok} · rơi ${s.lost} · ⏱ ${K.left(s, 60)}`,
    bg: '#fff3e0',
    draw(ctx, s, me) {
      const n = s.players.length, gap = (F - 40) / n;
      s.players.forEach((p, i) => {
        const cx = 20 + gap * (i + 0.5), cy = 200;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.tilt); rect(ctx, -TRAY / 2, -3, TRAY, 6, '#8d6e63');
        for (const f of s.fruits) if (f.tr === i) text(ctx, f.e, f.u, -12, 18);
        ctx.restore();
        K.char(ctx, { ...p, x: cx, y: cy + 40, z: 0, fx: 0, fy: -1, stun: 0, punch: 0, inv: 0 }, me, 14);
      });
      text(ctx, '🧺', F - 12, 230, 26);
      text(ctx, '→', 10, 180, 18, '#8d6e63');
    },
  },
);

// ---------- Chuyển nhà (cùng phe) ----------
const TRUCK = { x: 280, y: 120, w: 75, h: 120 };
const ITEMS = [['📦', 1, 1, 14], ['📦', 1, 1, 14], ['📦', 1, 1, 14], ['🛋️', 2, 3, 22], ['🛋️', 2, 3, 22], ['🎹', 3, 5, 26]];
export const movingDay = K.make(
  { id: 'moving', name: 'Chuyển Nhà', desc: 'Cả nhóm khiêng đồ lên xe tải. Đồ to cần nhiều người khiêng, va mạnh vào tường là đồ bị nứt', help: 'Cần: chạy, khiêng đồ · giữ B gần đồ: nắm lấy, thả ra: buông · bấm B gần chó ngủ: đuổi nó đi', buttons: ['B'] },
  {
    jump: false, speed: 120, limit: 90,
    pos: (i, n) => ({ x: 60 + i * 30, y: 300, hold: -1 }),
    init(s) {
      const n = s.players.length;
      s.items = ITEMS.map(([e, need, pts, r], i) => ({ e, need: Math.min(need, n), pts, r, x: 50 + (i % 3) * 70, y: 70 + Math.floor(i / 3) * 110, dmg: 0, done: false, vx: 0, vy: 0 }));
      s.dogs = [{ x: 220, y: 200 }, { x: 150, y: 300 }];
      s.pts = 0;
    },
    move(s, p) {
      if (!p.in.b) p.hold = -1;
      else if (p.hold < 0) {
        const i = s.items.findIndex(it => !it.done && K.dist(it, p) < it.r + 18);
        if (i >= 0) { p.hold = i; p.ox = p.x - s.items[i].x; p.oy = p.y - s.items[i].y; }
      }
      if (p.tap.b && p.hold < 0) for (const d of s.dogs) if (K.dist(d, p) < 30) { d.x = rand(30, 250); d.y = rand(30, 330); }
    },
    update(s, dt, a) {
      s.items.forEach((it, i) => {
        if (it.done) return;
        const cs = a.filter(p => p.hold === i);
        let vx = 0, vy = 0;
        if (cs.length >= it.need) { for (const p of cs) { vx += p.in.dx; vy += p.in.dy; } vx = (vx / cs.length) * 100; vy = (vy / cs.length) * 100; }
        const nx = it.x + vx * dt, ny = it.y + vy * dt, sp = Math.hypot(vx, vy);
        const wall = nx < it.r || ny < it.r || nx > F - it.r || ny > F - it.r || s.dogs.some(d => Math.hypot(d.x - nx, d.y - ny) < it.r + 12);
        if (wall) { if (sp > 70 && !it.cd) { it.dmg++; it.cd = 0.8; } }
        else { it.x = nx; it.y = ny; }
        it.cd = Math.max(0, (it.cd || 0) - dt);
        for (const p of cs) { p.x = it.x + p.ox; p.y = it.y + p.oy; }
        if (it.dmg >= 3) { it.done = true; it.broke = true; for (const p of cs) p.hold = -1; }
        else if (it.x > TRUCK.x && it.y > TRUCK.y && it.y < TRUCK.y + TRUCK.h) { it.done = true; s.pts += Math.max(0, it.pts - it.dmg); for (const p of cs) p.hold = -1; }
      });
      for (const p of s.players) p.score = s.pts;
      const st = s.pts >= 11 ? 3 : s.pts >= 7 ? 2 : s.pts >= 3 ? 1 : 0;
      if (s.t >= 90 || s.items.every(it => it.done)) K.finish(s, st ? s.players.map(p => p.id) : [], `${'⭐'.repeat(st) || 'Chưa được sao nào'} · ${s.pts} điểm`);
    },
    end: () => {},
    val: () => '',
    extraHud: s => `${s.pts} điểm · ⏱ ${K.left(s, 90)}`,
    bot(s, p) {
      if (p.hold >= 0) { const it = s.items[p.hold]; if (!it || it.done) return {}; return { ...K.go(it, TRUCK.x + 30, TRUCK.y + TRUCK.h / 2), b: true }; }
      const live = s.items.map((it, i) => ({ it, i })).filter(({ it }) => !it.done);
      if (!live.length) return {};
      const need = ({ it, i }) => it.need - s.players.filter(q => q.hold === i).length;
      const t = live.sort((a, b) => (need(b) > 0) - (need(a) > 0) || K.dist(p, a.it) - K.dist(p, b.it))[0].it;
      const d = K.dist(p, t);
      return d < t.r + 14 ? { b: true } : K.go(p, t.x, t.y);
    },
    floor(ctx, s) {
      rect(ctx, 0, 0, F, F, '#d7ccc8');
      rect(ctx, TRUCK.x, TRUCK.y, TRUCK.w, TRUCK.h, '#1565c0'); text(ctx, '🚚 XE TẢI', TRUCK.x + TRUCK.w / 2, TRUCK.y - 10, 11, '#0d47a1');
      for (const d of s.dogs) text(ctx, '🐕💤', d.x, d.y, 16);
    },
    under(ctx, s) {
      for (const it of s.items) {
        if (it.done && !it.broke) continue;
        ctx.globalAlpha = it.broke ? 0.3 : 1;
        text(ctx, it.e, it.x, it.y, it.r * 1.8);
        if (it.dmg) text(ctx, '⚡'.repeat(it.dmg), it.x, it.y - it.r - 6, 10);
        if (!it.done) text(ctx, `${s.players.filter(q => q.hold === s.items.indexOf(it)).length}/${it.need}`, it.x, it.y + it.r + 6, 9, '#333');
        ctx.globalAlpha = 1;
      }
    },
  },
);

// ---------- Công viên leo trèo (cùng phe, nhìn ngang) ----------
const PW = 360, PH = 300, GROUND = 280, GATE_X = 190, PLATE = { x: 50, w: 50 };
const LEDGE = { x: 270, w: 80 };
const ledgeY = s => (s.players.length === 1 ? 228 : 205);
function land(s, p, dt) {
  p.vy += 900 * dt;
  const ny = p.y + p.vy * dt;
  let floor = GROUND;
  const ly = ledgeY(s);
  if (p.x > LEDGE.x - 8 && p.x < LEDGE.x + LEDGE.w + 8 && p.y <= ly + 0.5) floor = Math.min(floor, ly);
  for (const q of s.players) if (q !== p && Math.abs(q.x - p.x) < 18 && p.y <= q.y - 23.5) floor = Math.min(floor, q.y - 24);
  if (p.vy >= 0 && ny >= floor) { p.y = floor; p.vy = 0; p.ground = true; } else { p.y = ny; p.ground = false; }
}
export const parkClimb = K.simple(
  { id: 'park', name: 'Công Viên Leo Trèo', desc: 'Cả nhóm giúp nhau: đứng lên nút để mở cổng, đứng chồng lên nhau để lấy chìa khoá trên cao, rồi cùng qua cửa', help: 'Cần trái/phải: đi · Y: nhảy (đứng lên đầu bạn được)', fw: PW, fh: PH, buttons: ['Y'] },
  {
    fw: PW, fh: PH,
    init(s) { s.gate = 0; s.key = false; s.players.forEach((p, i) => Object.assign(p, { x: 20 + i * 24, y: GROUND, vy: 0, ground: true })); },
    update(s, dt) {
      const pressed = s.players.some(p => p.ground && p.x > PLATE.x && p.x < PLATE.x + PLATE.w && p.y >= GROUND - 1);
      if (pressed) s.gate = 4; else s.gate = Math.max(0, s.gate - dt);
      const open = s.gate > 0 || s.key || s.players.length === 1;
      for (const p of s.players) {
        const nx = clamp(p.x + p.in.dx * 110 * dt, 10, PW - 10);
        if (open || (nx < GATE_X - 10) === (p.x < GATE_X - 10)) p.x = nx;
        if (Math.abs(p.in.dx) > 0.2) { p.fx = Math.sign(p.in.dx); p.fy = 0; }
        if (p.tap.y && p.ground) p.vy = -330;
        land(s, p, dt);
        if (!s.key && Math.abs(p.x - (LEDGE.x + 50)) < 22 && Math.abs(p.y - 12 - (ledgeY(s) - 16)) < 26) s.key = p.id;
      }
      if (s.key && s.players.every(p => p.x > PW - 30)) K.finish(s, s.players.map(p => p.id), 'Cả nhóm qua cửa!');
      else if (s.t >= 120) K.finish(s, [], 'Hết giờ!');
    },
    bot(s, p) {
      const i = s.players.indexOf(p), n = s.players.length;
      const open = s.gate > 0 || s.key || n === 1;
      const g = x => ({ dx: Math.abs(x - p.x) < 4 ? 0 : clamp((x - p.x) / 20, -1, 1) });
      if (s.key) return g(PW - 15);
      const leftOf = q => q.x < GATE_X - 10;
      if (!open && leftOf(p)) {
        const holder = s.players.find(q => q.x > PLATE.x && q.x < PLATE.x + PLATE.w);
        return holder && holder !== p ? g(GATE_X - 30) : g(PLATE.x + 25);
      }
      if (leftOf(p) && s.players.some(q => q !== p && leftOf(q) && q.x > PLATE.x && q.x < PLATE.x + PLATE.w) && s.gate > 0) return g(GATE_X + 20);
      if (leftOf(p) && i === 0 && s.players.some(q => q !== p && leftOf(q))) return g(PLATE.x + 25); // người đầu tiên giữ nút tới khi mọi người qua hết
      if (leftOf(p)) return g(GATE_X + 20);
      if (n === 1) return { ...g(LEDGE.x + 50), y: K.press(p, 'y', Math.abs(p.x - LEDGE.x - 50) < 30 && p.ground) };
      const right = s.players.filter(q => !leftOf(q));
      const base = right[0];
      if (p === base) return g(LEDGE.x - 14);
      const up = p.y < base.y - 10; // đang ở trên cao (trên đầu bạn hoặc trên bục)
      if (up) return { ...g(LEDGE.x + 50), y: K.press(p, 'y', p.ground) };
      return { ...g(base.x), y: K.press(p, 'y', Math.abs(p.x - base.x) < 20 && p.ground) };
    },
    val: () => '',
    extraHud: s => (s.key ? '🔑 Có chìa khoá! Tất cả ra cửa' : `Cổng ${s.gate > 0 ? `mở ${Math.ceil(s.gate)}s` : 'đóng'} · ⏱ ${K.left(s, 120)}`),
    bg: '#b3e5fc',
    draw(ctx, s, me) {
      rect(ctx, 0, GROUND, PW, PH - GROUND, '#7cb342');
      rect(ctx, PLATE.x, GROUND - 4, PLATE.w, 4, s.gate > 0 ? '#43a047' : '#e53935');
      if (!(s.gate > 0 || s.key || s.players.length === 1)) rect(ctx, GATE_X - 6, GROUND - 110, 12, 110, '#6d4c41');
      const ly = ledgeY(s);
      rect(ctx, LEDGE.x, ly, LEDGE.w, 8, '#8d6e63');
      if (!s.key) text(ctx, '🔑', LEDGE.x + 50, ly - 14, 18);
      rect(ctx, PW - 26, GROUND - 50, 22, 50, s.key ? '#ffca28' : '#5d4037'); text(ctx, '🚪', PW - 15, GROUND - 60, 14);
      for (const p of s.players) K.char(ctx, { ...p, y: p.y - 12, z: 0, fy: 0.2, stun: 0, punch: 0, inv: 0 }, me, 12);
    },
  },
);

export default [safeCrackers, doodleDuel, numberPath, goneFishing, fruitRelay, movingDay, parkClimb];
