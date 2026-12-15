function buildBazaar() {
  beginMap(MAP_BAZAAR, 0x87b5e0, [0xf3d9b8, 80, 240], [0xffffff, 0x445566, 2], [[20, 5], [19, 10], [19, 22]]);
// each part of the map has its own look
const AREAS = {
  a:    { wall: 0xe8c48a, tex: TEX.plaster, trim: 0xb5542f },
  b:    { wall: 0x8fa9b8, tex: TEX.metal,   trim: 0x3d4a57 },
  mid:  { wall: 0xc9c2b4, tex: TEX.stone,   trim: 0x6d6456 },
  blue: { wall: 0x7fa3d6, tex: TEX.brick,   trim: 0x274a80 },
  red:  { wall: 0xd98a7a, tex: TEX.brick,   trim: 0x80302a },
};
const area = (c, r) => (c < 6 || c > 34) && r >= 7 && r <= 17 ? (c < 20 ? 'blue' : 'red') : r < 7 ? 'a' : r > 16 ? 'b' : 'mid';

makeSky('#3f7fd0', '#f3d9b8');
floor(0xaaa294, TEX.cobble);
zone(1, 1, 39, 6, 0xe3bd7e, TEX.sand);
zone(1, 17, 39, 23, 0x7d8b96, TEX.plate, 0.012);
zone(1, 7, 5, 17, 0x6f97cc, TEX.tile, 0.014);
zone(35, 7, 39, 17, 0xcc7f73, TEX.tile, 0.014);
zone(16, 9, 24, 15, 0xd8ccb4, TEX.tile, 0.016); // mid courtyard
// bomb-site style markings
for (const [c1, r1, c2, r2, color] of [[16, 1, 24, 6, 0xffb23e], [17, 18, 23, 22, 0xa77bff]]) {
  const x1 = c1 * CELL, x2 = (c2 + 1) * CELL, z1 = r1 * CELL, z2 = (r2 + 1) * CELL;
  for (const z of [z1, z2]) box(x2 - x1, 0.02, 0.35, color, (x1 + x2) / 2, 0.035, z);
  for (const x of [x1, x2]) box(0.35, 0.02, z2 - z1, color, x, 0.035, (z1 + z2) / 2);
}

buildWalls(AREAS, area, (look, c, r, w, d, h, x, z) => {
  if (w >= 2 && d >= 2) { // upper floor with windows, so the skyline isn't flat
    const up = 2.5 + (c * 3 + r) % 4;
    block(w * CELL - 1, up, d * CELL - 1, look.wall, x, h + up / 2, z, TEX.window, 2.5);
    box(w * CELL - 0.6, 0.3, d * CELL - 0.6, look.trim, x, h + up + 0.15, z);
  }
});
// details stuck to the walls: lamps, banners, pipes, vents
for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
  if (MAP[r][c] !== '#') continue;
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz], side) => {
    if (MAP[r + dz]?.[c + dx] !== '.') return;
    const pick = (c * 7 + r * 13 + side * 5) % 11, type = area(c + dx, r + dz);
    // w = along the wall, out = how far it sticks out
    const put = (w, h, out, color, y, shift = 0) => box(dx ? out : w, h, dz ? out : w, color,
      (c + 0.5 + dx * 0.5) * CELL + dx * out / 2 + (dz ? shift : 0), y,
      (r + 0.5 + dz * 0.5) * CELL + dz * out / 2 + (dx ? shift : 0));
    if (pick === 0) { put(0.3, 0.45, 0.3, 0xffe27a, 3.6); put(0.45, 0.1, 0.4, 0x222222, 3.9); }
    else if (pick === 1) {
      put(1.1, 2, 0.06, type === 'b' ? 0x6d4bb3 : type === 'a' ? 0xd9622b : type === 'red' ? 0xb91c1c : 0x2563a8, 3.8);
      put(1.3, 0.12, 0.16, 0x33261c, 4.85);
    }
    else if (pick === 2 && type === 'b') { put(0.22, WALL_H, 0.22, 0xc0703a, WALL_H / 2, 0.9); put(CELL, 0.2, 0.2, 0xc0703a, 4.6); }
    else if (pick === 2 && type === 'a') { put(1.8, 0.12, 0.8, 0xe0563a, 3.7); put(1.8, 0.3, 0.05, 0xfff1d0, 3.5); }
    else if (pick === 4) { put(0.4, 0.45, 0.4, 0xb5653a, 0.23); put(0.5, 0.45, 0.4, 0x3f9142, 0.68); put(0.3, 0.35, 0.3, 0x56ad4f, 1.05); }
    else if (pick === 5) { put(0.6, 1, 0.4, type === 'b' ? 0x2f7d8c : 0x8a5a2b, 0.5); put(0.66, 0.08, 0.44, 0x222222, 0.3); put(0.66, 0.08, 0.44, 0x222222, 0.75); }
    else if (pick === 6) { put(1.4, 1.1, 0.06, 0xf5ead2, 2.2); put(1.1, 0.8, 0.08, [0xe4572e, 0x17bebb, 0xffc914, 0x8e5cd9][(c + r) % 4], 2.2); }
    else if (pick === 3) { put(1, 0.6, 0.08, 0x3a3f45, 4.4); put(0.8, 0.08, 0.14, 0x9aa0a6, 4.4); }
  });
}

