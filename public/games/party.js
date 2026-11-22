// Nhóm game phản xạ / trò chơi tiệc: không cần chạy trên sân.
import * as K from './kit.js';
const { rand, randi, pick, clamp, disc, ring, rect, text, line } = K;
const F = 360;

const simple = K.simple;
const colX = (s, i) => (F / s.players.length) * (i + 0.5);
const face = (ctx, p, x, y, me, r = 22) => K.char(ctx, { ...p, x, y, z: 0, fx: 0, fy: 1, stun: 0, punch: 0, inv: 0 }, me, r);
const BTN = { a: '#5ad17a', b: '#ff5a5f', x: '#3fa7ff', y: '#ffc93c' };
const turnOrder = s => s.players.filter(p => p.alive);

// ---------- Cao bồi rút súng ----------
export const cowboys = simple(
  { id: 'cowboys', name: 'Cao Bồi Rút Súng', desc: 'Chỉ được bắn khi chữ BẮN! hiện ra, bấm sớm là phạm luật. Ai được 3 điểm trước thắng', help: 'B: rút súng bắn (chỉ khi có chữ BẮN!)', min: 2, buttons: ['B'] },
  {
    extra: { fault: false },
    init: s => { s.st = 'wait'; s.timer = rand(2, 5); s.since = 0; s.duel = null; },
    update(s, dt) {
      if (s.st === 'wait') {
        for (const p of s.players) if (p.tap.b) p.fault = true;
        if ((s.timer -= dt) <= 0) { s.st = 'fire'; s.since = 0; }
      } else if (s.st === 'fire') {
        s.since += dt;
        const w = s.players.find(p => p.tap.b && !p.fault);
        if (w || s.since > 3 || s.players.every(p => p.fault)) {
          s.duel = w?.id ?? null; if (w) w.score++;
          s.st = 'result'; s.timer = 2;
        }
      } else if ((s.timer -= dt) <= 0) {
        const w = s.players.find(p => p.score >= 3);
        if (w) return K.finish(s, [w.id]);
        for (const p of s.players) p.fault = false;
        s.st = 'wait'; s.timer = rand(2, 5);
      }
    },
    bot(s, p) {
      if (!p.react) p.react = rand(0.22, 0.55);
      if (s.st === 'result') p.react = 0;
      return { b: K.press(p, 'b', (s.st === 'fire' && s.since > p.react) || (s.st === 'wait' && Math.random() < 0.0015)) };
    },
    bg: '#8c5a2b',
    draw(ctx, s, me) {
      rect(ctx, 0, 220, F, 140, '#c79a5b');
      s.players.forEach((p, i) => { face(ctx, p, colX(s, i), 250, me); if (p.fault) text(ctx, 'Phạm luật', colX(s, i), 290, 11, '#ff5a5f'); if (s.duel === p.id) text(ctx, '💥', colX(s, i), 210, 26); });
      if (s.st === 'fire') text(ctx, 'BẮN!', F / 2, 120, 60, '#ff3b3b');
      else if (s.st === 'wait') text(ctx, 'Chờ…', F / 2, 120, 30, '#fff8');
      else text(ctx, s.duel ? `${K.byId(s, s.duel).name} nhanh nhất!` : 'Không ai được điểm', F / 2, 120, 20);
    },
  },
);

// ---------- Cò quay búa ----------
export const bonkRoulette = simple(
  { id: 'bonk', name: 'Cò Quay Búa', desc: 'Lần lượt giữ B để bóp cò, trúng ổ BỐP là bị loại. Người cuối cùng còn tỉnh thắng', help: 'Tới lượt: giữ B tới khi vòng tròn đầy', min: 2, buttons: ['B'] },
  {
    extra: { hold: 0 },
    init: s => { s.turn = 0; s.pos = 0; s.bonk = randi(0, 5); s.tt = 0; s.flash = null; },
    update(s, dt) {
      const order = turnOrder(s);
      const p = order[s.turn % order.length];
      s.tt += dt;
      if (s.flash) { s.flash.t -= dt; if (s.flash.t <= 0) s.flash = null; else return; }
      p.hold = p.in.b ? p.hold + dt : 0;
      if (p.hold >= 1 || s.tt > 6) {
        p.hold = 0; s.tt = 0;
        if (s.pos === s.bonk) { p.alive = false; s.flash = { t: 1.5, bonk: true, id: p.id }; s.pos = 0; s.bonk = randi(0, 5); }
        else { s.pos++; s.flash = { t: 0.8, bonk: false, id: p.id }; s.turn++; }
        if (!p.alive) s.turn = s.turn % Math.max(1, order.length - 1);
        K.lastStanding(s, 999);
      }
    },
    bot(s, p) {
      const order = turnOrder(s);
      if (order[s.turn % order.length] !== p) { p.wait = rand(0.5, 2); return {}; }
      return { b: s.tt > p.wait };
    },
    val: p => (p.alive ? '' : '✖'),
    draw(ctx, s, me) {
      const order = turnOrder(s), cur = order[s.turn % order.length];
      s.players.forEach((p, i) => {
        face(ctx, p, colX(s, i), 270, me);
        if (p === cur) { ring(ctx, colX(s, i), 270, 30, '#fff', 2); ctx.beginPath(); ctx.arc(colX(s, i), 270, 34, -Math.PI / 2, -Math.PI / 2 + K.TAU * p.hold); ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 5; ctx.stroke(); }
      });
      for (let k = 0; k < 6; k++) { const a = (k / 6) * K.TAU - Math.PI / 2; disc(ctx, F / 2 + Math.cos(a) * 50, 120 + Math.sin(a) * 50, 14, k < s.pos ? '#555' : '#c9c9c9'); }
      text(ctx, `Còn ${6 - s.pos} ổ`, F / 2, 120, 14);
      if (s.flash) text(ctx, s.flash.bonk ? `BỐP! ${K.byId(s, s.flash.id).name} bị loại` : 'Cạch… an toàn', F / 2, 205, 18, s.flash.bonk ? '#ff5a5f' : '#5ad17a');
      else if (cur) text(ctx, `Lượt của ${cur.name}`, F / 2, 205, 16);
    },
  },
);

