// ---------- MENU BACKGROUND: slow flyover of the real map, drawn small so it is soft and cheap ----------
const MENU_CAMS = { menu: [46, 26, 30, 0.05, 0, 62], lobby: [34, 18, 19, -0.07, 2, 70], pick: [50, 12, 24, 0.035, 4.5, 66] }; // rx, rz, height, speed, phase, fov
let menuMode = null;
let camPrev = 0;
const camGoal = new THREE.Vector3();
function menuCam(t) {
  const m = picking ? 'pick' : $('menu').classList.contains('hidden') ? 'lobby' : 'menu';
  if (menuMode === null) {
    renderer.setPixelRatio(Math.min(0.5, 480 / innerWidth));
    renderer.setSize(innerWidth, innerHeight);
  }
  const first = menuMode === null, k = first ? 1 : 1 - Math.exp(-Math.min(0.1, t - camPrev) * 2);
  camPrev = t;
  menuMode = m;
  const [rx0, rz0, h0, sp, ph, fov] = MENU_CAMS[m], a = ph + t * sp, cx = COLS * CELL / 2, cz = ROWS * CELL / 2, sc = COLS / 41; // sc: bigger maps get a wider flyover
  const rx = rx0 * sc, rz = rz0 * sc, h = h0 * sc;
  camGoal.set(cx + Math.cos(a) * rx, h + Math.sin(a * 2) * 1.5, cz + Math.sin(a) * rz);
  camera.position.lerp(camGoal, k);
  camera.lookAt(cx, 3, cz);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix(); }
  gun.visible = false;
}
function menuCamOff() {
  if (menuMode === null) return;
  menuMode = null;
  applyScale();
}
// render scale: your Render quality option, lowered automatically (and slowly raised again) when the game runs slow
let autoScale = 1, slowWin = 0, fastWin = 0, noRaiseUntil = 0;
const wantRatio = () => Math.min(opt.quality / 100, opt.auto ? autoScale : 1);
function applyScale() {
  if (menuMode !== null) return; // menus use their own small size
  renderer.setPixelRatio(wantRatio());
  renderer.setSize(innerWidth, innerHeight);
}

let last = performance.now(), frames = 0, since = last;
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (playing && (!paused || mp)) picking ? tickPick(dt) : update(dt); // online the game keeps running behind the menu
  for (const move of movers) move(now / 1000, dt);
  if (boardOn && (!playing || picking)) hideBoard();
  if (!playing || picking) { menuCam(now / 1000); silenceWind(); } else menuCamOff();
  renderer.render(scene, camera);
  frames++;
  if (now - since > 500) {
    const fps = frames * 1000 / (now - since);
    $('fps').textContent = opt.fps ? Math.round(fps) + ' FPS' + (wantRatio() < 1 ? ' · ' + Math.round(wantRatio() * 100) + '% res' : '') : '';
    frames = 0;
    since = now;
    if (opt.auto && playing && !picking && !document.hidden) {
      if (fps < 48) {
        fastWin = 0;
        if (++slowWin >= 3 && autoScale > 0.55) { autoScale = Math.max(0.55, autoScale - 0.1); slowWin = 0; noRaiseUntil = now + 20000; applyScale(); }
      } else {
        slowWin = 0;
        if (fps > 57 && autoScale < 1 && now > noRaiseUntil && ++fastWin >= 12) { autoScale = Math.min(1, autoScale + 0.05); fastWin = 0; applyScale(); }
      }
    }
  }
});
