// node build.js : packs the game into one file, ready-or-bot.html, that works offline.
const fs = require('fs'), read = f => fs.readFileSync(__dirname + '/' + f, 'utf8'), b64 = f => fs.readFileSync(__dirname + '/' + f).toString('base64');
const css = read('style.css').replace(/url\((font\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(f)})`);
fs.writeFileSync(__dirname + '/ready-or-bot.html', read('index.html').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>\n${read(f)}</script>`));
