import { games, categories } from './games/index.js';
import { patch } from './delta.js';
import { COLORS, fxReset, sound, setSound, sfx, unlockAudio, music, setMusic, musicMode } from './games/kit.js';

// trình duyệt chỉ cho phát tiếng sau khi người dùng chạm
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

const $ = id => document.getElementById(id);
const show = id => { document.querySelectorAll('.screen, #play').forEach(e => (e.hidden = e.id !== id)); musicMode(id === 'play' ? 'play' : 'menu'); };
musicMode('menu');

$('name').value = localStorage.name || '';
$('name').oninput = () => myName();
const myName = () => (localStorage.name = $('name').value.trim().slice(0, 12)); // rỗng thì server tự đặt "Người N"
// chặn chạm đúp / chụm 2 ngón phóng to (Safari iOS bỏ qua user-scalable=no)
for (const ev of ['gesturestart', 'dblclick']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });

// toàn màn hình: Android/máy tính dùng Fullscreen API (cần người chạm); iPhone không có, gợi ý thêm vào màn hình chính
function full() {
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!document.fullscreenElement && !document.webkitFullscreenElement && req) req.call(el, { navigationUI: 'hide' })?.catch?.(() => {});
}
$('iosHint').hidden = !(/iP(hone|od)/.test(navigator.userAgent) && !navigator.standalone);
$('play').addEventListener('pointerdown', full);

let session = null; // { game, state, me, local, ws }

// ---------- Menu ----------
// ảnh xem trước: chạy game với toàn bot ~6.5s rồi vẽ một khung, chỉ khi thẻ cuộn tới
function thumb(g, cv) {
  try {
    const players = Array.from({ length: g.meta.max }, (_, i) => ({ id: 'bot' + i, name: i ? 'Máy ' + i : 'Bạn', color: COLORS[i] }));
    const st = g.init(players);
    for (let t = 0; t < 6.5; t += 1 / 30) {
      const inputs = {};
      for (const p of players) inputs[p.id] = g.bot(st, p.id);
      g.step(st, inputs, 1 / 30);
    }
    // vẽ ở khung 320x240 rồi để CSS thu nhỏ: thanh điểm nhỏ lại, sân to hơn
    const d = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d');
    cv.width = 320 * d; cv.height = 240 * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    sound.quiet = true;
    g.render(c, st, 320, 240, 'bot0');
  } catch (e) { console.warn('thumb', g.meta.id, e); }
  sound.quiet = false;
  fxReset();
}
// mỗi khung hình chỉ vẽ một ảnh, không dồn cả chục ảnh làm đứng trang lúc mới mở
const thumbQueue = [];
const drainThumbs = () => {
  const cv = thumbQueue.shift();
  if (!cv) return;
  thumb(games[cv.dataset.id], cv);
  requestAnimationFrame(drainThumbs);
};
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  seen.unobserve(e.target);
  if (thumbQueue.push(e.target) === 1) requestAnimationFrame(drainThumbs);
}), { rootMargin: '200px' });
for (const g of Object.values(games)) {
  const el = document.createElement('div');
  el.className = 'card';
  const n = g.meta.min === g.meta.max ? g.meta.max : `${g.meta.min}–${g.meta.max}`;
  el.dataset.min = g.meta.min; el.dataset.max = g.meta.max; el.dataset.cat = g.meta.cat;
  el.innerHTML = `<canvas class="thumb" data-id="${g.meta.id}"></canvas>
    <b>${g.meta.name}<span class="chip">👥 ${n}</span></b><small>${g.meta.desc}</small>
    <div class="row"><button data-a="bot">▶ Chơi</button><button data-a="room" class="alt">Phòng</button></div>`;
  el.querySelector('[data-a=bot]').onclick = () => playLocal(g);
  el.querySelector('[data-a=room]').onclick = () => connect({ t: 'create', game: g.meta.id });
  $('games').append(el);
  seen.observe(el.querySelector('canvas'));
}
// mở app giới thiệu ngẫu nhiên một game cho đỡ ngán phải lướt; 🎲 để đổi game khác
function renderFeatured() {
  const list = Object.values(games);
  const g = list[Math.floor(Math.random() * list.length)];
  const n = g.meta.min === g.meta.max ? g.meta.max : `${g.meta.min}–${g.meta.max}`;
  $('featured').innerHTML = `<div class="featHead"><b>✨ Gợi ý cho bạn</b><button class="alt" id="reroll">🎲 Game khác</button></div>
    <canvas class="thumb" id="featThumb"></canvas>
    <b>${g.meta.name}<span class="chip">👥 ${n}</span></b><small>${g.meta.desc}</small>
    <div class="row"><button id="featPlay">▶ Chơi ngay</button><button id="featRoom" class="alt">Tạo phòng</button></div>`;
  thumb(g, $('featThumb'));
  $('featPlay').onclick = () => playLocal(g);
  $('featRoom').onclick = () => connect({ t: 'create', game: g.meta.id });
  $('reroll').onclick = renderFeatured;
}
renderFeatured();

