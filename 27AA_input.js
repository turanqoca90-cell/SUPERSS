// ---------- INPUT ----------
const keys = {}, acts = {}, stick = { x: 0, y: 0 };
const held = a => !!(keys[opt.keys[a]] || acts[a]); // keyboard key or touch button for an action
let firing = false, isTouch = matchMedia('(pointer: coarse)').matches;
const canvas = renderer.domElement;
const locked = () => document.pointerLockElement === canvas;
// some previews block mouse capture; then you aim by dragging with the mouse button held
function lock() {
  try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {}
}

function release() {
  firing = false;
  stick.x = stick.y = 0;
  $('knob').style.transform = '';
  for (const k in keys) keys[k] = false;
  for (const k in acts) acts[k] = false;
  touches.clear();
}
function pause() {
  paused = true;
  release();
  $('pause').classList.remove('hidden');
  $('touch').classList.add('hidden');
  $('quit').textContent = mp ? (mp.host ? 'END GAME (BACK TO LOBBY)' : 'LEAVE ROOM') : 'BACK TO LOBBY';
  if (locked()) document.exitPointerLock();
}
function resume() {
  paused = false;
  $('pause').classList.add('hidden');
  $('touch').classList.toggle('hidden', !isTouch || picking);
  document.body.classList.toggle('touch', isTouch);
  if (!isTouch && !picking) lock();
}
function openOptionsInGame() {
  if (!playing || paused) return;
  pause();
  $('options').classList.remove('hidden');
}
function look(dx, dy, sens) {
  sens *= opt.sens / 100;
  swayX = Math.max(-0.04, Math.min(0.04, swayX - dx * 0.0004));
  swayY = Math.max(-0.04, Math.min(0.04, swayY + dy * 0.0004));
  me.yaw -= dx * sens;
  me.pitch = Math.max(-1.55, Math.min(1.55, me.pitch - dy * sens));
}

// keyboard + mouse
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Escape' && playing && !paused) pause();
  else if (e.code === opt.keys.options && playing && !paused) openOptionsInGame();
});
addEventListener('keyup', e => keys[e.code] = false);
canvas.addEventListener('mousedown', e => {
  if (!playing || paused || isTouch) return;
  if (!locked()) lock();
  if (e.button === 0) firing = true;
});
addEventListener('mouseup', () => { if (!isTouch) firing = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (playing && !paused && !isTouch && (locked() || e.buttons)) look(e.movementX, e.movementY, 0.0026);
});
let wasLocked = false;
document.addEventListener('pointerlockchange', () => {
  if (wasLocked && !locked() && playing && !paused && !picking) pause();
  wasLocked = locked();
});

// touch
const touches = new Map(), pad = $('touch');
function moveStick(t, e) {
  let x = (e.clientX - t.x0) / 50, y = (e.clientY - t.y0) / 50;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  stick.x = x;
  stick.y = y;
  $('knob').style.transform = `translate(${x * 34}px, ${y * 34}px)`;
}
pad.addEventListener('pointerdown', e => {
  if (editing) return;
  e.preventDefault();
  const key = e.target.dataset.key;
  if (key === 'pause') return pause();
  if (key === 'options') return openOptionsInGame();
  const stickFree = ![...touches.values()].some(t => t.stick);
  const t = { key, stick: !key && stickFree && (opt.lefty ? e.clientX > innerWidth * 0.55 : e.clientX < innerWidth * 0.45), x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
  if (key === 'fire') firing = true;
  else if (key) acts[key] = true;
  touches.set(e.pointerId, t);
  pad.setPointerCapture(e.pointerId);
});
pad.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId);
  if (!t) return;
  if (t.stick) moveStick(t, e);
  else if (!t.key || t.key === 'fire') look(e.clientX - t.x, e.clientY - t.y, 0.007); // can aim while holding FIRE
  t.x = e.clientX;
  t.y = e.clientY;
});
function lift(e) {
  const t = touches.get(e.pointerId);
  if (!t) return;
  touches.delete(e.pointerId);
  if (t.stick) { stick.x = stick.y = 0; $('knob').style.transform = ''; }
  if (t.key === 'fire') firing = false;
  else if (t.key) acts[t.key] = false;
}
pad.addEventListener('pointerup', lift);
pad.addEventListener('pointercancel', lift);

