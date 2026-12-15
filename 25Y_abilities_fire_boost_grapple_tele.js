// --- molotov: a giant fire zone that burns enemies standing in it (each computer burns the players it owns)
function makeFire(x, y, z, team, by) {
  const group = new THREE.Group(), mats = [], base = [0.4, 0.3, 0.9];
  const layer = (color, opacity, scale, geo) => {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }), m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.scale.setScalar(scale);
    group.add(m);
    mats.push(mat);
  };
  layer(0xff5a14, base[0], MOLOTOV_R, disc);
  layer(0xffc933, base[1], MOLOTOV_R * 0.6, disc);
  layer(0xffd27a, base[2], MOLOTOV_R, fireRing);
  group.position.set(x, y + 0.08, z);
  scene.add(group);
  FIRES.push({ x, y, z, team, by, t: 0, tick: 0.1, puff: 0, group, mats, base });
  const d = Math.hypot(x - me.pos.x, z - me.pos.z) + 1;
  noise(Math.min(0.6, 10 / d * 0.4), 0.8, 700, 120);
  tone('sawtooth', 220, 60, Math.min(0.3, 6 / d * 0.2), 0.4);
}
const fireRing = new THREE.RingGeometry(0.94, 1, 48);
function updateFires(dt) {
  for (let i = FIRES.length - 1; i >= 0; i--) {
    const f = FIRES[i];
    f.t += dt;
    if (f.t >= MOLOTOV_LIFE) { scene.remove(f.group); for (const m of f.mats) m.dispose(); FIRES.splice(i, 1); continue; }
    const fade = Math.min(1, MOLOTOV_LIFE - f.t, f.t / 0.3 + 0.1) * (0.85 + 0.15 * Math.sin(f.t * 14));
    f.mats.forEach((m, k) => m.opacity = f.base[k] * fade);
    if ((f.puff -= dt) <= 0) { // flames
      f.puff = 0.05;
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * MOLOTOV_R, px = f.x + Math.cos(a) * r, pz = f.z + Math.sin(a) * r;
        if (height(cellOf(px), cellOf(pz)) <= f.y + 0.1) burst(px, f.y + 0.3, pz, Math.random() < 0.5 ? 0xff8a1f : 0xffd23f, 1, 3, 0.3);
      }
    }
    if ((f.tick -= dt) <= 0) {
      f.tick = 0.1;
      const killer = byName(f.by);
      for (const e of players) {
        if (e.team === f.team || e.hp <= 0 || !owned(e)) continue;
        const dx = e.pos.x - f.x, dz = e.pos.z - f.z, up = e.pos.y - f.y;
        if (dx * dx + dz * dz > MOLOTOV_R * MOLOTOV_R || up > 3 || up < -1.6) continue;
        const a = new THREE.Vector3(f.x, f.y + 1, f.z), to = eye(e).sub(a), d = to.length();
        if (wallDistance(a, to.normalize()) < d) continue; // walls block the fire
        applyHit(e, MOLOTOV_DPS * 0.1, false, killer);
      }
    }
  }
}

// --- implant: blue afterimages left behind while it is active
const ghostParts = [[0.27, 0.72, 0.3, -0.18, 0.36, 0], [0.27, 0.72, 0.3, 0.18, 0.36, 0], [0.66, 0.68, 0.4, 0, 1.06, 0], [0.4, 0.42, 0.4, 0, 1.63, 0], [0.16, 0.16, 0.55, -0.34, 1.15, -0.22], [0.16, 0.16, 0.55, 0.34, 1.15, -0.22]];
const ghostGeos = ghostParts.map(([w, h, d]) => new THREE.BoxGeometry(w, h, d));
function spawnGhost(p) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  ghostParts.forEach(([w, h, d, x, y, z], i) => {
    const m = new THREE.Mesh(ghostGeos[i], mat);
    m.position.set(x, y, z);
    g.add(m);
  });
  g.position.copy(p.pos);
  g.rotation.y = p.yaw;
  scene.add(g);
  ghosts.push({ g, mat, t: GHOST_LIFE });
}
function updateGhosts(dt) {
  for (let i = ghosts.length - 1; i >= 0; i--) {
    const q = ghosts[i];
    q.t -= dt;
    q.mat.opacity = 0.6 * Math.max(0, q.t / GHOST_LIFE);
    if (q.t <= 0) { scene.remove(q.g); q.mat.dispose(); ghosts.splice(i, 1); }
  }
}

// --- boost pads
function addBoost(x, y, z, dx, dz, owner) {
  const mesh = new THREE.Mesh(boostGeo, boostMat);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-Math.PI / 2, Math.atan2(-dx, -dz), 0);
  mesh.position.set(x, y + 0.06, z);
  scene.add(mesh);
  BOOSTS.push({ x, y, z, dx, dz, mesh, owner });
  const mine = BOOSTS.filter(b => b.owner === owner);
  if (mine.length > BOOST_MAX) { scene.remove(mine[0].mesh); BOOSTS.splice(BOOSTS.indexOf(mine[0]), 1); } // oldest goes
  effect('boostplace', { pos: { x, y, z }, name: owner });
}
function placeBoost(p) {
  if (!p.ground) return false;
  let x = p.pos.x - Math.sin(p.yaw) * 2.2, z = p.pos.z - Math.cos(p.yaw) * 2.2, y = height(cellOf(x), cellOf(z));
  let under = false;
  if (y !== p.pos.y) { x = p.pos.x; z = p.pos.z; y = p.pos.y; under = true; } // wall or step ahead: put it under your feet
  const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
  addBoost(x, y, z, dx, dz, p.name);
  if (under) p.padCd = 0.6; // don't launch yourself the moment you place it under your own feet
  gsend({ k: 'ab', n: p.name, a: 'boost', x: r2(x), y: r2(y), z: r2(z), dx: r2(dx), dz: r2(dz) });
  return true;
}

