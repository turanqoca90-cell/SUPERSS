// ---------- OPTIONS (saved in your browser) ----------
const DEFAULT_KEYS = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', dash: 'ShiftLeft', slide: 'KeyC', ability: 'KeyE', reload: 'KeyR', options: 'KeyO' };
const opt = { sens: 100, volume: 100, music: 35, quality: 100, auto: true, fov: 85, rounds: 5, shake: true, gore: true, fps: true, btnSize: 100, lefty: false, keys: { ...DEFAULT_KEYS } };
try { Object.assign(opt, JSON.parse(localStorage.getItem('sis-options'))); } catch {}
opt.keys = { ...DEFAULT_KEYS, ...opt.keys };
const saveOpt = () => { try { localStorage.setItem('sis-options', JSON.stringify(opt)); } catch {} };
// touch button size + left-handed mirror
function applyLayout() {
  document.body.style.setProperty('--bs', opt.btnSize / 100);
  document.body.classList.toggle('lefty', !!opt.lefty);
}
applyLayout();
// key, label, then min / max / step for sliders
for (const [key, label, min, max, step] of [['sens', 'Sensitivity %', 30, 250, 5], ['volume', 'Volume %', 0, 150, 5], ['music', 'Music volume %', 0, 100, 5],
  ['quality', 'Render quality % (lower = faster)', 50, 100, 5], ['auto', 'Auto lower quality when FPS is low'],
  ['fov', 'Field of view', 65, 105, 1], ['rounds', 'Rounds to win', 1, 13, 1], ['shake', 'Screen shake'], ['gore', 'Blood and gore'], ['fps', 'Show FPS'],
  ['btnSize', 'Touch button size %', 60, 140, 5], ['lefty', 'Touch: left-handed layout']]) {
  const row = document.createElement('label'), input = document.createElement('input'), shown = document.createElement('b');
  row.innerHTML = `<span>${label}</span>`;
  const slider = min !== undefined;
  input.type = slider ? 'range' : 'checkbox';
  if (slider) Object.assign(input, { min, max, step, value: opt[key] });
  else input.checked = opt[key];
  shown.textContent = slider ? opt[key] : '';
  input.oninput = () => {
    opt[key] = slider ? Number(input.value) : input.checked;
    shown.textContent = slider ? opt[key] : '';
    saveOpt();
    applyLayout();
    if (key === 'volume') tone('sine', 700, 700, 0.15, 0.08); // so you can hear the new level
    if (key === 'quality' || key === 'auto') { autoScale = 1; applyScale(); }
  };
  row.append(input, shown);
  document.getElementById('rows').appendChild(row);
}
// key bindings: click a key, then press the new one
const ACTION_NAMES = { forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', jump: 'Jump / wall jump',
  dash: 'Dash', slide: 'Slide', ability: 'Use ability', reload: 'Reload', options: 'Open options' };
const KEY_LABELS = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl',
  AltLeft: 'Alt', AltRight: 'Right Alt', Tab: 'Tab', Enter: 'Enter', Backquote: '`' };
const keyName = c => KEY_LABELS[c] || c.replace(/^(Key|Digit)/, '').replace(/^Arrow/, 'Arrow ').replace(/^Numpad/, 'Num ');
const keyList = document.createElement('div'), resetKeys = document.createElement('button'), keyHead = document.createElement('h3');
keyHead.textContent = 'Keyboard controls';
keyList.id = 'keyrows';
resetKeys.textContent = 'RESET KEYS';
resetKeys.style.fontSize = '14px';
document.getElementById('rows').append(keyHead, keyList, resetKeys);
let rebinding = null;
function drawKeys() {
  keyList.textContent = '';
  for (const [action, label] of Object.entries(ACTION_NAMES)) {
    const row = document.createElement('label'), btn = document.createElement('button');
    row.innerHTML = `<span>${label}</span>`;
    btn.textContent = rebinding === action ? 'press a key...' : keyName(opt.keys[action]);
    btn.onclick = e => { e.preventDefault(); rebinding = action; drawKeys(); };
    row.append(btn);
    keyList.appendChild(row);
  }
}
resetKeys.onclick = () => { opt.keys = { ...DEFAULT_KEYS }; rebinding = null; saveOpt(); drawKeys(); };
addEventListener('keydown', e => {
  if (!rebinding) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.code !== 'Escape') {
    const other = Object.keys(opt.keys).find(a => opt.keys[a] === e.code && a !== rebinding);
    if (other) opt.keys[other] = opt.keys[rebinding]; // swap if that key was already used
    opt.keys[rebinding] = e.code;
    saveOpt();
  }
  rebinding = null;
  drawKeys();
}, true);
drawKeys();
for (const id of ['openOpt', 'pauseOpt', 'closeOpt', 'menuOpt'])
  document.getElementById(id).onclick = () => { rebinding = null; drawKeys(); document.getElementById('options').classList.toggle('hidden', id === 'closeOpt'); };

