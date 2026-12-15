// ---------- CAPTURE THE FLAG (only on maps with ctf: true, so FROZEN FORTRESS) ----------
// RULES: walk into the ENEMY flag to carry it (full speed, all abilities, everyone sees a marker through walls).
// Carrier dies (or leaves) -> flag drops there. The carrier's teammates can pick a dropped flag up and keep running;
// the flag's owners touch it to send it home; it also goes home by itself after FLAG_RETURN seconds.
// Score = carry the enemy flag to YOUR stand, and YOUR flag must be at home. First to CTF_CAPS captures, or most captures
// when the timer ends (tie = sudden death, next capture wins). Dead players respawn after RESPAWN_TIME at their spawn.
// ONLINE: the host decides everything about flags (pickup, drop, capture, timer) and sends 'flag' snapshots; every computer
// respawns the players it owns and sends 'resp'. Flag state per flag: st 0 = home, 1 = carried (by = name), 2 = dropped.
const CTF_CAPS = 3, CTF_TIME = 300, FLAG_RETURN = 15, RESPAWN_TIME = 5, FLAG_PICK_R = 2.4, FLAG_CAP_R = 3.4;
const FLAG_COLORS = [0x2f6bff, 0xff3b3b], FLAG_TXT = ['#60a5fa', '#f87171'];
const ctf = { flags: null, time: CTF_TIME, sudden: false, over: false, hb: 0, warn: 0 };
const isCtf = () => !!(MAPS[mapId] && MAPS[mapId].ctf);
const ctfCarrying = p => !!ctf.flags && ctf.flags.some(f => f.st === 1 && f.by === p.name);

// HUD bits made here so no other file has to change
{
  const css = document.createElement('style');
  css.textContent = '#hud #ctf{left:50%;top:40px;transform:translateX(-50%);display:none;gap:12px;white-space:nowrap;font-size:13px;font-weight:bold;align-items:center}'
    + '#hud #ctf #ctfT{background:#0009;border-radius:6px;padding:1px 8px;font-size:15px}'
    + '#hud #ctfA{color:#60a5fa}#hud #ctfB{color:#f87171}'
    + '#hud #ctfMsg{left:50%;top:33%;transform:translateX(-50%);font-size:clamp(20px,4.6vw,40px);font-weight:900;letter-spacing:2px;opacity:0;white-space:nowrap;text-shadow:0 0 16px currentColor,0 3px 0 #000}'
    + '.touch #hud #ctf{font-size:10px;top:34px;gap:6px}.touch #hud #ctf #ctfT{font-size:12px}';
  document.head.appendChild(css);
  const bar = document.createElement('div'), msg = document.createElement('div');
  bar.id = 'ctf';
  bar.innerHTML = '<span id="ctfA"></span><span id="ctfT"></span><span id="ctfB"></span>';
  msg.id = 'ctfMsg';
  $('hud').append(bar, msg);
}
function ctfBanner(text, color) {
  const n = $('ctfMsg');
  n.textContent = text;
  n.style.color = color;
  n.getAnimations().forEach(a => a.cancel());
  n.animate([{ opacity: 0, transform: 'translateX(-50%) scale(1.8)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.12 },
    { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.75 }, { opacity: 0, transform: 'translateX(-50%) scale(0.95)' }], 2200);
}

function ctfMakeFlags() {
  ctf.flags = [0, 1].map(t => {
    const [c, r] = FROST_FLAG[t], hx = (c + 0.5) * CELL, hz = (r + 0.5) * CELL, group = new THREE.Group();
    box(0.7, 0.18, 0.7, 0x374151, 0, 0.09, 0, group);
    box(0.14, 4, 0.14, 0xe5e7eb, 0, 2.1, 0, group);
    const cloth = [0, 1, 2, 3].map(i => box(0.6, 1.1, 0.05, FLAG_COLORS[t], 0.3 + i * 0.6, 3.4, 0, group));
    const marker = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4), new THREE.MeshBasicMaterial({ color: FLAG_COLORS[t], transparent: true, opacity: 0.9, depthTest: false, fog: false }));
    marker.rotation.x = Math.PI; // tip points down; drawn through walls
    marker.renderOrder = 999;
    marker.visible = false;
    scene.add(group, marker);
    return { team: t, hx, hz, st: 0, by: '', x: hx, y: 0, z: hz, t: 0, group, cloth, marker };
  });
}
// called from startRound (once per match in CTF)
function ctfStartRound() {
  const on = isCtf();
  $('ctf').style.display = on ? 'flex' : 'none';
  if (ctf.flags) for (const f of ctf.flags) { f.group.visible = on; f.marker.visible = false; }
  if (!on) return;
  if (!ctf.flags) ctfMakeFlags();
  for (const f of ctf.flags) { Object.assign(f, { st: 0, by: '', x: f.hx, y: 0, z: f.hz, t: 0 }); f.group.visible = true; }
  Object.assign(ctf, { time: CTF_TIME, sudden: false, over: false, hb: 0, warn: 0 });
  const n = [0, 0], d = [0, 0];
  for (const p of players) { // bot roles: attackers go for the enemy flag, defenders guard / chase
    p.respT = null;
    p.role = n[p.team]++ % 2 ? 'def' : 'atk';
    p.slot = p.role === 'def' ? d[p.team]++ : 0;
  }
  $('ctfMsg').textContent = '';
}

