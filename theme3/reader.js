/* NanoHive ABS 3 - Reader  v1.1.1  (injected build) */

/* The e-reader's own screen. ABS 3 opens the book, keeps your place and cleans up
   what books are allowed to run (foliate-js inside its overlay). All of that stays.
   What you see and touch is drawn here instead of ABS's toolbar, side arrows, menu
   and settings window:

   - the page and nothing else. Bars come when you tap the middle or reach for an
     edge, and leave on their own.
   - contents, search, bookmarks, highlights and notes in one drawer
   - one small text panel
   - bookmarks, highlights and text settings follow the user (/_nh/api/reader, prefs)

   ABS's hidden buttons are still pressed for the things only it can do (closing,
   zooming a PDF or comic, saving a comic page). foliate-js keeps the book in a closed
   shadow root, so the page itself is styled through renderer.setStyles. */

(function () {
  'use strict';
  if (!window.__NH_V3 || !window.NH3) return;
  var NH3 = window.NH3;
  var OVERLAY = 'div.fixed.inset-x-0.top-0.z-80';
  var MARK_COLORS = { 1: '#f2c744', 2: '#6cc08b', 3: '#e58aa8' };
  var BASE_PX = 18, SIZES = [70, 80, 90, 100, 110, 120, 135, 150, 170, 190, 215, 240];
  var LINES = [1.35, 1.6, 1.9];
  var WIDTHS = [['5%', '820px'], ['8%', '700px'], ['12%', '580px']];
  var R = null; // the open reader

  var S = function (k) { var t = NH3.strings(); return t[k] || k; };
  var esc = function (v) { return NH3.esc(v); };
  var fmt = function (k, v) { return S(k).replace('{0}', v); };

  // ---- settings -------------------------------------------------------------------
  function opts() {
    var d = { size: 100, line: 1, width: 1, font: 'serif', page: 'auto', layout: 'two', justify: true, bold: false };
    var own = NH3.settings.reader;
    if (!own) {
      // first time: start from what the person already chose in ABS's reader
      try {
        var a = JSON.parse(localStorage.getItem('ereaderSettings') || 'null');
        if (a) {
          if (a.fontScale) d.size = nearest(a.fontScale);
          if (a.font === 'sans-serif') d.font = 'sans';
          if (a.spread === 'none') d.layout = 'one';
          if (a.theme === 'sepia') d.page = 'paper';
          if (a.theme === 'light') d.page = 'white';
          if (a.textStroke > 30) d.bold = true;
        }
      } catch (e) {}
      return d;
    }
    Object.keys(d).forEach(function (k) { if (typeof own[k] === typeof d[k]) d[k] = own[k]; });
    d.size = nearest(d.size);
    if (!FONTS.concat(EASY).some(function (f) { return f[0] === d.font; })) d.font = 'serif';
    d.line = Math.max(0, Math.min(2, Math.round(d.line)));
    d.width = Math.max(0, Math.min(2, Math.round(d.width)));
    return d;
  }
  function nearest(v) { return SIZES.reduce(function (a, b) { return Math.abs(b - v) < Math.abs(a - v) ? b : a; }); }
  function setOpt(k, v) {
    var o = opts(); o[k] = v;
    NH3.save({ reader: o });
    paint();
  }
  function colours(o) {
    if (o.page === 'paper') return { bg: '#f4ecd8', fg: '#4a3b2c', dark: false };
    if (o.page === 'white') return { bg: '#ffffff', fg: '#1b1b1b', dark: false };
    if (o.page === 'black') return { bg: '#000000', fg: '#c9c5bd', dark: true };
    var cs = getComputedStyle(document.documentElement);
    return { bg: cs.getPropertyValue('--nh-canvas').trim() || '#181512', fg: cs.getPropertyValue('--nh-text-1').trim() || '#f4eee2',
      dark: !document.documentElement.classList.contains('theme-light') };
  }

  // The book's own stylesheet stays in charge of its structure. Ours decides the page:
  // colours, size, spacing, and the typeface unless the reader asked for the book's own.
  function bookCss(o, c) {
    var link = c.dark ? 'color-mix(in srgb, ' + c.fg + ' 78%, ' + accent() + ')' : 'color-mix(in srgb, ' + c.fg + ' 70%, ' + accent() + ')';
    var file = fontFaces(o.font);
    var face = o.font === 'own' ? '' : file ? '"RD ' + o.font + '", ' + (SERIFS[o.font] ? 'Georgia, serif' : 'system-ui, sans-serif') : o.font === 'sans'
      ? 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif'
      : '"Iowan Old Style", Charter, "Palatino Linotype", Palatino, Georgia, "Noto Serif", serif';
    return (file || '') + '@namespace epub "http://www.idpf.org/2007/ops";\n' +
      'html { font-size: ' + (BASE_PX * o.size / 100).toFixed(2) + 'px !important; color-scheme: ' + (c.dark ? 'dark' : 'light') + '; }\n' +
      'html, body { background: ' + c.bg + ' !important; color: ' + c.fg + ' !important; }\n' +
      'body { font-size: 1rem !important; }\n' +
      'body * { color: inherit !important; background-color: transparent !important; border-color: currentColor; }\n' +
      (face ? 'body, body :not(pre, code, kbd, samp, tt, pre *, code *, math, math *, svg, svg *) { font-family: ' + face + ' !important; }\n' : '') +
      'p, li, dd, dt, blockquote, div, span, td { line-height: ' + LINES[o.line] + ' !important; }\n' +
      'h1, h2, h3, h4, h5, h6, h1 *, h2 *, h3 *, h4 * { line-height: 1.25 !important; }\n' +
      (o.bold ? 'body { -webkit-text-stroke: 0.35px currentColor; }\n' : '') +
      'p, li, blockquote, dd { ' + (o.justify ? 'text-align: justify; -webkit-hyphens: auto; hyphens: auto;' : 'text-align: start !important; -webkit-hyphens: manual; hyphens: manual;') +
      ' hanging-punctuation: allow-end last; widows: 2; orphans: 2; }\n' +
      '[align="left"] { text-align: left; } [align="right"] { text-align: right; } [align="center"] { text-align: center; }\n' +
      'a:any-link { color: ' + link + ' !important; text-decoration-thickness: 1px; text-underline-offset: 0.18em; }\n' +
      'img, svg, video { max-width: 100%; }\n' +
      // scanned drawings come on white paper: on a tinted page the page shows through instead
      (c.dark ? 'img { filter: brightness(.84); }\n' : 'img { mix-blend-mode: multiply; }\n') +
      'pre { white-space: pre-wrap !important; }\n' +
      '::selection { background: color-mix(in srgb, ' + accent() + ' 38%, transparent); }\n' +
      'aside[epub|type~="endnote"], aside[epub|type~="footnote"], aside[epub|type~="note"], aside[epub|type~="rearnote"] { display: none; }';
  }
  // A book page may not fetch anything itself (ABS's safety rules), but it accepts files the
  // reader hands over. Only the alphabets the book needs are loaded.
  var SERIFS = { literata: 1, merriweather: 1 };
  var FONTS = [['serif', 'rdSerif', 'Palatino,Georgia,serif'], ['sans', 'rdSans', 'system-ui,sans-serif'], ['literata', 'Literata'], ['merriweather', 'Merriweather'], ['own', 'rdOwn', 'inherit']];
  var EASY = [['atkinson', 'Atkinson'], ['lexend', 'Lexend'], ['opendyslexic', 'OpenDyslexic']];
  var fontIndex = null, fontCss = {};
  function subsets() {
    var md = (R && R.view && R.view.book && R.view.book.metadata) || {}, l = [].concat(md.language || [])[0];
    l = String(l || '').slice(0, 2).toLowerCase();
    return ['latin', 'latin-ext'].concat(/^(ru|uk|be|bg|sr|mk|kk)$/.test(l) ? ['cyrillic', 'cyrillic-ext'] : l === 'el' ? ['greek', 'greek-ext'] : l === 'vi' ? ['vietnamese'] : []);
  }
  function fontFaces(k) {
    if (!/^(literata|merriweather|atkinson|lexend|opendyslexic)$/.test(k)) return '';
    var subs = subsets(), id = k + subs.join();
    if (id in fontCss) return fontCss[id];
    fontCss[id] = '';
    fontIndex = fontIndex || fetch('/_nh/v3/fonts/index.json').then(function (r) { return r.json(); });
    fontIndex.then(function (ix) {
      return Promise.all(ix[k].files.filter(function (f) { return subs.indexOf(f[1]) >= 0; }).map(function (f) {
        return fetch('/_nh/v3/fonts/' + f[0]).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
          return '@font-face{font-family:"RD ' + k + '";font-style:' + f[2] + ';font-weight:' + f[3] + ';src:url(' + URL.createObjectURL(b) + ');' + (f[4] ? 'unicode-range:' + f[4] + ';' : '') + '}';
        });
      }));
    }).then(function (css) { fontCss[id] = css.join('\n') + '\n'; paintPage(); })
      .catch(function () { delete fontCss[id]; fontIndex = null; });
    return '';
  }
  function accent() { return NH3.settings.accentColor || '#e0c27a'; }

  // ---- the open book -----------------------------------------------------------------
  function find() {
    var list = document.querySelectorAll(OVERLAY);
    for (var i = 0; i < list.length; i++) if (list[i].querySelector(':scope > header') && list[i].querySelector(':scope > main')) return list[i];
    return null;
  }
  function props(root) {
    return NH3.propsUp(root.querySelector('main'), function (p) { return p.libraryItemId && 'ebookFormat' in p && p.onClose; }, 40) || {};
  }

  function mount(root) {
    var p = props(root);
    R = { root: root, view: null, rend: null, item: p.libraryItemId || '', file: p.fileId || '', title: p.title || (root.querySelector('header h1') || {}).textContent || '',
      fixed: /^(pdf|cbz|cbr)$/i.test(p.ebookFormat || ''), comic: /^cb[zr]$/i.test(p.ebookFormat || ''), marks: [], loc: null, docs: [], origin: null, panel: '', offs: [] };
    R.key = R.item + (R.file ? '.' + R.file : '');
    build();
    on(window, 'keydown', keys, true);
    on(document, 'visibilitychange', function () { if (!document.hidden) wake(); });
    paint();
    bars(true);
    wake();
    loadMarks();
    chase();
  }
  function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); if (R) R.offs.push(function () { t.removeEventListener(ev, fn, o); }); }
  function unmount() {
    var r = R; if (!r) return;
    R = null;
    clearTimeout(r.hideT); clearTimeout(r.searchT); clearTimeout(r.selT); clearTimeout(r.originT); cancelAnimationFrame(r.raf);
    r.dead = true;
    r.offs.forEach(function (f) { try { f(); } catch (e) {} });
    if (r.lock) { try { r.lock.release(); } catch (e) {} }
    if (r.ui) r.ui.remove();
  }
  // ABS makes the book element a moment after the overlay, and the renderer after that. Being
  // there first means the first page is already drawn the right way.
  function chase() {
    if (!R) return;
    if (!R.root.isConnected) { unmount(); return; }
    var v = R.root.querySelector('foliate-view');
    if (v && v !== R.view) { R.view = v; hookView(v); }
    if (v && v.renderer && v.renderer !== R.rend) { R.rend = v.renderer; hookRenderer(); }
    if (!R.rend || !R.loc) R.raf = requestAnimationFrame(chase);
  }

  function hookView(v) {
    on(v, 'load', function (e) { hookDoc(e.detail.doc, e.detail.index); });
    on(v, 'relocate', function (e) { moved(e.detail); });
    on(v, 'create-overlay', function (e) { drawMarks(e.detail.index); });
    on(v, 'draw-annotation', function (e) { e.detail.draw(inkRects, { color: e.detail.annotation.color }); });
    on(v, 'show-annotation', function (e) {
      R.hitAt = Date.now();
      var m = R.marks.filter(function (x) { return x.k !== 'b' && x.c === e.detail.value; })[0];
      if (m) markPop(m, e.detail.range);
    });
    on(v, 'link', function (e) { link(e); });
  }
  function inkRects(rects, o) {
    var ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'g');
    g.setAttribute('fill', o.color);
    g.style.opacity = '.38';
    Array.prototype.forEach.call(rects, function (q) {
      var el = document.createElementNS(ns, 'rect');
      el.setAttribute('x', q.left); el.setAttribute('y', q.top); el.setAttribute('width', q.width); el.setAttribute('height', q.height); el.setAttribute('rx', 2);
      g.append(el);
    });
    return g;
  }
  function hookRenderer() {
    var r = R.rend;
    if (!R.fixed && typeof r.setStyles === 'function' && !r.__nhSet) {
      // ABS sends its own page style whenever its settings change: ours goes out instead
      r.__nhSet = r.setStyles;
      r.setStyles = function () { return r.__nhSet.call(r, r.__nhCss || ''); };
    }
    paintPage();
    on(r, 'scroll', scrolled);
    try { (r.getContents() || []).forEach(function (x) { if (x && x.doc) hookDoc(x.doc, x.index); }); } catch (e) {}
    if (R.view.lastLocation) moved(R.view.lastLocation);
  }

  function hookDoc(doc, index) {
    if (!doc || doc.__nhHook) return;
    doc.__nhHook = true;
    var me = R;
    var ok = function (fn) { return function (e) { if (R === me) fn(e); }; };
    doc.addEventListener('keydown', ok(keys), true);
    doc.addEventListener('click', ok(function (e) { tap(e, frameX(doc, e.clientX)); }));
    doc.addEventListener('wheel', ok(wheel), { passive: true });
    doc.addEventListener('mousemove', ok(function (e) { var q = frameRect(doc); hover(e.clientY + q.top); }), { passive: true });
    // foliate turns the page on any finger movement; while text is selected the finger is
    // on a selection handle
    ['touchmove', 'touchend'].forEach(function (t) {
      doc.addEventListener(t, function (e) { var s = doc.getSelection(); if (s && !s.isCollapsed) e.stopImmediatePropagation(); }, true);
    });
    doc.addEventListener('selectionchange', ok(function () {
      clearTimeout(R.selT);
      R.selT = setTimeout(function () { if (R === me) selected(doc, index); }, 350);
    }));
  }
  function frameRect(doc) {
    try { return doc.defaultView.frameElement.getBoundingClientRect(); } catch (e) { return { left: 0, top: 0 }; }
  }
  function frameX(doc, x) { return x + frameRect(doc).left; }

  // ---- moving around ---------------------------------------------------------------------
  function turn(dir) {
    if (!R || !R.view) return;
    hidePop();
    if (R.origin && ++R.origin.turns > 3) setOrigin(null);
    if (dir < 0) R.view.goLeft(); else R.view.goRight();
    if (!R.panel) bars(false);
  }
  function tap(e, x) {
    if (e.defaultPrevented || e.button > 0) return;
    if (e.target && e.target.closest && e.target.closest('a[href], button, input, select, textarea, audio, video, summary')) return;
    var doc = e.target && e.target.ownerDocument, sel = doc && doc.getSelection && doc.getSelection();
    if (sel && !sel.isCollapsed) return;
    setTimeout(function () {
      if (!R || Date.now() - (R.hitAt || 0) < 120) return; // that click opened a highlight
      if (R.pop) { hidePop(); return; }
      if (R.panel) { panel(''); return; }
      var b = R.root.getBoundingClientRect(), at = (x - b.left) / b.width;
      if (!isScroll() && at < 0.28) turn(-1);
      else if (!isScroll() && at > 0.72) turn(1);
      else bars(!R.shown);
    }, 0);
  }
  function isScroll() { return !R.fixed && opts().layout === 'scroll'; }
  function wheel(e) {
    if (!R || e.ctrlKey || R.fixed) return;
    var now = Date.now(), d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (isScroll()) return;
    if (now - (R.wheelAt || 0) < 380 || Math.abs(d) < 8) { if (Math.abs(d) >= 8 && now - (R.wheelAt || 0) < 380) R.wheelAt = Math.max(R.wheelAt, now - 260); return; }
    R.wheelAt = now;
    var rtl = R.view && R.view.book && R.view.book.dir === 'rtl';
    turn((d > 0) !== !!rtl ? 1 : -1);
  }
  function scrolled() {
    if (!R || !R.ui) return;
    var r = R.rend, end = isScroll() && r.viewSize > 0 && r.viewSize - r.end < 6;
    R.ui.classList.toggle('rd-end', !!end);
  }
  function keys(e) {
    if (!R || !R.root.isConnected) return;
    var typing = e.target && e.target.closest && e.target.closest('input, textarea');
    var stop = function () { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === 'Escape') {
      if (R.pop) { stop(); hidePop(); } else if (R.panel) { stop(); panel(''); }
      return; // nothing of ours open: ABS closes the book
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && e.target.closest && e.target.closest('#nh3-reader button, #nh3-reader [role="slider"]') && (e.key === ' ' || e.key === 'Enter')) return;
    if (isScroll() && /^(Page|Home|End| )/.test(e.key)) return;
    // with a book playing, the space bar belongs to the player
    if (e.key === ' ' && document.querySelector('.player-shell')) return;
    if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) { stop(); turn(rtl() ? -1 : 1); }
    else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) { stop(); turn(rtl() ? 1 : -1); }
    else if (e.key === 'ArrowLeft' && !e.target.closest('#nh3-reader')) { stop(); turn(-1); }
    else if (e.key === 'ArrowRight' && !e.target.closest('#nh3-reader')) { stop(); turn(1); }
  }
  function rtl() { return !!(R.view && R.view.book && R.view.book.dir === 'rtl'); }

  // Any jump remembers where you were, so a look at another chapter is one tap from undone.
  function jump(target, isFrac) {
    if (!R || !R.view) return Promise.resolve();
    var loc = R.loc;
    if (loc) setOrigin({ cfi: loc.cfi, page: loc.section ? loc.section.current : 0, f: loc.fraction || 0, turns: 0 });
    hidePop();
    return Promise.resolve(isFrac ? R.view.goToFraction(target) : R.view.goTo(target)).catch(function () {});
  }
  function setOrigin(o) {
    R.origin = o;
    clearTimeout(R.originT);
    if (o) R.originT = setTimeout(function () { if (R && R.origin === o) setOrigin(null); }, 25000);
    var b = R.ui.querySelector('.rd-return');
    b.hidden = !o;
    if (o) b.querySelector('span:last-child').textContent = fmt('rdBack', R.fixed && R.loc && R.loc.section ? (o.page + 1) + ' / ' + R.loc.section.total : pct(o.f));
  }
  function goBack() {
    var o = R.origin; if (!o) return;
    setOrigin(null);
    R.view.goTo(R.fixed ? o.page : o.cfi);
  }

  // A note reference opens the note right there. Everything else is a jump.
  function link(e) {
    var a = e.detail.a, href = e.detail.href, type = (a.getAttributeNS('http://www.idpf.org/2007/ops', 'type') || '') + ' ' + (a.getAttribute('role') || '');
    var small = /noteref/.test(type) || (a.closest('sup') || a.querySelector('sup')) && /^[\s\[(]*[\d*†‡]+[\s\])]*$/.test(a.textContent);
    e.preventDefault();
    if (!small) { jump(href); return; }
    var rng = a.ownerDocument.createRange(); rng.selectNode(a);
    Promise.resolve(R.view.book.resolveHref(href)).then(function (t) {
      if (!t) return null;
      return R.view.book.sections[t.index].createDocument().then(function (doc) {
        var el = t.anchor && t.anchor(doc);
        el = el && el.nodeType === 1 ? el : null;
        // the target is often just the number: the note is the paragraph around it
        if (el && el.textContent.trim().length < 12) el = el.closest('li, aside, p, dd, div') || el;
        return el ? el.textContent.replace(/[↩↑⏎]\uFE0E?/g, '').replace(/\s+/g, ' ').trim() : '';
      });
    }).then(function (txt) {
      if (!R) return;
      if (!txt || txt.length > 1800) { jump(href); return; }
      R.hitAt = Date.now();
      var box = pop(rng, 'rd-note');
      var q = document.createElement('p'); q.dir = 'auto'; q.textContent = txt; box.appendChild(q);
      place(box, rng);
    }).catch(function () { if (R) jump(href); });
  }

  function pct(f) { try { return new Intl.NumberFormat(NH3.lang(), { style: 'percent' }).format(f || 0); } catch (e) { return Math.round((f || 0) * 100) + '%'; } }
  function mins(m) {
    m = Math.max(1, Math.round(m));
    var u = function (n, unit) { try { return new Intl.NumberFormat(NH3.lang(), { style: 'unit', unit: unit, unitDisplay: 'short' }).format(n); } catch (e) { return n + (unit === 'hour' ? ' h' : ' min'); } };
    return m < 60 ? u(m, 'minute') : u(Math.floor(m / 60), 'hour') + (m % 60 ? ' ' + u(m % 60, 'minute') : '');
  }

  function moved(d) {
    if (!R || !R.ui) return;
    R.loc = d;
    var go = NH3.readAt; // opened from the bookmarks window (mine.js)
    if (go && go.key === R.key) { NH3.readAt = null; later(function () { jump(R.fixed ? Number(go.c) : go.c); }); }
    var ui = R.ui, ch = d.tocItem && d.tocItem.label ? String(d.tocItem.label).trim() : '';
    var total = d.section && d.section.total, cur = d.section && d.section.current;
    var f = R.fixed && total ? (total > 1 ? cur / (total - 1) : 1) : (d.fraction || 0);
    d.fraction = f;
    ui.querySelector('.rd-chapter').textContent = R.fixed ? R.title : (ch || R.title);
    var left = '', right = pct(f);
    if (R.fixed && total) { right = (cur + 1) + ' / ' + total; }
    else if (d.time && d.time.section >= 0.5) left = fmt('rdLeftCh', mins(d.time.section));
    ui.querySelectorAll('.rd-left').forEach(function (n) { n.textContent = left; });
    ui.querySelectorAll('.rd-pct').forEach(function (n) { n.textContent = right; });
    ui.querySelector('.rd-total').textContent = !R.fixed && d.time && d.time.total >= 1 ? fmt('rdLeftBook', mins(d.time.total)) : '';
    var sl = ui.querySelector('.rd-range');
    if (!R.drag) { sl.value = Math.round(f * 1000); sl.style.setProperty('--f', (f * 100).toFixed(2) + '%'); }
    ticks();
    ribbon();
    scrolled();
    if (R.panel === 'contents') tocHere();
    if (R.pop && !R.pop.classList.contains('rd-edit')) hidePop();
  }
  function ticks() {
    if (R.ticked || !R.view || !R.view.getSectionFractions) return;
    var fr = R.view.getSectionFractions();
    if (!fr.length) return;
    R.ticked = true;
    if (R.fixed || fr.length > 60) return;
    R.ui.querySelector('.rd-ticks').innerHTML = fr.slice(1, -1).map(function (x) { return '<i style="inset-inline-start:' + (x * 100).toFixed(2) + '%"></i>'; }).join('');
  }

  // ---- the frame around the page --------------------------------------------------------------
  function ico(n, fill) { return '<span class="material-symbols' + (fill ? ' fill' : '') + '" aria-hidden="true">' + n + '</span>'; }
  function btn(cls, icon, label) { return '<button type="button" class="rd-b ' + cls + '" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + ico(icon) + '</button>'; }
  function build() {
    var ui = document.createElement('div');
    ui.id = 'nh3-reader';
    ui.className = 'nh3-our' + (R.fixed ? ' rd-fixed' : '');
    ui.innerHTML =
      '<div class="rd-chapter" dir="auto"></div>' +
      '<div class="rd-foot"><span class="rd-left"></span><span class="rd-pct"></span></div>' +
      '<button type="button" class="rd-side rd-prev" tabindex="-1" aria-label="' + esc(S('rdPrev')) + '">' + ico('chevron_left') + '</button>' +
      '<button type="button" class="rd-side rd-next" tabindex="-1" aria-label="' + esc(S('rdNext')) + '">' + ico('chevron_right') + '</button>' +
      '<div class="rd-ribbon" hidden></div>' +
      '<div class="rd-top">' + btn('rd-close', 'arrow_back', S('impCloseBtn')) + '<h1 dir="auto"></h1>' +
        (R.fixed ? btn('rd-zout', 'zoom_out', S('rdSmaller')) + btn('rd-zin', 'zoom_in', S('rdBigger')) : '') +
        (R.comic ? btn('rd-save', 'download', S('rdSavePage')) : '') +
        btn('rd-toc', 'toc', S('rdContents')) + (R.fixed ? '' : btn('rd-find', 'search', S('searchCard'))) +
        btn('rd-mark', 'bookmark', S('rdBookmark')) + (R.fixed ? '' : btn('rd-aa', 'format_size', S('rdText'))) + '</div>' +
      '<div class="rd-bottom"><div class="rd-track"><div class="rd-ticks"></div><input type="range" class="rd-range" min="0" max="1000" step="1" value="0" aria-label="' + esc(S('rdPage')) + '"></div>' +
        '<div class="rd-line"><span class="rd-left"></span><span class="rd-pct"></span><span class="rd-total"></span></div></div>' +
      '<button type="button" class="rd-return rd-pill" hidden>' + ico('undo') + '<span></span></button>' +
      '<button type="button" class="rd-more rd-pill"><span>' + esc(S('rdNext')) + '</span>' + ico('expand_more') + '</button>' +
      '<div class="rd-veil"></div><aside class="rd-drawer" aria-label="' + esc(S('rdContents')) + '" inert></aside><div class="rd-text" role="dialog" aria-label="' + esc(S('rdText')) + '" inert></div>';
    R.ui = ui;
    ui.querySelector('h1').textContent = R.title;
    R.root.appendChild(ui);
    var q = function (s, fn) { var b = ui.querySelector(s); if (b) b.addEventListener('click', fn); };
    q('.rd-close', function () { absClick('header > button:last-child'); });
    q('.rd-prev', function () { turn(-1); });
    q('.rd-next', function () { turn(1); });
    q('.rd-more', function () { R.view.next(); });
    q('.rd-return', goBack);
    q('.rd-toc', function () { panel(R.panel === 'contents' ? '' : 'contents'); });
    q('.rd-find', function () { panel(R.panel === 'search' ? '' : 'search'); });
    q('.rd-mark', toggleBookmark);
    q('.rd-aa', function () { panel(R.panel === 'text' ? '' : 'text'); });
    q('.rd-veil', function () { panel(''); });
    q('.rd-zout', function () { absZoom('zoom_out'); });
    q('.rd-zin', function () { absZoom('zoom_in'); });
    q('.rd-save', function () { absZoom('download'); });
    // the paper around the page counts as the page
    on(R.root.querySelector('main'), 'click', function (e) { tap(e, e.clientX); });
    on(R.root.querySelector('main'), 'wheel', wheel, { passive: true });
    on(R.root, 'mousemove', function (e) { hover(e.clientY); }, { passive: true });
    // ABS turns pages on arrow keys anywhere in the document: not from inside our controls
    ui.addEventListener('keydown', function (e) { if (e.key !== 'Escape') e.stopPropagation(); });
    ui.addEventListener('click', function (e) { e.stopPropagation(); });
    var sl = ui.querySelector('.rd-range');
    sl.addEventListener('input', function () {
      R.drag = true;
      sl.style.setProperty('--f', sl.value / 10 + '%');
      var f = sl.value / 1000, n = R.loc && R.loc.section && R.loc.section.total;
      ui.querySelector('.rd-bottom .rd-pct').textContent = R.fixed && n ? (Math.round(f * (n - 1)) + 1) + ' / ' + n : pct(f);
      bars(true);
    });
    sl.addEventListener('change', function () {
      var f = sl.value / 1000, n = R.loc && R.loc.section && R.loc.section.total;
      R.drag = false;
      if (R.fixed) jump(Math.round(f * ((n || 1) - 1))); else jump(f, true);
      bars(true);
    });
  }
  function absClick(sel) { var b = R && R.root.querySelector(':scope > ' + sel); if (b) b.click(); }
  function absZoom(icon) {
    Array.prototype.some.call(R.root.querySelectorAll(':scope > header > button'), function (b) {
      if (b.textContent.trim() !== icon) return false;
      b.click(); return true;
    });
    bars(true);
  }

  function hover(y) {
    if (!R || !matchMedia('(hover: hover)').matches) return;
    var b = R.root.getBoundingClientRect();
    if (y < b.top + 64 || y > b.bottom - 64) bars(true);
  }
  function bars(show) {
    if (!R) return;
    clearTimeout(R.hideT);
    R.shown = !!show;
    R.ui.classList.toggle('rd-on', !!show);
    R.ui.querySelectorAll('.rd-top, .rd-bottom').forEach(function (n) { n.inert = !show; });
    if (show) R.hideT = setTimeout(function idle() {
      if (!R) return;
      if (R.panel || R.drag || R.ui.querySelector('.rd-top:hover, .rd-bottom:hover, .rd-top :focus-visible, .rd-bottom :focus-visible')) { R.hideT = setTimeout(idle, 1500); return; }
      bars(false);
    }, 3200);
  }

  function paint() {
    if (!R) return;
    var c = colours(opts());
    R.root.style.setProperty('--rd-bg', c.bg);
    R.root.style.setProperty('--rd-fg', c.fg);
    R.root.classList.toggle('rd-dark', c.dark);
    R.look = c.bg + c.fg + accent();
    paintPage();
    if (R.panel === 'text') textPanel();
  }
  function paintPage() {
    var r = R && R.rend;
    if (!r || R.fixed) return;
    var o = opts(), css = bookCss(o, colours(o));
    var set = function (k, v) { if (r.getAttribute(k) !== v) r.setAttribute(k, v); };
    set('margin', '60px');
    set('gap', innerWidth < 640 ? ['5%', '8%', '13%'][o.width] : WIDTHS[o.width][0]);
    set('max-inline-size', WIDTHS[o.width][1]);
    set('max-column-count', o.layout === 'two' ? '2' : '1');
    set('flow', o.layout === 'scroll' ? 'scrolled' : 'paginated');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) r.removeAttribute('animated'); else set('animated', '');
    if (css !== r.__nhCss) { r.__nhCss = css; (r.__nhSet || r.setStyles).call(r, css); }
  }
  function wake() {
    if (!R || !navigator.wakeLock) return;
    var me = R;
    navigator.wakeLock.request('screen').then(function (l) { if (me.dead) l.release(); else me.lock = l; }).catch(function () {});
  }

  // Laying out a new chapter takes the browser a moment: let the drawer finish first.
  function later(fn) { var me = R; setTimeout(function () { if (R === me) { fn(); bars(false); } }, 290); }

  // ---- panels ------------------------------------------------------------------------------------
  function panel(name) {
    if (!R) return;
    var ui = R.ui, was = R.panel;
    R.panel = name;
    hidePop();
    var drawer = name === 'contents' || name === 'marks' || name === 'search';
    ui.classList.toggle('rd-draw', drawer);
    ui.classList.toggle('rd-txt', name === 'text');
    ui.querySelector('.rd-drawer').inert = !drawer;
    ui.querySelector('.rd-text').inert = name !== 'text';
    if (drawer) drawerFill(name);
    if (name === 'text') textPanel();
    if (was === 'search' && name !== 'search' && R.view) { R.searchId = (R.searchId || 0) + 1; }
    if (!name && was) { try { R.view.clearSearch(); } catch (e) {} R.query = ''; }
    if (!name && ui.contains(document.activeElement)) document.activeElement.blur();
    // the bars hold still while a panel slides, and leave on their own afterwards
    if (name || was) bars(true);
  }

  function drawerFill(tab) {
    var d = R.ui.querySelector('.rd-drawer');
    if (!d.firstChild) {
      d.innerHTML = '<div class="rd-dhead"><div class="rd-tabs" role="tablist"></div>' + btn('rd-dx', 'close', S('impCloseBtn')) + '</div>' +
        '<label class="rd-search">' + ico('search') + '<input type="search" autocomplete="off" enterkeyhint="search" placeholder="' + esc(S('mfSearch')) + '"></label><div class="rd-prog" hidden><i></i></div><div class="rd-list"></div>';
      d.querySelector('.rd-dx').addEventListener('click', function () { panel(''); });
      d.querySelector('input').addEventListener('input', function (e) {
        clearTimeout(R.searchT);
        var v = e.target.value.trim();
        R.searchT = setTimeout(function () { if (R && R.panel === 'search') search(v); }, 450);
      });
    }
    var tabs = [['contents', 'rdContents']].concat(R.fixed ? [] : [['search', 'searchCard']], [['marks', 'rdMarks']]);
    d.querySelector('.rd-tabs').innerHTML = tabs.map(function (t) {
      return '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + esc(S(t[1])) + '</button>';
    }).join('');
    d.querySelectorAll('.rd-tabs button').forEach(function (b) { b.addEventListener('click', function () { panel(b.dataset.t); }); });
    d.querySelector('.rd-search').hidden = tab !== 'search';
    d.querySelector('.rd-prog').hidden = true;
    var list = d.querySelector('.rd-list');
    list.innerHTML = '';
    if (tab === 'contents') tocList(list);
    else if (tab === 'marks') markList(list);
    else {
      var inp = d.querySelector('input');
      if (R.query !== inp.value.trim()) search(inp.value.trim());
      setTimeout(function () { inp.focus({ preventScroll: true }); }, 300);
    }
  }
  function text(v) { return typeof v === 'string' ? v : v && typeof v === 'object' ? String(v[Object.keys(v)[0]] || '') : ''; }
  function tocList(list) {
    var toc = (R.view && R.view.book && R.view.book.toc) || [];
    if (!toc.length) { empty(list, 'rdNoToc'); return; }
    var n = 0;
    (function walk(items, depth) {
      items.forEach(function (it) {
        if (n++ > 3000) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'rd-ch'; b.dir = 'auto';
        b.style.setProperty('--d', depth);
        b.textContent = text(it.label).trim() || '…';
        b.__item = it;
        if (!it.href) b.disabled = true;
        b.addEventListener('click', function () { panel(''); later(function () { jump(it.href); }); });
        list.appendChild(b);
        if (it.subitems && it.subitems.length) walk(it.subitems, Math.min(depth + 1, 4));
      });
    })(toc, 0);
    tocHere(true);
  }
  function tocHere(scroll) {
    var cur = R.loc && R.loc.tocItem, hit = null;
    R.ui.querySelectorAll('.rd-ch').forEach(function (b) {
      var is = !!cur && (b.__item === cur || (b.__item.href === cur.href && !hit));
      b.classList.toggle('rd-here', is);
      if (is) { b.setAttribute('aria-current', 'true'); hit = b; } else b.removeAttribute('aria-current');
    });
    // not scrollIntoView: that also drags the page sideways towards a drawer still sliding in
    if (scroll && hit) { var l = hit.parentElement; l.scrollTop = hit.offsetTop - l.offsetTop - (l.clientHeight - hit.offsetHeight) / 2; }
  }
  function empty(list, key) { var p = document.createElement('p'); p.className = 'rd-empty'; p.textContent = S(key); list.appendChild(p); }

  // ABS cleans a chapter before showing it: scripts go, and an extra <head> with its safety
  // rules is put in front. Searching reads the chapter straight from the book, so without
  // the same changes every place it finds is off by one and the jump lands nowhere.
  function alignSections() {
    ((R.view.book && R.view.book.sections) || []).forEach(function (s) {
      if (!s || !s.createDocument || s.__nhSame) return;
      s.__nhSame = true;
      var make = s.createDocument;
      s.createDocument = function () {
        return Promise.resolve(make.apply(s, arguments)).then(function (doc) {
          var root = doc && doc.documentElement;
          if (!root || root.localName !== 'html') return doc;
          doc.querySelectorAll('script, noscript, iframe, frame, object, embed, portal, base').forEach(function (n) { n.remove(); });
          if (doc.contentType === 'application/xhtml+xml') root.insertBefore(doc.createElementNS('http://www.w3.org/1999/xhtml', 'head'), root.firstChild);
          return doc;
        });
      };
    });
  }
  function search(q) {
    var list = R.ui.querySelector('.rd-list'), bar = R.ui.querySelector('.rd-prog');
    var id = R.searchId = (R.searchId || 0) + 1, me = R;
    R.query = q;
    list.innerHTML = '';
    try { R.view.clearSearch(); alignSections(); } catch (e) {}
    if (q.length < 2) { bar.hidden = true; return; }
    bar.hidden = false; bar.firstChild.style.width = '0';
    var hits = 0;
    (async function () {
      try {
        for await (var res of me.view.search({ query: q, draw: inkRects, drawOptions: { color: accent() } })) {
          if (R !== me || me.searchId !== id) return;
          if (res === 'done') break;
          if ('progress' in res) { bar.firstChild.style.width = Math.round(res.progress * 100) + '%'; continue; }
          if (!res.subitems) continue;
          var h = document.createElement('p'); h.className = 'rd-sec'; h.dir = 'auto'; h.textContent = String(res.label || '').trim();
          if (h.textContent) list.appendChild(h);
          res.subitems.forEach(function (it) {
            if (++hits > 400) return;
            var b = document.createElement('button');
            b.type = 'button'; b.className = 'rd-hit'; b.dir = 'auto';
            b.append(it.excerpt.pre, Object.assign(document.createElement('mark'), { textContent: it.excerpt.match }), it.excerpt.post);
            b.addEventListener('click', function () {
              list.querySelectorAll('.rd-here').forEach(function (x) { x.classList.remove('rd-here'); });
              b.classList.add('rd-here');
              jump(it.cfi);
              // on a phone the drawer covers the page: step aside, the words stay marked
              if (innerWidth < 900) { R.panel = ''; R.ui.classList.remove('rd-draw'); R.ui.querySelector('.rd-drawer').inert = true; bars(true); }
            });
            list.appendChild(b);
          });
          if (hits > 400) break;
        }
      } catch (e) {}
      if (R !== me || me.searchId !== id) return;
      bar.hidden = true;
      if (!hits) empty(list, 'gsNoResults');
    })();
  }

  function textPanel() {
    var box = R.ui.querySelector('.rd-text'), o = opts(), foc = document.activeElement && box.contains(document.activeElement) && document.activeElement.dataset.k;
    var seg = function (k, items) {
      return '<div class="rd-seg" role="radiogroup">' + items.map(function (it) {
        return '<button type="button" role="radio" aria-checked="' + (o[k] === it[0]) + '" data-k="' + k + ':' + it[0] + '"' + (it[3] ? ' aria-label="' + esc(it[3]) + '" title="' + esc(it[3]) + '"' : '') + (it[2] ? ' style="' + it[2] + '"' : '') + '>' + it[1] + '</button>';
      }).join('') + '</div>';
    };
    var faces = function (list) {
      return '<div class="rd-faces" role="radiogroup">' + list.map(function (f) {
        return '<button type="button" role="radio" aria-checked="' + (o.font === f[0]) + '" data-k="font:' + f[0] + '" style="font-family:' + (f[2] || '\'RDP ' + f[0] + '\',serif') + '">' + esc(/^rd/.test(f[1]) ? S(f[1]) : f[1]) + '</button>';
      }).join('') + '</div>';
    };
    var bars3 = function (gap) { return '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 ' + (12 - gap) + 'h14M5 12h14M5 ' + (12 + gap) + 'h14"/></svg>'; };
    var page = function (m) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="2.5" opacity=".45"/><path d="M' + (4 + m) + ' 8h' + (16 - 2 * m) + 'M' + (4 + m) + ' 12h' + (16 - 2 * m) + 'M' + (4 + m) + ' 16h' + (16 - 2 * m) + '"/></svg>'; };
    var row = function (label, html) { return '<div class="rd-row"><span>' + esc(S(label)) + '</span>' + html + '</div>'; };
    var sw = function (k, label) { return '<button type="button" class="rd-sw" role="switch" aria-checked="' + !!o[k] + '" data-k="' + k + ':!"><span>' + esc(S(label)) + '</span><i></i></button>'; };
    var auto = colours({ page: 'auto' });
    box.innerHTML = '<div class="rd-size"><button type="button" data-k="size:-" aria-label="' + esc(S('rdSmaller')) + '"' + (o.size === SIZES[0] ? ' disabled' : '') + '><b style="font-size:15px">A</b></button><output>' + pct(o.size / 100) + '</output>' +
      '<button type="button" data-k="size:+" aria-label="' + esc(S('rdBigger')) + '"' + (o.size === SIZES[SIZES.length - 1] ? ' disabled' : '') + '><b style="font-size:23px">A</b></button></div>' +
      '<div class="rd-pages" role="radiogroup" aria-label="' + esc(S('rdPage')) + '">' + [['auto', auto.bg, auto.fg], ['paper', '#f4ecd8', '#4a3b2c'], ['white', '#ffffff', '#1b1b1b'], ['black', '#000000', '#c9c5bd']].map(function (c) {
        return '<button type="button" role="radio" aria-checked="' + (o.page === c[0]) + '" data-k="page:' + c[0] + '" style="background:' + c[1] + ';color:' + c[2] + '"><span>' + esc(S('rdPg_' + c[0])) + '</span></button>';
      }).join('') + '</div>' +
      row('rdFont', faces(FONTS)) + row('rdEasy', faces(EASY)) +
      row('rdLayout', seg('layout', [['one', esc(S('rdOne'))]].concat(innerWidth >= 760 ? [['two', esc(S('rdTwo'))]] : [], [['scroll', esc(S('rdScroll'))]]))) +
      row('rdSpacing', seg('line', [[0, bars3(4), '', S('rdTight')], [1, bars3(5.5), '', S('rdNormal')], [2, bars3(7.5), '', S('rdWide')]])) +
      row('rdMargins', seg('width', [[0, page(2.5), '', S('rdTight')], [1, page(4), '', S('rdNormal')], [2, page(5.6), '', S('rdWide')]])) +
      sw('justify', 'rdJustify') + sw('bold', 'rdBold');
    // a phone never shows two pages: there "two" reads as "one"
    if (innerWidth < 760 && o.layout === 'two') { var one = box.querySelector('[data-k="layout:one"]'); if (one) one.setAttribute('aria-checked', 'true'); }
    box.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        var kv = b.dataset.k.split(':'), k = kv[0], v = kv[1], cur = opts();
        if (k === 'size') { var i = SIZES.indexOf(cur.size) + (v === '+' ? 1 : -1); if (SIZES[i]) setOpt('size', SIZES[i]); return; }
        setOpt(k, v === '!' ? !cur[k] : k === 'line' || k === 'width' ? Number(v) : v);
      });
    });
    if (foc) { var fb = box.querySelector('[data-k="' + foc + '"]'); if (fb) fb.focus({ preventScroll: true }); }
  }

  // ---- bookmarks and highlights ---------------------------------------------------------------------
  function lsKey() { return 'nh3-reader:' + NH3.uid + ':' + R.key; }
  function loadMarks() {
    var me = R;
    if (!R.item) return;
    NH3.json('/_nh/api/reader?item=' + encodeURIComponent(R.key)).then(function (j) {
      if (R !== me) return;
      me.marks = (j && j.marks) || [];
      ((me.rend && me.rend.getContents && me.rend.getContents()) || []).forEach(function (x) { drawMarks(x.index); });
      ribbon();
      if (me.panel === 'marks') drawerFill('marks');
    }).catch(function () {});
  }
  function saveMark(m) {
    R.marks = R.marks.filter(function (x) { return x.id !== m.id; }).concat([m]);
    send({ set: m }, function () { R.marks = R.marks.filter(function (x) { return x.id !== m.id; }); ink(m, true); });
    ribbon();
  }
  function dropMark(m) {
    R.marks = R.marks.filter(function (x) { return x.id !== m.id; });
    if (m.k !== 'b') ink(m, true);
    send({ del: m.id });
    ribbon();
    if (R.panel === 'marks') drawerFill('marks');
  }
  function send(body, undo) {
    var me = R;
    body.item = R.key;
    NH3.post('/_nh/api/reader', body).then(function (r) { if (!r.ok) throw 0; }).catch(function () {
      if (R !== me) return;
      if (undo) undo();
      ribbon();
      NH3.toast(S('rt_err'), 'err');
    });
  }
  function newId() { var a = new Uint8Array(8); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function where(m) { try { var t = R.view.resolveCFI(m.c); return t && t.index; } catch (e) { return -1; } }
  function ink(m, off) {
    if (!R.view || R.fixed || m.k === 'b') return;
    try { Promise.resolve(R.view.addAnnotation({ value: m.c, color: MARK_COLORS[m.k] || MARK_COLORS[1] }, !!off)).catch(function () {}); } catch (e) {}
  }
  function drawMarks(index) { if (!R.fixed) R.marks.forEach(function (m) { if (m.k !== 'b' && where(m) === index) ink(m); }); }

  function pageBookmark() {
    var loc = R.loc; if (!loc) return null;
    var sec = loc.section ? loc.section.current : -1;
    if (R.fixed) return R.marks.filter(function (m) { return m.k === 'b' && Number(m.c) === sec; })[0] || null;
    return R.marks.filter(function (m) {
      if (m.k !== 'b') return false;
      try {
        var t = R.view.resolveCFI(m.c);
        if (t.index !== sec || !loc.range) return false;
        var a = t.anchor(loc.range.startContainer.getRootNode());
        if (a.nodeType) return loc.range.intersectsNode(a);
        return loc.range.isPointInRange(a.startContainer, a.startOffset);
      } catch (e) { return false; }
    })[0] || null;
  }
  function ribbon() {
    if (!R || !R.ui) return;
    var on = !!pageBookmark(), b = R.ui.querySelector('.rd-mark');
    R.ui.querySelector('.rd-ribbon').hidden = !on;
    b.classList.toggle('rd-lit', on);
    b.setAttribute('aria-pressed', String(on));
    b.firstChild.classList.toggle('fill', on);
    b.firstChild.__nhi = null; // app.js picks the drawing again
    NH3.schedule();
  }
  function toggleBookmark() {
    var has = pageBookmark(), loc = R.loc;
    bars(true);
    if (has) { dropMark(has); return; }
    if (!loc) return;
    var m = { id: newId(), k: 'b', n: '', f: loc.fraction || 0, ts: Date.now(), l: R.fixed ? '' : text(loc.tocItem && loc.tocItem.label).trim() };
    if (R.fixed) { m.c = String(loc.section ? loc.section.current : 0); m.x = ''; }
    else {
      // the first words on the page, not the whole range: it stays put when the text size changes
      var r = loc.range.cloneRange(); r.collapse(true);
      m.c = R.view.getCFI(loc.section.current, r);
      m.x = loc.range.toString().replace(/\s+/g, ' ').trim().slice(0, 160);
    }
    saveMark(m);
    if (R.panel === 'marks') drawerFill('marks');
  }
  function markList(list) {
    if (!R.marks.length) { empty(list, 'rdNoMarks'); if (!R.fixed) empty(list, 'rdMarkTip'); return; }
    R.marks.slice().sort(function (a, b) { return a.f - b.f || a.ts - b.ts; }).forEach(function (m) {
      var row = document.createElement('div');
      row.className = 'rd-m';
      row.innerHTML = '<button type="button" class="rd-mgo">' + (m.k === 'b' ? ico('bookmark', true) : '<i style="background:' + (MARK_COLORS[m.k] || MARK_COLORS[1]) + '"></i>') + '<span><small></small><q dir="auto"></q><em dir="auto"></em></span></button>' + btn('rd-mdel', 'delete', S('mfRemove'));
      row.querySelector('small').textContent = R.fixed ? S('rdPage') + ' ' + (Number(m.c) + 1) : [m.l, pct(m.f)].filter(Boolean).join(' · ');
      row.querySelector('q').textContent = m.x || '';
      row.querySelector('em').textContent = m.n || '';
      row.querySelector('.rd-mgo').addEventListener('click', function () { panel(''); later(function () { jump(R.fixed ? Number(m.c) : m.c); }); });
      row.querySelector('.rd-mdel').addEventListener('click', function () { dropMark(m); });
      list.appendChild(row);
    });
  }

  // ---- the little menu at the text ----------------------------------------------------------------------
  function hidePop() { if (R && R.pop) { R.pop.remove(); R.pop = null; } }
  function pop(range, cls) {
    hidePop();
    var b = document.createElement('div');
    b.className = 'rd-pop ' + (cls || '');
    R.ui.appendChild(b);
    R.pop = b;
    return b;
  }
  function place(b, range) {
    var doc = range.startContainer.getRootNode(), fr = frameRect(doc), host = R.ui.getBoundingClientRect();
    var rects = Array.prototype.filter.call(range.getClientRects(), function (q) {
      var x = q.left + fr.left; return q.width > 0 && x > host.left - 4 && x < host.right;
    });
    if (!rects.length) rects = [range.getBoundingClientRect()];
    var first = rects[0], last = rects[rects.length - 1], w = b.offsetWidth, h = b.offsetHeight;
    var touch = matchMedia('(pointer: coarse)').matches; // the phone's own menu sits above the words
    var above = first.top + fr.top - host.top - h - 10, below = last.bottom + fr.top - host.top + (touch ? 26 : 10);
    var top = !touch && above > 8 ? above : below + h < host.height - 8 ? below : Math.max(8, above);
    var ref = top === below ? last : first;
    var mid = ref.left + ref.width / 2 + fr.left - host.left;
    b.style.top = Math.max(8, Math.min(host.height - h - 8, top)) + 'px';
    b.style.left = Math.max(8, Math.min(host.width - w - 8, mid - w / 2)) + 'px';
  }
  function dots(cur) {
    return [1, 2, 3].map(function (k) { return '<button type="button" class="rd-dot" data-c="' + k + '" aria-label="' + esc(S('rdHighlight')) + ' ' + k + '" aria-pressed="' + (String(cur) === String(k)) + '" style="--c:' + MARK_COLORS[k] + '"></button>'; }).join('');
  }
  function selected(doc, index) {
    if (R.fixed) return;
    var sel = doc.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim()) { if (R.pop && R.pop.classList.contains('rd-sel')) hidePop(); return; }
    var range = sel.getRangeAt(0).cloneRange(), words = sel.toString().replace(/\s+/g, ' ').trim();
    var b = pop(range, 'rd-sel');
    b.innerHTML = dots() + '<span class="rd-gap"></span>' + btn('rd-pn', 'edit_note', S('rdNote')) + btn('rd-pc', 'content_copy', S('rdCopy')) + btn('rd-pf', 'search', S('searchCard'));
    // keep the words selected while the menu is used
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    var make = function (k) {
      var m = { id: newId(), k: String(k), c: R.view.getCFI(index, range), x: words.slice(0, 600), n: '', f: (R.loc && R.loc.fraction) || 0, l: text(R.loc && R.loc.tocItem && R.loc.tocItem.label).trim(), ts: Date.now() };
      R.marks = R.marks.filter(function (x) { return x.c !== m.c || x.k === 'b' ? true : (send({ del: x.id }), false); });
      saveMark(m); ink(m);
      sel.removeAllRanges();
      return m;
    };
    b.querySelectorAll('.rd-dot').forEach(function (d) { d.addEventListener('click', function () { make(d.dataset.c); hidePop(); }); });
    b.querySelector('.rd-pn').addEventListener('click', function () { var m = make(1); setTimeout(function () { if (R) markPop(m, range, true); }, 0); });
    b.querySelector('.rd-pc').addEventListener('click', function () { copy(sel.toString()); sel.removeAllRanges(); hidePop(); });
    b.querySelector('.rd-pf').addEventListener('click', function () {
      sel.removeAllRanges(); panel('search');
      var inp = R.ui.querySelector('.rd-search input'); inp.value = words.slice(0, 80); search(inp.value);
    });
    place(b, range);
  }
  function markPop(m, range, write) {
    var b = pop(range, 'rd-edit');
    b.innerHTML = '<div class="rd-prow">' + dots(m.k) + '<span class="rd-gap"></span>' + btn('rd-pc', 'content_copy', S('rdCopy')) + btn('rd-px', 'delete', S('mfRemove')) + '</div><textarea rows="2" maxlength="2000" dir="auto" placeholder="' + esc(S('rdNote')) + '"></textarea>';
    var ta = b.querySelector('textarea');
    ta.value = m.n || '';
    var grow = function () { ta.style.height = 'auto'; ta.style.height = Math.min(180, ta.scrollHeight + 2) + 'px'; };
    ta.addEventListener('input', grow);
    ta.addEventListener('change', function () { if (R && R.marks.indexOf(m) >= 0 && ta.value !== m.n) { m.n = ta.value; send({ set: m }); } });
    b.querySelectorAll('.rd-dot').forEach(function (d) {
      d.addEventListener('click', function () {
        m.k = d.dataset.c; send({ set: m }); ink(m);
        b.querySelectorAll('.rd-dot').forEach(function (x) { x.setAttribute('aria-pressed', String(x === d)); });
      });
    });
    b.querySelector('.rd-pc').addEventListener('click', function () { copy(m.x); hidePop(); });
    b.querySelector('.rd-px').addEventListener('click', function () { hidePop(); dropMark(m); });
    grow();
    place(b, range);
    if (write) ta.focus();
  }
  function copy(t) {
    var done = function () { NH3.toast(S('rdCopied'), 'ok'); };
    var old = function () {
      var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select();
      try { document.execCommand('copy'); done(); } catch (e) {} a.remove();
    };
    // the clipboard API only exists on https; plain http home servers take the old way
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, old); else old();
  }

  // ---- look ------------------------------------------------------------------------------------------------
  var O = OVERLAY + ':has(> #nh3-reader)', U = '#nh3-reader';
  var line = 'color-mix(in srgb, var(--rd-fg) 14%, transparent)', soft = 'color-mix(in srgb, var(--rd-fg) 8%, transparent)', sheet = 'color-mix(in srgb, var(--rd-bg) 94%, var(--rd-fg))', dim = 'color-mix(in srgb, var(--rd-fg) 62%, var(--rd-bg))';
  var css = [
    O + '{background:var(--rd-bg) !important;color:var(--rd-fg) !important;padding-inline:0 !important;}',
    // ABS's own controls: out of sight, still there to be pressed (see absClick)
    O + ' > header,' + O + ' > main > button,' + O + ' > main > aside,' + O + ' > main > div > button{display:none !important;}',
    U + '{position:absolute;inset:0;z-index:40;pointer-events:none;overflow:hidden;overflow:clip;font-family:var(--nh-sans,system-ui,sans-serif);color:var(--rd-fg);--rd-a:var(--nh-amber);}',
    U + ' button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
    U + ' [hidden]{display:none !important;}',
    U + ' :focus-visible{outline:2px solid var(--rd-a);outline-offset:2px;}',
    // resting: chapter above, what is left below
    U + ' .rd-chapter{position:absolute;top:18px;inset-inline:15%;text-align:center;font-size:.76rem;color:' + dim + ';opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:opacity .2s;}',
    U + ' .rd-foot{position:absolute;bottom:max(16px,env(safe-area-inset-bottom));inset-inline:28px;display:flex;justify-content:space-between;font-size:.76rem;color:' + dim + ';opacity:.75;font-variant-numeric:tabular-nums;transition:opacity .2s;}',
    U + '.rd-on :is(.rd-chapter,.rd-foot){opacity:0;}',
    U + '.rd-fixed .rd-chapter{display:none;}' + U + '.rd-fixed .rd-foot{inset-inline:auto 0;padding:3px 12px;border-radius:10px 0 0 0;bottom:0;background:var(--rd-bg);}',
    // bars
    U + ' :is(.rd-top,.rd-bottom){position:absolute;inset-inline:0;background:color-mix(in srgb,var(--rd-bg) 97%,var(--rd-fg));opacity:0;transition:opacity .2s, transform .25s cubic-bezier(.2,.7,.2,1);}',
    U + ' .rd-top{top:0;height:56px;padding:0 max(8px,env(safe-area-inset-right)) 0 max(8px,env(safe-area-inset-left));display:flex;align-items:center;gap:2px;transform:translateY(-10px);border-bottom:1px solid ' + line + ';}',
    U + ' .rd-bottom{bottom:0;padding:3px 24px max(8px,env(safe-area-inset-bottom));transform:translateY(10px);border-top:1px solid ' + line + ';}',
    U + '.rd-on :is(.rd-top,.rd-bottom){opacity:1;transform:none;pointer-events:auto;}',
    U + ' .rd-top h1{flex:1;min-width:0;margin:0 8px;font-family:var(--nh-serif);font-size:1.02rem;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    U + ' .rd-b{width:42px;height:42px;flex:none;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:12px;background:transparent;opacity:.82;transition:background .15s, opacity .15s;}',
    U + ' .rd-b:hover{background:' + soft + ';opacity:1;}',
    U + ' .rd-b .material-symbols{font-size:23px;}',
    U + ' .rd-lit{color:var(--rd-lit);opacity:1;}',
    O + '{--rd-lit:color-mix(in srgb,var(--nh-amber) 62%,#000);}' + O + '.rd-dark{--rd-lit:var(--nh-amber);}',
    U + ' .rd-line{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;font-size:.78rem;color:' + dim + ';font-variant-numeric:tabular-nums;}',
    U + ' .rd-line .rd-pct{color:var(--rd-fg);font-weight:600;}' + U + ' .rd-line .rd-total{text-align:end;}',
    U + ' .rd-track{position:relative;height:30px;max-width:1100px;margin:0 auto;}' + U + ' .rd-line{max-width:1100px;margin:0 auto;}',
    U + ' .rd-range{-webkit-appearance:none;appearance:none;position:absolute;inset:0;width:100%;height:30px;margin:0;background:transparent;cursor:pointer;--f:0%;}',
    U + ' .rd-range::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(to right,var(--rd-lit) var(--f),' + line + ' var(--f));}',
    '[dir="rtl"] ' + U + ' .rd-range::-webkit-slider-runnable-track{background:linear-gradient(to left,var(--rd-lit) var(--f),' + line + ' var(--f));}',
    U + ' .rd-range::-moz-range-track{height:4px;border-radius:4px;background:' + line + ';}' + U + ' .rd-range::-moz-range-progress{height:4px;border-radius:4px;background:var(--rd-lit);}',
    U + ' .rd-range::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;margin-top:-7px;border-radius:50%;background:var(--rd-lit);border:3px solid var(--rd-bg);box-shadow:0 0 0 1px var(--rd-lit);}',
    U + ' .rd-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:var(--rd-lit);border:3px solid var(--rd-bg);box-shadow:0 0 0 1px var(--rd-lit);}',
    U + ' .rd-ticks i{position:absolute;top:20px;width:1px;height:5px;background:' + dim + ';opacity:.5;}',
    // side arrows only where there is margin for them
    U + ' .rd-side{display:none;}',
    '@media (hover:hover) and (min-width:1024px){' + U + ' .rd-side{position:absolute;top:64px;bottom:72px;width:52px;display:flex;align-items:center;justify-content:center;border:0;background:transparent;opacity:0;pointer-events:auto;transition:opacity .2s;}' +
      U + ' .rd-side:hover{opacity:.6;}' + U + ' .rd-prev{left:0;}' + U + ' .rd-next{right:0;}' + U + ' .rd-side .material-symbols{font-size:38px;}}',
    U + ' .rd-ribbon{position:absolute;top:0;inset-inline-end:26px;width:16px;height:26px;background:var(--rd-lit);clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%);transition:opacity .2s;}' + U + '.rd-on .rd-ribbon{opacity:0;}',
    U + ' .rd-pill{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border-radius:18px;border:1px solid ' + line + ';background:' + sheet + ';box-shadow:0 6px 22px rgba(0,0,0,.22);font-size:.84rem;pointer-events:auto;transition:bottom .25s;}',
    U + ' .rd-pill .material-symbols{font-size:18px;}' + U + '.rd-on .rd-pill{bottom:76px;}',
    U + ' .rd-more{display:none;}' + U + '.rd-end .rd-more{display:inline-flex;}' + U + '.rd-end .rd-return{bottom:58px;}' + U + '.rd-end.rd-on .rd-return{bottom:122px;}',
    // drawer
    U + ' .rd-veil{position:absolute;inset:0;background:#000;opacity:0;will-change:opacity;transition:opacity .28s;}' + U + ':is(.rd-draw,.rd-txt) .rd-veil{pointer-events:auto;}' + U + '.rd-draw .rd-veil{opacity:.28;}',
    U + ' .rd-drawer{position:absolute;inset-block:0;inset-inline-end:0;width:min(400px,100%);display:flex;flex-direction:column;background:' + sheet + ';border-inline-start:1px solid ' + line + ';will-change:transform;transform:translateX(100%);visibility:hidden;transition:transform .28s cubic-bezier(.2,.7,.2,1), visibility 0s .28s;}',
    '[dir="rtl"] ' + U + ' .rd-drawer{transform:translateX(-100%);}',
    U + '.rd-draw .rd-drawer,[dir="rtl"] ' + U + '.rd-draw .rd-drawer{transform:none;visibility:visible;pointer-events:auto;transition:transform .28s cubic-bezier(.2,.7,.2,1);}',
    U + ' .rd-dhead{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 16px;}',
    U + ' .rd-tabs{flex:1;min-width:0;display:flex;gap:18px;overflow-x:auto;scrollbar-width:none;}',
    U + ' .rd-tabs button{border:0;background:none;padding:10px 0;font-size:.92rem;font-weight:500;opacity:.6;white-space:nowrap;border-bottom:2px solid transparent;}',
    U + ' .rd-tabs button[aria-selected="true"]{opacity:1;border-color:var(--rd-lit);}',
    U + ' .rd-search{display:flex;align-items:center;gap:8px;margin:4px 16px 8px;padding:0 12px;height:42px;border-radius:12px;background:' + soft + ';border:1px solid transparent;}' + U + ' .rd-search:focus-within{border-color:var(--rd-lit);}',
    U + ' .rd-search input{flex:1;min-width:0;border:0;background:none;outline:0;color:inherit;font-size:1rem;}' + U + ' .rd-search input::placeholder{color:' + dim + ';}' + U + ' .rd-search .material-symbols{font-size:20px;opacity:.6;}',
    U + ' .rd-prog{height:2px;margin:0 16px;background:' + line + ';}' + U + ' .rd-prog i{display:block;height:100%;width:0;background:var(--rd-lit);transition:width .2s;}',
    U + ' .rd-list{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:4px 8px 24px;}',
    U + ' .rd-list > button{display:block;width:100%;text-align:start;border:0;background:none;border-radius:10px;padding:10px 12px;font-size:.93rem;line-height:1.4;}',
    U + ' .rd-list > button:hover{background:' + soft + ';}',
    U + ' .rd-ch{padding-inline-start:calc(12px + var(--d,0) * 18px) !important;}' + U + ' .rd-ch[style*="--d: 0"]{font-weight:500;}' + U + ' .rd-ch:disabled{opacity:.6;cursor:default;}',
    U + ' .rd-list .rd-here{background:color-mix(in srgb,var(--rd-lit) 16%,transparent);color:var(--rd-lit);}',
    U + ' .rd-sec{margin:14px 12px 4px;font-size:.76rem;font-weight:600;color:' + dim + ';}',
    U + ' .rd-hit{font-size:.88rem !important;}' + U + ' .rd-hit mark{background:color-mix(in srgb,var(--nh-amber) 45%,transparent);color:inherit;border-radius:3px;padding:0 1px;}',
    U + ' .rd-empty{margin:32px 24px;text-align:center;font-size:.92rem;line-height:1.5;color:' + dim + ';}',
    U + ' .rd-empty + .rd-empty{margin-top:-22px;}',
    U + ' .rd-m{display:flex;align-items:flex-start;border-radius:10px;}' + U + ' .rd-m:hover{background:' + soft + ';}',
    U + ' .rd-mgo{flex:1;min-width:0;display:flex;gap:12px;text-align:start;border:0;background:none;padding:12px;}',
    U + ' .rd-mgo > .material-symbols{font-size:18px;color:var(--rd-lit);width:14px;margin-inline-start:-3px;}' + U + ' .rd-mgo > i{flex:none;width:4px;align-self:stretch;border-radius:4px;margin:2px 4px;}',
    U + ' .rd-mgo > span:last-child{min-width:0;flex:1;}' + U + ' .rd-m small{display:block;font-size:.76rem;color:' + dim + ';}',
    U + ' .rd-m q{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-family:var(--nh-serif);font-size:.93rem;line-height:1.45;quotes:none;}',
    U + ' .rd-m em{display:block;margin-top:4px;font-style:normal;font-size:.86rem;color:' + dim + ';white-space:pre-wrap;overflow-wrap:anywhere;}' + U + ' .rd-m em:empty,' + U + ' .rd-m q:empty{display:none;}',
    U + ' .rd-mdel{margin:4px;opacity:.45;}' + U + ' .rd-mdel .material-symbols{font-size:19px;}',
    // text panel
    U + ' .rd-text{position:absolute;top:62px;inset-inline-end:12px;width:336px;max-height:calc(100% - 76px);overflow-y:auto;padding:14px 16px;border-radius:18px;background:' + sheet + ';border:1px solid ' + line + ';box-shadow:0 18px 50px rgba(0,0,0,.3);opacity:0;transform:translateY(-8px);visibility:hidden;transition:opacity .18s, transform .2s, visibility 0s .2s;}',
    U + '.rd-txt .rd-text{opacity:1;transform:none;visibility:visible;pointer-events:auto;transition:opacity .18s, transform .2s;}',
    U + ' .rd-size{display:grid;grid-template-columns:1fr 72px 1fr;align-items:center;background:' + soft + ';border-radius:12px;}' + U + ' .rd-size button{height:46px;border:0;background:none;font-family:var(--nh-serif);border-radius:12px;}' + U + ' .rd-size button:hover{background:' + soft + ';}' + U + ' .rd-size button:disabled{opacity:.3;}' + U + ' .rd-size output{text-align:center;font-size:.84rem;color:' + dim + ';font-variant-numeric:tabular-nums;}',
    U + ' .rd-pages{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0 8px;}' + U + ' .rd-pages button{height:46px;min-width:0;border-radius:12px;border:1px solid ' + line + ';font-size:.76rem;padding:0 4px;}' + U + ' .rd-pages span{display:block;overflow:hidden;text-overflow:ellipsis;}' + U + ' .rd-pages [aria-checked="true"]{box-shadow:0 0 0 2px var(--rd-lit);}',
    U + ' .rd-row{padding:8px 0 4px;}' + U + ' .rd-row > span{display:block;margin-bottom:6px;font-size:.78rem;color:' + dim + ';}',
    U + ' .rd-seg{display:flex;gap:3px;padding:3px;border-radius:12px;background:' + soft + ';}' + U + ' .rd-seg button{flex:1 1 auto;min-width:0;height:36px;padding:0 6px;border:0;border-radius:9px;background:none;font-size:.84rem;display:flex;align-items:center;justify-content:center;opacity:.75;white-space:nowrap;overflow:hidden;}' + U + ' .rd-seg [aria-checked="true"]{background:var(--rd-bg);opacity:1;box-shadow:0 1px 4px rgba(0,0,0,.22);}',
    U + ' .rd-faces{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;}' + U + ' .rd-faces button{height:40px;min-width:0;padding:0 6px;border-radius:12px;border:1px solid ' + line + ';background:' + soft + ';font-size:.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' + U + ' .rd-faces [data-k="font:opendyslexic"]{font-size:.66rem;letter-spacing:-.04em;padding:0 2px;}' + U + ' .rd-faces [aria-checked="true"]{box-shadow:0 0 0 2px var(--rd-lit);}',
    ['literata', 'merriweather', 'atkinson', 'lexend'].map(function (k) { return '@font-face{font-family:"RDP ' + k + '";src:url(/_nh/v3/fonts/' + k + '-latin.woff2);font-weight:200 900;font-display:swap;}'; }).join('') + '@font-face{font-family:"RDP opendyslexic";src:url(/_nh/v3/fonts/opendyslexic-latin-400.woff2);font-display:swap;}',
    U + ' .rd-sw{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;border:0;background:none;font-size:.9rem;text-align:start;}' + U + ' .rd-row + .rd-sw{margin-top:8px;}',
    U + ' .rd-sw i{flex:none;width:38px;height:22px;border-radius:22px;background:color-mix(in srgb,var(--rd-fg) 24%,transparent);position:relative;transition:background .15s;}' + U + ' .rd-sw i::after{content:"";position:absolute;top:3px;inset-inline-start:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:inset-inline-start .15s;box-shadow:0 1px 3px rgba(0,0,0,.35);}' + U + ' .rd-sw[aria-checked="true"] i{background:var(--rd-lit);}' + U + ' .rd-sw[aria-checked="true"] i::after{inset-inline-start:19px;}',
    // the menu at the words
    U + ' .rd-pop{position:absolute;max-width:min(360px,calc(100% - 16px));background:' + sheet + ';border:1px solid ' + line + ';border-radius:14px;box-shadow:0 12px 36px rgba(0,0,0,.32);pointer-events:auto;}',
    U + ' .rd-sel,' + U + ' .rd-prow{display:flex;align-items:center;gap:4px;padding:4px 6px 4px 8px;}' + U + ' .rd-edit{width:300px;}' + U + ' .rd-gap{flex:1;min-width:6px;}',
    U + ' .rd-dot{width:36px;height:40px;border:0;background:none;display:flex;align-items:center;justify-content:center;}' + U + ' .rd-dot::before{content:"";width:22px;height:22px;border-radius:50%;background:var(--c);}' + U + ' .rd-dot[aria-pressed="true"]::before{box-shadow:0 0 0 2px ' + sheet + ',0 0 0 4px var(--rd-fg);}',
    U + ' .rd-edit textarea{display:block;width:calc(100% - 16px);margin:0 8px 8px;padding:8px 10px;border-radius:10px;border:1px solid ' + line + ';background:var(--rd-bg);color:inherit;font:inherit;font-size:.92rem;resize:none;outline:0;}' + U + ' .rd-edit textarea:focus{border-color:var(--rd-lit);}',
    U + ' .rd-note p{margin:0;padding:14px 16px;max-height:42vh;overflow-y:auto;font-family:var(--nh-serif);font-size:.96rem;line-height:1.5;}',
    // phones: panels come up from the bottom, where the thumb is
    '@media (max-width:640px){' + U + ' .rd-top h1{visibility:hidden;}' + U + ':has(.rd-return:not([hidden])) .rd-foot .rd-left{visibility:hidden;}' + U + ' .rd-foot{inset-inline:20px;}' + U + ' .rd-bottom{padding-inline:20px;}' +
      U + ' .rd-text{top:auto;bottom:0;inset-inline:0;width:auto;max-height:82%;border-radius:20px 20px 0 0;border-width:1px 0 0;padding:18px 20px max(18px,env(safe-area-inset-bottom));transform:translateY(24px);}' +
      U + '.rd-txt .rd-bottom{opacity:0;pointer-events:none;}' + U + ' .rd-line .rd-total{display:none;}' + U + ' .rd-line{grid-template-columns:1fr auto;}}',
    '@media (prefers-reduced-motion:reduce){' + U + ' *{transition:none !important;}}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'rd3-css'; // not nh...: the light page pass (app.js) must leave these colours alone
  st.textContent = css;
  document.head.appendChild(st);

  // PDFs and comics open two pages at a time. The cover, and a last page without a partner,
  // sat on one half of the screen with nothing next to them: those go in the middle.
  if (window.customElements && customElements.whenDefined) customElements.whenDefined('foliate-fxl').then(function () {
    var pr = customElements.get('foliate-fxl').prototype, open = pr.open;
    pr.open = function (book) {
      try {
        var s = book.sections || [];
        if (s.length && !s.some(function (x) { return x.pageSpread; })) {
          s[0].pageSpread = 'center';
          if (s.length > 1 && s.length % 2 === 0) s[s.length - 1].pageSpread = 'center';
        }
      } catch (e) {}
      return open.apply(this, arguments);
    };
  }).catch(function () {});

  // ---- start ----------------------------------------------------------------------------------------------------
  function check() {
    if (R && !R.root.isConnected) unmount();
    var root = find();
    if (root && (!R || R.root !== root)) { unmount(); mount(root); }
    else if (R) {
      // the app's colours changed underneath
      var c = colours(opts());
      if (R.look !== c.bg + c.fg + accent()) paint();
    }
  }
  NH3.onChange(check);
  // a page of its own: do not wait for the shared tick when the overlay appears
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].addedNodes.length || (R && list[i].removedNodes.length)) { check(); return; }
  }).observe(document.body, { childList: true });
  var rz = 0;
  window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (R) { hidePop(); paintPage(); if (R.panel === 'text') textPanel(); } }, 200); });
})();
