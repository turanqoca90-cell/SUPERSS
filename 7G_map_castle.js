// ---------- MAP 2: MEDIEVAL CASTLE (grass, stone towers, a keep in the middle) ----------
const MAP_CASTLE = ["#########################################", "##..........o...............o..........##", "##.......##...................##.......##", "#....o...##.....##..#..##.....##...o....#", "#............==.##..#..##.==............#", "#............oo...........oo............#", "#.......................................#", "#.....#######...............#######.....#", "#.....#######.####..#..####.#######.....#", "#..o..#######.####..#..####.#######..o..#", "#.....#######.##...o.o...##.#######.....#", "#...............o=.....=o...............#", "#...o............o..#..o............o...#", "#...............o=.....=o...............#", "#.....#######.##...o.o...##.#######.....#", "#..o..#######.####..#..####.#######..o..#", "#.....#######.####..#..####.#######.....#", "#.....#######...............#######.....#", "#.......................................#", "#............oo.##.....##.oo............#", "#............==.##..#..##.==............#", "#....o...##.........#.........##...o....#", "##.......##...................##.......##", "##..........o...............o..........##", "#########################################"];
function buildCastle() {
  beginMap(MAP_CASTLE, 0x9cc7ee, [0xcfe0ee, 70, 230], [0xfff1dc, 0x59503f, 2.1], [[20, 5], [19, 12], [20, 19]]);
  TEX.grass ||= texture(g => { g.fillStyle = '#0002'; for (let i = 0; i < 160; i++) g.fillRect(Math.random() * 128, Math.random() * 128, 2, 6); }, '#9bbf6a');
  TEX.wood ||= texture(g => { for (let x = 0; x < 128; x += 16) { g.fillStyle = '#0004'; g.fillRect(x, 0, 3, 128); } g.fillStyle = '#0003'; for (let i = 0; i < 8; i++) g.fillRect(Math.random() * 120, Math.random() * 120, 6, 3); }, '#d9b98f');
  makeSky('#4f8fd8', '#e8eef2');
  floor(0x6f8c4a, TEX.grass);
  const A = {
    a: { wall: 0xbdb7aa, tex: TEX.stone, trim: 0x5a564d }, b: { wall: 0xb08a5e, tex: TEX.wood, trim: 0x4a3320 },
    mid: { wall: 0x9096a2, tex: TEX.stone, trim: 0x3b3f4a }, blue: { wall: 0x8aa6d6, tex: TEX.stone, trim: 0x274a80 }, red: { wall: 0xd69c8c, tex: TEX.stone, trim: 0x80302a } };
  const ar = (c, r) => r < 7 ? 'a' : r > 17 ? 'b' : c < 7 ? 'blue' : c > 33 ? 'red' : 'mid';
  zone(1, 7, 5, 17, 0xa89a80, TEX.cobble); zone(35, 7, 39, 17, 0xa89a80, TEX.cobble);
  zone(6, 11, 34, 13, 0xb9ad96, TEX.cobble); zone(16, 10, 24, 14, 0x8d8f9a, TEX.tile);
  zone(1, 3, 39, 4, 0xb09a6e, TEX.cobble, 0.012); zone(1, 20, 39, 21, 0xb09a6e, TEX.cobble, 0.012);
  buildWalls(A, ar, (look, c, r, w, d, h, x, z) => { // battlements, and a pointed roof on small towers
    const px = w * CELL, pz = d * CELL;
    for (let i = 0; i < px / 1.5; i++) for (const sd of [-1, 1]) box(0.8, 0.8, 0.5, look.wall, x - px / 2 + 0.75 + i * 1.5, h + 0.4, z + sd * (pz / 2 - 0.25));
    for (let i = 0; i < pz / 1.5; i++) for (const sd of [-1, 1]) box(0.5, 0.8, 0.8, look.wall, x + sd * (px / 2 - 0.25), h + 0.4, z - pz / 2 + 0.75 + i * 1.5);
    if (w === 2 && d === 2) shape(new THREE.ConeGeometry(px * 0.7, 5, 4), ar(c, r) === 'blue' ? 0x2f5fb8 : ar(c, r) === 'red' ? 0xb83a32 : 0x8a3f2e, x, h + 3.3, z).rotation.y = Math.PI / 4;
  });
  wallDetails(ar, (pick, ty, put) => {
    if (pick === 0) { put(0.2, 0.5, 0.25, 0x3a2a1c, 3.4); put(0.3, 0.3, 0.3, 0xffa726, 3.9); }                     // torch
    else if (pick === 1) put(1.1, 2.2, 0.06, ty === 'blue' ? 0x2563a8 : ty === 'red' ? 0xb91c1c : 0xc9a227, 4.2);  // banner
    else if (pick === 2) { put(0.7, 0.9, 0.5, 0x7a5230, 0.45); put(0.74, 0.08, 0.54, 0x2b2b2b, 0.3); }            // barrel
    else if (pick === 3 && ty === 'b') put(0.9, 0.7, 0.6, 0xe0c25a, 0.35);                                          // hay
  });
  const mx = 20.5 * CELL, mz = 12.5 * CELL, mw = COLS * CELL / 2, mh = ROWS * CELL / 2;
  shape(new THREE.CylinderGeometry(2.4, 2.8, 10, 10), 0x8a8f9a, mx, WALL_H + 5, mz); // tall keep tower on the centre pillar
  shape(new THREE.ConeGeometry(3.6, 6, 10), 0xb83a32, mx, WALL_H + 13, mz);
  for (let i = 0; i < 44; i++) { // pine forest around the castle
    const a = i / 44 * Math.PI * 2, rr = mw + 26 + (i % 5) * 6, tx = mw + Math.cos(a) * rr, tz = mh + Math.sin(a) * rr * 0.7, hh = 6 + (i % 4) * 2;
    shape(new THREE.CylinderGeometry(0.4, 0.5, 3, 6), 0x6b4a2b, tx, 1.5, tz);
    shape(new THREE.ConeGeometry(2.6, hh, 7), i % 2 ? 0x2f6b3a : 0x3f8346, tx, 3 + hh / 2, tz);
  }
  for (let i = 0; i < 9; i++) { // far mountains
    const a = i / 9 * Math.PI * 2, tx = mw + Math.cos(a) * 165, tz = mh + Math.sin(a) * 140;
    shape(new THREE.ConeGeometry(34, 46 + (i % 3) * 10, 6), 0x7f8a99, tx, 20, tz);
  }
  bake(scene.children.slice(firstStatic).filter(o => o.isMesh));
  flagPoles([[0.5, 9, 0x3b82f6], [0.5, 15, 0x3b82f6], [40.5, 9, 0xef4444], [40.5, 15, 0xef4444], [20.5, 0.5, 0xfacc15], [20.5, 24.5, 0xfacc15]]);
  clouds(9); birds(5, 0x1a1a1a, mx, mz);
  mirrorPads([[11, 3, -1, 0], [11, 21, -1, 0]]);
  sealMap();
}

