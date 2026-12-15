// ---------- GAME LOOP ----------
// HUD helpers: only touch the page when a value really changed (style changes every frame are slow on weak devices)
const uiCache = {};
const setTxt = (id, v, el) => { if (uiCache[id] !== v) { uiCache[id] = v; (el || $(id)).textContent = v; } };
const setSty = (id, prop, v, el) => { const k = id + prop; if (uiCache[k] !== v) { uiCache[k] = v; (el || $(id)).style[prop] = v; } };
let lastAbLabel = '';
function update(dt) {
  frameDt = dt;
  recStep(dt);
  for (const p of players) {
    if (p.hp <= 0) continue;
    p.cool -= dt;
    p.abCd -= dt;
    if (p.implant > 0) { p.implant -= dt; if ((p.ghostT -= dt) <= 0) { p.ghostT = 0.05; spawnGhost(p); } }
    if (p.acc && (p.accT -= dt) <= 0) flushBeam(p);
    if (p.reload > 0 && (p.reload -= dt) <= 0) p.ammo = p.w.mag;
    if (p.tp > 0) teleStep(p, dt);
    if (p.ai) botThink(p, dt);
    else if (p.remote) { netStep(p, dt); if (p.gr && (p.gr.t += dt) > GRAPPLE_TIME) p.gr = null; }
    else {
      const f = (held('forward') ? 1 : 0) - (held('back') ? 1 : 0) - stick.y;
      const s = (held('right') ? 1 : 0) - (held('left') ? 1 : 0) + stick.x;
      const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
      move(p, -sin * f + cos * s, -cos * f - sin * s, held('jump'), held('dash'), dt, held('slide'));
      const abKey = held('ability');
      if (abKey && !p.abHeld) useAbility(p);
      p.abHeld = abKey;
      if (held('reload')) reload(p);
      if (firing) {
        const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
        shoot(p, dir);
      }
    }
    p.mesh.position.copy(p.pos);
    p.mesh.rotation.y = p.yaw;
  }

  if (mp) {
    netTimer -= dt;
    if (netTimer <= 0) { netTimer = 0.05; sendState(); }
  }
  const decides = !mp || mp.host; // online, the host decides who won the round
  const alive = [0, 1].map(t => players.filter(p => p.team === t && p.hp > 0).length);
  if (decides && !roundOver && (!alive[0] || !alive[1])) {
    const winner = alive[0] ? 0 : 1;
    score[winner]++;
    const done = score[winner] >= winRounds();
    roundOver = (done ? 8 : 5) + startKillcam(() => showBoard(winner, done));
    gsend({ k: 'round', s: score, w: winner, done });
  } else if (decides && roundOver && (roundOver -= dt) <= 0) {
    if (Math.max(...score) >= winRounds()) score = [0, 0];
    startRound();
    gsend({ k: 'next', s: score });
  }

  // camera: your eyes, or a living teammate's if you're dead
  const view = me.hp > 0 ? me : players.find(p => p.team === me.team && p.hp > 0) || me;
  camera.position.copy(eye(view));
  camera.rotation.set(view === me ? me.pitch : 0, view.yaw, 0);
  if (opt.shake && view === me && hurtTime > 0) {
    camera.rotation.z = (Math.random() - 0.5) * hurtTime * 0.09;
    camera.position.y += (Math.random() - 0.5) * hurtTime * 0.15;
  }
  hitTime -= dt;
  hurtTime = Math.max(0, hurtTime - dt);
  setSty('hit', 'opacity', hitTime > 0 ? 1 : 0);
  setSty('hurt', 'opacity', me.hp > 0 ? Math.round(hurtTime * 100) / 50 : 0.5);
  const hp = Math.max(0, me.hp);
  setSty('healthFill', 'width', Math.round(hp) + '%', $('health').firstElementChild);
  setSty('healthFill', 'background', hp > 50 ? '#22c55e' : hp > 25 ? '#eab308' : '#ef4444', $('health').firstElementChild);
  setTxt('healthTxt', Math.ceil(hp) + ' HP', $('health').lastElementChild);
  if (view === me) {
    if (opt.shake) {
      camera.rotation.x += kickTime * 0.25;
      camera.rotation.z += tiltSide * tiltTime * 0.3;
    }
  }
  if (view.implant > 0) dashTime = Math.max(dashTime, 0.08); // light speed-line look while implanted
  const fovNow = Math.round((opt.fov + dashTime * 55) * 20) / 20;
  if (fovNow !== camera.fov) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
  setSty('speed', 'opacity', Math.round(dashTime * 30) / 10);
  setSty('speed', 'visibility', dashTime > 0 ? 'visible' : 'hidden');
  flash.visible = kickTime > 0.09;
  flash.rotation.z += 1.3;
  kickTime = Math.max(0, kickTime - dt);
  tiltTime = Math.max(0, tiltTime - dt);
  dashTime = Math.max(0, dashTime - dt);

  // cooldown buttons fill up, then light up when ready
  const clamp = v => Math.max(0, Math.min(1, v));
  const fireFill = me.reload > 0 ? 1 - me.reload / me.w.reload : 1 - me.cool / me.w.delay;
  const abFill = me.tp > 0 ? 1 - me.tp / TELE_WIND : me.abUses > 0 ? 1 - me.abCd / Math.max(0.01, me.ab.cd) : 0;
  const abLabel = me.ab.short + (isFinite(me.ab.uses) ? '\n' + me.abUses : '');
  if (abLabel !== lastAbLabel) { lastAbLabel = abLabel; $('cdAbil').textContent = abLabel; pad.querySelector('[data-key="ability"]').textContent = abLabel; }
  for (const [fill, ids] of [[clamp(fireFill), ['cdFire', 'fire']], [clamp(1 - me.dashCd / DASH_CD), ['cdDash', 'dash']], [clamp(1 - me.slideCd / SLIDE_CD), ['cdSlide', 'slide']], [clamp(abFill), ['cdAbil', 'ability']]])
    for (const el of [$(ids[0]), pad.querySelector(`[data-key="${ids[1]}"]`)]) {
      const q = Math.round(fill * 100) + '%', c = fill >= 1 ? '#facc15bb' : '#ffffff55';
      if (el._q !== q) { el._q = q; el.style.setProperty('--fill', q); }
      if (el._c !== c) { el._c = c; el.style.setProperty('--col', c); }
    }
  gun.visible = me.hp > 0;
  animateGun(dt);
  landTime = Math.max(0, landTime - dt);
  if (view === me) camera.position.y -= Math.sin(landTime / 0.2 * Math.PI) * 0.18;
  const bonus = me.hp > 0 ? Math.round(speedBonus(me) * me.w.sb) : 0;
  setTxt('bonus', bonus > 5 ? `SPEED DMG +${bonus}` : '');
  if (view !== me) view.mesh.visible = false;
  for (const p of players) if (p !== view && p.hp > 0) p.mesh.visible = true;

  updateBar(view);
  setSty('cross', 'color', me.hp > 0 && timed(me) ? '#facc15' : ''); // crosshair turns gold in the perfect window
  setTxt('stats', me.hp > 0 ? '' : `DEAD - watching ${view.name}`);
  setTxt('ammo', me.reload > 0 ? 'RELOADING' : `${me.w.name}  ${Math.ceil(me.ammo)} / ${me.w.mag}`);

  for (const p of players) {
    p.lines = p.dash > 0 ? 0.25 : p.lines - dt;
    p.shot -= dt;
    p.streaks.visible = p.hp > 0 && p !== view && p.lines > 0;
    p.streaks.position.copy(p.pos);
    if (p.dash > 0) p.streaks.rotation.y = Math.atan2(p.vel.x, p.vel.z);
    p.beamT -= dt;
    const bm = p.beamMesh;
    bm.visible = p.beamT > 0 && p.hp > 0;
    if (bm.visible) { // raygun beam from the gun to where it hits
      if (p === view) tmpA.set(0.2, -0.17, -0.9).applyQuaternion(camera.quaternion).add(camera.position);
      else { tmpA.copy(eye(p)); tmpB.copy(p.beamEnd).sub(tmpA).normalize(); tmpA.addScaledVector(tmpB, 0.9); tmpA.y -= 0.2; }
      bm.position.copy(tmpA).add(p.beamEnd).multiplyScalar(0.5);
      bm.lookAt(p.beamEnd);
      const wob = 1 + Math.sin(performance.now() / 18) * 0.35;
      bm.scale.set(wob, wob, Math.max(0.1, tmpA.distanceTo(p.beamEnd)));
    }
    p.rope.visible = !!p.gr && p.hp > 0;
    if (p.rope.visible) { // grapple rope from the hand to the hook
      const a = p.rope.geometry.attributes.position;
      if (p === view) tmpA.set(0.3, -0.3, -0.4).applyQuaternion(camera.quaternion).add(camera.position);
      else tmpA.set(p.pos.x, p.pos.y + 1.2, p.pos.z);
      a.setXYZ(0, tmpA.x, tmpA.y, tmpA.z);
      a.setXYZ(1, p.gr.x, p.gr.y, p.gr.z);
      a.needsUpdate = true;
    }
    if (p.hp > 0 && p.ground && p.slide <= 0 && p.dash <= 0 && !p.gr) { // footsteps: one per stride, speeding up (but capped) with your speed
      const sp = Math.hypot(p.vel.x, p.vel.z);
      if (sp > 2 && (p.stepD += Math.min(sp, 14) * dt) >= 2.3) { p.stepD = 0; footstep(p); }
    }
    if (!p.legs || p.hp <= 0) continue;
    p.flash.visible = p.shot > 0;
    const speed = Math.hypot(p.vel.x, p.vel.z);
    p.walk += Math.min(speed, 10) * dt * 1.5;
    const swing = Math.sin(p.walk) * Math.min(0.8, speed / 10);
    p.legs[0].rotation.x = p.slide > 0 ? 1.2 : p.ground ? swing : 0.7;
    p.legs[1].rotation.x = p.slide > 0 ? 1.0 : p.ground ? -swing : -0.35;
    p.flinch = Math.max(0, p.flinch - dt);
    p.mesh.rotation.x = (p.dash > 0 ? -0.35 : 0) + p.flinch * 1.2 + p.crouch * 0.4;
    p.mesh.scale.y = 1 - p.crouch * 0.45;
    p.mesh.rotation.z = p.flinch * Math.sin(p.flinch * 40);
    p.arms.position.y = 1.3 + Math.sin(p.walk * 2 + performance.now() / 400) * 0.02; // breathing
    p.arms.rotation.x = p.reload > 0 ? -0.8 : Math.max(0, p.shot + p.cool - p.w.delay + 0.1) * 2.5 * Math.min(1, p.w.kick);
    p.arms.rotation.z = p.reload > 0 ? Math.sin(p.reload * 14) * 0.25 : 0;
  }
  updateGore(dt);
  updateBits(dt);
  updateWaves(dt);
  updateGrenades(dt);
  updateSmokes(dt);
  updateFires(dt);
  updateGhosts(dt);
  audioFrame(dt);
  updateDirs(dt);

  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    if ((t.life -= dt) <= 0) {
      scene.remove(t.line);
      tracerPool.push(t.line);
      tracers.splice(i, 1);
    }
  }
  if (kc) killcamFrame(dt); // last: replaces the camera and the players' positions with the recorded ones
}