// ---------- Bơm bóng bay ----------
const newBalloon = p => { p.air = 0; p.limit = rand(6, 20); };
export const balloonPump = simple(
  { id: 'balloon', name: 'Bơm Bóng Bay', desc: 'Bơm bóng thật to rồi buộc lại trước khi nổ, tổng hơi nhiều nhất thắng', help: 'B: bơm · A: buộc bóng lại để tính điểm', buttons: ['A', 'B'] },
  {
    init: s => { for (const p of s.players) { newBalloon(p); p.pop = 0; } },
    update(s, dt) {
      for (const p of s.players) {
        p.pop = Math.max(0, p.pop - dt);
        if (p.tap.b) { p.air += rand(0.8, 1.2); if (p.air > p.limit) { newBalloon(p); p.pop = 0.8; p.bt = 0; } }
        if (p.tap.a && p.air > 0) { p.score += Math.round(p.air * 10); newBalloon(p); p.bt = 0; }
      }
      K.timeUp(s, 40, p => p.score);
    },
    bot(s, p) {
      if (!p.bt) p.bt = rand(4, 12);
      return p.air >= p.bt ? { a: K.press(p, 'a', true) } : { b: K.press(p, 'b', Math.random() < 0.5) };
    },
    extraHud: s => `⏱ ${K.left(s, 40)}`,
    draw(ctx, s, me) {
      s.players.forEach((p, i) => {
        const x = colX(s, i), r = 12 + p.air * 4;
        if (p.pop) text(ctx, 'BÙM!', x, 150, 22, '#ff5a5f');
        else { line(ctx, x, 150 + r, x, 270, '#fff8', 1); disc(ctx, x, 150, r, p.color); disc(ctx, x - r * 0.3, 150 - r * 0.3, r * 0.2, '#fff6'); }
        face(ctx, p, x, 290, me, 16);
      });
    },
  },
);

// ---------- Chuyền bóng nổ ----------
const newPop = s => { s.air = 0; s.limit = randi(5, 22); s.pumps = 0; s.tt = 0; };
export const passThePop = simple(
  { id: 'passpop', name: 'Chuyền Bóng Nổ', desc: 'Bơm ít nhất 2 lần rồi chuyền đi, ai làm bóng nổ là bị loại', help: 'B: bơm · A: chuyền (đủ 2 lần bơm) · cần trái/phải: chọn hướng chuyền', min: 2, buttons: ['A', 'B'] },
  {
    init: s => { s.turn = randi(0, s.players.length - 1); newPop(s); s.flash = 0; },
    update(s, dt) {
      const order = turnOrder(s), p = order[s.turn % order.length];
      s.flash = Math.max(0, s.flash - dt);
      s.tt += dt;
      const pump = p.tap.b || (s.tt > 5 && (s.tt = 4));
      if (pump) {
        s.air++; s.pumps++;
        if (s.air >= s.limit) { p.alive = false; s.flash = 1.2; s.popped = p.id; s.turn = s.turn % Math.max(1, order.length - 1); newPop(s); K.lastStanding(s, 999); return; }
      }
      if (p.tap.a && s.pumps >= 2) { s.turn = (s.turn + (p.in.dx < -0.5 ? order.length - 1 : 1)) % order.length; s.pumps = 0; s.tt = 0; }
    },
    bot(s, p) {
      const order = turnOrder(s);
      if (order[s.turn % order.length] !== p) { p.want = randi(2, 4); return {}; }
      return s.pumps >= p.want ? { a: K.press(p, 'a', true) } : { b: K.press(p, 'b', Math.random() < 0.3) };
    },
    val: p => (p.alive ? '' : '✖'),
    draw(ctx, s, me) {
      const order = turnOrder(s), cur = order[s.turn % order.length];
      s.players.forEach((p, i) => { face(ctx, p, colX(s, i), 290, me, 18); if (p === cur) text(ctx, '▲', colX(s, i), 320, 14); });
      if (s.flash) text(ctx, `BÙM! ${K.byId(s, s.popped).name} bị loại`, F / 2, 140, 20, '#ff5a5f');
      else { const r = 20 + s.air * 4; disc(ctx, F / 2, 140, r, cur?.color ?? '#fff'); text(ctx, `${s.pumps}/2`, F / 2, 140, 14, '#222'); }
    },
  },
);

