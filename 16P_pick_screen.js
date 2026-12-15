// ---------- WEAPON PICK SCREEN (every round) ----------
// Two tabs share this screen: WEAPON then ABILITY. One timer, one READY button. Picking a weapon flips to the ability tab.
let picking = false, pickTime = 0, pickTab = 0, lastTick = 99;
const PICK_TIME = 10; // seconds to choose weapon + ability each round
const iconSvg = w => `<svg viewBox="0 0 100 40">${w.svg || w.icon.map(([x, y, a, b]) => `<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="2"/>`).join('')}</svg>`;
const randomAbility = () => BOT_ABILITIES[Math.floor(Math.random() * BOT_ABILITIES.length)];
function avatarEl(p) {
  const d = document.createElement('div');
  d.className = 'av t' + p.team + (p === me ? ' me' : '');
  d.textContent = p.isBot ? 'B' + p.name.replace(/\D/g, '') : p === me ? 'YOU' : p.name.slice(0, 3);
  d.title = p.name;
  return d;
}
function drawPick() {
  for (const t of [0, 1]) {
    const col = $('pc' + t), grid = $('wg' + t);
    col.textContent = '';
    grid.textContent = '';
    for (const p of players.filter(p => p.team === t)) {
      const row = document.createElement('div'), nm = document.createElement('span');
      row.className = 'prow' + (p === me ? ' me' : '') + (p.chosen && p.chosenA ? ' done' : '');
      nm.textContent = p.name;
      row.append(avatarEl(p), nm);
      col.append(row);
    }
    const abil = pickTab === 1, list = abil ? ABILITIES : WEAPONS;
    const got = (p, i) => abil ? p.chosenA && p.aid === i : p.chosen && p.wid === i;
    list.forEach((w, i) => {
      const tile = document.createElement('div');
      tile.className = 'wtile' + (me.team === t ? ' mine' : '') + (me.team === t && got(me, i) ? ' sel' : '');
      tile.innerHTML = `${iconSvg(w)}<b>${w.name}</b><small>${w.tag}</small><div class="avs"></div>`;
      const avs = tile.querySelector('.avs');
      for (const p of players) if (p.team === t && got(p, i)) avs.append(avatarEl(p));
      if (me.team === t) tile.onclick = () => {
        if (abil) { me.aid = i; me.chosenA = true; gsend({ k: 'pick', n: me.name, a: i }); }
        else {
          me.wid = i; me.chosen = true; gsend({ k: 'pick', n: me.name, w: i });
          if (!me.chosenA) setTimeout(() => { if (picking && pickTab === 0) { pickTab = 1; drawPick(); } }, 250); // on to the ability
        }
        drawPick();
      };
      grid.append(tile);
    });
  }
  $('pickTitle').textContent = pickTab ? 'CHOOSE YOUR ABILITY' : 'CHOOSE YOUR WEAPON';
  $('tabW').className = pickTab ? '' : 'on';
  $('tabA').className = pickTab ? 'on' : '';
  $('pickTime').textContent = Math.ceil(Math.max(0, pickTime));
}
function openPick() {
  picking = true;
  pickTime = PICK_TIME;
  lastTick = 99;
  pickTab = 0;
  for (const p of players) { p.chosen = false; p.chosenA = false; p.ready = false; p.pickAt = p.ai ? 0.6 + Math.random() * 4.5 : 0; p.pickAtA = p.ai ? 0.8 + Math.random() * 6 : 0; }
  $('ready').textContent = 'READY';
  $('ready').disabled = false;
  release();
  if (locked()) document.exitPointerLock();
  $('touch').classList.add('hidden');
  $('pick').classList.remove('hidden');
  drawPick();
}
function tickPick(dt) {
  pickTime -= dt;
  let changed = false;
  for (const p of players) if (p.ai && !p.chosen && (p.pickAt -= dt) <= 0) { p.wid = Math.floor(Math.random() * WEAPONS.length); p.chosen = true; changed = true; gsend({ k: 'pick', n: p.name, w: p.wid }); }
  for (const p of players) if (p.ai && !p.chosenA && (p.pickAtA -= dt) <= 0) { p.aid = randomAbility(); p.chosenA = true; changed = true; gsend({ k: 'pick', n: p.name, a: p.aid }); }
  if (changed) drawPick();
  const secLeft = Math.ceil(Math.max(0, pickTime));
  $('pickTime').textContent = secLeft;
  if (secLeft !== lastTick) { lastTick = secLeft; if (secLeft > 0 && secLeft <= 3) stinger('tick'); }
  if (pickTime <= 0) {
    if (!mp) finishPick();
    else if (mp.host) hostGo();
    else if (pickTime < -4) finishPick(); // the host normally ends it
  }
}
function requestReady() {
  if (!picking) return;
  if (!mp) return finishPick();
  me.ready = true;
  $('ready').textContent = 'WAITING...';
  $('ready').disabled = true;
  if (mp.host) checkReady(); else gsend({ k: 'ready' });
}
function checkReady() { if (players.filter(p => !p.isBot).every(p => p.ready)) hostGo(); }
function hostGo() {
  const w = {}, a = {};
  for (const p of players) {
    if (p.ai && !p.chosen) p.wid = Math.floor(Math.random() * WEAPONS.length);
    if (p.ai && !p.chosenA) p.aid = randomAbility();
    w[p.name] = p.wid;
    a[p.name] = p.aid;
  }
  gsend({ k: 'go', w, a });
  finishPick();
}
function finishPick() {
  if (!picking) return;
  picking = false;
  stinger('go');
  $('pick').classList.add('hidden');
  for (const p of players) {
    if (p.ai && !p.chosen) p.wid = Math.floor(Math.random() * WEAPONS.length);
    if (p.ai && !p.chosenA) p.aid = randomAbility();
    p.ab = ABILITIES[p.aid];
    p.abUses = p.ab.uses;
    p.abCd = 0;
    p.w = WEAPONS[p.wid];
    p.ammo = p.w.mag;
    p.reload = 0;
    p.cool = 1;
    if (p.bot) {
      p.gunMesh.scale.z = p.w.len;
      p.gunMesh.position.z = -0.275 - 0.275 * p.w.len;
      p.flash.position.z = -0.395 - 0.55 * p.w.len;
    }
  }
  setGun(me.w);
  equip = 1;
  release();
  $('touch').classList.toggle('hidden', !isTouch);
  if (!isTouch) lock();
}

