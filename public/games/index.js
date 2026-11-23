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

const list = [sumo, ...dodge, ...arena, ...field, ...party, ...runner, ...versus, ...bombs, ...blocks, ...misc, ...roles, ...special, ...extra, ...folk, ...sport, ...eight];
export const games = Object.fromEntries(list.map(g => [g.meta.id, g]));
