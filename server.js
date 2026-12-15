// Super Idle Smash server: serves the game page (glued from src/ by build.js) and relays game messages between players in a room.
// No packages needed. Run with: node server.js   (Render: start command "node server.js")
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { build } = require('./build.js');

const PORT = process.env.PORT || 3000;
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const LEVELS = ['baby', 'easy', 'medium', 'hard', 'insane'];
const rooms = new Map();
let nextId = 0;

// ---------- tiny WebSocket implementation ----------
function frame(text) {
  const body = Buffer.from(text);
  const n = body.length;
  const head = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255])
    : Buffer.concat([Buffer.from([0x81, 127]), Buffer.from(new BigUint64Array([BigInt(n)]).buffer).reverse()]);
  return Buffer.concat([head, body]);
}
function send(c, obj) {
  if (c.dead) return;
  try { c.socket.write(frame(JSON.stringify(obj))); } catch { }
}
function readFrames(c) {
  for (;;) {
    const b = c.buf;
    if (b.length < 2) return;
    const op = b[0] & 15, fin = !!(b[0] & 128), masked = !!(b[1] & 128);
    let len = b[1] & 127, at = 2;
    if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); at = 4; }
    else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); at = 10; }
    if (len > 1e6) return c.socket.destroy();
    if (b.length < at + (masked ? 4 : 0) + len) return;
    const mask = masked ? b.subarray(at, at + 4) : null;
    if (masked) at += 4;
    const data = Buffer.from(b.subarray(at, at + len));
    if (mask) for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
    c.buf = b.subarray(at + len);
    if (op === 8) { try { c.socket.end(Buffer.from([0x88, 0])); } catch { } return; }
    if (op === 9) { try { c.socket.write(Buffer.concat([Buffer.from([0x8a, data.length]), data])); } catch { } continue; }
    if (op === 1 || op === 0) {
      c.frag.push(data);
      if (fin) {
        const text = Buffer.concat(c.frag).toString();
        c.frag = [];
        let m;
        try { m = JSON.parse(text); } catch { continue; }
        try { onMessage(c, m); } catch (e) { console.error(e); }
      }
    }
  }
}

