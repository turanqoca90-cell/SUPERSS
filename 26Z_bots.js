// ---------- BOTS ----------
// breadth-first search over the map, returns the next cell to walk to
function nextStep(from, to) {
  const key = (c, r) => r * COLS + c;
  const start = key(cellOf(from.x), cellOf(from.z));
  const goal = key(cellOf(to.x), cellOf(to.z));
  const prev = new Map([[goal, goal]]), queue = [goal]; // search backwards from the goal
  for (const cur of queue) {
    if (cur === start) break;
    const c = cur % COLS, r = Math.floor(cur / COLS);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(c + dc, r + dr);
      if (!prev.has(k) && !height(c + dc, r + dr)) { prev.set(k, cur); queue.push(k); }
    }
  }
  const n = prev.get(start) ?? goal;
  return { x: (n % COLS + 0.5) * CELL, z: (Math.floor(n / COLS) + 0.5) * CELL };
}

// Bots that climb: BFS over cells they can walk, step up (<= 2 m) or jump across a one cell gap between platforms.
function climbStep(from, to) {
  const key = (c, r) => r * COLS + c;
  const start = key(cellOf(from.x), cellOf(from.z)), goal = key(cellOf(to.x), cellOf(to.z));
  const prev = new Map([[goal, goal]]), queue = [goal];
  for (const cur of queue) {
    if (cur === start) break;
    const c = cur % COLS, r = Math.floor(cur / COLS), hc = height(c, r);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (const n of [1, 2]) {
        const nc = c + dc * n, nr = r + dr * n, hn = height(nc, nr);
        if (hn >= WALL_H) continue;
        if (n === 1) { if (hc - hn > 2.3) continue; }
        else { const hm = height(c + dc, r + dr); if (!(hn > 0 && hc - hn <= 2.3 && hm < WALL_H && hm < Math.min(hc, hn))) continue; }
        const k = key(nc, nr);
        if (!prev.has(k)) { prev.set(k, cur); queue.push(k); }
      }
    }
  }
  if (!prev.has(start)) return null;
  const n = prev.get(start), x = (n % COLS + 0.5) * CELL, z = (Math.floor(n / COLS) + 0.5) * CELL;
  return { x, z, cl: true, gap: Math.hypot(x - from.x, z - from.z) > CELL * 1.5 };
}
// no way up on foot: go to the launch pad that throws you closest to the target, wall jump up to it
function padStep(p, target) {
  let best = null, bs = Infinity;
  for (const d of PADS) {
    const bx = d.x + d.nx * CELL / 2, bz = d.z + d.nz * CELL / 2;
    const s = Math.hypot(bx - p.pos.x, bz - p.pos.z) + Math.hypot(bx + d.nx * 20 - target.pos.x, bz + d.nz * 20 - target.pos.z);
    if (s < bs) { bs = s; best = { d, bx, bz }; }
  }
  if (!best) return null;
  const { d, bx, bz } = best;
  if (Math.hypot(bx - p.pos.x, bz - p.pos.z) < 3) {
    const w = { x: d.x - d.nx, z: d.z - d.nz, cl: true, wall: true };
    p.wallStep = w;
    p.wallUntil = performance.now() + 1800;
    return w;
  }
  const s = nextStep(p.pos, { x: bx, z: bz });
  return { x: s.x, z: s.z, cl: true };
}

