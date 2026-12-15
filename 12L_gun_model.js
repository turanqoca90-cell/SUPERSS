const gun = new THREE.Group();
camera.add(gun);
const flashMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
let flash = null, drum = null;
function setGun(w) {
  gun.clear();
  for (const [sx, sy, sz, c, x, y, z] of w.fp) box(sx, sy, sz, c, x, y, z, gun);
  drum = w.drumAt !== undefined ? gun.children[w.drumAt] : null;
  box(0.11, 0.11, 0.12, 0xf1c7a3, 0, -0.14, 0.16, gun);   // hand
  box(0.13, 0.13, 0.34, 0x3b82f6, 0.05, -0.19, 0.38, gun).rotation.set(0.3, 0.2, 0); // arm
  flash = box(0.16, 0.16, 0.16, 0xfde047, 0, 0.02, w.muzzle, gun);
  flash.material = flashMat;
  flash.visible = false;
}
setGun(WEAPONS[0]);
let bob = 0, swayX = 0, swayY = 0, landTime = 0, equip = 0, spin = 0;
function animateGun(dt) {
  const speed = Math.hypot(me.vel.x, me.vel.z);
  if (me.ground) bob += Math.min(speed, 10) * dt * 1.3;
  const step = me.ground ? Math.min(1, speed / 9) : 0;
  const w = me.w, k = Math.min(0.25, w.delay * 0.8);
  const recoil = Math.max(0, me.cool - w.delay + k) / k * Math.min(1, w.kick);
  const reload = me.reload > 0 ? 1 - me.reload / w.reload : 0; // 0..1
  const dip = Math.sin(reload * Math.PI);
  swayX *= Math.max(0, 1 - dt * 9);
  swayY *= Math.max(0, 1 - dt * 9);
  equip = Math.max(0, equip - dt * 2.5);
  gun.position.set(
    0.25 + Math.cos(bob) * 0.012 * step + swayX,
    -0.22 + Math.abs(Math.sin(bob)) * 0.018 * step + swayY - dip * 0.1 - equip * 0.35 - (me.ground ? 0 : 0.02),
    -0.5 + recoil * 0.12);
  gun.rotation.set(recoil * 0.7 - dip * 0.5 - equip, dip * 0.4, // spin the revolver while reloading
    drum && reload > 0.15 && reload < 0.75 ? (reload - 0.15) / 0.6 * Math.PI * 2 : 0);
  if (drum) {
    spin += (Math.ceil(w.mag - me.ammo) * Math.PI / 3 + reload * 20 - spin) * Math.min(1, dt * 20);
    drum.rotation.z = spin;
  }
}

