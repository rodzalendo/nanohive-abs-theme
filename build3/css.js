#!/usr/bin/env node
/*
 * Builds theme3/styles.js: the look of NanoHive's OWN widgets (stars, rating
 * popups, rankings, the filter overlay, hero, rows...) taken from the ABS 2
 * stylesheets, keeping only rules that style our nodes.
 *
 * A selector survives when the last part that names one of ours (#nh-x, .nh-x)
 * is followed only by plain parts (tags, pseudo classes, attributes that are not
 * ABS markup hooks). Leading ABS 2 page ids (#item-page-wrapper, #page-wrapper,
 * #bookshelf...) are dropped from the front so the rule still reaches our node.
 * Everything that restyles ABS 2 itself is left behind.
 *
 *   node build3/css.js          write theme3/styles.js
 *   node build3/css.js --list   also print what was dropped
 *
 * Needs postcss + postcss-selector-parser (installed in .local/tools/lint).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const req = (m) => require(path.join(ROOT, '.local/tools/lint/node_modules', m));
const postcss = req('postcss');
const sp = req('postcss-selector-parser');

const grabLiteral = (file, startNeedle) => {
  const s = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const a = s.indexOf(startNeedle);
  if (a < 0) throw new Error('no ' + startNeedle + ' in ' + file);
  const open = s.indexOf('`', a) + 1;
  const close = s.indexOf('`', open);
  const body = s.slice(open, close);
  if (body.includes('${')) throw new Error('interpolation in ' + file);
  return body.replace(/\\\\/g, '\\');
};

const sources = [
  ['theme/core.js', grabLiteral('theme/core.js', '  const css = `')],
  ['theme/book-details.js', grabLiteral('theme/book-details.js', '  const css = `')]
];

// Ancestor ids that only exist in ABS 2: removed from the front of a selector.
const ABS2_IDS = new Set(['toolbar', 'item-page-wrapper', 'page-wrapper', 'bookshelf', 'appbar', 'app-content', '__nuxt', '__layout', 'mediaPlayerContainer', 'siderail-buttons-container']);
const isOurs = (n) => ((n.type === 'class' || n.type === 'id') && /^nh-/.test(n.value)) ||
  (n.type === 'pseudo' && /^:(is|where)$/.test(n.value) && n.nodes.length && n.nodes.every((sel) => sel.nodes.some(isOurs)));
const isRootish = (compound) => compound.some((n) => n.type === 'tag' && /^(html|body)$/.test(n.value)) || compound.some((n) => n.type === 'pseudo' && n.value === ':root');
const plain = (n) => {
  if (n.type === 'tag' || n.type === 'universal' || n.type === 'nesting') return true;
  if (n.type === 'pseudo') {
    // :is()/:not()/:has() with ABS markup inside are not plain
    return !n.nodes.length || n.nodes.every((sel) => sel.nodes.every((x) => x.type === 'combinator' || plain(x) || isOurs(x)));
  }
  if (n.type === 'attribute') return !/^(cy-id|id|aria-label|class|style|href)$/.test(n.attribute);
  if (n.type === 'class') return /^nh-/.test(n.value);
  return false;
};

const kept = [];
const dropped = [];

const keepSelector = (selStr) => {
  let out = null;
  try {
    sp((root) => {
      root.each((sel) => {
        // split into compounds by combinators
        const compounds = [[]];
        const combs = [];
        sel.each((n) => {
          if (n.type === 'combinator') { combs.push(n.value); compounds.push([]); } else if (n.type !== 'comment') compounds[compounds.length - 1].push(n);
        });
        // drop ABS 2 page ancestors from the front
        while (compounds.length > 1 && compounds[0].length === 1 && compounds[0][0].type === 'id' && ABS2_IDS.has(compounds[0][0].value)) {
          compounds.shift(); combs.shift();
        }
        // also "html.nh-x #page-wrapper ..." style: drop a page id right after a root compound
        if (compounds.length > 2 && isRootish(compounds[0]) && compounds[1].length === 1 && compounds[1][0].type === 'id' && ABS2_IDS.has(compounds[1][0].value)) {
          compounds.splice(1, 1); combs.splice(0, 1);
        }
        let last = -1;
        compounds.forEach((c, i) => { if (c.some(isOurs) && !isRootish(c)) last = i; });
        if (last < 0) return;
        // ours may carry state classes (.sel, .p1) and attributes but no foreign id;
        // what comes after lives inside our node, so it is our markup: anything goes
        const okAfter = compounds[last].every((n) => n.type !== 'id' || isOurs(n));
        // ancestors before ours: our classes, root-ish compounds, or plain
        const okBefore = compounds.slice(0, last).every((c) => isRootish(c) ? c.every((n) => n.type === 'tag' || n.type === 'pseudo' || isOurs(n) || (n.type === 'class' && /^(theme-|nh-)/.test(n.value))) : (c.some(isOurs) ? c.every((n) => n.type !== 'id' || isOurs(n)) : c.every(plain)));
        if (!okAfter || !okBefore) return;
        out = compounds.map((c, i) => c.map(String).join('').trim() + (i < combs.length ? (combs[i].trim() ? ' ' + combs[i].trim() + ' ' : ' ') : '')).join('');
      });
    }).processSync(selStr);
  } catch (e) { return null; }
  return out;
};

let total = 0;
const outRoot = postcss.root();
for (const [file, css] of sources) {
  const root = postcss.parse(css, { from: file });
  root.walkRules((rule) => {
    if (rule.parent && rule.parent.type === 'atrule' && /keyframes/i.test(rule.parent.name)) return;
    total++;
    const sels = rule.selectors.map((s) => [s, keepSelector(s)]);
    const good = sels.filter((x) => x[1]).map((x) => x[1]);
    sels.filter((x) => !x[1] && /nh-/.test(x[0])).forEach((x) => dropped.push(x[0]));
    if (!good.length) { rule.remove(); return; }
    rule.selectors = good;
    kept.push(rule);
  });
  // drop empty at-rules, keep keyframes that our kept rules reference
  root.walkAtRules((at) => { if (!/keyframes/i.test(at.name) && at.nodes && !at.nodes.length) at.remove(); });
  root.walkComments((c) => c.remove());
  root.walkAtRules((at) => { if (at.nodes && !at.nodes.length) at.remove(); });
  outRoot.append(root.nodes);
}
// keep only keyframes whose names are used
let cssText = outRoot.toString();
const used = new Set();
outRoot.walkDecls(/^animation(-name)?$/, (d) => d.value.split(/[\s,]+/).forEach((w) => used.add(w)));
outRoot.walkAtRules(/keyframes/i, (at) => { if (!used.has(at.params.trim())) at.remove(); });
// the root variable block from core.js (names the ported CSS leans on), minus ABS 2 colour hooks
const vars = [];
postcss.parse(sources[0][1]).walkRules(':root', (r) => r.walkDecls(/^--nh-/, (d) => vars.push(d.prop + ':' + d.value)));
cssText = ':where(:root){' + vars.join(';') + '}\n' + outRoot.toString();
cssText = cssText.replace(/\n\s*\n/g, '\n');
// the ABS 3 only "Up next" row wears the same clothes as the two rating rows
cssText = cssText.replace(/#nh-rate-finished-row, #nh-mark-finished-row(?=\))/g, (m) => m + ', #nh-up-next-row');

const out = '/* NanoHive ABS 3 - widget styles, GENERATED by build3/css.js from the ABS 2 stylesheets. Do not edit. */\n' +
  '(function () {\n  \'use strict\';\n  if (document.getElementById(\'nh3-widgets\')) return;\n' +
  '  var s = document.createElement(\'style\');\n  s.id = \'nh3-widgets\';\n  s.textContent = ' + JSON.stringify(cssText) + ';\n' +
  '  (document.head || document.documentElement).appendChild(s);\n})();\n';
fs.writeFileSync(path.join(ROOT, 'theme3/styles.js'), out);
console.log('rules seen ' + total + ', kept ' + kept.length + ', dropped selectors naming ours ' + dropped.length + ', css ' + cssText.length + ' bytes');
if (process.argv.includes('--list')) dropped.forEach((d) => console.log('  - ' + d.replace(/\s+/g, ' ')));