// ---------- rooms ----------
const clean = n => String(n || '').replace(/[^\w ]/g, '').trim().slice(0, 10);
function uniqueName(room, wanted) {
  let n = clean(wanted) || 'Player';
  if (/^bot/i.test(n) || n.toUpperCase() === 'YOU') n = 'P ' + n;
  const taken = x => Object.keys(room.humans).includes(x);
  let name = n, k = 2;
  while (taken(name)) name = n.slice(0, 8) + k++;
  return name;
}
function lobbyState(room) {
  return { t: 'lobby', slots: room.slots, levels: room.levels, humans: room.humans, host: room.host, map: room.map };
}
function broadcast(room, obj, except) {
  for (const c of room.clients.values()) if (c !== except) send(c, obj);
}
function seat(room, name) {
  const count = t => room.slots.slice(t * 5, t * 5 + 5).filter(Boolean).length;
  const team = count(0) <= count(1) ? 0 : 1;
  for (const t of [team, 1 - team]) for (let i = t * 5; i < t * 5 + 5; i++) if (!room.slots[i]) { room.slots[i] = name; return true; }
  return false;
}
function makeCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += L[Math.floor(Math.random() * L.length)];
    if (!rooms.has(code)) return code;
  }
}
function onMessage(c, m) {
  if (m.t === 'create') {
    const room = { code: makeCode(), host: c.id, clients: new Map(), slots: Array(10).fill(null), levels: {}, humans: {}, botN: 0, inGame: false, map: 'bazaar' };
    rooms.set(room.code, room);
    join(room, c, m.name);
    return;
  }
  if (m.t === 'join') {
    const room = rooms.get(String(m.code || '').toUpperCase());
    if (!room) return send(c, { t: 'err', msg: 'No room with that code.' });
    if (room.inGame) return send(c, { t: 'err', msg: 'That game already started.' });
    if (room.slots.filter(Boolean).length >= 10) return send(c, { t: 'err', msg: 'That room is full.' });
    join(room, c, m.name);
    return;
  }
  const room = c.room;
  if (!room) return;
  const host = room.host === c.id;
  if (m.t === 'g') { // game traffic: just pass it on
    m.id = c.id;
    return broadcast(room, m, c);
  }
  if (m.t === 'back' && host) {
    room.inGame = false;
    return broadcast(room, lobbyState(room));
  }
  if (room.inGame) return;
  const slot = i => Number.isInteger(i) && i >= 0 && i < 10;
  if (m.t === 'sit' && slot(m.i) && !room.slots[m.i]) {
    const from = room.slots.indexOf(c.name);
    if (from >= 0) { room.slots[from] = null; room.slots[m.i] = c.name; }
  } else if (m.t === 'move' && slot(m.from) && slot(m.to) && room.slots[m.from] && !room.slots[m.to]) {
    if (host || room.slots[m.from] === c.name) { room.slots[m.to] = room.slots[m.from]; room.slots[m.from] = null; }
  } else if (m.t === 'addbot' && host && slot(m.i) && !room.slots[m.i]) {
    const name = 'Bot ' + ++room.botN;
    room.slots[m.i] = name;
    room.levels[name] = LEVELS.includes(m.level) ? m.level : 'easy';
  } else if (m.t === 'rm' && host && slot(m.i) && room.slots[m.i] && !room.humans[room.slots[m.i]]) {
    delete room.levels[room.slots[m.i]];
    room.slots[m.i] = null;
  } else if (m.t === 'level' && host && room.levels[m.name] && LEVELS.includes(m.level)) {
    room.levels[m.name] = m.level;
  } else if (m.t === 'map' && host && ['bazaar', 'castle', 'station', 'jungle', 'frost'].includes(m.id)) {
    room.map = m.id;
  } else if (m.t === 'start' && host) {
    const t0 = room.slots.slice(0, 5).filter(Boolean).length, t1 = room.slots.slice(5).filter(Boolean).length;
    if (!t0 || !t1) return send(c, { t: 'err', msg: 'Both teams need at least 1 player.' });
    room.inGame = true;
    return broadcast(room, { t: 'start', rounds: Math.max(1, Math.min(13, Number(m.rounds) || 5)) });
  } else return;
  broadcast(room, lobbyState(room));
}
function join(room, c, wanted) {
  c.name = uniqueName(room, wanted);
  c.room = room;
  room.clients.set(c.id, c);
  room.humans[c.name] = c.id;
  seat(room, c.name);
  send(c, { t: 'room', code: room.code, id: c.id, name: c.name });
  broadcast(room, lobbyState(room));
}
function drop(c) {
  if (c.dead) return;
  c.dead = true;
  const room = c.room;
  if (!room) return;
  room.clients.delete(c.id);
  if (room.host === c.id || !room.clients.size) {
    broadcast(room, { t: 'closed' });
    for (const o of room.clients.values()) { o.room = null; try { o.socket.end(); } catch { } }
    rooms.delete(room.code);
    return;
  }
  delete room.humans[c.name];
  if (room.inGame) broadcast(room, { t: 'left', name: c.name });
  else {
    const i = room.slots.indexOf(c.name);
    if (i >= 0) room.slots[i] = null;
    broadcast(room, lobbyState(room));
  }
}

// ---------- http ----------
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/' || url === '/index.html') {
    let page;
    try { page = build(); } // glue src/ pieces into one page (see build.js)
    catch (e) {
      try { page = fs.readFileSync(path.join(__dirname, 'index.html')); } // old single file, if the pieces are missing
      catch { res.writeHead(500); return res.end('page build failed: ' + e.message); }
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(page);
  } else if (url === '/health') {
    res.writeHead(200);
    res.end('ok');
  } else { res.writeHead(404); res.end('not found'); }
});
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) return socket.destroy();
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  const c = { id: ++nextId, socket, buf: Buffer.alloc(0), frag: [], room: null, name: '', dead: false };
  socket.on('data', d => { c.buf = Buffer.concat([c.buf, d]); readFrames(c); });
  socket.on('close', () => drop(c));
  socket.on('error', () => drop(c));
});
setInterval(() => { // keep idle connections alive on hosting services
  for (const room of rooms.values()) for (const c of room.clients.values()) { try { c.socket.write(Buffer.from([0x89, 0])); } catch { } }
}, 25000);
server.listen(PORT, () => console.log('Super Idle Smash server on port ' + PORT));