// ---- events (banner + sound, same on every computer)
function ctfEvent(ev, name, team) {
  if (!me) return;
  const own = team === me.team, side = team ? 'RED' : 'BLUE';
  if (ev === 'pick') {
    if (own) { ctfBanner(`${name} HAS YOUR FLAG`, '#f87171'); tone('sawtooth', 400, 200, 0.2, 0.3); tone('sawtooth', 400, 200, 0.2, 0.3, 0.22); }
    else { ctfBanner(name === me.name ? 'YOU HAVE THE ENEMY FLAG' : `${name} HAS THE ENEMY FLAG`, '#facc15'); tone('triangle', 600, 1000, 0.22, 0.2); }
  } else if (ev === 'drop') { ctfBanner(`${side} FLAG DROPPED`, FLAG_TXT[team]); tone('sine', 700, 250, 0.2, 0.3); }
  else if (ev === 'ret') { ctfBanner(`${side} FLAG RETURNED` + (name ? ' BY ' + name : ''), FLAG_TXT[team]); tone('triangle', 500, 800, 0.2, 0.2); }
  else if (ev === 'cap') { ctfBanner(`${side} CAPTURED THE FLAG`, FLAG_TXT[team]); stinger(own ? 'win' : 'lose'); }
  else if (ev === 'sudden') { ctfBanner('SUDDEN DEATH - NEXT CAPTURE WINS', '#fde047'); tone('square', 300, 900, 0.2, 0.4); }
}
function ctfSnap(ev, name, team) { // host: tell everyone the new flag state, then play the event here too
  gsend({ k: 'flag', a: 'st', f: ctf.flags.map(f => [f.st, f.by, r2(f.x), r2(f.y), r2(f.z), r2(f.t)]), s: score, tm: r2(ctf.time), sd: ctf.sudden ? 1 : 0, ev, n: name, tt: team });
  if (ev) ctfEvent(ev, name, team);
}
function ctfNet(m) {
  switch (m.a) {
    case 'st':
      if (m.r !== roundNum || !ctf.flags || !ctfHost()) {
        if (m.r !== roundNum || !ctf.flags || ctfHost()) return;
      }
      m.f.forEach((a, i) => { const f = ctf.flags[i]; [f.st, f.by, f.x, f.y, f.z, f.t] = a; });
      score = m.s;
      if (!ctf.over) ctf.time = m.tm;
      ctf.sudden = !!m.sd;
      if (m.ev) ctfEvent(m.ev, m.n, m.tt);
      break;
    case 'resp': { // a player on another computer came back to life
      const p = byName(m.n);
      if (!p || owned(p)) break;
      p.hp = 100; p.dead = false; p.vel.set(0, 0, 0);
      p.pos.copy(p.spawn);
      (p.net ||= new THREE.Vector3()).copy(p.spawn);
      p.mesh.visible = true;
      break;
    }
    case 'end': ctf.over = true; score = m.s; roundOver = 8; showBoard(m.w, true); break;
  }
}
const ctfHost = () => !mp || mp.host;

