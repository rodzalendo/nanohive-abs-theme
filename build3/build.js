#!/usr/bin/env node
/* Builds theme3/i18n.js, the strings for the ABS 3 theme.

   Sources, merged in this order (later wins):
     1. the ABS 2 theme's own tables (theme/enhancements.js, theme/book-details.js),
        read straight out of the source so the two themes never drift apart
     2. build3/strings.js, strings that only exist in the ABS 3 theme

   Only keys the ABS 3 theme actually mentions are kept (a key counts when its
   name appears as a word anywhere in theme3/*.js), so the page does not carry
   the whole ABS 2 dictionary.

   Every kept key must exist in all 40 languages. Missing ones are listed and the
   build exits non-zero:  node build3/build.js            (writes theme3/i18n/<lang>.js)
                          node build3/build.js --check    (only checks)          */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const LANGS = ['en', 'pl', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'cs', 'sk', 'da', 'sv', 'no', 'fi', 'ru', 'uk', 'be', 'bg', 'hr', 'sl', 'hu', 'ro', 'lt', 'lv', 'et', 'el', 'tr', 'ca', 'eu', 'is', 'ja', 'ko', 'zh', 'ar', 'he', 'fa', 'hi', 'bn', 'gu', 'vi'];

// Pull `<decl> {` ... matching `}` out of a source file and evaluate the literal.
function grab(src, decl) {
  const at = src.indexOf(decl);
  if (at < 0) throw new Error('not found: ' + decl);
  let i = src.indexOf('{', at), depth = 0, q = null, esc = false;
  const start = i;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) break; }
  }
  return vm.runInNewContext('(' + src.slice(start, i + 1) + ')');
}

const enh = fs.readFileSync(path.join(ROOT, 'theme/enhancements.js'), 'utf8');
const bd = fs.readFileSync(path.join(ROOT, 'theme/book-details.js'), 'utf8');

const out = {};
LANGS.forEach((l) => { out[l] = {}; });
const put = (table, prefix) => {
  Object.keys(table).forEach((l) => {
    if (!out[l]) return;
    const row = table[l];
    if (row && typeof row === 'object' && !Array.isArray(row)) {
      Object.keys(row).forEach((k) => { out[l][(prefix || '') + k] = row[k]; });
    }
  });
};
// one string per language: { en: '...', pl: '...' } -> key
const putFlat = (table, key) => {
  Object.keys(table).forEach((l) => { if (out[l] && typeof table[l] === 'string') out[l][key] = table[l]; });
};

// 1. ABS 2 tables. PANEL_T gets NH_T_EXTRA and NH_T_V21 on top, like the ABS 2 merge.
put(grab(enh, 'const PANEL_T = {'));
put(grab(enh, 'const NH_T_EXTRA = {'));
put(grab(enh, 'const NH_T_V21 = {'));
put(grab(enh, 'const dictionary = {'), 'h_');      // hero carousel + greetings
putFlat(grab(enh, 'const NH_HERO_ASK = {'), 'h_ask');
putFlat(grab(enh, 'const NH_HERO_RESET_BTN = {'), 'h_resetBtn');
put(grab(bd, 'const NH_RT_T = {'), 'rt_');         // the ratings block
put(grab(bd, 'const NH_BD_DT = {'), 'bd_');        // started / finished dates
put(grab(bd, 'const NH_RP_T = {'), 'rp_');         // report a problem
put(require('./abs-strings.json'));                // ABS's own words (abs-strings.js)

// 1b. Gap fillers: strings the ABS 2 tables only had in a few languages. Each
//     build3/tr3-*.js file is { lang: [strings in TR3_KEYS order] }. They only
//     fill holes, an existing ABS 2 translation always wins.
const TR3_KEYS = require('./tr3-keys.js');
fs.readdirSync(__dirname).filter((n) => /^tr3-[a-z]+\.js$/.test(n) && n !== 'tr3-keys.js').forEach((n) => {
  const t = require('./' + n);
  Object.keys(t).forEach((l) => {
    if (!out[l]) throw new Error(n + ': unknown language ' + l);
    if (t[l].length > TR3_KEYS.length) throw new Error(n + ': ' + l + ' has ' + t[l].length + ' strings, expected at most ' + TR3_KEYS.length);
    t[l].forEach((v, i) => { if (v !== null && out[l][TR3_KEYS[i]] === undefined) out[l][TR3_KEYS[i]] = v; });
  });
});