// ---------- Chia hay cướp ----------
export const splitSteal = simple(
  { id: 'splitsteal', name: 'Chia Hay Cướp', desc: 'Bàn bạc rồi bí mật chọn. Tất cả chia thì chia đều, một người cướp thì người đó lấy hết, nhiều người cướp thì mất trắng', help: 'X: chia · B: cướp (đổi ý được tới hết giờ)', min: 2, buttons: ['X', 'B'] },
  {
    init: s => { s.sub = 0; s.st = 'pick'; s.timer = 12; s.pot = randi(1, 10) * 100; for (const p of s.players) p.pick = null; },
    update(s, dt) {
      s.timer -= dt;
      if (s.st === 'pick') {
        for (const p of s.players) { if (p.tap.x) p.pick = 'chia'; if (p.tap.b) p.pick = 'cướp'; }
        if (s.timer <= 0) {
          const st = s.players.filter(p => p.pick === 'cướp');
          if (!st.length) for (const p of s.players) p.score += Math.floor(s.pot / s.players.length);
          else if (st.length === 1) st[0].score += s.pot;
          s.st = 'show'; s.timer = 4;
        }
      } else if (s.timer <= 0) {
        if (++s.sub >= 5) return K.finish(s, K.top(s.players, p => p.score));
        s.st = 'pick'; s.timer = 12; s.pot = randi(1, 10) * 100;
        for (const p of s.players) p.pick = null;
      }
    },
    bot(s, p) {
      if (s.st !== 'pick' || p.pick || s.timer > 8) return {};
      return Math.random() < 0.3 ? { b: K.press(p, 'b', true) } : { x: K.press(p, 'x', true) };
    },
    val: p => `${p.score}đ`,
    extraHud: s => `Lượt ${s.sub + 1}/5`,
    draw(ctx, s, me) {
      text(ctx, `💰 ${s.pot}đ`, F / 2, 90, 34, '#ffd166');
      text(ctx, s.st === 'pick' ? `Chọn đi! ${Math.ceil(s.timer)}s` : 'Kết quả', F / 2, 140, 18);
      s.players.forEach((p, i) => {
        face(ctx, p, colX(s, i), 230, me);
        const shown = s.st === 'show' || p.id === me;
        text(ctx, shown ? p.pick ?? '—' : p.pick ? '✔' : '…', colX(s, i), 275, 15, p.pick === 'cướp' && shown ? '#ff5a5f' : '#5ad17a');
      });
    },
  },
);

// ---------- Chuỗi nhớ ----------
const KEYS = ['a', 'b', 'x', 'y'];
export const memoryChain = simple(
  { id: 'memory', name: 'Chuỗi Nhớ', desc: 'Bấm lại đúng chuỗi nút từ đầu rồi thêm một nút mới, sai là bị loại', help: 'A, B, X, Y: bấm lại chuỗi rồi thêm một nút', min: 2, buttons: ['A', 'B', 'X', 'Y'] },
  {
    init: s => { s.chain = []; s.turn = 0; s.idx = 0; s.tt = 0; s.last = null; s.flash = 0; s.out = null; },
    update(s, dt) {
      const order = turnOrder(s), p = order[s.turn % order.length];
      s.tt += dt; s.flash = Math.max(0, s.flash - dt);
      const k = KEYS.find(k => p.tap[k]);
      const fail = () => { p.alive = false; s.out = p.id; s.flash = 1.5; s.idx = 0; s.tt = 0; s.turn = s.turn % Math.max(1, order.length - 1); K.lastStanding(s, 999); };
      if (!k) { if (s.tt > 6) fail(); return; }
      s.last = { k, t: 0.4 }; s.tt = 0;
      if (s.idx < s.chain.length) { if (s.chain[s.idx] !== k) return fail(); s.idx++; }
      else { s.chain.push(k); s.idx = 0; s.turn++; }
    },
    bot(s, p) {
      const order = turnOrder(s);
      if (order[s.turn % order.length] !== p || s.tt < 0.5) return {};
      const right = s.idx < s.chain.length ? s.chain[s.idx] : pick(KEYS);
      const k = Math.random() < 0.99 - s.chain.length * 0.012 ? right : pick(KEYS); // chuỗi càng dài máy càng dễ quên
      return { [k]: K.press(p, k, true) };
    },
    val: p => (p.alive ? '' : '✖'),
    extraHud: s => `Chuỗi dài ${s.chain.length}`,
    draw(ctx, s, me) {
      const order = turnOrder(s), cur = order[s.turn % order.length];
      s.players.forEach((p, i) => { face(ctx, p, colX(s, i), 290, me, 18); if (p === cur) text(ctx, '▲', colX(s, i), 320, 14); });
      if (s.flash && s.out) text(ctx, `${K.byId(s, s.out).name} bấm sai!`, F / 2, 80, 20, '#ff5a5f');
      else if (cur) text(ctx, `${cur.name}: ${s.idx < s.chain.length ? `nút thứ ${s.idx + 1}` : 'thêm nút mới!'}`, F / 2, 80, 16);
      if (s.last && s.tt < 0.4) { disc(ctx, F / 2, 170, 44, BTN[s.last.k]); text(ctx, s.last.k.toUpperCase(), F / 2, 170, 34); }
    },
  },
);

