// ---------- ONLINE (needs server.js) ----------
// Every computer moves its own player and sends where it is 20 times a second. Shots, hits and deaths are sent as events.
// The host also runs the bots and decides who wins each round.
const params = new URLSearchParams(location.search);
const winRounds = () => mp ? mp.rounds : opt.rounds;
const gsend = o => { if (!mp) return; o.t = 'g'; o.r = roundNum; try { mp.ws.send(JSON.stringify(o)); } catch {} };
const byName = n => players.find(p => p.name === n);
const owned = p => p.local || p.ai;
const r2 = v => Math.round(v * 100) / 100;
let roundNum = 0, netTimer = 0;

function sendState() {
  const e = [];
  for (const p of players) {
    if (!owned(p) || p.hp <= 0) continue;
    e.push([p.name, r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r2(p.yaw), r2(p.pitch), Math.round(p.hp), r2(p.crouch),
      (p.dash > 0 ? 1 : 0) | (p.slide > 0 ? 2 : 0) | (p.ground ? 4 : 0) | (p.reload > 0 ? 8 : 0), r2(p.vel.x), r2(p.vel.z)]);
  }
  if (e.length) gsend({ k: 'st', e });
}
function netStep(p, dt) {
  if (p.net) p.pos.lerp(p.net, Math.min(1, dt * 14));
}
function remoteShot(m) {
  const p = byName(m.n);
  if (!p || p.local || p.hp <= 0) return;
  const from = new THREE.Vector3(...m.f);
  if (m.b) { // raygun beam from another computer
    p.beamEnd.set(...m.e[0]);
    p.beamT = 0.12;
    p.beamSnd = (p.beamSnd || 0) - 0.05;
    if (p.beamSnd <= 0) { p.beamSnd = 0.12; tone('sawtooth', 320, 280, 0.05 * loud(p), 0.14); }
    return;
  }
  p.shot = 0.08;
  p.cool = p.w.delay;
  bang(0.2 * loud(p));
  m.e.forEach((end, i) => {
    const to = new THREE.Vector3(...end), dir = to.clone().sub(from).normalize();
    const start = from.clone().addScaledVector(dir, 0.8);
    start.y -= 0.2;
    addTracer(start, to);
    burst(to.x, to.y, to.z, 0xfbbf24, m.e.length > 1 ? 2 : 6, 4, 0.07);
    if (i === 0) burst(start.x, start.y, start.z, 0xfde047, 4, 2, 0.14);
  });
}
function onGame(m) {
  switch (m.k) {
    case 'st':
      if (m.r !== roundNum) return;
      for (const e of m.e) {
        const p = byName(e[0]);
        if (!p || owned(p) || p.hp <= 0) continue;
        (p.net ||= new THREE.Vector3()).set(e[1], e[2], e[3]);
        p.yaw = e[4]; p.pitch = e[5]; p.hp = e[6]; p.crouch = e[7];
        p.dash = e[8] & 1 ? 0.1 : 0;
        p.slide = e[8] & 2 ? 0.1 : 0;
        p.ground = !!(e[8] & 4);
        p.reload = e[8] & 8 ? 0.5 : 0;
        p.vel.set(e[9], 0, e[10]);
      }
      break;
    case 'shot': remoteShot(m); break;
    case 'hit': { const v = byName(m.v); if (m.r === roundNum && v && owned(v)) applyHit(v, m.dmg, m.head, byName(m.by)); break; }
    case 'die': killPlayer(byName(m.v), byName(m.by), m.head); break;
    case 'pick': {
      const p = byName(m.n);
      if (p && picking) {
        if (m.w !== undefined) { p.wid = m.w; p.chosen = true; }
        if (m.a !== undefined) { p.aid = m.a; p.chosenA = true; }
        drawPick();
      }
      break;
    }
    case 'ab': if (m.r === roundNum) remoteAbility(m); break;
    case 'ready': { const sender = players.find(q => !q.isBot && !q.local && mp.humans[q.name] === m.id); if (sender) { sender.ready = true; if (mp.host && picking) checkReady(); } break; }
    case 'go':
      for (const p of players) {
        if (p.name in m.w) { p.wid = m.w[p.name]; p.chosen = true; }
        if (m.a && p.name in m.a) { p.aid = m.a[p.name]; p.chosenA = true; }
      }
      finishPick();
      break;
    case 'round':
      score = m.s;
      roundOver = (m.done ? 8 : 5) + startKillcam(() => showBoard(m.w, m.done));
      break;
    case 'dmg':
      for (const n in m.d) { const p = byName(n); if (p && !owned(p)) { p.rdmg = m.d[n][0]; p.tdmg = m.d[n][1]; } }
      if (boardOn) drawBoard();
      break;
    case 'next': score = m.s; startRound(); break;
  }
}
function onNet(m) {
  if (!mp) return;
  switch (m.t) {
    case 'room': mp.id = m.id; mp.code = m.code; myName = m.name; $('menuMsg').textContent = ''; break;
    case 'lobby':
      if (playing) stopGame();
      slots.splice(0, 10, ...m.slots);
      for (const k in botLevel) delete botLevel[k];
      Object.assign(botLevel, m.levels);
      mp.humans = m.humans;
      mp.host = m.host === mp.id;
      if (m.map) setMap(m.map);
      selected = null;
      $('menu').classList.add('hidden');
      $('lobby').classList.remove('hidden');
      $('warn').textContent = '';
      drawLobby();
      break;
    case 'err':
      $('menuMsg').textContent = m.msg;
      $('warn').textContent = m.msg;
      if (!mp.code) { const w = mp.ws; mp = null; try { w.close(); } catch {} }
      break;
    case 'start': mp.rounds = m.rounds; startMatch(); break;
    case 'left': {
      const p = byName(m.name);
      delete mp.humans[m.name];
      if (p && playing) { p.hp = 0; p.dead = true; p.mesh.visible = false; p.streaks.visible = false; }
      break;
    }
    case 'closed': leaveToMenu('The host closed the room.'); break;
    case 'g': onGame(m); break;
  }
}
async function goOnline(first) {
  const msg = $('menuMsg');
  const name = $('nameIn').value.trim() || 'Player';
  try { localStorage.setItem('sis-name', name); } catch {}
  first.name = name;
  audio ||= new AudioContext(); // a tap is needed before sound is allowed
  audio.resume();
  msg.textContent = 'Connecting...';
  let ws;
  try {
    ws = await new Promise((res, rej) => {
      const w = new WebSocket(params.get('server') || ((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host));
      const t = setTimeout(() => { rej(); try { w.close(); } catch {} }, 7000);
      w.onopen = () => { clearTimeout(t); res(w); };
      w.onerror = () => { clearTimeout(t); rej(); };
    });
  } catch {
    msg.textContent = 'Could not reach the game server. Online rooms only work when the game is opened from your server (server.js on Render), not from a preview.';
    return;
  }
  mp = { ws, id: 0, code: '', host: false, humans: {}, rounds: opt.rounds };
  ws.onmessage = e => { try { onNet(JSON.parse(e.data)); } catch (err) { console.error(err); } };
  ws.onclose = () => { if (mp && mp.ws === ws) leaveToMenu('Connection lost.'); };
  ws.send(JSON.stringify(first));
}
function stopGame() {
  playing = false;
  picking = false;
  release();
  if (locked()) document.exitPointerLock();
  players.forEach(dropPlayer);
  clearAbilities();
  players = [];
  for (const id of ['pick', 'hud', 'pause', 'touch']) $(id).classList.add('hidden');
  hideBoard();
  $('lobby').classList.remove('hidden');
}
function leaveToMenu(text) {
  const w = mp && mp.ws;
  mp = null;
  try { w && w.close(); } catch {}
  stopGame();
  resetSolo();
  drawLobby();
  $('lobby').classList.add('hidden');
  $('menu').classList.remove('hidden');
  $('menuMsg').textContent = text || '';
}

