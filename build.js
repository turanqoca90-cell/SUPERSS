// Glues the pieces in src/ into ONE index.html (same code, same order as the old single file).
// server.js calls build() on every page load, so a changed piece goes live as soon as it is deployed.
// By hand: node build.js   -> writes index.html (use that file for the chat artifact preview).
// Pieces are joined in number order (names are number + letter, like 2B, 10J, 18R): src/css/*.css and src/js/*.js.
// To add a piece, drop in a file with the next number + letter at the end (example 30AD_name.js).
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, 'src');
const read = f => {
  const t = fs.readFileSync(path.join(SRC, f), 'utf8');
  return t.endsWith('\n') ? t : t + '\n';
};
const all = dir => fs.readdirSync(path.join(SRC, dir)).filter(f => !f.startsWith('.')).sort((a, b) => parseInt(a) - parseInt(b) || (a < b ? -1 : 1)).map(f => read(dir + '/' + f)).join('');
function build() {
  return read('head.html') + '<style>\n' + all('css') + '</style>\n</head>\n<body>\n' +
    read('body.html') + '<script type="module">\n' + all('js') + '</script>\n</body>\n</html>\n';
}
module.exports = { build };
if (require.main === module) {
  const out = path.join(__dirname, 'index.html');
  fs.writeFileSync(out, build());
  console.log('wrote ' + out);
}