// ---------- Đếm thú ----------
const CRIT = [['🐸', 'ếch'], ['🐤', 'gà con'], ['🐟', 'cá']];
const newCount = s => {
  s.crit = []; s.ask = randi(0, 2);
  const n = randi(12, 22);
  for (let k = 0; k < n; k++) { const d = pick([1, -1]); s.crit.push({ c: randi(0, 2), x: d > 0 ? rand(-400, -10) : rand(F + 10, F + 400), y: rand(40, 200), vx: d * rand(80, 130) }); }
  s.answer = s.crit.filter(c => c.c === s.ask).length; s.st = 'show'; s.timer = 6.5;
  for (const p of s.players) p.guess = 0;
};
export const countCritters = simple(
  { id: 'count', name: 'Đếm Thú', desc: 'Đếm số con vật được hỏi khi chúng chạy qua, đoán đúng được 3 điểm, lệch 1 được 1 điểm', help: 'Y: +1 · A: -1 vào số đoán', buttons: ['A', 'Y'] },
  {
    init: s => { s.sub = 0; newCount(s); },
    update(s, dt) {
      s.timer -= dt;
      for (const c of s.crit) c.x += c.vx * dt;
      if (s.st !== 'reveal') for (const p of s.players) { if (p.tap.y) p.guess++; if (p.tap.a) p.guess = Math.max(0, p.guess - 1); }
      if (s.st === 'show' && s.timer <= 0) { s.st = 'answer'; s.timer = 4; }
      else if (s.st === 'answer' && s.timer <= 0) {
        for (const p of s.players) p.score += p.guess === s.answer ? 3 : Math.abs(p.guess - s.answer) === 1 ? 1 : 0;
        s.st = 'reveal'; s.timer = 3;
      } else if (s.st === 'reveal' && s.timer <= 0) { if (++s.sub >= 5) return K.finish(s, K.top(s.players, p => p.score)); newCount(s); }
    },
    bot(s, p) {
      if (s.st === 'show') p.target = Math.max(0, s.answer + pick([0, 0, 0, 1, -1, 2]));
      if (s.st !== 'answer' || p.guess === p.target) return {};
      return p.guess < p.target ? { y: K.press(p, 'y', true) } : { a: K.press(p, 'a', true) };
    },
    extraHud: s => `Lượt ${s.sub + 1}/5`,
    draw(ctx, s, me) {
      rect(ctx, 0, 30, F, 190, '#2e5e3a');
      text(ctx, `Có bao nhiêu ${CRIT[s.ask][0]} ${CRIT[s.ask][1]}?`, F / 2, 14, 16);
      if (s.st === 'show') for (const c of s.crit) text(ctx, CRIT[c.c][0], c.x, c.y + 20, 22);
      else text(ctx, s.st === 'reveal' ? `Đáp án: ${s.answer}` : `Trả lời! ${Math.ceil(s.timer)}s`, F / 2, 125, 26);
      s.players.forEach((p, i) => { face(ctx, p, colX(s, i), 270, me, 18); text(ctx, s.st === 'show' && p.id !== me ? '?' : `${p.guess}`, colX(s, i), 315, 20); });
    },
  },
);

