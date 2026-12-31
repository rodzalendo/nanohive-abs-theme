/* NanoHive ABS 3 - What is mine about a book  v1.2.0  (injected build) */

/* Loaded after player.js on ABS 3 (default.conf.template, $nh_tail). ABS has no place for
   these, so they live in one small private list per user on the server (njs mine()):

   1. SPEED. Every book and podcast keeps the speed it was played at.
   2. GOING BACK a few seconds when you press play again after a while.
   3. BOOKMARKS. One window for books, podcast episodes and e-books. Those in books are
      ABS's own (its apps show them too), those in episodes are ours: ABS has none there.
   4. NOTES on a book or podcast, and "DID NOT FINISH", a state of its own next to
      "finished" and "in progress".
   5. MARKS ON COVERS for those three states: shape, colours and icons can be chosen. */

(function () {
  'use strict';
  if (!window.__NH_V3 || !window.NH3 || !window.NH3.player) return;
  const NH3 = window.NH3, P = NH3.player, T = NH3.T, root = document.documentElement, ico = P.ico;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const LS = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const set = () => NH3.settings;

  // ================================================================== the list
  // ops: changes the server does not have yet, repeated on top of whatever it answers
  const fresh = (uid) => ({ uid, rev: -1, items: {}, marks: {}, names: {}, def: {}, ops: [], fly: 0, at: 0, busy: false, tries: 0, timer: 0 });
  let M = fresh('');

  // the same rules as mnApply() in njs/nh-ratings.js
  function apply(o) {
    if (o.k === 'f') { M.def[o.i] = o.v; return; }
    if (o.k === 'm' || o.k === 'x') {
      const l = (M.marks[o.i] || []).filter((m) => m.t !== o.t);
      if (o.k === 'm') { l.push({ t: o.t, n: o.n || '', c: o.c }); l.sort((a, b) => a.t - b.t); if (o.l) M.names[o.i] = { l: o.l, t: o.et || '', s: o.s || '' }; }
      if (l.length) M.marks[o.i] = l; else { delete M.marks[o.i]; delete M.names[o.i]; }
      return;
    }
    const it = Object.assign({}, M.items[o.i]);
    if (o.v) it[o.k] = o.v; else delete it[o.k];
    if (o.k === 'n') { if (o.v) it.nt = Date.now(); else delete it.nt; }
    if (Object.keys(it).length) M.items[o.i] = it; else delete M.items[o.i];
  }
  const keep = () => { if (M.uid) LS.set('nh3-mine:' + M.uid, { rev: M.rev, items: M.items, marks: M.marks, names: M.names, def: M.def, ops: M.ops }); };
  function put(o) {
    if (!M.uid) return;
    apply(o);
    const same = (x) => x.k === o.k && x.i === o.i && x.t === o.t;
    M.ops = M.ops.filter((x, i) => i < M.fly || !same(x)).concat([o]);
    keep();
    send(500);
    paint();
  }
  function take(j) {
    M.at = Date.now();
    if (j.same) { M.rev = j.rev; keep(); return; }
    ['items', 'marks', 'names', 'def'].forEach((k) => { M[k] = j[k] && typeof j[k] === 'object' ? j[k] : {}; });
    M.rev = j.rev;
    M.ops.forEach(apply);
    keep();
    paint();
  }
  function load() {
    const me = M;
    if (!me.uid || me.busy || me.loading) return;
    if (me.ops.length) { send(0); return; }
    me.loading = true;
    NH3.json('/_nh/api/mine?rev=' + me.rev).then((j) => { if (me === M && !M.ops.length) take(j); }).catch(() => {}).then(() => { me.loading = false; });
  }
  function send(wait) { clearTimeout(M.timer); M.timer = setTimeout(push, wait); }
  function push(last) {
    const me = M;
    if (!me.uid || me.busy || !me.ops.length) return;
    me.busy = true;
    me.fly = Math.min(200, me.ops.length);
    const n = me.fly;
    NH3.api('/_nh/api/mine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: !!last, body: JSON.stringify({ rev: me.rev, ops: me.ops.slice(0, n) }) }).then((r) => {
      if (r.status === 400 || r.status === 413) return { drop: 1 };
      if (!r.ok) throw new Error('mine ' + r.status);
      return r.json();
    }).then((j) => {
      me.busy = false; me.fly = 0; me.tries = 0;
      me.ops = me.ops.slice(n);
      if (me !== M) return;
      if (j.drop) { me.rev = -1; keep(); P.say(T('rt_err')); load(); return; }
      take(j);
      if (me.ops.length) send(0);
    }).catch(() => {
      me.busy = false; me.fly = 0;
      if (me === M) send([400, 2000, 6000, 20000, 60000][Math.min(4, me.tries++)]);
    });
  }
  function user() {
    const uid = NH3.uid || '';
    if (uid === M.uid) return;
    clearTimeout(M.timer);
    M = fresh(uid);
    ebooks = null; now = blank();
    if (win.on) win.shut();
    if (!uid) return;
    const c = LS.get('nh3-mine:' + uid);
    if (c && c.items) { Object.assign(M, { rev: c.rev, items: c.items, marks: c.marks || {}, names: c.names || {}, def: c.def || {}, ops: c.ops || [] }); }
    load();
  }

  const progress = (id, ep) => P.prog({ i: id, e: ep || '' });
  const itemOf = (id) => (has(M.items, id) ? M.items[id] : {});
  const dnf = (id) => { const d = itemOf(id).d; if (!d) return false; const p = progress(id); return !(p && p.isFinished); };

  // ================================================================== speed
  // ABS keeps one speed for everything. Whenever another book or podcast starts, it gets
  // its own back; what the user then picks is remembered for it, and as the start speed
  // of the next new book (or podcast).
  const blank = () => ({ key: '', id: '', kind: '', rate: 0, want: 0, wantAt: 0, touched: false, heard: 0, dnfHeard: 0, beat: 0, saved: null, first: false });
  let now = blank();
  const rateNow = () => { const s = P.settings(); return s ? Number(s.playbackRate) || 1 : 0; };
  function setRate(v) {
    const a = P.abs(), was = rateNow();
    if (!a || !was || Math.abs(was - v) < 0.001) { now.rate = was; return; }
    now.want = v; now.wantAt = Date.now();
    a.playerControls.setPlaybackRate(v);
  }
  function ownRate() {
    if (set().keepSpeed === false || !now.id) return;
    const r = itemOf(now.id).r || M.def[now.kind];
    if (r) setRate(r); else now.rate = rateNow();
  }
  function follow() {
    const p = P.live();
    if (p.key !== now.key) {
      if (!p.key) { now = blank(); return; }
      const same = p.item.id === now.id;
      const g = progress(p.item.id, p.ep);
      now = Object.assign(blank(), { key: p.key, id: p.item.id, ep: p.ep, kind: p.ep || p.item.mediaType === 'podcast' ? 'p' : 'b', rate: rateNow(), touched: same && now.touched, first: true });
      now.saved = g && !g.isFinished ? { t: g.currentTime || 0, at: g.lastUpdate || 0 } : null;
      if (!same) { ownRate(); if (Date.now() - M.at > 15000) load(); }
    }
    if (!now.key) return;
    const r = rateNow(), a = document.getElementById('audio-player'), t = Date.now();
    if (now.want) {
      if (Math.abs(r - now.want) < 0.001) { now.rate = now.want; now.want = 0; } else if (t - now.wantAt > 3000) { now.want = 0; now.rate = r; }
    } else if (r && now.rate && Math.abs(r - now.rate) > 0.001) {
      now.rate = r; now.touched = true;
      if (set().keepSpeed !== false) { put({ k: 'r', i: now.id, v: r }); put({ k: 'f', i: now.kind, v: r }); }
    }
    // half a minute heard: this is the speed of this book from now on
    if (a && !a.paused && t - now.beat >= 950) {
      const step = Math.min(2, (t - now.beat) / 1000);
      now.beat = t;
      now.heard += step;
      if (now.heard > 30 && r && !now.want && set().keepSpeed !== false && !itemOf(now.id).r) put({ k: 'r', i: now.id, v: r });
      if (now.kind === 'b' && dnf(now.id)) {
        now.dnfHeard += step;
        if (now.dnfHeard > 300) setDnf(now.id, false); // someone who listens on has not given up
      }
    }
  }
  P.on.push(follow);

  // ================================================================== a few seconds back
  let paused = null; // { key, at, pos, src }
  const audio = (e) => (e.target && e.target.id === 'audio-player' ? e.target : null);
  document.addEventListener('pause', (e) => { const a = audio(e); if (a) paused = { key: P.live().key, at: Date.now(), pos: a.currentTime, src: a.currentSrc, end: a.ended || (a.duration && a.duration - a.currentTime < 0.5) }; }, true);
  document.addEventListener('play', (e) => {
    const a = audio(e);
    if (!a || !NH3.ready) return;
    follow();
    const s = Number(set().resumeBack), back = isFinite(s) ? Math.max(0, Math.min(120, s)) : 5, was = paused, first = now.first;
    paused = null; now.first = false;
    if (!back || !now.key) return;
    if (first) {
      // picked up again where it was left, not from a chapter or a bookmark
      const v = P.abs(), t = v && v.playerControls.getCurrentTime(), g = now.saved;
      if (!g || !(g.t > 1) || !(Math.abs(t - g.t) < 2) || Date.now() - g.at < 10000) return;
    } else if (!was || was.end || was.key !== now.key || was.src !== a.currentSrc || Date.now() - was.at < 10000 || Math.abs(a.currentTime - was.pos) > 1) return;
    if (a.currentTime > 0.5) a.currentTime = Math.max(0, a.currentTime - back);
  }, true);

  // ================================================================== bookmarks: where they come from
  // ABS's own, in books. NH3.user is the page's copy of /api/me, changed here along with it.
  const bookMarks = (id) => ((NH3.user && NH3.user.bookmarks) || []).filter((b) => !id || b.libraryItemId === id);
  let ebooks = null; // { "<item>[.<file>]": [mark] } of the e-book reader, bookmarks only
  let info = {}; // item id -> { t, s, l, c, li }
  const split = (key) => { const i = key.indexOf('.'); return i < 0 ? [key, ''] : [key.slice(0, i), key.slice(i + 1)]; };
  // one shape for all of them: { t seconds, n note, c made at (ms), k 'a' or 'e' for an e-book page }
  function marksOf(key) {
    const [id, ep] = split(key);
    if (ep) return (M.marks[key] || []).map((m) => ({ t: m.t, n: m.n, c: m.c, k: 'a' }));
    const l = bookMarks(id).map((b) => ({ t: b.time, n: b.title || '', c: b.createdAt || 0, k: 'a' })).sort((a, b) => a.t - b.t);
    return l.concat(pagesOf(id));
  }
  function pagesOf(id) {
    const l = [];
    Object.keys(ebooks || {}).forEach((k) => { if (split(k)[0] === id) ebooks[k].forEach((m) => l.push({ e: k, id: m.id, at: m.c, f: m.f, n: m.n || m.x || m.l || '', c: m.ts || 0, k: 'e' })); });
    return l.sort((a, b) => a.f - b.f);
  }
  const loadPages = () => NH3.json('/_nh/api/reader?all=1').then((j) => { ebooks = (j && j.items) || {}; }).catch(() => { ebooks = ebooks || {}; });
  // titles and covers for ids we only know by number
  function names(ids) {
    const need = ids.filter((id) => !info[id]);
    if (!need.length) return Promise.resolve();
    return NH3.json('/api/items/batch/get', { method: 'POST', body: JSON.stringify({ libraryItemIds: need.slice(0, 200) }) }).then((j) => {
      need.forEach((id) => { info[id] = { gone: 1 }; });
      ((j && j.libraryItems) || []).forEach((li) => {
        const m = li.media || {}, md = m.metadata || {};
        info[li.id] = { t: md.title || '', s: li.mediaType === 'podcast' ? md.author || '' : (md.authors || []).map((x) => x.name).join(', ') || md.authorName || '', l: li.libraryId, c: m.coverPath ? 1 : 0, li };
      });
    }).catch(() => {});
  }
  // the chapter a spot is in: the name of a bookmark without a note
  function chapterAt(li, t) {
    const l = (li && li.media && li.media.chapters) || [], c = l.find((x) => t >= x.start && t < x.end);
    return c ? c.title : '';
  }
  function addMark(ctx, t, note, quiet) {
    t = Math.max(0, Math.floor(t));
    const [id, ep] = split(ctx.key);
    const ok = () => { if (!quiet) P.say(T('bmAdded')); win.draw(); P.paint(); };
    if (ep) {
      const r = ctx.row || {};
      put({ k: 'm', i: ctx.key, t, n: note || '', c: Date.now(), l: r.l || NH3.libId(), et: r.t || '', s: r.s || '' });
      ok();
      return Promise.resolve();
    }
    const had = bookMarks(id).find((b) => b.time === t), title = note || (had && had.title) || chapterAt(ctx.li, t) || new Date().toLocaleString(NH3.lang(), { dateStyle: 'medium', timeStyle: 'short' });
    return NH3.api('/api/me/item/' + id + '/bookmark', { method: had ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ time: t, title }) }).then((r) => {
      if (!r.ok) throw new Error('bookmark ' + r.status);
      if (had) had.title = title;
      else if (NH3.user) (NH3.user.bookmarks = NH3.user.bookmarks || []).push({ libraryItemId: id, time: t, title, createdAt: Date.now() });
      ok();
    }).catch(() => P.say(T('qFail')));
  }
  function dropMark(ctx, m) {
    const [id, ep] = split(ctx.key);
    const back = () => { if (m.k === 'a') addMark(ctx, m.t, m.n, true); };
    const ok = () => { P.say(T('bmGone'), m.k === 'a' ? T('qUndo') : '', back); win.draw(); P.paint(); };
    if (m.k === 'e') {
      NH3.post('/_nh/api/reader', { item: m.e, del: m.id }).then((r) => { if (!r.ok) throw 0; ebooks[m.e] = ebooks[m.e].filter((x) => x.id !== m.id); ok(); }).catch(() => P.say(T('qFail')));
      return;
    }
    if (ep) { put({ k: 'x', i: ctx.key, t: m.t }); ok(); return; }
    NH3.api('/api/me/item/' + id + '/bookmark/' + m.t, { method: 'DELETE' }).then((r) => {
      if (!r.ok && r.status !== 404) throw new Error('bookmark ' + r.status);
      if (NH3.user) NH3.user.bookmarks = (NH3.user.bookmarks || []).filter((b) => !(b.libraryItemId === id && b.time === m.t));
      ok();
    }).catch(() => P.say(T('qFail')));
  }
  function goMark(ctx, m) {
    const [id, ep] = split(ctx.key);
    if (m.k === 'e') {
      const file = split(m.e)[1];
      NH3.readAt = { key: m.e, c: m.at };
      return NH3.json('/api/items/' + id + '?expanded=1').then((li) => {
        const er = NH3.ctx('ereader', (v) => typeof v.openEreader === 'function'), f = file && (li.libraryFiles || []).find((x) => x.ino === file);
        if (!f || !er) return NH3.read(li);
        er.openEreader({ libraryItemId: id, fileId: file, title: (li.media.metadata || {}).title || '', ebookFormat: String((f.metadata || {}).ext || '').replace('.', '').toLowerCase(), epubsAllowScriptedContent: false });
        return true;
      }).catch(() => P.say(T('qFail')));
    }
    const n = info[id] || {}, x = M.names[ctx.key] || {};
    const row = ctx.row || { i: id, e: ep, l: n.l || x.l || NH3.libId(), t: ep ? x.t : n.t, s: ep ? x.s : n.s, c: n.c ? 1 : 0, d: 0 };
    if (P.live().key === ctx.key) { P.jump(m.t); return Promise.resolve(); }
    return P.playRow(row, m.t);
  }

  // ================================================================== the bookmarks window
  const clock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = (n) => (n < 10 ? '0' : '') + n; return (h ? h + ':' + p(m) : m) + ':' + p(s % 60); };
  const win = {
    on: false, el: null, tab: 'here', here: null, froze: null, more: {},
    // ctx: { key, row, li }, or nothing for what is playing
    open(tab, ctx) {
      if (win.on) { win.shut(); return; }
      if (!win.el) win.build();
      const p = P.now(), l = P.live();
      win.here = ctx || (p.key ? { key: p.key, row: p.row, li: l.item } : null);
      win.tab = tab === 'all' || !win.here ? 'all' : 'here';
      win.on = true; win.froze = null; win.more = {}; win.ready = !!ebooks;
      win.back = document.activeElement;
      win.sheet = P.small();
      P.hush();
      win.el.hidden = false;
      win.el.classList.toggle('p3-sheet', win.sheet);
      if (win.sheet) { root.classList.add('p3-q-open'); P.layerOpen(win.shut); }
      win.draw();
      void win.el.offsetWidth;
      win.el.classList.add('p3-on');
      $('.p3-box', win.el).focus({ preventScroll: true });
      load();
      Promise.all([NH3.me(true), loadPages()]).then(() => { win.ready = true; win.draw(); return names(win.ids()); }).then(() => win.draw());
      clearInterval(win.beat);
      win.beat = setInterval(win.time, 500);
    },
    shut(fromBack) {
      if (!win.on) return Promise.resolve();
      win.on = false;
      clearInterval(win.beat);
      win.el.classList.remove('p3-on');
      root.classList.remove('p3-q-open');
      setTimeout(() => { if (!win.on) win.el.hidden = true; }, 260);
      if (win.back && win.back.isConnected && win.back.focus) win.back.focus({ preventScroll: true });
      return win.sheet && fromBack !== true ? P.layerGone(win.shut) : Promise.resolve();
    },
    build() {
      const el = win.el = NH3.el('<div id="p3-b" class="nh3-our" hidden><div class="p3-veil"></div><section class="p3-box" role="dialog" tabindex="-1">' +
        '<div class="p3-qhead"><i class="p3-bar"></i><h2></h2><span class="p3-sum"></span><button type="button" class="p3-ic p3-qx" data-a="close">' + ico('close') + '</button></div>' +
        '<div class="p3-seg" role="tablist"><button type="button" role="tab" data-tab="here"></button><button type="button" role="tab" data-tab="all"></button></div>' +
        '<form class="p3-badd"><input type="text" maxlength="300" autocomplete="off" enterkeyhint="done"><button type="submit">' + ico('bookmark_add') + '<span></span></button></form>' +
        '<div class="p3-qbody"></div></section></div>');
      document.body.appendChild(el);
      P.swipeDown($('.p3-box', el), $('.p3-qhead', el), () => win.shut());
      el.addEventListener('click', win.click);
      el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
      const inp = $('.p3-badd input', el);
      // the spot stands still from the first letter on: the note belongs to what was just heard
      inp.addEventListener('input', () => { win.froze = inp.value ? (win.froze === null ? win.spot() : win.froze) : null; win.time(); });
      $('form', el).addEventListener('submit', (e) => {
        e.preventDefault();
        const t = win.froze === null ? win.spot() : win.froze, n = inp.value.trim();
        inp.value = ''; win.froze = null;
        addMark(win.here, t, n).then(() => win.time());
      });
    },
    spot() { const v = P.abs(); return (v && v.playerControls.getCurrentTime()) || 0; },
    playing: () => !!win.here && win.here.key === P.live().key,
    ids() {
      const l = {};
      bookMarks().forEach((b) => { l[b.libraryItemId] = 1; });
      Object.keys(M.marks).concat(Object.keys(ebooks || {})).forEach((k) => { l[split(k)[0]] = 1; });
      return Object.keys(l);
    },
    click(e) {
      if (e.target.classList.contains('p3-veil')) { win.shut(); return; }
      const tab = e.target.closest('[data-tab]');
      if (tab) { win.tab = tab.dataset.tab; win.draw(); return; }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'close') { win.shut(); return; }
      if (a === 'more') { win.more[b.dataset.k] = 1; win.draw(); return; }
      if (a === 'item') { const id = split(b.dataset.k)[0], l = (info[id] || {}).l || NH3.libId(), v = P.abs(); win.shut().then(() => { if (P.fullscreen() && v) v.setPlayerFullscreen(false); setTimeout(() => NH3.go(NH3.itemUrl(l, id)), P.fullscreen() ? 260 : 0); }); return; }
      const li = b.closest('li'), m = li && li.__m, ctx = li && li.__ctx;
      if (!m) return;
      if (a === 'go') {
        const run = () => goMark(ctx, m);
        if (win.sheet || m.k === 'e') win.shut().then(run); else { li.classList.add('p3-wait'); Promise.resolve(run()).then(() => li.classList.remove('p3-wait')); }
      } else if (a === 'del') dropMark(ctx, m);
      else if (a === 'edit') win.edit(li, ctx, m);
    },
    edit(li, ctx, m) {
      const f = NH3.el('<form class="p3-bedit"><input type="text" maxlength="300" autocomplete="off"><button type="submit"></button></form>'), i = f.firstChild;
      i.value = m.n; i.setAttribute('aria-label', T('bmNote'));
      f.lastChild.textContent = T('sdSave');
      const end = () => { win.busy = false; win.draw(true); };
      f.addEventListener('submit', (e) => { e.preventDefault(); const n = i.value.trim(); end(); if (n !== m.n) addMark(ctx, m.t, n || ' ', true); });
      i.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } });
      i.addEventListener('blur', () => setTimeout(() => { if (f.isConnected && !f.contains(document.activeElement)) end(); }, 150));
      win.busy = true;
      li.textContent = '';
      li.appendChild(f);
      i.focus();
    },
    row(ctx, m) {
      const li = document.createElement('li');
      li.__m = m; li.__ctx = ctx;
      li.className = 'p3-bm';
      li.innerHTML = '<button type="button" class="p3-bgo" data-a="go"><b></b><span></span></button>' + (m.k === 'a' ? '<button type="button" class="p3-ic" data-a="edit">' + ico('edit') + '</button>' : '') +
        '<button type="button" class="p3-ic" data-a="del">' + ico('close') + '</button>';
      const b = $('b', li), n = m.n.trim();
      if (m.k === 'e') { b.innerHTML = ico('auto_stories'); b.appendChild(document.createTextNode(Math.round((m.f || 0) * 100) + '%')); } else b.textContent = clock(m.t);
      $('.p3-bgo span:not(.material-symbols)', li).textContent = n;
      const ed = $('[data-a="edit"]', li), x = $('[data-a="del"]', li);
      if (ed) { ed.title = T('bmNote'); ed.setAttribute('aria-label', T('bmNote')); }
      x.title = T('mfRemove'); x.setAttribute('aria-label', T('mfRemove'));
      return li;
    },
    draw() {
      if (!win.on || win.busy) return;
      const el = win.el, body = $('.p3-qbody', el), here = win.here, seg = $('.p3-seg', el), top = body.scrollTop;
      $('h2', el).textContent = T('rdMarks');
      $('.p3-box', el).setAttribute('aria-label', T('rdMarks'));
      $('.p3-qx', el).setAttribute('aria-label', T('impCloseBtn'));
      seg.hidden = !here;
      const ep = here && split(here.key)[1];
      seg.children[0].textContent = here ? T(ep ? 'bmEp' : 'bmBook') : '';
      seg.children[1].textContent = T('impAll');
      Array.from(seg.children).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === win.tab)));
      const inp = $('.p3-badd input', el);
      inp.placeholder = T('bmNote'); inp.setAttribute('aria-label', T('bmNote'));
      $('.p3-badd button', el).title = T('bmAdd');
      win.time();
      body.textContent = '';
      const list = (ctx, l, cap, into) => {
        const ul = document.createElement('ul');
        l.slice(0, cap).forEach((m) => ul.appendChild(win.row(ctx, m)));
        into.appendChild(ul);
        if (l.length > cap) { const b = NH3.el('<button type="button" class="p3-all" data-a="more"></button>'); b.dataset.k = ctx.key; b.textContent = T('mfMore', { n: NH3.fmtNum(l.length) }); into.appendChild(b); }
      };
      let n = 0;
      if (win.tab === 'here') {
        const l = marksOf(here.key);
        n = l.length;
        if (n) list(here, l, 500, body);
      } else {
        const keys = {};
        bookMarks().forEach((b) => { keys[b.libraryItemId] = 1; });
        Object.keys(M.marks).forEach((k) => { keys[k] = 1; });
        Object.keys(ebooks || {}).forEach((k) => { if (ebooks[k].length) keys[split(k)[0]] = 1; });
        const groups = Object.keys(keys).map((k) => ({ k, l: marksOf(k), x: info[split(k)[0]] })).filter((g) => g.l.length && !(g.x && g.x.gone));
        groups.forEach((g) => { g.at = Math.max.apply(null, g.l.map((m) => m.c || 0)); n += g.l.length; });
        groups.sort((a, b) => b.at - a.at);
        groups.forEach((g) => {
          // an episode's name as it is now; the one kept with the bookmark while that is not here
          const [id, e] = split(g.k), x = g.x || {}, ep = e && x.li ? (((x.li.media || {}).episodes) || []).find((q) => q.id === e) : null, nm = ep ? { t: ep.title, s: x.t, l: x.l } : M.names[g.k] || {}, box = NH3.el('<section class="p3-bgrp"><button type="button" class="p3-bhead" data-a="item"><i><img alt="" loading="lazy" decoding="async"></i><span><b></b><small></small></span></button></section>'), im = $('img', box);
          box.firstChild.dataset.k = g.k;
          im.addEventListener('error', () => im.removeAttribute('src'), { once: true });
          if (x.c) im.src = NH3.cover(id, 120);
          $('b', box).textContent = (e ? nm.t : x.t) || '\u2026';
          $('small', box).textContent = (e ? nm.s || x.t : x.s) || '';
          const ctx = { key: g.k, li: x.li, row: x.l || nm.l ? { i: id, e, l: x.l || nm.l, t: e ? nm.t : x.t, s: e ? nm.s : x.s, c: x.c ? 1 : 0, d: 0 } : null };
          list(ctx, g.l, win.more[g.k] ? 1000 : 4, box);
          body.appendChild(box);
        });
      }
      $('.p3-sum', el).textContent = n ? NH3.fmtNum(n) : '';
      if (!n) {
        const none = NH3.el('<div class="p3-empty">' + ico('bookmarks') + '<b></b><p></p></div>');
        $('b', none).textContent = win.ready ? T('rdNoMarks') : '\u2026';
        $('p', none).textContent = win.ready ? T('bmHint') : '';
        body.appendChild(none);
      }
      body.scrollTop = top;
    },
    time() {
      if (!win.on) return;
      const f = $('.p3-badd', win.el), off = !(win.tab === 'here' && win.playing());
      if (f.hidden !== off) f.hidden = off;
      if (off) return;
      const s = $('.p3-badd button span:last-child', win.el), t = clock(win.froze === null ? win.spot() : win.froze);
      if (s.textContent !== t) s.textContent = t;
    },
  };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !win.on || $('[data-abs-modal]') || (e.target.closest && e.target.closest('.p3-bedit'))) return;
    win.shut();
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  // ================================================================== did not finish
  function setDnf(id, on) {
    put({ k: 'd', i: id, v: on ? Date.now() : 0 });
    const p = progress(id);
    const patch = (b) => NH3.api('/api/me/progress/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).catch(() => {});
    if (on && p) { // out of "Continue listening", like a finished one
      const hide = () => NH3.api('/api/me/progress/' + p.id + '/remove-from-continue-listening').catch(() => {});
      if (p.isFinished) patch({ isFinished: false }).then(hide); else if (!p.hideFromContinueListening) hide();
    } else if (!on && p && p.hideFromContinueListening) patch({ hideFromContinueListening: false });
    P.say(T(on ? 'dnfSaid' : 'dnfGone'), T('qUndo'), () => setDnf(id, !on));
    if (NH3.repaintHooks) NH3.schedule();
  }
  // rows in the cover menus: ABS's three dots, and the sheet on phones
  P.more.push((s) => {
    const l = [], id = s.li && s.li.id;
    if (!id || s.many) return l;
    if (s.li.mediaType !== 'podcast' && !s.ep) {
      const d = dnf(id);
      l.push({ icon: G(MARKS.dnf()), txt: T(d ? 'dnfOff' : 'dnfOn'), fn: () => setDnf(id, !d) });
    }
    if (marksOf(s.key).length || NH3.route().name === 'item') l.push({ icon: 'bookmarks', txt: T('rdMarks'), fn: () => win.open('here', { key: s.key, row: s.row, li: s.li }) });
    return l;
  });

  // ================================================================== a book's own page
  const BAR = '.page-bg-gradient div.flex.flex-wrap.items-center.justify-start.gap-1.pt-4';
  let page = { id: '', open: false, draft: null };
  function itemPage() {
    const r = NH3.route(), bar = r.name === 'item' && $(BAR), old = document.getElementById('nh3-my');
    if (!bar || !NH3.fiber(bar)) { if (old) old.remove(); return; }
    const id = r.id, px = NH3.propsUp(bar, (p) => p.libraryItem && p.libraryItem.id === id, 14), li = px && px.libraryItem, pod = !!li && li.mediaType === 'podcast';
    if (page.id !== id) page = { id, open: false, draft: null };
    // the button next to "Mark as finished"
    let b = $('.nh3-dnf', bar);
    const done = $$(':scope button[aria-pressed]', bar).find((x) => /beenhere/i.test(x.textContent));
    if (!done) { if (b) b.remove(); } else {
      let host = done; while (host.parentNode !== bar) host = host.parentNode;
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = ico('close');
        b.addEventListener('click', () => { const i = NH3.route().id; setDnf(i, !dnf(i)); });
      }
      if (b.previousElementSibling !== host) host.after(b);
      const on = dnf(id), cls = 'btn btn-sm w-9 text-lg mx-0.5 nh3-dnf' + (on ? ' nh3-on' : ''), t = T(on ? 'dnfOff' : 'dnfOn'), g = G(MARKS.dnf());
      if (b.className !== cls) { b.className = cls; b.setAttribute('aria-pressed', String(on)); }
      if (b.title !== t) { b.title = t; b.setAttribute('aria-label', t); }
      if (b.firstChild.textContent !== g) b.firstChild.textContent = g;
      // finished after all: that says more
      const p = progress(id), d = itemOf(id).d;
      if (d && p && p.isFinished && (p.finishedAt || 0) > d) put({ k: 'd', i: id, v: 0 });
    }
    // my note and my bookmarks, under the ratings
    const note = itemOf(id).n || '';
    let marks = 0;
    if (pod) Object.keys(M.marks).forEach((k) => { if (split(k)[0] === id) marks += M.marks[k].length; }); else marks = marksOf(id).length;
    const rate = document.getElementById('nh-ratings'), after = rate && rate.parentNode === bar.parentNode ? rate : bar;
    const box = old || NH3.el('<div id="nh3-my" class="nh3-our"></div>');
    if (box.parentNode !== after.parentNode || (box.previousElementSibling !== after)) after.after(box);
    // the ratings row keeps a place for the two buttons at its end; without ratings they stand on their own
    const slot = after === rate ? $('.nh-rt-end', rate) : null;
    const sig = [id, note, marks, page.open, !!slot, NH3.lang()].join('|');
    if (box.dataset.sig === sig && (!slot || slot.dataset.sig === sig)) return;
    box.dataset.sig = sig;
    box.textContent = '';
    if (slot) { slot.dataset.sig = sig; slot.textContent = ''; }
    if (page.open) { box.appendChild(editor(id, note)); return; }
    if (note) {
      const n = NH3.el('<button type="button" class="nh3-note">' + ico('edit_note') + '<span><small></small><span></span></span></button>');
      $('small', n).textContent = T('ntTitle');
      n.lastChild.lastChild.textContent = note;
      n.addEventListener('click', openNote);
      box.appendChild(n);
    }
    const pills = slot || document.createElement('div');
    if (!slot) pills.className = 'nh3-pills';
    const pill = (icon, txt, fn, num) => {
      const p = NH3.el('<button type="button" class="nh3-pill">' + ico(icon) + '<span></span></button>');
      if (slot) { p.classList.add('nh3-pill-s'); p.lastChild.remove(); p.title = txt; p.setAttribute('aria-label', txt + (num ? ' (' + NH3.fmtNum(num) + ')' : '')); } else p.lastChild.textContent = txt;
      if (num) { const i = document.createElement('i'); i.textContent = NH3.fmtNum(num); p.appendChild(i); }
      p.addEventListener('click', fn);
      pills.appendChild(p);
    };
    if (!note) pill('edit_note', T('ntAdd'), openNote);
    if (marks) pill('bookmarks', T('rdMarks'), () => (pod ? win.open('all') : win.open('here', { key: id, row: P.bookRow(li), li })), marks);
    if (!slot && pills.firstChild) box.appendChild(pills);
    if (slot) window.dispatchEvent(new Event('nh3-rate-fit'));
  }
  const redraw = () => { const b = document.getElementById('nh3-my'); if (b) b.dataset.sig = ''; itemPage(); };
  function openNote() { page.open = true; redraw(); const t = $('#nh3-my textarea'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }
  function editor(id, note) {
    const f = NH3.el('<form class="nh3-nedit"><textarea maxlength="10000" rows="3"></textarea><div><small></small><button type="button" class="nh3-nx"></button><button type="submit" class="nh3-ns"></button></div></form>'), t = f.firstChild;
    t.value = page.draft === null ? note : page.draft;
    t.placeholder = T('ntPh'); t.setAttribute('aria-label', T('ntTitle'));
    $('small', f).textContent = T('ntPrivate');
    $('.nh3-nx', f).textContent = T('impCancel');
    $('.nh3-ns', f).textContent = T('sdSave');
    const grow = () => { t.style.height = 'auto'; t.style.height = Math.min(420, t.scrollHeight + 2) + 'px'; };
    t.addEventListener('input', () => { page.draft = t.value; grow(); });
    requestAnimationFrame(grow);
    const end = () => { page.open = false; page.draft = null; redraw(); };
    $('.nh3-nx', f).addEventListener('click', end);
    f.addEventListener('submit', (e) => { e.preventDefault(); const v = t.value.trim(); if (v !== note) put({ k: 'n', i: id, v }); end(); });
    f.addEventListener('keydown', (e) => {
      e.stopPropagation(); // ABS's player shortcuts
      if (e.key === 'Escape') end();
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) f.requestSubmit();
    });
    return f;
  }

  // ================================================================== marks on covers
  // The finished one hangs on ABS's own green bar, so it is there from the first paint.
  // The others need to know the book: every cover box says its state in data-nh-mk.
  const FIN = ['check', 'done_all', 'star', 'favorite', 'emoji_events', 'verified', 'flag'];
  const DNF = ['book_off', 'close', 'block', 'do_not_disturb_on', 'pause', 'hourglass_empty', 'heart_broken', 'thumb_down'];
  const PRG = ['', 'pct', 'play_arrow', 'headphones', 'auto_stories', 'hourglass_empty'];
  const SHAPES = ['round', 'corner', 'ribbon', 'strip', 'plain'];
  const G = (n) => (n === 'book_off' ? '\udb80\udc01' : n); // our own icon has no name in the fonts, only a code point (build3/icons/shapes.py)
  const one = (v, l) => (l.indexOf(v) >= 0 ? v : l[0]);
  const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : d);
  const C0 = { fin: '#4c9a5e', dnf: '#b4574f', prg: '#d9a441' };
  const MARKS = {
    SHAPES, FIN, DNF, PRG, C0,
    shape: () => one(set().mkShape, SHAPES), fin: () => one(set().mkFin, FIN), dnf: () => one(set().mkDnf, DNF), prg: () => one(set().mkPrg, PRG),
    col: (k) => hex(set()[{ fin: 'mkFinC', dnf: 'mkDnfC', prg: 'mkPrgC' }[k]], C0[k]),
    ink(c) { const n = parseInt(c.slice(1), 16), f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) > 0.19 ? '#0d1a11' : '#ffffff'; },
    css: markCss,
  };
  const ICONF = 'font-family:var(--nh-icons,"Material Symbols Rounded"),"Material Symbols Rounded","NH Extra";font-weight:normal;font-feature-settings:"liga";letter-spacing:0;text-transform:none;direction:ltr;';
  // what a mark looks like. at: the selector of the ::after, body: the css of its content
  function look(shape, c, icon, words, kind) {
    const ink = MARKS.ink(c), pct = icon === 'pct', txt = pct ? 'content:attr(data-nh-pct);' : 'content:"' + G(icon) + '";';
    // pages.js draws the plain green check until this file is here: everything it sets is taken back first
    const base = 'inset:auto;width:auto;height:auto;border:0;border-radius:0;box-shadow:none;padding:0;position:absolute;z-index:30;display:flex;align-items:center;justify-content:center;box-sizing:border-box;line-height:1;white-space:nowrap;pointer-events:none;color:' + ink + ';background:' + c + ';';
    const ic = ICONF + txt, tx = 'font-family:var(--p3-sans,system-ui);font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.01em;' + txt;
    const edge = 'border:1.5px solid rgba(0,0,0,.34);box-shadow:0 2px 10px rgba(0,0,0,.5),inset 0 0 0 1px rgba(255,255,255,.16);';
    if (shape === 'corner') return base + 'left:0;bottom:0;border-end-start-radius:14px;align-items:flex-end;justify-content:flex-start;clip-path:polygon(0 0,100% 100%,0 100%);' + (pct ? tx + 'font-size:.74em;width:4.9em;height:4.9em;padding:0 0 .55em .5em;' : ic + 'font-size:1.12em;width:2.9em;height:2.9em;padding:0 0 .27em .3em;');
    if (shape === 'ribbon') return base + 'top:0;left:.62em;clip-path:polygon(0 0,100% 0,100% 100%,50% 80%,0 100%);' + (pct ? tx + 'font-size:.72em;width:2.9em;height:3.7em;padding-bottom:.75em;left:.86em;' : ic + 'font-size:1.12em;width:1.65em;height:2.3em;padding-bottom:.42em;left:.55em;');
    if (shape === 'strip') return base + tx.replace(txt, '') + 'left:0;right:0;bottom:0;height:2em;font-size:.78em;letter-spacing:.01em;border-radius:0 0 14px 14px;' + (kind === 'prg' ? (pct ? txt : 'content:' + words + ' " " attr(data-nh-pct);') : 'content:' + words + ';');
    if (shape === 'plain') return base.replace(/color:#\w+;background:#\w+;/, '') + 'color:' + c + ';background:none;left:.3em;bottom:.3em;' + (pct ? tx + 'font-size:1.02em;left:.45em;bottom:.55em;text-shadow:0 0 3px #000,0 1px 5px #000;' : ic.replace('\udb80\udc01', (set().iconSet || 'classic') === 'classic' ? '\udb80\udc02' : '\udb80\udc01') + 'font-size:1.75em;filter:drop-shadow(0 0 1.5px rgba(0,0,0,.9)) drop-shadow(0 1px 3px rgba(0,0,0,.75));font-variation-settings:"wght" 700,"FILL" 1;');
    return base + edge + 'left:.45em;bottom:.45em;border-radius:99px;' + (pct ? tx + 'font-size:.76em;min-width:2.4em;height:2.1em;padding:0 .6em;left:.6em;bottom:.6em;' : ic + 'font-size:1.14em;width:1.6em;height:1.6em;left:.38em;bottom:.38em;font-variation-settings:"wght" 700;');
  }
  // scope '' for the covers of the app; the settings window makes its own preview with one
  function markCss(scope) {
    const sh = MARKS.shape(), f = MARKS.col('fin'), d = MARKS.col('dnf'), p = MARKS.col('prg'), q = (s) => JSON.stringify(String(s)).replace(/</g, '');
    const prg = MARKS.prg(), S = scope ? scope + ' ' : '';
    const finSel = S + '[data-nh-mk="fin"]::after' + (scope ? '' : ',[cy-id="MediaCard"] > .box-shadow-book > div:has(> [cy-id="progressBar"].bg-success):not([data-nh-mk="dnf"])::after');
    const bar = S + (scope ? '.nh3-mkbar' : ':is([cy-id="MediaCard"],[cy-id="mediaCard"]) [cy-id="progressBar"]:not(.bg-success)') + (scope ? '' : ',.nh3-lf-prog:not(.nh3-lf-done)');
    return [
      finSel + '{' + look(sh, f, MARKS.fin(), q(T('lfPgFinished')), 'fin') + '}',
      S + '[data-nh-mk="dnf"]::after{' + look(sh, d, MARKS.dnf(), q(T('dnfName')), 'dnf') + '}',
      prg ? S + '[data-nh-mk="prg"]::after{' + look(sh, p, prg, q(T('lfPgInProgress')), 'prg') + '}' : '',
      set().mkPrgC || scope ? bar + '{background-color:' + p + ' !important;}' : '',
      set().mkBar === false ? bar + '{display:none !important;}' : '',
      // a strip or a corner covers the end of the bar: it sits on top of them instead
      set().mkBar !== false && prg && (sh === 'strip' || sh === 'corner') ? S + '[data-nh-mk="prg"]::after{bottom:4px;' + (sh === 'strip' ? 'border-radius:0;' : 'border-radius:0;') + '}' : '',
      scope ? '' : '[data-nh-mk="dnf"] > :is([cy-id="progressBar"],.nh3-lf-prog),[data-nh-mk="fin"] > .nh3-lf-prog{display:none !important;}' +
        '#nh-finished-badge#nh-finished-badge{background:' + f + ' !important;}#nh-finished-badge#nh-finished-badge::after{content:"' + MARKS.fin() + '" !important;' + ICONF.replace(/;/g, ' !important;') + 'font-size:27px !important;font-variation-settings:"wght" 700;color:' + MARKS.ink(f) + ' !important;}' +
        '#nh-finished-badge#nh-finished-badge[data-st="dnf"]{background:' + d + ' !important;}#nh-finished-badge#nh-finished-badge[data-st="dnf"]::after{content:"' + G(MARKS.dnf()) + '" !important;color:' + MARKS.ink(d) + ' !important;}' +
        // pages.js greys every icon of that row with a long selector, hence :root three times
        BAR + ' button.nh3-dnf.nh3-on,:root:root:root ' + BAR + ' button.nh3-dnf.nh3-on .material-symbols{color:' + d + ' !important;}:root:root:root ' + BAR + ' button.text-green-400 .material-symbols{color:' + f + ' !important;}',
    ].filter(Boolean).join('\n');
  }
  function sheetCss() {
    let st = document.getElementById('p3-marks'); // not "nh...": covers look the same in light mode, no second copy
    if (!st) { st = document.createElement('style'); st.id = 'p3-marks'; }
    // core.js puts last time's copy at the top of the page. Equal rules: the last one wins, so it goes behind the other sheets
    if (!sheetCss.last) { sheetCss.last = 1; document.head.appendChild(st); }
    const css = markCss('');
    if (st.textContent !== css) st.textContent = css;
    const k = 'nh3-marks:' + NH3.uid;
    if (sheetCss.saved !== k + css) { sheetCss.saved = k + css; try { localStorage.setItem(k, css); } catch (e) {} }
  }
  // ---- the card in the settings: three sample covers, a tap on one picks what is changed below
  const TONES = ['#4c9a5e', '#3f8f8a', '#4f83c4', '#8a6bc0', '#c25b86', '#b4574f', '#d9a441', '#8b8f94', '#f2ede4'];
  const KIND = { fin: ['mkFin', 'mkFinC', FIN, 'lfPgFinished'], dnf: ['mkDnf', 'mkDnfC', DNF, 'dnfName'], prg: ['mkPrg', 'mkPrgC', PRG, 'lfPgInProgress'] };
  let pick = 'fin';
  // drawn sample covers: a night, a sea, a wood. The two bars stand for a title, the shade on the left is the spine
  const title = (c, y) => '<rect x="34" y="' + y + '" width="32" height="4.4" rx="2.2" fill="' + c + '"/><rect x="41" y="' + (y + 8) + '" width="18" height="2.8" rx="1.4" fill="' + c + '" opacity=".65"/>';
  const ART = {
    fin: '<rect width="100" height="100" fill="#23324d"/><circle cx="68" cy="47" r="15" fill="#f0dfae"/><circle cx="74" cy="42" r="13" fill="#23324d"/><g fill="#f0dfae"><circle cx="22" cy="40" r="1.3"/><circle cx="37" cy="51" r="1"/><circle cx="86" cy="30" r="1.2"/><circle cx="50" cy="34" r=".9"/><circle cx="17" cy="58" r=".9"/></g>' +
      '<path d="M0 76Q20 58 42 70T100 62V100H0Z" fill="#3b5578"/><path d="M0 88Q30 72 58 84T100 80V100H0Z" fill="#5a7ba0"/>' + title('#f0dfae', 14),
    dnf: '<rect width="100" height="100" fill="#efc9a0"/><circle cx="50" cy="58" r="20" fill="#d9694a"/><path d="M0 60Q12.5 53 25 60T50 60T75 60T100 60V100H0Z" fill="#2f7f86"/><path d="M0 72Q12.5 65 25 72T50 72T75 72T100 72V100H0Z" fill="#246a72"/><path d="M0 85Q12.5 78 25 85T50 85T75 85T100 85V100H0Z" fill="#1b535b"/>' + title('#7a3b2c', 14),
    prg: '<rect width="100" height="100" fill="#dfe3cf"/><circle cx="73" cy="38" r="8" fill="#e8b35a"/><path d="M20 78L34 38L48 78ZM52 80L68 46L84 80Z" fill="#7d9a75"/><path d="M-4 90L14 50L32 90ZM34 92L52 42L70 92ZM68 92L86 56L104 92Z" fill="#4f7458"/><rect y="84" width="100" height="16" fill="#33543f"/>' + title('#33543f', 14),
  };
  const art = (k) => '<svg viewBox="0 0 100 100" aria-hidden="true">' + ART[k] + '<rect width="5" height="100" fill="#000" opacity=".13"/><rect x="5" width="1" height="100" fill="#fff" opacity=".16"/></svg>';
  MARKS.ui = function (host, save, toggle) {
    if (!host) return;
    const put1 = (k, v) => { NH3.settings[k] = v; save(); draw(); };
    host.innerHTML = '<style></style><div class="nh3-mkview" role="tablist"></div><div class="nh3-mkset"><div class="nh3-mkicons" role="radiogroup"></div><div class="nh3-mkcols" role="radiogroup"></div></div>' +
      '<div class="nh-field"><label class="nh-label"></label><div class="nh3-mkshapes" role="radiogroup"></div></div><div class="nh-lines"><div></div></div><button type="button" class="nh3-mkreset"></button>';
    const view = $('.nh3-mkview', host);
    Object.keys(KIND).forEach((k) => {
      const b = NH3.el('<button type="button" role="tab"><span class="nh3-mkbook">' + art(k) + '</span><span></span></button>');
      b.dataset.k = k;
      b.firstChild.setAttribute('data-nh-mk', k);
      if (k === 'prg') { b.firstChild.setAttribute('data-nh-pct', '42%'); b.firstChild.appendChild(NH3.el('<i class="nh3-mkbar" style="width:42%"></i>')); }
      b.lastChild.textContent = T(KIND[k][3]);
      b.addEventListener('click', () => { pick = k; draw(); });
      view.appendChild(b);
    });
    $('.nh-label', host).textContent = T('mkShape');
    if (toggle) $('.nh-lines > div', host).appendChild(toggle(T('mkBar'), 'mkBar'));
    $('.nh-lines', host).addEventListener('click', () => setTimeout(draw, 0));
    const reset = $('.nh3-mkreset', host);
    reset.textContent = T('mkReset');
    reset.addEventListener('click', () => { Object.assign(NH3.settings, { mkShape: 'round', mkFin: 'check', mkDnf: 'book_off', mkPrg: '', mkFinC: '', mkDnfC: '', mkPrgC: '' }); save(); draw(); });
    // buttons that stay where they are, so the keyboard keeps its place
    const radios = (box, list, val, set1, fill) => {
      if (box.dataset.for !== pick + list.length) {
        box.dataset.for = pick + list.length;
        box.textContent = '';
        list.forEach((v) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); fill(b, v); b.__v = v; b.addEventListener('click', () => set1(v)); box.appendChild(b); });
      }
      $$(':scope > [role="radio"]', box).forEach((b) => { const on = b.__v === val; b.classList.toggle('nh-picked', on); b.setAttribute('aria-checked', String(on)); });
    };
    function draw() {
      const K = KIND[pick], c = MARKS.col(pick);
      $('style', host).textContent = markCss('#nh-marks-ui');
      Array.from(view.children).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.k === pick)));
      radios($('.nh3-mkicons', host), K[2], MARKS[pick](), (v) => put1(K[0], v), (b, v) => {
        b.className = 'nh-pick nh-pick-tile';
        if (v === 'pct' || !v) { b.textContent = v ? '42%' : T('mkNone'); b.classList.add('nh3-mkw'); } else b.innerHTML = ico(G(v));
        b.setAttribute('aria-label', T(K[3]) + ', ' + (v === 'pct' ? '%' : v ? v.replace(/_/g, ' ') : T('mkNone')));
      });
      const cols = $('.nh3-mkcols', host), tones = TONES.indexOf(C0[pick]) < 0 ? [C0[pick]].concat(TONES) : TONES;
      radios(cols, tones, c.toLowerCase(), (v) => put1(K[1], v === C0[pick] ? '' : v), (b, v) => { b.className = 'nh-pick nh3-mkdot'; b.style.background = v; b.setAttribute('aria-label', v); });
      let own = $('label', cols);
      if (!own) {
        own = NH3.el('<label class="nh-pick nh3-mkdot nh3-mkown">' + ico('palette') + '<input type="color"></label>');
        own.lastChild.setAttribute('aria-label', T('mkOwn')); own.title = T('mkOwn');
        own.lastChild.addEventListener('input', (e) => put1(KIND[pick][1], e.target.value.toLowerCase()));
        cols.appendChild(own);
      }
      const free = tones.indexOf(c.toLowerCase()) < 0;
      own.classList.toggle('nh-picked', free);
      own.style.background = free ? c : ''; own.style.color = free ? MARKS.ink(c) : '';
      if (own.lastChild.value !== c) own.lastChild.value = c;
      radios($('.nh3-mkshapes', host), SHAPES, MARKS.shape(), (v) => put1('mkShape', v), (b, v) => { b.className = 'nh-pick nh-pick-tile'; b.innerHTML = '<i class="nh3-mks nh3-mks-' + v + '"></i><span></span>'; b.lastChild.textContent = T('mk_' + v); });
      const s = NH3.settings, plain = MARKS.shape() === 'round' && MARKS.fin() === 'check' && MARKS.dnf() === 'book_off' && !MARKS.prg() && !s.mkFinC && !s.mkDnfC && !s.mkPrgC;
      reset.hidden = plain;
    }
    draw();
  };
  const idOf = (img) => { const m = /\/api\/items\/([^/?#]+)\/cover/.exec((img && img.getAttribute('src')) || ''); return m ? m[1] : ''; };
  function say(el, st, pct) {
    if (!el) return;
    if ((el.getAttribute('data-nh-mk') || '') !== st) { if (st) el.setAttribute('data-nh-mk', st); else el.removeAttribute('data-nh-mk'); }
    if ((el.getAttribute('data-nh-pct') || '') !== (pct || '')) { if (pct) el.setAttribute('data-nh-pct', pct); else el.removeAttribute('data-nh-pct'); }
  }
  function covers() {
    const any = Object.keys(M.items).some((k) => M.items[k].d), prg = !!MARKS.prg();
    $$('[cy-id="MediaCard"] > .box-shadow-book > div').forEach((box) => {
      const img = $(':scope > [cy-id="coverImage"]', box);
      if (!img) return;
      const bar = $(':scope > [cy-id="progressBar"]', box), w = bar && !bar.classList.contains('bg-success') ? parseFloat(bar.style.width) : 0;
      let st = '';
      if (any) {
        let id = idOf(img);
        if (!id) { const li = NH3.itemOf(box); id = li ? li.id : ''; }
        const p = id && has(M.items, id) && M.items[id].d && NH3.itemOf(box);
        if (p && !p.recentEpisode && !p.collapsedSeries && dnf(id)) st = 'dnf';
      }
      if (!st && prg && w > 0) st = 'prg';
      say(box, st, st === 'prg' ? Math.max(1, Math.min(99, Math.round(w))) + '%' : '');
    });
    // our own grids: a filtered library and a collection's page
    const own = (box, id) => {
      const p = id && progress(id), pc = p && !p.isFinished ? p.progress || 0 : 0, st = !id ? '' : p && p.isFinished ? 'fin' : dnf(id) ? 'dnf' : prg && pc > 0 ? 'prg' : '';
      say(box, st, st === 'prg' ? Math.max(1, Math.min(99, Math.round(pc * 100))) + '%' : '');
    };
    if (!$('#nh3-lf-grid[data-mode="series"]')) $$('#nh3-lf-grid .nh3-lf-card').forEach((c) => own(c.firstElementChild, /\/item\//.test(c.getAttribute('href') || '') ? c.dataset.id : ''));
    $$('.nh-col-tile').forEach((c) => own(c.firstElementChild, c.dataset.nhId));
    // a book's own page
    const big = $('.page-bg-gradient [cy-id="mediaCard"]'), r = NH3.route();
    if (big && r.name === 'item') {
      let b = document.getElementById('nh-finished-badge');
      const on = dnf(r.id);
      if (on && !b) { b = NH3.el('<div id="nh-finished-badge"><span class="material-symbols">check</span></div>'); big.appendChild(b); }
      if (b && (b.dataset.st === 'dnf') !== on) { if (on) { b.dataset.st = 'dnf'; b.setAttribute('aria-label', T('dnfName')); } else b.remove(); }
    }
  }

  // ================================================================== podcast episodes: "Latest" without the finished ones
  function latest() {
    const r = NH3.route(), h = r.name === 'latest' && $('.page-bg-gradient h1');
    const old = document.getElementById('nh3-lat');
    if (!h) { if (old) old.remove(); return; }
    let b = old;
    if (!b || b.parentNode !== h.parentNode) {
      if (b) b.remove();
      b = NH3.el('<button type="button" id="nh3-lat" class="nh3-our" role="switch"><span></span><span class="p3-sw"><i></i></span></button>');
      b.addEventListener('click', () => { NH3.settings.latestHide = NH3.settings.latestHide !== true; NH3.save(); latest(); });
      h.after(b);
    }
    const on = set().latestHide === true, sw = b.lastChild;
    if (b.firstChild.textContent !== T('ltHide')) b.firstChild.textContent = T('ltHide');
    if (b.getAttribute('aria-checked') !== String(on)) { b.setAttribute('aria-checked', String(on)); sw.setAttribute('aria-checked', String(on)); }
    $$('[cy-id="recent-episode-row"]').forEach((row) => {
      let hide = false;
      if (on) {
        const p = NH3.propsUp(row.firstElementChild || row, (x) => x.episode && x.episode.id, 6), e = p && p.episode, g = e && progress(e.libraryItemId, e.id);
        hide = !!(g && g.isFinished) && P.live().key !== e.libraryItemId + '.' + e.id;
      }
      if (row.classList.contains('nh3-gone') !== hide) row.classList.toggle('nh3-gone', hide);
    });
  }

  // ================================================================== looks
  const css = [
    '.p3-seg{display:flex;gap:4px;margin:2px 16px 8px;padding:3px;border-radius:13px;background:var(--p3-hov);flex:none;}',
    '.p3-seg button{flex:1;height:34px;border-radius:10px;font:600 .88rem/1 var(--p3-sans);color:var(--nh-muted);}',
    '.p3-seg button[aria-selected="true"]{background:var(--nh-raised);color:var(--nh-text-1);box-shadow:0 1px 5px rgba(0,0,0,.28);}',
    '.p3-badd{display:flex;gap:8px;margin:0 16px 8px;flex:none;}',
    ':is(.p3-badd,.p3-bedit) input{flex:1;min-width:0;height:42px;padding:0 14px;border-radius:13px;border:1px solid var(--p3-line);background:var(--p3-hov);color:var(--nh-text-1);font:400 .95rem/1 var(--p3-sans) !important;outline:none;}',
    ':is(.p3-badd,.p3-bedit) input::placeholder{color:var(--nh-muted);}:is(.p3-badd,.p3-bedit) input:focus{border-color:var(--p3-acc);}',
    ':is(.p3-badd,.p3-bedit) button{display:flex;align-items:center;gap:7px;height:42px;padding:0 15px;border-radius:13px;background:var(--p3-acc);color:var(--nh-amber-ink);font:700 .92rem/1 var(--p3-sans);font-variant-numeric:tabular-nums;}',
    '.p3-badd .material-symbols{font-size:21px;}.p3-bedit{display:flex;gap:8px;width:100%;}',
    '#p3-b .p3-bm{gap:2px;padding:0 4px 0 0;}',
    '.p3-bgo{display:flex;align-items:center;gap:12px;flex:1;min-width:0;min-height:44px;padding:8px 6px 8px 12px;text-align:start;border-radius:14px;}',
    '.p3-bgo b{flex:none;display:inline-flex;align-items:center;gap:4px;min-width:58px;justify-content:center;padding:5px 9px;border-radius:9px;background:var(--p3-hov);color:var(--p3-acc-t);font:600 .82rem/1.2 var(--p3-sans);font-variant-numeric:tabular-nums;}',
    '.p3-bgo b .material-symbols{font-size:15px;}',
    '.p3-bgo > span{min-width:0;font-size:.92rem;line-height:1.4;color:var(--nh-text-1);overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;}',
    '.p3-wait .p3-bgo b{opacity:.5;}',
    '@media (hover:hover){.p3-bm > .p3-ic{opacity:0;}.p3-bm:is(:hover,:focus-within) > .p3-ic{opacity:1;}}',
    '#p3-b .p3-bm > .p3-ic{width:34px;font-size:18px;}@media (hover:none){#p3-b .p3-bm > .p3-ic{width:40px;height:44px;}}',
    '.p3-bgrp{padding:4px 0 8px;}.p3-bgrp + .p3-bgrp{border-top:1px solid var(--nh-hairline);padding-top:8px;}',
    '.p3-bhead{display:flex;align-items:center;gap:12px;width:100%;padding:6px 12px;border-radius:14px;text-align:start;}',
    '@media (hover:hover){.p3-bhead:hover{background:var(--p3-hov);}}',
    '.p3-bhead i{flex:none;width:42px;height:42px;border-radius:8px;overflow:hidden;background:var(--p3-hov);}.p3-bhead img{width:100%;height:100%;object-fit:cover;display:block;}.p3-bhead img:not([src]){visibility:hidden;}',
    '.p3-bhead > span{min-width:0;}.p3-bhead :is(b,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.p3-bhead b{font:500 .98rem/1.35 var(--nh-serif);color:var(--nh-text-1);}.p3-bhead small{font-size:.8rem;line-height:1.4;color:var(--nh-muted);}',
    '#p3-b .p3-all{height:34px;font-size:.86rem;margin-block:4px;}',
    '#p3-b :is(button,a):focus-visible{outline:2px solid var(--p3-acc);outline-offset:-2px;}',
    '#p3-b [hidden]{display:none !important;}',
    '.p3-qm{margin-inline-end:-8px;}',

    /* the note and the small buttons on a book's page */
    '#nh3-my{max-width:640px;margin-top:14px;display:flex;flex-direction:column;gap:10px;align-items:flex-start;font-family:var(--p3-sans);}#nh3-my:empty{display:none;}',
    '#nh-ratings + #nh3-my{margin-top:10px;}@media (max-width:767px){#nh3-my:not(:has(form)):not(:has(.nh3-note)){align-items:center;}.nh3-pills{justify-content:center;}}',
    '.nh3-pills{display:flex;flex-wrap:wrap;gap:8px;}',
    '.nh3-pill{display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 13px 0 11px;border-radius:99px;border:1px solid var(--nh-hairline-lit);background:var(--p3-hov);color:var(--nh-text-2);font:500 .86rem/1 var(--p3-sans);transition:border-color .15s,color .15s;}',
    '.nh3-pill.nh3-pill-s{min-width:42px;justify-content:center;padding:0 11px;gap:6px;}',
    '.nh3-pill .material-symbols{font-size:18px;opacity:.85;}.nh3-pill i{font-style:normal;color:var(--p3-acc-t);font-weight:700;}',
    '@media (hover:hover){.nh3-pill:hover{border-color:var(--p3-acc);color:var(--nh-text-1);}.nh3-note:hover{border-color:var(--p3-acc);}}',
    '.nh3-note{display:flex;gap:12px;width:100%;padding:12px 16px 13px 13px;border-radius:14px;border:1px solid var(--nh-hairline);background:var(--p3-hov);text-align:start;transition:border-color .15s;}',
    '.nh3-note > .material-symbols{font-size:20px;color:var(--p3-acc-t);margin-top:1px;}',
    '.nh3-note > span:last-child{min-width:0;}.nh3-note small{display:block;font-size:.78rem;line-height:1.3;color:var(--nh-muted);margin-bottom:3px;}',
    '.nh3-note span > span{display:block;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.96rem;line-height:1.5;color:var(--nh-text-1);max-height:15em;overflow-y:auto;}',
    '.nh3-nedit{width:100%;}.nh3-nedit textarea{display:block;width:100%;min-height:92px;padding:12px 15px;border-radius:14px;border:1px solid var(--nh-hairline-lit);background:var(--p3-hov);color:var(--nh-text-1);font:400 .96rem/1.5 var(--p3-sans) !important;resize:vertical;outline:none;}',
    '.nh3-nedit textarea:focus{border-color:var(--p3-acc);}.nh3-nedit textarea::placeholder{color:var(--nh-muted);}',
    '.nh3-nedit > div{display:flex;align-items:center;gap:8px;margin-top:9px;}.nh3-nedit small{flex:1;font-size:.8rem;color:var(--nh-muted);}',
    '.nh3-nedit button{height:36px;padding:0 16px;border-radius:11px;font:600 .88rem/1 var(--p3-sans);color:var(--nh-text-2);}.nh3-nedit .nh3-ns{background:var(--p3-acc);color:var(--nh-amber-ink);}',
    ':is(.nh3-pill,.nh3-note,.nh3-nedit button,#nh3-lat):focus-visible{outline:2px solid var(--p3-acc);outline-offset:2px;}',

    /* the card in the settings */
    '.nh3-mkview{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;max-width:440px;}',
    '.nh3-mkview button{display:flex;flex-direction:column;align-items:center;gap:9px;padding:12px 8px 10px;border-radius:14px;border:1px solid transparent;font:600 .8rem/1.25 var(--p3-sans);color:var(--nh-muted);cursor:pointer;}',
    '.nh3-mkview button[aria-selected="true"]{background:var(--nh-rail);border-color:var(--nh-hairline-lit);color:var(--nh-text-1);}',
    '.nh3-mkbook{position:relative;display:block;width:100%;max-width:108px;aspect-ratio:1;border-radius:14px;overflow:hidden;font-size:16px;box-shadow:0 6px 18px rgba(0,0,0,.35);}',
    '.nh3-mkbook svg{position:absolute;inset:0;width:100%;height:100%;}.nh3-mkbar{position:absolute;left:0;bottom:0;height:4px;z-index:31;}',
    '.nh3-mkset{margin:12px 0 20px;padding:14px;border-radius:14px;border:1px solid var(--nh-hairline-lit);background:var(--nh-rail);display:flex;flex-direction:column;gap:14px;}',
    '.nh3-mkicons,.nh3-mkcols{display:flex;flex-wrap:wrap;gap:9px;}.nh3-mkicons button{min-width:42px;height:42px;display:flex;align-items:center;justify-content:center;font:600 .84rem/1 var(--p3-sans);color:var(--nh-text-2);cursor:pointer;}',
    '.nh3-mkicons .material-symbols{font-size:22px;}.nh3-mkicons .nh3-mkw{padding:0 13px;}.nh3-mkicons .nh-picked{color:var(--nh-text-1);}',
    '.nh3-mkdot{position:relative;width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(128,128,128,.35);cursor:pointer;}',
    '.nh3-mkown{display:flex;align-items:center;justify-content:center;color:var(--nh-text-2);overflow:hidden;}.nh3-mkown .material-symbols{font-size:18px;}.nh3-mkown input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;}',
    '.nh3-mkshapes{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px;}.nh3-mkshapes button{display:flex;flex-direction:column;align-items:center;gap:8px;padding:11px 4px 9px;font:600 .76rem/1.2 var(--p3-sans);color:var(--nh-text-2);background:var(--nh-rail);cursor:pointer;}',
    '.nh3-mkshapes span{max-width:100%;overflow:hidden;text-overflow:ellipsis;}.nh3-mks{position:relative;width:34px;height:34px;border-radius:7px;background:var(--nh-hairline-lit);overflow:hidden;}.nh3-mks::after{content:"";position:absolute;background:var(--p3-acc);}',
    '.nh3-mks-round::after{left:4px;bottom:4px;width:13px;height:13px;border-radius:50%;}.nh3-mks-corner::after{left:0;bottom:0;width:20px;height:20px;clip-path:polygon(0 0,100% 100%,0 100%);}',
    '.nh3-mks-ribbon::after{left:6px;top:0;width:11px;height:17px;clip-path:polygon(0 0,100% 0,100% 100%,50% 76%,0 100%);}.nh3-mks-strip::after{left:0;right:0;bottom:0;height:10px;}.nh3-mks-plain::after{left:6px;bottom:8px;width:11px;height:6px;background:none;border:solid var(--p3-acc);border-width:0 0 3px 3px;transform:rotate(-45deg);}',
    '@media (max-width:640px){.nh3-mkshapes{grid-template-columns:repeat(3,minmax(0,1fr));}}',
    '.nh3-mkreset{margin-top:14px;font:600 .84rem/1 var(--p3-sans);color:var(--p3-acc-t);cursor:pointer;}.nh3-mkreset[hidden]{display:none;}',

    '#nh3-lat{align-self:flex-start;display:flex;align-items:center;gap:12px;margin:0 8px 2px;font:500 .9rem/1.2 var(--p3-sans);color:var(--nh-text-2);cursor:pointer;}@media (min-width:768px){#nh3-lat{margin-inline:0;}}',
    '.nh3-gone > *{display:none !important;}',
  ].join('\n');
  const st = document.createElement('style');
  st.id = 'nh3-mine';
  st.textContent = css;
  document.head.appendChild(st);

  // ================================================================== keeping it all current
  let painting = false;
  function paint() {
    if (painting) return;
    painting = true;
    requestAnimationFrame(() => { painting = false; tick(); if (win.on) win.draw(); });
  }
  function tick() {
    user();
    if (!M.uid) return;
    sheetCss();
    covers();
    itemPage();
    latest();
    if (win.on) {
      const m = !!$('[data-abs-modal]');
      if (win.el.classList.contains('p3-hide') !== m) win.el.classList.toggle('p3-hide', m);
      if (win.sheet !== P.small()) win.shut();
    }
  }
  NH3.mine = {
    dnf, setDnf, marksOf, note: (id) => itemOf(id).n || '', rateOf: (id) => itemOf(id).r || 0, anyDnf: () => Object.keys(M.items).some((k) => M.items[k].d),
    openMarks: (tab, ctx) => win.open(tab, ctx), MARKS, ownRate, state: () => M, load, paint,
  };
  NH3.onChange(tick);
  NH3.repaintHooks.push(() => paint());
  const back = () => { if (!document.hidden && M.uid && Date.now() - M.at > 20000) load(); };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('focus', back);
  window.addEventListener('pagehide', () => push(true));
})();
