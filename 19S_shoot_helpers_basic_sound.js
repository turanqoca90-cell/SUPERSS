// ---------- SHOOTING ----------
// moving faster hits a bit harder: running +5, wall jumps +8 to +10, dash +12
const speedBonus = p => Math.round(Math.min(MAX_BONUS, Math.hypot(p.vel.x, p.vel.z) * 0.5));
const ray = new THREE.Ray(), tmp = new THREE.Vector3(), tracers = [];
const hs = new THREE.Sphere(new THREE.Vector3(), 0.32), hb = new THREE.Box3(); // reused for every hit test (no new objects per shot)
const tracerMat = new THREE.LineBasicMaterial({ color: 0xfde047 }), tracerPool = [];
function addTracer(a, b) { // bullet lines are recycled instead of building new geometry for every shot
  let line = tracerPool.pop();
  if (!line) { line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), tracerMat); line.frustumCulled = false; }
  else { const pos = line.geometry.attributes.position; pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, b.x, b.y, b.z); pos.needsUpdate = true; }
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}
const eye = p => new THREE.Vector3(p.pos.x, p.pos.y + 1.6 - p.crouch * 0.85, p.pos.z);

function wallDistance(from, dir) {
  ray.set(from, dir);
  let best = 200;
  for (const b of solids) if (ray.intersectBox(b, tmp)) best = Math.min(best, tmp.distanceTo(from));
  return best;
}

let audio, master;
function speaker() {
  if (!master) { master = audio.createGain(); master.connect(audio.destination); }
  master.gain.value = opt.volume / 100;
  return master;
}
function tone(type, from, to, vol, dur, delay = 0, dest) {
  audio ||= new AudioContext();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(dest || speaker());
  o.start(t);
  o.stop(t + dur);
}
const bang = vol => { tone('sawtooth', 180, 40, vol, 0.2); noise(vol, 0.18, 2500, 300); };
// filtered hiss: gunshot crack, whooshes, thumps
let hiss;
function getHiss() {
  audio ||= new AudioContext();
  if (!hiss) {
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return hiss;
}
function noise(vol, dur, from, to, delay = 0, dest) {
  getHiss();
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), t = audio.currentTime + delay;
  src.buffer = hiss;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(dest || speaker());
  src.start(t);
  src.stop(t + dur);
}
// other players sound quieter the further away they are
const loud = p => p === me ? 1 : Math.min(0.6, 4 / Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z));

