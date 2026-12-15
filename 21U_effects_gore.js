function burst(x, y, z, color, count, speed, size = 0.1) {
  for (let i = 0; i < count && particles.length < MAX_BITS; i++) {
    const v = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.7, (Math.random() - 0.5) * speed);
    particles.push({ at: new THREE.Vector3(x, y, z), v, color, size, life: 0.45, max: 0.45 });
  }
}
function updateBits(dt) {
  let n = 0;
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    if ((q.life -= dt) <= 0) { particles.splice(i, 1); continue; }
    q.v.y -= 12 * dt;
    q.at.addScaledVector(q.v, dt);
    dummy.position.copy(q.at);
    dummy.scale.setScalar(q.size * q.life / q.max);
    dummy.updateMatrix();
    bits.setMatrixAt(n, dummy.matrix);
    bits.setColorAt(n, tint.set(q.color));
    n++;
  }
  bits.count = n;
  bits.instanceMatrix.needsUpdate = true;
  if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
}

// death: body parts fly apart over a growing pool of blood
const gibs = [], pools = [];
const beamGeo = new THREE.BoxGeometry(0.07, 0.07, 1), beamMat = new THREE.MeshBasicMaterial({ color: 0xff5ad9 });
const disc = new THREE.CircleGeometry(1, 20), blood = new THREE.MeshBasicMaterial({ color: 0x7f0000 });
function splat(x, z, size) {
  const m = new THREE.Mesh(disc, blood);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, height(cellOf(x), cellOf(z)) + 0.03 + Math.random() * 0.01, z);
  m.scale.setScalar(0.1);
  scene.add(m);
  pools.push({ m, size });
}
function explode(p) {
  const { x, y, z } = p.pos, color = p.team ? 0xef4444 : 0x3b82f6;
  if (!opt.gore) return burst(x, y + 1, z, color, 40, 8, 0.2);
  burst(x, y + 1, z, 0xdc2626, 70, 11, 0.2);
  burst(x, y + 1.4, z, 0x991b1b, 40, 7, 0.28);
  const parts = [[0.4, 0.42, 0.4, 0xf1c7a3], [0.6, 0.6, 0.4, color], [0.25, 0.6, 0.28, 0x2b2f3a],
    [0.25, 0.6, 0.28, 0x2b2f3a], [0.16, 0.5, 0.16, color], [0.16, 0.5, 0.16, color]];
  for (let i = 0; i < 16; i++) {
    const [w, h, d, c] = parts[i] || [0.16, 0.14, 0.18, 0x991b1b]; // rest are red chunks
    const m = box(w, h, d, c, x, y + 1 + Math.random() * 0.6, z);
    const v = new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 6, (Math.random() - 0.5) * 8);
    gibs.push({ m, v, spin: (Math.random() - 0.5) * 14, rest: false });
  }
  splat(x, z, 1.4);
  for (let i = 0; i < 7; i++) {
    const sx = x + (Math.random() - 0.5) * 4, sz = z + (Math.random() - 0.5) * 4;
    if (!height(cellOf(sx), cellOf(sz))) splat(sx, sz, 0.15 + Math.random() * 0.35);
  }
}
function updateGore(dt) {
  for (const g of gibs) {
    if (g.rest) continue;
    const at = g.m.position;
    g.v.y -= 20 * dt;
    const nx = at.x + g.v.x * dt, nz = at.z + g.v.z * dt;
    if (height(cellOf(nx), cellOf(nz)) > at.y) g.v.x = g.v.z = 0; // hit a wall
    else { at.x = nx; at.z = nz; }
    at.y += g.v.y * dt;
    g.m.rotation.x += g.spin * dt;
    g.m.rotation.z += g.spin * 0.7 * dt;
    const floor = height(cellOf(at.x), cellOf(at.z)) + 0.15;
    if (at.y <= floor) { at.y = floor; g.rest = true; splat(at.x, at.z, 0.25); }
  }
  for (const q of pools) if (q.m.scale.x < q.size) q.m.scale.setScalar(Math.min(q.size, q.m.scale.x + dt * 3));
}
function clearGore() {
  for (const q of [...gibs, ...pools]) scene.remove(q.m);
  gibs.length = pools.length = 0;
}

