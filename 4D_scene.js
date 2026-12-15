// ---------- SCENE ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5e0);
scene.fog = new THREE.Fog(0x87b5e0, 55, 170); // far parts of the map fade into the sky
const camera = new THREE.PerspectiveCamera(85, innerWidth / innerHeight, 0.05, 420);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ antialias: !matchMedia('(pointer: coarse)').matches, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 2);
scene.add(hemi, camera);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.position.set(1, 3, 2);
scene.add(sun);

// shapes and materials are reused, which keeps the game light
const geos = {}, mats = {};
const paint = (color, map) => mats[color + ':' + (map ? map.uuid : '')] ||= new THREE.MeshLambertMaterial({ color, map: map || null });
function box(w, h, d, color, x, y, z, parent = scene) {
  const m = new THREE.Mesh(geos[w + ',' + h + ',' + d] ||= new THREE.BoxGeometry(w, h, d), paint(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// textures are drawn in code, so there are no image files to upload
function texture(draw, base = '#ddd') {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  draw(g);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#0001' : '#fff2';
    g.fillRect(Math.random() * 128, Math.random() * 128, 3, 3);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function bricks(g, w, h, gap) {
  for (let row = 0; row * h < 128; row++)
    for (let x = (row % 2) * -w / 2; x < 128; x += w) {
      g.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`;
      g.fillRect(x, row * h, w, h);
      g.fillStyle = gap;
      g.fillRect(x, row * h, w, 3);
      g.fillRect(x, row * h, 3, h);
    }
}
const TEX = {
  brick: texture(g => bricks(g, 32, 16, '#fff8')),
  stone: texture(g => bricks(g, 64, 32, '#0005')),
  plaster: texture(g => {
    g.fillStyle = '#0002';
    g.fillRect(0, 108, 128, 20);
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.random() * 128, Math.random() * 90, 10 + Math.random() * 14, 0, 7); g.fill(); }
  }),
  metal: texture(g => {
    for (let x = 0; x < 128; x += 21) { g.fillStyle = '#0004'; g.fillRect(x, 0, 7, 128); g.fillStyle = '#fff6'; g.fillRect(x + 7, 0, 3, 128); }
    g.fillStyle = '#0006';
    for (const y of [8, 116]) for (let x = 14; x < 128; x += 21) g.fillRect(x, y, 4, 4);
  }),
  window: texture(g => {
    g.fillStyle = '#5a4636'; g.fillRect(34, 26, 60, 76);
    g.fillStyle = '#8fd3ff'; g.fillRect(40, 32, 48, 64);
    g.fillStyle = '#5a4636'; g.fillRect(62, 32, 4, 64); g.fillRect(40, 62, 48, 4);
  }, '#e8e0d0'),
  sand: texture(g => {
    g.strokeStyle = '#0001'; g.lineWidth = 5;
    for (let y = 12; y < 128; y += 28) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y - 10, 80, y + 10, 128, y); g.stroke(); }
  }),
  cobble: texture(g => bricks(g, 43, 43, '#0006')),
  plate: texture(g => {
    g.strokeStyle = '#0007'; g.lineWidth = 5; g.strokeRect(0, 0, 128, 128);
    g.lineWidth = 3;
    for (let x = 16; x < 120; x += 24) for (let y = 16; y < 120; y += 24) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y + 9); g.stroke(); }
  }),
  tile: texture(g => { g.strokeStyle = '#0004'; g.lineWidth = 4; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64); g.fillStyle = '#0002'; g.fillRect(64, 0, 64, 64); g.fillRect(0, 64, 64, 64); }),
  crate: texture(g => {
    g.strokeStyle = '#0006';
    g.lineWidth = 12;
    g.strokeRect(6, 6, 116, 116);
    g.beginPath(); g.moveTo(10, 10); g.lineTo(118, 118); g.stroke();
  }),
};
// a box whose texture repeats every "unit" metres instead of stretching
function block(w, h, d, color, x, y, z, tex, unit = CELL) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(color, tex));
  m.position.set(x, y, z);
  scene.add(m);
  const uv = m.geometry.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = faces[Math.floor(i / 4)] || faces[0];
    uv.setXY(i, uv.getX(i) * u / unit, uv.getY(i) * v / unit);
  }
  return m;
}
function shape(geo, color, x, y, z) {
  const m = new THREE.Mesh(geo, paint(color));
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

const solids = [], PADS = [], movers = [];
let LANES = [], mapRoot = null, firstStatic = 0, mapStart = 0, mapId = null, sky = null;
// flat floor patch covering cells c1..c2, r1..r2
function zone(c1, r1, c2, r2, color, tex, y = 0.01) {
  block((c2 - c1 + 1) * CELL, 0.02, (r2 - r1 + 1) * CELL, color, (c1 + c2 + 1) / 2 * CELL, y, (r1 + r2 + 1) / 2 * CELL, tex);
}
function floor(color, tex) {
  firstStatic = scene.children.length; // everything added after this gets merged
  block(COLS * CELL, 1, ROWS * CELL, color, COLS * CELL / 2, -0.5, ROWS * CELL / 2, tex);
}
function makeSky(top, bottom, stars, rad = 220) {
  const t = texture(g => {
    const fade = g.createLinearGradient(0, 0, 0, 70);
    fade.addColorStop(0, top); fade.addColorStop(1, bottom);
    g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
    if (stars) { g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) g.fillRect(Math.random() * 128, Math.random() * 110, 1.6, 1.6); }
  });
  sky = new THREE.Mesh(new THREE.SphereGeometry(rad, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false }));
  sky.position.set(COLS * CELL / 2, 0, ROWS * CELL / 2);
  scene.add(sky);
}
// glowing boxes (not shaded), used by the station
const neons = {};
function neon(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(geos[w + ',' + h + ',' + d] ||= new THREE.BoxGeometry(w, h, d), neons[color] ||= new THREE.MeshBasicMaterial({ color }));
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}
// start a new map: throw the old one away and set sky colour, fog, light and bot lanes
function beginMap(rows, bg, fog, light, lanes, sunPower = 1) {
  if (mapRoot) scene.remove(mapRoot);
  mapRoot = new THREE.Group();
  scene.add(mapRoot);
  mapStart = scene.children.length;
  solids.length = PADS.length = movers.length = 0;
  MAP = rows; COLS = rows[0].length; ROWS = rows.length;
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  hemi.color.set(light[0]); hemi.groundColor.set(light[1]); hemi.intensity = light[2];
  sun.intensity = sunPower;
  LANES = lanes;
}
function sealMap() { for (const o of scene.children.slice(mapStart)) mapRoot.add(o); }
// LAG FIX: glue all static pieces that share a material into one mesh
function bake(meshes) {
  const groups = new Map();
  for (const m of meshes) {
    if (!groups.has(m.material)) groups.set(m.material, { pos: [], norm: [], uv: [], index: [] });
    const out = groups.get(m.material);
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix), start = out.pos.length / 3;
    for (const v of g.attributes.position.array) out.pos.push(v);
    for (const v of g.attributes.normal.array) out.norm.push(v);
    for (const v of g.attributes.uv.array) out.uv.push(v);
    for (const i of g.index.array) out.index.push(i + start);
    g.dispose();
    scene.remove(m);
  }
  for (const [material, d] of groups) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(d.norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2));
    g.setIndex(d.index);
    scene.add(new THREE.Mesh(g, material));
  }
}