let barScore = '';
function buildBar() {
  barScore = '';
  for (const t of [0, 1]) $('b' + t).textContent = '';
  for (const p of players) {
    const el = document.createElement('span');
    el.innerHTML = '<span class="nm"></span><span class="kl"></span><span class="hp"><span></span></span>';
    el.style.setProperty('--tc', p.team ? '#ef4444' : '#3b82f6');
    el.firstChild.textContent = p.name;
    $('b' + p.team).appendChild(el);
    p.chip = { el, kl: el.children[1], fill: el.lastChild.firstChild, cls: '', hp: -1, kills: -1 };
  }
}
function updateBar(view) {
  const sc = `<span style="color:#60a5fa">${score[0]}</span> : <span style="color:#f87171">${score[1]}</span><small>first to ${winRounds()}</small>`;
  if (sc !== barScore) { $('sc').innerHTML = sc; barScore = sc; }
  for (const p of players) {
    const c = p.chip;
    if (!c) continue;
    const cls = 'chip' + (p.hp <= 0 ? ' dead' : '') + (p === me ? ' me' : '') + (p === view && p !== me ? ' watch' : '') + (p.team !== me.team ? ' foe' : '');
    if (cls !== c.cls) { c.el.className = cls; c.cls = cls; }
    const hp = Math.max(0, Math.round(p.hp));
    if (hp !== c.hp) { c.fill.style.width = hp + '%'; c.fill.style.background = hp > 50 ? '#22c55e' : hp > 25 ? '#eab308' : '#ef4444'; c.hp = hp; }
    if (p.kills !== c.kills) { c.kl.textContent = p.kills || ''; c.kills = p.kills; }
  }
}

function startMatch() {
  players.forEach(dropPlayer);
  players = slots.flatMap((n, i) => n ? [makePlayer(n, i < 5 ? 0 : 1)] : []);
  if (!players.some(p => p.team === 0) || !players.some(p => p.team === 1)) {
    players.forEach(dropPlayer);
    return $('warn').textContent = 'Both teams need at least 1 player. Tap an empty RED slot.';
  }
  me = players.find(p => p.local);
  score = [0, 0];
  roundNum = 0;
  buildBar();
  $('feed').textContent = '';
  startRound();
  playing = true;
  $('lobby').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('warn').textContent = '';
  audio ||= new AudioContext(); // phones only allow sound after a tap
  audio.resume();
  resume();
}

