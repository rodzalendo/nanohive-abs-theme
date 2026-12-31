/* NanoHive ABS 3 - App  v0.9.1  (injected build) */

/* Runs at the end of <body> on ABS 3, after i18n.js and before the feature files
   (panel.js, book.js, library.js, home.js, stats.js). Shared plumbing only:

   - logging in to our endpoints and ABS's API. ABS 3 keeps the login in an
     httpOnly cookie, so instead of a bearer token our calls carry X-NH-Req: 1 and
     the proxy turns the cookie into the bearer (nginx $nh_auth). On a 401 the
     session is refreshed once through ABS 3's /internal-api/refresh and the call
     is retried. Code ported from the ABS 2 theme still sends
     "Authorization: Bearer <NH3.TOKEN>": the fetch wrapper below swaps that
     placeholder for the cookie handoff, so those calls work unchanged.
   - who is logged in (NH3.me), the libraries, the current route
   - React helpers: wait for hydration, read a component's props off a DOM node
   - strings (NH3.T), small UI helpers (toast, modal), settings sync between
     browsers (/_nh/api/prefs, same as ABS 2)

   Everything that touches the page waits for React to finish hydrating:
   changing server-rendered markup before that makes React throw the page away
   and render it again from scratch. */

(function () {
  'use strict';
  if (!window.__NH_V3 || !window.NH3) return;
  var NH3 = window.NH3;

  var NH_VERSION = 'v3.5.0';
  var RELEASES = 'https://github.com/rodzalendo/nanohive-abs-theme/releases';
  NH3.version = NH_VERSION;

  // ABS 3 runs under a base path (ROUTER_BASE_PATH, /audiobookshelf by default)
  // and writes it on <html data-base-path>. ABS's API stays at /api.
  var base = (document.documentElement.getAttribute('data-base-path') || '').replace(/\/+$/, '');
  NH3.base = base;

  // --- login handoff ------------------------------------------------------------
  var refreshing = null;
  function refreshSession() {
    if (!refreshing) {
      refreshing = fetch(base + '/internal-api/refresh', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok; })
        .catch(function () { return false; })
        .then(function (ok) { setTimeout(function () { refreshing = null; }, 5000); return ok; });
    }
    return refreshing;
  }
  NH3.refreshSession = refreshSession;

  NH3.TOKEN = 'nh3-cookie';
  var realFetch = window.fetch.bind(window);
  var mine = function (url) {
    try {
      var u = new URL(url, location.href);
      return u.origin === location.origin && /^\/(?:api\/|_nh\/|audiobookshelf\/api\/)/.test(u.pathname);
    } catch (e) { return false; }
  };
  // Ported ABS 2 code: "Authorization: Bearer nh3-cookie" means "log me in with
  // the cookie". Nothing else is touched, ABS 3's own requests pass straight through.
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!init || !init.headers || !mine(url)) return realFetch(input, init);
    var h = new Headers(init.headers);
    if (h.get('Authorization') !== 'Bearer ' + NH3.TOKEN) return realFetch(input, init);
    h.delete('Authorization');
    h.set('X-NH-Req', '1');
    var opts = {};
    Object.keys(init).forEach(function (k) { opts[k] = init[k]; });
    opts.headers = h;
    opts.credentials = 'same-origin';
    return realFetch(input, opts).then(function (r) {
      if (r.status !== 401) return r;
      return refreshSession().then(function (ok) { return ok ? realFetch(input, opts) : r; });
    });
  };

  // path: '/_nh/...' or '/api/...'
  NH3.api = function (path, opts) {
    opts = opts || {};
    var send = function () {
      var h = new Headers(opts.headers || {});
      h.set('X-NH-Req', '1');
      if (opts.body && typeof opts.body === 'string' && !h.has('Content-Type')) h.set('Content-Type', 'application/json');
      return realFetch(path, { method: opts.method || 'GET', body: opts.body, headers: h, credentials: 'same-origin', signal: opts.signal, cache: opts.cache, keepalive: !!opts.keepalive });
    };
    return send().then(function (r) {
      if (r.status !== 401) return r;
      return refreshSession().then(function (ok) { return ok ? send() : r; });
    });
  };
  NH3.json = function (path, opts) {
    return NH3.api(path, opts).then(function (r) {
      if (!r.ok) throw new Error(path + ' ' + r.status);
      return r.status === 204 ? null : r.json();
    });
  };
  NH3.post = function (path, body, method) {
    return NH3.api(path, { method: method || 'POST', body: JSON.stringify(body || {}) });
  };

  // --- language and strings -------------------------------------------------------
  function cookie(name) {
    var m = new RegExp('(?:^|; )' + name + '=([^;]*)').exec(document.cookie);
    return m ? decodeURIComponent(m[1]) : '';
  }
  NH3.lang = function () {
    return (cookie('userLanguage') || cookie('language') || document.documentElement.lang || navigator.language || 'en');
  };
  NH3.lang2 = function () { return NH3.lang().split('-')[0].toLowerCase(); };
  // The page carries English plus the reader's language (nginx picks the file from
  // the language cookie). Switching language in ABS 3 does not reload the page,
  // so a table we do not have yet is fetched once, and the next tick repaints.
  var langAsked = {};
  function tables() {
    var I = NH3.I18N || (NH3.I18N = { en: {} });
    if (!I.en) I.en = {};
    var l = NH3.lang2();
    if (!I[l] && l !== 'en' && !langAsked[l] && /^[a-z]{2}$/.test(l)) {
      langAsked[l] = 1;
      var sc = document.createElement('script');
      sc.src = '/_nh/v3/i18n/' + l + '.js';
      sc.async = true;
      sc.onload = function () { NH3.schedule(); };
      document.head.appendChild(sc);
    }
    return I;
  }
  NH3.hasLang = function () { var I = tables(); return !!I[NH3.lang2()]; };
  NH3.strings = function () {
    var I = tables(), T = I[NH3.lang2()] || I.en, o = {};
    Object.keys(I.en).forEach(function (k) { o[k] = T[k] !== undefined ? T[k] : I.en[k]; });
    return o;
  };
  // NH3.T('key') or NH3.T('key', { n: 3 }) for "{n}" placeholders.
  NH3.T = function (key, vars) {
    var I = tables(), T = I[NH3.lang2()] || I.en;
    var v = T[key] !== undefined ? T[key] : I.en[key];
    if (v === undefined) return key;
    if (vars && typeof v === 'string') v = v.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
    return v;
  };
  // Plural form out of an ABS 2 style [one, many] pair.
  NH3.word = function (n, forms) {
    if (!Array.isArray(forms)) return forms;
    var l = NH3.lang2();
    if (forms.length >= 3 && /^(pl|ru|uk|be|cs|sk|hr|sl|lt|lv)$/.test(l)) {
      var a = Math.abs(n) % 10, b = Math.abs(n) % 100;
      if (n === 1) return forms[0];
      if (a >= 2 && a <= 4 && !(b >= 12 && b <= 14)) return forms[1];
      return forms[2];
    }
    return n === 1 ? forms[0] : forms[forms.length - 1];
  };

  // --- small helpers ----------------------------------------------------------------
  NH3.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  NH3.el = function (html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  NH3.fmtNum = function (n) { try { return Number(n).toLocaleString(NH3.lang()); } catch (e) { return String(n); } };
  NH3.fmtDur = function (sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? h + 'h ' + (m ? m + 'm' : '') : m + 'm';
  };
  NH3.icon = function (name, cls) { return '<span class="material-symbols' + (cls ? ' ' + cls : '') + '">' + name + '</span>'; };
  NH3.cover = function (itemId, w) { return '/api/items/' + encodeURIComponent(itemId) + '/cover' + (w ? '?width=' + w : ''); };
  NH3.itemUrl = function (libId, itemId) { return base + '/library/' + libId + '/item/' + itemId; };
  // Next's app router lives in a React context: the provider's value is the object
  // with push/replace/prefetch. Found once by walking up from the app bar.
  var routerObj = null;
  NH3.router = function () {
    if (routerObj) return routerObj;
    var start = document.querySelector('header') || document.querySelector('main') || document.body.firstElementChild;
    var f = NH3.fiber(start);
    for (var i = 0; f && i < 400; i++, f = f.return) {
      var v = f.memoizedProps && f.memoizedProps.value;
      if (v && typeof v === 'object' && typeof v.push === 'function' && typeof v.prefetch === 'function' && typeof v.refresh === 'function') { routerObj = v; break; }
    }
    return routerObj;
  };
  // Any React context value above the page, by a test on its shape (the media
  // player's has playItem, the e-reader's openEreader).
  // Walked fresh every time: a provider's value is a new object after each state
  // change, so a cached one would answer with stale settings. Starts deep in the
  // page (the library's own providers sit below the app shell).
  NH3.ctx = function (name, test, from) {
    var start = from || document.querySelector('.page-bg-gradient > div > *') || document.querySelector('.page-bg-gradient') || document.querySelector('header');
    var f = NH3.fiber(start);
    for (var i = 0; f && i < 800; i++, f = f.return) {
      var v = f.memoizedProps && f.memoizedProps.value;
      if (v && typeof v === 'object' && test(v)) return v;
    }
    return null;
  };
  // The library page's own settings (sort, filter, collapse series), read and written
  // the way ABS 3's toolbar does it.
  NH3.libSettings = function () {
    return NH3.ctx('library', function (v) { return typeof v.updateSetting === 'function' && 'orderBy' in v && 'filterBy' in v; });
  };
  // Start a book in ABS 3's own player (same call as its Play button). Needs the
  // full library item; fetched when only an id is given.
  NH3.play = function (itemOrId, startTime) {
    var media = NH3.ctx('media', function (v) { return typeof v.playItem === 'function' && 'playerControls' in v; });
    if (!media) return Promise.resolve(false);
    var getItem = typeof itemOrId === 'string' ? NH3.json('/api/items/' + encodeURIComponent(itemOrId) + '?expanded=1') : Promise.resolve(itemOrId);
    return getItem.then(function (li) {
      if (!li || !li.media) return false;
      var md = li.media.metadata || {};
      var authors = (md.authors || []).map(function (a) { return a.name; }).join(', ') || md.authorName || '';
      var q = { libraryItemId: li.id, libraryId: li.libraryId, episodeId: null, title: md.title || '', subtitle: authors, caption: '', duration: li.media.duration || null, coverPath: li.media.coverPath || null };
      var p = { libraryItem: li, episodeId: null, queueItems: [q] };
      if (typeof startTime === 'number') p.startTime = startTime;
      return Promise.resolve(media.playItem(p)).then(function () { return true; });
    }).catch(function () { return false; });
  };
  // Open a book's e-book in ABS 3's reader.
  NH3.read = function (itemOrId) {
    var er = NH3.ctx('ereader', function (v) { return typeof v.openEreader === 'function'; });
    if (!er) return Promise.resolve(false);
    var getItem = typeof itemOrId === 'string' ? NH3.json('/api/items/' + encodeURIComponent(itemOrId) + '?expanded=1') : Promise.resolve(itemOrId);
    return getItem.then(function (li) {
      var ef = li && li.media && li.media.ebookFile;
      if (!ef) return false;
      er.openEreader({ libraryItemId: li.id, title: (li.media.metadata || {}).title || '', ebookFormat: ef.ebookFormat, epubsAllowScriptedContent: false });
      return true;
    }).catch(function () { return false; });
  };

  // ABS 2 paths (what the ported features still say) to the ABS 3 ones.
  NH3.v3path = function (p) {
    p = String(p || '');
    if (p.indexOf(base + '/') === 0) p = p.slice(base.length);
    var lib = NH3.libId();
    var m;
    if ((m = /^\/item\/([^/?#]+)(.*)$/.exec(p))) return '/library/' + lib + '/item/' + m[1] + m[2];
    if ((m = /^\/author\/([^/?#]+)(.*)$/.exec(p))) return '/library/' + lib + '/authors/' + m[1] + m[2];
    if ((m = /^\/collection\/([^/?#]+)(.*)$/.exec(p))) return '/library/' + lib + '/collection/' + m[1] + m[2];
    if ((m = /^\/library\/([^/]+)\/bookshelf\/(series|collections|authors|playlists)(.*)$/.exec(p))) return '/library/' + m[1] + '/' + m[2] + m[3];
    if ((m = /^\/library\/([^/]+)\/bookshelf(\?.*)?$/.exec(p))) return '/library/' + m[1] + '/items' + (m[2] || '');
    if ((m = /^\/library\/([^/]+)\/authors(.*)$/.exec(p))) return '/library/' + m[1] + '/authors' + m[2];
    if (/^\/config\/stats/.test(p)) return '/account/stats';
    if ((m = /^\/config\/(.*)$/.exec(p))) return '/settings/' + m[1];
    if (/^\/config\/?$/.test(p)) return '/settings';
    return p;
  };
  NH3.go = function (href) {
    var p = String(href || '');
    try { var u = new URL(p, location.href); if (u.origin === location.origin) p = u.pathname + u.search + u.hash; else { location.assign(p); return; } } catch (e) {}
    p = NH3.v3path(p);
    var r = NH3.router();
    if (r) { try { r.push(p); return; } catch (e) {} }
    location.assign(base + p);
  };

  var toastHost = null;
  NH3.toast = function (msg, kind) {
    if (!toastHost) { toastHost = document.createElement('div'); toastHost.id = 'nh3-toasts'; document.body.appendChild(toastHost); }
    var t = document.createElement('div');
    t.className = 'nh3-toast' + (kind ? ' nh3-toast-' + kind : '');
    t.textContent = msg;
    toastHost.appendChild(t);
    setTimeout(function () { t.classList.add('nh3-toast-out'); }, 3200);
    setTimeout(function () { t.remove(); }, 3700);
  };

  // A centred dialog in our style. Returns { el, body, close }.
  NH3.modal = function (opts) {
    opts = opts || {};
    var m = document.createElement('div');
    m.className = 'nh3-modal' + (opts.cls ? ' ' + opts.cls : '');
    m.innerHTML = '<div class="nh3-modal-back"></div><div class="nh3-modal-box" role="dialog" aria-modal="true">' +
      '<div class="nh3-modal-head"><h2>' + NH3.esc(opts.title || '') + '</h2><button type="button" class="nh3-modal-x" aria-label="Close">' + NH3.icon('close') + '</button></div>' +
      '<div class="nh3-modal-body"></div></div>';
    document.body.appendChild(m);
    var close = function () {
      m.remove();
      document.removeEventListener('keydown', onKey, true);
      if (opts.onClose) try { opts.onClose(); } catch (e) {}
    };
    var onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    m.querySelector('.nh3-modal-back').addEventListener('click', close);
    m.querySelector('.nh3-modal-x').addEventListener('click', close);
    var body = m.querySelector('.nh3-modal-body');
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);
    return { el: m, body: body, close: close };
  };

  // --- who is logged in ---------------------------------------------------------------
  var meP = null, meAt = 0;
  NH3.user = null;
  NH3.me = function (fresh) {
    if (!meP || fresh || Date.now() - meAt > 60000) {
      meAt = Date.now();
      meP = NH3.json('/api/me').then(function (u) { NH3.user = u; return u; }).catch(function () { meP = null; return null; });
    }
    return meP;
  };
  NH3.isAdmin = function () { var u = NH3.user; return !!(u && (u.type === 'admin' || u.type === 'root')); };
  NH3.progressFor = function (itemId) {
    var mp = (NH3.user && NH3.user.mediaProgress) || [];
    for (var i = 0; i < mp.length; i++) if (mp[i].libraryItemId === itemId && !mp[i].episodeId) return mp[i];
    return null;
  };

  var libsP = null;
  NH3.libraries = function () {
    if (!libsP) libsP = NH3.json('/api/libraries').then(function (j) { return (j && j.libraries) || []; }).catch(function () { libsP = null; return []; });
    return libsP;
  };

  // --- where we are -----------------------------------------------------------------------
  // /library/<lib>[/<entity>[/<id>]] under the base path.
  NH3.route = function () {
    var p = location.pathname.slice(base.length) || '/';
    var r = { path: p, name: 'other', libId: '', id: '' };
    var m = /^\/library\/([^/]+)(?:\/([^/]+)(?:\/([^/]+))?)?\/?$/.exec(p);
    if (m) {
      r.libId = m[1];
      if (!m[2]) r.name = 'home';
      else if (m[2] === 'item' && m[3]) { r.name = 'item'; r.id = m[3]; }
      else if (m[2] === 'series' && m[3]) { r.name = 'series-page'; r.id = m[3]; }
      else if (m[2] === 'authors' && m[3]) { r.name = 'author'; r.id = m[3]; }
      else if (m[2] === 'collection' && m[3]) { r.name = 'collection'; r.id = m[3]; }
      else if (!m[3]) r.name = m[2]; // items, series, collections, authors, narrators, stats, playlists, search
    } else if (/^\/account\/stats\/?$/.test(p)) r.name = 'account-stats';
    else if (/^\/account\/?$/.test(p)) r.name = 'account';
    else if (/^\/settings(\/|$)/.test(p)) { r.name = 'settings'; r.sub = p.replace(/^\/settings\/?/, ''); }
    else if (/^\/login/.test(p)) r.name = 'login';
    if (r.libId) { try { localStorage.setItem('nh3-lastLib', r.libId); } catch (e) {} }
    return r;
  };
  NH3.libId = function () {
    var r = NH3.route();
    if (r.libId) return r.libId;
    try { return localStorage.getItem('nh3-lastLib') || ''; } catch (e) { return ''; }
  };

  // --- React helpers -----------------------------------------------------------------------------
  NH3.fiber = function (el) {
    if (!el) return null;
    for (var k in el) if (k.indexOf('__reactFiber$') === 0) return el[k];
    return null;
  };
  // Walk up from a DOM node's fiber until test(props) says yes. Returns the props.
  NH3.propsUp = function (el, test, hops) {
    var f = NH3.fiber(el), n = 0;
    hops = hops || 12;
    while (f && n++ < hops) {
      var p = f.memoizedProps;
      if (p && typeof p === 'object') { try { if (test(p)) return p; } catch (e) {} }
      f = f.return;
    }
    return null;
  };
  // The library item a card (or any node inside it) belongs to.
  NH3.itemOf = function (el) {
    var p = NH3.propsUp(el, function (p) { return p.libraryItem && p.libraryItem.id; }, 14);
    return p ? p.libraryItem : null;
  };

  // ABS 3 streams the page and hydrates it piece by piece (Suspense). Touching a
  // piece React has not taken over yet makes it throw that piece away and draw it
  // again (React error 418). Ready = the top bar, the side menu and the page's
  // landmarks all carry React's fiber. Our own elements never do, so they are skipped.
  NH3.pageHydrated = function () {
    var pg = document.querySelector('.page-bg-gradient');
    if (!pg) return true;
    if (!NH3.fiber(pg)) return false;
    var marks = pg.querySelectorAll('h1, h2, .box-shadow-toolbar, .box-shadow-book, .listening-heatmap-cell, button.bg-success');
    for (var i = 0; i < marks.length; i++) {
      if (marks[i].closest('[id^="nh-"], [id^="nh3-"], [class*="nh-"], .nh3-our')) continue;
      if (!NH3.fiber(marks[i])) return false;
    }
    return true;
  };
  function hydrated() {
    var el = document.querySelector('nav a[href], form input, header');
    if (!NH3.fiber(el)) return false;
    var side = document.querySelector('.box-shadow-side');
    if (side && !NH3.fiber(side)) return false;
    return NH3.pageHydrated();
  }
  function whenHydrated(cb) {
    if (hydrated()) return cb();
    var tries = 0;
    var iv = setInterval(function () {
      if (hydrated() || ++tries > 200) { clearInterval(iv); cb(); }
    }, 50);
  }

  // --- route changes ----------------------------------------------------------------------------------
  var routeCbs = [];
  NH3.onRoute = function (cb) { routeCbs.push(cb); };
  function fireRoute() { routeCbs.forEach(function (cb) { try { cb(location.pathname); } catch (e) { if (window.console) console.warn('[NanoHive]', e); } }); }
  ['pushState', 'replaceState'].forEach(function (m) {
    var orig = history[m];
    history[m] = function () {
      var before = location.pathname + location.search;
      var ret = orig.apply(this, arguments);
      if (location.pathname + location.search !== before) setTimeout(fireRoute, 0);
      return ret;
    };
  });
  window.addEventListener('popstate', function () { setTimeout(fireRoute, 0); });

  // --- one shared observer, batched ----------------------------------------------------------
  var tasks = [];
  NH3.onChange = function (fn) { tasks.push(fn); };
  // started: nothing runs before React has taken the page over (see start below),
  // a timer or a late fetch calling schedule() early must not touch the DOM
  var queued = false, running = false, started = false;
  // Safety net: changes a pass makes itself may ask for 3 more passes in a row,
  // then only the heartbeat goes on. A write that forgets to compare first can
  // no longer keep the page (and the CPU) busy forever.
  var obs = null, ownRow = 0;
  function runTasks() {
    queued = false;
    if (!started) return;
    running = true;
    tasks.forEach(function (fn) { try { fn(); } catch (e) { if (window.console) console.warn('[NanoHive]', e); } });
    running = false;
    if (obs && obs.takeRecords().length && ownRow < 3) { ownRow++; schedule(); }
  }
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(runTasks);
  }
  NH3.schedule = schedule;

  // --- who is logged in, again -------------------------------------------------------------------
  // The proxy writes the user id into every page, but ABS 3 logs in (and out)
  // without loading a new page, so the id can be stale.
  function syncUser() {
    if (/\/login\/?$/.test(location.pathname)) { if (NH3.uid) NH3.repaint(''); NH3.user = null; meP = null; return; }
    if (NH3.uid) { prefsPull(); return; }
    fetch('/_nh/uid', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.id && j.id !== NH3.uid) { NH3.repaint(j.id); NH3.me(true); prefsPull(); } })
      .catch(function () {});
  }

  // --- settings that follow a user between browsers (same as ABS 2, #12) ----------------
  var prefs = { dead: false, pulledFor: null, timer: 0 };
  function localTs() { try { return parseInt(localStorage.getItem('nh-settings-ts:' + NH3.uid), 10) || 0; } catch (e) { return 0; } }
  function prefsPush(diff) {
    if (prefs.dead || !NH3.uid) return;
    clearTimeout(prefs.timer);
    prefs.sentAt = Date.now();
    prefs.next = { diff: diff, uid: NH3.uid };
    prefs.timer = setTimeout(prefsSend, 800);
  }
  function prefsSend(leaving) {
    var n = prefs.next, ts = Date.now();
    clearTimeout(prefs.timer);
    prefs.next = null;
    if (!n || n.uid !== NH3.uid) return;
    var body = JSON.stringify({ settings: n.diff, ts: ts });
    // keepalive outlives the page, but browsers only take 64 KB of it
    NH3.api('/_nh/api/prefs', { method: 'POST', body: body, keepalive: leaving === true && body.length < 60000 }).then(function (r) {
      if (r.status === 404) prefs.dead = true;
      else if (r.ok) { try { localStorage.setItem('nh-settings-ts:' + n.uid, String(ts)); } catch (e) {} }
    }).catch(function () {});
  }
  // a phone may drop the page as soon as it is out of sight: what was just changed goes out now
  function prefsLeave() { if (prefs.next) prefsSend(true); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) prefsLeave(); });
  window.addEventListener('pagehide', prefsLeave);
  NH3.saveHooks.push(function (diff) { prefsPush(diff); });
  function prefsPull(again) {
    if (prefs.dead || !NH3.uid || (prefs.pulledFor === NH3.uid && !again)) return;
    prefs.pulledFor = NH3.uid;
    prefs.at = Date.now();
    var uid = NH3.uid;
    NH3.api('/_nh/api/prefs').then(function (r) {
      if (r.status === 404) { prefs.dead = true; return null; }
      return r.ok ? r.json() : null;
    }).then(function (j) {
      if (!j || uid !== NH3.uid) return;
      var srvTs = Number(j.ts) || 0;
      var raw = null;
      try { raw = localStorage.getItem(NH3.settingsKey); } catch (e) {}
      if (!srvTs || !j.settings) { if (raw) prefsPush(JSON.parse(raw)); return; }
      if (srvTs <= localTs()) { modeStart(); return; }
      NH3.adopt(j.settings, srvTs);
      modeStart();
    }).catch(function () { prefs.pulledFor = null; });
  }
  // Coming back to a tab picks up what was changed on another device in the meantime. Not
  // while the settings are open here, and at most every 15 seconds.
  function prefsBack() {
    if (document.hidden || !NH3.uid || prefs.timer && Date.now() - prefs.sentAt < 2000) return;
    if (Date.now() - (prefs.at || 0) < 15000 || document.querySelector('#nh-settings-panel, #nh3-reader')) return;
    prefsPull(true);
  }
  document.addEventListener('visibilitychange', prefsBack);
  window.addEventListener('focus', prefsBack);

  // Light, dark or black is ABS's own setting, kept in a cookie per browser. It travels with
  // the rest: a change made here is saved, a change made elsewhere is applied here.
  var mode = { cur: '', busy: false, on: false };
  function modeNow() { var m = /\btheme-(light|dark|black)\b/.exec(document.documentElement.className); return m ? m[1] : ''; }
  function modeStart() {
    var want = NH3.settings.themeMode, now = modeNow();
    mode.cur = now; mode.on = true;
    if (!now || want === now) return;
    if (!want) { if (now !== 'dark') NH3.save({ themeMode: now }); return; }
    if (['light', 'dark', 'black'].indexOf(want) < 0) return;
    mode.busy = true;
    fetch(base + '/internal-api/set-theme', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme: want }) })
      .then(function (r) {
        if (!r.ok) return;
        mode.cur = want;
        document.documentElement.classList.remove('theme-light', 'theme-dark', 'theme-black');
        document.documentElement.classList.add('theme-' + want);
        var rt = NH3.router(); if (rt && rt.refresh) { try { rt.refresh(); } catch (e) {} }
      }).catch(function () {}).then(function () { mode.busy = false; });
  }
  // the switch in the top bar and in the settings
  NH3.setMode = function (m) {
    NH3.save({ themeMode: m });
    modeStart();
  };
  new MutationObserver(function () {
    var now = modeNow();
    NH3.tint();
    if (NH3.ready && !document.documentElement.classList.contains('nh3-ready')) { document.documentElement.classList.add('nh3-ready'); NH3.repaint(); schedule(); }
    if (!mode.on || mode.busy || !now || now === mode.cur || !NH3.uid) return;
    mode.cur = now;
    NH3.save({ themeMode: now });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // --- logo and app name -------------------------------------------------------------------------
  // true / false once known, undefined while the check runs (brand() runs again after it)
  var maskable = {};
  function logoMaskable(url) {
    if (!url || /^data:|^\//.test(url) || url.indexOf(location.origin + '/') === 0) return true;
    if (url in maskable) return maskable[url];
    maskable[url] = undefined;
    var probe = new Image();
    probe.crossOrigin = 'anonymous';
    probe.onload = function () { maskable[url] = true; schedule(); };
    probe.onerror = function () {
      maskable[url] = false;
      try { console.warn('NanoHive: this logo\'s host does not allow coloring it, showing it as it is: ' + url); } catch (e) {}
      schedule();
    };
    probe.src = url;
    return undefined;
  }
  function brand() {
    var a = document.querySelector('header.box-shadow-appbar a[aria-label][href]');
    if (a) brandIn(a);
    // the phone menu drawer repeats the logo and name, in a plain div
    var d = document.querySelector('.box-shadow-side.fixed.z-70 > div:first-child > div:has(> img)');
    if (d) { d.classList.add('nh3-drawer-brand'); brandIn(d); }
    // the login page has them once more, and iPhones read the name for the home screen from the page
    var l = document.querySelector('.page-bg-gradient > div.absolute.h-16');
    if (l && l.querySelector(':scope > img')) brandIn(l);
    var ap = NH3.settings.appName && document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (ap && ap.getAttribute('content') !== NH3.settings.appName) ap.setAttribute('content', NH3.settings.appName);
  }
  function brandIn(a) {
    var s = NH3.settings;
    var img = a.querySelector('img');
    var span = a.querySelector('span.text-xl, p.text-xl');
    if (img) {
      if (!img.dataset.nhStock) img.dataset.nhStock = img.getAttribute('src') || '';
      var want = s.logoUrl || img.dataset.nhStock;
      if (img.getAttribute('src') !== want) img.setAttribute('src', want);
      // Colorized: the image itself paints the accent through its own shape (its pixels pushed
      // out of view), so the tint always has exactly the logo's box. A picture from a host
      // that does not allow this (no CORS) would mask to nothing, so that one stays plain.
      var tint = !!s.colorizeLogo && logoMaskable(want) === true;
      img.classList.toggle('nh3-logo-tinted', tint);
      if (tint) img.style.setProperty('--nh3-logo', 'url("' + want.replace(/"/g, '%22') + '")');
      else img.style.removeProperty('--nh3-logo');
    }
    if (span) {
      if (!span.dataset.nhStock) span.dataset.nhStock = span.textContent;
      var name = s.appName || span.dataset.nhStock;
      if (span.textContent !== name) span.textContent = name;
    }
  }
  NH3.onChange(brand);
  NH3.repaintHooks.push(function () { schedule(); });

  // --- icon sets ---------------------------------------------------------------------------------
  // The set's font (core.js) answers to Material's own names. A name it does not have would
  // draw nothing, so those elements are marked and keep ABS's font. Filled play, pause and
  // star icons take the solid drawing in every set.
  var ICONS = {};
  ('account_balance add add_row_below arrow_back arrow_back_ios_new arrow_downward arrow_drop_down arrow_drop_up arrow_forward arrow_forward_ios arrow_left arrow_right arrow_upward audio_file auto_awesome auto_fix_high auto_stories badge bar_chart bedtime block bolt book beenhere bookmark bookmark_add bookmark_border bookmarks business calendar_today cancel cast castle category check check_circle chevron_left chevron_right child_care clear close collections_bookmark content_copy create_new_folder database dark_mode delete description devices done download download_done drag_handle edit edit_note equalizer error error_outline event expand_less expand_more explicit favorite filter filter_alt filter_list first_page flag folder folder_off format_bold format_italic format_list_bulleted format_list_numbered format_quote format_size format_strikethrough fullscreen genres group groups headphones help help_outline hide_image history home image info insert_drive_file keyboard_arrow_down label last_page layers leaderboard light_mode library_add library_books library_music link list local_library local_movies local_play local_police login logout medical_services menu menu_book message mic military_tech monitoring more more_vert newsstand notifications palette pause pending person person_add photo_camera play_arrow play_circle playlist_add playlist_add_check playlist_play podcasts priority_high progress_activity psychology public queue_music radio radio_button_checked radio_button_unchecked record_voice_over redo refresh remove reorder replay restaurant rocket_launch rss_feed save schedule science search self_improvement send settings settings_backup_restore share show_chart smart_toy snooze sort sports_esports stacks star stop swap_vert sync theater_comedy toc travel_explore trending_up tune undo unfold_more upload view_list view_module visibility visibility_off volume_down volume_off volume_up warning watch_later zoom_in zoom_out done_all emoji_events verified heart_broken hourglass_empty do_not_disturb_on thumb_down link_off speed').split(' ').forEach(function (n) { ICONS[n] = 1; });
  var SOLID = { play_arrow: 1, pause: 1, star: 1, stop: 1, bookmark: 1, favorite: 1, folder: 1 };
  function iconSet() {
    var on = NH3.settings.iconSet && NH3.settings.iconSet !== 'classic';
    if (document.documentElement.classList.contains('nh3-icons') !== !!on) document.documentElement.classList.toggle('nh3-icons', !!on);
    if (!on) return;
    var els = document.querySelectorAll('.material-symbols');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], n = el.textContent.trim();
      if (el.__nhi === n) continue;
      el.__nhi = n;
      el.classList.toggle('nhi-x', /^[a-z]/i.test(n) && !ICONS[n.toLowerCase()]);
      el.classList.toggle('nhi-s', !!SOLID[n] && (el.classList.contains('fill') || n === 'play_arrow'));
    }
  }
  NH3.onChange(iconSet);

  // --- version footer ----------------------------------------------------------------------------
  function versionFooter() {
    var rail = document.querySelector('.box-shadow-side');
    if (!rail) return;
    var nav = rail.querySelector('nav');
    var foot = nav && nav.nextElementSibling;
    if (foot && foot.id === 'nh3-dr') foot = foot.nextElementSibling; // our own rows in the phone menu (phone.js)
    if (!foot || foot.querySelector('.nh3-vf')) return;
    var a = document.createElement('a');
    a.className = 'nh3-vf';
    a.href = RELEASES;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    // two short lines: the rail is only 80px wide
    ['NanoHive', NH_VERSION].forEach(function (t) { var sp = document.createElement('span'); sp.textContent = t; a.appendChild(sp); });
    var v = window.NH_CONFIG && window.NH_CONFIG.themeVersion;
    if (v) a.title = 'NanoHive theme build: ' + v;
    foot.appendChild(a);
  }
  NH3.onChange(versionFooter);

  // --- shared UI styles (toasts, dialogs, our cards) -----------------------------------------------
  var css = [
    '#nh3-toasts{position:fixed;bottom:110px;left:50%;transform:translateX(-50%);z-index:2000;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;}',
    '.nh3-toast{background:var(--nh-raised,#222);color:var(--tc-foreground,#eee);border:1px solid var(--nh-hairline-lit,rgba(255,255,255,.14));border-radius:12px;padding:10px 16px;font-size:.9rem;box-shadow:0 10px 30px rgba(0,0,0,.45);transition:opacity .4s, transform .4s;}',
    '.nh3-toast-ok{border-color:rgba(var(--nh-amber-rgb),.5);}',
    '.nh3-toast-err{border-color:rgba(220,80,80,.6);}',
    '.nh3-toast-out{opacity:0;transform:translateY(8px);}',
    '.nh3-modal{position:fixed;inset:0;z-index:1500;display:flex;align-items:center;justify-content:center;padding:16px;}',
    '.nh3-modal-back{position:absolute;inset:0;background:rgba(0,0,0,.6);backdrop-filter:blur(3px);}',
    '.nh3-modal-box{position:relative;width:min(560px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;background:var(--tc-background,#181512);color:var(--tc-foreground,#eee);border:1px solid var(--nh-hairline-lit,rgba(255,255,255,.14));border-radius:18px;box-shadow:0 24px 70px rgba(0,0,0,.6);}',
    '.nh3-modal.nh3-wide .nh3-modal-box{width:min(1180px,100%);}',
    '.nh3-modal-head{display:flex;align-items:center;gap:12px;padding:16px 18px 8px 22px;}',
    '.nh3-modal-head h2{flex:1;margin:0;font-family:var(--nh-serif);font-size:1.3rem;font-weight:500;}',
    '.nh3-modal-x{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--tc-foreground-muted);}',
    '.nh3-modal-x:hover{background:rgba(255,255,255,.08);color:var(--tc-foreground);}',
    '.nh3-modal-body{padding:6px 22px 22px;overflow:auto;}',
    '.nh3-btn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border-radius:10px;font-weight:600;font-size:.9rem;background:var(--nh-amber);color:var(--nh-amber-ink);border:0;cursor:pointer;}',
    '.nh3-btn:hover{background:var(--nh-amber-hover);}',
    '.nh3-btn:disabled{opacity:.5;cursor:default;}',
    '.nh3-btn-ghost{background:transparent;color:var(--tc-foreground);border:1px solid var(--nh-hairline-lit,rgba(255,255,255,.14));}',
    '.nh3-btn-ghost:hover{background:rgba(255,255,255,.06);}',
    ':root.theme-light .nh3-btn-ghost{border-color:rgba(0,0,0,.18);}',
    ':root.theme-light .nh3-modal-box{border-color:rgba(0,0,0,.12);}',
    '.nh3-muted{color:var(--tc-foreground-subdued);}',
    // a custom logo is rarely square: show all of it instead of ABS's crop to fill the box
    ':is(header.box-shadow-appbar a[aria-label][href], .nh3-drawer-brand) img{object-fit:contain;}',
    // colorized logo: accent through the logo's own shape, at the image's own size (see brand)
    ':is(header.box-shadow-appbar, .nh3-drawer-brand) img.nh3-logo-tinted{object-position:-99999px 0;background:var(--nh-amber);-webkit-mask:var(--nh3-logo) center/contain no-repeat content-box;mask:var(--nh3-logo) center/contain no-repeat content-box;}',
    // the app name in the chosen main font, like ABS 2
    ':is(header.box-shadow-appbar a[aria-label][href], .nh3-drawer-brand) > span.text-xl{font-family:var(--nh-serif);font-weight:500;letter-spacing:-0.01em;}',
    'header.box-shadow-appbar a[aria-label][href] > span.text-xl:hover{text-decoration:none;}'
  ].join('');
  var st = document.createElement('style');
  st.id = 'nh3-app';
  st.textContent = css;
  document.head.appendChild(st);

  // --- light theme -----------------------------------------------------------------------------------
  // ABS 3 has a light theme, but most of our widget styles come from the dark-only ABS 2 theme
  // and carry fixed cream text, white tints and dark panels. On light pages this builds one
  // extra sheet out of our own sheets: light text turns into dark ink at the same level
  // (title, body, muted), coloured text gets a deeper shade, white tints turn into black ones,
  // dark panels turn light. Each rule keeps its selector behind :root.theme-light, so it only
  // counts on light pages and always beats the rule it fixes. The hero banner is a dark
  // picture on purpose (core.js keeps it dark), so its rules are left alone.
  var LIGHT_SKIP = /nh-hero-(banner|slide|bg|x\b|title|author|tags|desc|prog|play|read|cover)|#nh-hero-track|nh-sc-tile|theme-(light|dark|black)/;
  var LIGHT_TEXT = ['color', '-webkit-text-fill-color', 'fill', 'stroke', 'caret-color'];
  var LIGHT_LINES = ['border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'outline-color', 'column-rule-color', 'text-decoration-color'];
  var INK = [[31, 26, 20], [59, 52, 44], [107, 98, 88]];
  var lightCache = new Map(); // style element -> [text it had, css made from it]
  function lColor(v) {
    v = String(v || '').trim().toLowerCase();
    if (v === 'white') return { r: 255, g: 255, b: 255, a: 1 };
    if (v === 'black') return { r: 0, g: 0, b: 0, a: 1 };
    var h = /^#([0-9a-f]{3,8})$/.exec(v);
    if (h) {
      var x = h[1];
      if (x.length < 6) x = x.split('').map(function (c) { return c + c; }).join('');
      return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16), a: x.length === 8 ? parseInt(x.slice(6, 8), 16) / 255 : 1 };
    }
    var m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(v);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : (m[5] ? +m[4] / 100 : +m[4]) };
  }
  function lLum(c) {
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function lRgba(r, g, b, a) { a = Math.max(0, Math.min(1, a)); return a >= 1 ? 'rgb(' + r + ', ' + g + ', ' + b + ')' : 'rgba(' + r + ', ' + g + ', ' + b + ', ' + (+a.toFixed(3)) + ')'; }
  function lWithAlpha(cssVar, a) { return a >= 1 ? cssVar : 'color-mix(in srgb, ' + cssVar + ' ' + Math.round(a * 100) + '%, transparent)'; }
  // the accent (ours by default, or the one the user picked)
  function lAccent(c, acc) {
    var near = function (o) { return Math.abs(c.r - o.r) + Math.abs(c.g - o.g) + Math.abs(c.b - o.b) < 14; };
    return near({ r: 224, g: 194, b: 122 }) || (acc && near(acc));
  }
  // null: leave it. Otherwise the light value.
  function lText(c, acc, star) {
    var L = lLum(c), sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    var a = c.a >= 1 ? 1 : Math.min(1, c.a * 1.25);
    if (sat >= 45) {
      if (L < 0.22) return null;
      if (lAccent(c, acc)) return lWithAlpha(star ? 'var(--nh-amber-star)' : 'var(--nh-amber-text)', a);
      return lWithAlpha('color-mix(in srgb, ' + lRgba(c.r, c.g, c.b, 1) + ' 55%, #000)', a);
    }
    var i = L >= 0.72 ? 0 : L >= 0.45 ? 1 : L >= 0.18 ? 2 : -1;
    if (i < 0) return null;
    return lRgba(INK[i][0], INK[i][1], INK[i][2], a);
  }
  // keep: dark scrims and badges (black at 45% or more) stay dark, and their text stays light
  function lBack(c) {
    var L = lLum(c), sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    if (sat < 45 && L >= 0.6) return c.a < 0.5 ? lRgba(0, 0, 0, c.a * 0.7) : null;
    if (L < 0.06) {
      if (c.r + c.g + c.b < 12) return c.a < 0.45 ? lRgba(0, 0, 0, c.a * 0.35) : 'keep';
      return c.a >= 0.9 ? 'var(--nh-raised)' : lRgba(255, 255, 255, c.a);
    }
    return null;
  }
  function lLine(c) {
    var L = lLum(c), sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    if (sat < 45 && L >= 0.6 && c.a < 0.6) return lRgba(0, 0, 0, Math.min(1, c.a * 1.2));
    return null;
  }
  var COLOR_IN = /rgba?\([^)]*\)|#[0-9a-f]{3,8}\b|\bwhite\b/gi;
  function lGradient(v) {
    var changed = false;
    var out = v.replace(COLOR_IN, function (t) {
      var c = lColor(t); if (!c) return t;
      var b = lBack(c);
      if (!b || b === 'keep') return t;
      changed = true; return b === 'var(--nh-raised)' ? 'rgb(255, 255, 255)' : b;
    });
    return changed ? out : null;
  }
  function lSplit(sel) {
    var out = [], depth = 0, cur = '';
    for (var i = 0; i < sel.length; i++) {
      var ch = sel[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && !depth) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function lPrefix(sel) {
    if (/^html\b/i.test(sel)) return sel.replace(/^html/i, 'html.theme-light');
    if (/^:root\b/.test(sel)) return sel.replace(/^:root/, ':root.theme-light');
    return ':root.theme-light ' + sel;
  }
  function lRule(rule, acc) {
    var sels = lSplit(rule.selectorText || '').filter(function (x) { return !LIGHT_SKIP.test(x); });
    if (!sels.length) return '';
    var s = rule.style, decl = [];
    var bg = s.getPropertyValue('background-color'), bgKeep = false;
    var pr = function (p) { return s.getPropertyPriority(p) ? ' !important' : ''; };
    if (bg && bg.indexOf('var(') < 0) {
      var bc = lColor(bg), bv = bc && lBack(bc);
      if (bv === 'keep') bgKeep = true; else if (bv) decl.push('background-color:' + bv + pr('background-color'));
    }
    var bi = s.getPropertyValue('background-image');
    if (bi && bi.indexOf('gradient') >= 0 && bi.indexOf('var(') < 0) {
      if (/rgba\(\s*0[\s,]+0[\s,]+0[\s,]+0?\.[4-9]/.test(bi)) bgKeep = true;
      var gv = lGradient(bi); if (gv) decl.push('background-image:' + gv + pr('background-image'));
    }
    var star = /star|rt-fill|nh-cr-stars/.test(rule.selectorText);
    var inked = false;
    if (!bgKeep) {
      LIGHT_TEXT.forEach(function (p) {
        var v = s.getPropertyValue(p); if (!v) return;
        // the accent as text: its deeper light-page shade (other variables already switch)
        if (/^var\(\s*--nh-amber\s*[,)]/.test(v.trim())) { decl.push(p + ':' + (star ? 'var(--nh-amber-star)' : 'var(--nh-amber-text)') + pr(p)); return; }
        if (v.indexOf('var(') >= 0) return;
        var c = lColor(v), t = c && lText(c, acc, star);
        if (t) { decl.push(p + ':' + t + pr(p)); inked = true; }
      });
    }
    LIGHT_LINES.forEach(function (p) {
      var v = s.getPropertyValue(p); if (!v || v.indexOf('var(') >= 0) return;
      var c = lColor(v), t = c && lLine(c);
      if (t) decl.push(p + ':' + t + pr(p));
    });
    // a dark glow under text that is dark now only smudges it
    if (inked && s.getPropertyValue('text-shadow') && s.getPropertyValue('text-shadow') !== 'none') decl.push('text-shadow:none' + pr('text-shadow'));
    if (!decl.length) return '';
    return sels.map(lPrefix).join(',') + '{' + decl.join(';') + '}';
  }
  function lRules(list, acc) {
    var out = '';
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      try {
        if (r.type === 1) out += lRule(r, acc);
        else if (r.cssRules && (r.type === 4 || r.type === 12)) {
          var inner = lRules(r.cssRules, acc);
          if (inner) out += (r.type === 4 ? '@media ' + r.media.mediaText : '@supports ' + r.conditionText) + '{' + inner + '}';
        }
      } catch (e) { /* one odd rule never stops the rest */ }
    }
    return out;
  }
  function lightPass() {
    if (!document.documentElement.classList.contains('theme-light')) return;
    var acc = lColor('rgb(' + (getComputedStyle(document.documentElement).getPropertyValue('--nh-amber-rgb') || '224, 194, 122').trim() + ')');
    var sheets = document.querySelectorAll('style[id^="nh"]');
    var dirty = false, seen = new Set();
    for (var i = 0; i < sheets.length; i++) {
      var el = sheets[i];
      if (el.id === 'nh3-light' || !el.sheet) continue;
      seen.add(el);
      var txt = el.textContent, had = lightCache.get(el);
      if (had && had[0] === txt) continue;
      var made = '';
      try { made = lRules(el.sheet.cssRules, acc); } catch (e) { made = ''; }
      lightCache.set(el, [txt, made]); dirty = true;
    }
    lightCache.forEach(function (v, k) { if (!seen.has(k)) { lightCache.delete(k); dirty = true; } });
    if (!dirty && document.getElementById('nh3-light')) return;
    var out = document.getElementById('nh3-light');
    if (!out) { out = document.createElement('style'); out.id = 'nh3-light'; }
    var all = ''; lightCache.forEach(function (v) { all += v[1]; });
    out.textContent = all;
    // last in <head>, so on equal footing it still wins
    if (out.parentNode !== document.head || out !== document.head.lastElementChild) document.head.appendChild(out);
  }
  NH3.lightPass = lightPass;
  lightPass();
  NH3.onChange(lightPass);
  // switching the ABS theme only changes the class on <html>
  new MutationObserver(lightPass).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // --- three dots menus: the way into a submenu (#46) ---
  // ABS closes a submenu the moment the mouse leaves its row, so a diagonal move
  // over the next row loses it. While the mouse is heading for the submenu, the
  // menu does not get to see that it left. Turning away or stopping for 0.3 s ends
  // that, and the menu then hears about the move after all.
  (function () {
    var hold = null, replay = false, trail = [];
    function subOf(row) {
      var s = row && row.nextElementSibling;
      return s && s.tagName === 'DIV' && s.classList.contains('absolute') && s.classList.contains('shadow-lg') ? s : null;
    }
    // inside the triangle from where the mouse came from to the submenu's near edge
    function heading(a, x, y, sub) {
      var r = sub.getBoundingClientRect(), right = r.left + r.width / 2 > a.x, edge = right ? r.left : r.right;
      var way = Math.abs(edge - a.x), gone = right ? x - a.x : a.x - x;
      if (gone <= 0 || !way) return false;
      var k = Math.min(1, gone / way);
      return y >= a.y + (r.top - 12 - a.y) * k - 2 && y <= a.y + (r.bottom + 12 - a.y) * k + 2;
    }
    function tell(el, type, to) {
      el.dispatchEvent(new MouseEvent(type, { bubbles: type !== 'mouseleave', cancelable: true, view: window, relatedTarget: to || null, clientX: trail.length ? trail[trail.length - 1].x : 0, clientY: trail.length ? trail[trail.length - 1].y : 0 }));
    }
    function release(to, over) {
      var h = hold;
      if (!h) return;
      hold = null; clearTimeout(h.timer);
      if (!h.row.isConnected) return;
      replay = true;
      try {
        tell(h.row, 'mouseout', to); tell(h.row, 'mouseleave', to);
        if (over && to) tell(to, 'mouseover', h.row);
      } finally { replay = false; }
    }
    function giveUp() {
      var p = trail[trail.length - 1], el = p && document.elementFromPoint(p.x, p.y);
      if (hold && el && hold.row.contains(el)) { clearTimeout(hold.timer); hold = null; return; } // back on the row
      release(el, true);
    }
    function arm() { clearTimeout(hold.timer); hold.timer = setTimeout(giveUp, 300); }
    function onCross(e) {
      if (replay || !e.isTrusted) return;
      var t = e.target;
      if (!t || t.nodeType !== 1) return;
      if (!hold) {
        if (e.type !== 'mouseout' && e.type !== 'mouseleave') return;
        var row = t.closest('button[role="menuitem"][aria-haspopup], .shadow-lg > .cursor-default'), to = e.relatedTarget;
        if (!row || (to && row.contains(to))) return;
        var sub = subOf(row);
        if (!sub || (to && sub.contains(to))) return;
        var from = trail[0];
        if (!from || !heading(from, e.clientX, e.clientY, sub)) return;
        hold = { row: row, sub: sub, from: from, timer: 0 };
        arm();
        e.stopImmediatePropagation();
        return;
      }
      if (!hold.sub.isConnected) { clearTimeout(hold.timer); hold = null; return; }
      if (hold.sub.contains(t) && e.type === 'mouseover') { release(t, false); return; } // arrived
      if (hold.row.parentNode && (hold.row.contains(t) || hold.sub.contains(t) || t.closest('.border-black-200.shadow-lg'))) e.stopImmediatePropagation();
    }
    ['mouseout', 'mouseleave', 'mouseover'].forEach(function (n) { window.addEventListener(n, onCross, true); });
    window.addEventListener('mousemove', function (e) {
      var now = e.timeStamp;
      trail.push({ x: e.clientX, y: e.clientY, t: now });
      while (trail.length > 2 && now - trail[0].t > 80) trail.shift();
      if (!hold) return;
      if (heading(hold.from, e.clientX, e.clientY, hold.sub)) arm(); else giveUp();
    }, { capture: true, passive: true });
  })();

  // --- start ---------------------------------------------------------------------------------------
  // setTimeout: the feature files after this one register their tasks first.
  setTimeout(function () {
    whenHydrated(function () {
      started = true;
      document.documentElement.classList.add('nh3-ready');
      NH3.ready = true;
      if (!/\/login\/?$/.test(location.pathname)) NH3.me();
      syncUser();
      NH3.onRoute(syncUser);
      runTasks();
      obs = new MutationObserver(function () { ownRow = 0; if (!running) schedule(); });
      obs.observe(document.body, { childList: true, subtree: true });
      NH3.onRoute(schedule);
    });
  }, 0);
})();
