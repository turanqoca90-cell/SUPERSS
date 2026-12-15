// ---------- MAP 3: ORBITAL STATION (dark metal, neon, a glowing reactor, planet outside) ----------
const MAP_STATION = ["#########################################", "###........##..#.........#..##........###", "#..........##..#.........#..##..........#", "#.......=o.##..#..o...o..#..##.o=.......#", "#...o......##..#.........#..##......o...#", "#..........##...............##..........#", "#.......................................#", "#.....#.##...o..##..#..##..o...##.#.....#", "#.....#.##.....................##.#.....#", "#.....#...........................#.....#", "#........=.......#######.......=........#", "#.......o........#######........o.......#", "#..o....=o....o..#######..o....o=....o..#", "#.......o........#######........o.......#", "#........=.......#######.......=........#", "#.....#...........................#.....#", "#.....#.##.....................##.#.....#", "#.....#.##...o..##..#..##..o...##.#.....#", "#.......................................#", "#..........##...............##..........#", "#...o......##..#.........#..##......o...#", "#.......=o.##..#..o...o..#..##.o=.......#", "#..........##..#.........#..##..........#", "###........##..#.........#..##........###", "#########################################"];
function buildStation() {
  beginMap(MAP_STATION, 0x02030a, [0x070a18, 60, 210], [0xa9c2ff, 0x1c2444, 1.7], [[20, 3], [16, 12], [20, 21]], 0.8);
  makeSky('#010208', '#0b1230', true);
  const cx = COLS * CELL / 2, cz = ROWS * CELL / 2;
  const planet = new THREE.Mesh(new THREE.SphereGeometry(48, 24, 16), new THREE.MeshBasicMaterial({ color: 0x3d6fd1, fog: false }));
  planet.position.set(cx - 100, 75, cz - 110); scene.add(planet);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(70, 2.5, 6, 48), new THREE.MeshBasicMaterial({ color: 0x9bb4ff, fog: false }));
  ring.position.copy(planet.position); ring.rotation.x = 1.25; ring.scale.z = 0.25; scene.add(ring);
  floor(0x262c3b, TEX.plate);
  const A = {
    a: { wall: 0x3a4868, tex: TEX.plate, trim: 0x22d3ee }, b: { wall: 0x453a66, tex: TEX.plate, trim: 0xf0abfc },
    mid: { wall: 0x2b3347, tex: TEX.metal, trim: 0xfacc15 }, blue: { wall: 0x2b4f8f, tex: TEX.plate, trim: 0x60a5fa }, red: { wall: 0x8f2b2b, tex: TEX.plate, trim: 0xf87171 } };
  const GL = { a: 0x22d3ee, b: 0xf0abfc, mid: 0xfacc15, blue: 0x60a5fa, red: 0xf87171 };
  const ar = (c, r) => (c < 7 || c > 33) && r >= 7 && r <= 17 ? (c < 20 ? 'blue' : 'red') : r < 7 ? 'a' : r > 17 ? 'b' : 'mid';
  zone(1, 7, 5, 17, 0x1d4ed8, TEX.tile, 0.014); zone(35, 7, 39, 17, 0xb91c1c, TEX.tile, 0.014);
  zone(13, 7, 27, 17, 0x3b4358, TEX.tile, 0.016);
  zone(1, 3, 39, 3, 0x0e7490, null, 0.02); zone(1, 21, 39, 21, 0x86198f, null, 0.02);
  buildWalls(A, ar, (look, c, r, w, d, h, x, z) => { // glowing belts around every wall block
    neon(w * CELL + 0.14, 0.26, d * CELL + 0.14, GL[ar(c, r)], x, 6.2, z);
    neon(w * CELL + 0.14, 0.26, d * CELL + 0.14, GL[ar(c, r)], x, 1.6, z);
    if (w >= 2 && d >= 2) { shape(new THREE.CylinderGeometry(0.15, 0.15, 3, 6), 0x9aa4b8, x, h + 1.5, z); neon(1.1, 0.12, 1.1, GL[ar(c, r)], x, h + 3.1, z); }
  });
  wallDetails(ar, (pick, ty, put) => {
    if (pick === 0 || pick === 4) put(0.9, 0.12, 0.08, GL[ty], 3.8, neon);                 // light strip
    else if (pick === 1) { put(1.1, 1.1, 0.12, 0x151a26, 2.6); put(0.9, 0.12, 0.14, GL[ty], 2.6, neon); } // vent
    else if (pick === 2) { put(0.8, 1.4, 0.5, 0x59647a, 0.7); put(0.5, 0.1, 0.52, GL[ty], 1.2, neon); }  // crate-like locker
  });
  const mx = 20.5 * CELL, mz = 12.5 * CELL, glow = new THREE.MeshBasicMaterial({ color: 0x5ee7ff });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 34, 16), glow);
  core.position.set(mx, WALL_H + 17, mz); scene.add(core);
  for (let i = 0; i < 20; i++) { // distant station wreckage
    const a = i / 20 * Math.PI * 2, rr = cx + 50 + (i % 4) * 14, size = 4 + (i % 5) * 2;
    shape(new THREE.BoxGeometry(size * 2.2, size * 0.5, size), 0x4a5266, cx + Math.cos(a) * rr, 14 + (i % 6) * 5, cz + Math.sin(a) * rr * 0.7).rotation.set(a, a * 2, 0);
  }
  bake(scene.children.slice(firstStatic).filter(o => o.isMesh));
  for (const [k, ry] of [[0, 1], [1, -1.4]]) { // spinning rings round the reactor
    const rg = new THREE.Mesh(new THREE.TorusGeometry(5 + k * 2, 0.3, 6, 28), new THREE.MeshBasicMaterial({ color: k ? 0xf0abfc : 0x22d3ee }));
    rg.position.set(mx, WALL_H + 12 + k * 6, mz); scene.add(rg);
    movers.push(t => { rg.rotation.set(Math.PI / 2 + Math.sin(t * 0.7 + k) * 0.5, t * ry, 0); });
  }
  for (let i = 0; i < 14; i++) { // drifting rocks
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + i % 3), paint(0x5a6070)), bx = (8 + i * 2.2) * CELL, bz = (i * 5 % 25) * CELL;
    scene.add(rock);
    movers.push(t => { rock.position.set(bx, 18 + (i % 5) * 4 + Math.sin(t * 0.5 + i) * 1.5, bz); rock.rotation.set(t * 0.2 + i, t * 0.3, 0); });
  }
  for (const [c, r] of [[3, 3], [37, 3], [3, 21], [37, 21]]) { // blinking beacons
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    b.position.set(c * CELL, WALL_H + 1, r * CELL); scene.add(b);
    movers.push(t => b.scale.setScalar(0.6 + 0.6 * Math.abs(Math.sin(t * 3 + c))));
  }
  mirrorPads([[13, 3, -1, 0], [13, 21, -1, 0], [10, 8, -1, 0], [10, 16, -1, 0]]);
  sealMap();
}

