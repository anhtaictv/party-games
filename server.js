import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { games } from './public/games/index.js';
import { COLORS } from './public/games/kit.js';
import { snap, diff } from './public/delta.js';

const PORT = process.env.PORT || 3210; // 3000 đang bị chương trình khác trên máy dùng
const PUB = path.join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css' };
const TICK = 1 / 30;
// mã phòng 4 số (1000–9999): chừa chỗ trống để luôn tìm được mã mới nhanh; một máy chủ cũng không chạy nổi chừng ấy phòng
const MAX_ROOMS = 8000;

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  const file = path.join(PUB, url === '/' ? 'index.html' : url);
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const rooms = new Map();
let nextId = 1;
const send = (ws, m) => ws?.readyState === 1 && ws.send(typeof m === 'string' ? m : JSON.stringify(m));
const clamp = v => (Number.isFinite(+v) ? Math.max(-1, Math.min(1, +v)) : 0);
const host = room => room.players.find(p => p.ws);

function newCode() {
  let c;
  do c = String(1000 + Math.floor(Math.random() * 9000)); while (rooms.has(c));
  return c;
}

function addPlayer(room, name, ws) {
  const used = new Set(room.players.map(p => p.color));
  const p = { id: nextId++, name, ws, color: COLORS.find(c => !used.has(c)) };
  room.players.push(p);
  return p;
}

function lobby(room) {
  const m = {
    t: 'lobby', code: room.code, game: room.game, playing: !!room.state,
    players: room.players.map(p => ({ id: p.id, name: p.name, color: p.color, bot: !p.ws })),
  };
  for (const p of room.players) send(p.ws, { ...m, you: p.id });
}

function start(room) {
  const g = games[room.game];
  room.state = g.init(room.players);
  room.inputs = {};
  room.timer = setInterval(() => {
    for (const p of room.players) if (!p.ws) room.inputs[p.id] = g.bot(room.state, p.id);
    g.step(room.state, room.inputs, TICK);
    // lần đầu gửi cả ván, sau đó chỉ gửi phần đổi (nhẹ hơn ~9 lần); không đổi gì thì không gửi
    const cur = snap(room.state), d = room.prev && diff(room.prev, cur);
    const msg = !room.prev ? JSON.stringify({ t: 'state', s: cur }) : d && JSON.stringify({ t: 'delta', d });
    room.prev = cur;
    if (msg) for (const p of room.players) send(p.ws, msg);
  }, TICK * 1000);
}

const wss = new WebSocketServer({ server });
// số người đang mở trang (kết nối 'hello') và số người đang trong phòng
const watchers = new Set();
function online() {
  let playing = 0;
  for (const r of rooms.values()) playing += r.players.filter(p => p.ws).length;
  const m = JSON.stringify({ t: 'online', n: watchers.size, playing });
  for (const w of watchers) send(w, m);
}
setInterval(online, 5000);

wss.on('connection', ws => {
  let room = null, me = null;

  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }

    if (m.t === 'hello') { watchers.add(ws); return online(); }
    if (m.t === 'create' || m.t === 'join') {
      if (room) return;
      const name = String(m.name ?? '').trim().slice(0, 12);
      if (m.t === 'create') {
        if (!Object.hasOwn(games, m.game)) return;
        if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', msg: 'Máy chủ đang đầy phòng, thử lại sau ít phút' });
        room = { code: newCode(), game: m.game, players: [], inputs: {}, state: null, prev: null, timer: null };
        rooms.set(room.code, room);
      } else {
        const r = rooms.get(String(m.code));
        if (!r) return send(ws, { t: 'error', msg: 'Không tìm thấy phòng' });
        if (r.state) return send(ws, { t: 'error', msg: 'Phòng đang chơi' });
        if (r.players.length >= games[r.game].meta.max) return send(ws, { t: 'error', msg: 'Phòng đã đầy' });
        room = r;
      }
      me = addPlayer(room, name || `Người ${room.players.length + 1}`, ws);
      return lobby(room);
    }
    if (!room) return;

    const isHost = host(room) === me;
    if (m.t === 'addbot' && isHost && !room.state && room.players.length < games[room.game].meta.max) {
      addPlayer(room, `Máy ${room.players.filter(p => !p.ws).length + 1}`, null);
      lobby(room);
    } else if (m.t === 'kick' && isHost && !room.state) {
      room.players = room.players.filter(p => p.ws || p.id !== m.id); // chỉ xóa được bot
      lobby(room);
    } else if (m.t === 'start' && isHost && !room.state) {
      if (room.players.length < games[room.game].meta.min) return send(ws, { t: 'error', msg: `Cần ít nhất ${games[room.game].meta.min} người, thêm máy vào` });
      start(room);
      lobby(room);
    } else if (m.t === 'input') {
      room.inputs[me.id] = { dx: clamp(m.dx), dy: clamp(m.dy), a: !!m.a, b: !!m.b, x: !!m.x, y: !!m.y };
    }
  });

  ws.on('close', () => {
    watchers.delete(ws);
    if (!room) return;
    me.ws = null; // người rời phòng thì máy chơi thay
    if (!room.state) room.players = room.players.filter(p => p !== me);
    if (!room.players.some(p => p.ws)) {
      clearInterval(room.timer);
      rooms.delete(room.code);
    } else lobby(room);
  });
});

server.listen(PORT, () => {
  console.log(`Đang chạy. Điện thoại cùng wifi mở một trong các địa chỉ:`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log(`  http://${a.address}:${PORT}`);
});