// tìm game (gõ không dấu cũng được) + lọc theo số người chơi
const plain = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/đ/g, 'd');
let fcount = 0; // 0 = bất kỳ, 1–4 = đúng số đó, 5 = từ 5 người trở lên
let fcat = '';  // '' = tất cả thể loại
function applyFilter() {
  const q = plain($('search').value);
  let shown = 0;
  for (const el of $('games').children) {
    const min = +el.dataset.min, max = +el.dataset.max;
    const okN = !fcount || (fcount < 5 ? min <= fcount && fcount <= max : max >= 5);
    const okC = !fcat || el.dataset.cat === fcat;
    const okQ = !q || plain(el.textContent).includes(q);
    el.hidden = !(okN && okC && okQ);
    if (!el.hidden) shown++;
  }
  $('featured').hidden = !!(q || fcount || fcat); // đang lọc thì ẩn gợi ý để kết quả gọn
  $('noresult').hidden = shown > 0;
}
$('search').oninput = applyFilter;
// chip chọn-một cho một hàng lọc: cập nhật biến rồi lọc lại
const chipRow = (row, pick) => (row.onclick = e => {
  const b = e.target.closest('.fchip');
  if (!b) return;
  pick(b);
  row.querySelectorAll('.fchip').forEach(c => c.classList.toggle('on', c === b));
  applyFilter();
});
chipRow($('filters'), b => (fcount = +b.dataset.n));
// hàng thể loại dựng từ danh sách trong games/index.js
const mkChip = (cat, label, on) => {
  const b = document.createElement('button');
  b.className = 'fchip' + (on ? ' on' : ''); b.dataset.cat = cat; b.textContent = label;
  return b;
};
$('cats').append(mkChip('', 'Tất cả', true), ...categories.map(([id, label]) => mkChip(id, label)));
chipRow($('cats'), b => (fcat = b.dataset.cat));
$('joinBtn').onclick = () => connect({ t: 'join', code: $('code').value.trim() });

function playLocal(g) {
  full();
  const players = [{ id: 'me', name: myName() || 'Bạn', color: COLORS[0] }];
  for (let i = 1; i < g.meta.max; i++) players.push({ id: 'bot' + i, name: 'Máy ' + i, color: COLORS[i] });
  session = { game: g, local: true, me: 'me', state: g.init(players) };
  startGame();
}

// ---------- Online ----------
// trên github.io chỉ có file tĩnh, phòng online chạy ở server Render
const SERVER = location.hostname.endsWith('github.io') ? 'eight1games.onrender.com' : location.host;

// lưu sẵn trang trên máy (sw.js); chỉ bật trên trang thật để lúc phát triển không bị dính bản cũ
if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
  // bản mới chỉ báo ở menu, không cắt ngang ván đang chơi; tải lại để khớp với máy chủ phòng online
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.t === 'update') document.getElementById('update').hidden = false; });
  document.getElementById('update').onclick = () => location.reload();
}

