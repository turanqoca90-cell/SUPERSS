function reload(p) {
  if (p.reload > 0 || p.ammo >= p.w.mag) return;
  p.reload = p.w.reload;
  if (p === me) for (const delay of [0, p.w.reload * 0.28, p.w.reload - 0.15]) noise(0.35, 0.06, 3000, 1500, delay);
}

function shoot(p, dir) {
  if (p.cool > 0 || p.reload > 0) return;
  if (p.w.beam) return beam(p, dir);
  if (!p.ammo) return reload(p);
  const w = p.w;
  if (p.ai) p.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  p.ammo--;
  p.cool = w.delay;
  const from = eye(p), hits = new Map(), ends = [], start = from.clone().addScaledVector(dir, 0.8);
  start.y -= 0.2;
  const easy = p.ai && !LEVELS[botLevel[p.name]].headshots; // easy bots can't one-shot
  for (let n = 0; n < w.pellets; n++) {
    const d = dir.clone();
    if (w.spread) d.add(new THREE.Vector3((Math.random() - 0.5) * w.spread * 2, (Math.random() - 0.5) * w.spread * 2, (Math.random() - 0.5) * w.spread * 2)).normalize();
    let dist = wallDistance(from, d), victim = null, head = false;
    ray.set(from, d);
    for (const e of players) {
      if (e.team === p.team || e.hp <= 0) continue;
      hs.center.set(e.pos.x, e.pos.y + 1.65 - e.crouch * 0.85, e.pos.z);
    const headHit = ray.intersectSphere(hs, tmp);
      if (headHit && from.distanceTo(tmp) < dist) { dist = from.distanceTo(tmp); victim = e; head = true; }
      hb.min.set(e.pos.x - 0.4, e.pos.y, e.pos.z - 0.4);
      hb.max.set(e.pos.x + 0.4, e.pos.y + 1.4 - e.crouch * 0.7, e.pos.z + 0.4);
      if (ray.intersectBox(hb, tmp) && from.distanceTo(tmp) < dist) { dist = from.distanceTo(tmp); victim = e; head = false; }
    }
    const end = from.clone().addScaledVector(d, dist);
    addTracer(start, end);
    ends.push(end);
    const small = w.pellets > 1;
    if (victim) burst(end.x, end.y, end.z, opt.gore ? 0xdc2626 : 0xffffff, small ? 3 : head ? 18 : 9, 6, 0.1);
    else burst(end.x, end.y, end.z, 0xfbbf24, small ? 2 : 7, 4, 0.07);
    if (!victim) continue;
    if (easy) head = false;
    const dmg = head ? w.head : w.body + Math.round(speedBonus(p) * w.sb);
    const h = hits.get(victim) || { dmg: 0, head: false };
    h.dmg += dmg;
    h.head ||= head;
    hits.set(victim, h);
  }
  bang(0.2 * loud(p));
  if (mp && owned(p)) gsend({ k: 'shot', n: p.name, f: [from.x, from.y, from.z].map(r2), e: ends.map(v => [v.x, v.y, v.z].map(r2)) });
  if (p === me) { kickTime = 0.09 + 0.06 * Math.min(1, w.kick); flash.visible = true; }
  else { p.shot = 0.08; burst(start.x, start.y, start.z, 0xfde047, 4, 2, 0.14); }

  for (const [victim, { dmg, head }] of hits) {
    if (owned(p)) addDmg(p, victim, dmg);
    victim.flinch = 0.25;
    let kill;
    if (owned(victim)) { applyHit(victim, dmg, head, p); kill = victim.hp <= 0; }
    else { gsend({ k: 'hit', v: victim.name, by: p.name, dmg, head }); kill = victim.hp - dmg <= 0; }
    if (p === me) {
      hitTime = kill ? 0.35 : 0.2;
      $('hit').style.color = head || kill ? '#f87171' : '#fff';
      hitSound(head, kill);
      const n = $('dmg');
      n.textContent = head && w.pellets === 1 ? 'HEADSHOT' : dmg;
      n.style.color = head ? '#f87171' : speedBonus(p) >= 8 ? '#facc15' : '#fff';
      n.getAnimations().forEach(a => a.cancel());
      n.animate([{ opacity: 1, transform: 'translate(0,0) scale(1.5)' }, { opacity: 0, transform: 'translate(12px,-34px) scale(1)' }], 700);
    }
  }
}