// ---------- Bắn bia ----------
const LANE_X = [70, 180, 290], SHOOT = ['x', 'y', 'b'];
export const targetPractice = simple(
  { id: 'targets', name: 'Bắn Bia', desc: 'Bia hiện lên ở 3 cột, bắn càng sớm càng nhiều điểm, đừng bắn trúng bom', help: 'X: cột trái · Y: cột giữa · B: cột phải', buttons: ['X', 'Y', 'B'] },
  {
    extra: { cd: 0 },
    init: s => { s.tg = [null, null, null]; s.next = 0.5; s.fx = []; },
    update(s, dt) {
      if ((s.next -= dt) <= 0) { const i = randi(0, 2); if (!s.tg[i]) s.tg[i] = { bomb: Math.random() < 0.22, age: 0 }; s.next = rand(0.3, 0.9); }
      s.tg.forEach((t, i) => { if (t && (t.age += dt) > 1.6) s.tg[i] = null; });
      for (const p of s.players) {
        p.cd -= dt;
        SHOOT.forEach((k, i) => {
          if (!p.tap[k] || p.cd > 0) return;
          p.cd = 0.25;
          const t = s.tg[i];
          if (!t) return;
          const pts = t.bomb ? -2 : t.age < 0.5 ? 3 : t.age < 1 ? 2 : 1;
          p.score += pts; s.tg[i] = null; s.fx.push({ x: LANE_X[i], pts, t: 0.6, c: p.color });
        });
      }
      for (const f of s.fx) f.t -= dt;
      s.fx = s.fx.filter(f => f.t > 0);
      K.timeUp(s, 40, p => p.score);
    },
    bot(s, p) {
      const i = s.tg.findIndex(t => t && !t.bomb && t.age > rand(0.25, 0.8));
      const k = i >= 0 ? SHOOT[i] : null;
      return k ? { [k]: K.press(p, k, true) } : {};
    },
    extraHud: s => `⏱ ${K.left(s, 40)}`,
    draw(ctx, s, me) {
      rect(ctx, 0, 60, F, 200, '#6d4c41');
      s.tg.forEach((t, i) => {
        text(ctx, SHOOT[i].toUpperCase(), LANE_X[i], 245, 16, BTN[SHOOT[i]]);
        if (!t) return;
        if (t.bomb) text(ctx, '💣', LANE_X[i], 150, 46);
        else { for (const [r, c] of [[38, '#fff'], [28, '#e63946'], [18, '#fff'], [8, '#e63946']]) disc(ctx, LANE_X[i], 150, r, c); }
      });
      for (const f of s.fx) text(ctx, f.pts > 0 ? `+${f.pts}` : `${f.pts}`, f.x, 90 - (0.6 - f.t) * 40, 18, f.c);
      s.players.forEach((p, i) => face(ctx, p, colX(s, i), 310, me, 16));
    },
  },
);

// ---------- Bóng chày ----------
const BAT = 280;
const pitch = p => { p.ball = { y: 40, sp: rand(180, 320), done: false }; p.res = null; };
export const baseball = simple(
  { id: 'baseball', name: 'Bóng Chày', desc: 'Canh lúc bóng chạm vạch để vung gậy, càng chuẩn càng nhiều điểm. 10 quả', help: 'B: vung gậy khi bóng chạm vạch', buttons: ['B'] },
  {
    init: s => { s.n = 1; s.timer = 0; for (const p of s.players) pitch(p); },
    update(s, dt) {
      for (const p of s.players) {
        const b = p.ball;
        if (!b.done) {
          b.y += b.sp * dt;
          if (p.tap.b) { const e = Math.abs(b.y - BAT); const pts = e < 6 ? 3 : e < 14 ? 2 : e < 24 ? 1 : 0; p.score += pts; p.res = ['Trượt!', 'Chạm', 'Đẹp!', 'HOME RUN!'][pts]; b.done = true; }
          else if (b.y > BAT + 30) { p.res = 'Trượt!'; b.done = true; }
        }
      }
      if (s.players.every(p => p.ball.done)) {
        if ((s.timer += dt) > 1.2) {
          if (++s.n > 10) return K.finish(s, K.top(s.players, p => p.score));
          s.timer = 0; for (const p of s.players) pitch(p);
        }
      }
    },
    bot(s, p) { if (p.ball.y < 60) p.err = rand(-22, 22); return { b: K.press(p, 'b', !p.ball.done && p.ball.y >= BAT + p.err) }; },
    extraHud: s => `Quả ${Math.min(10, s.n)}/10`,
    draw(ctx, s, me) {
      rect(ctx, 0, 30, F, 330, '#3a7d44');
      line(ctx, 0, BAT, F, BAT, '#fff', 2);
      s.players.forEach((p, i) => {
        const x = colX(s, i);
        if (!p.ball.done) disc(ctx, x, p.ball.y, 7, '#fff');
        if (p.res) text(ctx, p.res, x, 200, 13, '#ffd166');
        face(ctx, p, x, 320, me, 16);
      });
    },
  },
);

// ---------- Xếp hộp ----------
const BW = 50;
export const boxStack = simple(
  { id: 'boxstack', name: 'Xếp Hộp', desc: 'Canh lúc thả hộp cho chồng lên nhau, ai chồng đủ 10 hộp trước thắng', help: 'B: thả hộp', buttons: ['B'] },
  {
    init: s => { for (const p of s.players) { p.stack = []; p.box = { t: rand(0, 6), drop: null }; p.miss = 0; } },
    update(s, dt) {
      const cw = F / s.players.length;
      s.players.forEach((p, i) => {
        const cx = colX(s, i), b = p.box;
        p.miss = Math.max(0, p.miss - dt);
        if (b.drop === null) {
          b.t += dt * (1.6 + p.stack.length * 0.15);
          b.x = cx + Math.sin(b.t) * (cw / 2 - BW / 2 - 4);
          if (p.tap.b) b.drop = 60;
        } else {
          b.drop += 400 * dt;
          const topY = 340 - p.stack.length * 22;
          if (b.drop >= topY - 22) {
            const under = p.stack.length ? p.stack[p.stack.length - 1] : cx;
            if (Math.abs(b.x - under) < BW * 0.6) p.stack.push(b.x); else p.miss = 0.8;
            p.box = { t: rand(0, 6), drop: null };
            if (p.stack.length >= 10) K.finish(s, [p.id]);
          }
        }
        p.score = p.stack.length;
      });
    },
    bot(s, p) {
      const i = s.players.indexOf(p), under = p.stack.length ? p.stack[p.stack.length - 1] : colX(s, i);
      return { b: K.press(p, 'b', p.box.drop === null && Math.abs(p.box.x - under) < rand(3, 18) && Math.random() < 0.4) };
    },
    val: p => `${p.score}/10`,
    draw(ctx, s, me) {
      const scroll = y => y + Math.max(0, ...s.players.map(p => p.stack.length - 8)) * 22;
      s.players.forEach((p, i) => {
        const cx = colX(s, i);
        p.stack.forEach((x, k) => rect(ctx, x - BW / 2, scroll(340 - (k + 1) * 22), BW, 21, p.color));
        const b = p.box;
        if (b.x !== undefined) rect(ctx, b.x - BW / 2, scroll(b.drop ?? 60) - 22, BW, 21, p.color + 'aa');
        if (p.miss) text(ctx, 'Trượt!', cx, 120, 14, '#ff5a5f');
        text(ctx, p.name, cx, 352, 10, p.id === me ? '#fff' : '#aaa');
      });
    },
  },
);