// đếm người đang mở trang: giữ một kết nối nhẹ, server báo số người mỗi 5 giây
$('ngames').textContent = Object.keys(games).length;
(function presence() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${SERVER}`);
  ws.onopen = () => ws.send('{"t":"hello"}');
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'online') $('online').textContent = `🟢 ${m.n} người đang online · ${m.playing} đang chơi phòng`; };
  ws.onclose = () => { $('online').textContent = ''; setTimeout(presence, 5000); };
})();

function connect(first) {
  full();
  $('msg').textContent = '';
  // chơi online phải có tên, không thì mọi người đều hiện tên mặc định
  if (!myName()) {
    $('name').scrollIntoView({ block: 'center' }); $('name').focus();
    $('name').placeholder = '👉 Nhập tên trước khi vào phòng';
    return;
  }
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${SERVER}`);
  const s = (session = { ws, local: false, game: null, state: null, me: null });
  const out = m => ws.readyState === 1 && ws.send(JSON.stringify(m));
  s.out = out;
  const timer = setInterval(() => s.state && out({ t: 'input', ...snap() }), 33);

  ws.onopen = () => out({ ...first, name: myName() });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'error') ($('lobby').hidden ? $('msg') : $('lobbyMsg')).textContent = m.msg;
    if (m.t === 'lobby' && !m.playing) { s.game = games[m.game]; s.me = m.you; renderLobby(m); }
    if (m.t === 'lobby') { s.game = games[m.game]; s.me = m.you; }
    if (m.t === 'state') { const first = !s.state; s.state = m.s; if (first) startGame(); }
    if (m.t === 'delta' && s.state) patch(s.state, m.d);
  };
  ws.onclose = () => {
    clearInterval(timer);
    if (session === s) { session = null; show('menu'); $('msg').textContent = 'Mất kết nối hoặc không vào được phòng'; }
  };
}

function renderLobby(m) {
  show('lobby');
  $('lobbyMsg').textContent = '';
  $('roomCode').textContent = m.code;
  $('joinHint').textContent = `Bạn bè mở ${location.host}${location.pathname} rồi nhập mã này`;
  $('lobbyGame').textContent = games[m.game].meta.name;
  const isHost = m.players.find(p => !p.bot)?.id === m.you;
  $('hostCtl').hidden = !isHost;
  $('waitHost').hidden = isHost;
  $('players').replaceChildren(...m.players.map(p => {
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot'; dot.style.background = p.color;
    li.append(dot, p.name + (p.id === m.you ? ' (bạn)' : ''));
    if (p.bot && isHost) {
      const x = document.createElement('button');
      x.className = 'alt'; x.textContent = '✕';
      x.onclick = () => session.out({ t: 'kick', id: p.id });
      li.append(x);
    }
    return li;
  }));
}
$('addBot').onclick = () => session.out({ t: 'addbot' });
$('startBtn').onclick = () => session.out({ t: 'start' });
const muteLabel = () => ($('mute').textContent = sound.on ? '🔊' : '🔇');
muteLabel();
$('mute').onclick = () => { setSound(!sound.on); muteLabel(); };
// 🎵 bật/tắt nhạc nền, có ở cả trang chính và màn chơi
const musicLabel = () => document.querySelectorAll('.musicBtn').forEach(b => { b.textContent = '🎵'; b.style.opacity = music.on ? 1 : 0.4; });
musicLabel();
document.querySelectorAll('.musicBtn').forEach(b => (b.onclick = () => { unlockAudio(); setMusic(!music.on); musicLabel(); }));
$('leave').onclick = $('quit').onclick = () => {
  const s = session;
  session = null;
  s?.ws?.close();
  show('menu');
};

// ---------- Điều khiển ----------
const input = { dx: 0, dy: 0, a: false, b: false, x: false, y: false };
// nút bấm rồi nhả nhanh giữa hai lần gửi vẫn được tính là đã bấm
const latch = {};
const snap = () => { const o = { ...input }; for (const k in latch) o[k] = true; for (const k in latch) delete latch[k]; return o; };
const stick = $('stick'), knob = $('knob');
let stickId = null;

