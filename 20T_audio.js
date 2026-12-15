// ---------- MORE AUDIO: footsteps, wind, heartbeat, stingers, button clicks, MUSIC (all made with code, no files) ----------
const STEP = { bazaar: [320, 120, 0.26], castle: [240, 90, 0.3], station: [1400, 500, 0.2], jungle: [200, 80, 0.3], frost: [900, 260, 0.26] }; // per map: noise from, to, volume
function footstep(p) {
  const v = loud(p);
  if (v < 0.08) return; // too far away to hear
  const [a, b, vol] = STEP[mapId] || STEP.bazaar, k = 0.85 + Math.random() * 0.3, own = p === me ? 0.55 : 1;
  noise(vol * v * own, 0.08, a * k, b * k);
  tone('sine', 110 * k, 55, 0.18 * v * own, 0.07);
  if (mapId === 'station') tone('triangle', 2200 * k, 1800, 0.025 * v * own, 0.05); // metal tick
}
function stinger(kind) {
  if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.22, 0.35, i * 0.11));
  else if (kind === 'lose') [392, 349, 311, 233].forEach((f, i) => tone('sawtooth', f, f * 0.98, 0.1, 0.4, i * 0.16));
  else if (kind === 'go') { noise(0.4, 0.4, 300, 3000); tone('square', 440, 880, 0.1, 0.25); }
  else if (kind === 'tick') tone('square', 900, 900, 0.1, 0.06);
}
// wind that grows with your speed, and a heartbeat when you are low on health
let windGain, windFilter, beatT = 0;
function ensureWind() {
  if (windGain) return;
  const src = audio.createBufferSource();
  src.buffer = getHiss();
  src.loop = true;
  windFilter = audio.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 600;
  windGain = audio.createGain();
  windGain.gain.value = 0;
  src.connect(windFilter).connect(windGain).connect(speaker());
  src.start();
}
function audioFrame(dt) {
  if (!audio || audio.state !== 'running') return;
  ensureWind();
  const sp = me.hp > 0 ? Math.hypot(me.vel.x, me.vel.z) : 0, now = audio.currentTime;
  windGain.gain.setTargetAtTime(0.02 + Math.min(1, Math.max(0, (sp - 10) / 26)) * 0.2 * (me.ground ? 0.6 : 1), now, 0.12);
  windFilter.frequency.setTargetAtTime(500 + sp * 45, now, 0.12);
  if (me.hp > 0 && me.hp <= 30) {
    if ((beatT -= dt) <= 0) { beatT = 0.85; tone('sine', 70, 40, 0.45, 0.16); tone('sine', 62, 38, 0.35, 0.16, 0.2); }
  } else beatT = 0;
}
function silenceWind() { if (windGain && audio) windGain.gain.setTargetAtTime(0, audio.currentTime, 0.1); }

// music: calm pad + arp in menus and the weapon pick, a driving beat in the round (gets busier when a team is down to 1 player)
const mtof = n => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
let mGain, mStep = 0, mNext = 0;
function musicNote(type, midi, t, dur, vol) { const f = mtof(midi); tone(type, f, f, vol, dur, Math.max(0, t - audio.currentTime), mGain); }
function musicStep(mode, s, t, d, tense) {
  const chord = CHORDS[(s >> 4) & 3], st = s & 15, dl = Math.max(0, t - audio.currentTime);
  if (mode === 'chill') {
    if (st === 0) { for (const n of chord) musicNote('sine', n + 12, t, d * 15, 0.06); musicNote('triangle', chord[0] - 24, t, d * 7, 0.2); }
    if (st === 8) musicNote('triangle', chord[0] - 17, t, d * 6, 0.12);
    if (st % 2 === 0) musicNote('triangle', chord[(st >> 1) % 3] + 24, t, d * 3, 0.045);
  } else {
    if (st % 4 === 0) tone('sine', 150, 45, 0.55, 0.2, dl, mGain);
    if (st === 4 || st === 12) noise(0.12, 0.12, 2500, 1500, dl, mGain);
    if (st % 2 === 1 || tense) noise(0.05, 0.035, 8000, 9000, dl, mGain);
    if (st === 0 || st === 3 || st === 6 || st === 8 || st === 11 || st === 14) musicNote('triangle', chord[0] - 24, t, d * 2.5, 0.24);
    if (st % 2 === 0 || tense) musicNote('square', chord[[0, 1, 2, 1][(st >> 1) & 3]] + (tense ? 24 : 12), t, d * 1.6, 0.025);
  }
}
function musicPump() {
  if (!audio || audio.state !== 'running' || !mGain) return;
  const vol = opt.music / 100, mode = !playing || picking || roundOver > 0 ? 'chill' : 'fight', now = audio.currentTime;
  mGain.gain.setTargetAtTime(vol * (mode === 'chill' ? 0.9 : 0.5), now, 0.5);
  if (vol <= 0) return;
  const d = 60 / (mode === 'chill' ? 90 : 126) / 4;
  if (mNext < now) mNext = now + 0.05; // fell behind (tab was asleep): restart the clock
  const tense = mode === 'fight' && [0, 1].some(t => players.filter(p => p.team === t && p.hp > 0).length <= 1);
  while (mNext < now + 0.2) { musicStep(mode, mStep, mNext, d, tense); mStep = (mStep + 1) & 63; mNext += d; }
}
// browsers only allow sound after a tap or key press, so the first one starts everything
function startAudio() {
  audio ||= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  if (!mGain) { mGain = audio.createGain(); mGain.gain.value = 0; mGain.connect(speaker()); setInterval(musicPump, 40); }
}
addEventListener('pointerdown', startAudio);
addEventListener('keydown', startAudio);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button,.wtile.mine')) tone('square', 900, 700, 0.04, 0.04); });
document.addEventListener('visibilitychange', () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); });

const particles = [], MAX_BITS = 350, dummy = new THREE.Object3D(), tint = new THREE.Color();
const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MAX_BITS);
bits.frustumCulled = false;
for (let i = 0; i < MAX_BITS; i++) bits.setColorAt(i, tint); // make room for colours up front
bits.count = 0;
scene.add(bits);