// ---------- Kéo co ----------
const team = (s, p) => s.players.indexOf(p) % 2;
export const tugOfWar = simple(
  { id: 'tug', name: 'Kéo Co', desc: 'Cả đội bấm B thật nhanh, kéo nút dây qua vạch bên mình là thắng', help: 'Bấm liên tục B để kéo', min: 2, buttons: ['B'] },
  {
    init: s => { s.rope = 0; },
    update(s, dt) {
      const n = [0, 0], pull = [0, 0];
      for (const p of s.players) { n[team(s, p)]++; if (p.tap.b) pull[team(s, p)]++; }
      s.rope += ((pull[1] / (n[1] || 1)) - (pull[0] / (n[0] || 1))) * 3.2;
      if (Math.abs(s.rope) >= 100 || s.t >= 30) {
        const win = Math.abs(s.rope) < 1 ? null : s.rope > 0 ? 1 : 0;
        K.finish(s, win === null ? [] : s.players.filter(p => team(s, p) === win).map(p => p.id), win === null ? 'Hòa!' : `Đội ${win ? 'Phải' : 'Trái'} thắng!`);
      }
    },
    bot(s, p) { return { b: K.press(p, 'b', Math.random() < 0.38) }; },
    val: () => '',
    extraHud: s => `⏱ ${K.left(s, 30)}`,
    draw(ctx, s, me) {
      const knot = F / 2 + s.rope * 1.4;
      rect(ctx, 0, 230, F, 130, '#7cb342');
      line(ctx, F / 2 - 140, 120, F / 2 - 140, 200, '#fff', 3); line(ctx, F / 2 + 140, 120, F / 2 + 140, 200, '#fff', 3);
      line(ctx, 10, 160, F - 10, 160, '#c8a165', 6);
      disc(ctx, knot, 160, 9, '#e63946');
      let l = 0, r = 0;
      for (const p of s.players) {
        const right = team(s, p) === 1, k = right ? r++ : l++;
        const x = knot + (right ? 1 : -1) * (40 + k * 40);
        face(ctx, p, x, 160, me, 15);
      }
      text(ctx, 'Đội Trái', 50, 100, 12); text(ctx, 'Đội Phải', F - 50, 100, 12);
    },
  },
);