// move the touch buttons where you like (OPTIONS > EDIT TOUCH BUTTONS), saved in your browser
let editing = false, drag = null;
function applyBtnPos() {
  for (const [k, v] of Object.entries(opt.btnPos || {})) {
    const el = pad.querySelector(`[data-key="${k}"]`);
    if (el) Object.assign(el.style, { left: v[0] * 100 + '%', top: v[1] * 100 + '%', right: 'auto', bottom: 'auto' });
  }
}
applyBtnPos();
const editRow = document.createElement('button');
editRow.textContent = 'EDIT TOUCH BUTTONS';
editRow.style.fontSize = '14px';
$('rows').append(editRow);
editRow.onclick = () => {
  editing = true;
  $('options').classList.add('hidden');
  pad.classList.remove('hidden');
  pad.classList.add('editing');
  $('editBar').classList.remove('hidden');
  document.body.classList.add('touch');
};
$('editDone').onclick = () => {
  editing = false;
  pad.classList.remove('editing');
  $('editBar').classList.add('hidden');
  if (!(playing && !paused && isTouch)) pad.classList.add('hidden');
  $('options').classList.remove('hidden');
};
$('editReset').onclick = () => {
  delete opt.btnPos;
  saveOpt();
  for (const el of pad.querySelectorAll('[data-key]')) el.style.left = el.style.top = el.style.right = el.style.bottom = '';
};
pad.addEventListener('pointerdown', e => {
  if (!editing) return;
  const el = e.target.closest('[data-key]');
  if (!el) return;
  const r = el.getBoundingClientRect();
  drag = { el, id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
  pad.setPointerCapture(e.pointerId);
});
pad.addEventListener('pointermove', e => {
  if (!editing || !drag || e.pointerId !== drag.id) return;
  const el = drag.el, r = el.getBoundingClientRect(), fix = (el.offsetWidth - r.width) / 2; // buttons are scaled around their centre
  const x = Math.max(0, Math.min(innerWidth - r.width, e.clientX - drag.dx)) + fix;
  const y = Math.max(0, Math.min(innerHeight - r.height, e.clientY - drag.dy)) + fix;
  Object.assign(el.style, { left: x / innerWidth * 100 + '%', top: y / innerHeight * 100 + '%', right: 'auto', bottom: 'auto' });
});
const dropBtn = e => {
  if (!editing || !drag) return;
  const el = drag.el;
  (opt.btnPos ||= {})[el.dataset.key] = [parseFloat(el.style.left) / 100, parseFloat(el.style.top) / 100];
  saveOpt();
  drag = null;
};
pad.addEventListener('pointerup', dropBtn);
pad.addEventListener('pointercancel', dropBtn);
addEventListener('touchstart', () => isTouch = true, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && !paused) pause(); });

$('start').onclick = () => {
  if (!mp) return startMatch();
  const n = [0, 1].map(t => slots.slice(t * 5, t * 5 + 5).filter(Boolean).length);
  if (!n[0] || !n[1]) return $('warn').textContent = 'Both teams need at least 1 player.';
  lobbySend({ t: 'start', rounds: opt.rounds });
};
$('playSolo').onclick = () => { mp = null; resetSolo(); drawLobby(); $('menu').classList.add('hidden'); $('lobby').classList.remove('hidden'); };
$('createRoom').onclick = () => goOnline({ t: 'create' });
$('joinRoom').onclick = () => {
  const code = $('codeIn').value.trim().toUpperCase();
  if (code.length !== 4) return $('menuMsg').textContent = 'Type the 4 letter room code first.';
  goOnline({ t: 'join', code });
};
$('lobbyBack').onclick = () => {
  if (mp) return leaveToMenu();
  $('lobby').classList.add('hidden');
  $('menu').classList.remove('hidden');
};
try { $('nameIn').value = localStorage.getItem('sis-name') || ''; } catch {}
$('ready').onclick = requestReady;
$('tabW').onclick = () => { pickTab = 0; drawPick(); };
$('tabA').onclick = () => { pickTab = 1; drawPick(); };
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      await screen.orientation?.lock?.('landscape').catch(() => {});
    }
  } catch {
    $('full').textContent = 'Fullscreen not available here';
  }
  $('full').blur();
};
$('resume').onclick = resume;
$('gear').onclick = openOptionsInGame;
$('quit').onclick = () => {
  if (mp) { if (mp.host) lobbySend({ t: 'back' }); else leaveToMenu(); return; }
  playing = false;
  picking = false;
  $('pick').classList.add('hidden');
  release();
  $('pause').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('lobby').classList.remove('hidden');
};