const DEAD = 0.15; // vùng chết nhỏ để chạm nhẹ không bị trôi
function moveStick(e) {
  const r = stick.getBoundingClientRect(), R = r.width / 2;
  let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
  const l = Math.hypot(dx, dy);
  if (l < DEAD) { dx = dy = 0; }
  else {
    // remap độ nghiêng [DEAD..1] → [0..1]: không giật ở mép vùng chết, vẫn tới được tốc độ tối đa
    const m = (Math.min(l, 1) - DEAD) / (1 - DEAD) / l;
    dx *= m; dy *= m;
  }
  // núm bám đúng hướng và độ nghiêng của input (không còn lệch 0.6)
  knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`;
  input.dx = dx; input.dy = dy;
}
stick.onpointerdown = e => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); };
stick.onpointermove = e => e.pointerId === stickId && moveStick(e);
stick.onpointerup = stick.onpointercancel = e => {
  if (e.pointerId !== stickId) return;
  stickId = null; input.dx = input.dy = 0; knob.style.transform = '';
};

function setupButtons(list) {
  $('btns').replaceChildren(...list.map(k => {
    const b = document.createElement('button');
    b.className = 'pbtn ' + k; b.textContent = k;
    if (PC) b.insertAdjacentHTML('beforeend', `<small>${KEY_NAME[k]}</small>`);
    const key = k.toLowerCase();
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); input[key] = latch[key] = true; navigator.vibrate?.(15); sfx('tap'); };
    b.onpointerup = b.onpointercancel = () => (input[key] = false);
    return b;
  }));
}

// Bàn phím để thử trên máy tính: mũi tên/WASD, Space hoặc K = B, J = A, L = X, I = Y
const keys = new Set();
const BTN_KEYS = { a: ['KeyJ'], b: ['Space', 'KeyK'], x: ['KeyL'], y: ['KeyI'] };
// máy tính (chuột): hiện tên phím trên nút và dòng hướng dẫn bàn phím
const PC = matchMedia('(hover: hover) and (pointer: fine)').matches;
const KEY_NAME = { A: 'J', B: 'Space', X: 'L', Y: 'I' };
function syncKeys(e) {
  if ($('play').hidden) return;
  if (e.code === 'Escape' && e.type === 'keydown') return $('quit').click();
  e.type === 'keydown' ? keys.add(e.code) : keys.delete(e.code);
  const kx = (keys.has('ArrowRight') || keys.has('KeyD')) - (keys.has('ArrowLeft') || keys.has('KeyA'));
  const ky = (keys.has('ArrowDown') || keys.has('KeyS')) - (keys.has('ArrowUp') || keys.has('KeyW'));
  if (stickId === null) { const l = Math.hypot(kx, ky) || 1; input.dx = kx / l; input.dy = ky / l; }
  for (const [k, codes] of Object.entries(BTN_KEYS)) { input[k] = codes.some(c => keys.has(c)); if (input[k]) latch[k] = true; }
  e.preventDefault();
}
addEventListener('keydown', syncKeys);
addEventListener('keyup', syncKeys);
// chuyển cửa sổ khi đang giữ phím thì trình duyệt không báo nhả phím: xoá hết để nhân vật không tự chạy
addEventListener('blur', () => { keys.clear(); input.dx = input.dy = 0; for (const k in BTN_KEYS) input[k] = false; });

// ---------- Vòng lặp game ----------
const cv = $('cv'), ctx = cv.getContext('2d');
function fit() {
  const d = devicePixelRatio || 1;
  cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', fit);

let last = 0;
function startGame() {
  show('play');
  $('play').classList.toggle('hud2', session.state.players.length > 4);
  fit();
  fxReset();
  setupButtons(session.game.meta.buttons);
  $('help').textContent = (PC ? '⌨️ WASD / mũi tên để đi · Esc thoát · ' : '') + session.game.meta.help;
  last = 0;
  requestAnimationFrame(frame);
}

function frame(t) {
  const s = session;
  if (!s || $('play').hidden) return;
  const dt = Math.min(0.05, (t - (last || t)) / 1000);
  last = t;
  if (s.local) {
    const inputs = { [s.me]: snap() };
    for (const p of s.state.players) if (p.id !== s.me) inputs[p.id] = s.game.bot(s.state, p.id);
    s.game.step(s.state, inputs, dt);
  }
  // ponytail: online chỉ vẽ trạng thái mới nhất từ server (30 lần/giây), thêm nội suy nếu thấy giật
  s.game.render(ctx, s.state, cv.clientWidth, cv.clientHeight, s.me);
  requestAnimationFrame(frame);
}
