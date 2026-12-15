const MAPS = { bazaar: { name: 'BAZAAR', build: buildBazaar }, castle: { name: 'CASTLE', build: buildCastle }, station: { name: 'STATION', build: buildStation }, jungle: { name: 'JUNGLE', build: buildJungle }, frost: { name: 'FROZEN FORTRESS ⚑', build: buildFrost, ctf: true } };
function setMap(id) {
  if (!MAPS[id] || id === mapId) return;
  mapId = id;
  MAPS[id].build();
}
setMap('bazaar');

// gun on screen