// --- grapple
function fireGrapple(p, dir) {
  const from = eye(p), dist = wallDistance(from, dir);
  if (dist > GRAPPLE_RANGE) return false;
  const hit = from.clone().addScaledVector(dir, dist);
  hit.y = Math.min(hit.y, GRAPPLE_MAX_Y);
  p.gr = { x: hit.x, y: hit.y, z: hit.z, t: 0 };
  p.slide = 0;
  p.slam = false;
  p.dash = 0;
  effect('grapple', p);
  gsend({ k: 'ab', n: p.name, a: 'grapple', x: r2(hit.x), y: r2(hit.y), z: r2(hit.z) });
  return true;
}

// --- teleporter (wind-up, then back to spawn)
function teleStep(p, dt) {
  p.tp -= dt;
  p.fx = (p.fx || 0) - dt;
  if (p.fx <= 0) { p.fx = 0.2; wave(p.pos.x, p.pos.y, p.pos.z, 0xc084fc); burst(p.pos.x, p.pos.y + 1, p.pos.z, 0xc084fc, 3, 3, 0.12); }
  if (p.tp > 0) return;
  p.tp = 0;
  if (!owned(p)) return; // other players' copies wait for the 'tele2' message
  effect('tele', p);
  goHome(p);
  effect('tele', p);
  gsend({ k: 'ab', n: p.name, a: 'tele2', x: r2(p.pos.x), z: r2(p.pos.z) });
}

function useAbility(p) {
  const ab = p.ab;
  if (!ab || p.hp <= 0 || p.abCd > 0 || p.abUses <= 0 || p.tp > 0) return false;
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
  let ok = true, why = 'NO TARGET';
  switch (ab.id) {
    case 'grapple': ok = fireGrapple(p, dir); break;
    case 'smoke': throwSmoke(p, dir, p.ai ? 3 : SMOKE_THROW); break;
    case 'molotov': {
      const far = p.target ? Math.hypot(p.target.pos.x - p.pos.x, p.target.pos.z - p.pos.z) : 8;
      throwSmoke(p, dir, p.ai ? Math.max(6, Math.min(MOLOTOV_THROW, far * 3.2)) : MOLOTOV_THROW, 'molotov');
      break;
    }
    case 'implant':
      ok = p.implant <= 0;
      why = 'ALREADY ACTIVE';
      if (ok) { p.implant = IMPLANT_TIME; effect('implant', p); gsend({ k: 'ab', n: p.name, a: 'implant' }); }
      break;
    case 'launch': // straight up, keeps your sideways speed; resets a fall so it also works in the air
      p.vel.y = LAUNCH_UP;
      p.ground = false;
      p.slam = false; p.gr = null; p.slide = 0; p.dash = 0;
      p.carry = Math.max(p.carry || 0, Math.hypot(p.vel.x, p.vel.z));
      effect('launch', p);
      gsend({ k: 'ab', n: p.name, a: 'launch' });
      break;
    case 'boost': ok = placeBoost(p); why = 'MUST BE ON THE GROUND'; break;
    case 'stim': {
      ok = p.hp < 100;
      why = 'HEALTH IS FULL';
      if (ok) {
        const healed = Math.min(100, p.hp + STIM_HEAL) - p.hp;
        p.hp += healed;
        p.healed = healed;
        effect('stim', p);
        gsend({ k: 'ab', n: p.name, a: 'stim' });
      }
      break;
    }
    case 'tele':
      p.tp = TELE_WIND;
      effect('telestart', p);
      gsend({ k: 'ab', n: p.name, a: 'tele' });
      break;
  }
  if (!ok) { if (p === me) popup(why, '#fca5a5'); return false; }
  p.abUses--;
  p.abCd = ab.cd;
  return true;
}

// what other computers tell us about abilities used by players they own
function remoteAbility(m) {
  const th = byName(m.n);
  if (m.a === 'smoke') return makeSmoke(m.x, m.y, m.z, th ? th.team : 0);
  if (m.a === 'molotov') return makeFire(m.x, m.y, m.z, th ? th.team : 0, m.n);
  const p = th;
  if (!p || owned(p) || p.hp <= 0) return;
  switch (m.a) {
    case 'grapple': p.gr = { x: m.x, y: m.y, z: m.z, t: 0 }; effect('grapple', p); break;
    case 'boost': addBoost(m.x, m.y, m.z, m.dx, m.dz, p.name); break;
    case 'stim': p.healed = STIM_HEAL; effect('stim', p); break;
    case 'implant': p.implant = IMPLANT_TIME; effect('implant', p); break;
    case 'launch': effect('launch', p); break;
    case 'tele': p.tp = TELE_WIND; effect('telestart', p); break;
    case 'tele2':
      effect('tele', p);
      p.tp = 0;
      p.pos.set(m.x, 0, m.z);
      (p.net ||= new THREE.Vector3()).set(m.x, 0, m.z);
      effect('tele', p);
      break;
  }
}