// ---- flag changes (host only)
function ctfPickup(f, p) { f.st = 1; f.by = p.name; f.t = 0; ctfSnap('pick', p.name, f.team); }
function ctfReturn(f, by) { Object.assign(f, { st: 0, by: '', x: f.hx, y: 0, z: f.hz, t: 0 }); ctfSnap('ret', by ? by.name : '', f.team); }
function ctfDrop(f) {
  const floor = floorAt(f.x, f.z);
  if (floor >= WALL_H - 0.01) return ctfReturn(f, null); // died above a wall: just send it home
  f.st = 2; f.by = ''; f.y = floor; f.t = FLAG_RETURN;
  ctfSnap('drop', '', f.team);
}
function ctfCapture(p, f) {
  Object.assign(f, { st: 0, by: '', x: f.hx, y: 0, z: f.hz, t: 0 });
  score[p.team]++;
  ctfSnap('cap', p.name, p.team);
  if (score[p.team] >= CTF_CAPS || ctf.sudden) ctfEnd(p.team);
}
function ctfEnd(winner) {
  ctf.over = true;
  roundOver = 8;
  gsend({ k: 'flag', a: 'end', w: winner, s: score });
  showBoard(winner, true);
}
function ctfHostStep(dt) {
  if (ctf.over) return;
  const F = ctf.flags;
  for (const f of F) {
    if (f.st === 1) { const c = byName(f.by); if (!c || c.hp <= 0) ctfDrop(f); } // carrier died or left
    else if (f.st === 2 && (f.t -= dt) <= 0) ctfReturn(f, null);
  }
  for (const p of players) {
    if (p.hp <= 0) continue;
    for (const f of F) {
      if (f.st === 1 || Math.hypot(p.pos.x - f.x, p.pos.z - f.z) > FLAG_PICK_R || Math.abs(p.pos.y - f.y) > 3) continue;
      if (p.team !== f.team) ctfPickup(f, p);        // enemy flag (home or dropped): pick it up
      else if (f.st === 2) ctfReturn(f, p);          // own flag lying around: send it home
    }
    const mine = F.find(f => f.st === 1 && f.by === p.name), home = F[p.team];
    if (mine && home.st === 0 && Math.hypot(p.pos.x - home.hx, p.pos.z - home.hz) < FLAG_CAP_R) { ctfCapture(p, mine); if (ctf.over) return; }
  }
  if (ctf.time <= 0 && !ctf.sudden) {
    if (score[0] !== score[1]) ctfEnd(score[0] > score[1] ? 0 : 1);
    else { ctf.sudden = true; ctfSnap('sudden'); }
  }
}

// ---- respawn (every computer respawns the players it owns)
function ctfRespawn(p) {
  Object.assign(p, {
    respT: null, hp: 100, dead: false, ammo: p.w.mag, reload: 0, cool: 1, dash: 0, dashCd: 0, ground: true, carry: 0, wallJumps: 0, kick: 0, jumpHeld: false,
    slide: 0, slideCd: 0, slideHeld: false, crouch: 0, padCd: 0, slideGrace: 0, slam: false, slamY: 0, slamDrop: 0, chain: 0, chainAir: false, chainT: 0,
    perfectDive: false, perfectSlide: false, tp: 0, gr: null, implant: 0, beamT: 0, acc: null, abUses: p.ab.uses, abCd: 0, flinch: 0, shot: 0, lines: 0,
    target: null, sees: false, step: null, react: 0, think: 0, pitch: 0, yaw: p.team ? Math.PI / 2 : -Math.PI / 2
  });
  p.pos.copy(p.spawn);
  p.vel.set(0, 0, 0);
  if (p.net) p.net.copy(p.pos);
  p.mesh.visible = true;
  if (p === me) equip = 1;
  wave(p.pos.x, p.pos.y, p.pos.z, 0xffffff);
  gsend({ k: 'flag', a: 'resp', n: p.name });
}