let kickTime = 0, tiltTime = 0, tiltSide = 0, dashTime = 0;
const waves = []; // expanding rings on the floor
function wave(x, y, z, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.7, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.05, z);
  scene.add(m);
  waves.push({ m, t: 0 });
}
function updateWaves(dt) {
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i], k = (w.t += dt) / 0.45;
    w.m.scale.setScalar(1 + k * 7);
    w.m.material.opacity = 0.9 * Math.max(0, 1 - k);
    if (k >= 1) { scene.remove(w.m); w.m.geometry.dispose(); w.m.material.dispose(); waves.splice(i, 1); }
  }
}
function popup(text, color) { // small word low on screen, out of the way
  const n = $('tag');
  n.textContent = text;
  n.style.color = color;
  n.getAnimations().forEach(a => a.cancel());
  n.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], 700);
}
function effect(type, p) {
  const v = loud(p), { x, y, z } = p.pos;
  if (type === 'dash') {
    noise(0.5 * v, 0.3, 400, 3000);
    if (p === me) dashTime = 0.3;
    else burst(x, y + 0.8, z, 0x93c5fd, 8, 3, 0.18);
  } else if (type === 'walljump') {
    tone('square', 250, 700, 0.12 * v, 0.12);
    noise(0.3 * v, 0.12, 900, 300);
    burst(x, y + 0.3, z, 0xe2e8f0, 14, 6, 0.14);
    if (p === me) { tiltTime = 0.3; tiltSide = Math.sign(p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw)); }
  } else if (type === 'superdash') {
    tone('sawtooth', 120, 2400, 0.2 * v, 0.35);
    noise(0.6 * v, 0.35, 500, 5000);
    burst(x, y + 0.9, z, 0xfde047, 30, 12, 0.2);
    wave(x, y, z, 0xfde047);
    if (p === me) { dashTime = 0.6; popup('PERFECT DASH', '#fde047'); }
  } else if (type === 'superjump') {
    tone('sine', 300, 1800, 0.2 * v, 0.3);
    noise(0.35 * v, 0.25, 800, 4000);
    burst(x, y + 0.2, z, 0xf0abfc, 24, 9, 0.18);
    wave(x, y, z, 0xf0abfc);
    if (p === me) { dashTime = 0.4; popup('PERFECT JUMP', '#f0abfc'); }
  } else if (type === 'dive') {
    noise(0.3 * v, 0.3, 2500, 300);
  } else if (type === 'slam') {
    const big = Math.min(1, p.slamDrop / 6);
    tone('sine', 160, 40, 0.4 * v, 0.3);
    noise(0.5 * v, 0.3, 400, 60);
    burst(x, y + 0.1, z, 0xd6c7a1, 10 + Math.round(big * 25), 5 + big * 6, 0.14);
    wave(x, y, z, 0xfb923c);
    if (p === me) landTime = 0.25;
  } else if (type === 'pad') {
    tone('sawtooth', 200, 1200, 0.15 * v, 0.3);
    noise(0.4 * v, 0.3, 600, 3500);
    burst(x, y + 0.9, z, 0x22d3ee, 24, 9, 0.16);
    if (p === me) dashTime = 0.3;
  } else if (type === 'slide') {
    noise(0.35 * v, 0.6, 1500, 200);
    burst(x, y + 0.1, z, 0xd6c7a1, 10, 4, 0.12);
  } else if (type === 'jump') {
    noise(0.15 * v, 0.1, 500, 900);
  } else if (type === 'land') {
    noise(0.4 * v, 0.14, 250, 80);
    if (p === me) landTime = 0.2;
    burst(x, y + 0.05, z, 0xcbd5e1, 8, 4, 0.1);
  } else if (type === 'grapple') {
    tone('square', 500, 1500, 0.12 * v, 0.14);
    noise(0.3 * v, 0.14, 2500, 900);
    if (p.gr) burst(p.gr.x, p.gr.y, p.gr.z, 0x67e8f9, 12, 5, 0.12);
    if (p === me) dashTime = 0.15;
  } else if (type === 'stim') {
    tone('sine', 500, 1300, 0.2 * v, 0.25);
    tone('sine', 700, 1700, 0.12 * v, 0.2, 0.1);
    burst(x, y + 1, z, 0xf472b6, 26, 5, 0.15);
    wave(x, y, z, 0xf472b6);
    if (p === me) popup('+' + (p.healed || STIM_HEAL) + ' HP', '#f472b6');
  } else if (type === 'telestart') {
    tone('sine', 200, 1800, 0.18 * v, TELE_WIND);
    wave(x, y, z, 0xc084fc);
    if (p === me) popup('TELEPORTING...', '#c084fc');
  } else if (type === 'tele') {
    tone('sawtooth', 1800, 90, 0.18 * v, 0.3);
    noise(0.4 * v, 0.3, 4000, 300);
    burst(x, y + 1, z, 0xc084fc, 40, 9, 0.2);
    wave(x, y, z, 0xe9d5ff);
  } else if (type === 'pslide') {
    tone('sine', 500, 2200, 0.2 * v, 0.3);
    noise(0.5 * v, 0.4, 1500, 300);
    burst(x, y + 0.1, z, 0xfde047, 14 + Math.min(20, (p.chain || 1) * 4), 8, 0.16);
    wave(x, y, z, 0xfde047);
    if (p === me) { dashTime = 0.3 + Math.min(0.3, (p.chain || 1) * 0.05); landTime = 0.15; popup('PERFECT SLIDE x' + p.chain, '#fde047'); }
  } else if (type === 'implant') {
    tone('sawtooth', 80, 900, 0.2 * v, 0.4);
    tone('sine', 1200, 300, 0.12 * v, 0.5, 0.1);
    burst(x, y + 1, z, 0x38bdf8, 30, 8, 0.18);
    wave(x, y, z, 0x38bdf8);
    if (p === me) { dashTime = 0.4; popup('IMPLANT ONLINE', '#38bdf8'); }
  } else if (type === 'launch') {
    tone('square', 200, 1100, 0.16 * v, 0.25);
    noise(0.3 * v, 0.25, 900, 200);
    burst(x, y + 0.2, z, 0xa3e635, 26, 7, 0.16);
    wave(x, y, z, 0xd9f99d);
    if (p === me) { dashTime = 0.25; popup('LAUNCH', '#a3e635'); }
  } else if (type === 'boostplace') {
    tone('square', 300, 700, 0.12 * v, 0.1);
    burst(x, y + 0.1, z, 0x4ade80, 10, 4, 0.12);
  }
}
function hitSound(head, kill) {
  tone('square', head ? 1800 : 1100, head ? 1400 : 900, 0.15, 0.07);
  if (kill) tone('triangle', 900, 1600, 0.25, 0.15, 0.08);
}

// screen effects, faded out in the game loop
let hitTime = 0, hurtTime = 0;

