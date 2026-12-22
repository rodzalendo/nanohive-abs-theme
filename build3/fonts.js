#!/usr/bin/env node
/* Fills theme3/fonts from unpacked @fontsource packages:
     node build3/fonts.js <folder with the unpacked packages>
   These are for the e-reader, where a book page may only load fonts handed to it by
   the reader itself, and for OpenDyslexic, which Google Fonts does not have.
   All of them are under the SIL Open Font License (theme3/fonts/LICENSES.txt).

   index.json: { key: { name, files: [[file, subset, style, weight, unicode-range]] } } */
const fs = require('fs');
const path = require('path');
const src = process.argv[2], out = path.join(__dirname, '../theme3/fonts');
fs.mkdirSync(out, { recursive: true });
const FONTS = {
  literata: ['Literata', 'literata', ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext', 'greek', 'greek-ext', 'vietnamese'], true],
  merriweather: ['Merriweather', 'merriweather', ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext', 'vietnamese'], true],
  atkinson: ['Atkinson Hyperlegible Next', 'atkinson-hyperlegible-next', ['latin', 'latin-ext'], true],
  lexend: ['Lexend', 'lexend', ['latin', 'latin-ext', 'vietnamese'], false],
  opendyslexic: ['OpenDyslexic', 'opendyslexic', ['latin'], true]
};
const dirs = fs.readdirSync(src), index = {}, lic = [];
let total = 0;
Object.keys(FONTS).forEach((k) => {
  const [name, id, subsets, italic] = FONTS[k];
  const pkg = path.join(src, dirs.find((d) => d.includes(id + '-') && !/\.tgz$/.test(d)), 'package');
  const variable = /variable/.test(pkg), ranges = JSON.parse(fs.readFileSync(path.join(pkg, 'unicode.json'), 'utf8'));
  const weights = JSON.parse(fs.readFileSync(path.join(pkg, 'metadata.json'), 'utf8'));
  const span = variable ? weights.variable.wght.min + ' ' + weights.variable.wght.max : null;
  index[k] = { name: name, files: [] };
  subsets.forEach((sub) => (italic ? ['normal', 'italic'] : ['normal']).forEach((st) => {
    (variable ? [span] : ['400', '700']).forEach((w) => {
      const from = id + '-' + sub + '-' + (variable ? 'wght' : w) + '-' + st + '.woff2';
      const to = k + '-' + sub + (variable ? '' : '-' + w) + (st === 'italic' ? '-i' : '') + '.woff2';
      fs.copyFileSync(path.join(pkg, 'files', from), path.join(out, to));
      total += fs.statSync(path.join(out, to)).size;
      index[k].files.push([to, sub, st, w, k === 'opendyslexic' ? '' : ranges[sub]]);
    });
  }));
  lic.push('===== ' + name + ' =====\n' + fs.readFileSync(path.join(pkg, 'LICENSE'), 'utf8').trim());
});
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index));
fs.writeFileSync(path.join(out, 'LICENSES.txt'), lic.join('\n\n') + '\n');
fs.writeFileSync(path.join(out, 'opendyslexic.css'), index.opendyslexic.files.map((f) =>
  '@font-face{font-family:"OpenDyslexic";font-style:' + f[2] + ';font-weight:' + f[3] + ';font-display:swap;src:url(' + f[0] + ') format("woff2");}').join('\n') + '\n');
console.log(Object.keys(index).map((k) => k + ' ' + index[k].files.length).join(', '), Math.round(total / 1024) + ' KB');
