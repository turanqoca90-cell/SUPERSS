// ---------- ABILITIES ----------
// useAbility(p) is the one entry point: you (E key / ABILITY button) and bots both call it.
// Online: the owner of a player runs the ability and sends a small 'ab' event so everyone else sees it (remoteAbility).
const BOOSTS = [], SMOKES = [], grenades = [], FIRES = [], ghosts = [];
const smokeGeo = new THREE.SphereGeometry(1, 14, 10), smokeMat = new THREE.MeshLambertMaterial({ color: 0xc9ced6, side: THREE.DoubleSide });
const smokeMatSee = new THREE.MeshLambertMaterial({ color: 0xc9ced6, side: THREE.DoubleSide, transparent: true, opacity: SMOKE_SEE, depthWrite: false }); // your own team's smoke
const boostTex = texture(g => {
  g.fillStyle = '#4ade80';
  for (const y of [4, 44, 84]) { g.beginPath(); g.moveTo(64, y); g.lineTo(112, y + 34); g.lineTo(112, y + 48); g.lineTo(64, y + 14); g.lineTo(16, y + 48); g.lineTo(16, y + 34); g.fill(); }
  g.strokeStyle = '#bbf7d0'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
}, '#052e16');
const boostMat = new THREE.MeshBasicMaterial({ map: boostTex }), boostGeo = new THREE.PlaneGeometry(2.4, 2.4);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

function clearAbilities() {
  for (const b of BOOSTS) scene.remove(b.mesh);
  for (const s of SMOKES) scene.remove(s.group);
  for (const g of grenades) scene.remove(g.mesh);
  for (const f of FIRES) { scene.remove(f.group); for (const m of f.mats) m.dispose(); }
  for (const q of ghosts) { scene.remove(q.g); q.mat.dispose(); }
  BOOSTS.length = SMOKES.length = grenades.length = FIRES.length = ghosts.length = 0;
}
function goHome(p) { // back to the spawn spot
  p.pos.copy(p.spawn);
  p.vel.set(0, 0, 0);
  p.ground = true;
  p.gr = null;
  p.slide = 0;
  p.slam = false;
  p.dash = 0;
  if (p.net) p.net.copy(p.pos);
}

// --- smoke
function makeSmoke(x, y, z, team) {
  const group = new THREE.Group();
  group.position.set(x, y + 1.3, z);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(smokeGeo, smokeMat), r = SMOKE_R * (i ? 0.5 + Math.random() * 0.2 : 0.85);
    m.scale.setScalar(r);
    if (i) m.position.set((Math.random() - 0.5) * SMOKE_R * 0.9, (Math.random() - 0.3) * SMOKE_R * 0.5, (Math.random() - 0.5) * SMOKE_R * 0.9);
    group.add(m);
  }
  group.scale.setScalar(0.05);
  scene.add(group);
  SMOKES.push({ x, y: y + 1.3, z, r: SMOKE_R, t: 0, k: 0.05, group, team, friend: null });
  const d = Math.hypot(x - me.pos.x, z - me.pos.z) + 1;
  noise(Math.min(0.6, 8 / d * 0.4), 0.6, 900, 120);
  tone('sine', 120, 50, Math.min(0.4, 6 / d * 0.3), 0.3);
}
function updateSmokes(dt) {
  for (let i = SMOKES.length - 1; i >= 0; i--) {
    const s = SMOKES[i];
    s.t += dt;
    s.k = Math.min(1 - (1 - Math.min(1, s.t / 0.6)) ** 2, Math.max(0.01, (SMOKE_LIFE - s.t) / 1.5)); // puffs up, thins out at the end
    s.group.scale.setScalar(s.k);
    s.group.rotation.y += dt * 0.15;
    const friend = s.team === me.team; // the thrower's team sees through it, the enemy sees a solid cloud
    if (s.friend !== friend) { s.friend = friend; for (const m of s.group.children) m.material = friend ? smokeMatSee : smokeMat; }
    if (s.t >= SMOKE_LIFE) { scene.remove(s.group); SMOKES.splice(i, 1); }
  }
}
// does a smoke cloud sit on the line from a to b? (used by bots so they can't see through it)
function smokeBlocks(a, b, team) {
  for (const s of SMOKES) {
    if (s.team === team) continue; // the thrower's team sees through its own smoke
    const r = s.r * s.k * 0.85;
    if (r < 0.6) continue;
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, len2 = abx * abx + aby * aby + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((s.x - a.x) * abx + (s.y - a.y) * aby + (s.z - a.z) * abz) / len2));
    const dx = a.x + abx * t - s.x, dy = a.y + aby * t - s.y, dz = a.z + abz * t - s.z;
    if (dx * dx + dy * dy + dz * dz < r * r) return true;
  }
  return false;
}
function throwSmoke(p, dir, speed, kind = 'smoke') {
  const from = eye(p).addScaledVector(dir, 0.6);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshLambertMaterial({ color: kind === 'smoke' ? 0x4b5563 : 0xf97316 }));
  mesh.position.copy(from);
  scene.add(mesh);
  grenades.push({ mesh, pos: from.clone(), vel: dir.clone().multiplyScalar(speed).add(new THREE.Vector3(0, 3.5, 0)), t: 0, by: p.name, kind, team: p.team });
  noise(0.2 * loud(p), 0.15, 1500, 500);
}
function updateGrenades(dt) { // only grenades thrown by players this computer owns; everyone else just gets the cloud
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.t += dt;
    g.vel.y -= 24 * dt;
    const nx = g.pos.x + g.vel.x * dt, nz = g.pos.z + g.vel.z * dt;
    if (height(cellOf(nx), cellOf(nz)) > g.pos.y) { g.vel.x *= -0.35; g.vel.z *= -0.35; } // bounce off walls
    else { g.pos.x = nx; g.pos.z = nz; }
    g.pos.y += g.vel.y * dt;
    const floor = height(cellOf(g.pos.x), cellOf(g.pos.z)) + 0.17;
    g.mesh.position.copy(g.pos);
    if (g.pos.y <= floor || g.t > 1.8) {
      g.pos.y = Math.max(floor, g.pos.y);
      const y = height(cellOf(g.pos.x), cellOf(g.pos.z));
      scene.remove(g.mesh);
      grenades.splice(i, 1);
      if (g.kind === 'molotov') makeFire(g.pos.x, y, g.pos.z, g.team, g.by); else makeSmoke(g.pos.x, y, g.pos.z, g.team);
      gsend({ k: 'ab', n: g.by, a: g.kind, x: r2(g.pos.x), y: r2(y), z: r2(g.pos.z) });
    }
  }
}

