// Kiểm tra: (1) luật Sumo, (2) mọi game chạy 2 phút với toàn máy chơi, đủ số người, không lỗi và có kết thúc ván.
import assert from 'node:assert';
import * as sumo from './public/games/sumo.js';
import { games } from './public/games/index.js';

const s = sumo.init([{ id: 1, name: 'A', color: '#f00' }, { id: 2, name: 'B', color: '#00f' }]);
for (let i = 0; i < 900 && s.phase !== 'over'; i++) sumo.step(s, { 1: { dx: 0, dy: 1, b: i % 2 === 0 } }, 1 / 30);
assert.equal(s.winner, 1);

// canvas giả: gọi gì cũng được
const ctx = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 0 : ctx), apply: () => ctx, set: () => true });
const COLORS = ['#ff5a5f', '#3fa7ff', '#ffc93c', '#5ad17a'];
let bad = 0;
for (const g of Object.values(games)) {
  for (const n of new Set([g.meta.min, g.meta.max])) {
    try {
      const st = g.init(Array.from({ length: n }, (_, i) => ({ id: i + 1, name: 'P' + i, color: COLORS[i] })));
      let overs = 0, was = st.phase;
      for (let t = 0; t < 30 * 200; t++) {
        const inputs = {};
        for (const p of st.players) inputs[p.id] = g.bot(st, p.id);
        g.step(st, inputs, 1 / 30);
        if (st.phase === 'over' && was !== 'over') overs++;
        was = st.phase;
        if (t % 15 === 0) g.render(ctx, st, 390, 480, 1);
      }
      JSON.stringify(st); // state phải gửi được qua mạng
      if (!overs && !g.meta.endless) { bad++; console.log(`✖ ${g.meta.id} (${n} người): 200 giây không kết thúc ván nào`); }
    } catch (e) { bad++; console.log(`✖ ${g.meta.id} (${n} người):`, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
}
console.log(bad ? `${bad} lỗi` : `OK, ${Object.keys(games).length} game`);
process.exit(bad ? 1 : 0);
