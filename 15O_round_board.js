// ---------- END OF ROUND BOARD: MVP of each team + kills / deaths / damage ----------
let boardOn = false, boardWin = 0, boardDone = false;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function drawBoard() {
  let html = `<h3 style="color:${boardWin ? '#f87171' : '#60a5fa'}">${boardWin ? 'RED' : 'BLUE'} WINS THE ${boardDone ? 'MATCH' : 'ROUND'}</h3><div class="cols">`;
  for (const t of [0, 1]) {
    const list = players.filter(p => p.team === t).sort((a, b) => b.rk - a.rk || b.rdmg - a.rdmg || a.rd - b.rd);
    const mvp = list[0] && (list[0].rk > 0 || list[0].rdmg > 0) ? list[0] : null;
    html += `<div class="tm t${t}${boardWin === t ? ' win' : ''}"><div class="th"><span>${t ? 'RED' : 'BLUE'}</span><span>${score[t]}</span></div>`;
    html += mvp ? `<div class="mvp"><b>★ MVP</b><span>${esc(mvp.name)}</span><span>${mvp.rk}K ${mvp.rd}D ${Math.round(mvp.rdmg)} dmg</span></div>` : '';
    html += '<table><tr><th>PLAYER</th><th>K</th><th>D</th><th>DMG</th><th>MATCH</th></tr>';
    for (const p of list)
      html += `<tr class="${p === me ? 'me' : ''}"><td>${p === mvp ? '★ ' : ''}${esc(p.name)}</td><td>${p.rk}</td><td>${p.rd}</td><td>${Math.round(p.rdmg)}</td><td class="tot">${p.kills}/${p.deaths} · ${Math.round(p.tdmg)}</td></tr>`;
    html += '</table></div>';
  }
  $('board').innerHTML = html + '</div><div class="hint">MVP = most kills, then most damage · MATCH = kills/deaths · damage so far</div>';
}
function showBoard(winner, done) {
  boardWin = winner;
  boardDone = done;
  boardOn = true;
  if (mp) { const d = {}; for (const p of players) if (owned(p)) d[p.name] = [Math.round(p.rdmg), Math.round(p.tdmg)]; gsend({ k: 'dmg', d }); }
  drawBoard();
  $('board').classList.remove('hidden');
  stinger(me && winner === me.team ? 'win' : 'lose');
}
function hideBoard() {
  if (!boardOn) return;
  boardOn = false;
  $('board').classList.add('hidden');
}

