// ---------- PLAYERS ----------
let players = [], me = null, score = [0, 0], roundOver = 0, playing = false, paused = false;
const $ = id => document.getElementById(id);

function makePlayer(name, team) {
  const local = name === myName, human = local || !!(mp && mp.humans[name]), ai = !human && (!mp || mp.host);
  const p = { name, team, wid: 0, w: WEAPONS[0], chosen: false, pickAt: 0, aid: 0, ab: ABILITIES[0], chosenA: false, pickAtA: 0, abUses: 0, abCd: 0, abHeld: false, tp: 0, gr: null, slideWant: 0, implant: 0, ghostT: 0, beamT: 0, beamEnd: new THREE.Vector3(), acc: null, spawn: new THREE.Vector3(), kills: 0, deaths: 0, rk: 0, rd: 0, rdmg: 0, tdmg: 0, stepD: 0, local, isBot: !human, ai, remote: !local && !ai, bot: !local, ready: false, net: null, dead: false, mesh: new THREE.Group(), pos: new THREE.Vector3(), vel: new THREE.Vector3() };
  if (p.bot) {
    const color = team ? 0xef4444 : 0x3b82f6, dark = team ? 0x7f1d1d : 0x1e3a8a, m = p.mesh;
    // legs swing from the hips
    p.legs = [-0.18, 0.18].map(x => {
      const hip = new THREE.Group();
      hip.position.set(x, 0.72, 0);
      box(0.27, 0.55, 0.3, 0x2b2f3a, 0, -0.27, 0, hip);
      box(0.29, 0.18, 0.42, 0x111111, 0, -0.63, -0.05, hip);
      m.add(hip);
      return hip;
    });
    box(0.66, 0.68, 0.4, color, 0, 1.06, 0, m);          // torso
    box(0.54, 0.42, 0.48, dark, 0, 1.08, 0, m);          // vest
    box(0.68, 0.09, 0.42, 0x111111, 0, 0.74, 0, m);      // belt
    box(0.4, 0.42, 0.4, 0xf1c7a3, 0, 1.63, 0, m);        // head
    box(0.46, 0.17, 0.46, color, 0, 1.87, 0, m);         // helmet
    box(0.34, 0.1, 0.04, 0x0f172a, 0, 1.68, -0.21, m);   // visor
    for (const side of [-1, 1]) box(0.22, 0.18, 0.3, dark, side * 0.42, 1.33, 0, m); // shoulders
    p.arms = new THREE.Group();
    p.arms.position.set(0, 1.3, 0);
    for (const side of [-1, 1]) box(0.16, 0.16, 0.55, color, side * 0.34, -0.15, -0.22, p.arms).rotation.y = side * 0.35;
    p.gunMesh = box(0.1, 0.14, 0.55, 0x374151, 0.08, -0.15, -0.55, p.arms); // gun, length set per weapon
    p.flash = box(0.24, 0.24, 0.24, 0xfde047, 0.08, -0.13, -0.95, p.arms);
    p.flash.material = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    p.flash.visible = false;
    m.add(p.arms);
    m.rotation.order = 'YXZ';
    scene.add(m);
  }
  // speed lines seen around a dashing player
  p.streaks = new THREE.Group();
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, line = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1 + (i % 3) * 0.5), white);
    line.position.set(Math.cos(a) * 0.75, 1 + Math.sin(a) * 0.95, -0.7 - (i % 4) * 0.3);
    p.streaks.add(line);
  }
  p.streaks.visible = false;
  scene.add(p.streaks);
  // grapple rope (drawn only while hooked)
  p.rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x67e8f9 }));
  p.rope.frustumCulled = false;
  p.rope.visible = false;
  scene.add(p.rope);
  p.beamMesh = new THREE.Mesh(beamGeo, beamMat); // raygun beam
  p.beamMesh.visible = false;
  p.beamMesh.frustumCulled = false;
  scene.add(p.beamMesh);
  return p;
}
const dropPlayer = p => scene.remove(p.mesh, p.streaks, p.rope, p.beamMesh);

// bots first head to one of these spots: A, mid, B

function startRound() {
  roundNum++;
  clearGore();
  clearAbilities();
  equip = 1;
  const count = [0, 0];
  for (const p of players) {
    const n = count[p.team]++;
    p.pos.set(((p.team ? COLS - 3 : 2) + 0.5) * CELL, 0, (((ROWS >> 1) - 4) + n * 2 + 0.5) * CELL);
    p.vel.set(0, 0, 0);
    p.spawn.copy(p.pos);
    Object.assign(p, {
      tp: 0, gr: null, abHeld: false, slideWant: 0, implant: 0, beamT: 0, acc: null, rk: 0, rd: 0, rdmg: 0,
      hp: 100, ammo: p.w.mag, cool: 1, reload: 0, dash: 0, dashCd: 0, ground: true, carry: 0, wallJumps: 0, kick: 0, jumpHeld: false, slide: 0, slideCd: 0, slideHeld: false, crouch: 0, padCd: 0, slideGrace: 0, slam: false, slamY: 0, slamDrop: 0, chain: 0, chainAir: false, chainT: 0, perfectDive: false, perfectSlide: false,
      net: null, dead: false, walk: 0, lines: 0, shot: 0, flinch: 0, look: 0, target: null, sees: false, step: null, yaw: p.team ? Math.PI / 2 : -Math.PI / 2, pitch: 0, react: 0, path: null, think: 0, strafe: 1
    });
    p.mesh.visible = true;
    const [c, r] = LANES[(n + p.team) % LANES.length];
    p.goal = { x: (c + 0.5) * CELL, z: (r + 0.5) * CELL };
  }
  roundOver = 0;
  endKillcam(false);
  rec.length = 0;
  lastKill = null;
  streakN = 0;
  clearDirs();
  hideBoard();
  hitTime = hurtTime = kickTime = tiltTime = dashTime = 0;
  $('msg').textContent = '';
  openPick();
}


