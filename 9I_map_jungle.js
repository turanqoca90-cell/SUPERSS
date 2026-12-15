// ---------- MAP 4: JUNGLE TEMPLE (61x37, the biggest map; stepped pyramid, parkour pillars, high road) ----------
// extra tiles: '1' = 4.4 high, '2' = 6.6, '3' = 8.8 (stone tiers and pillars you can stand on, each step up is about one jump).
// The layout is the top-left quarter mirrored both ways, so both teams get the same map.
const MAP_JUNGLE = ["#############################################################", "#########...........##.................##...........#########", "#########...........##.................##...........#########", "#########...........##.................##...........#########", "#########...#####...##.................##...#####...#########", "#########...#####........oo.......oo........#####...#########", "#########...#####.33.2........#........2.33.#####...#########", "#########.........332.........#.........233.........#########", "#########..oo....o=12..2......#......2..21=o....oo..#########", "#########......oo...........................oo......#########", "#......##...............1...........1...............##......#", "#..o..............##.....................##..............o..#", "#..o.......o..o...##....1..oo...oo..1....##...o..o.......o..#", "#....o.....o..o..o..o......==...==......o..o..o..o.....o....#", "#....................o..1111111111111..o....................#", "#......22....o.##....o..1111111111111..o....##.o....22......#", "#......22....o.##.......1122222222211.......##.o....22......#", "#...o=122.............o=1122333332211=o.............221=o...#", "#...o=122.2.3.3.2.2.2.o=1122333332211=o.2.2.2.3.3.2.221=o...#", "#...o=122.............o=1122333332211=o.............221=o...#", "#......22....o.##.......1122222222211.......##.o....22......#", "#......22....o.##....o..1111111111111..o....##.o....22......#", "#....................o..1111111111111..o....................#", "#....o.....o..o..o..o......==...==......o..o..o..o.....o....#", "#..o.......o..o...##....1..oo...oo..1....##...o..o.......o..#", "#..o..............##.....................##..............o..#", "#......##...............1...........1...............##......#", "#########......oo...........................oo......#########", "#########..oo....o=12..2......#......2..21=o....oo..#########", "#########.........332.........#.........233.........#########", "#########...#####.33.2........#........2.33.#####...#########", "#########...#####........oo.......oo........#####...#########", "#########...#####...##.................##...#####...#########", "#########...........##.................##...........#########", "#########...........##.................##...........#########", "#########...........##.................##...........#########", "#############################################################"];
// like mirrorPads but also mirrors up/down (the jungle is symmetrical both ways)
function quadPads(list) {
  for (const [c, r, dx, dz] of list) for (const fx of [0, 1]) for (const fz of [0, 1])
    addPad(fx ? COLS - 1 - c : c, fz ? ROWS - 1 - r : r, fx ? -dx : dx, fz ? -dz : dz);
}
function buildJungle() {
  beginMap(MAP_JUNGLE, 0x6fb9a8, [0xb9dfc2, 55, 250], [0xfff3cf, 0x2f4a2a, 1.9], [[30, 4], [21, 18], [39, 18], [30, 32]], 1.1);
  TEX.grass ||= texture(g => { g.fillStyle = '#0002'; for (let i = 0; i < 160; i++) g.fillRect(Math.random() * 128, Math.random() * 128, 2, 6); }, '#9bbf6a');
  makeSky('#2c8a86', '#f2e7b0');
  floor(0x4f7a3c, TEX.grass);
  const Wd = COLS * CELL, Hd = ROWS * CELL, cx = Wd / 2, cz = Hd / 2;
  const A = {
    a:   { wall: 0x8f9a78, tex: TEX.stone, trim: 0x3f6b35 },  // mossy lane walls
    mid: { wall: 0xa9a58c, tex: TEX.stone, trim: 0x55603f },
    blue: { wall: 0x7f9fb8, tex: TEX.stone, trim: 0x2d5f8f },
    red: { wall: 0xb88f80, tex: TEX.stone, trim: 0x8a3b30 },
    t1: { wall: 0xb7a77d, tex: TEX.stone, trim: 0x4c7a3a, edge: 0x9be15d },  // low tier: green lip
    t2: { wall: 0xc2a96a, tex: TEX.stone, trim: 0x8a6a2c, edge: 0xffd23f },  // middle tier: gold lip
    t3: { wall: 0xd9c27a, tex: TEX.stone, trim: 0x2aa5b8, edge: 0x5ee7ff },  // top tier: cyan lip
  };
  const ar = (c, r) => { const t = MAP[r][c]; return t >= '1' && t <= '3' ? 't' + t : c < 9 ? 'blue' : c > 51 ? 'red' : r < 12 || r > 24 ? 'a' : 'mid'; };
  zone(21, 11, 39, 25, 0x8d9272, TEX.cobble, 0.012);            // paved square round the pyramid
  zone(9, 1, 51, 3, 0x9c8a5c, TEX.sand, 0.012); zone(9, 33, 51, 35, 0x9c8a5c, TEX.sand, 0.012); // dirt lanes
  zone(1, 10, 6, 26, 0x5f86b4, TEX.tile, 0.014); zone(54, 10, 59, 26, 0xb4695f, TEX.tile, 0.014); // bases
  zone(28, 17, 32, 19, 0x1c5a64, TEX.tile, 8.83);               // rune floor on the very top
  for (const z of [17 * CELL, 20 * CELL]) neon(5 * CELL - 0.8, 0.06, 0.25, 0x5ee7ff, cx, 8.85, z);
  for (const x of [28 * CELL + 0.4, 33 * CELL - 0.4]) neon(0.25, 0.06, 3 * CELL - 0.8, 0x5ee7ff, x, 8.85, cz);
  buildWalls(A, ar, (look, c, r, w, d, h, x, z) => { // mossy crown with bushes on top of every wall block
    const px = w * CELL, pz = d * CELL;
    block(px - 0.8, 1.2, pz - 0.8, 0x3f8a3a, x, h + 0.6, z, TEX.grass, 2);
    for (let i = 0; i < Math.max(1, w * d >> 1); i++)
      shape(new THREE.SphereGeometry(1.3 + (i % 3) * 0.4, 6, 4), [0x2f7d32, 0x3f9a3a, 0x56b24a][(i + c) % 3], x + ((i * 37) % px) - px / 2, h + 1.5, z + ((i * 53) % pz) - pz / 2);
  });
  wallDetails(ar, (pick, ty, put) => {
    if (pick === 0) { put(0.2, 0.5, 0.25, 0x3a2a1c, 3.4); put(0.3, 0.3, 0.3, 0xffb347, 3.9, neon); }              // torch
    else if (pick === 1) { put(1.2, 1.2, 0.08, 0x1f3a2a, 3.6); put(0.7, 0.7, 0.12, 0x5ee7ff, 3.6, neon); }       // glowing glyph
    else if (pick === 2) { put(0.14, 5, 0.12, 0x2f7d32, 8.4); put(0.9, 0.5, 0.16, 0x3f9a3a, 6.2); put(0.6, 0.4, 0.18, 0x56b24a, 4.2); } // vines
    else if (pick === 3) put(2.2, 0.7, 0.14, 0x4f8a3c, 0.4);                                                      // moss
    else if (pick === 4) { put(0.5, 1.2, 0.35, 0x6b4a2b, 0.6); put(0.9, 0.3, 0.3, 0x6b4a2b, 0.25); }             // roots
  });
  // braziers on the corners of the middle tier
  for (const [c, r] of [[26, 16], [34, 16], [26, 20], [34, 20]]) {
    const x = (c + 0.5) * CELL, z = (r + 0.5) * CELL;
    box(0.3, 1.2, 0.3, 0x3a2a1c, x, 6.6 + 0.6, z); neon(0.55, 0.45, 0.55, 0xffb347, x, 6.6 + 1.4, z);
  }
  // giant trees around the outside, so the map sits inside a jungle
  for (let i = 0; i < 90; i++) {
    const side = i % 4, u = (i * 0.618) % 1, off = 10 + (i * 7) % 28, th = 14 + (i * 5) % 10;
    const x = side < 2 ? u * (Wd + 2 * off) - off : side === 2 ? -off : Wd + off;
    const z = side >= 2 ? u * (Hd + 2 * off) - off : side === 0 ? -off : Hd + off;
    shape(new THREE.CylinderGeometry(0.8, 1.3, th, 6), 0x6b4a2b, x, th / 2, z);
    for (let k = 0; k < 3; k++) shape(new THREE.SphereGeometry(5 + (i + k) % 3 * 1.5, 6, 5), [0x2f7d32, 0x3f9a3a, 0x276b2c][(i + k) % 3], x + (k - 1) * 3.5, th + 1 + (k % 2) * 2, z + (k % 2 ? 2 : -2));
  }
  for (let i = 0; i < 9; i++) { // misty hills far away
    const a = i / 9 * Math.PI * 2;
    shape(new THREE.ConeGeometry(28, 38 + (i % 3) * 12, 6), 0x5f8f6a, cx + Math.cos(a) * 190, 16, cz + Math.sin(a) * 150);
  }
  bake(scene.children.slice(firstStatic).filter(o => o.isMesh)); // merge the static map BEFORE adding the crystal (octahedron has no index, bake would fail)
  for (const [c, r] of [[30.5, 18.5]]) { // the temple crystal: floats above the top of the pyramid
    const x = c * CELL, z = r * CELL;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.7), new THREE.MeshBasicMaterial({ color: 0x5ee7ff }));
    gem.scale.y = 1.8; gem.position.set(x, 8.8 + 8, z); scene.add(gem);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 60, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(x, 8.8 + 30, z); scene.add(beam);
    const rings = [0, 1].map(k => { const rg = new THREE.Mesh(new THREE.TorusGeometry(3.4 + k * 1.4, 0.2, 6, 28), new THREE.MeshBasicMaterial({ color: k ? 0xffd23f : 0x9be15d })); rg.position.set(x, 8.8 + 8 + k * 1.2, z); scene.add(rg); return rg; });
    movers.push(t => {
      gem.rotation.y = t * 0.8; gem.position.y = 8.8 + 8 + Math.sin(t * 1.5) * 0.5;
      rings.forEach((rg, k) => rg.rotation.set(Math.PI / 2 + Math.sin(t * 0.6 + k) * 0.4, t * (k ? -1.1 : 0.9), 0));
    });
  }
  for (let i = 0; i < 36; i++) { // fireflies drifting over the ground
    const fly = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0xe6ff7a }));
    const bx = (4 + (i * 17) % 53) * CELL, bz = (3 + (i * 29) % 31) * CELL, by = 1.5 + (i % 5) * 1.6;
    scene.add(fly);
    movers.push(t => fly.position.set(bx + Math.sin(t * 0.6 + i) * 3, by + Math.sin(t * 1.3 + i * 2) * 0.7, bz + Math.cos(t * 0.5 + i) * 3));
  }
  flagPoles([[4.5, 5, 0x3b82f6], [4.5, 31, 0x3b82f6], [56.5, 5, 0xef4444], [56.5, 31, 0xef4444]]);
  clouds(8, 0xfaf6ea, 58); birds(6, 0xd22d2d, cx, cz); birds(4, 0x2a7de1, cx, cz);
  quadPads([[9, 5, -1, 0], [9, 10, -1, 0], [17, 5, -1, 0], [22, 3, -1, 0], [20, 11, -1, 0]]); // east throws, over the lanes and towards the pyramid
  sealMap();
}