// ---------- Bầu cua ----------
const ANIMALS = [['🎃', 'Bầu'], ['🦀', 'Cua'], ['🦐', 'Tôm'], ['🐟', 'Cá'], ['🐓', 'Gà'], ['🦌', 'Nai']];
const cell = i => ({ x: 70 + (i % 3) * 110, y: 90 + Math.floor(i / 3) * 100 });
export const bauCua = simple(
  { id: 'baucua', name: 'Bầu Cua', desc: 'Đặt cược vào con vật, gieo 3 xúc xắc. Trúng mấy mặt ăn bấy nhiêu lần. Sau 5 lượt ai nhiều tiền nhất thắng', help: 'Cần: chọn con · Y: đặt 100đ · A: rút lại', buttons: ['A', 'Y'] },
  {
    init: s => { s.sub = 0; s.st = 'bet'; s.timer = 12; s.dice = [0, 1, 2]; for (const p of s.players) { p.score = 1000; p.bets = [0, 0, 0, 0, 0, 0]; p.sel = 0; p.mv = false; } },
    update(s, dt) {
      s.timer -= dt;
      if (s.st === 'bet') {
        for (const p of s.players) {
          const { dx, dy } = p.in, want = Math.abs(dx) > 0.6 || Math.abs(dy) > 0.6;
          if (want && !p.mv) {
            const c = p.sel % 3, r = Math.floor(p.sel / 3);
            if (Math.abs(dx) > Math.abs(dy)) p.sel = r * 3 + clamp(c + Math.sign(dx), 0, 2); else p.sel = clamp(r + Math.sign(dy), 0, 1) * 3 + c;
          }
          p.mv = want;
          if (p.tap.y && p.score >= 100) { p.score -= 100; p.bets[p.sel] += 100; }
          if (p.tap.a && p.bets[p.sel] > 0) { p.score += 100; p.bets[p.sel] -= 100; }
        }
        if (s.timer <= 0) { s.st = 'roll'; s.timer = 2; }
      } else if (s.st === 'roll') {
        s.dice = [randi(0, 5), randi(0, 5), randi(0, 5)];
        if (s.timer <= 0) {
          for (const p of s.players) { p.bets.forEach((b, i) => { const hit = s.dice.filter(d => d === i).length; if (hit) p.score += b + b * hit; }); p.bets = [0, 0, 0, 0, 0, 0]; }
          s.st = 'pay'; s.timer = 3;
        }
      } else if (s.timer <= 0) {
        if (++s.sub >= 5) return K.finish(s, K.top(s.players, p => p.score));
        s.st = 'bet'; s.timer = 12;
      }
    },
    bot(s, p) {
      if (s.st !== 'bet') return {};
      if (p.goal === undefined || s.timer > 11.5) { p.goal = randi(0, 5); p.chips = randi(1, 3); }
      if (p.sel !== p.goal) { const c = p.goal % 3 - p.sel % 3, r = Math.floor(p.goal / 3) - Math.floor(p.sel / 3); return K.press(p, 'mv', true) ? (c ? { dx: Math.sign(c) } : { dy: Math.sign(r) }) : {}; }
      return { y: K.press(p, 'y', p.bets[p.goal] < p.chips * 100 && p.score >= 100) };
    },
    val: p => `${p.score}đ`,
    extraHud: s => `Lượt ${s.sub + 1}/5 · ${s.st === 'bet' ? `Đặt cược ${Math.ceil(s.timer)}s` : 'Gieo xúc xắc'}`,
    draw(ctx, s, me) {
      const mine = K.byId(s, me);
      ANIMALS.forEach(([e, name], i) => {
        const { x, y } = cell(i);
        rect(ctx, x - 50, y - 42, 100, 86, '#8d1c1c');
        if (s.st !== 'bet' && s.dice.includes(i)) ring(ctx, x, y, 40, '#ffd166', 3);
        text(ctx, e, x, y - 8, 34); text(ctx, name, x, y + 26, 11);
        s.players.forEach((p, k) => { if (p.bets[i]) text(ctx, `${p.bets[i]}`, x - 36 + k * 24, y - 32, 9, p.color); });
        if (mine?.sel === i && s.st === 'bet') ring(ctx, x, y, 46, '#fff', 2);
      });
      s.dice.forEach((d, k) => { rect(ctx, 115 + k * 50, 300, 40, 40, '#fff'); text(ctx, ANIMALS[d][0], 135 + k * 50, 320, 26); });
    },
  },
);

// ---------- Phi tiêu xoay ----------
const BX = F / 2, BY = 130, BR = 90;
const norm = a => ((a % K.TAU) + K.TAU) % K.TAU;
export const spinDarts = simple(
  { id: 'darts', name: 'Phi Tiêu Xoay', desc: 'Phóng phi tiêu vào bảng xoay, cắm trúng phi tiêu đã có thì phi tiêu mình gãy', help: 'B: phóng phi tiêu', buttons: ['B'] },
  {
    extra: { cd: 0 },
    init: s => { s.ang = 0; s.spd = 1.5; s.chg = 3; s.darts = []; s.fly = []; s.broke = []; },
    update(s, dt) {
      if ((s.chg -= dt) <= 0) { s.spd = pick([1, -1]) * rand(1, 3); s.chg = rand(2, 4); }
      s.ang += s.spd * dt;
      for (const p of s.players) { p.cd -= dt; if (p.tap.b && p.cd <= 0) { p.cd = 0.7; s.fly.push({ o: p.id, y: 340, x: BX + (s.players.indexOf(p) - (s.players.length - 1) / 2) * 6 }); } }
      for (const f of s.fly) {
        f.y -= 700 * dt;
        if (f.y <= BY + BR) {
          f.done = true;
          const a = norm(Math.PI / 2 - s.ang);
          const p = K.byId(s, f.o);
          if (s.darts.some(d => Math.abs(norm(d.a - a + Math.PI) - Math.PI) < 0.16)) s.broke.push({ t: 0.6, c: p.color });
          else { s.darts.push({ a, o: f.o }); p.score++; }
        }
      }
      s.fly = s.fly.filter(f => !f.done);
      for (const b of s.broke) b.t -= dt;
      s.broke = s.broke.filter(b => b.t > 0);
      K.timeUp(s, 45, p => p.score);
    },
    bot(s, p) {
      const a = norm(Math.PI / 2 - s.ang - s.spd * 0.33);
      const free = !s.darts.some(d => Math.abs(norm(d.a - a + Math.PI) - Math.PI) < 0.3);
      return { b: K.press(p, 'b', free && Math.random() < 0.15) };
    },
    extraHud: s => `⏱ ${K.left(s, 45)}`,
    draw(ctx, s, me) {
      disc(ctx, BX, BY, BR, '#d9b382'); ring(ctx, BX, BY, BR, '#6d4c41', 5); ring(ctx, BX, BY, 50, '#6d4c4155', 2);
      for (const d of s.darts) { const a = d.a + s.ang, x = BX + Math.cos(a) * BR, y = BY + Math.sin(a) * BR; line(ctx, x, y, BX + Math.cos(a) * (BR + 22), BY + Math.sin(a) * (BR + 22), K.byId(s, d.o).color, 4); }
      for (const f of s.fly) line(ctx, f.x, f.y, f.x, f.y + 22, K.byId(s, f.o).color, 4);
      for (const b of s.broke) text(ctx, 'Gãy!', BX, BY + BR + 40, 16, b.c);
      s.players.forEach((p, i) => face(ctx, p, colX(s, i), 330, me, 14));
    },
  },
);

