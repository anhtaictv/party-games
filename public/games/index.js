// Mỗi game là một module: meta, init, step, bot, render. Thêm game mới: import rồi thêm vào danh sách.
import * as sumo from './sumo.js';
import dodge from './dodge.js';
import arena from './arena.js';
import field from './field.js';
import party from './party.js';
import runner from './runner.js';
import versus from './versus.js';
import bombs from './bombs.js';
import blocks from './blocks.js';
import misc from './misc.js';
import roles from './roles.js';
import special from './special.js';
import extra from './extra.js';
import folk from './folk.js';
import sport from './sport.js';
import eight from './eight.js';
import fresh from './fresh.js';
import more from './more.js';
import tag from './tag.js';
import fun from './fun.js';

const list = [sumo, ...dodge, ...arena, ...field, ...party, ...runner, ...versus, ...bombs, ...blocks, ...misc, ...roles, ...special, ...extra, ...folk, ...sport, ...eight, ...fresh, ...more, ...tag, ...fun];
// game sân chung chơi được tới 8 người (game có làn/khu riêng cho từng người giữ tối đa 4)
const EIGHT = 'floors laser cannonball lights cannons mortar tiles ringfire bulletrain passbomb snowball redlight holewall cashgrab mathgates colorgates flappy kart skyshooter skydodge typing soccer ducks realone moving park fireflies chairs dragon whack hideseek'.split(' ');
for (const g of list) if (EIGHT.includes(g.meta.id)) g.meta.max = 8;
export const games = Object.fromEntries(list.map(g => [g.meta.id, g]));