// RAYGUN: a continuous beam. Called every frame while the trigger is held. It hits the first enemy on the line for
// w.body (0.5) damage per tick (RAY_TICK) and burns ammo at the same rate.
let frameDt = 1 / 60;
function beam(p, dir) {
  if (p.ammo <= 0) { p.ammo = 0; return reload(p); }
  const ticks = Math.min(3, frameDt / RAY_TICK), w = p.w;
  p.ammo = Math.max(0, p.ammo - ticks);
  const from = eye(p);
  let dist = wallDistance(from, dir), victim = null;
  ray.set(from, dir);
  for (const e of players) {
    if (e.team === p.team || e.hp <= 0) continue;
    hs.center.set(e.pos.x, e.pos.y + 1.65 - e.crouch * 0.85, e.pos.z);
    const headHit = ray.intersectSphere(hs, tmp);
    if (headHit && from.distanceTo(tmp) < dist) { dist = from.distanceTo(tmp); victim = e; }
    hb.min.set(e.pos.x - 0.4, e.pos.y, e.pos.z - 0.4);
    hb.max.set(e.pos.x + 0.4, e.pos.y + 1.4 - e.crouch * 0.7, e.pos.z + 0.4);
    if (ray.intersectBox(hb, tmp) && from.distanceTo(tmp) < dist) { dist = from.distanceTo(tmp); victim = e; }
  }
  const end = from.clone().addScaledVector(dir, dist);
  p.beamEnd.copy(end);
  p.beamT = 0.07;
  p.beamSnd = (p.beamSnd || 0) - frameDt;
  if (p.beamSnd <= 0) { p.beamSnd = 0.12; tone('sawtooth', 320, 280, 0.05 * loud(p), 0.14); }
  if (mp && owned(p)) { // other computers only need to see the beam, 20 times a second
    p.beamNet = (p.beamNet || 0) - frameDt;
    if (p.beamNet <= 0) { p.beamNet = 0.05; gsend({ k: 'shot', n: p.name, b: 1, f: [from.x, from.y, from.z].map(r2), e: [[end.x, end.y, end.z].map(r2)] }); }
  }
  if (!victim) return;
  burst(end.x, end.y, end.z, 0xff5ad9, 1, 3, 0.09);
  const dmg = w.body * ticks;
  if (owned(p)) addDmg(p, victim, dmg);
  if (owned(victim)) applyHit(victim, dmg, false, p);
  else { if (!p.acc) { p.acc = {}; p.accT = 0.08; } p.acc[victim.name] = (p.acc[victim.name] || 0) + dmg; } // sent online in small batches
  if (p === me) {
    hitTime = 0.12; $('hit').style.color = '#fff'; if (victim.hp <= 0) hitSound(false, true);
    p.dispAcc = (p.dispAcc || 0) + dmg; // show the damage dealt in the last quarter second, like other weapons
    if ((p.dispT = (p.dispT ?? 0) - frameDt) <= 0) {
      const n = $('dmg');
      n.textContent = Math.max(1, Math.round(p.dispAcc));
      n.style.color = '#ff9ae9';
      n.getAnimations().forEach(a => a.cancel());
      n.animate([{ opacity: 1, transform: 'translate(0,0) scale(1.3)' }, { opacity: 0, transform: 'translate(12px,-34px) scale(1)' }], 500);
      p.dispAcc = 0;
      p.dispT = 0.25;
    }
  }
}
function flushBeam(p) {
  for (const n in p.acc) gsend({ k: 'hit', v: n, by: p.name, dmg: p.acc[n], head: false });
  p.acc = null;
}

// damage on a player this computer owns (you, or the bots if you are the host / playing solo)
function addDmg(p, victim, dmg) { // damage dealt (not more than the victim had left), counted on the computer that owns the shooter
  const d = Math.max(0, Math.min(dmg, victim.hp));
  p.rdmg += d;
  p.tdmg += d;
}
function applyHit(victim, dmg, head, by) {
  if (victim.hp <= 0) return;
  victim.hp -= dmg;
  victim.flinch = dmg < 3 ? Math.max(victim.flinch, 0.08) : 0.25;
  if (victim === me) {
    hitFrom(by);
    hurtTime = Math.max(hurtTime, dmg < 3 ? 0.15 : 0.5);
    if (dmg >= 3) tone('sine', 140, 50, 0.5, 0.25);
  }
  if (victim.hp <= 0) {
    killPlayer(victim, by, head);
    gsend({ k: 'die', v: victim.name, by: by ? by.name : '', head });
  }
}