// overhead arches that mark the chokepoints
function arch(c1, r1, c2, r2, color) {
  const x = (c1 + c2 + 1) / 2 * CELL, z = (r1 + r2 + 1) / 2 * CELL;
  const w = c1 === c2 ? 0.9 : (c2 - c1 + 1) * CELL, d = r1 === r2 ? 0.9 : (r2 - r1 + 1) * CELL;
  box(w, 0.7, d, color, x, 8.8, z);
  box(w + 0.15, 0.18, d + 0.15, 0xf5e6c8, x, 8.4, z);
}
for (const c of [6, 34]) arch(c, 11, c, 13, 0x6d6456);
for (const c of [13, 26]) { arch(c, 7, c + 1, 7, 0xb5542f); arch(c, 16, c + 1, 16, 0x3d4a57); }
for (const c of [15, 25]) arch(c, 1, c, 3, 0xb5542f);
for (const c of [16, 24]) arch(c, 17, c, 19, 0x3d4a57);

// landmarks you can see from far away
const mx = 20.5 * CELL, mz = 12.5 * CELL;
shape(new THREE.CylinderGeometry(0.5, 1, 7, 4), 0xd9c9a3, mx, WALL_H + 3.5, mz);
shape(new THREE.ConeGeometry(0.75, 1.4, 4), 0xffc83d, mx, WALL_H + 7.7, mz);
for (const [c, r] of [[12.5, 7.5], [28.5, 7.5], [3, 0.5], [37.5, 0.5], [20.5, 0.5]]) { // palms
  const x = c * CELL, z = r * CELL;
  shape(new THREE.CylinderGeometry(0.18, 0.3, 8, 6), 0x8b5a2b, x, WALL_H + 4, z);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, leaf = shape(new THREE.BoxGeometry(2.6, 0.1, 0.6), 0x3f8f3a, x + Math.cos(a) * 1.2, WALL_H + 7.8, z + Math.sin(a) * 1.2);
    leaf.rotation.set(0, -a, -0.3, 'YXZ');
  }
}
for (const c of [11.5, 29.5]) { // tanks above B
  shape(new THREE.CylinderGeometry(1.3, 1.3, 2.4, 10), 0x9a6b4f, c * CELL, WALL_H + 3.2, 24.3 * CELL);
  shape(new THREE.ConeGeometry(1.5, 1, 10), 0x5b4033, c * CELL, WALL_H + 4.9, 24.3 * CELL);
}
// buildings in the distance
for (let i = 0; i < 46; i++) {
  const a = i / 46 * Math.PI * 2, h = 16 + (i * 7) % 17;
  block(7, h, 7, [0x9fb0c8, 0xc2b29c, 0x8f9cb5][i % 3], COLS * CELL / 2 + Math.cos(a) * (COLS * CELL / 2 + 45), h / 2 - 1, ROWS * CELL / 2 + Math.sin(a) * (ROWS * CELL / 2 + 45), TEX.window, 3.5);
}
function sign(letter, c, r) {
  const t = texture(g => {
    g.font = 'bold 100px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#222';
    g.fillText(letter, 64, 70);
  }, '#ffd966');
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
  m.position.set(c * CELL, 4.6, r * CELL);
  m.scale.set(2, 2, 1);
  scene.add(m);
}
sign('A', 20.5, 3.5);
sign('B', 20.5, 20.5);

