// ---------- HIT ARROWS, MULTI KILLS, KILLCAM ----------
const dirs = []; // red arrows that point at whoever shot you
function hitFrom(by) {
  if (!by || by === me || by.team === me.team) return;
  let d = dirs.find(x => x.by === by);
  if (!d) { const el = document.createElement('i'); $('dirs').appendChild(el); d = { by, el, t: 0 }; dirs.push(d); }
  d.t = 1.4;
}
function updateDirs(dt) {
  for (let i = dirs.length - 1; i >= 0; i--) {
    const d = dirs[i];
    d.t -= dt;
    if (d.t <= 0 || me.hp <= 0 || d.by.hp <= 0 && d.t < 0.9) { d.el.remove(); dirs.splice(i, 1); continue; }
    const yawTo = Math.atan2(-(d.by.pos.x - me.pos.x), -(d.by.pos.z - me.pos.z));
    const rel = Math.atan2(Math.sin(yawTo - me.yaw), Math.cos(yawTo - me.yaw));
    d.el.style.transform = `rotate(${-rel * 180 / Math.PI}deg) translateY(-${Math.min(innerHeight * 0.3, 150)}px)`;
    d.el.style.opacity = Math.min(1, d.t / 0.6);
  }
}
function clearDirs() { for (const d of dirs) d.el.remove(); dirs.length = 0; }

let streakN = 0, streakT = 0;
const STREAKS = [['', '#fff'], ['', '#fff'], ['DOUBLE KILL', '#facc15'], ['TRIPLE KILL', '#fb923c'], ['QUAD KILL', '#f87171'], ['PENTA KILL', '#e879f9']];
function streakKill() { // you killed someone: kills within 5 seconds of each other chain together
  const now = performance.now();
  streakN = now - streakT < 5000 ? streakN + 1 : 1;
  streakT = now;
  if (streakN < 2) return;
  const [txt, col] = STREAKS[Math.min(streakN, 5)], n = $('streak');
  n.textContent = txt;
  n.style.color = col;
  n.getAnimations().forEach(a => a.cancel());
  n.animate([{ opacity: 0, transform: 'translateX(-50%) scale(2)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.12 }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translateX(-50%) scale(0.95)' }], 1700);
  for (let i = 0; i < streakN; i++) { // rising arpeggio, longer for bigger streaks
    const f = 440 * Math.pow(1.26, i);
    tone('square', f, f * 1.02, 0.16, 0.14, i * 0.075);
    tone('triangle', f * 2, f * 2, 0.1, 0.18, i * 0.075);
  }
  noise(0.25, 0.4, 600, 4000, streakN * 0.07);
}

const rec = []; // last 3 seconds of every player's position / aim, 30 times a second
let recClock = 0, recAcc = 0, lastKill = null, kc = null;
function recSnap() {
  rec.push({ t: recClock, p: players.map(p => [p.name, p.pos.x, p.pos.y, p.pos.z, p.yaw, p.pitch, p.crouch, p.shot > 0 ? 1 : 0]) });
  if (rec.length > 100) rec.shift();
}
function recStep(dt) {
  recClock += dt;
  if ((recAcc += dt) >= 1 / 30) { recAcc = 0; recSnap(); }
}
function startKillcam(cb) { // returns the extra seconds the round-end screen has to wait
  const k = lastKill;
  if (!k || !k.killer || k.round !== roundNum || k.frames.length < 5) { cb(); return 0; }
  const len = Math.min(2.6, k.frames[k.frames.length - 1].t - k.frames[0].t);
  kc = { f: k.frames, k: k.killer, v: k.victim, T: 0, len, hold: 0.5, cb, t0: k.frames[k.frames.length - 1].t - len };
  const el = $('kc');
  el.innerHTML = `<b>KILLCAM · ${esc(k.killer)} ➜ ${esc(k.victim)}</b>`;
  el.style.display = 'block';
  return Math.ceil(len + kc.hold + 0.3);
}
function endKillcam(call) {
  if (!kc) return;
  const cb = kc.cb;
  kc = null;
  $('kc').style.display = 'none';
  for (const p of players) p.mesh.visible = p.hp > 0 && p !== me;
  if (call) cb();
}
const wrapA = d => Math.atan2(Math.sin(d), Math.cos(d));
function killcamFrame(dt) {
  kc.T += dt;
  if (kc.T >= kc.len + kc.hold) return endKillcam(true);
  const t = kc.t0 + Math.min(kc.T, kc.len), f = kc.f;
  let i = 0;
  while (i < f.length - 2 && f[i + 1].t <= t) i++;
  const a = f[i], b = f[i + 1], k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
  for (let j = 0; j < a.p.length; j++) {
    const A = a.p[j], B = b.p[j], p = players[j];
    if (!B || !p || p.name !== A[0]) continue;
    const x = A[1] + (B[1] - A[1]) * k, y = A[2] + (B[2] - A[2]) * k, z = A[3] + (B[3] - A[3]) * k;
    const yaw = A[4] + wrapA(B[4] - A[4]) * k, pitch = A[5] + (B[5] - A[5]) * k, crouch = A[6] + (B[6] - A[6]) * k;
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.y = yaw;
    p.mesh.visible = A[0] !== kc.k;
    if (p.flash) p.flash.visible = !!A[7];
    if (A[0] === kc.k) {
      camera.position.set(x, y + 1.6 - crouch * 0.85, z);
      camera.rotation.set(pitch, yaw, 0);
    }
  }
  gun.visible = false;
}

function killPlayer(victim, killer, head) {
  if (!victim || victim.dead) return;
  victim.dead = true;
  victim.hp = 0;
  if (killer) { killer.kills++; killer.rk++; }
  if (killer === me && victim.team !== me.team) streakKill();
  recSnap();
  lastKill = { killer: killer ? killer.name : '', victim: victim.name, round: roundNum, frames: rec.slice(-80) };
  victim.rd++;
  victim.deaths++;
  victim.mesh.visible = false;
  explode(victim);
  victim.streaks.visible = false;
  noise(0.4 * loud(victim), 0.35, 800, 100);
  const row = document.createElement('p');
  row.textContent = `${killer ? killer.name : '?'} ${head ? '🎯' : '🔫'} ${victim.name}`;
  $('feed').appendChild(row);
  setTimeout(() => row.remove(), 4000);
}