// ---- per frame (called from update instead of the elimination round rules)
const ctfFmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function ctfFrame(dt, decides) {
  if (!ctf.flags || picking) return;
  for (const p of players) if (p.dead && p.hp <= 0 && owned(p)) {
    if (p.respT == null) p.respT = RESPAWN_TIME;
    if ((p.respT -= dt) <= 0) ctfRespawn(p);
  }
  if (gibs.length > 180) for (const g of gibs.splice(0, 48)) scene.remove(g.m); // long match: don't pile up gore forever
  if (pools.length > 260) for (const q of pools.splice(0, 80)) scene.remove(q.m);
  if (!ctf.over) ctf.time = Math.max(0, ctf.time - dt);
  for (const f of ctf.flags) {
    if (f.st === 1) { const c = byName(f.by); if (c && c.hp > 0) { f.x = c.pos.x; f.y = c.pos.y; f.z = c.pos.z; } }
    else if (f.st === 2 && !decides) f.t = Math.max(0, f.t - dt);
  }
  if (decides) {
    ctfHostStep(dt);
    if ((ctf.hb -= dt) <= 0) { ctf.hb = 1; ctfSnap(); }
    if (ctf.over && (roundOver -= dt) <= 0) { score = [0, 0]; startRound(); gsend({ k: 'next', s: score }); return; }
  }
  const home = ctf.flags[me.team];
  if (me.hp > 0 && ctfCarrying(me) && home.st !== 0 && Math.hypot(me.pos.x - home.hx, me.pos.z - home.hz) < FLAG_CAP_R + 3 && (ctf.warn -= dt) <= 0) {
    ctf.warn = 2;
    popup('YOUR FLAG IS NOT HOME', '#fca5a5');
  }
  const F = ctf.flags, desc = f => f.st === 0 ? 'HOME' : f.st === 1 ? 'TAKEN' : 'DROPPED ' + Math.ceil(f.t);
  setTxt('ctfA', 'BLUE FLAG: ' + desc(F[0]));
  setTxt('ctfT', ctf.sudden ? 'SUDDEN DEATH' : ctfFmt(ctf.time));
  setTxt('ctfB', 'RED FLAG: ' + desc(F[1]));
}

// flag models and the see-through markers (every computer)
function ctfVisuals(dt, view) {
  if (!ctf.flags) return;
  const t = performance.now() / 1000;
  for (const f of ctf.flags) {
    const c = f.st === 1 ? byName(f.by) : null, g = f.group, m = f.marker;
    if (c) { // carried: on the carrier's back, marker over the head
      g.position.set(c.pos.x + Math.sin(c.yaw) * 0.5, c.pos.y + 0.1, c.pos.z + Math.cos(c.yaw) * 0.5);
      g.rotation.set(0, c.yaw, 0);
      g.scale.setScalar(0.55);
      g.visible = c !== view;
      m.position.set(c.pos.x, c.pos.y + 2.8 + Math.sin(t * 4) * 0.12, c.pos.z);
      m.visible = c !== view;
    } else if (f.st === 2) { // dropped: lying tilted, big marker above it
      g.position.set(f.x, f.y, f.z);
      g.rotation.set(0, 0, 0.35);
      g.scale.setScalar(1);
      g.visible = true;
      m.position.set(f.x, f.y + 5.5 + Math.sin(t * 4) * 0.2, f.z);
      m.visible = true;
    } else {
      g.position.set(f.hx, 0, f.hz);
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(1);
      g.visible = true;
      m.visible = false;
    }
    f.cloth.forEach((q, i) => q.position.z = Math.sin(t * 4 + i * 1.2 + f.team) * 0.1 * i);
    if (m.visible) {
      m.rotation.y += dt * 2;
      m.scale.setScalar(Math.max(1, camera.position.distanceTo(m.position) / 22)); // stays readable from far away
    }
  }
}