// strings of little flags across the corridors
const PARTY = [0xff5a5f, 0xffc914, 0x17bebb, 0x8e5cd9, 0xffffff];
function bunting(c1, r1, c2, r2) {
  const x1 = c1 * CELL, z1 = r1 * CELL, x2 = c2 * CELL, z2 = r2 * CELL;
  const len = Math.hypot(x2 - x1, z2 - z1), n = Math.floor(len / 0.7), turn = -Math.atan2(z2 - z1, x2 - x1);
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = 9.4 - Math.sin(t * Math.PI) * 0.8, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
    box(0.75, 0.03, 0.03, 0x333333, x, y, z).rotation.y = turn;
    box(0.35, 0.45, 0.03, PARTY[i % 5], x, y - 0.24, z).rotation.y = turn;
  }
}
for (const c of [9, 17, 24, 32]) bunting(c, 11, c + 0.6, 14);
for (const c of [7, 13, 28, 34]) bunting(c, 1, c, 4);
for (const c of [6, 11, 30, 35]) bunting(c, 21, c, 24);
// litter, pebbles and leaves so the ground isn't empty
for (let i = 0; i < 700; i++) {
  const x = Math.random() * COLS * CELL, z = Math.random() * ROWS * CELL;
  if (height(cellOf(x), cellOf(z))) continue;
  const type = area(cellOf(x), cellOf(z));
  const colors = type === 'a' ? [0xc99a5b, 0x9c7b4f] : type === 'b' ? [0x55606a, 0xb0713d] : [0x8d8678, 0x6f9a4a];
  box(0.08 + Math.random() * 0.2, 0.03, 0.08 + Math.random() * 0.14, colors[i % 2], x, 0.045, z).rotation.y = Math.random() * 3;
}

bake(scene.children.slice(firstStatic).filter(o => o.isMesh));
// things that move, to make the place feel alive
for (const [c, r, color] of [[0.5, 9, 0x3b82f6], [0.5, 15, 0x3b82f6], [40.5, 9, 0xef4444], [40.5, 15, 0xef4444], [20.5, 0.5, 0xffc914], [20.5, 24.5, 0x8e5cd9]]) {
  const x = c * CELL, z = r * CELL, pole = new THREE.Group();
  box(0.18, 7, 0.18, 0x44403c, 0, 3.5, 0, pole);
  const cloth = [0, 1, 2, 3].map(i => box(0.6, 1.5, 0.05, color, 0.3 + i * 0.6, 6, 0, pole));
  pole.position.set(x, WALL_H + 3, z);
  scene.add(pole);
  movers.push(t => cloth.forEach((m, i) => { m.position.z = Math.sin(t * 4 + i * 1.2 + c) * 0.1 * i; m.position.y = 6 - i * 0.05; }));
}
for (let i = 0; i < 11; i++) { // floating rocks and crystals over A
  const thing = new THREE.Group(), size = 0.7 + (i % 3) * 0.45;
  if (i % 3) {
    box(size * 1.6, size * 0.5, size * 1.3, 0xc9995c, 0, 0, 0, thing);
    box(size, size * 0.5, size * 0.8, 0x9c7040, 0, -size * 0.45, 0, thing);
    box(size * 1.7, size * 0.14, size * 1.4, 0x6fae4a, 0, size * 0.3, 0, thing);
  } else {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(size * 0.8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffa23a : 0x5ee7ff }));
    gem.scale.y = 1.7;
    thing.add(gem);
  }
  const x = (13 + i * 1.45) * CELL, z = (1.5 + (i * 3) % 5) * CELL, y = 8 + (i * 5) % 7;
  scene.add(thing);
  movers.push(t => { thing.position.set(x, y + Math.sin(t * 0.8 + i) * 0.6, z); thing.rotation.y = t * 0.3 + i; });
}
for (let i = 0; i < 9; i++) { // clouds
  const cloud = new THREE.Group();
  for (let k = 0; k < 4; k++) box(9 - k, 2 + k % 2, 5, 0xffffff, k * 4 - 6, (k % 2) * 1.2, (k % 3) * 2, cloud);
  cloud.position.set(i * 37 % 300 - 80, 42 + (i % 3) * 5, i * 53 % 200 - 60);
  scene.add(cloud);
  movers.push((t, dt) => { cloud.position.x += dt * 1.2; if (cloud.position.x > 220) cloud.position.x = -90; });
}
for (let i = 0; i < 6; i++) { // birds circling the tower
  const bird = new THREE.Group();
  const wings = [-1, 1].map(side => box(0.8, 0.06, 0.25, 0x2a2a2a, side * 0.38, 0, 0, bird));
  scene.add(bird);
  movers.push(t => {
    const a = t * 0.35 + i, radius = 9 + i * 2;
    bird.position.set(20.5 * CELL + Math.cos(a) * radius, WALL_H + 11 + i % 3 + Math.sin(t + i), 12.5 * CELL + Math.sin(a) * radius);
    bird.rotation.y = -a;
    wings.forEach((w, k) => w.rotation.z = Math.sin(t * 8 + i) * 0.5 * (k ? 1 : -1));
  });
}

mirrorPads([[13, 5, -1, 0], [12, 3, -1, 0], [16, 20, -1, 0]]); // east/west throws, towards A, B site
  sealMap();
}