function botThink(p, dt) {
  const level = LEVELS[botLevel[p.name]];
  p.look -= dt;
  if (p.look <= 0 || !p.target || p.target.hp <= 0) {
    p.look = 0.12 + Math.random() * 0.1;
    p.step = null;
    let near = Infinity;
    p.target = null;
    p.sees = false;
    for (const e of players) {
      if (e.team === p.team || e.hp <= 0) continue;
      const to = eye(e).sub(eye(p)), d = to.length();
      const sees = wallDistance(eye(p), to.normalize()) > d && !smokeBlocks(eye(p), eye(e), p.team); // smoke blocks sight
      // prefer enemies it can see
      if ((sees && !p.sees) || (sees === p.sees && d < near)) { p.target = e; near = d; p.sees = sees; }
    }
  }
  const target = p.target, visible = p.sees;
  if (!target) return move(p, 0, 0, false, false, dt);

  const dx = target.pos.x - p.pos.x, dz = target.pos.z - p.pos.z, near = Math.hypot(dx, dz) || 1;
  p.yaw = Math.atan2(-dx, -dz);
  p.think -= dt;
  if (p.think <= 0) { p.think = 0.3 + Math.random() * 0.7; p.strafe = Math.random() < 0.5 ? -1 : 1; }

  let wx, wz, dash = false;
  if (visible) {
    p.react += dt;
    wx = -dz * p.strafe / near;
    wz = dx * p.strafe / near;
    if (near > 20) { wx += dx / near; wz += dz / near; }
    dash = Math.random() < dt * level.dash;
    if (p.react > level.react) {
      const aim = eye(target);
      aim.y -= (0.35 + Math.random() * 0.3) * (1 - (level.aim || 0)); // bots mostly aim for upper body (insane: head)
      const miss = level.miss + near * level.spread;
      aim.x += (Math.random() - 0.5) * miss * 2;
      aim.y += (Math.random() - 0.5) * miss;
      aim.z += (Math.random() - 0.5) * miss * 2;
      const before = p.ammo;
      shoot(p, aim.sub(eye(p)).normalize());
      if (p.ammo < before && !p.w.beam) p.cool += level.delay;
    }
  } else {
    p.react = 0;
    if (p.ammo < p.w.mag) reload(p);
    if (p.goal && Math.hypot(p.goal.x - p.pos.x, p.goal.z - p.pos.z) < CELL) p.goal = null;
    if (!p.step || Math.hypot(p.step.x - p.pos.x, p.step.z - p.pos.z) < 0.6) p.step = nextStep(p.pos, p.goal || target.pos);
    const s = p.step;
    wx = s.x - p.pos.x;
    wz = s.z - p.pos.z;
  }
  dash ||= Math.random() < dt * level.dash * 0.5; // also while travelling
  // hop around, and wall jump if they end up next to a wall
  const byWall = wallNormal(p);
  let jump = p.ground
    ? Math.random() < dt * level.flair * (byWall ? 3 : 0.4)
    : !!byWall && !p.jumpHeld && p.vel.y < 3;

  // up: the target stands higher than the bot (pillars, pyramid, platforms): climb, or use a launch pad
  const rise = target.pos.y - p.pos.y;
  if (level.abil > 0 && rise > 2) {
    if (p.ground && (!p.step?.cl || Math.hypot(p.step.x - p.pos.x, p.step.z - p.pos.z) < 0.6)) {
      p.step = climbStep(p.pos, target.pos) || (level.perfect > 0 ? padStep(p, target) : null);
    }
    const ws = !p.ground && p.wallStep && p.padCd <= 0 && performance.now() < p.wallUntil ? p.wallStep : null; // keep hugging the pad wall in the air
    const st = ws || (p.step?.cl ? p.step : null);
    if (st) {
      wx = st.x - p.pos.x;
      wz = st.z - p.pos.z;
      if (p.ground) {
        const l = Math.hypot(wx, wz) || 1, ahead = floorAt(p.pos.x + wx / l * 1.3, p.pos.z + wz / l * 1.3);
        if (st.wall || ahead > p.pos.y + 0.1 || (st.gap && ahead < p.pos.y - 1)) jump = true;
      }
    } else if (!p.ground) { wx = dx; wz = dz; } // in the air (after a pad): steer to the target
  }

  // slide: on the ground it slides while moving (a hurt-me-if-you-can dodge), in the air it dives
  p.slideWant -= dt;
  const slide = p.slideWant > 0; // held for 0.1s, so move() sees a fresh press
  if (!slide && level.slide) {
    const speed = Math.hypot(p.vel.x, p.vel.z);
    if (p.ground && p.slide <= 0 && p.slideCd <= 0 && p.dash <= 0 && speed > 4 && Math.random() < dt * level.slide * (visible ? 1 : 0.6)) p.slideWant = 0.1;
    else if (!p.ground && !p.slam && !p.gr && p.slideCd <= 0 && p.pos.y > 2.5 && p.vel.y < 0 && Math.random() < dt * level.slide * 2) p.slideWant = 0.1; // dive off high spots
  }
  // PERFECT timing: dash or jump right at the end of a slide
  if (level.perfect && timed(p) && Math.random() < level.perfect) {
    if (p.dashCd <= 0 && Math.random() < 0.5) dash = true;
    else if (!p.jumpHeld) jump = true;
  }

  // abilities
  if (p.ab && level.abil && p.abCd <= 0 && p.abUses > 0 && p.tp <= 0) {
    const roll = Math.random() < dt * level.abil * 2;
    switch (p.ab.id) {
      case 'stim': if (p.hp <= 50 && roll) useAbility(p); break;
      case 'tele': if (p.hp <= 30 && visible && roll) useAbility(p); break;
      case 'smoke': if (visible && p.flinch > 0 && roll) useAbility(p); break; // hurt: smoke up at your feet
      case 'boost': if (!visible && p.ground && Math.random() < dt * level.abil * 0.2) useAbility(p); break;
      case 'molotov': if (visible && near > 6 && roll) useAbility(p); break;
      case 'implant': if (visible && roll) useAbility(p); break;
      case 'launch': if (visible && p.flinch > 0 && roll) useAbility(p); break; // hurt: jump out of the line of fire
    }
  }
  move(p, wx, wz, jump, dash, dt, slide);
}