// ---------- Cổng toán / Cổng màu ----------
const GLANE = [60, 180, 300], GATE_Y = 300;
function gates(meta, gen) {
  return K.make(
    { buttons: [], ...meta },
    {
      jump: false, speed: 170,
      bounds: [14, GATE_Y, F - 14, GATE_Y],
      pos: (i, n) => ({ x: F / 2 + (i - (n - 1) / 2) * 30, y: GATE_Y }),
      init: s => { s.q = gen(); s.gy = 60; s.n = 1; s.res = 0; },
      update(s, dt, a) {
        s.res = Math.max(0, s.res - dt);
        s.gy += (60 + s.n * 6) * dt;
        if (s.gy >= GATE_Y) {
          for (const p of a) { const lane = GLANE.reduce((b, x, i) => (Math.abs(x - p.x) < Math.abs(GLANE[b] - p.x) ? i : b), 0); if (lane !== s.q.right) K.hurt(p, 0.1); }
          s.res = 1; s.last = s.q.right; s.q = gen(); s.gy = 60; s.n++;
        }
      },
      end: s => { K.lastStanding(s, 999); if (s.n > 15) K.finish(s, K.top(K.alive(s), p => p.lives)); },
      bot(s, p) {
        if (p.qn !== s.n) { p.qn = s.n; p.lane = Math.random() < 0.85 ? s.q.right : randi(0, 2); }
        return s.gy > 120 ? { dx: clamp((GLANE[p.lane] - p.x) / 20, -1, 1), dy: 0 } : {};
      },
      floor(ctx, s) {
        rect(ctx, 0, 0, F, F, '#283593');
        rect(ctx, 20, 8, F - 40, 40, '#fff');
        gen.draw(ctx, s.q);
        GLANE.forEach((x, i) => {
          rect(ctx, x - 50, s.gy - 18, 100, 36, s.q.gateColor?.[i] ?? '#455a64');
          text(ctx, s.q.labels[i], x, s.gy, 18, s.q.gateText?.[i] ?? '#fff');
          if (s.res && s.last === i) ring(ctx, x, GATE_Y, 40, '#5ad17a', 3);
        });
      },
      extraHud: s => `Câu ${Math.min(15, s.n)}/15`,
    },
  );
}
const mathGen = () => {
  const op = pick(['+', '-', '×']), a = randi(2, 12), b = randi(2, op === '×' ? 9 : 12);
  const v = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const opts = new Set([v]);
  while (opts.size < 3) opts.add(v + pick([-3, -2, -1, 1, 2, 3, 10, -10]));
  const labels = K.shuffle([...opts]).map(String);
  return { text: `${a} ${op} ${b} = ?`, labels, right: labels.indexOf(String(v)) };
};
mathGen.draw = (ctx, q) => text(ctx, q.text, F / 2, 28, 22, '#222');
export const mathGates = gates({ id: 'mathgates', name: 'Cổng Toán', desc: 'Chạy vào cổng có đáp án đúng trước khi cổng ập tới, sai mất 1 mạng', help: 'Cần trái/phải: chọn cổng' }, mathGen);

const COLS = [['ĐỎ', '#e53935'], ['XANH', '#1e88e5'], ['VÀNG', '#fdd835'], ['LỤC', '#43a047'], ['TÍM', '#8e24aa']];
const colorGen = () => {
  const [bg, word] = K.shuffle([...COLS]);
  const opts = K.shuffle([bg, word, pick(COLS.filter(c => c !== bg && c !== word))]);
  return { bg: bg[1], word: word[0], labels: opts.map(c => c[0]), gateColor: opts.map(() => '#455a64'), right: opts.indexOf(bg) };
};
colorGen.draw = (ctx, q) => { rect(ctx, 20, 8, F - 40, 40, q.bg); text(ctx, q.word, F / 2, 28, 24, '#fff'); };
export const colorGates = gates({ id: 'colorgates', name: 'Cổng Màu', desc: 'Chạy vào cổng ghi đúng MÀU NỀN của ô trên cùng, đừng đọc theo chữ', help: 'Cần trái/phải: chọn cổng' }, colorGen);

export default [cowboys, bonkRoulette, balloonPump, passThePop, splitSteal, memoryChain, countCritters, targetPractice, baseball, boxStack, tugOfWar, bauCua, spinDarts, mathGates, colorGates];
