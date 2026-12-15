// ---------- BOT DIFFICULTY ----------
// react: seconds before shooting, miss/spread: inaccuracy, delay: extra time between shots
// slide: slides per second, perfect: chance per frame to time a PERFECT dash/jump at the end of a slide, abil: how often it uses its ability
const LEVELS = {
  baby:   { color: '#db2777', react: 2.4,  miss: 1.8,  spread: 0.16, delay: 2.0, dash: 0,    flair: 0.1,  headshots: false, slide: 0,    perfect: 0,    abil: 0 },
  easy:   { color: '#15803d', react: 1.3,  miss: 0.9,  spread: 0.09, delay: 1.0, dash: 0.15, flair: 0.25, headshots: false, slide: 0.12, perfect: 0,    abil: 0.3 },
  medium: { color: '#ca8a04', react: 0.85, miss: 0.55, spread: 0.06, delay: 0.5, dash: 0.4,  flair: 0.7,  headshots: true,  slide: 0.35, perfect: 0.02, abil: 0.7 },
  hard:   { color: '#b91c1c', react: 0.45, miss: 0.25, spread: 0.04, delay: 0,   dash: 0.8,  flair: 1.5,  headshots: true,  slide: 0.7,  perfect: 0.06, abil: 1 },
  insane: { color: '#6d28d9', react: 0.12, miss: 0.05, spread: 0.012, delay: 0,  dash: 1.6,  flair: 2.4,  headshots: true,  slide: 1.2,  perfect: 0.15, abil: 1.5, aim: 0.9 },
};
const botLevel = {};
let lastLevel = 'easy'; // new bots get the last difficulty you picked

// ---------- LOBBY ----------
// slots 0-4 = blue, 5-9 = red. null = empty
const slots = Array(10).fill(null);
slots[0] = 'YOU';
let selected = null, botNum = 1, myName = 'YOU', mp = null; // mp = online room, null = solo
const isHuman = n => n === myName || !!(mp && mp.humans[n]);
const lobbySend = o => { try { mp.ws.send(JSON.stringify(o)); } catch {} };
function resetSolo() {
  slots.fill(null);
  slots[0] = 'YOU';
  for (const k in botLevel) delete botLevel[k];
  selected = null;
  botNum = 1;
  myName = 'YOU';
}

function drawMapPick() {
  const box_ = document.getElementById('mapPick');
  box_.textContent = '';
  for (const [id, m] of Object.entries(MAPS)) {
    const b = document.createElement('button');
    b.textContent = m.name;
    b.className = id === mapId ? 'on' : '';
    b.disabled = !!mp && !mp.host;
    b.onclick = () => { setMap(id); if (mp) lobbySend({ t: 'map', id }); drawMapPick(); };
    box_.append(b);
  }
}
function drawLobby() {
  drawMapPick();
  document.getElementById('roomInfo').textContent = mp ? `ROOM CODE: ${mp.code}` + (mp.host ? '   (you are the host)' : '   (waiting for the host)') : '';
  document.getElementById('start').style.display = mp && !mp.host ? 'none' : '';
  for (const t of [0, 1]) {
    const col = document.getElementById('t' + t);
    col.querySelectorAll('.slot').forEach(e => e.remove());
    for (let i = t * 5; i < t * 5 + 5; i++) {
      const d = document.createElement('div');
      d.className = 'slot' + (slots[i] ? ' full ' + (botLevel[slots[i]] || '') : '') + (selected === i ? ' sel' : '');
      d.textContent = slots[i] ? slots[i] + (mp && slots[i] === myName ? ' (you)' : '') : (mp && !mp.host ? '+ sit here' : '+ bot');
      d.onclick = () => {
        if (slots[i]) selected = selected === i ? null : i;
        else if (mp) {
          if (selected !== null) { lobbySend({ t: 'move', from: selected, to: i }); selected = null; }
          else if (mp.host) lobbySend({ t: 'addbot', i, level: lastLevel });
          else lobbySend({ t: 'sit', i });
        } else if (selected !== null) { slots[i] = slots[selected]; slots[selected] = null; selected = null; }
        else { slots[i] = 'Bot ' + botNum++; botLevel[slots[i]] = lastLevel; }
        drawLobby();
      };
      if (slots[i] && !isHuman(slots[i]) && (!mp || mp.host)) {
        const x = document.createElement('span');
        x.className = 'x';
        x.textContent = '✕';
        x.onclick = e => { e.stopPropagation(); if (mp) lobbySend({ t: 'rm', i }); else slots[i] = null; selected = null; drawLobby(); };
        d.appendChild(x);
      }
      col.appendChild(d);
    }
  }
  const picker = document.getElementById('diff'), name = slots[selected];
  picker.textContent = '';
  if (!name || isHuman(name) || (mp && !mp.host)) return;
  picker.append(name + ': ');
  for (const [level, l] of Object.entries(LEVELS)) {
    const b = document.createElement('button');
    b.textContent = (botLevel[name] === level ? '✓ ' : '') + level.toUpperCase();
    b.style.background = l.color;
    b.onclick = () => { if (mp) lobbySend({ t: 'level', name, level }); else botLevel[name] = level; lastLevel = level; selected = null; drawLobby(); };
    picker.appendChild(b);
  }
}
drawLobby();

