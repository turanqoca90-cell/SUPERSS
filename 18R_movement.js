// ---------- MOVEMENT ----------
const RADIUS = 0.45;
// direction pointing away from any wall right next to the player, or null
function wallNormal(p) {
  let x = 0, z = 0;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const reach = RADIUS + 0.4;
    if (height(cellOf(p.pos.x + dx * reach), cellOf(p.pos.z + dz * reach)) > p.pos.y + 0.5) { x -= dx; z -= dz; }
  }
  const len = Math.hypot(x, z);
  return len ? { x: x / len, z: z / len } : null;
}
// tallest block under/around a player at x,z
function floorAt(x, z) {
  let h = 0;
  for (const dx of [-RADIUS, RADIUS]) for (const dz of [-RADIUS, RADIUS])
    h = Math.max(h, height(cellOf(x + dx), cellOf(z + dz)));
  return h;
}

const timed = p => (p.slide > 0 && p.slide <= PERFECT_WIN) || p.slideGrace > 0; // inside the perfect window
function superJump(p) {
  const sp = Math.hypot(p.vel.x, p.vel.z), ns = Math.min(Math.max(28, Math.min(sp, CHAIN_MAX)), Math.max(sp * 1.4, 18)); // always at least a dash-ish speed
  const dx = sp > 0.5 ? p.vel.x / sp : -Math.sin(p.yaw), dz = sp > 0.5 ? p.vel.z / sp : -Math.cos(p.yaw);
  p.vel.x = dx * ns;
  p.vel.z = dz * ns;
  p.vel.y = JUMP * 1.45;
  p.carry = ns;
  p.slide = 0;
  p.slideGrace = 0;
  p.chainAir = true; p.chainT = CHAIN_KEEP; p.perfectSlide = false; p.slideCd = Math.min(p.slideCd, 0.1);
  effect('superjump', p);
}
function move(p, wx, wz, jump, dash, dt, slide = false) {
  const len = Math.hypot(wx, wz);
  if (len) { wx /= len; wz /= len; }
  p.dashCd -= dt;
  p.kick -= dt;
  p.slideCd -= dt;
  p.slideGrace -= dt;
  p.padCd -= dt;
  if ((p.chainT -= dt) <= 0 && (p.chain || p.chainAir)) { p.chain = 0; p.chainAir = false; }
  const pressed = jump && !p.jumpHeld; // wall jumps need a fresh press
  p.jumpHeld = jump;
  if (dash && p.dashCd <= 0) {
    const perfect = timed(p); // dash timed with the end of a slide
    p.dash = DASH_TIME * (perfect ? 1.4 : 1);
    p.slide = 0;
    p.slideGrace = 0;
    p.slam = false;
    p.gr = null;
    p.dashCd = DASH_CD;
    effect(perfect ? 'superdash' : 'dash', p);
    if (perfect) p.carry = DASH_SPEED * 1.2;
    const boost = perfect ? 1.7 : 1;
    p.vel.x = (len ? wx : -Math.sin(p.yaw)) * DASH_SPEED * boost;
    p.vel.z = (len ? wz : -Math.cos(p.yaw)) * DASH_SPEED * boost;
  }
  const slidePress = slide && !p.slideHeld;
  p.slideHeld = slide;
  if (slidePress && p.ground && p.slide <= 0 && p.slideCd <= 0 && p.dash <= 0) {
    const sp = Math.hypot(p.vel.x, p.vel.z);
    const dx = sp > 1 ? p.vel.x / sp : -Math.sin(p.yaw), dz = sp > 1 ? p.vel.z / sp : -Math.cos(p.yaw);
    const speed = Math.max(sp, SLIDE_SPEED);
    p.slide = SLIDE_TIME;
    p.perfectSlide = false;
    p.slideCd = SLIDE_CD;
    p.vel.x = dx * speed;
    p.vel.z = dz * speed;
    effect('slide', p);
  }
  if (slidePress && !p.ground && !p.slam && !p.gr && p.dash <= 0 && p.slideCd <= 0) { // slide in the air: dive
    p.slam = true;
    p.slamY = p.pos.y;
    p.perfectDive = !!p.chainAir && p.vel.y < 0 && p.pos.y - floorAt(p.pos.x, p.pos.z) <= CHAIN_AIR; // pressed right before landing after a slide jump
    p.vel.y = Math.min(p.vel.y, -SLAM_SPEED);
    effect('dive', p);
  }
  if (p.slide > 0 && !p.ground) p.slide = 0;
  const wall = pressed && !p.ground && p.wallJumps < MAX_WALL_JUMPS && wallNormal(p);
  if (wall) {
    p.wallJumps++;
    p.slam = false;
    p.gr = null;
    p.dash = 0;
    p.kick = 0.3; // briefly ignore steering so you actually fly off the wall
    const into = p.vel.x * wall.x + p.vel.z * wall.z;
    const ax = p.vel.x - into * wall.x, az = p.vel.z - into * wall.z; // movement along the wall
    const along = Math.hypot(ax, az);
    const boost = along > 1 ? Math.min(WALL_MAX, along + WALL_BOOST) / along : 1;
    p.vel.x = ax * boost + wall.x * WALL_PUSH;
    p.vel.z = az * boost + wall.z * WALL_PUSH;
    p.carry = Math.hypot(p.vel.x, p.vel.z); // this speed is kept until you land
    p.vel.y = WALL_JUMP;
    effect('walljump', p);
  }
  if (p.dash > 0) { p.dash -= dt; p.vel.y = 0; }
  else if (p.gr) { // hooked: get pulled toward the grapple point
    const g = p.gr, gx = g.x - p.pos.x, gy = g.y - (p.pos.y + 0.9), gz = g.z - p.pos.z, d = Math.hypot(gx, gy, gz) || 1;
    g.t += dt;
    if (d < 2.2 || g.t > GRAPPLE_TIME || (pressed && g.t > 0.12)) { // let go, keep the speed
      p.gr = null;
      p.vel.y = pressed ? Math.max(p.vel.y * 0.4, JUMP * 0.7) : Math.min(p.vel.y, 5); // jump off the hook for a little extra hop
      p.carry = Math.hypot(p.vel.x, p.vel.z);
      p.kick = 0.25;
    } else {
      p.vel.set(gx / d * GRAPPLE_SPEED, gy / d * GRAPPLE_SPEED, gz / d * GRAPPLE_SPEED);
      p.slide = 0;
      p.slam = false;
    }
  }
  else if (p.slide > 0) {
    p.slide -= dt;
    if (p.slide <= 0) p.slideGrace = PERFECT_GRACE;
    const sp = Math.hypot(p.vel.x, p.vel.z), ns = Math.max(SPEED * 0.6, sp - SLIDE_DECEL * (p.perfectSlide ? CHAIN_DECEL : 1) * dt);
    if (sp > 0.01) { p.vel.x *= ns / sp; p.vel.z *= ns / sp; }
    p.vel.x += wx * 6 * dt; // a little steering while sliding
    p.vel.z += wz * 6 * dt;
    p.vel.y -= GRAVITY * dt;
    if (jump && p.ground) {
      if (pressed && p.slide <= PERFECT_WIN) superJump(p); // timed at the end of the slide
      else { // slide jump keeps your speed in the air
        p.vel.y = JUMP;
        p.carry = Math.hypot(p.vel.x, p.vel.z);
        p.slide = 0;
        p.chainAir = true; p.chainT = CHAIN_KEEP; p.perfectSlide = false; p.slideCd = Math.min(p.slideCd, 0.1); // armed: slide again just before landing
        effect('jump', p);
      }
    }
  } else {
    const k = p.kick > 0 ? 0 : Math.min(1, dt * (p.ground ? 14 : 2.5)); // less control in air = keeps momentum
    const now = Math.hypot(p.vel.x, p.vel.z);
    const spd = SPEED * (p.implant > 0 ? IMPLANT_MULT : 1);
    const top = p.ground ? spd : Math.max(spd, Math.min(now, p.carry));
    const coast = !p.ground && !len && now > spd; // letting go of the keys mid-air keeps momentum
    if (!coast) {
      p.vel.x += (wx * top - p.vel.x) * k;
      p.vel.z += (wz * top - p.vel.z) * k;
    }
    p.vel.y -= GRAVITY * dt;
    if (p.slam) p.vel.y -= GRAVITY * 1.5 * dt;
    if (jump && p.ground) {
      if (p.slideGrace > 0 && pressed) superJump(p); // just after a slide ended
      else { p.vel.y = JUMP; effect('jump', p); }
    }
  }
  const nx = p.pos.x + p.vel.x * dt;
  if (floorAt(nx, p.pos.z) <= p.pos.y + 0.05) p.pos.x = nx; else p.vel.x = 0;
  const nz = p.pos.z + p.vel.z * dt;
  if (floorAt(p.pos.x, nz) <= p.pos.y + 0.05) p.pos.z = nz; else p.vel.z = 0;
  p.pos.y += p.vel.y * dt;
  const floor = floorAt(p.pos.x, p.pos.z);
  const wasAir = !p.ground;
  if (!p.ground && p.pos.y <= floor && p.vel.y < -10) effect('land', p);
  p.ground = p.pos.y <= floor;
  if (p.ground) { p.pos.y = floor; p.vel.y = 0; p.wallJumps = 0; p.carry = 0; }
  if (p.slam && p.ground) { // dive landed: slide, faster the higher you fell from and the faster you were going
    p.slam = false;
    if (wasAir && p.perfectDive) { // PERFECT SLIDE: speed grows, stacks if you keep chaining
      const sp = Math.hypot(p.vel.x, p.vel.z), speed = Math.min(CHAIN_MAX, Math.max(sp, SLIDE_SPEED) * CHAIN_BOOST + CHAIN_ADD);
      const dx = sp > 1 ? p.vel.x / sp : -Math.sin(p.yaw), dz = sp > 1 ? p.vel.z / sp : -Math.cos(p.yaw);
      p.vel.x = dx * speed;
      p.vel.z = dz * speed;
      p.chain = (p.chain || 0) + 1;
      p.chainAir = false;
      p.chainT = CHAIN_KEEP;
      p.perfectSlide = true;
      p.slide = SLIDE_TIME + 0.2;
      p.slideCd = 0;
      p.slamDrop = 0;
      effect('pslide', p);
    } else if (wasAir) {
      p.chain = 0;
      p.chainAir = false;
      const drop = Math.max(0, p.slamY - p.pos.y), sp = Math.hypot(p.vel.x, p.vel.z);
      const speed = Math.min(SLAM_MAX, SLIDE_SPEED + drop * 1.6 + sp * 0.6);
      const dx = sp > 1 ? p.vel.x / sp : -Math.sin(p.yaw), dz = sp > 1 ? p.vel.z / sp : -Math.cos(p.yaw);
      p.vel.x = dx * speed;
      p.vel.z = dz * speed;
      p.slide = SLIDE_TIME + Math.min(0.5, drop * 0.08);
      p.slideCd = SLIDE_CD;
      p.slamDrop = drop;
      effect('slam', p);
    }
    p.perfectDive = false;
  } else if (p.ground && wasAir) { p.chain = 0; p.chainAir = false; } // normal landing breaks the chain
  p.crouch += ((p.slide > 0 ? 1 : 0) - p.crouch) * Math.min(1, dt * 14);
  if (p.padCd <= 0) for (const d of PADS) { // touch a launch pad: fly off the wall
    const across = d.nx ? Math.abs(p.pos.z - d.z) : Math.abs(p.pos.x - d.x);
    const out = d.nx ? (p.pos.x - d.x) * d.nx : (p.pos.z - d.z) * d.nz;
    if (across < 1.5 && out > -0.2 && out < 3 && Math.abs(p.pos.y + 0.9 - PAD_Y) < 1.3) {
      p.vel.x = d.nx * PAD_SPEED;
      p.vel.z = d.nz * PAD_SPEED;
      p.vel.y = PAD_UP;
      p.carry = PAD_SPEED;
      p.kick = 0.35;
      p.dash = 0;
      p.slide = 0;
      p.padCd = 0.6;
      p.slam = false;
      p.ground = false;
      effect('pad', p);
      break;
    }
  }
  if (p.padCd <= 0) for (const b of BOOSTS) { // stepped on a placed boost pad
    const up = p.pos.y - b.y;
    if (Math.abs(p.pos.x - b.x) < 1.2 && Math.abs(p.pos.z - b.z) < 1.2 && up < 0.7 && up > -0.5) {
      p.vel.x = b.dx * BOOST_SPEED;
      p.vel.z = b.dz * BOOST_SPEED;
      p.vel.y = BOOST_UP;
      p.carry = BOOST_SPEED;
      p.kick = 0.3;
      p.dash = 0;
      p.slide = 0;
      p.padCd = 0.5;
      p.slam = false;
      p.gr = null;
      p.ground = false;
      effect('pad', p);
      break;
    }
  }
  if (p.ground && floor >= WALL_H - 0.01) goHome(p); // never allowed to stand on top of a wall
}