// 2. ABS 3 only strings
const own = require('./strings.js');
const ownKeys = Object.keys(own).filter((k) => k.indexOf('__') !== 0);
ownKeys.forEach((k) => {
  Object.keys(own[k]).forEach((l) => { if (out[l]) out[l][k] = own[k][l]; });
});

// Keep what theme3 mentions.
const code = fs.readdirSync(path.join(ROOT, 'theme3')).filter((f) => /\.js$/.test(f) && f !== 'i18n.js')
  .map((f) => fs.readFileSync(path.join(ROOT, 'theme3', f), 'utf8')).join('\n');
// The prefixed tables (h_ rt_ bd_ rp_) are read through a prefix, by their bare
// names (t.morning, T.started): kept when the bare name appears.
const used = Object.keys(out.en).filter((k) => {
  const bare = k.replace(/^(h|rt|bd|rp|abs)_/, '');
  return new RegExp('\\b' + bare.replace(/\$/g, '\\$') + '\\b').test(code);
});
ownKeys.forEach((k) => { if (used.indexOf(k) === -1) used.push(k); });

const missing = [];
used.forEach((k) => {
  LANGS.forEach((l) => { if (out[l][k] === undefined) missing.push(l + ':' + k); });
});

const pruned = {};
LANGS.forEach((l) => {
  pruned[l] = {};
  used.forEach((k) => { if (out[l][k] !== undefined) pruned[l][k] = out[l][k]; });
});

// One file per language, theme3/i18n/<lang>.js, each carrying English (the key
// list and the fallback) plus its own table. nginx picks the file from ABS 3's
// language cookie (default.conf.template, $nh_lang), so a page inlines ~2 tables,
// not 40. The files ADD to NH3.I18N, so app.js can also load one later when the
// language changes without a reload.
const ver = own.__meta ? own.__meta : '1';
const fileFor = (l) => {
  const t = { en: pruned.en };
  if (l !== 'en') t[l] = pruned[l];
  return '/* NanoHive ABS 3 - Strings (' + l + ')  v' + ver + '  (generated by build3/build.js, do not edit) */\n' +
    '(function () {\n  \'use strict\';\n  if (!window.__NH_V3 || !window.NH3) return;\n' +
    '  var I = window.NH3.I18N = window.NH3.I18N || {}, t = ' + JSON.stringify(t) + ';\n' +
    '  Object.keys(t).forEach(function (l) { I[l] = t[l]; });\n})();\n';
};
const body = fileFor('pl');

console.log('keys used by theme3:', used.length, '| one language file ~' + Math.round(body.length / 1024) + ' KB');
if (missing.length) {
  const byKey = {};
  missing.forEach((m) => { const [l, k] = m.split(':'); (byKey[k] = byKey[k] || []).push(l); });
  console.log('MISSING translations (' + missing.length + '):');
  Object.keys(byKey).forEach((k) => console.log('  ' + k + ': ' + byKey[k].join(' ')));
}
if (process.argv.indexOf('--check') === -1) {
  const dir = path.join(ROOT, 'theme3/i18n');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);
  LANGS.forEach((l) => fs.writeFileSync(path.join(dir, l + '.js'), fileFor(l)));
  const old = path.join(ROOT, 'theme3/i18n.js');
  if (fs.existsSync(old)) fs.unlinkSync(old);
  console.log('wrote theme3/i18n/<lang>.js for ' + LANGS.length + ' languages');
}
process.exit(missing.length ? 1 : 0);
