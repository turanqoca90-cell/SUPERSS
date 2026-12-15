// ---------- LAUNCH PADS (high on walls: wall jump up to touch one, it flings you forward) ----------
const padTex = texture(g => {
  for (const [r, c] of [[58, '#22d3ee'], [42, '#0f172a'], [30, '#22d3ee'], [16, '#0f172a'], [8, '#f0abfc']]) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(64, 64, r, 0, 7);
    g.fill();
  }
}, '#0f172a');
const padMat = new THREE.MeshBasicMaterial({ map: padTex });
function addPad(fc, fr, dx, dz) { // floor cell, and which way the wall is
  if (MAP[fr]?.[fc] !== '.' || MAP[fr + dz]?.[fc + dx] !== '#') return console.warn('bad pad spot', fc, fr);
  const fx = (fc + 0.5) * CELL + dx * CELL / 2, fz = (fr + 0.5) * CELL + dz * CELL / 2; // centre of the wall face
  PADS.push({ x: fx, z: fz, nx: -dx, nz: -dz });
  const size = dx ? [0.12, 1.8, 1.8] : [1.8, 1.8, 0.12], halo = dx ? [0.1, 2.8, 2.8] : [2.8, 2.8, 0.1];
  const pad = new THREE.Mesh(new THREE.BoxGeometry(...size), padMat);
  pad.position.set(fx - dx * 0.07, PAD_Y, fz - dz * 0.07);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(...halo), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(fx - dx * 0.05, PAD_Y, fz - dz * 0.05);
  scene.add(pad, glow);
  const k = PADS.length;
  movers.push(t => { glow.material.opacity = 0.35 + 0.25 * Math.sin(t * 4 + k); });
}

function flagPoles(list) {
  for (const [c, r, color] of list) {
    const x = c * CELL, z = r * CELL, pole = new THREE.Group();
    box(0.18, 7, 0.18, 0x44403c, 0, 3.5, 0, pole);
    const cloth = [0, 1, 2, 3].map(i => box(0.6, 1.5, 0.05, color, 0.3 + i * 0.6, 6, 0, pole));
    pole.position.set(x, WALL_H + 3, z);
    scene.add(pole);
    movers.push(t => cloth.forEach((m, i) => { m.position.z = Math.sin(t * 4 + i * 1.2 + c) * 0.1 * i; m.position.y = 6 - i * 0.05; }));
  }
}
function clouds(n, color = 0xffffff, y = 42) {
  for (let i = 0; i < n; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 4; k++) box(9 - k, 2 + k % 2, 5, color, k * 4 - 6, (k % 2) * 1.2, (k % 3) * 2, cloud);
    cloud.position.set(i * 37 % 300 - 80, y + (i % 3) * 5, i * 53 % 200 - 60);
    scene.add(cloud);
    movers.push((t, dt) => { cloud.position.x += dt * 1.2; if (cloud.position.x > 220) cloud.position.x = -90; });
  }
}
function birds(n, color, cx, cz) {
  for (let i = 0; i < n; i++) {
    const bird = new THREE.Group();
    const wings = [-1, 1].map(side => box(0.8, 0.06, 0.25, color, side * 0.38, 0, 0, bird));
    scene.add(bird);
    movers.push(t => {
      const a = t * 0.35 + i, radius = 9 + i * 2;
      bird.position.set(cx + Math.cos(a) * radius, WALL_H + 11 + i % 3 + Math.sin(t + i), cz + Math.sin(a) * radius);
      bird.rotation.y = -a;
      wings.forEach((w, k) => w.rotation.z = Math.sin(t * 8 + i) * 0.5 * (k ? 1 : -1));
    });
  }
}
// pads are given for the blue half and mirrored for red
function mirrorPads(list) { for (const [c, r, dx, dz] of list) { addPad(c, r, dx, dz); addPad(COLS - 1 - c, r, -dx, dz); } }
// wall decorations shared by the new maps: pick(c, r, side, dx, dz, put, area) draws one
function wallDetails(area, draw) {
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    if (MAP[r][c] !== '#') continue;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz], side) => {
      if (MAP[r + dz]?.[c + dx] !== '.') return;
      const put = (w, h, out, color, y, mk = box) => mk(dx ? out : w, h, dz ? out : w, color,
        (c + 0.5 + dx * 0.5) * CELL + dx * out / 2, y, (r + 0.5 + dz * 0.5) * CELL + dz * out / 2);
      draw((c * 7 + r * 13 + side * 5) % 9, area(c + dx, r + dz), put);
    });
  }
}
// merge neighbouring blocks into big ones (AREAS = looks, area = which look where, deco = extras on top of walls)
function buildWalls(AREAS, area, deco) {
const used = MAP.map(row => [...row].map(t => t === '.'));
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  if (used[r][c]) continue;
  const t = MAP[r][c], free = (x, y) => MAP[y]?.[x] === t && !used[y][x] && area(x, y) === area(c, r);
  let w = 1, d = 1;
  while (free(c + w, r)) w++;
  while ([...Array(w).keys()].every(i => free(c + i, r + d))) d++;
  for (let y = r; y < r + d; y++) used[y].fill(true, c, c + w);
  const h = height(c, r), x = (c + w / 2) * CELL, z = (r + d / 2) * CELL, look = AREAS[area(c, r)];
  solids.push(new THREE.Box3(new THREE.Vector3(c * CELL, 0, r * CELL), new THREE.Vector3((c + w) * CELL, h, (r + d) * CELL)));
  if (h < 2) { block(w * CELL, h, d * CELL, 0xd08a3e, x, h / 2, z, TEX.crate, CELL / 2); continue; }
  if (h < 3) { // platform with a bright edge so it reads as climbable
    block(w * CELL, h, d * CELL, look.wall, x, h / 2, z, TEX.plate, CELL);
    box(w * CELL + 0.1, 0.14, d * CELL + 0.1, 0xffd23f, x, h - 0.07, z);
    box(w * CELL - 0.3, 0.02, d * CELL - 0.3, look.trim, x, h + 0.01, z);
    continue;
  }
  if (h < WALL_H - 0.5) { // jungle tier: stone block with a glowing lip so it reads as somewhere you can stand
    block(w * CELL, h, d * CELL, look.wall, x, h / 2, z, look.tex);
    neon(w * CELL + 0.1, 0.14, d * CELL + 0.1, look.edge, x, h - 0.07, z);
    box(w * CELL - 0.4, 0.03, d * CELL - 0.4, look.trim, x, h + 0.015, z);
    continue;
  }
  block(w * CELL, h, d * CELL, look.wall, x, h / 2, z, look.tex);
  box(w * CELL + 0.2, 0.35, d * CELL + 0.2, look.trim, x, h + 0.1 + (c % 4) * 0.004, z); // roof trim
  deco && deco(look, c, r, w, d, h, x, z);
}
}
