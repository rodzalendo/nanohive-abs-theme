/* NanoHive ABS 3 - Features  v0.22.2  (injected build) */

/* Everything NanoHive adds on top of ABS 3 beyond the look: the settings panel,
   ratings, the Goodreads and Hardcover integrations, the home carousel, stats,
   the filter and sort panel. Most of it is the ABS 2 theme's own code, kept as
   close to the original as possible (same names, same data, same endpoints) so
   both themes behave alike; what changed is where it attaches to the page and
   how it logs in.

   Logging in: ported code still sends "Authorization: Bearer <token>" with the
   token from nhSrToken()/nhRtToken(). On ABS 3 that token is the placeholder
   NH3.TOKEN, which app.js's fetch wrapper turns into the cookie handoff. */

(function () {
  'use strict';
  if (!window.__NH_V3 || !window.NH3) return;
  var NH3 = window.NH3;

  // ---- names the ABS 2 code expects ---------------------------------------------
  const GOOGLE_FONTS = ['Spectral', 'Inter', 'Merriweather', 'Montserrat', 'Playfair Display', 'Oswald', 'Raleway', 'Nunito', 'Ubuntu', 'Lora', 'Work Sans', 'Fira Sans', 'Poppins', 'Cinzel', 'Bitter', 'Quicksand', 'Literata', 'EB Garamond', 'Crimson Pro', 'Source Serif 4', 'Noto Serif', 'Roboto Slab', 'Open Sans', 'DM Sans'];
  // made to be easy to read, also with dyslexia; the last one is not on Google Fonts, we bring it along
  const EASY_FONTS = ['Atkinson Hyperlegible Next', 'Lexend', 'OpenDyslexic'];
  (function fontsForThePicker() {
    if (document.getElementById('nh3-fonts-all')) return;
    const l = document.createElement('link');
    l.id = 'nh3-fonts-all';
    l.rel = 'stylesheet';
    l.media = 'print';
    l.onload = function () { l.media = 'all'; };
    l.href = 'https://fonts.googleapis.com/css2?' + GOOGLE_FONTS.concat(EASY_FONTS.slice(0, 2)).map((f) => 'family=' + f.replace(/ /g, '+') + ':wght@400;600').join('&') + '&display=swap';
    document.head.appendChild(l);
    const d = document.createElement('link');
    d.rel = 'stylesheet';
    d.href = '/_nh/v3/fonts/opendyslexic.css';
    document.head.appendChild(d);
  })();

  // Settings live in core.js (NH3.settings). nhSettings follows every repaint.
  let nhSettings = NH3.settings;
  NH3.repaintHooks.push(function (s) { nhSettings = s; });
  const defaultSettings = NH3.defaults;
  const serverSettings = NH3.cfg;
  const uiServerSettings = NH3.srvUi; // live object: admin cards edit it in place
  const NH_LOCKS = NH3.locks;
  const NH_PAGES_KEYS = NH3.pagesKeys;
  let nhGoodreadsUrl = NH3.goodreadsUrl;
  function nhIsLocked(k) { return NH3.isLocked(k); }
  function saveSettings() { NH3.save(); }
  function applySettings() { NH3.schedule(); }
  function nhForcePages() {
    NH_PAGES_KEYS.forEach((k) => {
      if (NH3.pagesOwn.indexOf(k) >= 0 && uiServerSettings[k] !== false) return;
      if (Object.prototype.hasOwnProperty.call(uiServerSettings, k)) nhSettings[k] = uiServerSettings[k] !== false;
    });
  }

  // Strings: one merged table per language (i18n.js), English for anything missing.
  const PANEL_T = { en: (NH3.I18N && NH3.I18N.en) || {} };
  function panelT() { return NH3.strings(); }
  function nhGsT() { return NH3.strings(); }
  const getUserLanguage = () => NH3.lang();

  // Who is asking
  function isUserAdmin() { return NH3.isAdmin(); }
  function nhSrToken() { return NH3.TOKEN; }
  function nhAbsToken() { return NH3.TOKEN; }
  function getTokenNH() { return NH3.TOKEN; }
  function getBaseNH() { return NH3.base; }
  let nhSetUid = NH3.uid;
  NH3.repaintHooks.push(function () { nhSetUid = NH3.uid; });
  function nhSettingsKey(uid) { return uid ? 'nh-settings:' + uid : 'nh-settings'; }
  function nhPrefsPush() { /* app.js pushes on every NH3.save */ }
  window.__NH_TOKEN = NH3.TOKEN;

  // ---- a stand-in for ABS 2's window.$nuxt ---------------------------------------
  // The ported code reads the signed-in user, their progress, the language and the
  // router through ABS 2's Vue app object. ABS 3 has none, so this answers the same
  // questions from app.js (NH3.user is /api/me, kept fresh). Mutations the old code
  // makes (finishedAt on a progress row) land on NH3.user, which is what it wants.
  if (!window.$nuxt) {
    const noop = function () {};
    const bus = { $emit: noop, $on: noop, $off: noop };
    const getters = {};
    Object.defineProperty(getters, 'user/getIsAdminOrUp', { get: () => NH3.isAdmin() });
    Object.defineProperty(getters, 'user/getToken', { get: () => NH3.TOKEN });
    Object.defineProperty(getters, 'user/getUserCanUpdate', { get: () => { const u = NH3.user; return !!(u && (NH3.isAdmin() || (u.permissions && u.permissions.update))); } });
    Object.defineProperty(getters, 'user/getUserCanDelete', { get: () => { const u = NH3.user; return !!(u && (NH3.isAdmin() || (u.permissions && u.permissions.delete))); } });
    // ABS library setting: coverAspectRatio 0 = standard 1.6 tall, 1 = square
    Object.defineProperty(getters, 'libraries/getBookCoverAspectRatio', { get: () => {
      const id = NH3.libId();
      const lib = (NH3.libs || []).find((l) => l && l.id === id);
      return lib && lib.settings && lib.settings.coverAspectRatio === 0 ? 1.6 : 1;
    } });
    Object.defineProperty(getters, 'libraries/getCurrentLibraryMediaType', { get: () => { const l = (NH3.libs || []).find((x) => x.id === NH3.libId()); return l ? l.mediaType : ''; } });
    const state = {};
    // user settings: ABS 2 kept the shelf sort/filter there; on ABS 3 they are the
    // library page's own settings (LibraryContext), read live
    const LIBKEYS = ['orderBy', 'orderDesc', 'filterBy', 'seriesSortBy', 'seriesSortDesc', 'seriesFilterBy', 'authorSortBy', 'authorSortDesc', 'collapseSeries', 'collapseBookSeries', 'showSubtitles'];
    const userSettings = () => {
      const o = Object.assign({}, (NH3.user && NH3.user.settings) || {});
      const lc = NH3.libSettings();
      if (lc) LIBKEYS.forEach((k) => { if (k in lc) o[k] = lc[k]; });
      return o;
    };
    Object.defineProperty(state, 'user', { get: () => ({ user: NH3.user, settings: userSettings(), token: NH3.TOKEN }) });
    Object.defineProperty(state, 'libraries', { get: () => ({ currentLibraryId: NH3.libId(), libraries: NH3.libs || [] }) });
    Object.defineProperty(state, 'globals', { get: () => ({ bookshelfBookWidth: 0 }) });
    window.$nuxt = {
      __nh3: true,
      $store: {
        state, getters, commit: noop,
        dispatch: (name, payload) => {
          if (name === 'user/updateUserSettings' && payload) {
            const lc = NH3.libSettings();
            if (lc) Object.keys(payload).forEach((k) => { if (LIBKEYS.indexOf(k) >= 0) { try { lc.updateSetting(k, payload[k]); } catch (e) {} } });
          }
          return Promise.resolve();
        }
      },
      $router: {
        push: (p) => { NH3.go(typeof p === 'string' ? p : (p && p.path) || ''); return Promise.resolve(); },
        replace: (p) => { NH3.go(typeof p === 'string' ? p : (p && p.path) || ''); return Promise.resolve(); },
        options: { base: NH3.base + '/' },
        get currentRoute() { return { path: location.pathname.slice(NH3.base.length), query: Object.fromEntries(new URLSearchParams(location.search)) }; }
      },
      get $route() { return { path: location.pathname.slice(NH3.base.length), query: Object.fromEntries(new URLSearchParams(location.search)) }; },
      // ABS 2 kept its translations here; ours carry the ones we borrow (build3/abs-strings.js)
      $strings: new Proxy({}, { get: (_, k) => { const I = NH3.I18N || {}, r = 'abs_' + String(k); return (I[NH3.lang2()] || {})[r] || (I.en || {})[r]; } }),
      $i18n: { get locale() { return NH3.lang(); } },
      $eventBus: bus, $on: noop, $off: noop, $root: { socket: null }
    };
  }
  // the library list (cover shape per library), fetched once logged in, see nh3Run

  // The book page's word tables were their own objects on ABS 2; on ABS 3 they are
  // the rt_ / bd_ / rp_ keys of the shared table (all 40 languages), read back by
  // their bare names. Memoised per language.
  const nh3PrefMemo = {};
  function nh3Prefixed(prefix, fallback) {
    const lang = NH3.lang();
    const key = prefix + lang;
    if (nh3PrefMemo[key]) return nh3PrefMemo[key];
    const S = NH3.strings(), o = Object.assign({}, fallback || {});
    Object.keys(S).forEach((k) => { if (k.indexOf(prefix) === 0) o[k.slice(prefix.length)] = S[k]; });
    if (NH3.hasLang()) nh3PrefMemo[key] = o; // not while the language file is still on its way
    return o;
  }
  window.__nhPanelT = function () { return NH3.strings(); };

  // Home carousel state the ABS 2 file kept at its very top.
  let nhHomeCover = '';
  let isInjectingHero = false;
  // The ABS 2 main loop; on ABS 3 app.js runs every task through one observer.
  function nhQueueTick() { NH3.schedule(); }
  // ABS 2's hero strings came from getTranslations(lang); here they are the h_* keys.
  const getTranslations = function () {
    const S = NH3.strings(), o = {};
    Object.keys(S).forEach((k) => { if (k.indexOf('h_') === 0) o[k.slice(2)] = S[k]; });
    o.heroReset = S.h_heroReset || o.resetBtn || 'Reset progress and remove from here';
    return o;
  };
  // ABS 2's own page-transition masks. ABS 3 animates its own page changes, so
  // these are kept as no-ops for the ported callers.
  let nhMaskT0 = 0;
  let nhPgArm = '';
  function nhRouteMask() {}
  function nhMaskShelfForRebuild() {}
  function nhGridSettled() { return true; }
  function nhEnterWindow() { return false; }
  function nhShelfFresh() { return true; }
  function nhApplyTabIdentity() {}

  // ######## ported from ABS 2: per-library ratings, themes, colours (lines 257-316) ########
  // ---- per-library ratings ---------------------------------------------------
  // Ratings are a book idea. A server with a podcast library alongside its books
  // was being asked to rate episodes it had finished, and the "rate what you
  // finished" row pooled both libraries into one list (github #2, reddit #5).
  // Media type decides the default; an explicit entry in ratingLibs overrides it
  // either way, so a podcast library can still opt in and a book library out.
  function nhCurLibId() {
    const m = location.pathname.match(/\/library\/([^/]+)/);
    if (m) return m[1];
    try { return window.$nuxt.$store.state.libraries.currentLibraryId || ''; } catch (e) { return ''; }
  }

  function nhLibMediaType(libId) {
    try {
      const st = window.$nuxt.$store;
      if (!libId || st.state.libraries.currentLibraryId === libId) {
        const mt = st.getters['libraries/getCurrentLibraryMediaType'];
        if (mt) return mt;
      }
      const f = (st.state.libraries.libraries || []).find((l) => l.id === libId);
      if (f) return f.mediaType || '';
    } catch (e) {}
    return '';
  }

  function nhRatingsLibOn(libId) {
    const m = (nhSettings.ratingLibs && typeof nhSettings.ratingLibs === 'object') ? nhSettings.ratingLibs : {};
    if (libId && Object.prototype.hasOwnProperty.call(m, libId)) return m[libId] !== false;
    return nhLibMediaType(libId) !== 'podcast';
  }
  // book-details.js resolves its own settings but should not re-derive this; on
  // an /item/ page nhCurLibId() falls back to the store's current library, which
  // ABS sets to the item's own library.
  window.__nhRatingsHere = function () { return nhRatingsLibOn(nhCurLibId()); };
  // "Anonymous" for masked rating names - book-details.js renders the rows but
  // this file owns the 40-language tables, so it borrows the label
  window.__nhAnonLabel = function () { const T = nhGsT(); return T.rtAnon || PANEL_T.en.rtAnon; };

  const baseThemes = {
    warm:  { name: 'Warm Dark', canvas: '#181512', rail: '#120f0d', raised: '#221e1a', rgb: '24, 21, 18', appbar: 'rgba(24, 21, 18, 0.70)' },
    slate: { name: 'Cool Slate', canvas: '#111625', rail: '#0d111c', raised: '#1a2238', rgb: '17, 22, 37', appbar: 'rgba(17, 22, 37, 0.70)' },
    black: { name: 'True Black', canvas: '#080808', rail: '#050505', raised: '#141414', rgb: '8, 8, 8', appbar: 'rgba(8, 8, 8, 0.70)' },
    navy:  { name: 'Deep Navy', canvas: '#0a111a', rail: '#070c12', raised: '#101b29', rgb: '10, 17, 26', appbar: 'rgba(10, 17, 26, 0.70)' },
    mocha: { name: 'Mocha', canvas: '#231c18', rail: '#1c1613', raised: '#2e2520', rgb: '35, 28, 24', appbar: 'rgba(35, 28, 24, 0.70)' },
    pine:  { name: 'Deep Pine', canvas: '#121a15', rail: '#0e1410', raised: '#19241d', rgb: '18, 26, 21', appbar: 'rgba(18, 26, 21, 0.70)' },
    plum:    { name: 'Plum',    canvas: '#1a1320', rail: '#140e19', raised: '#261b2e', rgb: '26, 19, 32', appbar: 'rgba(26, 19, 32, 0.70)' },
    crimson: { name: 'Crimson', canvas: '#1d1212', rail: '#160d0d', raised: '#2b1b1b', rgb: '29, 18, 18', appbar: 'rgba(29, 18, 18, 0.70)' },
    ocean:   { name: 'Ocean',   canvas: '#0b1618', rail: '#081011', raised: '#122124', rgb: '11, 22, 24', appbar: 'rgba(11, 22, 24, 0.70)' },
    sand:    { name: 'Sand',    canvas: '#1c1814', rail: '#15120f', raised: '#2a241d', rgb: '28, 24, 20', appbar: 'rgba(28, 24, 20, 0.70)' },
    steel:   { name: 'Steel',   canvas: '#13171c', rail: '#0e1114', raised: '#1e242b', rgb: '19, 23, 28', appbar: 'rgba(19, 23, 28, 0.70)' },
    wine:    { name: 'Wine',    canvas: '#1a1014', rail: '#140c0f', raised: '#281820', rgb: '26, 16, 20', appbar: 'rgba(26, 16, 20, 0.70)' }
  };

  const presetColorsRow1 = ['#c88d36', '#5b8a62', '#4f728c', '#836589', '#b85b49', '#b5767a'];
  const presetColorsRow2 = ['#ff9800', '#4caf50', '#2196f3', '#9c27b0', '#f44336', '#e91e63'];
  const presetColorsRow3 = ['#d4b383', '#8c9a83', '#798492', '#9b859d', '#c08779', '#a89f91'];
  const presetColorsRow4 = ['#e0c27a', '#7fa7c4', '#a88bbf', '#d98c7a', '#6fae8e', '#c77fa0'];
  const presetColorsRow5 = ['#ffc107', '#00bcd4', '#673ab7', '#8bc34a', '#ff5722', '#03a9f4'];
  const presetColors = [...presetColorsRow1, ...presetColorsRow2, ...presetColorsRow3, ...presetColorsRow4, ...presetColorsRow5];


  // ######## ported from ABS 2: colour helpers, logo check (lines 317-358) ########
  function hexToRgba(hex, alpha) {
    if (!hex || typeof hex !== 'string') hex = '#c88d36';
    const r = parseInt(hex.slice(1, 3), 16) || 200;
    const g = parseInt(hex.slice(3, 5), 16) || 141;
    const b = parseInt(hex.slice(5, 7), 16) || 54;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Browser tab identity: title + favicon follow the customizations. Called
  // from applySettings AND from the tick - Nuxt re-renders <head> on route
  // changes, so a one-shot swap silently reverts to ABS's stock icon.
  // Stock icon links we removed, so they can be put back. nh-early.js removes
  // them before first paint and leaves them on window for us (#28), otherwise
  // clearing the logo left the page with no icon at all until a reload.
  const nhFavStock = (window.__nhFavStock || []).slice();
  // A custom logo has to be a usable image source: http(s), a data: image, or a
  // same-origin path (#28). A password manager's autofilled username or a
  // half-typed value must never be saved or applied, it removes the stock icon
  // for a broken one and Chrome paints a fallback letter 'A' instead.
  function nhLogoOk(v) {
    v = String(v || '').trim();
    return /^(https?:\/\/\S+|data:image\/[a-z0-9.+-]+[;,]\S*|\/[^/\s]\S*)$/i.test(v) ? v : '';
  }
  // Nuxt re-inserts its own <link rel=icon> when it re-renders <head>, and the
  // ~80ms reactive tick was slow enough that the browser sometimes latched onto
  // the stock icon first - which is why the custom one appeared only sometimes.
  // A head observer re-asserts in the SAME frame as the insertion. Guarded so a
  // storm of head writes cannot loop: the callback is coalesced per frame, and
  // our own link edits are ignored while we are inside the function.
  let nhFavBusy = false, nhFavQueued = false;
  function nhFavWatchHead() {
    if (!document.head || document.head.dataset.nhFavWatch) return;
    document.head.dataset.nhFavWatch = '1';
    try {
      new MutationObserver(() => {
        if (nhFavBusy || nhFavQueued) return;
        nhFavQueued = true;
        requestAnimationFrame(() => { nhFavQueued = false; try { nhApplyTabIdentity(); } catch (e) {} });
      }).observe(document.head, { childList: true });
    } catch (e) {}
  }


  // ######## ported from ABS 2: toggles, theme and font buttons (lines 792-925) ########
  function createToggle(labelText, settingKey, invert) {
    const wrapper = document.createElement('div');
    wrapper.__nhTog = [labelText, settingKey, invert, nhIsLocked(settingKey)]; // the panel redraws it when the lock changes
    // admin-locked feature: show a static note instead of a dead toggle
    if (nhIsLocked(settingKey)) {
      wrapper.className = 'nh-tgl flex items-center py-2';
      const T2 = nhGsT();
      wrapper.innerHTML = '<span class="nh-lock-chip">🔒</span><p class="pl-3 text-gray-500 text-sm">' + labelText + ' · ' + (T2.lockedNote || PANEL_T.en.lockedNote) + '</p>';
      return wrapper;
    }
    wrapper.className = 'nh-tgl flex items-center py-2 cursor-pointer group';

    const readTog = () => (invert ? !nhSettings[settingKey] : !!nhSettings[settingKey]);
    const renderBtnClass = (checked) =>
      checked ? 'bg-success border-success justify-end' : 'bg-primary border-black-100 justify-start';

    wrapper.innerHTML = `
      <div>
        <button type="button" class="border rounded-full flex items-center ${renderBtnClass(readTog())}" style="width: 40px; transition: all 0.2s;">
          <span class="rounded-full border border-black-50 shadow-sm bg-white" style="width: 20px; height: 20px;"></span>
        </button>
      </div>
      <p class="pl-4 text-gray-200 group-hover:text-white transition-colors text-sm">${labelText}</p>
    `;

    wrapper.addEventListener('click', () => {
      const next = !readTog();
      nhSettings[settingKey] = invert ? !next : next;
      saveSettings();
      wrapper.querySelector('button').className = `border rounded-full flex items-center ${renderBtnClass(next)}`;
      applySettings();
    });

    return wrapper;
  }

  // Same shape as createToggle, but the state lives in a map keyed by library
  // rather than in a settings key of its own, and "unset" is a real third state:
  // a library with no entry follows its media type, which is how a podcast
  // library ends up off without anyone configuring it.
  function createLibRatingToggle(lib) {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex items-center py-2 cursor-pointer group';
    wrapper.dataset.libId = lib.id;
    const renderBtnClass = (checked) =>
      checked ? 'bg-success border-success justify-end' : 'bg-primary border-black-100 justify-start';
    // The type tag explains why a library starts switched off. It is noise when
    // the name already says it ("Podcasts - podcasts"), so only add it when the
    // name carries neither the localised word nor the near-universal loanword.
    const tag = nhGsT().rlPodcast || PANEL_T.en.rlPodcast;
    const nm = lib.name.toLowerCase();
    const redundant = nm.indexOf(tag.toLowerCase()) >= 0 || nm.indexOf('podcast') >= 0;
    const label = lib.name + (lib.mt === 'podcast' && !redundant ? ' · ' + tag : '');
    wrapper.innerHTML = `
      <div>
        <button type="button" class="border rounded-full flex items-center ${renderBtnClass(nhRatingsLibOn(lib.id))}" style="width: 40px; transition: all 0.2s;">
          <span class="rounded-full border border-black-50 shadow-sm bg-white" style="width: 20px; height: 20px;"></span>
        </button>
      </div>
      <p class="pl-4 text-gray-200 group-hover:text-white transition-colors text-sm"></p>
    `;
    wrapper.querySelector('p').textContent = label;
    wrapper.addEventListener('click', () => {
      const next = !nhRatingsLibOn(lib.id);
      // Replace the map rather than mutating it - see the deep-copy note where
      // nhSettings is built.
      const map = Object.assign({}, (nhSettings.ratingLibs && typeof nhSettings.ratingLibs === 'object') ? nhSettings.ratingLibs : {});
      map[lib.id] = next;
      nhSettings.ratingLibs = map;
      saveSettings();
      wrapper.querySelector('button').className = `border rounded-full flex items-center ${renderBtnClass(next)}`;
      applySettings();
    });
    return wrapper;
  }

  function renderThemeButtons(container) {
     container.innerHTML = '';
     container.className = '';
     container.style.display = 'grid';
     container.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
     container.style.gap = '10px';
     Object.entries(baseThemes).forEach(([k, v]) => {
        const btn = document.createElement('button');
        const isActive = nhSettings.baseTheme === k;
        btn.type = 'button';
        btn.textContent = v.name;
        const lightNow = document.documentElement.classList.contains('theme-light');
        const lt = NH3.lights[k] || NH3.lights.warm;
        btn.style.cssText = `padding: 11px 8px; border-radius: 10px; font-size: 0.72rem; font-weight: 600; text-align: center; cursor: pointer; color: ${lightNow ? '#1f1a14' : '#f4eee2'}; background: ${lightNow ? 'linear-gradient(135deg, ' + lt.canvas + ' 50%, ' + lt.rail + ' 50%) border-box' : v.canvas};`;
        btn.className = `nh-pick nh-pick-tile${isActive ? ' nh-picked' : ''}`;
        btn.setAttribute('aria-pressed', String(isActive));
        btn.addEventListener('click', () => {
           nhSettings.baseTheme = k;
           saveSettings(); applySettings();
           renderThemeButtons(container);
        });
        container.appendChild(btn);
     });
  }

  function renderFontButtons(container) {
     container.innerHTML = '';
     container.className = 'flex flex-wrap gap-2 mt-2 mb-2';
     GOOGLE_FONTS.concat(EASY_FONTS).forEach(f => {
        if (f === EASY_FONTS[0]) {
          const l = document.createElement('p');
          l.className = 'nh-label';
          l.style.cssText = 'flex:0 0 100%;margin:8px 0 0;';
          l.textContent = panelT().rdEasy;
          container.appendChild(l);
        }
        const btn = document.createElement('button');
        const isActive = nhSettings.mainFont === f;
        btn.type = 'button';
        btn.className = `nh-pick nh-pick-tile nh-pick-font${isActive ? ' nh-picked' : ''}`;
        btn.setAttribute('aria-pressed', String(isActive));
        btn.style.setProperty('font-family', `"${f}", sans-serif`, 'important');
        btn.textContent = f;
        btn.addEventListener('click', () => {
           nhSettings.mainFont = f;
           saveSettings(); applySettings();
           renderFontButtons(container);
        });
        container.appendChild(btn);
     });
  }

  // Light or dark. The same switch sits in the top bar (nh3ModeButton).
  function nh3ModeButtons(host) {
    const T = panelT(), light = document.documentElement.classList.contains('theme-light');
    host.innerHTML = '';
    [['light', 'light_mode', T.modeLight], ['dark', 'dark_mode', T.modeDark]].forEach((m) => {
      const b = document.createElement('button'), on = (m[0] === 'light') === light;
      b.type = 'button';
      b.className = 'nh-pick nh-pick-tile' + (on ? ' nh-picked' : '');
      b.setAttribute('aria-pressed', String(on));
      b.innerHTML = NH3.icon(m[1]) + '<span></span>';
      b.querySelector('span:last-child').textContent = m[2];
      b.addEventListener('click', () => { if (!on) NH3.setMode(m[0]); });
      host.appendChild(b);
    });
  }
  function nh3ModeButton() {
    const bar = document.querySelector('header.box-shadow-appbar > div.ms-auto');
    if (!bar) return;
    const light = document.documentElement.classList.contains('theme-light'), T = panelT();
    let b = document.getElementById('nh-mode-btn');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'nh-mode-btn';
      b.className = 'btn btn-borderless w-10 text-xl';
      b.innerHTML = '<span class="material-symbols" aria-hidden="true"></span>';
      b.addEventListener('click', () => NH3.setMode(document.documentElement.classList.contains('theme-light') ? 'dark' : 'light'));
      bar.insertBefore(b, bar.firstChild);
    }
    const ic = light ? 'dark_mode' : 'light_mode', say = light ? T.modeDark : T.modeLight, s = b.firstChild;
    if (s.textContent !== ic) s.textContent = ic;
    if (b.getAttribute('aria-label') !== say) b.setAttribute('aria-label', say);
    nh3Tip(b);
    // the settings follow when the switch in the bar (or another device) is used
    const mb = document.getElementById('nh-mode-buttons'), sig = light ? 'l' : 'd';
    if (mb && mb.dataset.sig !== sig) {
      mb.dataset.sig = sig;
      nh3ModeButtons(mb);
      const tb = document.getElementById('nh-theme-buttons');
      if (tb) renderThemeButtons(tb);
    }
  }

  // Icon sets (theme3/icons): each button shows its own drawings, whatever is on now.
  const NH3_ICONSETS = ['classic', 'line', 'light', 'solid', 'duo', 'pixel', 'sketch', 'stamp'];
  function nh3IconButtons(host) {
    const T = panelT();
    if (!document.getElementById('nh3-iconsets')) {
      const st = document.createElement('style');
      st.id = 'nh3-iconsets';
      st.textContent = NH3_ICONSETS.slice(1).map((k) => '@font-face{font-family:"NHP ' + k + '";src:url(/_nh/v3/icons/' + k + '.woff2?5) format("woff2");}').join('') +
        '#nh-icon-buttons{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;}@media (max-width:640px){#nh-icon-buttons{grid-template-columns:repeat(2,minmax(0,1fr));}}' +
        '#nh-icon-buttons button{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 8px 10px;border-radius:12px;cursor:pointer;font-size:.78rem;font-weight:600;color:var(--nh-text-2);background:var(--nh-rail);}' +
        '#nh-icon-buttons button.nh-picked,#nh-mode-buttons button.nh-picked{color:var(--nh-text-1);}' +
        '#nh-mode-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}' +
        '#nh-mode-buttons button{display:flex;align-items:center;justify-content:center;gap:8px;height:44px;cursor:pointer;font-size:.86rem;font-weight:600;color:var(--nh-text-2);background:var(--nh-rail);}' +
        '#nh-mode-buttons .material-symbols{font-size:20px;}' +
        '@media (max-width:640px){#nh-icon-buttons i{font-size:19px !important;letter-spacing:5px !important;}}#nh-icon-buttons i{font-style:normal;font-weight:400;font-size:24px;line-height:1;white-space:nowrap;letter-spacing:7px;margin-inline-end:-7px;font-feature-settings:"liga";-webkit-font-smoothing:antialiased;}';
      document.head.appendChild(st);
    }
    host.innerHTML = '';
    NH3_ICONSETS.forEach((k) => {
      const b = document.createElement('button');
      b.type = 'button';
      const on = (nhSettings.iconSet || 'classic') === k;
      b.className = 'nh-pick nh-pick-tile' + (on ? ' nh-picked' : '');
      b.setAttribute('aria-pressed', String(on));
      // code points, not names: letter-spacing would break the names apart
      b.innerHTML = '<i aria-hidden="true" style="font-family:' + (k === 'classic' ? "'Material Symbols Rounded'" : "'NHP " + k + "'") + '">&#xe9b2;&#xea19;&#xf01f;&#xe87e;</i><span></span>';
      b.querySelector('span').textContent = T['ic_' + k];
      b.addEventListener('click', () => { nhSettings.iconSet = k; saveSettings(); applySettings(); nh3IconButtons(host); });
      host.appendChild(b);
    });
  }

  function updateSwatchesUI() {
    const lowerAccent = (nhSettings.accentColor || '#c88d36').toLowerCase();

    document.querySelectorAll('.nh-color-preset').forEach(btn => {
      const isActive = btn.dataset.color === lowerAccent;
      btn.className = `nh-color-preset nh-pick${isActive ? ' nh-picked' : ''} w-8 h-8 rounded-full shadow-md shrink-0`;
      btn.setAttribute('aria-pressed', String(isActive));
    });

    const isCustom = !presetColors.includes(lowerAccent);
    const customLabel = document.querySelector('#nh-custom-color-label');
    if (customLabel) {
       customLabel.className = `nh-pick${isCustom ? ' nh-picked' : ''} relative w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer shadow-md ml-4`;
    }
  }

  const NH_HASH = '#nh-customizations';


  // ######## ported from ABS 2: panel styles + themed select (lines 1090-1478) ########
  function injectPanelStyles() {
    if (document.getElementById('nh-panel-style')) return;
    const s = document.createElement('style');
    s.id = 'nh-panel-style';
    s.textContent = `
      #nh-settings-panel { max-width: 1280px; margin: 0 auto; padding: 4px 12px 80px; }
      /* Colours, themes, fonts and icons all show the picked one the same way: a ring in
         the accent with a small gap. Nothing grows, glows or jumps in front. */
      .nh-pick { outline: 2px solid transparent; outline-offset: 2px; transition: outline-color .15s, transform .15s; }
      .nh-pick.nh-picked { outline-color: var(--nh-amber-star, var(--nh-amber)); }
      .nh-pick:not(.nh-picked):hover { transform: translateY(-2px); }
      .nh-pick:focus-visible { outline-color: var(--nh-text-1, #f4eee2); }
      .nh-pick-tile { border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.14)) !important; border-radius: 10px; box-shadow: none !important; }
      .nh-pick-font { padding: 8px 16px; font-size: 0.875rem; background: var(--nh-rail, #120f0d); color: var(--nh-text-2, #d8cfc2); cursor: pointer; }
      .nh-pick-font.nh-picked { color: var(--nh-text-1, #f4eee2); }
      /* One bar on top: the tabs on the left, the search on the right. It stays in view. */
      #nh-settings-panel .nh-bar { position: sticky; top: 8px; z-index: 40; display: flex; align-items: center; gap: 12px; padding: 6px; margin: 18px 0 22px; border-radius: 16px; border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.14)); background: var(--nh-raised, #221e1a); box-shadow: 0 8px 24px rgba(0,0,0,0.25); }
      #nh-ptabs { display: flex; gap: 4px; flex: 1 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none; }
      #nh-ptabs::-webkit-scrollbar { display: none; }
      .nh-ptab { flex: none; display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 16px; border-radius: 11px; border: 0; background: transparent; color: var(--nh-text-2, #d8cfc2); font-family: var(--nh-sans, system-ui); font-size: 0.9rem; font-weight: 500; white-space: nowrap; cursor: pointer; transition: color .15s, background-color .15s; }
      .nh-ptab .material-symbols { font-size: 1.2rem; }
      .nh-ptab:hover { color: var(--nh-text-1, #f4eee2); background: var(--nh-amber-tint, rgba(224,194,122,0.12)); }
      .nh-ptab:focus-visible { outline: 2px solid var(--nh-amber, #e0c27a); outline-offset: -2px; }
      .nh-ptab.nh-on { background: var(--nh-amber, #e0c27a); color: #14110d; font-weight: 600; }
      /* A tab is a set of columns, and every card has its place in one of them. */
      #nh-settings-panel .nh-pane { display: none; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 20px; align-items: start; }
      #nh-settings-panel:not(.nh-searching) .nh-pane.nh-on, #nh-settings-panel.nh-searching .nh-pane.nh-found { display: grid; }
      #nh-settings-panel .nh-pcol { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
      #nh-settings-panel .nh-pcol.nh-empty { display: none; }
      #nh-settings-panel .nh-pane-h { display: none; grid-column: 1 / -1; margin: 6px 0 -6px; font-family: var(--nh-sans, system-ui); font-size: 0.78rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--nh-muted-2, #9a9085); }
      #nh-settings-panel.nh-searching .nh-pane-h { display: block; }
      #nh-settings-panel.nh-searching .nh-pane { margin-bottom: 26px; }
      #nh-settings-panel .nh-hit { background: var(--nh-amber-tint, rgba(224,194,122,0.14)); box-shadow: 0 0 0 6px var(--nh-amber-tint, rgba(224,194,122,0.14)); border-radius: 4px; }
      /* A setting is one line: what it is on the left, the control on the right. */
      #nh-settings-panel .nh-card .group:not(.nh-soc-row) { flex-direction: row-reverse; justify-content: space-between; gap: 16px; min-height: 44px; padding: 0 !important; }
      #nh-settings-panel .nh-card .group:not(.nh-soc-row) > p { padding: 0 !important; margin: 0; font-size: 0.92rem; color: var(--nh-text-2, #d8cfc2) !important; }
      #nh-settings-panel .nh-card .group > div { flex: none; display: flex; }
      #nh-settings-panel .nh-card .group button:focus-visible { outline: 2px solid var(--nh-amber, #e0c27a); outline-offset: 2px; }
      #nh-settings-panel .nh-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 44px; padding: 4px 0; box-sizing: border-box; }
      #nh-settings-panel .nh-row .nh-label { margin: 0; font-size: 0.92rem; font-weight: 400; color: var(--nh-text-2, #d8cfc2); letter-spacing: normal; }
      #nh-settings-panel .nh-row input[type=number] { width: 84px; flex: none; text-align: center; padding: 8px 10px; }
      #nh-settings-panel .nh-row > div { flex: 0 1 auto; min-width: 0; max-width: 62%; }
      #nh-settings-panel .nh-row .nh-sel-btn { padding: 8px 12px; font-size: 0.88rem; }
      #nh-settings-panel .nh-sel-chev { flex: none; width: 7px; height: 7px; margin: -4px 2px 0 4px; font-size: 0; border: solid var(--nh-muted-2, #9a9085); border-width: 0 2px 2px 0; transform: rotate(45deg); }
      #nh-settings-panel .nh-subhead.nh-plain { text-transform: none; letter-spacing: normal; font-size: 0.82rem; font-weight: 500; }
      #nh-settings-panel .nh-lines > * + * { border-top: 1px solid var(--nh-hairline, rgba(255,255,255,0.07)); }
      #nh-settings-panel .nh-lines > p.nh-hint { display: none; }
      #nh-settings-panel .nh-dim { opacity: 0.42; pointer-events: none; }
      #nh-settings-panel .nh-need { display: inline-flex; align-items: center; gap: 5px; margin: 6px 0 0; }
      /* home rows: drag or arrows to order, the switch on the right */
      #nh-settings-panel .nh-ho-wrap { margin: 0; }
      #nh-settings-panel .nh-ho-item { gap: 8px; padding: 5px 12px 5px 4px; min-height: 46px; box-sizing: border-box; }
      #nh-settings-panel .nh-ho-item.nh-drag { border-color: var(--nh-amber, #e0c27a); box-shadow: 0 8px 20px rgba(0,0,0,0.35); }
      #nh-settings-panel .nh-ho-item.nh-ho-off .nh-ho-name { opacity: 0.5; }
      #nh-settings-panel .nh-ho-name { font-size: 0.92rem; }
      #nh-settings-panel .nh-ho-grip { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 36px; color: var(--nh-muted-2, #9a9085); cursor: grab; touch-action: none; user-select: none; }
      #nh-settings-panel .nh-ho-btn { width: 30px; height: 30px; }
      #nh-settings-panel .nh-ho-sw { flex: none; width: 40px; margin-left: 6px; display: inline-flex; }
      #nh-settings-panel .nh-ho-reset { margin-top: 8px; min-height: 32px; }
      /* book links: small pills, the long foreign list folded */
      #nh-booksites .nh-bs-list { display: flex !important; flex-wrap: wrap; gap: 8px !important; }
      #nh-booksites .nh-bs-check { min-height: 34px; padding: 0 13px !important; border-radius: 999px; border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.14)); transition: background-color .15s, border-color .15s; }
      #nh-booksites .nh-bs-check input { position: absolute; opacity: 0; width: 1px !important; height: 1px !important; }
      #nh-booksites .nh-bs-check:hover { border-color: var(--nh-amber, #e0c27a); }
      #nh-booksites .nh-bs-check:has(input:checked) { background: var(--nh-amber-tint, rgba(224,194,122,0.16)); border-color: var(--nh-amber, #e0c27a); color: var(--nh-text-1, #f4eee2); }
      #nh-booksites .nh-bs-check:has(input:focus-visible) { outline: 2px solid var(--nh-amber, #e0c27a); outline-offset: 2px; }
      #nh-booksites details { margin-top: 14px; }
      #nh-booksites summary { cursor: pointer; margin: 0 0 8px !important; }
      /* two per-user switches: ranking time and books, icon + toggle each.
         One column always - two cells per row never fit a folded roster. The
         name yields (ellipsis), the switch cells never wrap or shrink. */
      .nh-soc-row { min-width: 0; }
      .nh-soc-row > p { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 6px; }
      .nh-soc-tg { display: flex; align-items: center; gap: 5px; margin-left: 12px; flex: none; }
      .nh-soc-ico { font-size: 0.95rem; color: var(--nh-muted-2, #9a9085); }
      /* wide only while the panel is the content; the config sub-rail is FIXED,
         so the stretch must start right of it or the header slides underneath */
      .configContent.nh-panel-wide { width: 100% !important; }
      @media (min-width: 768px) {
        .configContent.nh-panel-wide { width: calc(100% - 200px) !important; margin-left: 200px !important; }
      }
      #nh-settings-panel .nh-head h1 { font-family: var(--nh-serif); font-size: 2rem; font-weight: 600; color: var(--nh-amber); margin: 0; }
      #nh-settings-panel .nh-head p { color: var(--nh-muted, #9a9085); font-size: 0.95rem; margin: 6px 0 0; }
      /* readability: a filter box in the header, calmer card rhythm */
      #nh-settings-panel .nh-psearch-wrap { position: relative; flex: none; width: 240px; }
      #nh-settings-panel .nh-psearch-wrap input { width: 100%; box-sizing: border-box; padding: 10px 34px 10px 38px; border-radius: 11px; border: 1px solid var(--nh-hairline, rgba(255,255,255,0.12)); background: rgba(0,0,0,0.25); color: var(--nh-text-1, #f4eee2); font-family: var(--nh-sans, system-ui); font-size: 0.9rem; }
      #nh-settings-panel .nh-psearch-wrap input:focus { outline: none; border-color: var(--nh-amber, #e0c27a); }
      #nh-settings-panel .nh-psearch-wrap input::-webkit-search-cancel-button { display: none; }
      #nh-settings-panel .nh-psearch-ico { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 1.15rem; color: var(--nh-muted-2, #9a9085); pointer-events: none; }
      #nh-settings-panel #nh-psearch-x { display: none; position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: none; border: none; color: var(--nh-muted-2, #9a9085); font-size: 1.2rem; line-height: 1; cursor: pointer; padding: 4px 8px; }
      #nh-settings-panel #nh-psearch-x:hover { color: var(--nh-text-1, #f4eee2); }
      #nh-settings-panel .nh-psearch-none { display: none; color: var(--nh-muted-2, #9a9085); font-size: 0.9rem; margin: 14px 0 0; }
      #nh-settings-panel .nh-card-title { display: flex; align-items: center; gap: 8px; }
      #nh-settings-panel .nh-card { background: var(--nh-raised, #221e1a); border: 1px solid var(--nh-hairline, rgba(255,255,255,0.06)); border-radius: 18px; padding: 24px 26px; box-shadow: 0 8px 24px rgba(0,0,0,0.30); width: 100%; box-sizing: border-box; }
      #nh-settings-panel .nh-card-title { font-family: var(--nh-serif); color: var(--nh-amber); font-size: 1.15rem; font-weight: 600; margin: 0 0 12px; }
      #nh-settings-panel .nh-field { margin-bottom: 20px; }
      #nh-settings-panel .nh-field:last-child { margin-bottom: 0; }
      #nh-settings-panel .nh-label { display: block; font-size: 0.8rem; font-weight: 600; color: var(--nh-text-3, #cfc6ba); margin-bottom: 7px; letter-spacing: 0.01em; }
      #nh-settings-panel .nh-hint { font-size: 0.74rem; color: var(--nh-muted, #9a9085); margin: -2px 0 8px; }
      #nh-settings-panel input[type=text], #nh-settings-panel input[type=number], #nh-settings-panel input[type=password] { width: 100%; box-sizing: border-box; background: rgba(0,0,0,0.25); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.14)); border-radius: 10px; padding: 10px 13px; color: var(--nh-text-1, #f4eee2); outline: none; transition: border-color .15s; font-size: 0.95rem; }
      #nh-settings-panel input[type=text]:focus, #nh-settings-panel input[type=number]:focus, #nh-settings-panel input[type=password]:focus { border-color: var(--nh-amber); }
      #nh-settings-panel input.nh-in-bad, #nh-settings-panel input.nh-in-bad:focus { border-color: #d9534f; }
      /* the library scan: switch rows, a progress bar with the numbers above it, the title under it */
      #nh-settings-panel .nh-cm-libs { margin: 2px 0 4px; }
      #nh-settings-panel .nh-cm-all { border-top: 1px solid var(--nh-hairline, rgba(255,255,255,0.08)); margin-top: 6px; padding-top: 10px; }
      #nh-settings-panel .nh-cm-prog { margin: 16px 0 0; }
      #nh-settings-panel .nh-cm-meta { display: flex; justify-content: space-between; align-items: baseline; font-family: var(--nh-sans, system-ui); font-variant-numeric: tabular-nums; margin-bottom: 6px; }
      #nh-settings-panel .nh-cm-pct { font-size: 1.15rem; font-weight: 600; color: var(--nh-text-1, #f4eee2); }
      #nh-settings-panel .nh-cm-cnt { font-size: 0.86rem; color: var(--nh-muted-2, #9a9085); }
      #nh-settings-panel .nh-cm-bar { height: 6px; border-radius: 999px; background: rgba(255,255,255,0.08); overflow: hidden; }
      #nh-settings-panel .nh-cm-fill { height: 100%; width: 0; border-radius: 999px; background: var(--nh-amber, #e0c27a); transition: width 0.5s ease; }
      #nh-settings-panel .nh-cm-scantitle { font-size: 0.86rem; color: var(--nh-muted-2, #9a9085); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 1.4em; margin: 8px 0 0; }
      #nh-settings-panel .nh-cm-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-top: 16px; }
      #nh-settings-panel .nh-cm-go { background: var(--nh-amber-tint, rgba(224,194,122,0.14)); border-color: var(--nh-amber, #e0c27a); }
      #nh-settings-panel .nh-cm-done { margin: 10px 0 0; }
      #nh-settings-panel .nh-cm-refsec { border-top: 1px solid var(--nh-hairline, rgba(255,255,255,0.08)); margin-top: 18px; padding-top: 14px; }
      #nh-settings-panel .nh-cm-refsel { max-width: 280px; margin: 6px 0 2px; }
      #nh-settings-panel .nh-cm-link { background: none; border: 0; padding: 0; font: inherit; color: var(--nh-amber, #e0c27a); cursor: pointer; text-decoration: underline dotted; text-underline-offset: 3px; }
      #nh-settings-panel .nh-cm-missed { margin-top: 8px; max-height: 280px; overflow-y: auto; border: 1px solid var(--nh-hairline, rgba(255,255,255,0.08)); border-radius: 10px; background: rgba(0,0,0,0.18); padding: 4px 12px; font-size: 0.86rem; }
      #nh-settings-panel .nh-cm-mrow { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-top: 1px solid var(--nh-hairline, rgba(255,255,255,0.06)); color: var(--nh-text-1, #f4eee2); text-decoration: none !important; }
      #nh-settings-panel .nh-cm-mrow:first-child { border-top: 0; }
      #nh-settings-panel .nh-cm-mrow:hover .nh-cm-mt { color: var(--nh-amber, #e0c27a); }
      #nh-settings-panel .nh-cm-mt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #nh-settings-panel .nh-cm-ma { flex: none; color: var(--nh-muted-2, #9a9085); font-size: 0.8rem; }
      #nh-settings-panel .nh-cm-code { margin: 6px 0 0; padding: 10px 12px; background: rgba(0,0,0,0.3); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.14)); border-radius: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.78rem; line-height: 1.45; color: var(--nh-text-1, #f4eee2); white-space: pre; overflow-x: auto; user-select: all; }
      /* "?" hint popovers: the little button rides its label, the text drops
         down on click */
      .nh-qm { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 17px; height: 17px; margin-left: 7px; vertical-align: 1px; border-radius: 50%; border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.2)); background: transparent; color: var(--nh-muted-2, #9a9085); font-size: 0.7rem; font-weight: 700; line-height: 1; cursor: pointer; padding: 0; }
      .nh-qm:hover { color: var(--nh-amber, #e0c27a); border-color: var(--nh-amber, #e0c27a); }
      .nh-qm-pop { display: none; position: absolute; top: calc(100% + 8px); left: -8px; z-index: 70; width: 300px; max-width: 74vw; background: var(--nh-raised, #221e1a); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.14)); border-radius: 10px; padding: 10px 13px; color: var(--nh-text-2, #d8cfc2); font-size: 0.82rem; font-weight: 400; line-height: 1.5; text-align: left; text-transform: none; letter-spacing: normal; box-shadow: 0 12px 30px rgba(0,0,0,0.45); cursor: default; white-space: normal; }
      .nh-qm.nh-qm-open .nh-qm-pop { display: block; }
      /* Hardcover bulk push: spinner while it works, unmatched titles as links */
      .nh-hc-spin { display: inline-block; font-size: 1rem; vertical-align: -3px; margin-right: 6px; color: var(--nh-amber, #e0c27a); animation: nh-hc-rot 1s linear infinite; }
      @keyframes nh-hc-rot { to { transform: rotate(360deg); } }
      .nh-hc-miss-row { display: block; font-size: 0.85rem; color: var(--nh-text-2, #d8cfc2); padding: 2px 0; text-decoration: none; }
      .nh-hc-miss-row:hover { color: var(--nh-amber, #e0c27a); }
      /* the three import sources, small caps above the CSV button */
      #nh-settings-panel .nh-upload-btn { background: rgba(255,255,255,0.06); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.14)); border-radius: 10px; padding: 9px 16px; color: var(--nh-text-1, #f4eee2); font-size: 0.86rem; font-weight: 600; cursor: pointer; white-space: nowrap; transition: background .15s, border-color .15s; }
      #nh-settings-panel .nh-upload-btn:hover { background: var(--nh-amber-tint, rgba(224,194,122,0.14)); border-color: var(--nh-amber); }
      #nh-settings-panel .nh-subhead { font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; color: var(--nh-muted, #9a9085); margin: 4px 0 6px; }
      #nh-settings-panel .nh-toggle-group { border-left: 2px solid var(--nh-hairline, rgba(255,255,255,0.07)); padding-left: 14px; }
      #nh-settings-panel .nh-divider { border-top: 1px solid var(--nh-hairline, rgba(255,255,255,0.08)); margin: 22px 0; }
      #nh-settings-modal { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; }
      #nh-settings-modal .nh-modal-backdrop { position: absolute; inset: 0; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); }
      #nh-settings-modal .nh-modal-container { position: relative; z-index: 1; width: 94%; max-width: 1560px; height: 85vh; max-height: 85vh; background: var(--nh-canvas, #0b1618); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.12)); border-radius: 20px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 20px 60px rgba(0,0,0,0.7); }
      #nh-settings-modal .nh-modal-close-row { display: flex; justify-content: flex-end; padding: 12px 16px 0; }
      #nh-settings-modal .nh-modal-close { background: none; border: none; color: var(--nh-text-2, #d8cfc2); font-size: 1.8rem; cursor: pointer; padding: 4px 12px; border-radius: 8px; line-height: 1; }
      #nh-settings-modal .nh-modal-close:hover { background: rgba(255,255,255,0.1); }
      #nh-settings-modal .nh-modal-body { flex: 1; overflow-y: auto; padding: 0 24px 32px; }
      @media (max-width: 760px) {
        #nh-settings-panel .nh-bar { flex-direction: column; align-items: stretch; gap: 6px; }
        #nh-settings-panel .nh-bar .nh-psearch-wrap { width: 100%; }
        #nh-settings-panel .nh-card { padding: 18px 16px; }
        .nh-ptab { padding: 0 13px; }
        #nh-settings-panel { padding: 0 0 40px; }
        #nh-settings-panel .nh-head h1 { font-size: 1.5rem; }
        #nh-settings-modal .nh-modal-body { padding: 0 12px 20px; }
        /* narrow: the arrows do the ordering, the name gets the room */
        #nh-settings-panel .nh-ho-grip { display: none; }
        #nh-settings-panel .nh-ho-item { padding-left: 12px; gap: 6px; }
        #nh-settings-panel .nh-ho-name { white-space: normal; line-height: 1.25; }
      }
      /* phones: the whole screen, the X beside the title and later beside the tabs */
      @media (max-width: 640px) {
        #nh-settings-modal { align-items: stretch; }
        #nh-settings-modal .nh-modal-container { width: 100%; max-width: none; height: 100%; max-height: none; border: 0; border-radius: 0; box-shadow: none; padding-top: env(safe-area-inset-top); }
        #nh-settings-modal .nh-modal-close-row { position: absolute; z-index: 50; top: calc(env(safe-area-inset-top) + 9px); inset-inline-end: 10px; padding: 0; }
        #nh-settings-modal .nh-modal-close { width: 44px; height: 44px; padding: 0; }
        #nh-settings-modal .nh-head { padding: 16px 48px 0 4px; }
        #nh-settings-modal .nh-head h1 { font-size: 1.4rem; }
        #nh-settings-modal .nh-head p { font-size: 0.85rem; }
        #nh-settings-modal .nh-bar { top: 4px; margin: 14px 0 16px; }
        #nh-settings-modal #nh-ptabs { margin-inline-end: 44px; }
        #nh-settings-modal .nh-modal-body { padding-bottom: calc(20px + env(safe-area-inset-bottom)); }
      }
    `;
    document.head.appendChild(s);
  }

  // ===================== THEMED SELECT (nhSelectify) =====================
  // A native <select>'s dropdown list is OS chrome - the white system list in
  // Pawel's screenshot - and no CSS reaches it. Every themed select keeps its
  // native element (hidden) as the source of truth for value + change events,
  // and gets a frosted button/menu pair (same chrome as the unified menus).
  // Handles async option rebuilds (start-page select) and optgroups (fonts).

  // The close() of the menu that is currently open, if any. One at a time, and a
  // handle the route guard can pull.
  let nhSelOpen = null;
  // Is the button hidden inside one of its own scrollers right now? A portaled
  // menu follows the button, and the button can be scrolled clean out of the
  // pop-up while the menu still floats over the page.
  // The box the menu should try to stay inside: the viewport intersected with
  // every clipping ancestor. Fixed positioning MAY escape the pop-up, but a menu
  // hanging past a dialog's rounded corner looks like a mistake - so we prefer
  // the side that fits inside the dialog, and only fall back to the raw viewport
  // when neither side can hold a usable menu there.
  function nhSelClipBox(btn) {
    let top = 0, bottom = innerHeight;
    let el = btn.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      const cs = getComputedStyle(el);
      if (!/visible/.test(cs.overflowY) || !/visible/.test(cs.overflowX)) {
        const b = el.getBoundingClientRect();
        if (b.height) { top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
      }
      el = el.parentElement;
    }
    return { top: top, bottom: bottom };
  }
  function nhSelBtnClipped(btn) {
    const r = btn.getBoundingClientRect();
    const mid = r.top + r.height / 2;
    let el = btn.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      const cs = getComputedStyle(el);
      if (/auto|scroll|hidden/.test(cs.overflowY) || /auto|scroll|hidden/.test(cs.overflowX)) {
        const b = el.getBoundingClientRect();
        if (b.height && (mid < b.top || mid > b.bottom)) return true;
        if (b.width && (r.left > b.right || r.right < b.left)) return true;
      }
      el = el.parentElement;
    }
    return false;
  }
  // Keyboard or programmatic navigation fires no pointerdown, so nothing would
  // close a portaled menu - it would float over the next page (the same trap the
  // date picker hit in round 10). The menu closes itself in place() when its
  // button goes away, but place() only runs on scroll/resize; this runs on the tick.
  // The same tick sweeps menus whose select has been destroyed (the panel is rebuilt
  // on navigation, and the import dialog's rows go with it) - they live in <body>,
  // so nothing else would ever collect them.
  function nhSelGuard() {
    if (nhSelOpen && !document.querySelector('.nh-sel.nh-open')) nhSelOpen();
    document.querySelectorAll('body > .nh-sel-menu').forEach((m) => {
      if (!m.__nhOwner || !m.__nhOwner.isConnected) m.remove();
    });
  }

  function nhSelectify(sel, inline) {
    if (!sel || sel.__nhSel) return;
    sel.__nhSel = true;
    const wrap = document.createElement('div');
    wrap.className = 'nh-sel' + (inline ? ' nh-sel-inline' : '');
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('nh-sel-native');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nh-sel-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    const lab = document.createElement('span'); lab.className = 'nh-sel-lab';
    const chev = document.createElement('span'); chev.className = 'nh-sel-chev'; chev.textContent = '▾';
    btn.appendChild(lab); btn.appendChild(chev);
    const menu = document.createElement('div');
    menu.className = 'nh-sel-menu';
    menu.setAttribute('role', 'listbox');
    wrap.appendChild(btn);

    // THE MENU LIVES IN <body>, NOT IN THE SELECT, and is a position:fixed layer
    // when open. It used to be an absolutely positioned CHILD of the panel, which
    // in the customizations pop-up is a scroller inside an overflow:hidden dialog
    // AND a multi-column box. Three defects came out of that, all measured:
    //   - the menu was sliced off at the pop-up's bottom edge (14px on the Series
    //     Page select at 1500x1000);
    //   - its overflow inflated the scroller's scrollHeight by however far it stuck
    //     out, so scrolling down to see the cut-off part and then closing the menu
    //     snapped scrollTop back and the WHOLE panel jumped (126px, end to end);
    //   - and in FIREFOX, merely adding or removing nodes inside a card made the
    //     multi-column balancer re-settle on a different solution, nudging the panel
    //     ~8px on every open. That last one is why the menu is parented to <body> at
    //     creation instead of being moved there on open: the panel's DOM is then
    //     never touched at all, so there is nothing for the balancer to react to.
    // A fixed layer at body level also cannot be clipped by an ancestor and takes
    // part in no scroll geometry. It costs us the automatic tracking an absolute
    // child got for free, hence place()/reflow below, and it has to be swept when
    // its select goes away (nhSelGuard).
    menu.__nhOwner = wrap;
    document.body.appendChild(menu);
    let placeQueued = false;
    const place = () => {
      // panel rebuilt or navigated away underneath us
      if (!btn.isConnected) { close(); return; }
      const r = btn.getBoundingClientRect();
      if (!r.width && !r.height) { close(); return; }
      const GAP = 6, EDGE = 10, MIN = 120;
      // Measuring costs the reader their place in a long list: lifting the max-height
      // below makes the menu its full height for an instant, which clamps scrollTop to
      // 0, and re-applying it does not put it back. Saved and restored around the
      // measurement - a resize or an outer scroll must not dump you back to the top
      // half way down a list of candidates.
      const keepTop = menu.scrollTop;
      // scrollHeight is the unclamped content height; read it with no max-height on
      menu.style.maxHeight = 'none';
      const want = Math.min(menu.scrollHeight + 2, Math.min(innerHeight * 0.42, 380));
      const box = nhSelClipBox(btn);
      let below = box.bottom - r.bottom - GAP - EDGE;
      let above = r.top - box.top - GAP - EDGE;
      // Inside the dialog is preferred, but not at the price of a useless sliver.
      if (Math.max(below, above) < Math.min(want, MIN)) {
        below = innerHeight - r.bottom - GAP - EDGE;
        above = r.top - GAP - EDGE;
      }
      // flip up only when down genuinely cannot hold it AND up holds more
      const up = want > below && above > below;
      menu.style.maxHeight = Math.max(96, Math.min(want, up ? above : below)) + 'px';
      menu.style.minWidth = Math.round(r.width) + 'px';
      menu.style.left = Math.round(r.left) + 'px';
      // a long option list can be wider than its button - clamp after measuring
      const mw = menu.getBoundingClientRect().width;
      menu.style.left = Math.round(Math.max(EDGE, Math.min(r.left, innerWidth - mw - EDGE))) + 'px';
      if (up) {
        menu.style.top = 'auto';
        menu.style.bottom = Math.round(innerHeight - r.top + GAP) + 'px';
      } else {
        menu.style.bottom = 'auto';
        menu.style.top = Math.round(r.bottom + GAP) + 'px';
      }
      wrap.classList.toggle('nh-up', up);
      // The button can be scrolled out of its own scroller while the menu floats
      // free of it; hide rather than leave a menu pointing at nothing.
      menu.style.visibility = nhSelBtnClipped(btn) ? 'hidden' : '';
      if (menu.scrollTop !== keepTop) menu.scrollTop = keepTop;
    };
    const reflow = () => {
      if (placeQueued) return;
      placeQueued = true;
      requestAnimationFrame(() => { placeQueued = false; if (wrap.classList.contains('nh-open')) place(); });
    };
    const close = () => {
      wrap.classList.remove('nh-open', 'nh-up');
      btn.setAttribute('aria-expanded', 'false');
      menu.classList.remove('nh-sel-fixed');
      menu.removeAttribute('style');
      if (nhSelOpen === close) nhSelOpen = null;
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', onKey, true);
      removeEventListener('scroll', onScroll, true);
      removeEventListener('resize', reflow, true);
    };
    // A scroll INSIDE the menu is the reader using the menu - not the page moving
    // under it - and re-placing on it made a scrollable menu impossible to scroll:
    // every wheel tick re-measured and put the list back at the top. Reported from
    // the field on the ratings import, where a row that needs a second look offers
    // up to seven candidates and the picker sits low enough in the dialog to be
    // squeezed to its 96px floor. It affected every dropdown long enough to scroll.
    const onScroll = (e) => { if (e.target !== menu && !(e.target && e.target.nodeType === 1 && menu.contains(e.target))) reflow(); };
    // The menu is no longer inside `wrap`, so it has to be tested separately or
    // pointerdown on an option closes the menu before its click can fire.
    const outside = (e) => { if (!wrap.contains(e.target) && !menu.contains(e.target)) close(); };

    // Keyboard support. The native <select> is hidden, so until now an open menu
    // answered to nothing but Escape - the reader who could not reach an option with
    // the wheel could not reach it with the arrows either, which is how the import
    // picker became a dead end. Arrow keys move an active row (and scroll it into
    // view), Enter/Space takes it, Home/End jump the ends.
    const items = () => Array.prototype.slice.call(menu.querySelectorAll('.nh-sel-item'));
    const setActive = (list, i) => {
      list.forEach((el, n) => el.classList.toggle('nh-active', n === i));
      if (list[i]) list[i].scrollIntoView({ block: 'nearest' });
    };
    const activeIndex = (list) => {
      const i = list.findIndex((el) => el.classList.contains('nh-active'));
      return i >= 0 ? i : list.findIndex((el) => el.classList.contains('nh-on'));
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); return; }
      const list = items();
      if (!list.length) return;
      const cur = activeIndex(list);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); e.stopPropagation();   // or the page scrolls behind the menu
        const next = e.key === 'ArrowDown'
          ? Math.min(list.length - 1, (cur < 0 ? -1 : cur) + 1)
          : Math.max(0, (cur < 0 ? list.length : cur) - 1);
        setActive(list, next);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault(); e.stopPropagation();
        setActive(list, e.key === 'Home' ? 0 : list.length - 1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (cur < 0) return;
        e.preventDefault(); e.stopPropagation();
        list[cur].click();                          // one selection path, not two
        btn.focus();
      }
    };
    const rebuild = () => {
      const opt = sel.options[sel.selectedIndex];
      // Only write the label when it actually changed. Assigning the SAME string
      // still replaces the text node, and in FIREFOX that alone makes the
      // customizations panel's multi-column balancer re-settle on a different
      // solution - measured 8.4px of card movement on every open, with the class
      // toggles, the aria attribute and the body-level menu all ruled out one by one.
      const txt = opt ? opt.textContent : '';
      if (lab.textContent !== txt) lab.textContent = txt;
      menu.textContent = '';
      const addOpt = (o) => {
        const row = document.createElement('div');
        row.className = 'nh-sel-item' + (o.selected ? ' nh-on' : '');
        row.setAttribute('role', 'option');
        row.textContent = o.textContent;
        if (o.style && o.style.fontFamily) row.style.fontFamily = o.style.fontFamily;
        row.addEventListener('click', () => {
          sel.value = o.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          rebuild();
          close();
        });
        menu.appendChild(row);
      };
      Array.prototype.forEach.call(sel.children, (ch) => {
        if (ch.tagName === 'OPTGROUP') {
          const g = document.createElement('div'); g.className = 'nh-sel-group'; g.textContent = ch.label;
          menu.appendChild(g);
          Array.prototype.forEach.call(ch.children, addOpt);
        } else if (ch.tagName === 'OPTION') addOpt(ch);
      });
    };
    btn.addEventListener('click', () => {
      if (wrap.classList.contains('nh-open')) { close(); return; }
      if (nhSelOpen) nhSelOpen();               // only one open at a time
      rebuild();
      wrap.classList.add('nh-open');
      btn.setAttribute('aria-expanded', 'true');
      menu.classList.add('nh-sel-fixed');
      nhSelOpen = close;
      place();
      document.addEventListener('pointerdown', outside, true);
      document.addEventListener('keydown', onKey, true);
      // capture:true so a scroll inside ANY ancestor scroller is seen, not just window
      addEventListener('scroll', onScroll, true);
      addEventListener('resize', reflow, true);
      // Open with the current value in view and armed for the arrow keys.
      const list = items();
      const on = list.findIndex((el) => el.classList.contains('nh-on'));
      if (on >= 0) { list[on].classList.add('nh-active'); list[on].scrollIntoView({ block: 'nearest' }); }
    });
    // The button is a real <button>, so Enter and Space already open the menu; the
    // arrow keys should too, the way a native select does.
    btn.addEventListener('keydown', (e) => {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !wrap.classList.contains('nh-open')) {
        e.preventDefault();
        btn.click();
      }
    });
    sel.addEventListener('change', rebuild);
    // options that arrive async (start-page libraries) refresh the label
    try { new MutationObserver(rebuild).observe(sel, { childList: true, subtree: true }); } catch (e) {}
    rebuild();
  }


  // ######## ported from ABS 2: settings panel (lines 1534-2876) ########
  let nhPanelTab = 'look'; // the panel is rebuilt now and then: stay on the tab
  function nhOwnSaved() { try { return JSON.parse(localStorage.getItem('nh-settings:' + NH3.uid) || '{}') || {}; } catch (e) { return {}; } }

  function createCustomizationsPanel(configPage, hideBranding = false, isConfigPage = false) {
    injectPanelStyles();

    const panel = document.createElement('div');
    panel.id = 'nh-settings-panel';

    const T = panelT();

    const makeSwatch = (c) => `<button type="button" data-color="${c}" class="nh-color-preset w-8 h-8 rounded-full border-2 border-transparent hover:scale-110 transition-transform shadow-md shrink-0" style="background-color: ${c};"></button>`;

    const swatchesHtml = `
      <div style="display: flex; flex-wrap: wrap; gap: 11px; margin-top: 4px; align-items: center;">
        ${presetColors.map(makeSwatch).join('')}
        <label id="nh-custom-color-label" class="relative w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer border-2 border-gray-500 hover:scale-110 transition-transform shadow-md" title="Custom Color" style="background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);">
          <input type="color" id="nh-in-color" class="absolute opacity-0 w-full h-full cursor-pointer" value="${nhSettings.accentColor}">
        </label>
      </div>
    `;

    panel.innerHTML = `
      <div class="nh-head">
        <h1>${T.title}</h1>
        <p>${T.subtitle}</p>
      </div>
      <div class="nh-bar">
        <div id="nh-ptabs" role="tablist"></div>
        <div class="nh-psearch-wrap">
          <span class="material-symbols nh-psearch-ico">search</span>
          <input type="search" id="nh-psearch" placeholder="${T.pSearch}" aria-label="${T.pSearch}" autocomplete="off">
          <button type="button" id="nh-psearch-x" aria-label="clear">×</button>
        </div>
      </div>
      <p class="nh-psearch-none" id="nh-psearch-none">${T.pSearchNone}</p>

      <div class="nh-grid">

        <section class="nh-card">
          <h2 class="nh-card-title">${T.colour}</h2>
          <div class="nh-field">
            <label class="nh-label">${T.modeLabel}</label>
            <div id="nh-mode-buttons"></div>
          </div>
          <div class="nh-divider"></div>
          <div class="nh-field">
            <label class="nh-label">${T.accent}</label>
            ${swatchesHtml}
          </div>
          <div class="nh-divider"></div>
          <div class="nh-field">
            <label class="nh-label">${T.baseTheme}</label>
            <div id="nh-theme-buttons"></div>
          </div>
          <div class="nh-divider"></div>
          <div id="nh-tog-covercolors"></div>
          <p class="nh-hint">${T.ccHint}</p>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.bgCard}</h2>
          <div class="nh-lines">
            <div id="nh-tog-bg"></div>
            <div id="nh-tog-bgmove" data-nh-needs="bg"></div>
            <p class="nh-hint">${T.bgMoveHint}</p>
            <div id="nh-tog-trans"></div>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.fontIcons}</h2>
          <div class="nh-field">
            <label class="nh-label">${T.mainFont}</label>
            <div id="nh-font-buttons"></div>
          </div>
          <div class="nh-divider"></div>
          <div class="nh-field">
            <label class="nh-label">${T.icLabel}</label>
            <div id="nh-icon-buttons"></div>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.mkCard}</h2>
          <div id="nh-marks-ui"></div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.brandCard}</h2>
          <div class="nh-field">
            <label class="nh-label">${T.appName}</label>
            <p class="nh-hint">${T.appNameHint}</p>
            <input type="text" id="nh-in-name" placeholder="audiobookshelf" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other">
          </div>
          <div class="nh-field">
            <label class="nh-label">${T.logoUrl}</label>
            <p class="nh-hint">${T.logoHint}</p>
            <input type="text" id="nh-in-logo" placeholder="https://... ${T.logoOr || 'or'} /_nh/logo.png" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" spellcheck="false">
            <div id="nh-logo-upload-row" style="display:none; align-items:center; gap:10px; margin-top:10px;">
              <input type="file" id="nh-in-logo-file" accept="image/png,image/svg+xml,image/jpeg,image/webp,image/gif,image/avif,image/x-icon" style="display:none">
              <button type="button" id="nh-logo-upload-btn" class="nh-upload-btn">${T.logoUpload || 'Upload from device…'}</button>
              <span id="nh-logo-upload-status" class="nh-hint" style="margin:0;"></span>
            </div>
          </div>
          <div class="nh-lines"><div id="nh-tog-text"></div><div id="nh-tog-colorize"></div></div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.homeRows}</h2>
          <p class="nh-hint" style="margin-top:0;">${T.homeRowsHint}</p>
          <div id="nh-home-rows"></div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.heroCarousel}</h2>
          <div class="nh-lines">
            <div id="nh-tog-herocarousel"></div>
            <div class="nh-row" data-nh-needs="hero"><label class="nh-label" for="nh-in-carousel">${T.carousel}</label><p class="nh-hint">${T.carouselHint}</p><input type="number" id="nh-in-carousel" min="0" step="5"></div>
            <div class="nh-row"><label class="nh-label" id="nh-cr-label"></label><div id="nh-sel-crmode"></div></div>
            <div id="nh-tog-goal"></div>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.rsCard}</h2>
          <div data-nh-needs="stack">
            <div class="nh-lines">
              <div id="nh-tog-customseries"></div>
              <div class="nh-row" data-nh-needs="rs"><label class="nh-label" for="nh-in-series-count">${T.seriesCount}</label><p class="nh-hint">${T.seriesCountHint}</p><input type="number" id="nh-in-series-count" min="1" max="50" step="1"></div>
            </div>
          </div>
          <button type="button" id="nh-need-stack" class="nh-cm-link nh-need" style="display:none;"><span class="material-symbols" aria-hidden="true">arrow_forward</span>${T.seriesCards}</button>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.sideStart}</h2>
          <div class="nh-row"><label class="nh-label">${T.spTitle}</label><p class="nh-hint">${T.spHint}</p><div id="nh-sel-startpage"></div></div>
          <div class="nh-divider"></div>
          <div class="nh-subhead">${T.sidebar}</div>
          <div id="nh-togs-rail" class="nh-lines"></div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.searchFilters}</h2>
          <div class="nh-lines">
            <div id="nh-tog-gsearch"></div>
            <p class="nh-hint">${T.gsHint}</p>
            <div id="nh-tog-modernfilters"></div>
            <p class="nh-hint">${T.mfHint}</p>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.apCard}</h2>
          <div class="nh-lines">
            <div id="nh-tog-keepspeed"></div>
            <p class="nh-hint">${T.ksHint}</p>
            <div class="nh-row"><label class="nh-label">${T.gbLabel}</label><p class="nh-hint">${T.gbHint}</p><div id="nh-sel-back"></div></div>
            <div id="nh-tog-autoplay"></div>
            <p class="nh-hint">${T.apHint}</p>
            <div id="nh-tog-finishedtools"></div>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.coversCard}</h2>
          <div class="nh-lines">
            <div id="nh-tog-versions"></div>
            <p class="nh-hint">${T.vrHint}</p>
            <div id="nh-tog-seriescards"></div>
            <div id="nh-tog-seriesprogress"></div>
            <p class="nh-hint">${T.sprHint}</p>
            <div class="nh-row"><label class="nh-label">${T.scmTitle}</label><p class="nh-hint">${T.scmHint}</p><div id="nh-sel-seriescover"></div></div>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.bsCard}</h2>
          <p class="nh-hint" style="margin-top:0;">${T.bsHint}</p>
          <div class="nh-field" id="nh-booksites"></div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.starsCard}</h2>
          <div class="nh-lines">
            <div id="nh-tog-ratings"></div>
            <p class="nh-hint">${T.ratingsHint}</p>
            <div id="nh-tog-cardstars" data-nh-needs="ratings"></div>
            <div class="nh-row" data-nh-needs="ratings"><label class="nh-label">${T.ssLabel}</label><p class="nh-hint">${T.ssHint}</p><div id="nh-sel-starstep"></div></div>
          </div>
          <div data-nh-needs="ratings">
            <div class="nh-divider"></div>
            <div class="nh-subhead">${T.rlLabel}</div>
            <p class="nh-hint" style="margin-top:0;">${T.rlHint}</p>
            <div id="nh-rating-libs" class="nh-lines"></div>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.impLabel}</h2>
          <p class="nh-hint" style="margin-top:0;">${T.impHint}</p>
          <div class="nh-field" id="nh-imp-mount" data-nh-needs="ratings"></div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.shareCard}</h2>
          <div class="nh-lines">
            <div id="nh-tog-familystats"></div>
            <p class="nh-hint">${T.fsHint}</p>
            <div id="nh-tog-sharereading"></div>
            <p class="nh-hint">${T.srHint}</p>
            <div id="nh-tog-shareratings"></div>
            <div id="nh-tog-ratingname" data-nh-needs="shareratings"></div>
          </div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.hcTitle || PANEL_T.en.hcTitle}</h2>
          <p class="nh-hint" style="margin-top:0;">${T.hcHint}</p>
          <div class="nh-field">
            <label class="nh-label" for="nh-hc-key">${T.hcKeyLbl}</label>
            <div style="display:flex; gap:10px; align-items:center;">
              <input type="password" id="nh-hc-key" placeholder="Bearer eyJ..." autocomplete="new-password" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" style="flex:1;">
              <button type="button" id="nh-hc-save" class="nh-upload-btn">${T.sdSave}</button>
            </div>
          </div>
          <div data-nh-needs="hc">
            <div id="nh-tog-hcsync"></div>
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:12px;">
              <button type="button" id="nh-hc-all" class="nh-upload-btn">${T.hcPushAll}</button>
              <button type="button" id="nh-hc-diff" class="nh-upload-btn">${T.hcPushDiff}</button>
              <button type="button" id="nh-hc-import" class="nh-upload-btn">${T.hcImport}</button>
            </div>
          </div>
          <span class="nh-rt-status" id="nh-hc-status"></span>
          <div id="nh-hc-miss"></div>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.grTitle || PANEL_T.en.grTitle}</h2>
          <p class="nh-hint" style="margin-top:0;">${T.grHint || PANEL_T.en.grHint}</p>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:12px;">
            <button type="button" id="nh-gr-new" class="nh-upload-btn">${T.grNew || PANEL_T.en.grNew}</button>
            <button type="button" id="nh-gr-all" class="nh-upload-btn">${T.grAll || PANEL_T.en.grAll}</button>
          </div>
          <span class="nh-rt-status" id="nh-gr-status"></span>
        </section>

        <section class="nh-card">
          <h2 class="nh-card-title">${T.sgTitle || PANEL_T.en.sgTitle}</h2>
          <p class="nh-hint" style="margin-top:0;">${T.sgHint || PANEL_T.en.sgHint}</p>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:12px;">
            <button type="button" id="nh-sg-new" class="nh-upload-btn">${T.grNew || PANEL_T.en.grNew}</button>
            <button type="button" id="nh-sg-all" class="nh-upload-btn">${T.grAll || PANEL_T.en.grAll}</button>
          </div>
          <span class="nh-rt-status" id="nh-sg-status"></span>
        </section>

      </div>
    `;

    configPage.appendChild(panel);

    ['gr', 'sg'].forEach((k) => ['new', 'all'].forEach((w) => {
      panel.querySelector('#nh-' + k + '-' + w).addEventListener('click', () => nhGrStart(k, w === 'new', panel.querySelector('#nh-' + k + '-status')));
    }));
    renderThemeButtons(panel.querySelector('#nh-theme-buttons'));
    renderFontButtons(panel.querySelector('#nh-font-buttons'));
    nh3IconButtons(panel.querySelector('#nh-icon-buttons'));
    panel.querySelector('#nh-tog-covercolors').appendChild(createToggle(T.ccToggle, 'coverColors'));

    panel.querySelector('#nh-tog-text').appendChild(createToggle(T.showAppName, 'showLogoText'));
    panel.querySelector('#nh-tog-colorize').appendChild(createToggle(T.colorizeLogo, 'colorizeLogo'));

    panel.querySelector('#nh-tog-bg').appendChild(createToggle(T.bgBlur, 'cinematicBg'));
    panel.querySelector('#nh-tog-bgmove').appendChild(createToggle(T.bgMove, 'bgMotion'));
    panel.querySelector('#nh-tog-trans').appendChild(createToggle(T.pgTransitions, 'pageTransitions'));

    // stored as hide*, shown the right way round: on = in the menu
    const railTogs = panel.querySelector('#nh-togs-rail');
    [[T.spViewSeries, 'hideRailSeries'], [T.spViewCollections, 'hideRailCollections'], [T.spViewAuthors, 'hideRailAuthors'],
      [T.rowNarrators, 'hideRailNarrators'], [T.rowStats, 'hideRailStats']].forEach((o) => railTogs.appendChild(createToggle(o[0], o[1], true)));

    nhHomeOrderUI(panel.querySelector('#nh-home-rows'));
    panel.querySelector('#nh-tog-goal').appendChild(createToggle(T.goTitle.replace('{0}', new Date().getFullYear()), 'showGoal'));

    panel.querySelector('#nh-tog-ratings').appendChild(createToggle(T.ratingsToggle || PANEL_T.en.ratingsToggle, 'showRatings'));
    panel.querySelector('#nh-tog-cardstars').appendChild(createToggle(T.cardStars || PANEL_T.en.cardStars, 'showCardRatings'));
    (function () {
      const sel = document.createElement('select');
      sel.className = 'nh-er-select';
      [['1', T.ssFull || PANEL_T.en.ssFull], ['0.5', T.ssHalf || PANEL_T.en.ssHalf], ['0.25', T.ssQuarter || PANEL_T.en.ssQuarter]].forEach((o) => {
        const opt = document.createElement('option');
        opt.value = o[0]; opt.textContent = o[1];
        sel.appendChild(opt);
      });
      sel.value = String(nhStarStep());
      sel.addEventListener('change', () => {
        nhSettings.starStep = parseFloat(sel.value);
        saveSettings();
        // Every star widget caches its own rendered value; drop those signatures
        // so the next tick repaints at the new precision instead of next reload.
        document.querySelectorAll('.nh-cr').forEach((b) => { delete b.dataset.nhCrSig; });
        nhLf.viewSig = '';
        applySettings();
      });
      panel.querySelector('#nh-sel-starstep').appendChild(sel);
      nhSelectify(sel);
    })();
    // Importing writes ratings, so it follows the same admin kill-switch as the
    // rest of the ratings feature rather than offering a button that cannot work.
    (function () {
      const host = panel.querySelector('#nh-imp-mount');
      if (!host) return;
      if (nhIsLocked('showRatings')) {
        host.innerHTML = '<p class="nh-hint" style="margin:0;">' + (T.lockedNote || PANEL_T.en.lockedNote) + '</p>';
        return;
      }
      nhImpMountCard(host);
    })();
    // Per-library ratings. The list is the libraries you can actually see, so a
    // server with one book library gets one row rather than an empty concept.
    (function () {
      const host = panel.querySelector('#nh-rating-libs');
      if (!host) return;
      nhGsLibs().then((libs) => {
        if (!libs || !libs.length) return;
        libs.forEach((lib) => host.appendChild(createLibRatingToggle(lib)));
      });
    })();
    panel.querySelector('#nh-tog-gsearch').appendChild(createToggle(T.gsToggle || PANEL_T.en.gsToggle, 'globalSearch'));
    panel.querySelector('#nh-tog-familystats').appendChild(createToggle(T.fsToggle || PANEL_T.en.fsToggle, 'familyStats'));
    panel.querySelector('#nh-tog-hcsync').appendChild(createToggle(T.hcToggle || PANEL_T.en.hcToggle, 'hcSync'));
    (function wireHardcover() {
      const status = panel.querySelector('#nh-hc-status');
      const miss = panel.querySelector('#nh-hc-miss');
      panel.querySelector('#nh-hc-all').addEventListener('click', () => nhHcBulk(false, status, miss));
      panel.querySelector('#nh-hc-diff').addEventListener('click', () => nhHcBulk(true, status, miss));
      panel.querySelector('#nh-hc-import').addEventListener('click', () => nhHcImportPull(status));
      // Explicit save (Pawel): typing already saves live, but a button that
      // answers with a tick makes "did it take?" a non-question. The key lands
      // in the caller's OWN prefs record - per user by construction.
      const saveBtn = panel.querySelector('#nh-hc-save');
      saveBtn.addEventListener('click', () => {
        nhSettings.hcKey = panel.querySelector('#nh-hc-key').value;
        saveSettings();
        const orig = saveBtn.textContent;
        saveBtn.textContent = '✓';
        setTimeout(() => { saveBtn.textContent = orig; }, 2000);
      });
    })();
    panel.querySelector('#nh-tog-sharereading').appendChild(createToggle(T.srToggle || PANEL_T.en.srToggle, 'shareReading'));
    panel.querySelector('#nh-tog-ratingname').appendChild(createToggle(T.rnToggle || PANEL_T.en.rnToggle, 'shareRatingName'));
    panel.querySelector('#nh-tog-shareratings').appendChild(createToggle(T.rsToggle || PANEL_T.en.rsToggle, 'shareRatings'));
    panel.querySelector('#nh-tog-keepspeed').appendChild(createToggle(T.ksToggle, 'keepSpeed'));
    panel.querySelector('#nh-tog-keepspeed').addEventListener('click', () => setTimeout(() => { if (NH3.mine) NH3.mine.ownRate(); }, 0));
    (function () {
      const sel = document.createElement('select'), sec = (n) => { try { return new Intl.NumberFormat(NH3.lang(), { style: 'unit', unit: 'second', unitDisplay: 'long' }).format(n); } catch (e) { return n + ' s'; } };
      sel.className = 'nh-er-select';
      [0, 3, 5, 10, 15, 20, 30, 60].forEach((n) => { const o = document.createElement('option'); o.value = String(n); o.textContent = n ? sec(n) : T.cmRefOff; sel.appendChild(o); });
      sel.value = String(nhSettings.resumeBack);
      if (!sel.value) sel.value = '5';
      sel.addEventListener('change', () => { nhSettings.resumeBack = Number(sel.value); saveSettings(); });
      panel.querySelector('#nh-sel-back').appendChild(sel);
      nhSelectify(sel);
    })();
    if (NH3.mine) NH3.mine.MARKS.ui(panel.querySelector('#nh-marks-ui'), () => { saveSettings(); applySettings(); }, createToggle);
    panel.querySelector('#nh-tog-versions').appendChild(createToggle(T.vrToggle, 'joinVersions'));
    panel.querySelector('#nh-tog-autoplay').appendChild(createToggle(T.apToggle || PANEL_T.en.apToggle, 'autoplaySeries'));
    panel.querySelector('#nh-tog-finishedtools').appendChild(createToggle(T.fdToggle || PANEL_T.en.fdToggle, 'finishedTools'));
    (function buildBookSites() {
      const host = panel.querySelector('#nh-booksites');
      if (!host) return;
      const lang = getUserLanguage().split('-')[0].toLowerCase();
      const chosen = nhBookSitesSelected().slice();
      const groups = [
        [T.bsGlobal || PANEL_T.en.bsGlobal, NH_BOOK_SITES.filter((x) => x.langs.indexOf('*') !== -1)],
        [T.bsLocal || PANEL_T.en.bsLocal, NH_BOOK_SITES.filter((x) => x.langs.indexOf(lang) !== -1)],
        [T.bsOther || PANEL_T.en.bsOther, NH_BOOK_SITES.filter((x) => x.langs.indexOf('*') === -1 && x.langs.indexOf(lang) === -1)],
      ];
      groups.forEach(function (g, gi) {
        if (!g[1].length) return;
        const fold = gi === 2 ? host.appendChild(document.createElement('details')) : host;
        const h = document.createElement(gi === 2 ? 'summary' : 'div');
        h.className = 'nh-bs-group';
        h.textContent = g[0];
        fold.appendChild(h);
        const wrap = document.createElement('div');
        wrap.className = 'nh-bs-list';
        g[1].forEach(function (site) {
          const lab = document.createElement('label');
          lab.className = 'nh-bs-check';
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = chosen.indexOf(site.id) !== -1;
          cb.addEventListener('change', function () {
            const cur = nhBookSitesSelected().slice();
            const at = cur.indexOf(site.id);
            if (cb.checked && at === -1) cur.push(site.id);
            if (!cb.checked && at !== -1) cur.splice(at, 1);
            nhSettings.bookSites = cur;
            saveSettings();
            document.querySelectorAll('.nh-bs-row').forEach(function (r) { r.dataset.sig = ''; });
          });
          const txt = document.createElement('span');
          txt.textContent = site.name;
          lab.appendChild(cb); lab.appendChild(txt);
          wrap.appendChild(lab);
        });
        fold.appendChild(wrap);
      });
    })();
    (function () {
      const sel = document.createElement('select');
      sel.className = 'nh-er-select';
      const addOpt = (v, txt) => { const o = document.createElement('option'); o.value = v; o.textContent = txt; sel.appendChild(o); };
      addOpt('', T.spDefault || PANEL_T.en.spDefault);
      nhGsLibs().then((libs) => {
        if (!libs) return;
        const views = [
          ['home', T.spViewHome || PANEL_T.en.spViewHome],
          ['bookshelf', T.spViewLibrary || PANEL_T.en.spViewLibrary],
          ['series', T.spViewSeries || PANEL_T.en.spViewSeries],
          ['collections', T.spViewCollections || PANEL_T.en.spViewCollections],
          ['authors', T.spViewAuthors || PANEL_T.en.spViewAuthors]
        ];
        libs.forEach((lib) => views.forEach((v) => addOpt(v[0] + ':' + lib.id, lib.name + ' · ' + v[1])));
        if (nhSettings.startPage && sel.querySelector('option[value="' + nhSettings.startPage + '"]')) sel.value = nhSettings.startPage;
      });
      sel.addEventListener('change', () => { nhSettings.startPage = sel.value; saveSettings(); });
      panel.querySelector('#nh-sel-startpage').appendChild(sel);
      nhSelectify(sel);
    })();
    (function () {
      const sel = document.createElement('select');
      sel.className = 'nh-er-select';
      [['deck', T.scmDeck || PANEL_T.en.scmDeck], ['first', T.scmFirst || PANEL_T.en.scmFirst], ['grid', T.scmGrid || PANEL_T.en.scmGrid], ['off', T.scmOff || PANEL_T.en.scmOff]].forEach((o) => {
        const opt = document.createElement('option');
        opt.value = o[0]; opt.textContent = o[1];
        sel.appendChild(opt);
      });
      sel.value = ['deck', 'first', 'grid', 'off'].indexOf(nhSettings.seriesCoverMode) !== -1 ? nhSettings.seriesCoverMode : 'grid';
      sel.addEventListener('change', () => { nhSettings.seriesCoverMode = sel.value; saveSettings(); });
      panel.querySelector('#nh-sel-seriescover').appendChild(sel);
      nhSelectify(sel);
    })();

    const bindInput = (id, key) => {
      const el = panel.querySelector(id);
      if (nhSettings[key] !== undefined) el.value = nhSettings[key];
      el.addEventListener('input', (e) => {
        nhSettings[key] = el.type === 'number' ? parseInt(e.target.value, 10) : e.target.value;
        saveSettings(); applySettings();
      });
      return el;
    };

    bindInput('#nh-in-name', 'appName');
    bindInput('#nh-hc-key', 'hcKey');
    // The logo URL is NOT bound live like the others (#28): a value only lands
    // in the settings (and syncs to the user's other browsers) once it is empty
    // or a usable image source. Anything else just marks the field.
    const logoInput = panel.querySelector('#nh-in-logo');
    if (nhSettings.logoUrl !== undefined) logoInput.value = nhSettings.logoUrl;
    logoInput.addEventListener('input', () => {
      const raw = logoInput.value.trim();
      const ok = raw === '' ? '' : nhLogoOk(raw);
      logoInput.classList.toggle('nh-in-bad', raw !== '' && !ok);
      if (raw !== '' && !ok) return;
      nhSettings.logoUrl = ok;
      saveSettings(); applySettings();
    });

    logoInput.addEventListener('change', (e) => {
      if (e.target.value.trim() === '') {
        nhSettings.colorizeLogo = false;
        saveSettings(); applySettings();
        const colorizeTogBtn = panel.querySelector('#nh-tog-colorize button');
        if (colorizeTogBtn) colorizeTogBtn.className = 'border rounded-full flex items-center bg-primary border-black-100 justify-start';
      }
    });

    // Logo upload (admin only): browse a device image, PUT it into the /data/nh volume,
    // then point the logo at the same-origin /_nh/logo.<ext> so it renders with NO internet.
    const logoUploadRow = panel.querySelector('#nh-logo-upload-row');
    if (logoUploadRow && isUserAdmin()) {
      logoUploadRow.style.display = 'flex';
      const logoFile = panel.querySelector('#nh-in-logo-file');
      const logoStatus = panel.querySelector('#nh-logo-upload-status');
      panel.querySelector('#nh-logo-upload-btn').addEventListener('click', () => logoFile.click());
      logoFile.addEventListener('change', () => {
        const file = logoFile.files && logoFile.files[0];
        if (!file) return;
        const byMime = { 'image/png': 'png', 'image/svg+xml': 'svg', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico' };
        let ext = byMime[file.type] || (file.name.split('.').pop() || '').toLowerCase();
        if (ext === 'jpeg') ext = 'jpg';
        if (!/^(png|svg|jpg|webp|gif|avif|ico)$/.test(ext)) { logoStatus.textContent = T.logoBadType || PANEL_T.en.logoBadType; logoFile.value = ''; return; }
        if (file.size > 4 * 1024 * 1024) { logoStatus.textContent = T.logoTooBig || PANEL_T.en.logoTooBig; logoFile.value = ''; return; }
        logoStatus.textContent = '…';
        const token = NH3.TOKEN;
        fetch('/_nh/data/logo.' + ext, { method: 'PUT', headers: { 'Authorization': 'Bearer ' + token }, body: file })
          .then((r) => {
            if (!r.ok) { logoStatus.textContent = T.srvErr || PANEL_T.en.srvErr; return; }
            // Cache-bust in the stored URL so the new logo shows at once and re-uploads
            // refresh too (applySettings re-asserts this exact src each tick).
            nhSettings.logoUrl = '/_nh/logo.' + ext + '?v=' + Date.now();
            logoInput.value = nhSettings.logoUrl;
            saveSettings(); applySettings();
            logoStatus.textContent = T.logoUploaded || PANEL_T.en.logoUploaded;
            setTimeout(() => { logoStatus.textContent = ''; }, 2500);
          })
          .catch(() => { logoStatus.textContent = T.srvErr || PANEL_T.en.srvErr; });
        logoFile.value = '';
      });
    }

    bindInput('#nh-in-carousel', 'carouselTiming');
    bindInput('#nh-in-series-count', 'recentSeriesCount');
    panel.querySelector('#nh-tog-customseries').appendChild(createToggle(T.customSeries, 'showCustomRecentSeries'));
    panel.querySelector('#nh-tog-seriescards').appendChild(createToggle(T.seriesCards || PANEL_T.en.seriesCards, 'customSeriesCards'));
    panel.querySelector('#nh-tog-seriesprogress').appendChild(createToggle(T.sprLabel || PANEL_T.en.sprLabel, 'seriesProgressBadge'));
    panel.querySelector('#nh-tog-modernfilters').appendChild(createToggle(T.mfLabel || PANEL_T.en.mfLabel, 'modernFilters'));
    panel.querySelector('#nh-tog-herocarousel').appendChild(createToggle(T.heroCarousel || PANEL_T.en.heroCarousel, 'showHeroCarousel'));
    panel.querySelector('#nh-cr-label').textContent = T.crMode || PANEL_T.en.crMode;
    (function () {
      const sel = document.createElement('select');
      sel.className = 'nh-er-select';
      [['combine', T.crCombine || PANEL_T.en.crCombine], ['separate', T.crSeparate || PANEL_T.en.crSeparate], ['hide', T.crHide || PANEL_T.en.crHide]].forEach(function (o) {
        const opt = document.createElement('option');
        opt.value = o[0]; opt.textContent = o[1];
        sel.appendChild(opt);
      });
      sel.value = nhSettings.continueReadingMode || 'combine';
      sel.addEventListener('change', function () {
        nhSettings.continueReadingMode = sel.value;
        saveSettings(); applySettings();
      });
      panel.querySelector('#nh-sel-crmode').appendChild(sel);
      nhSelectify(sel);
    })();

    const customPicker = panel.querySelector('#nh-in-color');
    customPicker.addEventListener('input', (e) => {
      nhSettings.accentColor = e.target.value;
      saveSettings(); applySettings(); updateSwatchesUI();
    });

    panel.querySelectorAll('.nh-color-preset').forEach(btn => {
      btn.addEventListener('click', (e) => {
        nhSettings.accentColor = e.target.dataset.color;
        customPicker.value = nhSettings.accentColor;
        saveSettings(); applySettings(); updateSwatchesUI();
      });
    });

    updateSwatchesUI();

    if (hideBranding) {
      const brandingCard = panel.querySelector('#nh-in-name');
      if (brandingCard) { const card = brandingCard.closest('.nh-card'); if (card) { card.style.display = 'none'; card.dataset.nhGone = '1'; } }
    }

    const gridEl = panel.querySelector('.nh-grid');

    // Server defaults - admins, config page only (not the quick modal). Saves the
    // current settings to the proxy (/data/nh volume) via an admin-authenticated PUT;
    // nginx injects the file into every page before first paint.
    if (isConfigPage && isUserAdmin()) {
      // What this server offers (Pawel: one card instead of "Redesigned pages" plus
      // "Feature switches"). Every switch reads the same, on = available. Off wins over
      // everybody's own settings. Stored as before: lock* = true, or <page key> = false.
      const featSec = document.createElement('section');
      featSec.className = 'nh-card nh-tab-admin';
      featSec.innerHTML = '<h2 class="nh-card-title">' + T.srvFeat + '</h2>' +
        '<div class="nh-subhead nh-plain">' + T.srvFeatOwn + '</div><div id="nh-srv-feats" class="nh-lines"></div>' +
        '<div class="nh-divider"></div>' +
        '<div class="nh-subhead nh-plain">' + T.srvFeatAll + '</div><p class="nh-hint">' + T.pgHint + '</p><div id="nh-srv-pages" class="nh-lines"></div>' +
        '<span class="nh-rt-status" id="nh-pages-status"></span>';
      gridEl.appendChild(featSec);
      (function serverFeatures() {
        const status = featSec.querySelector('#nh-pages-status');
        const btnCls = (on) => 'border rounded-full flex items-center ' + (on ? 'bg-success border-success justify-end' : 'bg-primary border-black-100 justify-start');
        const isOn = (k) => (NH_LOCKS[k] ? !uiServerSettings[k] : uiServerSettings[k] !== false);
        const fill = (host, list) => list.forEach(function (o) {
          const k = o[0], key = NH_LOCKS[k] || k;
          const row = document.createElement('div');
          row.className = 'flex items-center py-2 cursor-pointer group';
          row.innerHTML = '<div><button type="button" class="' + btnCls(isOn(k)) + '" style="width: 40px; transition: all 0.2s;">' +
            '<span class="rounded-full border border-black-50 shadow-sm bg-white" style="width: 20px; height: 20px;"></span></button></div>' +
            '<p class="pl-4 text-gray-200 group-hover:text-white transition-colors text-sm"></p>';
          row.querySelector('p').textContent = o[1];
          row.addEventListener('click', function () {
            const next = !isOn(k);
            if (next) delete uiServerSettings[k]; else uiServerSettings[k] = !!NH_LOCKS[k];
            row.querySelector('button').className = btnCls(next);
            // back on: this admin's own choice counts again, not the "off" it was held at
            const mine = nhOwnSaved()[key];
            nhSettings[key] = next && mine !== undefined ? mine : next;
            applySettings();
            putServerConfig(Object.assign({}, uiServerSettings), status, '✓');
          });
          host.appendChild(row);
        });
        fill(featSec.querySelector('#nh-srv-feats'), [['lockHeroCarousel', T.heroCarousel], ['lockRatings', T.ratingsToggle], ['lockCardRatings', T.cardStars],
          ['lockGlobalSearch', T.gsToggle], ['cinematicBg', T.bgBlur], ['pageTransitions', T.pgTransitions]]);
        fill(featSec.querySelector('#nh-srv-pages'), [['narratorsCards', T.pgNarrators], ['collectionsPages', T.pgCollections], ['usersCards', T.pgUsers],
          ['statsRanking', T.pgStats], ['accountPhoto', T.pgPhoto]]);
      })();

      const sec = document.createElement('section');
      sec.className = 'nh-card nh-tab-admin';
      sec.innerHTML = '<h2 class="nh-card-title">' + (T.srvTitle || PANEL_T.en.srvTitle) + '</h2>' +
        '<p class="nh-hint" style="margin-bottom:14px;">' + (T.srvHint || PANEL_T.en.srvHint) + '</p>' +
        '<div style="display:flex; gap:12px; flex-wrap:wrap;">' +
        '<button type="button" id="nh-srv-save" style="background: var(--nh-amber, #e0c27a); color: #14110d; border: none; border-radius: 10px; padding: 10px 22px; font-weight: 600; cursor: pointer;">' + (T.srvSave || PANEL_T.en.srvSave) + '</button>' +
        '<button type="button" id="nh-srv-clear" style="background: transparent; color: var(--nh-muted-2, #a99f8f); border: 1px solid var(--nh-hairline, rgba(255,255,255,0.15)); border-radius: 10px; padding: 10px 22px; font-weight: 600; cursor: pointer;">' + (T.srvClear || PANEL_T.en.srvClear) + '</button>' +
        '</div>';
      gridEl.appendChild(sec);

      const flashBtn = function (btn, msg) {
        const orig = btn.dataset.nhOrig || btn.textContent;
        btn.dataset.nhOrig = orig;
        btn.textContent = msg;
        setTimeout(function () { btn.textContent = orig; }, 2500);
      };
      // (nhAbsToken: the prelude's, the cookie handoff placeholder)
      const putServerConfig = function (obj, btn, okText) {
        const clean = {};
        Object.keys(obj).forEach(function (k) {
          const v = obj[k];
          clean[k] = (typeof v === 'string') ? v.replace(/[<>]/g, '') : v;
        });
        return nhSrvQueue(() => fetch('/_nh/data/server-config.json', {
          method: 'PUT',
          headers: { 'Authorization': 'Bearer ' + nhAbsToken(), 'Content-Type': 'application/json' },
          body: JSON.stringify(clean)
        })).then(function (r) {
          flashBtn(btn, r.ok ? okText : (T.srvErr || PANEL_T.en.srvErr));
          if (r.ok && NH3.appIcon) NH3.appIcon(clean); // the installed app's icon follows (phone.js)
        }).catch(function () { flashBtn(btn, T.srvErr || PANEL_T.en.srvErr); });
      };
      // What to include (Pawel): the save used to be all-or-nothing, so making
      // one thing the server default dragged every other current setting along
      // with it. Four areas, all on by default; an UNCHECKED area keeps whatever
      // the server config already holds for those keys rather than overwriting it.
      const NH_SRV_GROUPS = {
        look: ['appName', 'showLogoText', 'colorizeLogo', 'logoUrl', 'accentColor', 'baseTheme', 'mainFont', 'fontScale', 'iconSet', 'coverColors', 'bgMotion',
          'mkShape', 'mkFin', 'mkDnf', 'mkPrg', 'mkFinC', 'mkDnfC', 'mkPrgC', 'mkBar'],
        home: ['carouselTiming', 'showHeroCarousel', 'showCustomRecentSeries', 'recentSeriesCount',
          'continueReadingMode', 'showRateFinished', 'showMarkFinished', 'showUpNext', 'showGoal', 'homeOrder',
          'hideHomeRecentlyAdded', 'hideHomeRecentSeries', 'hideHomeContinueSeries', 'hideHomeListenAgain', 'hideHomeDiscover', 'hideHomeNewAuthors'],
        library: ['hideRailSeries', 'hideRailCollections', 'hideRailAuthors', 'hideRailNarrators', 'hideRailStats', 'startPage',
          'customSeriesCards', 'seriesProgressBadge', 'seriesCoverMode', 'globalSearch', 'modernFilters', 'bookSites', 'autoplaySeries', 'finishedTools', 'keepSpeed', 'resumeBack', 'joinVersions'],
        // rest = every key not claimed above, so new settings are covered
        // automatically instead of silently never becoming saveable.
      };
      const grpRow = document.createElement('div');
      grpRow.id = 'nh-srv-groups';
      const grpLbl = document.createElement('p');
      grpLbl.className = 'nh-hint';
      grpLbl.id = 'nh-srv-pick-lbl'; // a LABEL, not an explanation - the id keeps it out of the "?" popover sweep
      grpLbl.style.margin = '10px 0 4px';
      grpLbl.textContent = T.srvPick || PANEL_T.en.srvPick;
      const grpChecks = {};
      const grpNames = [['look', T.tabLook], ['home', T.spViewHome], ['library', T.spViewLibrary], ['rest', T.srvRest]];
      grpNames.forEach(function (g) {
        const lab = document.createElement('label');
        lab.className = 'nh-srv-grp';
        const cb = document.createElement('input');
        cb.type = 'checkbox'; cb.checked = true;
        grpChecks[g[0]] = cb;
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(' ' + g[1]));
        grpRow.appendChild(lab);
      });
      const btnRow = sec.querySelector('#nh-srv-save').parentElement;
      btnRow.parentElement.insertBefore(grpLbl, btnRow);
      btnRow.parentElement.insertBefore(grpRow, btnRow);

      sec.querySelector('#nh-srv-save').addEventListener('click', function (e) {
        const btn = e.target;
        const claimed = [].concat(NH_SRV_GROUPS.look, NH_SRV_GROUPS.home, NH_SRV_GROUPS.library);
        const pickKey = function (k) {
          if (NH_SRV_GROUPS.look.indexOf(k) >= 0) return grpChecks.look.checked;
          if (NH_SRV_GROUPS.home.indexOf(k) >= 0) return grpChecks.home.checked;
          if (NH_SRV_GROUPS.library.indexOf(k) >= 0) return grpChecks.library.checked;
          return grpChecks.rest.checked;
        };
        // Merge over what is already saved, so an unchecked area is left alone
        // instead of vanishing from the server defaults.
        fetch('/_nh/server-config.json', { headers: { Authorization: 'Bearer ' + nhAbsToken() } })
          .then(function (r) { return r.ok ? r.json() : {}; })
          .catch(function () { return {}; })
          .then(function (existing) {
            const merged = Object.assign({}, existing && typeof existing === 'object' ? existing : {});
            Object.keys(nhSettings).forEach(function (k) { if (pickKey(k)) merged[k] = nhSettings[k]; });
            // keep any active kill-switches alongside the saved defaults
            Object.keys(NH_LOCKS).forEach(function (lk) { if (uiServerSettings[lk]) merged[lk] = true; });
            // runtime-only: never persist the build stamp (see uiServerSettings)
            delete merged.themeVersion;
            // consent stays personal: never save the sharing switches as defaults
            delete merged.familyStats;
            delete merged.shareReading;
            delete merged.shareRatingName;
            delete merged.shareRatings;
            // and never anyone's Hardcover token or its switch (#26)
            delete merged.hcSync;
            delete merged.hcKey;
            delete merged.grDone;
            delete merged.sgDone;
            // the redesigned-pages switches are ADMIN state, not this admin's
            // personal look - a defaults save must not overwrite or drop them
            NH_PAGES_KEYS.forEach(function (k) {
              if (Object.prototype.hasOwnProperty.call(uiServerSettings, k)) merged[k] = uiServerSettings[k];
              else delete merged[k];
            });
            putServerConfig(merged, btn, T.srvSaved || PANEL_T.en.srvSaved);
          });
      });
      sec.querySelector('#nh-srv-clear').addEventListener('click', function (e) {
        const btn = e.target;
        const clean = {};
        fetch('/_nh/data/server-config.json', {
          method: 'PUT',
          headers: { 'Authorization': 'Bearer ' + nhAbsToken(), 'Content-Type': 'application/json' },
          body: JSON.stringify(clean)
        }).then(function (r) {
          if (!r.ok) { flashBtn(btn, T.srvErr || PANEL_T.en.srvErr); return; }
          // Also drop this browser's personal overrides so the admin lands on the
          // true stock look - server clear alone can't touch localStorage.
          try { localStorage.removeItem(nhSettingsKey(nhSetUid)); } catch (err) {}
          nhPrefsPush({ _v: 2 }); // and clear this admin's server-side copy too
          flashBtn(btn, T.srvCleared || PANEL_T.en.srvCleared);
          setTimeout(function () { window.location.reload(); }, 700);
        }).catch(function () { flashBtn(btn, T.srvErr || PANEL_T.en.srvErr); });
      });

      // Social switches (#25): the three server-wide flags plus per-user
      // exclusion. State lives on the proxy (social.json + admin tombstones in
      // both shared stores), so this card only renders what the server answers.
      const socSec = document.createElement('section');
      socSec.className = 'nh-card nh-tab-admin';
      socSec.innerHTML = '<h2 class="nh-card-title">' + T.shareSrv + '</h2>' +
        '<p class="nh-hint" style="margin-bottom:8px;">' + (T.socHint || PANEL_T.en.socHint) + '</p>' +
        '<div id="nh-soc-flags" class="nh-lines"></div>' +
        '<div class="nh-divider"></div>' +
        '<div class="nh-subhead">' + (T.socUsers || PANEL_T.en.socUsers) + '</div>' +
        '<p class="nh-hint" style="margin-top:0;">' + (T.socUsersHint || PANEL_T.en.socUsersHint) + '</p>' +
        '<div id="nh-soc-users"></div><span class="nh-rt-status" id="nh-soc-status"></span>';
      gridEl.appendChild(socSec);
      (function socialCard() {
        const flagsHost = socSec.querySelector('#nh-soc-flags');
        const usersHost = socSec.querySelector('#nh-soc-users');
        const status = socSec.querySelector('#nh-soc-status');
        const tgCls = (on) => 'border rounded-full flex items-center ' + (on ? 'bg-success border-success justify-end' : 'bg-primary border-black-100 justify-start');
        const tgRow = (label, on, dim) =>
          '<div><button type="button" class="' + tgCls(on) + '" style="width: 40px; transition: all 0.2s;' + (dim ? ' opacity: 0.4;' : '') + '">' +
          '<span class="rounded-full border border-black-50 shadow-sm bg-white" style="width: 20px; height: 20px;"></span></button></div>' +
          '<p class="pl-4 text-gray-200 group-hover:text-white transition-colors text-sm"></p>';
        let state = null;   // { eff, cfg, tombs } from the server
        let roster = null;  // active users, for the exclusion list
        const post = (body) => {
          fetch('/_nh/api/social-admin', { method: 'POST', headers: { Authorization: 'Bearer ' + nhAbsToken(), 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) })
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => {
              if (!j) { status.textContent = T.srvErr || PANEL_T.en.srvErr; return; }
              status.textContent = '';
              state = j;
              nhSoc.eff = j.eff; // this admin's session follows immediately
              nhLf.viewSig = '';
              render();
            })
            .catch(() => { status.textContent = T.srvErr || PANEL_T.en.srvErr; });
        };
        const FLAGS = [['time', 'socTime'], ['content', 'socContent'], ['whoReading', 'socWho'], ['names', 'socNames']];
        const render = () => {
          if (!state || !state.eff) return;
          flagsHost.textContent = '';
          FLAGS.forEach((f) => {
            const row = document.createElement('div');
            row.className = 'flex items-center py-2 cursor-pointer group';
            row.innerHTML = tgRow(T[f[1]] || PANEL_T.en[f[1]], !!state.eff[f[0]]);
            row.querySelector('p').textContent = T[f[1]] || PANEL_T.en[f[1]];
            row.addEventListener('click', () => { const set = {}; set[f[0]] = !state.eff[f[0]]; post({ set: set }); });
            flagsHost.appendChild(row);
          });
          usersHost.textContent = '';
          // one column always: two switch cells per row never fit two columns
          // side by side (Pawel tried, twice)
          // Two per-user toggles (Pawel): ranking time and books, mirroring the
          // user's own pair. A user's own opt-out shows dimmed and stays
          // theirs; an admin exclusion is flippable. Old union tombs kept for
          // everything else, per-kind lists drive these switches.
          const tombs = state.tombs || {};
          const kinds = [
            { kind: 'time', icon: 'leaderboard', label: T.socTime || PANEL_T.en.socTime, excl: tombs.exclTime || tombs.excluded || [], opt: tombs.optTime || tombs.optedOut || [] },
            { kind: 'books', icon: 'menu_book', label: T.srToggle || PANEL_T.en.srToggle, excl: tombs.exclBooks || tombs.excluded || [], opt: tombs.optBooks || [] },
            { kind: 'names', icon: 'badge', label: T.socNames || PANEL_T.en.socNames, excl: tombs.exclNames || [], opt: tombs.optNames || [] },
          ];
          (roster || []).forEach((u) => {
            const row = document.createElement('div');
            row.className = 'nh-soc-row flex items-center py-2 group';
            const nm = document.createElement('p');
            nm.className = 'text-gray-200 text-sm';
            nm.style.flex = '1';
            nm.textContent = u.username;
            row.appendChild(nm);
            kinds.forEach((k) => {
              const excluded = k.excl.indexOf(u.id) >= 0;
              const opted = !excluded && k.opt.indexOf(u.id) >= 0;
              const cell = document.createElement('span');
              cell.className = 'nh-soc-tg';
              cell.title = k.label + (opted ? ' · ' + (T.socOpted || PANEL_T.en.socOpted) : '');
              const ico = document.createElement('span');
              ico.className = 'material-symbols nh-soc-ico';
              ico.textContent = k.icon;
              cell.appendChild(ico);
              const btn = document.createElement('span');
              btn.innerHTML = tgRow('', !excluded && !opted, opted);
              const b = btn.querySelector('button');
              if (!opted) {
                b.style.cursor = 'pointer';
                b.addEventListener('click', () => {
                  if (excluded) post({ include: u.id, kind: k.kind });
                  else post({ exclude: u.id, user: u.username, kind: k.kind });
                });
              }
              cell.appendChild(btn.firstChild);
              row.appendChild(cell);
            });
            usersHost.appendChild(row);
          });
        };
        Promise.all([
          fetch('/_nh/api/social-admin', { headers: { Authorization: 'Bearer ' + nhAbsToken() }, credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch('/api/users', { headers: { Authorization: 'Bearer ' + nhAbsToken() } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]).then((res) => {
          state = res[0];
          roster = ((res[1] && (res[1].users || res[1])) || []).filter((u) => u && u.isActive !== false);
          if (!state) { status.textContent = T.srvErr || PANEL_T.en.srvErr; return; }
          render();
        });
      })();

      // Sessions card (Pawel): the last 10 listening sessions across the whole
      // server, with anything active right now pinned on top. Refreshes itself
      // every 30 seconds for as long as the card is on screen.
      // ---- Goodreads ratings card (#27): switch, helper address, discovery ----
      // Book pages fill the map in by themselves, so the controls are the
      // server-wide switch and WHERE the abs-tract helper lives. The address is
      // found by itself when possible (ABS's own metadata-provider list, the
      // compose service name, this host) and saved server-side; nginx reads it
      // per request, no restart.
      const cmSec = document.createElement('section');
      cmSec.className = 'nh-card nh-tab-admin';
      cmSec.innerHTML = '<h2 class="nh-card-title">' + (T.cmTitle || PANEL_T.en.cmTitle) + '</h2>' +
        '<p class="nh-hint" style="margin-top:0;">' + (T.cmHint || PANEL_T.en.cmHint) + '</p>' +
        '<div id="nh-cm-toggle"></div>' +
        '<div class="nh-field"><label class="nh-label">' + (T.cmAddr || PANEL_T.en.cmAddr) + '</label>' +
        '<div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">' +
        '<input type="text" id="nh-cm-url" placeholder="http://abs-tract:5555/goodreads" autocomplete="off" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" spellcheck="false" style="flex:1; min-width:200px;">' +
        '<button type="button" id="nh-cm-save" class="nh-upload-btn">' + (T.sdSave || PANEL_T.en.sdSave) + '</button>' +
        '<button type="button" id="nh-cm-detect" class="nh-upload-btn">' + (T.cmDetect || PANEL_T.en.cmDetect) + '</button>' +
        '</div></div>' +
        '<p class="nh-hint" id="nh-cm-source" style="margin-top:2px;"></p>' +
        '<div id="nh-cm-scan" style="display:none;"><div class="nh-divider"></div>' +
        '<div class="nh-subhead">' + (T.cmScanLibs || PANEL_T.en.cmScanLibs) + '</div>' +
        '<div id="nh-cm-libs" class="nh-cm-libs"></div>' +
        '<div id="nh-cm-scan-all" class="nh-cm-lib nh-cm-all flex items-center py-2 cursor-pointer group" data-on="0"></div>' +
        '<div id="nh-cm-scan-prog" class="nh-cm-prog" style="display:none;"><div class="nh-cm-meta"><span class="nh-cm-pct"></span><span class="nh-cm-cnt"></span></div>' +
        '<div class="nh-cm-bar"><div class="nh-cm-fill"></div></div></div>' +
        '<div id="nh-cm-scan-title" class="nh-cm-scantitle" style="display:none;"></div>' +
        '<div class="nh-cm-actions">' +
        '<button type="button" id="nh-cm-scan-btn" class="nh-upload-btn nh-cm-go">' + (T.cmScan || PANEL_T.en.cmScan) + '</button>' +
        '<button type="button" id="nh-cm-ref-btn" class="nh-upload-btn">' + (T.cmRefNums || PANEL_T.en.cmRefNums) + '</button>' +
        '<button type="button" id="nh-cm-scan-stop" class="nh-upload-btn" style="display:none;">' + (T.cmStop || PANEL_T.en.cmStop) + '</button>' +
        '<span class="nh-rt-status" id="nh-cm-scan-status"></span></div>' +
        '<p class="nh-hint nh-cm-done" id="nh-cm-scan-done"></p>' +
        '<div id="nh-cm-missed" class="nh-cm-missed" style="display:none;"></div>' +
        // #40: fresh numbers for books that already have a match, by hand or on a schedule
        '<div class="nh-cm-refsec"><div class="nh-subhead">' + (T.cmRefAuto || PANEL_T.en.cmRefAuto) + '</div>' +
        '<p class="nh-hint" style="margin-top:0;">' + (T.cmRefHint || PANEL_T.en.cmRefHint) + '</p>' +
        '<div id="nh-cm-ref-sel" class="nh-cm-refsel"></div>' +
        '<div id="nh-cm-ref-recent" class="nh-cm-lib flex items-center py-2 cursor-pointer group" data-on="0"></div>' +
        '<p class="nh-hint" id="nh-cm-ref-last" style="margin-top:4px;"></p></div></div>' +
        '<div id="nh-cm-setup" style="display:none;"><p class="nh-hint" id="nh-cm-setup-hint" style="margin-top:6px;"></p>' +
        '<pre class="nh-cm-code">services:\n  abs-tract:\n    image: ghcr.io/rodzalendo/abs-tract-ratings:latest\n    restart: unless-stopped</pre></div>' +
        '<span class="nh-rt-status" id="nh-cm-status"></span>';
      gridEl.appendChild(cmSec);
      (function communityCard() {
        const status = cmSec.querySelector('#nh-cm-status');
        const srcLine = cmSec.querySelector('#nh-cm-source');
        const setup = cmSec.querySelector('#nh-cm-setup');
        const urlIn = cmSec.querySelector('#nh-cm-url');
        urlIn.value = nhGoodreadsUrl || '';
        cmSec.querySelector('#nh-cm-setup-hint').textContent = T.cmSetup || PANEL_T.en.cmSetup;
        // Whole-library scan (#34): the HELPER runs it. This card uploads the
        // book list once, then only watches (and can stop) the run; another
        // tab, a phone, or the card reopened later all show the same run.
        const scanBox = cmSec.querySelector('#nh-cm-scan');
        const libsHost = cmSec.querySelector('#nh-cm-libs');
        const scanBtn = cmSec.querySelector('#nh-cm-scan-btn');
        const scanStop = cmSec.querySelector('#nh-cm-scan-stop');
        const scanStatus = cmSec.querySelector('#nh-cm-scan-status');
        const scanProg = cmSec.querySelector('#nh-cm-scan-prog');
        const scanTitle = cmSec.querySelector('#nh-cm-scan-title');
        const scanDone = cmSec.querySelector('#nh-cm-scan-done');
        const scanAll = cmSec.querySelector('#nh-cm-scan-all');
        // The same switch rows as every other card (click anywhere on the row).
        const tglCls = (on) => 'border rounded-full flex items-center ' + (on ? 'bg-success border-success justify-end' : 'bg-primary border-black-100 justify-start');
        // The choice is remembered server-side (hobesman: came back to the card
        // mid-scan and every library was ticked again): the switched-OFF
        // libraries and the "everything again" switch live in the server
        // config, so any device shows the same, and a new library starts on.
        const libsOff = () => Array.isArray(uiServerSettings.cmScanLibsOff) ? uiServerSettings.cmScanLibsOff : [];
        const remember = () => {
          uiServerSettings.cmScanLibsOff = Array.from(libsHost.querySelectorAll('.nh-cm-lib[data-on="0"]')).map((r) => r.dataset.id);
          if (scanAll.dataset.on === '1') uiServerSettings.cmScanAll = true; else delete uiServerSettings.cmScanAll;
          putServerConfig(Object.assign({}, uiServerSettings), status, '✓');
        };
        const tglRow = (row, label, on, onChange) => {
          row.dataset.on = on ? '1' : '0';
          row.innerHTML = '<div><button type="button" class="' + tglCls(on) + '" style="width: 40px; transition: all 0.2s;">' +
            '<span class="rounded-full border border-black-50 shadow-sm bg-white" style="width: 20px; height: 20px;"></span></button></div>' +
            '<p class="pl-4 text-gray-200 group-hover:text-white transition-colors text-sm"></p>';
          row.querySelector('p').textContent = label;
          row.addEventListener('click', () => { const next = row.dataset.on !== '1'; row.dataset.on = next ? '1' : '0'; row.querySelector('button').className = tglCls(next); if (onChange) onChange(next); else remember(); });
          return row;
        };
        tglRow(scanAll, T.cmScanAll || PANEL_T.en.cmScanAll, uiServerSettings.cmScanAll === true);
        // Number refresh (#40): the button next to Scan, plus how often it runs
        // by itself and whether only recently added books are re-read. Saved
        // through a fresh read of the server config (nhSrvCfgPatch), so this
        // card never writes back an old copy of everyone else's settings.
        const refBtn = cmSec.querySelector('#nh-cm-ref-btn');
        const refRecent = cmSec.querySelector('#nh-cm-ref-recent');
        const refLast = cmSec.querySelector('#nh-cm-ref-last');
        const paintLast = () => {
          const at = Number(uiServerSettings.cmRefreshAt) || 0;
          let d = '';
          try { d = at ? new Date(at).toLocaleDateString(document.documentElement.lang || undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; } catch (e) { d = at ? new Date(at).toDateString() : ''; }
          refLast.textContent = d ? (T.cmRefLast || PANEL_T.en.cmRefLast).replace('{d}', d) : '';
        };
        paintLast();
        tglRow(refRecent, T.cmRefRecent || PANEL_T.en.cmRefRecent, uiServerSettings.cmRefreshRecent === true, (on) => {
          nhSrvCfgPatch({ cmRefreshRecent: on ? true : undefined }).then((x) => flashBtn(status, x.ok ? '✓' : (T.srvErr || PANEL_T.en.srvErr))).catch(() => {});
        });
        (function () {
          const sel = document.createElement('select');
          sel.className = 'nh-er-select';
          [['0', T.cmRefOff || PANEL_T.en.cmRefOff], ['30', T.cmRefMonthly || PANEL_T.en.cmRefMonthly], ['90', T.cmRef3m || PANEL_T.en.cmRef3m]].forEach((o) => {
            const opt = document.createElement('option');
            opt.value = o[0]; opt.textContent = o[1];
            sel.appendChild(opt);
          });
          const cur = String(Number(uiServerSettings.cmAutoRefresh) || 0);
          sel.value = ['0', '30', '90'].indexOf(cur) >= 0 ? cur : '0';
          sel.addEventListener('change', () => {
            const days = Number(sel.value) || 0;
            const patch = { cmAutoRefresh: days || undefined };
            // switched on: the clock starts now (the button is there for "right now")
            if (days && !Number(uiServerSettings.cmRefreshAt)) patch.cmRefreshAt = Date.now();
            nhSrvCfgPatch(patch).then((x) => { flashBtn(status, x.ok ? '✓' : (T.srvErr || PANEL_T.en.srvErr)); paintLast(); }).catch(() => {});
          });
          cmSec.querySelector('#nh-cm-ref-sel').appendChild(sel);
          nhSelectify(sel);
        })();
        fetch('/api/libraries', { headers: { Authorization: 'Bearer ' + nhSrToken() } }).then((r) => (r.ok ? r.json() : null)).then((j) => {
          ((j && j.libraries) || []).filter((l) => l.mediaType === 'book').forEach((l) => {
            const row = document.createElement('div');
            row.className = 'nh-cm-lib flex items-center py-1 cursor-pointer group';
            row.dataset.id = l.id;
            libsHost.appendChild(tglRow(row, l.name, libsOff().indexOf(l.id) < 0));
          });
        }).catch(() => {});
        // Digits sit in fixed-width slots (tabular numerals + a reserved width
        // from the total) so the line does not jump as the numbers change.
        const setStatus = (done, total, title) => {
          const pct = total ? Math.floor(done * 100 / total) : 0;
          scanProg.querySelector('.nh-cm-pct').textContent = total ? pct + '%' : '…';
          scanProg.querySelector('.nh-cm-cnt').textContent = total ? done + ' / ' + total : '';
          scanProg.querySelector('.nh-cm-fill').style.width = (total ? Math.max(0.5, done * 100 / total).toFixed(1) : 0) + '%';
          scanTitle.textContent = title || ' ';
        };
        const errsText = (n) => (T.cmScanErrs || PANEL_T.en.cmScanErrs).replace('{e}', n);
        // The summary line, built piece by piece so the "N not found" piece
        // can be a button that opens the list of those books (with links).
        const missedBox = cmSec.querySelector('#nh-cm-missed');
        const showMissed = () => {
          if (missedBox.style.display !== 'none') { missedBox.style.display = 'none'; return; }
          missedBox.textContent = '…'; missedBox.style.display = '';
          nhCmScan.missed().then((items) => {
            missedBox.textContent = '';
            items.forEach((b) => {
              const a = document.createElement('a');
              a.className = 'nh-cm-mrow'; a.href = NH3.base + NH3.v3path('/item/' + b.id);
              a.innerHTML = '<span class="nh-cm-mt"></span><span class="nh-cm-ma"></span>';
              a.querySelector('.nh-cm-mt').textContent = b.title || b.id;
              a.querySelector('.nh-cm-ma').textContent = b.author || '';
              a.addEventListener('click', (ev) => { ev.preventDefault(); try { window.$nuxt.$router.push('/item/' + b.id); } catch (e) { location.href = a.href; } });
              missedBox.appendChild(a);
            });
            if (!items.length) missedBox.style.display = 'none';
          });
        };
        // A refresh run reports "updated · no longer on Goodreads" instead.
        const doneTpl = (st) => (st.mode === 'refresh' ? (T.cmRefDone || PANEL_T.en.cmRefDone) : (T.cmScanDone || PANEL_T.en.cmScanDone));
        const summaryText = (st) => {
          let tpl = doneTpl(st);
          if (nhCmScan.skipped == null) tpl = tpl.replace(/\s*·[^·]*\{s\}[^·]*$/, '');
          let s = tpl.replace('{m}', st.matched || 0).replace('{x}', st.missed || 0).replace('{s}', nhCmScan.skipped || 0);
          if (st.errors) s += ' · ' + errsText(st.errors);
          if (st.stopped) s += ' · ' + (T.cmStopped || PANEL_T.en.cmStopped);
          return s;
        };
        const summary = (st) => {
          scanDone.textContent = '';
          missedBox.style.display = 'none';
          let tpl = doneTpl(st);
          // "already had one" is only known by the tab that started the run
          if (nhCmScan.skipped == null) tpl = tpl.replace(/\s*·[^·]*\{s\}[^·]*$/, '');
          const segs = tpl.split(' · ');
          segs.forEach((seg, i) => {
            if (i) scanDone.appendChild(document.createTextNode(' · '));
            const txt = seg.replace('{m}', st.matched || 0).replace('{x}', st.missed || 0).replace('{s}', nhCmScan.skipped || 0);
            if (seg.indexOf('{x}') >= 0 && st.missed > 0) {
              const b = document.createElement('button'); b.type = 'button'; b.className = 'nh-cm-link'; b.textContent = txt;
              b.addEventListener('click', showMissed);
              scanDone.appendChild(b);
            } else scanDone.appendChild(document.createTextNode(txt));
          });
          if (st.errors) scanDone.appendChild(document.createTextNode(' · ' + errsText(st.errors)));
          if (st.stopped) scanDone.appendChild(document.createTextNode(' · ' + (T.cmStopped || PANEL_T.en.cmStopped)));
          return scanDone.textContent;
        };
        const showRunning = (on) => {
          scanBtn.style.display = on ? 'none' : ''; refBtn.style.display = on ? 'none' : ''; scanStop.style.display = on ? '' : 'none';
          scanProg.style.display = on ? '' : 'none'; scanTitle.style.display = on ? '' : 'none';
        };
        let pollT = null, lastSeq = null, holdDone = false, wasOnPage = false;
        const poll = () => {
          clearTimeout(pollT); pollT = null;
          // the status answer can come back before the panel is on the page:
          // try again in a moment; once it has been on the page and is gone, stop
          if (!document.body.contains(cmSec)) { if (!wasOnPage) pollT = setTimeout(poll, 1000); return; }
          wasOnPage = true;
          nhCmScan.status().then((st) => {
            if (!document.body.contains(cmSec)) return;
            if (!st) { pollT = setTimeout(poll, 10000); return; }
            const changed = st.seq !== lastSeq; lastSeq = st.seq;
            if (st.running) {
              holdDone = false;
              showRunning(true); setStatus(st.done, st.total, st.current);
              scanStop.disabled = !!st.stopped; scanStop.textContent = st.stopped ? '…' : (T.cmStop || PANEL_T.en.cmStop);
              scanStatus.textContent = st.errors ? errsText(st.errors) : (st.mode === 'refresh' ? (T.cmRefNums || PANEL_T.en.cmRefNums) + '…' : '');
              if (changed) nhCmScan.sync();
              pollT = setTimeout(poll, 3000);
            } else {
              showRunning(false); scanStatus.textContent = ''; scanStop.disabled = false; scanStop.textContent = T.cmStop || PANEL_T.en.cmStop;
              if (st.total && !holdDone && scanDone.textContent !== summaryText(st)) summary(st);
              if (changed) nhCmScan.sync().then(() => { nhCm.at = 0; nhCm.items = null; nhCmItems(); });
              pollT = setTimeout(poll, 15000); // a run started elsewhere shows up here too
            }
          });
        };
        scanBtn.addEventListener('click', () => {
          const libs = Array.from(libsHost.querySelectorAll('.nh-cm-lib[data-on="1"]')).map((r) => r.dataset.id);
          if (!libs.length || scanBtn.disabled) return;
          scanDone.textContent = ''; scanStatus.textContent = '…'; scanBtn.disabled = true; holdDone = true;
          nhCmScan.start(libs, scanAll.dataset.on === '1').then((r) => {
            scanBtn.disabled = false; scanStatus.textContent = '';
            holdDone = false;
            if (r && r.busy) scanStatus.textContent = T.cmScanBusy || PANEL_T.en.cmScanBusy;
            else if (r && r.nothing) { summary({ matched: 0, missed: 0 }); holdDone = true; } // keep this, not the previous run's line
            lastSeq = null; poll();
          }).catch(() => { scanBtn.disabled = false; holdDone = false; scanStatus.textContent = T.cmGrDown || PANEL_T.en.cmGrDown; });
        });
        refBtn.addEventListener('click', () => {
          const libs = Array.from(libsHost.querySelectorAll('.nh-cm-lib[data-on="1"]')).map((r) => r.dataset.id);
          if (!libs.length || refBtn.disabled) return;
          scanDone.textContent = ''; scanStatus.textContent = '…'; refBtn.disabled = true; holdDone = true;
          nhCmScan.refresh(libs, refRecent.dataset.on === '1').then((r) => {
            refBtn.disabled = false; scanStatus.textContent = '';
            holdDone = false;
            if (r && r.busy) scanStatus.textContent = T.cmScanBusy || PANEL_T.en.cmScanBusy;
            else if (r && r.nothing) { summary({ mode: 'refresh', matched: 0, missed: 0 }); holdDone = true; }
            else nhSrvCfgPatch({ cmRefreshAt: Date.now() }).then(paintLast).catch(() => {}); // a refresh by hand restarts the clock
            lastSeq = null; poll();
          }).catch(() => { refBtn.disabled = false; holdDone = false; scanStatus.textContent = T.cmGrDown || PANEL_T.en.cmGrDown; });
        });
        scanStop.addEventListener('click', () => { scanStop.disabled = true; scanStop.textContent = '…'; nhCmScan.stop().then(poll); });
        // The switch: an admin-owned server flag, absent = on (same shape as the
        // Redesigned pages toggles, so "save server defaults" keeps it).
        const key = 'communityRatings';
        const btnCls = (on) => 'border rounded-full flex items-center ' + (on ? 'bg-success border-success justify-end' : 'bg-primary border-black-100 justify-start');
        const row = document.createElement('div');
        row.className = 'flex items-center py-2 cursor-pointer group';
        row.innerHTML = '<div><button type="button" class="' + btnCls(uiServerSettings[key] !== false) + '" style="width: 40px; transition: all 0.2s;">' +
          '<span class="rounded-full border border-black-50 shadow-sm bg-white" style="width: 20px; height: 20px;"></span></button></div>' +
          '<p class="pl-4 text-gray-200 group-hover:text-white transition-colors text-sm"></p>';
        row.querySelector('p').textContent = T.cmTitle || PANEL_T.en.cmTitle;
        row.addEventListener('click', function () {
          const next = uiServerSettings[key] === false;
          if (next) delete uiServerSettings[key]; else uiServerSettings[key] = false;
          row.querySelector('button').className = btnCls(next);
          nhSettings[key] = next;
          applySettings();
          putServerConfig(Object.assign({}, uiServerSettings), status, '✓');
        });
        cmSec.querySelector('#nh-cm-toggle').appendChild(row);
        // Is the helper there? One question through the relay (which reads the
        // saved address). Without an answer the card shows the setup lines.
        let checkT = null;
        const check = (again) => {
          const n = Number(again) || 0;
          clearTimeout(checkT); checkT = null;
          srcLine.textContent = '…';
          // A tab opened a moment ago may not have its login token yet: every
          // question would come back 401 and the card would call a live
          // helper dead. Wait for the token first.
          if (!nhSrToken() && n < 6) return new Promise((res) => setTimeout(res, 1000)).then(() => check(n + 1));
          const H = { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' };
          const ask = (p) => fetch('/_nh/gr/' + p + '?query=Dune&author=Frank%20Herbert', H);
          // Our helper answers its scan status without touching Goodreads, and
          // that is the "is it there" question: a Goodreads test lookup fails
          // while a scan hogs the shared key and made a live helper look dead.
          // A stock abs-tract (404 there) still gets the Dune question.
          return fetch('/_nh/gr/scan', H).then((r) => (r.ok ? r.json().then(() => { nhCm.gr = true; return 'on'; }) : null)).catch(() => null)
            .then((st) => st || ask('ratings').then((r) => (r.status === 404 ? ask('search') : r))
              .then((r) => { if (r.status === 404) { nhCm.gr = false; return 'off'; } if (!r.ok) return 'down'; return r.json().then((j) => { const m = (j && j.matches) || []; nhCm.gr = true; return m.some((x) => typeof x.goodreadsRatingsCount === 'number') ? 'on' : 'nonum'; }); })
              .catch(() => 'down'))
            .then((st) => {
              const K = { off: 'cmGrOff', down: 'cmGrDown', on: 'cmGrOn', nonum: 'cmGrNoNum' }[st];
              // A hiccup (helper just restarted, busy with a scan, Goodreads
              // slow) is not a verdict: three more tries, spaced out.
              if (st === 'down' && n < 3) return new Promise((res) => setTimeout(res, 3000 + n * 2000)).then(() => check(n + 1));
              srcLine.textContent = (T[K] || PANEL_T.en[K]) + (st === 'on' && urlIn.value ? ' · ' + urlIn.value : '');
              // setup lines only when there is nothing to talk to (or the wrong
              // build); "set up but not answering" keeps asking by itself
              setup.style.display = (st === 'off' || st === 'nonum') ? '' : 'none';
              scanBox.style.display = st === 'on' ? '' : 'none';
              if (st === 'on') poll(); // a run already going shows at once
              if (st === 'down') checkT = setTimeout(() => { if (document.body.contains(cmSec)) check(0); }, 20000);
              return st;
            });
        };
        const saveUrl = (u) => {
          u = String(u || '').trim().replace(/\/+$/, '');
          urlIn.value = u;
          nhCm.gr = null;
          const cfg = Object.assign({}, uiServerSettings);
          if (u) cfg.goodreadsUrl = u;
          // Only ask the relay once the new address is on disk; one retry for
          // a transient hiccup, the helper takes a moment on first contact.
          Promise.resolve(putServerConfig(cfg, status, '✓')).catch(() => {}).then(() => check());
        };
        cmSec.querySelector('#nh-cm-save').addEventListener('click', () => saveUrl(urlIn.value));
        urlIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveUrl(urlIn.value); });
        cmSec.querySelector('#nh-cm-detect').addEventListener('click', () => {
          srcLine.textContent = '…';
          nhCmDiscover().then((hit) => { if (hit) saveUrl(hit); else check(); });
        });
        // First open with nothing saved: look around once by ourselves.
        check().then((st) => { if (st !== 'on' && !urlIn.value) nhCmDiscover().then((hit) => { if (hit) saveUrl(hit); }); });
      })();

      if (NH3.books) gridEl.appendChild(NH3.books.dupCard());

      const sessSec = document.createElement('section');
      sessSec.className = 'nh-card nh-tab-admin';
      sessSec.innerHTML = '<h2 class="nh-card-title">' + (T.seshTitle || PANEL_T.en.seshTitle) + '</h2>' +
        '<div id="nh-sesh-now"></div><div id="nh-sesh-list"></div><span class="nh-rt-status" id="nh-sesh-status"></span>';
      gridEl.appendChild(sessSec);
      (function sessionsCard() {
        const nowHost = sessSec.querySelector('#nh-sesh-now');
        const listHost = sessSec.querySelector('#nh-sesh-list');
        const status = sessSec.querySelector('#nh-sesh-status');
        const NH_SESH_ACTIVE_MS = 2 * 60 * 1000;
        const mkRow = (s2, names, tk, active) => {
          const a = document.createElement('a');
          a.className = 'nh-ys-row nh-sesh-row';
          a.href = NH3.base + NH3.v3path('/item/' + s2.libraryItemId);
          const th = document.createElement('span'); th.className = 'nh-ys-thumb';
          nhThumbBg(th, '/api/items/' + s2.libraryItemId + '/cover?width=80' + (tk ? '&token=' + encodeURIComponent(tk) : ''));
          a.appendChild(th);
          const mid = document.createElement('span'); mid.className = 'nh-ys-mid';
          const nm = document.createElement('span'); nm.className = 'nh-ys-name'; nm.textContent = s2.displayTitle || '?';
          const sub = document.createElement('span'); sub.className = 'nh-sesh-sub';
          const pct = (s2.duration > 0 && s2.currentTime >= 0) ? Math.min(100, Math.round(s2.currentTime / s2.duration * 100)) + '%' : '';
          sub.textContent = [names[s2.userId] || '?', active ? '' : nhRdAgo(s2.updatedAt), pct].filter(Boolean).join(' · ');
          if (active) {
            const dot = document.createElement('span'); dot.className = 'nh-sesh-dot';
            sub.insertBefore(dot, sub.firstChild);
          }
          mid.appendChild(nm); mid.appendChild(sub); a.appendChild(mid);
          return a;
        };
        const load = () => {
          const tk = nhAbsToken();
          if (!tk) return;
          Promise.all([
            // sort params are REQUIRED: the bare endpoint returns OLDEST first
            fetch('/api/sessions?itemsPerPage=10&page=0&sort=updatedAt&desc=1', { headers: { Authorization: 'Bearer ' + tk } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
            fetch('/api/users', { headers: { Authorization: 'Bearer ' + tk } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          ]).then((res) => {
            const sessions = (res[0] && res[0].sessions) || [];
            const names = {};
            (((res[1] && (res[1].users || res[1])) || [])).forEach((u) => { names[u.id] = u.username; });
            if (!sessions.length) { status.textContent = ' '; return; }
            status.textContent = '';
            const cutoff = Date.now() - NH_SESH_ACTIVE_MS;
            const active = sessions.filter((s2) => (s2.updatedAt || 0) >= cutoff);
            const rest = sessions.filter((s2) => (s2.updatedAt || 0) < cutoff);
            nowHost.textContent = '';
            if (active.length) {
              const h = document.createElement('div'); h.className = 'nh-subhead';
              h.textContent = T.seshNow || PANEL_T.en.seshNow;
              nowHost.appendChild(h);
              active.forEach((s2) => nowHost.appendChild(mkRow(s2, names, tk, true)));
            }
            listHost.textContent = '';
            rest.forEach((s2) => listHost.appendChild(mkRow(s2, names, tk, false)));
          });
        };
        load();
        const iv = setInterval(() => {
          if (!sessSec.isConnected) { clearInterval(iv); return; }
          load();
        }, 30 * 1000);
      })();

    }

    // The tabs, for the settings page and the pop-up alike. Every card is found by
    // something only it contains and has a fixed place: tab, column, position. A card
    // nobody placed lands in Library (or Server) instead of disappearing.
    const nhTabs = [
      ['look', T.tabLook, 'palette', [['#nh-theme-buttons', '#nh-tog-bg', '#nh-in-name'], ['#nh-font-buttons', '#nh-marks-ui']]],
      ['home', T.spViewHome, 'home', [['#nh-home-rows'], ['#nh-tog-herocarousel', '#nh-tog-customseries']]],
      ['library', T.spViewLibrary, 'menu_book', [['#nh-togs-rail', '#nh-tog-gsearch'], ['#nh-tog-seriescards', '#nh-tog-autoplay', '#nh-booksites']]],
      ['rate', T.tabRate, 'star', [['#nh-tog-ratings', '#nh-imp-mount', '#nh-gr-new', '#nh-sg-new'], ['#nh-tog-familystats', '#nh-hc-key']]],
      ['server', T.tabServer, 'dns', [['#nh-srv-feats', '#nh-srv-save'], ['#nh-soc-flags', '#nh-sesh-list'], ['#nh-cm-url', '#nh-dup']]],
    ].filter((t) => t[0] !== 'server' || panel.querySelector('.nh-card.nh-tab-admin'));
    const nhShowTab = (id) => {
      if (!nhTabs.some((t) => t[0] === id)) id = 'look';
      nhPanelTab = id;
      panel.dataset.nhTab = id;
      panel.querySelectorAll('.nh-pane').forEach((x) => x.classList.toggle('nh-on', x.dataset.nhGroup === id));
      panel.querySelectorAll('.nh-ptab').forEach((x) => {
        const on = x.dataset.nhGo === id;
        x.classList.toggle('nh-on', on);
        x.setAttribute('aria-selected', String(on));
        x.tabIndex = on ? 0 : -1;
      });
    };
    (function buildTabs() {
      const bar = panel.querySelector('#nh-ptabs');
      const box = panel.querySelector('#nh-psearch');
      nhTabs.forEach((t) => {
        const pane = document.createElement('div');
        pane.className = 'nh-pane';
        pane.dataset.nhGroup = t[0];
        pane.setAttribute('role', 'tabpanel');
        pane.setAttribute('aria-label', t[1]);
        const h = document.createElement('div');
        h.className = 'nh-pane-h'; h.textContent = t[1];
        pane.appendChild(h);
        t[3].forEach((cards) => {
          const col = document.createElement('div');
          col.className = 'nh-pcol';
          cards.forEach((sel) => {
            const el = panel.querySelector(sel);
            const card = el && el.closest('.nh-card');
            if (card) col.appendChild(card);
          });
          pane.appendChild(col);
        });
        gridEl.appendChild(pane);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nh-ptab';
        b.dataset.nhGo = t[0];
        b.setAttribute('role', 'tab');
        b.innerHTML = '<span class="material-symbols" aria-hidden="true">' + t[2] + '</span><span></span>';
        b.lastChild.textContent = t[1];
        b.addEventListener('click', () => {
          if (box.value) { box.value = ''; box.dispatchEvent(new Event('input')); }
          nhShowTab(t[0]);
          b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        });
        bar.appendChild(b);
      });
      bar.addEventListener('keydown', (e) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const all = Array.from(bar.children);
        const next = all[(all.findIndex((x) => x.classList.contains('nh-on')) + step + all.length) % all.length];
        next.click(); next.focus();
      });
      Array.from(gridEl.children).forEach((c) => {
        if (!c.classList.contains('nh-card')) return;
        const pane = gridEl.querySelector('.nh-pane[data-nh-group="' + (c.classList.contains('nh-tab-admin') ? 'server' : 'library') + '"]');
        pane.lastChild.appendChild(c);
      });
      nhShowTab(nhPanelTab);
    })();

    // Search: matching cards from every tab, under their tab's name, matching lines marked.
    (function panelSearch() {
      const box = panel.querySelector('#nh-psearch');
      const clear = panel.querySelector('#nh-psearch-x');
      const none = panel.querySelector('#nh-psearch-none');
      const run = function () {
        const q = box.value.trim().toLowerCase();
        const has = (el) => el.textContent.toLowerCase().indexOf(q) !== -1;
        panel.classList.toggle('nh-searching', !!q);
        panel.querySelectorAll('.nh-hit').forEach((x) => x.classList.remove('nh-hit'));
        let shown = 0;
        panel.querySelectorAll('.nh-pane').forEach(function (pane) {
          let n = 0;
          pane.querySelectorAll('.nh-pcol').forEach(function (col) {
            let c = 0;
            Array.from(col.children).forEach(function (card) {
              if (card.dataset.nhGone) return;
              const hit = !q || has(card);
              card.style.display = hit ? '' : 'none';
              if (hit) c++;
              if (hit && q) card.querySelectorAll('.nh-row, .group:not(.nh-soc-row), .nh-ho-item, .nh-bs-check').forEach((l) => l.classList.toggle('nh-hit', has(l)));
              if (hit && q) card.querySelectorAll('details').forEach((d) => { if (has(d)) d.open = true; });
            });
            col.classList.toggle('nh-empty', !c);
            n += c;
          });
          pane.classList.toggle('nh-found', !!(q && n));
          shown += n;
        });
        none.style.display = (q && !shown) ? 'block' : 'none';
        clear.style.display = q ? 'block' : 'none';
      };
      box.addEventListener('input', run);
      box.addEventListener('search', run);
      clear.addEventListener('click', function () { box.value = ''; run(); box.focus(); });
      run();
    })();

    // Options that only matter while another switch is on are greyed out with it, a switch
    // the server has just closed or opened is redrawn, and screen readers hear on or off.
    const nhNeeds = {
      hero: () => nhSettings.showHeroCarousel !== false,
      stack: () => nhSettings.customSeriesCards !== false,
      rs: () => !!nhSettings.showCustomRecentSeries && !nhSettings.hideHomeRecentSeries,
      bg: () => nhSettings.cinematicBg !== false,
      ratings: () => nhSettings.showRatings !== false,
      shareratings: () => nhSettings.shareRatings !== false,
      hc: () => !!String(nhSettings.hcKey || '').trim(),
    };
    const nhRefresh = () => {
      panel.querySelectorAll('.nh-tgl').forEach((w) => {
        if (w.__nhTog && nhIsLocked(w.__nhTog[1]) !== w.__nhTog[3]) w.replaceWith(createToggle(w.__nhTog[0], w.__nhTog[1], w.__nhTog[2]));
      });
      panel.querySelectorAll('[data-nh-needs]').forEach((el) => {
        const off = !nhNeeds[el.dataset.nhNeeds]();
        el.classList.toggle('nh-dim', off);
        el.inert = off;
      });
      const stack = panel.querySelector('#nh-need-stack');
      if (stack) stack.style.display = nhNeeds.stack() ? 'none' : '';
      panel.querySelectorAll('.group > div > button').forEach((b) => {
        const p = b.closest('.group').querySelector('p');
        b.setAttribute('role', 'switch');
        b.setAttribute('aria-checked', String(b.classList.contains('justify-end')));
        if (p) b.setAttribute('aria-label', p.firstChild ? p.firstChild.textContent.trim() : '');
      });
    };
    ['click', 'change', 'input'].forEach((ev) => panel.addEventListener(ev, () => setTimeout(nhRefresh, 0)));
    panel.querySelector('#nh-need-stack').addEventListener('click', () => {
      nhShowTab('library');
      const b = panel.querySelector('#nh-tog-seriescards button');
      if (b) { b.scrollIntoView({ block: 'center' }); b.focus(); }
    });
    nhRefresh();
    setTimeout(nhRefresh, 1500); // the lists that arrive from the server

    // Every static hint collapses into a "?" popover (Pawel: the panel read
    // like a manual). Status lines and dynamic hosts keep their class but have
    // ids or live inside known containers, so they are skipped.
    (function hintPopovers() {
      panel.querySelectorAll('.nh-card p.nh-hint').forEach((h) => {
        if (h.id || !h.textContent.trim()) return;
        if (h.closest('#nh-hc-miss') || h.closest('#nh-srv-groups') || h.closest('#nh-logo-upload-row')) return;
        const card = h.closest('.nh-card');
        // Anchor priority (Pawel: the ? belongs ON the toggle it explains, not
        // piled on the card title): a label/subhead right above; else the
        // single toggle row in the sibling field (hints usually sit right
        // before or after the field they describe); else the card title.
        const singleRow = (el) => {
          if (!el || el.tagName !== 'DIV') return null;
          const ps = el.querySelectorAll('p.pl-4');
          return ps.length === 1 ? ps[0] : null;
        };
        let anchor = null;
        const prev = h.previousElementSibling;
        if (prev && (prev.classList.contains('nh-label') || prev.classList.contains('nh-subhead'))) anchor = prev;
        if (!anchor) anchor = singleRow(prev);
        if (!anchor) anchor = singleRow(h.nextElementSibling);
        if (!anchor) anchor = card.querySelector('.nh-card-title');
        if (!anchor) return;
        const qm = document.createElement('button');
        qm.type = 'button';
        qm.className = 'nh-qm';
        qm.textContent = '?';
        const pop = document.createElement('span');
        pop.className = 'nh-qm-pop';
        pop.textContent = h.textContent;
        qm.appendChild(pop);
        qm.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const open = qm.classList.contains('nh-qm-open');
          panel.querySelectorAll('.nh-qm-open').forEach((x) => x.classList.remove('nh-qm-open'));
          if (!open) qm.classList.add('nh-qm-open');
        });
        anchor.appendChild(qm);
        h.remove();
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest || !e.target.closest('.nh-qm')) {
          panel.querySelectorAll('.nh-qm-open').forEach((x) => x.classList.remove('nh-qm-open'));
        }
      });
    })();

    return panel;
  }


  // ######## ported from ABS 2: icons and time helpers (lines 3198-3332) ########
  // ==========================================
  // 3. ICONS & TIME HELPERS
  // ==========================================
  const RAIL_ICONS = [
    [/\/bookshelf\/series/,      'layers'],
    [/\/bookshelf\/collections/, 'collections_bookmark'],
    [/\/bookshelf\/authors/,     'groups'],
    [/\/bookshelf$/,             'menu_book'],
    [/\/narrators/,              'mic'],
    [/\/stats/,                  'bar_chart'],
    [/\/library\/[^/]+$/,        'home'],
  ];

  // This used to rewrite the icon span's className + textContent once per link
  // and stamp it done. Both halves were wrong. Vue owns that text node and keeps
  // a reference to the one it created, so overwriting it leaves the reference
  // dangling: Vue can no longer remove the text when it recycles the same <a>
  // for a different library, and a podcast library ended up drawing the book
  // library's "groups" ligature over its podcast icon (github #3). The stamp
  // then guaranteed the stale glyph was never revisited.
  // Now: the glyph is a data attribute painted by CSS (::before, invisible to
  // the vdom), the native text is only hidden, and the mapping is re-resolved
  // from the current href every tick so a recycled link corrects itself.
  function remapRailIcons() {
    document.querySelectorAll('#siderail-buttons-container a').forEach((a) => {
      const span = a.querySelector('span.material-symbols, span.abs-icons');
      if (!span) return;
      const href = a.getAttribute('href') || '';
      const match = RAIL_ICONS.find(([re]) => re.test(href));
      // Entries ABS draws from its own icon font (the podcast library's "Add")
      // already have an icon and no text - leave them exactly as they are.
      const glyph = (match && !span.classList.contains('abs-icons')) ? match[1] : '';
      if ((span.dataset.nhGlyph || '') === glyph) {
        // Vue rewrites className wholesale when the class binding changes, which
        // drops our marker while the attribute survives; re-assert it.
        if (glyph) span.classList.add('nh-rail-icon');
        return;
      }
      if (glyph) { span.dataset.nhGlyph = glyph; span.classList.add('nh-rail-icon'); }
      else { delete span.dataset.nhGlyph; span.classList.remove('nh-rail-icon'); }
    });
  }

  // The appbar's account button shows only a name; give it the user's photo
  // (Pawel). Vue owns that button, so re-check the circle is still there every
  // tick rather than trusting a stamp.
  function nhAccountAvatar() {
    if (nhSettings.accountPhoto === false) return;
    const link = document.querySelector('a[href$="/account"]');
    if (!link) return;
    const nameSpan = link.querySelector('span.items-center') || link.firstElementChild;
    if (!nameSpan) return;
    const uid = nhHeroUser();
    if (!uid) return;
    nhScFetch(); // avatars map
    const sig = uid + ':' + ((nhSc.avatars && nhSc.avatars[uid]) || '') + ':' + (nhSc.ts || 0);
    let av = nameSpan.querySelector('.nh-acc-av');
    if (av && nameSpan.dataset.nhAv === sig) return;
    nameSpan.dataset.nhAv = sig;
    if (av) av.remove();
    av = document.createElement('span');
    av.className = 'nh-acc-av';
    let uname = '';
    try { uname = (window.$nuxt.$store.state.user.user.username) || ''; } catch (e) {}
    av.textContent = (uname || '?').charAt(0).toUpperCase();
    nhAvatarInto(av, uid);
    nameSpan.insertBefore(av, nameSpan.firstChild);
  }

  function localizeRail() {
    const lang = getUserLanguage().split('-')[0].toLowerCase();
    if (lang !== 'pl') return;
    document.querySelectorAll('#siderail-buttons-container a').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!/\/library\/[^/]+$/.test(href)) return;
      a.querySelectorAll('p, .truncate, span:not(.material-symbols):not(.abs-icons)').forEach((el) => {
        if (el.textContent.trim() === 'Strona główna') el.textContent = 'Start';
      });
    });
  }

  function formatTime(sec) {
    if (!sec || isNaN(sec) || sec <= 0) return '0m';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m`;
    return `${m}m`;
  }

  // Phones: the hero must fit the first screen whole - no CTA or shadow lip
  // past the fold (Pawel). The cover is the one flexible block, so overflow is
  // taken out of it via a CSS var on the CONTAINER (every slide shares it, so
  // all slides keep one size); an extreme shortfall also tightens the
  // description to two lines. innerHeight at load is the small viewport
  // (browser chrome visible), so the worst case is what gets measured.
  function nhHeroFit(cont) {
    cont = cont || document.getElementById('nh-hero-container');
    if (!cont) return;
    // Two measured passes: the first takes the overflow out of the cover (and
    // tightens the description when that cannot cover it); the second measures
    // the REAL post-reflow height and trims the remainder, down to a hard
    // 64px cover. Bounded - never a resize loop.
    const overBy = () => {
      const r = cont.getBoundingClientRect();
      const scroller = cont.closest('.overflow-y-auto');
      const unscrolledTop = r.top + (scroller ? scroller.scrollTop : 0);
      return r.height - (innerHeight - unscrolledTop - 12);
    };
    const apply = () => {
      if (!document.contains(cont)) return;
      cont.style.removeProperty('--nh-hero-cover-h');
      cont.classList.remove('nh-hero-tight');
      if (innerWidth > 640) return;
      const img = cont.querySelector('.nh-hero-banner img.nh-hero-cover');
      if (!img) return;
      const over = overBy();
      if (over <= 0) return;
      const ih = img.getBoundingClientRect().height || 0;
      let target = Math.max(64, ih - over);
      cont.style.setProperty('--nh-hero-cover-h', Math.round(target) + 'px');
      if (ih - target < over) cont.classList.add('nh-hero-tight');
      requestAnimationFrame(() => {
        if (!document.contains(cont)) return;
        const still = overBy();
        if (still > 0) {
          target = Math.max(64, target - still);
          cont.style.setProperty('--nh-hero-cover-h', Math.round(target) + 'px');
        }
      });
    };
    requestAnimationFrame(() => requestAnimationFrame(apply));
  }
  let nhHeroFitT = null;
  window.addEventListener('resize', () => { clearTimeout(nhHeroFitT); nhHeroFitT = setTimeout(() => nhHeroFit(), 200); });


  // ######## ported from ABS 2: home hero carousel (lines 3333-3951) ########
  // ==========================================
  // 4. HERO CAROUSEL INJECTION
  // ==========================================
  async function buildSlideData(card, t) {
    let title = card.querySelector('[cy-id="title"]')?.textContent.trim() || t.unknown;
    let author = card.querySelector('[cy-id="line2"]')?.textContent.trim() || "";
    let coverUrl = "";
    let id = null;

    id = nhCardItemId(card);
    const coverImg = card.querySelector('img[cy-id="coverImage"], img');
    if (coverImg && coverImg.src) {
      try {
        const urlObj = new URL(coverImg.src, window.location.origin);
        urlObj.searchParams.set('width', '800');
        coverUrl = urlObj.toString();
      } catch(e) {
        coverUrl = coverImg.src;
      }
    }

    let hasAudio = true;
    let hasEbook = false;

    let leftSideText = "0%";
    let rightSideText = `0m ${t.left}`;
    let progressPercent = 0;
    let tagsHtml = "";
    let description = t.fallbackDesc;

    if (id) {
      let basePath = '/';
      try { basePath = window.__NUXT__.config.routerBasePath || '/'; } catch (e) {}
      if (!basePath.endsWith('/')) basePath += '/';
      const apiUrl = basePath + 'api/items/' + id + '?expanded=1&include=progress';

      const token = NH3.TOKEN;

      try {
        const headersOpt = token ? { 'Authorization': 'Bearer ' + token } : {};
        const res = await fetch(apiUrl, { headers: headersOpt, credentials: 'include' });

        if (res.ok) {
          const itemData = await res.json();

          if (itemData.media?.metadata?.title) title = itemData.media.metadata.title;
          if (itemData.media?.metadata?.authorName) author = itemData.media.metadata.authorName;

          const descRaw = itemData.media?.metadata?.description;
          if (descRaw) {
            description = nhHtmlToText(descRaw);
            if (description.length > 450) description = description.substring(0, 445) + '...';
          }

          let durationSec = 0;
          let playedSec = 0;

          try {
            const vuexStr = localStorage.getItem('vuex');
            if (vuexStr) {
              const vuexData = JSON.parse(vuexStr);
              const mpList = vuexData?.user?.mediaProgress || [];
              const localProg = mpList.find(p => p.libraryItemId === id);
              if (localProg) {
                 if (localProg.duration) durationSec = Number(localProg.duration);
                 if (localProg.currentTime) playedSec = Number(localProg.currentTime);
                 if (localProg.progress) progressPercent = Number(localProg.progress) * 100;
              }
            }
          } catch(e) {}

          if (!durationSec) durationSec = Number(itemData.media?.duration) || Number(itemData.media?.metadata?.duration) || 0;

          const nhEbookFormat = itemData.media?.ebookFormat || itemData.media?.ebookFile?.ebookFormat || '';
          hasAudio = Number(itemData.media?.duration) > 0;
          hasEbook = !!nhEbookFormat;
          const isEbookOnly = !hasAudio && hasEbook;

          const ump = itemData.userMediaProgress;
          if (ump) {
            if (ump.currentTime != null && !playedSec) playedSec = Number(ump.currentTime);
            if (ump.progress != null && !progressPercent) progressPercent = Number(ump.progress) * 100;
            if (isEbookOnly && ump.ebookProgress != null && !progressPercent) progressPercent = Number(ump.ebookProgress) * 100;
          }

          if (!progressPercent) {
             const pDiv = card.querySelector('.bg-yellow-400.absolute.bottom-0, [cy-id="progressBar"]');
             if (pDiv && pDiv.style.width) {
               const w = pDiv.style.width;
               progressPercent = w.includes('%') ? parseFloat(w) : (parseFloat(w) / (card.offsetWidth || 192)) * 100;
             }
          }
          if (!playedSec && durationSec > 0 && progressPercent > 0) {
            playedSec = durationSec * (progressPercent / 100);
          }

          if (isNaN(playedSec)) playedSec = 0;
          if (isNaN(durationSec)) durationSec = 0;
          if (isNaN(progressPercent)) progressPercent = 0;
          if (playedSec > durationSec) playedSec = durationSec;

          const leftSec = Math.max(0, durationSec - playedSec);

          leftSideText = `${Math.round(progressPercent)}%`;
          // Ebooks have no time axis: show only the percentage, no "0m left".
          rightSideText = isEbookOnly ? '' : (leftSec > 0 ? `${formatTime(leftSec)} ${t.left}` : `0m ${t.left}`);
          if (isEbookOnly && description === t.fallbackDesc) description = t.pickup + '.';

          const tags = [];
          if (durationSec > 0) tags.push(formatTime(durationSec));
          if (isEbookOnly && nhEbookFormat) tags.push(String(nhEbookFormat).toUpperCase());

          const narrator = itemData.media?.metadata?.narratorName;
          // a full cast is not a tag any more, it filled two lines (Pawel): one or two names only
          if (narrator && String(narrator).split(',').length <= 2) tags.push(`${t.narratedBy} ${narrator}`);

          const genres = itemData.media?.metadata?.genres || [];
          if (genres.length > 0) tags.push(genres[0]);

          if (tags.length > 0) {
            // Narrator and genre are item metadata, so they are ESCAPED here. They used
            // to be interpolated raw, which made a genre or a narrator name a script
            // injection into everyone's home page (see slideInner).
            tagsHtml = tags.map(tag => `<span style="background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.16); padding: 4px 14px; border-radius: 20px; font-size: 0.90rem; color: #ffffff; backdrop-filter: blur(4px);">${escapeHtmlNH(tag)}</span>`).join('');
          }
        }
      } catch (e) {}
    }

    return { card, id, title, author, coverUrl, leftSideText, rightSideText, progressPercent, tagsHtml, description, hasAudio, hasEbook };
  }

  // ---- hero snapshot cache (B2) -------------------------------------------
  // The carousel used to wait a full item-fetch before it could paint. We keep a
  // per-library localStorage snapshot of the last visit's slides keyed by item id,
  // paint from it the instant the Continue Listening cards are in the DOM, then
  // refresh every slide in the background and patch the fields in place.
  // 3: tagsHtml is escaped as of the metadata-escaping fix. A snapshot written by an
  // earlier build holds UNESCAPED markup and is re-injected verbatim on the next
  // visit, so those records have to be thrown away rather than trusted.
  const NH_HERO_CACHE_V = 3;
  const NH_HERO_CACHE_TTL = 14 * 24 * 3600 * 1000;

  // The card's library-item id, synchronously. The card's own element id is only
  // positional (`book-card-3`), so the Vue instance is the reliable source; the cover
  // URL is the fallback, and it is EMPTY for books without a cover (ABS serves
  // book_placeholder.jpg) - which is why the id has to come from Vue first.
  function nhCardItemId(card) {
    if (!card) return null;
    const li = NH3.itemOf(card);
    if (li && li.id) return li.id;
    const img = card.querySelector('img');
    const m = img && img.getAttribute('src') && img.getAttribute('src').match(/\/api\/items\/([^/?#]+)\/cover/);
    return m ? m[1] : null;
  }

  function nhHeroCacheKey() { return 'nh-hero-cache:' + (getLibIdNH() || 'default'); }

  // ---------- scroll arrows for OUR shelves (GitHub #21) ----------
  // ABS puts a pair of round arrow buttons in each shelf's header, beside the
  // title. Our own rows (Recent Series, Rate what you finished) are built from
  // scratch and so never got them, which left their last items unreachable
  // without a trackpad swipe.
  // Same placement and size as ABS's, but shown only when the strip actually
  // overflows, and the one that cannot move is dimmed. Inline SVG chevrons rather
  // than material-symbols ligatures, which do not substitute in injected markup on
  // every build (learned on staging, where they rendered as the literal word).
  const NH_SA_CHEV = {
    left: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  };
  function nhShelfArrows(row, headingSel, scrollerSel) {
    if (!row) return;
    const heading = row.querySelector(headingSel);
    const scroller = row.querySelector(scrollerSel);
    if (!heading || !scroller) return;

    let bar = row.querySelector(':scope > .nh-sa-head');
    if (!bar) {
      // Wrap the existing heading so the buttons can sit on the same line without
      // the heading's own margins being disturbed.
      bar = document.createElement('div');
      bar.className = 'nh-sa-head';
      heading.parentNode.insertBefore(bar, heading);
      bar.appendChild(heading);
      const mk = (dir) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nh-sa-btn nh-sa-' + dir;
        b.innerHTML = NH_SA_CHEV[dir];
        b.setAttribute('aria-label', nhAbsString(dir === 'left' ? 'ButtonPrevious' : 'ButtonNext', dir === 'left' ? 'Scroll left' : 'Scroll right'));
        b.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const step = Math.max(160, Math.round(scroller.clientWidth * 0.9));
          scroller.scrollBy({ left: dir === 'left' ? -step : step, behavior: 'smooth' });
        });
        return b;
      };
      const group = document.createElement('div');
      group.className = 'nh-sa-btns';
      group.appendChild(mk('left'));
      group.appendChild(mk('right'));
      bar.appendChild(group);
      const sync = () => nhShelfArrowsSync(row, scroller);
      scroller.addEventListener('scroll', sync, { passive: true });
      window.addEventListener('resize', sync);
    }
    nhShelfArrowsSync(row, scroller);
  }
  // Re-measure from the tick. The first sync runs the moment the row is built,
  // when the strip has not laid out yet and reads as no-overflow, so the arrows
  // never appeared. Idempotent: classList.toggle to the state it is already in
  // mutates nothing, so this cannot feed the mutation-observer loop.
  function nhShelfArrowsTick() {
    [['nh-recent-series-row', '.nh-rs-scroll'], ['nh-rate-finished-row', '.nh-rf-scroll']].forEach((pair) => {
      const row = document.getElementById(pair[0]);
      if (!row) return;
      const scroller = row.querySelector(pair[1]);
      if (scroller) nhShelfArrowsSync(row, scroller);
    });
  }
  function nhShelfArrowsSync(row, scroller) {
    const bar = row.querySelector(':scope > .nh-sa-head');
    if (!bar) return;
    const max = scroller.scrollWidth - scroller.clientWidth;
    // 4px of slack: sub-pixel widths leave a permanent 1-2px "overflow" that would
    // otherwise show arrows on a shelf that has nothing to scroll.
    bar.classList.toggle('nh-sa-on', max > 4);
    const l = bar.querySelector('.nh-sa-left');
    const r = bar.querySelector('.nh-sa-right');
    if (l) l.classList.toggle('nh-sa-off', scroller.scrollLeft <= 2);
    if (r) r.classList.toggle('nh-sa-off', scroller.scrollLeft >= max - 2);
  }

  // ---------- carousel: reset progress on a slide (GitHub #18) ----------
  // The carousel replaced the Continue Listening shelf, and ABS's per-card menu went
  // with it, so there was no way to drop a book you started by accident short of
  // switching the shelf back on in settings. This is the same action as the X beside
  // the progress bar on the book page: DELETE the media-progress RECORD.
  // NOTE the id: the route is /api/me/progress/:id where :id is the PROGRESS RECORD
  // id, not the libraryItemId. Passing the item id 404s (verified against ABS 2.36's
  // MeController.removeMediaProgress, which looks the record up by its own id).
  const nhHeroDropped = new Set();

  // Two choices now (GitHub #20): take the book off the shelf and keep your place,
  // which is what stock ABS does, or that plus reset your progress. Only these two
  // strings are ours. "Remove from Continue Listening" and Cancel come from ABS's
  // own table, already correct everywhere and always matching the shelf label.
  const NH_HERO_ASK = {
    en: 'What would you like to do with this book?',
    pl: 'Co chcesz zrobić z tą książką?',
    de: 'Was möchtest du mit diesem Buch machen?',
    fr: 'Que voulez-vous faire de ce livre ?',
    es: '¿Qué quieres hacer con este libro?',
    it: 'Cosa vuoi fare con questo libro?',
    pt: 'O que quer fazer com este livro?',
    nl: 'Wat wil je met dit boek doen?',
    cs: 'Co chceš s touto knihou udělat?',
    sk: 'Čo chceš s touto knihou urobiť?',
    da: 'Hvad vil du gøre med denne bog?',
    sv: 'Vad vill du göra med den här boken?',
    no: 'Hva vil du gjøre med denne boken?',
    fi: 'Mitä haluat tehdä tälle kirjalle?',
    ru: 'Что сделать с этой книгой?',
    uk: 'Що зробити з цією книгою?',
    be: 'Што зрабіць з гэтай кнігай?',
    bg: 'Какво искате да направите с тази книга?',
    hr: 'Što želiš učiniti s ovom knjigom?',
    sl: 'Kaj želiš narediti s to knjigo?',
    hu: 'Mit szeretnél tenni ezzel a könyvvel?',
    ro: 'Ce vrei să faci cu această carte?',
    lt: 'Ką norite padaryti su šia knyga?',
    lv: 'Ko vēlies darīt ar šo grāmatu?',
    et: 'Mida soovid selle raamatuga teha?',
    el: 'Τι θέλετε να κάνετε με αυτό το βιβλίο;',
    tr: 'Bu kitapla ne yapmak istersiniz?',
    ca: 'Què vols fer amb aquest llibre?',
    eu: 'Zer egin nahi duzu liburu honekin?',
    is: 'Hvað viltu gera við þessa bók?',
    ja: 'この本をどうしますか？',
    ko: '이 책을 어떻게 할까요?',
    zh: '想对这本书做什么？',
    ar: 'ماذا تريد أن تفعل بهذا الكتاب؟',
    he: 'מה לעשות עם הספר הזה?',
    fa: 'می‌خواهید با این کتاب چه کار کنید؟',
    hi: 'इस किताब का क्या करना चाहेंगे?',
    bn: 'এই বইটি নিয়ে কী করতে চান?',
    gu: 'આ પુસ્તકનું શું કરવા માંગો છો?',
    vi: 'Bạn muốn làm gì với cuốn sách này?',
  };
  const NH_HERO_RESET_BTN = {
    en: 'Remove and reset progress',
    pl: 'Usuń i zresetuj postęp',
    de: 'Entfernen und Fortschritt zurücksetzen',
    fr: 'Retirer et réinitialiser la progression',
    es: 'Quitar y restablecer el progreso',
    it: 'Rimuovi e azzera i progressi',
    pt: 'Remover e repor o progresso',
    nl: 'Verwijderen en voortgang wissen',
    cs: 'Odebrat a resetovat postup',
    sk: 'Odstrániť a resetovať postup',
    da: 'Fjern og nulstil fremgang',
    sv: 'Ta bort och nollställ framsteg',
    no: 'Fjern og nullstill fremgang',
    fi: 'Poista ja nollaa edistyminen',
    ru: 'Убрать и сбросить прогресс',
    uk: 'Прибрати і скинути прогрес',
    be: 'Прыбраць і скінуць прагрэс',
    bg: 'Премахни и нулирай напредъка',
    hr: 'Ukloni i poništi napredak',
    sl: 'Odstrani in ponastavi napredek',
    hu: 'Eltávolítás és haladás törlése',
    ro: 'Elimină și resetează progresul',
    lt: 'Pašalinti ir atstatyti progresą',
    lv: 'Noņemt un atiestatīt progresu',
    et: 'Eemalda ja lähtesta edenemine',
    el: 'Αφαίρεση και μηδενισμός προόδου',
    tr: 'Kaldır ve ilerlemeyi sıfırla',
    ca: 'Treu i restableix el progrés',
    eu: 'Kendu eta aurrerapena berrezarri',
    is: 'Fjarlægja og núllstilla framvindu',
    ja: '削除して進捗をリセット',
    ko: '제거하고 진행 상황 초기화',
    zh: '移除并重置进度',
    ar: 'إزالة وإعادة تعيين التقدم',
    he: 'הסרה ואיפוס ההתקדמות',
    fa: 'حذف و بازنشانی پیشرفت',
    hi: 'हटाएँ और प्रगति रीसेट करें',
    bn: 'সরান এবং অগ্রগতি রিসেট করুন',
    gu: 'દૂર કરો અને પ્રગતિ રીસેટ કરો',
    vi: 'Gỡ và đặt lại tiến độ',
  };

  function nhAbsString(key, fallback) {
    try {
      const v = window.$nuxt && window.$nuxt.$strings && window.$nuxt.$strings[key];
      if (v) return v;
    } catch (e) {}
    return fallback;
  }
  // `ebook` picks the Continue READING strings, since that is the shelf an
  // ebook-only slide actually came from.
  // Calls back with 'hide' (take it off the shelf, keep your place, which is what
  // stock ABS does) or 'reset' (that plus discard your progress).
  function nhHeroConfirm(isEbook, onChoice) {
    const lang = getUserLanguage().split('-')[0].toLowerCase();
    const msg = NH_HERO_ASK[lang] || NH_HERO_ASK.en;
    const hideLabel = isEbook
      ? nhAbsString('ButtonRemoveFromContinueReading', 'Remove from Continue Reading')
      : nhAbsString('ButtonRemoveFromContinueListening', 'Remove from Continue Listening');
    const resetLabel = NH_HERO_RESET_BTN[lang] || NH_HERO_RESET_BTN.en;

    const old = document.getElementById('nh-hx-modal');
    if (old) old.remove();
    const overlay = document.createElement('div');
    overlay.id = 'nh-hx-modal';
    const bg = document.createElement('div');
    bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div');
    box.className = 'nh-rt-modal-box';
    const close = () => {
      overlay.remove();
      document.removeEventListener('keydown', onKey, true);
    };
    // Enter takes the SAFE option. There are two actions now and one of them
    // discards your place, so a stray Enter must not be the destructive one.
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'Enter') { e.stopPropagation(); close(); onChoice('hide'); }
    };
    bg.addEventListener('click', close);
    document.addEventListener('keydown', onKey, true);

    const p = document.createElement('p');
    p.className = 'nh-hx-msg';
    p.textContent = msg;
    box.appendChild(p);

    const row = document.createElement('div');
    row.className = 'nh-hx-actions';
    const no = document.createElement('button');
    no.type = 'button';
    no.className = 'nh-hx-btn nh-hx-cancel';
    no.textContent = nhAbsString('ButtonCancel', 'Cancel');
    no.addEventListener('click', close);
    // Keeps your place. Stock ABS's own behaviour, so it is the default here too.
    const hide = document.createElement('button');
    hide.type = 'button';
    hide.className = 'nh-hx-btn nh-hx-hide';
    hide.textContent = hideLabel;
    hide.addEventListener('click', () => { close(); onChoice('hide'); });
    // Also throws your place away, so it is styled as the weightier of the two.
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'nh-hx-btn nh-hx-reset';
    reset.textContent = resetLabel;
    reset.addEventListener('click', () => { close(); onChoice('reset'); });
    row.appendChild(no);
    row.appendChild(reset);
    row.appendChild(hide);
    box.appendChild(row);

    overlay.appendChild(bg);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    try { hide.focus(); } catch (e) {}
  }

  // Take it off the shelf but keep where you got to. ABS's own action, and the same
  // :id rule as the delete: the PROGRESS RECORD id, not the libraryItemId.
  function nhHeroHide(itemId, done) {
    const pid = nhHeroProgressId(itemId);
    const tok = nhSrToken();
    if (!pid || !tok) { if (done) done(false); return; }
    fetch('/api/me/progress/' + encodeURIComponent(pid) + '/remove-from-continue-listening', {
      headers: { Authorization: 'Bearer ' + tok },
    }).then((r) => {
      if (!r.ok) { if (done) done(false); return; }
      nhHeroDropped.add(itemId);
      try {
        const mp = (window.$nuxt.$store.state.user.user.mediaProgress || []).find((p) => p && p.libraryItemId === itemId);
        if (mp) mp.hideFromContinueListening = true;
      } catch (e) {}
      try { localStorage.removeItem(nhHeroCacheKey()); } catch (e) {}
      if (done) done(true);
    }).catch(() => { if (done) done(false); });
  }

  function nhHeroProgressId(itemId) {
    try {
      const mp = (window.$nuxt.$store.state.user.user.mediaProgress || []).find((p) => p && p.libraryItemId === itemId);
      return mp ? mp.id : null;
    } catch (e) { return null; }
  }
  function nhHeroResetProgress(itemId, done) {
    const pid = nhHeroProgressId(itemId);
    const tok = nhSrToken();
    if (!pid || !tok) { if (done) done(false); return; }
    fetch('/api/me/progress/' + encodeURIComponent(pid), {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + tok },
    }).then((r) => {
      if (!r.ok) { if (done) done(false); return; }
      nhHeroDropped.add(itemId);
      // Keep the local store in step so anything else reading progress this tick
      // (the series badge, the filters) agrees with the server.
      try {
        const u = window.$nuxt.$store.state.user.user;
        u.mediaProgress = (u.mediaProgress || []).filter((p) => p.libraryItemId !== itemId);
      } catch (e) {}
      // The hero cache is a snapshot of these very slides.
      try { localStorage.removeItem(nhHeroCacheKey()); } catch (e) {}
      if (done) done(true);
    }).catch(() => { if (done) done(false); });
  }
  // Tear the carousel down so the next tick rebuilds it without the dropped slide.
  function nhHeroRebuild() {
    const c = document.getElementById('nh-hero-container');
    const row = c && c.parentElement;
    if (c) c.remove();
    if (row && row.dataset) delete row.dataset.heroInjected;
    document.querySelectorAll('[data-hero-injected]').forEach((r) => { delete r.dataset.heroInjected; });
  }

  // Progress is per user, so a snapshot is only valid for whoever wrote it - on a
  // shared browser the next user must not see the previous one's position flash by.
  function nhHeroUser() {
    try {
      const u = window.$nuxt && window.$nuxt.$store && window.$nuxt.$store.state.user && window.$nuxt.$store.state.user.user;
      if (u && (u.id || u.username)) return u.id || u.username;
      return JSON.parse(localStorage.getItem('vuex') || '{}')?.user?.user?.id || '';
    } catch (e) { return ''; }
  }

  // Returns {id: slideData} for the current library, or null. Translated strings are
  // baked into the records (tags, "left"), so a language switch invalidates the snapshot.
  function nhHeroCacheRead(langCode) {
    try {
      const raw = localStorage.getItem(nhHeroCacheKey());
      if (!raw) return null;
      const rec = JSON.parse(raw);
      if (!rec || rec.v !== NH_HERO_CACHE_V || rec.lang !== langCode) return null;
      if (rec.user !== nhHeroUser()) return null;
      if (!rec.ts || Date.now() - rec.ts > NH_HERO_CACHE_TTL) return null;
      const map = {};
      (rec.slides || []).forEach(function (s) { if (s && s.id) map[s.id] = s; });
      return map;
    } catch (e) { return null; }
  }

  function nhHeroCacheWrite(langCode, slides) {
    try {
      const keep = slides.filter(function (s) { return s && s.id; }).map(function (s) {
        const c = {};
        Object.keys(s).forEach(function (k) { if (k !== 'card') c[k] = s[k]; });
        return c;
      });
      if (!keep.length) return;
      localStorage.setItem(nhHeroCacheKey(), JSON.stringify({ v: NH_HERO_CACHE_V, lang: langCode, user: nhHeroUser(), ts: Date.now(), slides: keep }));
    } catch (e) {}
  }

  // Which action buttons a slide carries - the only part patching can't fix in place.
  function nhHeroSig(d) { return (d.hasAudio ? 'a' : '') + (d.hasEbook ? 'e' : ''); }

  // Update a rendered slide to fresh data without tearing it down (no flicker, no
  // scroll jump). Falls back to a full re-render when the button set changed.
  function nhPatchSlide(el, oldD, newD, t, wire) {
    if (!el) return;
    if (nhHeroSig(oldD) !== nhHeroSig(newD)) {
      el.innerHTML = slideInner(newD, t);
      wire(el, newD);
      return;
    }
    const q = function (sel) { return el.querySelector(sel); };
    const setText = function (sel, v) {
      const n = q(sel);
      if (n && n.textContent.trim() !== String(v)) n.textContent = v;
    };
    setText('.nh-hero-title', newD.title);
    setText('.nh-hero-author', (t.by ? t.by + ' ' : '') + newD.author);
    setText('.nh-hero-desc', newD.description);
    setText('.nh-hero-prog-left', newD.leftSideText);
    setText('.nh-hero-prog-right', newD.rightSideText);
    const tags = q('.nh-hero-tags');
    if (tags) {
      if (tags.innerHTML !== (newD.tagsHtml || '')) tags.innerHTML = newD.tagsHtml || '';
      tags.style.display = newD.tagsHtml ? 'flex' : 'none';
    }
    const prog = q('.nh-hero-prog');
    if (prog) prog.style.width = newD.progressPercent + '%';
    if (newD.coverUrl && newD.coverUrl !== oldD.coverUrl) {
      const img = q('.nh-hero-cover');
      if (img) img.src = newD.coverUrl;
      const bg = q('.nh-hero-bg');
      if (bg) bg.style.backgroundImage = "url('" + newD.coverUrl + "')";
    }
  }

  // EVERY item-derived value below is escaped. This template is assigned to innerHTML
  // by four callers, so anything interpolated raw is script injection with the reach
  // of the home page: title, author, narrator and genre went in verbatim, and the
  // description survived its tag-stripping step whenever the payload was written as
  // HTML entities (that step DECODES them and hands live markup back). Reported by a
  // user and reproduced on the sandbox - five fields, five executing handlers, and it
  // fired on a phone too, where the description is display:none: hiding an element
  // does not stop the browser building it.
  // `tagsHtml` is the one exception and is escaped where it is BUILT (buildSlideData),
  // because it is markup by the time it arrives here.
  function slideInner(d, t) {
    const eTitle = escapeHtmlNH(d.title);
    const eAuthor = escapeHtmlNH(d.author);
    const eDesc = escapeHtmlNH(d.description);
    const eCover = escapeHtmlNH(d.coverUrl);
    const eLeft = escapeHtmlNH(d.leftSideText);
    const eRight = escapeHtmlNH(d.rightSideText);
    return `
        <div class="nh-hero-banner" style="width: 100%; position: relative; overflow: hidden; background-color: var(--nh-raised); border-radius: 24px; padding: 48px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 20px 50px rgba(0,0,0,0.5); cursor: pointer; transition: transform 0.2s ease;">

          <div class="nh-hero-bg" style="position: absolute; inset: -12%; background-image: url('${eCover}'); background-size: cover; background-position: center; filter: blur(60px) brightness(0.5) saturate(1.4); z-index: 0; pointer-events: none;"></div>
          <button class="nh-hero-x" type="button" title="${escapeHtmlNH(t.heroReset || '')}" aria-label="${escapeHtmlNH(t.heroReset || '')}">✕</button>
          <div style="position: absolute; inset: 0; background: linear-gradient(110deg, rgba(var(--nh-bg-rgb), 0.92) 0%, rgba(var(--nh-bg-rgb), 0.62) 50%, rgba(var(--nh-bg-rgb), 0.22) 100%); z-index: 1; pointer-events: none;"></div>

          <div style="position: relative; z-index: 2; flex: 1; min-width: 0; padding-right: 64px; display: flex; flex-direction: column;">
            <div style="color: var(--nh-amber); font-size: 0.85rem; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; margin-bottom: 16px; font-family: system-ui, sans-serif;">${t.pickup}</div>
            <div class="nh-hero-title" style="font-family: var(--nh-serif); font-size: 3.4rem; font-weight: 600; line-height: 1.2; color: #ffffff; margin-bottom: 8px; padding-bottom: 4px; letter-spacing: -0.01em; text-shadow: 0 2px 10px rgba(0,0,0,0.5); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-width: 100%;">${eTitle}</div>
            <div class="nh-hero-author" style="font-size: 1.25rem; color: #d8cfc2; margin-bottom: 20px; font-family: system-ui, sans-serif;">${t.by ? t.by + ' ' : ''}${eAuthor}</div>

            <div class="nh-hero-tags" style="display: ${d.tagsHtml ? 'flex' : 'none'}; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; font-family: system-ui, sans-serif;">${d.tagsHtml || ''}</div>

            <div class="nh-hero-desc" style="color: #c9bfb1; font-size: 1.15rem; line-height: 1.6; margin-bottom: 32px; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; font-family: system-ui, sans-serif; max-width: 90%; text-shadow: 0 1px 8px rgba(0,0,0,0.5);">
              ${eDesc}
            </div>

            <div style="display: flex; align-items: center; gap: 32px; font-family: system-ui, sans-serif;">
              ${d.hasAudio ? `<button class="nh-hero-play" style="background: var(--nh-amber); color: #14110d; border: none; border-radius: 12px; padding: 14px 32px; font-size: 1.15rem; font-weight: 600; display: flex; align-items: center; gap: 8px; cursor: pointer; transition: transform 0.2s; box-shadow: 0 0 25px var(--nh-amber-shadow);">
                <span class="material-symbols" style="font-size: 1.6rem; color: #14110d;">play_arrow</span> ${t.continue}
              </button>` : ''}
              ${d.hasEbook ? `<button class="nh-hero-read" style="background: var(--nh-amber); color: #14110d; border: none; border-radius: 12px; padding: 14px 32px; font-size: 1.15rem; font-weight: 600; display: flex; align-items: center; gap: 8px; cursor: pointer; transition: transform 0.2s; box-shadow: 0 0 25px var(--nh-amber-shadow);">
                <span class="material-symbols" style="font-size: 1.6rem; color: #14110d;">auto_stories</span> ${(window.$nuxt && window.$nuxt.$strings && window.$nuxt.$strings.ButtonRead) || 'Read'}
              </button>` : ''}

              <div style="flex: 1; max-width: 320px;">
                <div style="height: 5px; background: rgba(255,255,255,0.15); border-radius: 3px; margin-bottom: 10px; overflow: hidden;">
                  <div class="nh-hero-prog" style="height: 100%; width: ${d.progressPercent}%; background: var(--nh-amber); border-radius: 3px; transition: width 0.4s ease;"></div>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 0.95rem; color: #c9bfb1;">
                  <span class="nh-hero-prog-left" style="font-weight: 500;">${eLeft}</span>
                  <span class="nh-hero-prog-right">${eRight}</span>
                </div>
              </div>
            </div>
          </div>

          <div style="position: relative; z-index: 2; flex-shrink: 0; display: flex; align-items: center;">
            <img class="nh-hero-cover" src="${eCover}" style="height: 380px; width: auto; max-width: 420px; object-fit: contain; border-radius: 20px; box-shadow: 0 15px 40px rgba(0,0,0,0.6);" />
          </div>
        </div>
    `;
  }

  function slideMarkup(d, t) {
    return '<div class="nh-hero-slide" style="flex: 0 0 100%; min-width: 100%; box-sizing: border-box; display: flex;">' + slideInner(d, t) + '</div>';
  }


  // ######## ported from ABS 2: home page helpers (lines 3952-4507) ########
  // ------------------------------------------------------------------
  // Home-page DOM compatibility (ABS home-view modes + newer builds)
  // ------------------------------------------------------------------
  // ABS renders the home shelves in two different ways, and the theme has to work
  // in both - plus stay resilient to newer builds that restructure the card DOM:
  //
  //  • DETAIL view    : each shelf is a `.bookshelf-row` (widgets-item-slider) that
  //                     directly contains its <h2> heading and its cards.
  //  • STANDARD view  : the ABS DEFAULT (skeuomorphic). The card strip carries
  //    (skeuomorphic)   `.bookshelf-row.categorizedBookshelfRow`, but the <h2> lives
  //                     in a SIBLING placard, so `strip.querySelector('h2')` is null.
  //                     The real per-shelf container is the strip's component-root
  //                     parent, which holds both the placard <h2> and the strip; its
  //                     Vue instance also exposes `shelf.id` (continue-listening, …).
  //  • newer builds   : may drop `.bookshelf-row` entirely and expose only
  //                     `[id^="cover-area-"]` cards - derive shelves from headings.
  //
  // The hero + shelf logic below routes every shelf/card lookup through these three
  // helpers so it no longer assumes the DETAIL-view DOM. (Reported by a user on the
  // default STANDARD view: hero carousel never appeared because `.bookshelf-row`
  // rows had no <h2> inside them.)

  // Every card-like element inside a shelf. Tiered so builds that expose BOTH the
  // book-card wrapper AND its inner cover-area don't count each card twice.
  // ABS 3: a card is div.cursor-pointer.rounded-xs whose first child is the cover box
  // (.box-shadow-book). Book, series and author cards all share that shape.
  const NH_CARD_SEL = 'div.cursor-pointer.rounded-xs';
  function nhCardsIn(root) {
    if (!root) return [];
    return Array.from(root.querySelectorAll(NH_CARD_SEL)).filter((c) => c.querySelector(':scope > .box-shadow-book'));
  }

  // ABS 3: each home shelf row is rendered from the page's `shelves` prop; the row's
  // React key is the shelf id (its title prop the label, as a fallback).
  function nhShelfId(row) {
    if (!row || row.nodeType !== 1) return null;
    let f = NH3.fiber(row), key = null, title = null, shelves = null;
    for (let i = 0; f && i < 8; i++, f = f.return) {
      const p = f.memoizedProps || {};
      if (f.key != null && key == null) key = String(f.key);
      if (typeof p.title === 'string' && title == null) title = p.title;
      if (Array.isArray(p.shelves)) { shelves = p.shelves; break; }
    }
    if (!shelves) return null;
    const sh = shelves.find((x) => x && x.id === key) || shelves.find((x) => x && (x.label === title));
    return sh ? sh.id : null;
  }
  // The shelf's data (id, type, entities) for a row, same lookup.
  function nh3ShelfData(row) {
    let f = NH3.fiber(row), shelves = null;
    for (let i = 0; f && i < 8; i++, f = f.return) { const p = f.memoizedProps || {}; if (Array.isArray(p.shelves)) { shelves = p.shelves; break; } }
    const id = nhShelfId(row);
    return shelves && id ? shelves.find((x) => x && x.id === id) || null : null;
  }

  // The home-page shelf rows (ABS 3: the children of div.pb-20 on the home route),
  // never one of ours.
  function nhShelfRows() {
    if (NH3.route().name !== 'home') return [];
    const scope = nh3HomeScope();
    if (!scope) return [];
    return Array.from(scope.children).filter((r) => !(r.id && r.id.indexOf('nh-') === 0) && r.querySelector('h2'));
  }
  function nh3HomeScope() {
    return document.querySelector('.page-bg-gradient div.pb-20');
  }

  // ABS can draw both the home page and the library grid as skeuomorphic wooden
  // shelves - its "bookshelf view", server settings `homeBookshelfView` and
  // `bookshelfView` (STANDARD = 0, DETAIL = 1). The theme owns that layout instead,
  // so both are forced to DETAIL and their two switches are hidden from Settings →
  // General (core.js hides them by ABS's own element ids).
  // WHY, on the library grid specifically: the bookshelf view drops the card
  // captions entirely - books sit on a shelf with no title line under them - and the
  // caption line is where every rating badge lives. Measured on the sandbox: 8 badges
  // in detail view, 0 in bookshelf view. A headline feature of the theme silently
  // disappears, and there is nowhere sensible to put it back.
  // Only an admin may write server settings, so for everyone else this is a no-op and
  // the CSS normalisation of the standard HOME view carries the page until an admin
  // next opens the app. ONE attempt per load either way - never a retry loop against
  // a server that is refusing the write.
  let nhBsvDone = false;
  const NH_BSV_DETAIL = 1;
  function nhForceDetailView() {
    if (nhBsvDone) return;
    const st = window.$nuxt && window.$nuxt.$store;
    if (!st || !st.state || !st.state.serverSettings) return;
    if (!st.getters['user/getIsAdminOrUp']) { nhBsvDone = true; return; }
    const s = st.state.serverSettings;
    if (s.homeBookshelfView === NH_BSV_DETAIL && s.bookshelfView === NH_BSV_DETAIL) { nhBsvDone = true; return; }
    nhBsvDone = true;
    fetch('/api/settings', {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + (window.__NH_TOKEN || getTokenNH()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ homeBookshelfView: NH_BSV_DETAIL, bookshelfView: NH_BSV_DETAIL })
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && j.serverSettings) st.commit('setServerSettings', j.serverSettings); })
      .catch(() => {});
  }

  // The left indent of a shelf's CARDS. In DETAIL view the row is the strip and
  // carries it directly; in STANDARD view the row is a bare wrapper with no padding
  // at all and the indent (an em value ABS computes from the cover size) sits on the
  // inner strip. Reading the wrapper is what put our injected rows flush against the
  // window while every ABS shelf beside them was indented.
  // ABS 3: the row's header line carries the indent the titles (and, with their
  // own small margins, the cards) line up on.
  function nhShelfIndent(row) {
    const head = row && row.querySelector(':scope > div');
    if (!head) return null;
    const cs = getComputedStyle(head);
    return { left: cs.paddingLeft, right: cs.paddingLeft };
  }

  // STANDARD view only: the shelf title is a placard drawn on a wooden shelf edge,
  // a sibling of the strip. core.js promotes it above the strip and strips its
  // chrome; the one thing CSS cannot do is match the strip's em-based indent, so it
  // is copied here. Runs from the tick - ABS re-renders these rows freely.
  function nhStdShelfTitles() {
    document.querySelectorAll('#bookshelf .bookshelf-row.categorizedBookshelfRow').forEach(function (strip) {
      const shelf = strip.parentElement;
      if (!shelf) return;
      const placard = shelf.querySelector('.categoryPlacard');
      if (!placard) return;
      const pad = getComputedStyle(strip).paddingLeft;
      if (placard.style.paddingLeft !== pad) placard.style.paddingLeft = pad;
    });
  }

  async function injectHeroBanner() {
    // Toggle off: remove the hero and restore the stock Continue Listening shelf.
    if (nhSettings.showHeroCarousel === false) {
      const ex = document.getElementById('nh-hero-container');
      if (ex) ex.remove();
      document.querySelectorAll('[data-hero-injected="true"]').forEach(function (injectedRow) {
        injectedRow.style.display = '';
        Array.from(injectedRow.children).forEach(c => { if (c.id !== 'nh-hero-container') c.style.display = ''; });
        delete injectedRow.dataset.heroInjected;
      });
      return;
    }
    // Continue Reading shelf handling runs every tick, before any carousel guard:
    // 'hide' hides the whole row; leaving 'hide' restores it (combined rows are
    // restored by the mode-change teardown in applySettings instead).
    const nhFindShelf = function (sid) {
      return nhShelfRows().find(function (r) { return nhShelfId(r) === sid; });
    };
    const crRow = nhFindShelf('continue-reading');
    if (crRow) {
      if (nhSettings.continueReadingMode === 'hide') crRow.style.display = 'none';
      else if (crRow.style.display === 'none' && crRow.dataset.heroInjected !== 'true') crRow.style.display = '';
    }

    if (isInjectingHero || document.getElementById('nh-hero-container')) return;

    // Identify Continue Listening structurally (shelfId prop on the slider's Vue
    // instance) - header-text matching missed languages like Spanish ("Seguir
    // Escuchando"), so the carousel never appeared there. Text match kept as fallback.
    const rows = nhShelfRows();
    const row = rows.find(r => {
      const sid = nhShelfId(r);
      if (sid) return sid === 'continue-listening';
      const h = r.querySelector('h2');
      const txt = h ? h.textContent.trim().toLowerCase() : '';
      return txt.includes('continue') || txt.includes('kontynuuj') || txt.includes('weiter') || txt.includes('continu');
    });
    if (!row || row.dataset.heroInjected === 'true') return;

    let cards = nhCardsIn(row);
    if (!cards.length) return;

    // Combine mode: fold Continue Reading items into the carousel and hide that shelf.
    let crCombined = null;
    if (nhSettings.continueReadingMode === 'combine' && crRow && crRow.dataset.heroInjected !== 'true') {
      const crCards = nhCardsIn(crRow);
      if (crCards.length) {
        cards = cards.concat(crCards);
        crCombined = crRow;
      }
    }
    // Items whose progress was just reset from the carousel's own X (#18). ABS's
    // shelf keeps serving them until it refetches, so without this the slide comes
    // straight back on the next rebuild and the button looks broken.
    if (nhHeroDropped.size) {
      cards = cards.filter((c) => {
        let id = null;
        try { id = c.__vue__ && c.__vue__.libraryItem && c.__vue__.libraryItem.id; } catch (e) {}
        return !(id && nhHeroDropped.has(id));
      });
      if (!cards.length) return;
    }
    cards = cards.slice(0, 10);

    isInjectingHero = true;

    const langCode = getUserLanguage();
    const t = getTranslations(langCode);

    // B2: last visit's snapshot for this library. If the book on slide 1 is in it we
    // paint the whole carousel on this tick - no skeleton, no item-fetch wait.
    const cardIds = cards.map(nhCardItemId);
    const cacheMap = nhHeroCacheRead(langCode);
    const cachedFirst = (cacheMap && cardIds[0] && cacheMap[cardIds[0]]) || null;

    let nativeChildren = Array.from(row.children);
    if (crCombined) {
      crCombined.dataset.heroInjected = 'true';
      crCombined.style.display = 'none'; // the emptied row still paints its own box
    }
    nativeChildren.forEach(c => { c.style.display = 'none'; });
    if (!cachedFirst) {
      const skeleton = document.createElement('div');
      skeleton.id = 'nh-hero-skeleton';
      skeleton.style.marginBottom = '20px';
      skeleton.innerHTML = `
        <div style="margin-bottom:24px;padding:0 10px;">
          <div style="width:180px;height:13px;border-radius:6px;background:var(--nh-raised);opacity:.55;margin-bottom:12px;"></div>
          <div style="width:320px;height:40px;border-radius:8px;background:var(--nh-raised);opacity:.55;"></div>
        </div>
        <div style="height:436px;border-radius:24px;background:var(--nh-raised);position:relative;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.5);">
          <div class="nh-skel-shimmer" style="position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.06),transparent);transform:translateX(-100%);"></div>
        </div>
      `;
      row.appendChild(skeleton);
      try {
        const _sh = skeleton.querySelector('.nh-skel-shimmer');
        if (_sh && _sh.animate) _sh.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], { duration: 1400, iterations: Infinity, easing: 'ease-in-out' });
      } catch (e) {}
    }

    const restoreNative = () => {
      const sk = document.getElementById('nh-hero-skeleton');
      if (sk) sk.remove();
      nativeChildren.forEach(c => { c.style.display = ''; });
      if (crCombined) { crCombined.style.display = ''; delete crCombined.dataset.heroInjected; }
    };

    try {
      // Slide 1 comes from the snapshot when we have it (instant); otherwise only
      // slide 1 is visible at mount, so wait for JUST its data and render the
      // carousel immediately - the other slides are empty shells filled in the
      // background - off-screen, so the fill is invisible. This cuts the carousel's
      // appearance from "all N item fetches" to "one item fetch", or none.
      const slides = new Array(cards.length).fill(null);
      let first;
      if (cachedFirst) {
        first = Object.assign({}, cachedFirst, { card: cards[0] });
      } else {
        first = await buildSlideData(cards[0], t);
        if (!first) {
          restoreNative();
          const fails = (parseInt(row.dataset.heroFails, 10) || 0) + 1;
          row.dataset.heroFails = String(fails);
          if (fails >= 2) row.dataset.heroInjected = 'true'; // stop re-trying; keep the stock shelf
          return;
        }
      }
      slides[0] = first;
      // Any other Continue Listening book we have a snapshot for is DATA now but not
      // markup yet: only slide 1 is on screen, and building all ten banners up front
      // costs ~70ms of main thread at exactly the moment the page wants to reveal.
      // They get filled on the first idle callback instead (and on demand in goTo).
      if (cacheMap) {
        for (let n = 1; n < cards.length; n++) {
          const c = cardIds[n] && cacheMap[cardIds[n]];
          if (c) slides[n] = Object.assign({}, c, { card: cards[n] });
        }
      }
      // Per-slide markup state: null = empty shell, 'cache' = snapshot markup (patch
      // it when live data lands), 'live' = built from a fresh fetch.
      const rendered = new Array(cards.length).fill(null);
      rendered[0] = cachedFirst ? 'cache' : 'live';

      const dateString = new Intl.DateTimeFormat(langCode, { weekday: 'long' }).format(new Date()).toUpperCase();
      const hour = new Date().getHours();
      let greeting = t.evening;
      if (hour >= 5 && hour < 12) greeting = t.morning;
      else if (hour >= 12 && hour < 17) greeting = t.afternoon;
      const localizedDateHeader = `${dateString} · ${greeting}`;

      let username = (NH3.user && NH3.user.username) || '';
      if (username) username = username.charAt(0).toUpperCase() + username.slice(1);
      const welcomeText = username ? `${t.welcome}, ${username}` : t.welcome;

      const multi = cards.length > 1;
      const dotsHtml = cards.map((_, n) =>
        `<button class="nh-dot" data-i="${n}" style="border: none; padding: 0; height: 8px; border-radius: 4px; cursor: pointer; background: var(--nh-dot, rgba(255,255,255,0.2)); width: 8px; transition: width 0.25s ease, background 0.25s ease;"></button>`
      ).join('');

      const navHtml = multi ? `
        <div id="nh-hero-nav" style="display: flex; align-items: center; justify-content: center; gap: 18px; margin-top: 22px;">
          <button class="nh-nav-arrow" data-dir="-1" style="background: var(--nh-ctl-bg, rgba(255,255,255,0.05)); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.12)); border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.2s, opacity 0.2s;">
            <span class="material-symbols" style="font-size: 1.5rem; color: var(--nh-text-2, #d8cfc2);">chevron_left</span>
          </button>
          <div id="nh-hero-dots" style="display: flex; align-items: center; gap: 10px;">${dotsHtml}</div>
          <button class="nh-nav-arrow" data-dir="1" style="background: var(--nh-ctl-bg, rgba(255,255,255,0.05)); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.12)); border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.2s, opacity 0.2s;">
            <span class="material-symbols" style="font-size: 1.5rem; color: var(--nh-text-2, #d8cfc2);">chevron_right</span>
          </button>
          <button id="nh-hero-pause" class="nh-nav-arrow" type="button" aria-pressed="false" style="background: var(--nh-ctl-bg, rgba(255,255,255,0.05)); border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.12)); border-radius: 50%; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.2s, opacity 0.2s;">
            <span class="material-symbols" style="font-size: 1.35rem; color: var(--nh-text-2, #d8cfc2);">pause</span>
          </button>
        </div>
      ` : '';

      const heroContainer = document.createElement('div');
      heroContainer.id = 'nh-hero-container';
      heroContainer.style.marginBottom = '20px';

      heroContainer.innerHTML = `
        <div style="margin-bottom: 24px; padding: 0 10px; display: flex; justify-content: space-between; align-items: flex-end;">
          <div>
            <div style="color: var(--nh-muted-2, #8a8075); font-size: 0.85rem; letter-spacing: 0.15em; text-transform: uppercase; margin-bottom: 8px; font-family: system-ui, sans-serif;">${localizedDateHeader}</div>
            <h1 style="font-family: var(--nh-serif); font-size: 2.6rem; color: var(--nh-text-1, #f4eee2); font-weight: 500; margin: 0; line-height: 1;">${welcomeText}</h1>
          </div>
        </div>

        <div id="nh-hero-viewport" style="overflow: hidden; border-radius: 24px;">
          <div id="nh-hero-track" style="display: flex; transition: transform 0.9s ease;">
            ${slideMarkup(first, t)}${cards.slice(1).map(() => '<div class="nh-hero-slide" style="flex: 0 0 100%; min-width: 100%; box-sizing: border-box; display: flex;"></div>').join('')}
          </div>
        </div>

        ${navHtml}
      `;

      const sk = document.getElementById('nh-hero-skeleton');
      if (sk) sk.remove();
      heroContainer.style.opacity = '0';
      heroContainer.style.transition = 'opacity 0.4s ease';
      row.appendChild(heroContainer);
      row.dataset.heroInjected = 'true';
      requestAnimationFrame(() => { heroContainer.style.opacity = '1'; });

      try {
        // Compensate only the DIFFERENCE between the row's side paddings. The
        // old rule added the full left padding as our right inset - right for
        // desktop shelf rows (padding only on the left, content bleeds right)
        // but on phones the row pads BOTH sides, so the hero ended up with a
        // doubled right inset and sat 9px left of centre (Pawel's screenshot).
        const rcs = getComputedStyle(row);
        const delta = (parseFloat(rcs.paddingLeft) || 0) - (parseFloat(rcs.paddingRight) || 0);
        if (delta > 0) {
          heroContainer.style.boxSizing = 'border-box';
          heroContainer.style.width = '100%';
          heroContainer.style.paddingRight = delta + 'px';
        }
      } catch (e) {}
      nhHeroFit(heroContainer);

      const slideEls = Array.from(heroContainer.querySelectorAll('.nh-hero-slide'));
      const wireSlide = (el, d) => {
        const card = d.card;
        const banner = el.querySelector('.nh-hero-banner');
        if (!banner) return;
        // Programmatic .click() fires handlers even on v-show-hidden elements (the
        // hosting card is itself hidden), so no visibility check - routing by cy-id
        // is what keeps audio and ebook actions apart.
        const clickNative = function (sel) {
          const host = card.querySelector(sel);
          if (!host) return false;
          const b = host.querySelector('.pointer-events-auto') || host.querySelector('div, button') || host;
          b.click();
          return true;
        };
        const wireBtn = function (btn, sel) {
          if (!btn) return;
          btn.addEventListener('mouseenter', () => btn.style.transform = 'scale(1.03)');
          btn.addEventListener('mouseleave', () => btn.style.transform = 'scale(1)');
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            // ABS 3: straight into its own player / reader; the card as a fallback
            const id = d.id || nhCardItemId(card);
            const go = sel.indexOf('read') >= 0 ? NH3.read : NH3.play;
            if (id) go(id).then((ok) => { if (!ok && !clickNative(sel)) card.click(); });
            else if (!clickNative(sel)) card.click();
          });
        };
        wireBtn(el.querySelector('.nh-hero-play'), '[cy-id="playButton"]');
        wireBtn(el.querySelector('.nh-hero-read'), '[cy-id="readButton"]');

        // Reset progress and drop this slide (#18). stopPropagation matters: the
        // whole banner is a click target that opens the book.
        const x = el.querySelector('.nh-hero-x');
        if (x) {
          x.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            if (x.dataset.busy) return;
            // Ask first, and let them choose whether their place survives (#20).
            nhHeroConfirm(!d.hasAudio && d.hasEbook, (choice) => {
              x.dataset.busy = '1';
              x.textContent = '…';
              const act = choice === 'reset' ? nhHeroResetProgress : nhHeroHide;
              act(d.id, (ok) => {
                if (!ok) { delete x.dataset.busy; x.textContent = '✕'; return; }
                nhHeroRebuild();
              });
            });
          });
        }

        banner.addEventListener('click', () => card.click());
      };
      wireSlide(slideEls[0], first);

      // Paint an off-screen slide from its snapshot. No-op once anything else has
      // rendered that slot, so it can never clobber fresher markup.
      const fillFromCache = (i) => {
        if (rendered[i] || !slides[i] || !slideEls[i]) return;
        slideEls[i].innerHTML = slideInner(slides[i], t);
        wireSlide(slideEls[i], slides[i]);
        rendered[i] = 'cache';
      };
      const pendingCached = [];
      for (let n = 1; n < slides.length; n++) if (slides[n]) pendingCached.push(n);
      if (pendingCached.length) {
        const idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 50); };
        idle(function () { pendingCached.forEach(fillFromCache); }, { timeout: 400 });
      }

      // Refresh pass: fill the empty shells and bring every snapshot-rendered slide up
      // to live data (progress above all) by patching in place - no teardown, no
      // flicker. buildSlideData never rejects; it degrades to card-DOM values.
      const refreshed = cards.map((card, i) => {
        // Slide 1 was already built live when there was no snapshot to paint from.
        if (i === 0 && !cachedFirst) return Promise.resolve();
        return buildSlideData(card, t).then((d) => {
          if (!d || !document.body.contains(heroContainer)) return;
          const shell = slideEls[i];
          if (!shell) return;
          const prev = slides[i];
          slides[i] = d;
          if (rendered[i] === 'cache' && prev) nhPatchSlide(shell, prev, d, t, wireSlide);
          else { shell.innerHTML = slideInner(d, t); wireSlide(shell, d); }
          rendered[i] = 'live';
        }).catch(() => {});
      });
      Promise.all(refreshed).then(() => {
        if (document.body.contains(heroContainer)) nhHeroCacheWrite(langCode, slides);
      });

      nhHomeCover = slides[0].coverUrl;
      setHomeBg(slides[0].coverUrl);

      if (multi) {
        const track = heroContainer.querySelector('#nh-hero-track');
        const dots = Array.from(heroContainer.querySelectorAll('.nh-dot'));
        const arrows = Array.from(heroContainer.querySelectorAll('.nh-nav-arrow[data-dir]'));
        let idx = 0;
        let timer = null;

        const goTo = (i) => {
          if (!document.body.contains(track)) { clearInterval(timer); return; }
          const len = slides.length;
          idx = ((i % len) + len) % len;
          fillFromCache(idx); // beat the idle callback if the user gets there first
          track.style.transform = `translateX(-${idx * 100}%)`;
          dots.forEach((d, n) => {
            const active = n === idx;
            d.style.width = active ? '24px' : '8px';
            d.style.background = active ? 'var(--nh-amber)' : 'var(--nh-dot, rgba(255,255,255,0.2))';
          });
          if (slides[idx]) { // background fill may still be in flight
            nhHomeCover = slides[idx].coverUrl;
            setHomeBg(slides[idx].coverUrl);
          }
        };

        // Auto-advance is a preference, not a per-visit state: the hero is rebuilt
        // on every return to home, so a pause that lived in a local variable would
        // undo itself the moment you navigated away and back.
        let paused = false;
        try { paused = localStorage.getItem('nh-hero-paused') === '1'; } catch (e) {}

        const startTimer = () => {
          clearInterval(timer);
          const timing = parseInt(nhSettings.carouselTiming, 10);
          if (timing > 0 && !paused) {
            // not while a window is open on top: the slide and the page background would move behind it
            timer = setInterval(() => { if (!document.documentElement.classList.contains('nh-rest') && !document.querySelector('.modal.modal-bg, #nh-settings-modal, .nh3-modal-back, #nh-imp-modal, .nh-rt-modal-bg')) goTo(idx + 1); }, timing * 1000);
          }
        };

        const pauseBtn = heroContainer.querySelector('#nh-hero-pause');
        const paintPause = () => {
          if (!pauseBtn) return;
          const ic = pauseBtn.querySelector('.material-symbols');
          if (ic) ic.textContent = paused ? 'play_arrow' : 'pause';
          const lbl = paused ? (t.heroPlay || 'Play') : (t.heroPause || 'Pause');
          pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
          pauseBtn.setAttribute('aria-label', lbl);
          pauseBtn.title = lbl;
          pauseBtn.classList.toggle('nh-hero-paused', paused);
        };
        if (pauseBtn) {
          paintPause();
          pauseBtn.addEventListener('click', () => {
            paused = !paused;
            try { localStorage.setItem('nh-hero-paused', paused ? '1' : '0'); } catch (e) {}
            paintPause();
            startTimer();
          });
        }

        // [data-dir], not every .nh-nav-arrow - the pause button shares the arrows'
        // styling and would otherwise be bound as a step of NaN slides.
        arrows.forEach(a => a.addEventListener('click', () => { goTo(idx + parseInt(a.dataset.dir, 10)); startTimer(); }));
        dots.forEach((d, n) => d.addEventListener('click', () => { goTo(n); startTimer(); }));

        let touchStartX = 0, touchStartY = 0, touchDeltaX = 0, touching = false;
        track.addEventListener('touchstart', (e) => {
          touching = true;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
          touchDeltaX = 0;
          clearInterval(timer);
        }, { passive: true });
        track.addEventListener('touchmove', (e) => {
          if (!touching) return;
          touchDeltaX = e.touches[0].clientX - touchStartX;
        }, { passive: true });
        track.addEventListener('touchend', () => {
          if (!touching) return;
          touching = false;
          const threshold = 40;
          if (Math.abs(touchDeltaX) > threshold) goTo(idx + (touchDeltaX < 0 ? 1 : -1));
          startTimer();
        });

        goTo(0);
        startTimer();
      }

    } catch (e) {
      restoreNative();
      // A data-specific failure used to retry every tick: hide shelf -> fail ->
      // restore -> hide again = permanent home-page flicker + scroll jumps.
      // Log it and give up after the 2nd failure, keeping the stock shelf.
      try { console.warn('[NanoHive] hero carousel build failed:', e); } catch (e2) {}
      const fails = (parseInt(row.dataset.heroFails, 10) || 0) + 1;
      row.dataset.heroFails = String(fails);
      if (fails >= 2) row.dataset.heroInjected = 'true';
    } finally {
      isInjectingHero = false;
    }
  }


  // ######## ported from ABS 2: cinematic background (lines 4508-4645) ########
  // ==========================================
  // 5. HOME CINEMATIC BACKGROUND
  // ==========================================
  // The backdrop's blur, done ONCE per cover on a tiny canvas instead of by the browser on every
  // frame. Plain pixels (three box passes = a soft blur), because Safari has no canvas filter.
  const nhBaked = new Map();
  function nhBakeCover(url, light) {
    const key = url + (light ? '|light' : '');
    if (nhBaked.has(key)) return nhBaked.get(key);
    const job = new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error('cover'));
      img.onload = () => {
        try {
          const iw = img.naturalWidth, ih = img.naturalHeight;
          if (!iw || !ih) throw new Error('empty cover');
          // how wide the cover ends up on screen (the layer is 120% of the window, size: cover)
          const shown = iw * Math.max(innerWidth * 1.2 / iw, innerHeight * 1.2 / ih);
          const w = Math.max(48, Math.min(640, Math.round(shown / 11))), h = Math.max(1, Math.round(w * ih / iw));
          const r = Math.max(1, Math.round(55 * w / shown));
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const x = c.getContext('2d');
          x.imageSmoothingQuality = 'high';
          x.drawImage(img, 0, 0, w, h);
          const d = x.getImageData(0, 0, w, h);
          let a = Float32Array.from(d.data), b = new Float32Array(a.length);
          const pass = (n, lines, step, jump) => {
            for (let l = 0; l < lines; l++) for (let ch = 0; ch < 3; ch++) {
              const at = l * jump + ch, end = n - 1;
              let sum = 0;
              for (let i = -r; i <= r; i++) sum += a[at + Math.max(0, Math.min(end, i)) * step];
              for (let i = 0; i < n; i++) {
                b[at + i * step] = sum / (2 * r + 1);
                sum += a[at + Math.min(end, i + r + 1) * step] - a[at + Math.max(0, i - r) * step];
              }
            }
            const t = a; a = b; b = t;
          };
          for (let k = 0; k < 3; k++) { pass(w, h, 4, w * 4); pass(h, w, w * 4, 4); }
          // richer colour (and a brighter wash on light pages), the same sums as CSS saturate() / brightness()
          const sat = light ? 1.5 : 1.35, lift = light ? 1.12 : 1;
          for (let i = 0; i < a.length; i += 4) {
            const grey = 0.213 * a[i] + 0.715 * a[i + 1] + 0.072 * a[i + 2];
            for (let ch = 0; ch < 3; ch++) d.data[i + ch] = (grey + (a[i + ch] - grey) * sat) * lift;
            d.data[i + 3] = 255;
          }
          x.putImageData(d, 0, 0);
          c.toBlob((bl) => (bl ? resolve(URL.createObjectURL(bl)) : reject(new Error('blob'))));
        } catch (e) { reject(e); }
      };
      img.src = url;
    });
    nhBaked.set(key, job);
    job.catch(() => {});
    if (nhBaked.size > 40) {
      const old = nhBaked.keys().next().value;
      const was = nhBaked.get(old);
      nhBaked.delete(old);
      // long after any fade that could still be showing it
      was.then((u) => setTimeout(() => {
        if (![...document.querySelectorAll('.nh-bg-layer')].some((l) => l.style.backgroundImage.includes(u))) URL.revokeObjectURL(u);
      }, 10000)).catch(() => {});
    }
    return job;
  }

  // nobody at the page for a minute: the drift rests, the page costs nothing
  (function () {
    let t = 0, last = 0;
    const wake = () => {
      const now = Date.now();
      if (now - last < 1000) return;
      last = now;
      document.documentElement.classList.remove('nh-rest');
      clearTimeout(t);
      t = setTimeout(() => document.documentElement.classList.add('nh-rest'), 60000);
    };
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((e) => addEventListener(e, wake, { passive: true, capture: true }));
    wake();
  })();

  function setHomeBg(url) {
    if (!url || nhSettings.cinematicBg === false) return;
    let bg = document.getElementById('nh-home-bg');
    if (!bg) {
      bg = document.createElement('div');
      bg.id = 'nh-home-bg';
      bg.appendChild(Object.assign(document.createElement('div'), { className: 'nh-bg-layer' }));
      bg.appendChild(Object.assign(document.createElement('div'), { className: 'nh-bg-layer' }));
      document.body.insertBefore(bg, document.body.firstChild);
      bg.dataset.active = '-1';
    }
    const light = document.documentElement.classList.contains('theme-light');
    const bake = url + (light ? '|light' : '');
    if (bg.dataset.bake === bake) return;
    // same cover, already up (painted by the early boot shim, or the theme went light/dark): swap, no fade
    const inPlace = bg.dataset.url === url;
    bg.dataset.url = url;
    bg.dataset.bake = bake;
    const show = (src, baked) => {
      if (bg.dataset.bake !== bake) return; // a newer cover took over while this one was blurring
      const layers = bg.querySelectorAll('.nh-bg-layer');
      const activeIdx = parseInt(bg.dataset.active, 10);
      const nextIdx = inPlace && activeIdx >= 0 ? activeIdx : (activeIdx === 0 ? 1 : 0);
      layers[nextIdx].style.setProperty('background-image', `url("${src}")`, 'important');
      layers[nextIdx].classList.toggle('nh-baked', baked);
      layers[nextIdx].style.visibility = '';
      // the layer nobody sees must not be drawn (it drifts too)
      setTimeout(() => layers.forEach((l, i) => { if (String(i) !== bg.dataset.active) l.style.visibility = 'hidden'; }), 3200);
      bg.dataset.active = String(nextIdx);
      if (nextIdx === activeIdx) return;
      requestAnimationFrame(() => {
        layers[nextIdx].style.opacity = '1';
        if (activeIdx >= 0 && layers[activeIdx]) layers[activeIdx].style.opacity = '0';
      });
    };
    nhBakeCover(url, light).then((src) => show(src, true), () => { if (!inPlace) show(url, false); });
  }

  function getHomeBgUrl() {
    if (nhHomeCover) return nhHomeCover;
    try { return localStorage.getItem('nh-home-bg') || ''; } catch (e) { return ''; }
  }

  function manageCinematic() {
    if (nhSettings.cinematicBg === false) {
      // switched off: take down anything already painted (the early shim paints
      // the cached backdrop before settings are known)
      const b = document.getElementById('nh-home-bg');
      if (b) b.remove();
      nh3Cls(document.body, 'remove', 'nh-cinematic', 'nh-cinematic-item');
      return;
    }
    const path = window.location.pathname;
    const itemPage = NH3.route().name === 'item' ? document.querySelector('.page-bg-gradient [cy-id="mediaCard"]') : null;
    const bg = document.getElementById('nh-home-bg');
    // ABS 3 serves covers to the page's own login cookie: no token in the address
    const coverBg = (id) => NH3.base + '/api/items/' + encodeURIComponent(id) + '/cover?width=800';

    const isSeriesDetail = /\/library\/[^/]+\/series\/[^/]+/.test(path);
    const isHome = /\/library\/[^/]+\/?$/.test(path);
    const isConfig = /\/(settings|account)(\/|$)/.test(path);
    const isLibrarySub = /\/library\/[^/]+\//.test(path);

    const widen = (src) => { try { const u = new URL(src, location.origin); u.searchParams.set('width', '800'); return u.toString(); } catch (e) { return src; } };

    // Book item page → its own cover (darker). The cover URL is derived from the
    // ROUTE id immediately - waiting for Vue to render its <img> added a visible
    // beat before the backdrop started changing.
    const itemMatch = path.match(/\/item\/([^/?#]+)/);
    if (itemPage || itemMatch) {
      nh3Cls(document.body, 'add', 'nh-cinematic');
      nh3Cls(document.body, 'add', 'nh-cinematic-item');
      const id = itemMatch && itemMatch[1];
      const cur = (bg && bg.dataset.url) || '';
      if (id && cur.indexOf(id) === -1) {
        setHomeBg(coverBg(id));
      } else if (!id) {
        const img = itemPage && itemPage.querySelector('img[src*="/cover"]');
        if (img && img.src) setHomeBg(widen(img.src));
      }
      if (bg) bg.style.opacity = '1';
      return;
    }

    // Series detail page → the cover of the series' FIRST BOOK (darker).
    // NOT the first cover <img> in the DOM: the shelf is virtualised, so ABS
    // recycles those elements as you scroll and the "first" one is simply
    // whatever is at the top of the viewport - the backdrop changed under you
    // the whole way down the page. The first entity's id is stable, so the URL
    // it produces is stable, and setHomeBg then no-ops on every later tick.
    if (isSeriesDetail) {
      nh3Cls(document.body, 'add', 'nh-cinematic');
      nh3Cls(document.body, 'add', 'nh-cinematic-item');
      let firstId = null;
      try {
        // ABS 3: the series' books (shared with the series header), lowest number first
        const r = NH3.route();
        const ents = (nh3SeriesEnts(r.libId, r.id) || []).slice();
        const seq = (e) => { const md = (e.media && e.media.metadata) || {}; const v = parseFloat((md.series && md.series.sequence) || (/#([\d.]+)/.exec(md.seriesName || '') || [])[1]); return isNaN(v) ? 1e9 : v; };
        ents.sort((a, b) => seq(a) - seq(b));
        firstId = ents.length ? ents[0].id : null;
      } catch (e) {}
      const cur = (bg && bg.dataset.url) || '';
      if (firstId && cur.indexOf(firstId) === -1) setHomeBg(coverBg(firstId));
      if (bg && firstId) bg.style.opacity = '1';
      return;
    }

    // Home → carousel cover (lighter)
    if (isHome) {
      nh3Cls(document.body, 'add', 'nh-cinematic');
      nh3Cls(document.body, 'remove', 'nh-cinematic-item');
      if (nhHomeCover) { setHomeBg(nhHomeCover); try { localStorage.setItem('nh-home-bg', nhHomeCover); } catch (e) {} }
      if (bg) bg.style.opacity = '1';
      return;
    }

    // Author page → their first book's cover, in the DARKER item-page mode so
    // the artwork actually reads (user: "background should follow the first
    // book's cover"). The author portrait is /api/authors/<id>/image, so the
    // [src*="/cover"] filter below reliably grabs a BOOK cover instead.
    const isAuthor = /\/authors?\/[^/?#]+/.test(path);
    nh3Cls(document.body, 'toggle', 'nh-author-page', isAuthor);
    if (isAuthor) {
      nh3Cls(document.body, 'add', 'nh-cinematic');
      nh3Cls(document.body, 'add', 'nh-cinematic-item');
      const img = document.querySelector('.page-bg-gradient img[src*="/cover"]');
      if (img && img.src) { setHomeBg(widen(img.src)); if (bg) bg.style.opacity = '1'; return; }
      const url = getHomeBgUrl();
      if (url) { setHomeBg(url); if (bg) bg.style.opacity = '1'; }
      return;
    }

    // Library sub-pages + Settings → reuse the Home background (lighter)
    if (isLibrarySub || isConfig) {
      const url = getHomeBgUrl();
      if (url) {
        nh3Cls(document.body, 'add', 'nh-cinematic');
        nh3Cls(document.body, 'remove', 'nh-cinematic-item');
        setHomeBg(url);
        if (bg) bg.style.opacity = '1';
        return;
      }
    }

    nh3Cls(document.body, 'remove', 'nh-cinematic');
    nh3Cls(document.body, 'remove', 'nh-cinematic-item');
    if (bg) bg.style.opacity = '0';
  }


  // ######## ported from ABS 2: book links, who is reading (lines 4646-4967) ########
  // ==========================================
  // 6. GOODREADS LINK (book detail)
  // ==========================================
  // Look this book up elsewhere. Goodreads is the global default; every language
  // that has a big local book site gets one too, and the user picks which
  // buttons they want in the customization panel (Pawel). Text pills, not remote
  // icons - the old single Goodreads button pulled its logo from a CDN, which is
  // exactly the kind of outbound dependency an offline server should not need.
  // `langs` drives BOTH the default selection and the ordering in the panel.
  const NH_BOOK_SITES = [
    { id: 'goodreads', name: 'Goodreads', langs: ['*'], url: 'https://www.goodreads.com/search?q=' },
    { id: 'storygraph', name: 'StoryGraph', langs: ['*'], url: 'https://app.thestorygraph.com/browse?search_term=' },
    { id: 'hardcover', name: 'Hardcover', langs: ['*'], url: 'https://hardcover.app/search?q=' },
    { id: 'openlibrary', name: 'Open Library', langs: ['*'], url: 'https://openlibrary.org/search?q=' },
    { id: 'lubimyczytac', name: 'Lubimyczytać', langs: ['pl'], url: 'https://lubimyczytac.pl/szukaj/ksiazki?phrase=' },
    { id: 'lovelybooks', name: 'LovelyBooks', langs: ['de'], url: 'https://www.lovelybooks.de/suche/?searchTerm=' },
    { id: 'babelio', name: 'Babelio', langs: ['fr'], url: 'https://www.babelio.com/resrecherche.php?Recherche=' },
    { id: 'casadellibro', name: 'Casa del Libro', langs: ['es'], url: 'https://www.casadellibro.com/busqueda-generica?busqueda=' },
    { id: 'hebban', name: 'Hebban', langs: ['nl'], url: 'https://www.hebban.nl/zoeken?q=' },
    { id: 'databazeknih', name: 'Databáze knih', langs: ['cs'], url: 'https://www.databazeknih.cz/search?q=' },
    { id: 'moly', name: 'Moly', langs: ['hu'], url: 'https://moly.hu/kereses?q=' },
    { id: 'livelib', name: 'LiveLib', langs: ['ru'], url: 'https://www.livelib.ru/find/' },
    { id: 'bookmeter', name: 'Bookmeter', langs: ['ja'], url: 'https://bookmeter.com/search?keyword=' },
    { id: 'douban', name: 'Douban', langs: ['zh'], url: 'https://search.douban.com/book/subject_search?search_text=' },
    { id: 'kitap1000', name: '1000Kitap', langs: ['tr'], url: 'https://1000kitap.com/arama?q=' },
    { id: 'amazon_com', name: 'Amazon.com', langs: ['en'], url: 'https://www.amazon.com/s?i=stripbooks&k=' },
    { id: 'amazon_uk', name: 'Amazon.co.uk', langs: ['en'], url: 'https://www.amazon.co.uk/s?i=stripbooks&k=' },
    { id: 'amazon_de', name: 'Amazon.de', langs: ['de'], url: 'https://www.amazon.de/s?i=stripbooks&k=' },
    { id: 'amazon_pl', name: 'Amazon.pl', langs: ['pl'], url: 'https://www.amazon.pl/s?i=stripbooks&k=' },
    { id: 'amazon_fr', name: 'Amazon.fr', langs: ['fr'], url: 'https://www.amazon.fr/s?i=stripbooks&k=' },
    { id: 'amazon_es', name: 'Amazon.es', langs: ['es'], url: 'https://www.amazon.es/s?i=stripbooks&k=' },
    { id: 'amazon_it', name: 'Amazon.it', langs: ['it'], url: 'https://www.amazon.it/s?i=stripbooks&k=' },
    { id: 'amazon_nl', name: 'Amazon.nl', langs: ['nl'], url: 'https://www.amazon.nl/s?i=stripbooks&k=' },
    { id: 'amazon_jp', name: 'Amazon.co.jp', langs: ['ja'], url: 'https://www.amazon.co.jp/s?i=stripbooks&k=' },
    { id: 'amazon_br', name: 'Amazon.com.br', langs: ['pt'], url: 'https://www.amazon.com.br/s?i=stripbooks&k=' },
    { id: 'audible', name: 'Audible', langs: ['*'], url: 'https://www.audible.com/search?keywords=' },
  ];

  function nhBookSiteById(id) { return NH_BOOK_SITES.filter((s) => s.id === id)[0] || null; }

  // Default when the user has not chosen: Goodreads plus the biggest local site
  // for the interface language (Pawel: "goodreads and one local one").
  function nhBookSitesDefault() {
    const lang = getUserLanguage().split('-')[0].toLowerCase();
    const forLang = NH_BOOK_SITES.filter((s) => s.langs.indexOf(lang) !== -1);
    // Prefer a real local book community (Lubimyczytać, Babelio…); fall back to
    // that language's Amazon store, which is all some languages have here.
    const local = forLang.filter((s) => s.id.indexOf('amazon') !== 0)[0] || forLang[0];
    const ids = ['goodreads'];
    if (local) ids.push(local.id);
    return ids;
  }
  function nhBookSitesSelected() {
    const v = nhSettings.bookSites;
    if (Array.isArray(v)) return v;          // [] is a valid choice: show none
    return nhBookSitesDefault();
  }

  // Site ids that have a bundled logo under theme/booksites (served at
  // /_nh/booksites/<id>.png). Anything not listed falls back to a monogram.
  const NH_BS_LOGOS = ["amazon_br","amazon_com","amazon_de","amazon_es","amazon_fr","amazon_it","amazon_jp","amazon_nl","amazon_pl","amazon_uk","audible","babelio","bookmeter","casadellibro","databazeknih","douban","goodreads","hardcover","hebban","kitap1000","livelib","lovelybooks","lubimyczytac","moly","openlibrary","storygraph"];

  function injectBookSites() {
    const wrapper = nh3ItemWrap();
    if (!wrapper) return;
    const h1 = wrapper.querySelector('h1');
    if (!h1) return;
    // The primary action button is `.abs-btn`; only OLDER ABS builds also give
    // it `.bg-success` (the previous selector required that and quietly did
    // nothing on current builds).
    const playBtn = nh3PlayBtn(wrapper);
    if (!playBtn) return;

    let row = playBtn.parentElement;
    while (row && row !== wrapper && !(row.classList.contains('flex') && row.querySelectorAll('button, a').length >= 1)) {
      row = row.parentElement;
    }
    if (!row || row === wrapper) row = playBtn.closest('.flex');
    if (!row) return;

    const title = h1.textContent.trim();
    if (!title) return;
    const subEl = wrapper.querySelector('[cy-id="subtitle"], .nh-subtitle, [class*="subtitle"]');
    const subtitle = subEl ? subEl.textContent.trim() : '';
    const authEl = wrapper.querySelector('h1 + div a') || wrapper.querySelector('h1 + div');
    const author = authEl ? authEl.textContent.trim() : '';
    const q = encodeURIComponent([title, subtitle, author].filter(Boolean).join(' '));

    const old = wrapper.querySelector('a[data-nh-goodreads]'); // the pre-2.0 icon button
    if (old) old.remove();

    const ids = nhBookSitesSelected();
    const sig = ids.join(',') + '|' + q;
    // Pawel: these belong IN the action row as small square icon buttons, the
    // same shape as the edit pencil - text pills next to it looked bolted on.
    let box = wrapper.querySelector('.nh-bs-row');
    if (box && box.dataset.sig === sig) return;
    if (box) box.remove();
    if (!ids.length) return;
    box = document.createElement('span');
    box.className = 'nh-bs-row';
    box.dataset.sig = sig;
    ids.forEach((id) => {
      const site = nhBookSiteById(id);
      if (!site) return;
      const a = document.createElement('a');
      a.className = 'btn btn-sm w-9 text-lg mx-0.5 nh-bs-btn';
      a.href = site.url + q;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.title = (nhGsT().bsFind || PANEL_T.en.bsFind) + ' ' + site.name;
      // A flat one-colour monogram, NOT the service's favicon. The favicons were
      // full-colour logos on a filled tile, so these two buttons were the only
      // things in the action row that did not read as outlined icon buttons
      // (Pawel). Dropping them also removes an outbound request to each site on
      // every book page, which matters for a server with no internet access.
      // The site name stays in the title attribute.
      // Ship a real logo where we have one. The files are white-on-transparent,
      // so they are used as a CSS MASK rather than an <img>: the glyph then takes
      // the button's own colour and its amber hover, exactly like the material
      // icons next to it, instead of being a second visual language. Sites with
      // no logo keep the monogram.
      if (NH_BS_LOGOS.indexOf(site.id) !== -1) {
        const lg = document.createElement('span');
        lg.className = 'nh-bs-logo';
        lg.style.setProperty('--nh-bs-logo', 'url("/_nh/booksites/' + site.id + '.png")');
        a.appendChild(lg);
      } else {
        const letter = document.createElement('span');
        letter.className = 'nh-bs-letter';
        letter.textContent = site.name.charAt(0).toUpperCase();
        a.appendChild(letter);
      }
      box.appendChild(a);
    });
    // Sit directly after "mark as finished" and therefore BEFORE the 3-dot menu,
    // rather than trailing the whole row. Anchored on the beenhere glyph; if a
    // build has no such button we fall back to the old append.
    const finished = Array.prototype.find.call(row.children, (c) => {
      const g = c.querySelector('.material-symbols');
      return g && g.textContent.trim().toLowerCase() === 'beenhere';
    });
    if (finished && finished.nextSibling) row.insertBefore(box, finished.nextSibling);
    else if (finished) row.appendChild(box);
    else row.appendChild(box);
  }

  // ---- Who's reading this (#23) ----
  // A facepile button in the action row, sitting before the book-site links:
  // it exists only when at least one OTHER user has this book in progress or
  // finished (data from /_nh/api/progress?item=, the shared store each browser
  // feeds - see nhFamilyProgressSync). Click opens a popup listing everyone.
  const nhRd = { key: '', rows: null, fetching: false };

  function nhRdAgo(ts) {
    if (!ts) return '';
    try {
      const rtf = new Intl.RelativeTimeFormat(getUserLanguage() || 'en', { numeric: 'auto' });
      const d = Date.now() - ts;
      const min = 60000, hr = 3600000, day = 86400000;
      if (d < hr) return rtf.format(-Math.max(1, Math.round(d / min)), 'minute');
      if (d < day) return rtf.format(-Math.round(d / hr), 'hour');
      if (d < 30 * day) return rtf.format(-Math.round(d / day), 'day');
      if (d < 365 * day) return rtf.format(-Math.round(d / (30 * day)), 'month');
      return rtf.format(-Math.round(d / (365 * day)), 'year');
    } catch (e) {
      return new Date(ts).toLocaleDateString();
    }
  }

  function nhRdMyId() {
    try { const u = window.$nuxt.$store.state.user.user; return (u && u.id) || ''; } catch (e) { return ''; }
  }

  function nhRdAv(uid, name, cls) {
    const av = document.createElement('span');
    av.className = cls;
    av.textContent = (name || '?').charAt(0).toUpperCase();
    nhAvatarInto(av, uid);
    return av;
  }

  function nhRdOpen() {
    const T = nhGsT();
    const old = document.getElementById('nh-rd-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-rd-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const title = document.createElement('span'); title.textContent = T.rdTitle || PANEL_T.en.rdTitle;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×';
    x.addEventListener('click', close);
    head.appendChild(title); head.appendChild(x);
    const list = document.createElement('div'); list.className = 'nh-rd-list';
    (nhRd.rows || []).forEach((row) => {
      const li = document.createElement('div'); li.className = 'nh-rd-row';
      li.appendChild(nhRdAv(row.uid, row.name, 'nh-rd-av'));
      const name = document.createElement('span'); name.className = 'nh-rd-name'; name.textContent = row.name;
      if (row.out) { // admin view: user opted out, marked instead of hidden
        const off = document.createElement('span');
        off.className = 'material-symbols nh-sb-opted';
        off.textContent = 'visibility_off';
        off.title = T.socOpted || PANEL_T.en.socOpted;
        name.appendChild(off);
      }
      li.appendChild(name);
      const stat = document.createElement('span'); stat.className = 'nh-rd-stat';
      if (row.fin) {
        const fin = document.createElement('span'); fin.className = 'nh-rd-fin';
        fin.textContent = T.rdFin || PANEL_T.en.rdFin;
        stat.appendChild(fin);
      } else {
        const bar = document.createElement('span'); bar.className = 'nh-rd-bar';
        const fill = document.createElement('span'); fill.className = 'nh-rd-fill';
        fill.style.width = Math.round(row.p * 100) + '%';
        bar.appendChild(fill);
        const pct = document.createElement('span'); pct.className = 'nh-rd-pct';
        pct.textContent = Math.round(row.p * 100) + '%';
        stat.appendChild(bar); stat.appendChild(pct);
      }
      const when = document.createElement('span'); when.className = 'nh-rd-when'; when.textContent = nhRdAgo(row.ts);
      stat.appendChild(when);
      li.appendChild(stat);
      list.appendChild(li);
    });
    box.appendChild(head); box.appendChild(list);
    overlay.appendChild(bg); overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  function nhWhoReading() {
    const wrapper = nh3ItemWrap();
    const m = window.location.pathname.match(/\/item\/([A-Za-z0-9_-]+)/);
    if (!wrapper || !m) { nhRd.key = ''; nhRd.rows = null; return; }
    // #25: off by default now - the server decides whether this row exists
    const soc = nhSocEff();
    if (!soc || !soc.whoReading) {
      const fp0 = wrapper.querySelector('#nh-rd-fp');
      if (fp0) fp0.remove();
      return;
    }
    const itemId = m[1];
    nhScFetch(); // the avatars map rides the series-meta payload

    if (nhRd.key !== itemId) {
      if (nhRd.fetching) return;
      const tok = nhSrToken();
      if (!tok) return;
      nhRd.fetching = true;
      // Admins read the gated twin: it includes opted-out users (flagged) and
      // is never dark - they see everything, marked (Pawel).
      const rdEp = isUserAdmin() ? '/_nh/api/progress-admin?item=' : '/_nh/api/progress?item=';
      fetch(rdEp + encodeURIComponent(itemId), { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          nhRd.fetching = false;
          nhRd.key = itemId;
          const users = (j && j.users) || {};
          const me = nhRdMyId();
          const rows = [];
          Object.keys(users).forEach((uid) => {
            if (uid === me) return;
            const u = users[uid] || {};
            rows.push({ uid: uid, name: u.user || '?', p: u.f ? 1 : (Number(u.p) || 0), fin: !!u.f, ts: Number(u.ts) || 0, out: !!u.out });
          });
          // in-progress first, then finished, each newest first
          rows.sort((a, b) => (a.fin - b.fin) || (b.ts - a.ts));
          nhRd.rows = rows;
        })
        .catch(() => { nhRd.fetching = false; nhRd.key = itemId; nhRd.rows = []; });
      return; // rendered on the tick after the data lands
    }

    const existing = wrapper.querySelector('#nh-rd-fp');
    if (!nhRd.rows || !nhRd.rows.length) { if (existing) existing.remove(); return; }
    const bsRow = wrapper.querySelector('.nh-bs-row');
    const sig = itemId + '|' + nhRd.rows.map((r) => r.uid + ':' + (r.fin ? 'f' : r.p) + (r.out ? '!' : '')).join(',') + '|' + (nhSc.ts || 0);
    if (existing && existing.dataset.sig === sig) {
      // injectBookSites re-inserts its row right after the beenhere button, which
      // can leapfrog it in front of this one - keep the facepile before it.
      if (bsRow && existing.nextElementSibling !== bsRow && bsRow.parentElement) bsRow.parentElement.insertBefore(existing, bsRow);
      return;
    }
    if (existing) existing.remove();

    const T = nhGsT();
    const fp = document.createElement('button');
    fp.type = 'button';
    fp.id = 'nh-rd-fp';
    fp.className = 'nh-rd-btn';
    fp.dataset.sig = sig;
    fp.title = T.rdTitle || PANEL_T.en.rdTitle;
    const shown = nhRd.rows.slice(0, nhRd.rows.length > 3 ? 2 : 3);
    shown.forEach((r) => fp.appendChild(nhRdAv(r.uid, r.name, 'nh-rd-fp-av')));
    if (nhRd.rows.length > shown.length) {
      const more = document.createElement('span');
      more.className = 'nh-rd-fp-av nh-rd-fp-more';
      more.textContent = '+' + (nhRd.rows.length - shown.length);
      fp.appendChild(more);
    }
    fp.addEventListener('click', nhRdOpen);

    if (bsRow && bsRow.parentElement) { bsRow.parentElement.insertBefore(fp, bsRow); return; }
    // No book-site links chosen: anchor the same way injectBookSites does.
    const playBtn = nh3PlayBtn(wrapper);
    if (!playBtn) { fp.remove(); return; }
    let row = playBtn.parentElement;
    while (row && row !== wrapper && !(row.classList.contains('flex') && row.querySelectorAll('button, a').length >= 1)) {
      row = row.parentElement;
    }
    if (!row || row === wrapper) row = playBtn.closest('.flex');
    if (!row) { fp.remove(); return; }
    const finished = Array.prototype.find.call(row.children, (c) => {
      const g = c.querySelector('.material-symbols');
      return g && g.textContent.trim().toLowerCase() === 'beenhere';
    });
    if (finished && finished.nextSibling) row.insertBefore(fp, finished.nextSibling);
    else row.appendChild(fp);
  }


  // ######## ported from ABS 2: expanded recent series (lines 4968-5710) ########
  // ==========================================
  // 10. CUSTOM EXPANDED "RECENT SERIES" SHELF
  // ==========================================
  let nhRecentSeries = { key: '', loading: false, data: null };

  // getBaseNH: prelude (NH3.base)
  function getLibIdNH() { return NH3.libId(); }
  // getTokenNH: prelude (cookie handoff placeholder)
  function escapeHtmlNH(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // HTML -> plain text for descriptions, which ABS stores as markup. Parsed with
  // DOMParser into an INERT document: it has no browsing context, so nothing in the
  // string can load a resource or run a handler on the way past. The old way was to
  // assign it to a detached <div>'s innerHTML and read textContent back, that div
  // still belongs to the live document, and whether an <img src=x onerror> in it
  // fires is left to the engine. Chrome did not; nothing says the next one will not.
  // NOTE this returns TEXT, and text is not safe to interpolate into HTML, an
  // `&lt;img …&gt;` in the source decodes to real markup here. Escape at the sink.
  function nhHtmlToText(html, keepBreaks) {
    const src = keepBreaks
      ? String(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n')
      : String(html);
    try {
      const doc = new DOMParser().parseFromString(src, 'text/html');
      return (doc.body && doc.body.textContent) || '';
    } catch (e) {
      // No DOMParser (should not happen in any supported browser): strip tags crudely
      // rather than fall back to a live-document parse.
      return src.replace(/<[^>]*>/g, '');
    }
  }

  async function fetchRecentSeries(libId, count) {
    const base = getBaseNH();
    const token = getTokenNH();
    const url = `${base}/api/libraries/${libId}/series?sort=addedAt&desc=1&limit=${count}&page=0`;
    const res = await fetch(url, { headers: token ? { Authorization: 'Bearer ' + token } : {}, credentials: 'include' });
    if (!res.ok) return null;
    const d = await res.json();
    await nhScReady(); // custom series covers (A1), have the map for the first render
    return (d.results || []).map(s => {
      const books = s.books || [];
      const covers = books.slice(0, 3).map(b => `${base}/api/items/${b.id || b.libraryItemId}/cover?width=400`);
      // book ids feed the completion badge (#13); progress itself is read live at
      // render time, so this cached list never goes stale as you listen.
      const bookIds = books.map(b => b.id || b.libraryItemId).filter(Boolean);
      return { id: s.id, name: s.name, count: books.length, covers, bookIds };
    });
  }

  function findNativeRecentSeriesRow() {
    return nhShelfRows().find(r => {
      if (nhShelfId(r) === 'recent-series') return true;
      const h2 = r.querySelector('h2'); if (!h2) return false;
      const t = h2.textContent.trim().toLowerCase();
      return t.includes('recent series') || t.includes('ostatnie serie') || t.includes('najnowsze serie');
    }) || null;
  }

  function renderRecentSeriesInner(list, libId, base) {
    const lang = getUserLanguage().split('-')[0].toLowerCase();
    const titleMap = { en: 'Recent Series', pl: 'Ostatnie serie', de: 'Neue Serien', fr: 'Séries récentes' };
    // ABS's own heading for the shelf is already in the reader's language
    const nat = findNativeRecentSeriesRow();
    const natH = nat && nat.querySelector('h2');
    const title = (natH && natH.textContent.trim()) || titleMap[lang] || titleMap.en;
    const token = getTokenNH();
    const tq = token ? '&token=' + encodeURIComponent(token) : '';
    const layers = ['c1', 'c2', 'c3'];
    const cards = list.map(s => {
      // Custom series cover (A1): the uploaded image becomes the FRONT of the
      // stack, books #1/#2 still peek out behind, matching stock series.
      const custom = nhScUrl(s.id);
      const base3 = (s.covers || []).slice(0, 3);
      const cv = custom ? [custom].concat(base3.slice(0, 2)) : base3;
      let inner = cv.length
        ? cv.map((url, i) => {
            const isCustom = custom && i === 0;
            const q = isCustom ? '' : tq; // custom covers are public, no token needed
            return `<div class="nh-rs-cover ${layers[i]}${isCustom ? ' custom' : ''}"><i class="nh-rs-bg" style="background-image:url('${url}${q}')"></i><i class="nh-rs-fg" style="background-image:url('${url}${q}')"></i></div>`;
          }).join('')
        : `<div class="nh-rs-cover c1" style="background:var(--nh-raised)"></div>`;
      const route = `/library/${libId}/series/${s.id}`;
      // Completion badge (#13). Built here rather than by the tick decorator
      // because this row is rendered as one HTML string, not from live cards.
      const sp = nhSettings.seriesProgressBadge === false ? null : nhSpState(s.bookIds);
      const spHtml = sp
        ? `<div class="nh-sp nh-sp-${sp.state}" title="${escapeHtmlNH(nhSpLabel(sp))}" aria-label="${escapeHtmlNH(nhSpLabel(sp))}">✓</div>`
        : '';
      return `<a class="nh-rs-card" data-route="${route}" href="${base}${route}">
        <div class="nh-rs-covers">${inner}<div class="nh-rs-count">${s.count}</div>${spHtml}</div>
        <p class="nh-rs-name">${escapeHtmlNH(s.name)}</p>
      </a>`;
    }).join('');
    return `<h2 class="nh-rs-heading">${escapeHtmlNH(title)}</h2><div class="nh-rs-scroll">${cards}</div>`;
  }

  function injectRecentSeriesStyles() {
    if (document.getElementById('nh-recent-series-style')) return;
    const s = document.createElement('style');
    s.id = 'nh-recent-series-style';
    s.textContent = `
      #nh-recent-series-row { margin: 0 0 2.2rem; box-sizing: border-box; width: 100%; }
      #nh-recent-series-row .nh-rs-heading { font-family: var(--nh-serif) !important; font-weight: 500; font-size: 1.55rem; letter-spacing: -0.01em; color: var(--nh-text-1, #f4eee2); margin: 0 0 1rem; }
      #nh-recent-series-row .nh-rs-scroll { display: flex; flex-wrap: nowrap; gap: calc(var(--nh-rs-cw, 140px) * 0.076); overflow-x: auto; overflow-y: hidden; padding: 6px 2px 14px; scrollbar-width: none; -ms-overflow-style: none; }
      #nh-recent-series-row .nh-rs-scroll::-webkit-scrollbar { display: none; height: 0; width: 0; }
      #nh-recent-series-row .nh-rs-card { flex: 0 0 auto; width: calc(var(--nh-rs-cw, 140px) * 1.171); text-decoration: none; }
      #nh-recent-series-row .nh-rs-covers { position: relative; width: var(--nh-rs-cw, 140px); height: var(--nh-rs-cw, 140px); margin-bottom: 8px; overflow: visible; }
      #nh-recent-series-row .nh-rs-cover { position: absolute; top: 0; left: 0; width: var(--nh-rs-cw, 140px); height: var(--nh-rs-cw, 140px); border-radius: 12px; overflow: hidden; background-color: var(--nh-raised); box-shadow: 0 10px 24px rgba(0,0,0,0.42); transition: filter .2s ease, box-shadow .2s ease; }
      #nh-recent-series-row .nh-rs-bg, #nh-recent-series-row .nh-rs-fg { position: absolute; inset: 0; display: block; background-position: center; background-repeat: no-repeat; border-radius: inherit; }
      #nh-recent-series-row .nh-rs-bg { background-size: cover; filter: blur(14px) brightness(0.85); transform: scale(1.15); }
      #nh-recent-series-row .nh-rs-fg { background-size: contain; }
      #nh-recent-series-row .nh-rs-cover.custom .nh-rs-fg { background-size: cover; }
      html.nh-covers-std #nh-recent-series-row .nh-rs-covers { height: calc(var(--nh-rs-cw, 140px) * 1.6); }
      html.nh-covers-std #nh-recent-series-row .nh-rs-cover { height: calc(var(--nh-rs-cw, 140px) * 1.6); }
      #nh-recent-series-row .nh-rs-cover.c1 { transform: translate(0,0); z-index: 3; }
  /* Only the FRONT cover keeps the deep 0 10px 24px shadow. The back layers sit
     lowest, so theirs is what reached the title, short and tight here, which is
     what lets the caption ride 10px higher without landing in it (Pawel). */
  #nh-recent-series-row .nh-rs-cover.c2, #nh-recent-series-row .nh-rs-cover.c3 { box-shadow: 0 4px 10px rgba(0,0,0,0.38); }
      #nh-recent-series-row .nh-rs-cover.c2 { transform: translate(calc(var(--nh-rs-cw, 140px) * 0.086), 0); z-index: 2; filter: brightness(0.78); }
      #nh-recent-series-row .nh-rs-cover.c3 { transform: translate(calc(var(--nh-rs-cw, 140px) * 0.171), 0); z-index: 1; filter: brightness(0.60); }
      #nh-recent-series-row .nh-rs-card:hover .nh-rs-cover.c1 { filter: brightness(0.7); box-shadow: 0 10px 24px rgba(0,0,0,0.42); }
      #nh-recent-series-row .nh-rs-count { position: absolute; left: 8px; top: 8px; z-index: 5; background: rgba(255,255,255,0.55); backdrop-filter: blur(10px) brightness(1.2) saturate(1.05); -webkit-backdrop-filter: blur(10px) brightness(1.2) saturate(1.05); border: 1px solid rgba(255,255,255,0.35); box-shadow: 0 2px 8px rgba(0,0,0,0.4); border-radius: 999px; min-width: 1.7em; text-align: center; padding: 0.12em 0.45em; color: #000; font-weight: 700; font-size: clamp(8px, calc(var(--nh-rs-cw, 140px) * 0.078), 12.5px); font-family: var(--nh-sans, system-ui); }
      #nh-recent-series-row .nh-rs-name { font-family: var(--nh-serif) !important; font-weight: 500; color: var(--nh-text-2, #d8cfc2); font-size: var(--nh-rs-fs, 1rem); margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    `;
    document.head.appendChild(s);
  }

  function nhRouterPush(route) {
    // Page-world path: direct router access (proxy injection, userscript in page context).
    try { if (window.$nuxt && window.$nuxt.$router) { window.$nuxt.$router.push(route); return true; } } catch (e) {}
    try {
      const app = document.getElementById('__layout') || document.getElementById('__nuxt');
      const vue = app && (app.__vue__ || (app.firstElementChild && app.firstElementChild.__vue__));
      if (vue && vue.$router) { vue.$router.push(route); return true; }
    } catch (e) {}
    // Isolated-world path (Chrome content script): window.$nuxt is unreachable, so drive
    // Vue Router through the History API. It listens for popstate and navigates
    // client-side without a full reload, so the media player survives.
    try {
      const base = getBaseNH().replace(/\/$/, '');
      const url = base + route;
      if (window.history && typeof window.history.pushState === 'function') {
        window.history.pushState({}, '', url);
        window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
        return true;
      }
    } catch (e) {}
    return false;
  }

  // Re-centre the ABS virtual grid. ABS lays each card out in a slot that is the
  // card PLUS a trailing gap, and centres those slots inside a width that also
  // holds back room for a scrollbar; both live only on the right, so every row
  // lands left of true centre (measured 17px at 360px/1 column and at
  // 900px/3 columns alike). The offset is measured, not hardcoded: it depends on
  // ABS's gap and on whether the scroller is actually showing a scrollbar.
  // Only the `left` of each card is touched, its inline translate3d and the Vue
  // sizing chain (entitiesPerShelf / bookshelfMarginLeft) are left alone, since
  // overriding those broke card widths and collapsed the series view on resize.
  function nhShelfNudge() {
    const bs = document.getElementById('bookshelf');
    if (!bs || document.body.classList.contains('nh-home')) return;
    let vm = null;
    try { vm = bs.__vue__; } catch (e) {}
    // Derived from the shelf's INTENDED geometry (entitiesPerShelf slots), never
    // from measuring rendered cards. Measuring looked equivalent but was not: a
    // filtered result of two books got centred as a two-card block, landing at a
    // different left edge than the unfiltered grid (Pawel's screenshots). The
    // intended row is eps slots whether or not they are filled, so filtered and
    // unfiltered margins are now identical by construction, and there is no
    // measure-apply feedback loop left to converge.
    if (!vm || !vm.entitiesPerShelf || !vm.totalEntityCardWidth || typeof vm.bookshelfMarginLeft !== 'number') return;
    const eps = vm.entitiesPerShelf;
    const tec = vm.totalEntityCardWidth;                    // card + trailing gap
    const cw = vm.cardWidth || vm.entityWidth || (tec - 24);
    const block = (eps - 1) * tec + cw;                     // no gap after the last card
    const want = (bs.clientWidth - block) / 2;
    // Clamp kept as a guard against a vm caught mid-rebuild reporting nonsense.
    const next = Math.max(-60, Math.min(60, Math.round(want - vm.bookshelfMarginLeft)));
    const cur = parseFloat(bs.style.getPropertyValue('--nh-shelf-nudge')) || 0;
    // 2px deadband, without it a sub-pixel layout oscillates the var every tick.
    if (Math.abs(next - cur) >= 2) bs.style.setProperty('--nh-shelf-nudge', next + 'px');
  }

  function applyRecentSeriesSize() {
    const row = document.getElementById('nh-recent-series-row');
    if (!row) return;
    let w = 0;
    // Use the same rendered size as a real (visible) book cover. Skip hidden
    // Continue-Listening covers (the hero replaces them, so they measure 0).
    const els = document.querySelectorAll('.page-bg-gradient div.pb-20 .box-shadow-book');
    for (const el of els) {
      if (el.closest('#nh-hero-container') || el.closest('#nh-recent-series-row')) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 40) { w = r.width; break; }
    }
    if (!w) { try { w = (window.$nuxt && window.$nuxt.$store && window.$nuxt.$store.state.globals && window.$nuxt.$store.state.globals.bookshelfBookWidth) || 0; } catch (e) {} }
    if (w > 40) row.style.setProperty('--nh-rs-cw', Math.round(w) + 'px'); // square: width === height in CSS

    // Match the series title font to the book card titles (they scale with the size button too).
    const titles = document.querySelectorAll('.page-bg-gradient div.pb-20 .box-shadow-book + div.mt-2 p.text-start');
    for (const t of titles) {
      if (t.closest('#nh-hero-container') || t.closest('#nh-recent-series-row')) continue;
      if (t.getBoundingClientRect().width > 10) { row.style.setProperty('--nh-rs-fs', getComputedStyle(t).fontSize); break; }
    }
  }

  // Where our Recent Series row lives. Before ABS's own (hidden) Recent Series
  // row when there is one. ABS only sends that shelf when series were added
  // lately, though (Pawel's 1,800-book library has none), and the row used to be
  // appended to #bookshelf then: AFTER the whole list of rows, under the list's
  // 6em bottom margin (a ~105px gap, 2.8.2), and out of reach of the home
  // section order, which only sees the list's own children. Now it goes into the
  // list where ABS would have put it, right after Recently Added, or at the end
  // of the list. Moves only when it is not already there, so ticks stay quiet.
  function nhRsPlace(row) {
    const nativeRow = findNativeRecentSeriesRow();
    if (nativeRow && nativeRow.parentNode) {
      if (row.nextElementSibling !== nativeRow) nativeRow.parentNode.insertBefore(row, nativeRow);
      return true;
    }
    const host = nhHomeRowHost();
    if (!host) {
      if (row.parentNode) return true;
      const bs = document.getElementById('bookshelf');
      if (!bs) return false;
      bs.appendChild(row);
      return true;
    }
    // ABS's own spot for it: after Recently Added, else after the continue rows.
    // A fixed anchor also keeps it from swapping places with our Rate / Mark
    // finished rows, which are appended at the end of the list as they load.
    const idOf = (el) => nhShelfId(el) || nhShelfId(el.querySelector && el.querySelector('.bookshelf-row'));
    const kids = Array.prototype.filter.call(host.children, (el) => el !== row);
    let anchor = null;
    for (const k of ['recently-added', 'continue-series', 'continue-reading', 'continue-listening']) {
      anchor = kids.find((el) => idOf(el) === k) || null;
      if (anchor) break;
    }
    if (anchor) {
      if (row.previousElementSibling !== anchor) host.insertBefore(row, anchor.nextSibling);
    } else {
      const ours = kids.find((el) => /^nh-(rate|mark)-finished-row$/.test(el.id));
      if (ours) { if (row.nextElementSibling !== ours) host.insertBefore(row, ours); }
      else if (row.parentNode !== host) host.appendChild(row);
    }
    return true;
  }

  async function manageRecentSeries() {
    try {
      const homeOk = /\/library\/[^/]+\/?$/.test(window.location.pathname);
      if (!homeOk || !nhSettings.showCustomRecentSeries || nhSettings.customSeriesCards === false || nhSettings.hideHomeRecentSeries) {
        const ex = document.getElementById('nh-recent-series-row');
        if (ex) ex.remove();
        return;
      }
      const libId = getLibIdNH();
      if (!libId) return;
      const count = Math.max(1, parseInt(nhSettings.recentSeriesCount, 10) || 12);
      const key = libId + ':' + count;

      if (nhRecentSeries.key !== key && !nhRecentSeries.loading) {
        nhRecentSeries.loading = true;
        const data = await fetchRecentSeries(libId, count);
        nhRecentSeries = { key, loading: false, data };
        const stale = document.getElementById('nh-recent-series-row');
        if (stale) stale.remove();
      }
      if (nhRecentSeries.loading || !nhRecentSeries.data || !nhRecentSeries.data.length) return;

      if (document.getElementById('nh-recent-series-row')) {
        // Row already built. Re-park it every cycle (before the hidden native
        // Recent Series row, or into the row list, see nhRsPlace) so it never
        // strands at the bottom when ABS mounts its rows late, and re-copy
        // padding to track ABS's cover-size slider zoom.
        const existing = document.getElementById('nh-recent-series-row');
        const nativeRow = findNativeRecentSeriesRow();
        nhRsPlace(existing);
        try {
          const sib = nativeRow || nhShelfRows().find(r => r.id !== 'nh-recent-series-row');
          const pad = nhShelfIndent(sib);
          if (pad) { existing.style.paddingLeft = pad.left; existing.style.paddingRight = pad.right; }
        } catch (e) {}
        // Refresh the completion badges in place (#13). The row itself is built
        // once per library, so without this a series you just finished would keep
        // its amber tick until the row happened to be rebuilt.
        try {
          const byId = {};
          (nhRecentSeries.data || []).forEach((s) => { byId[s.id] = s.bookIds; });
          existing.querySelectorAll('.nh-rs-card').forEach((a) => {
            const covers = a.querySelector('.nh-rs-covers');
            const sid = ((a.dataset.route || '').split('/series/')[1] || '').split(/[?#]/)[0];
            if (!covers || !sid) return;
            const st = nhSettings.seriesProgressBadge === false ? null : nhSpState(byId[sid]);
            nhSpPaint(covers, st, sid + ':' + (st ? st.state + st.done + '/' + st.n : 'none'));
          });
        } catch (e) {}
        return;
      }

      injectRecentSeriesStyles();
      const base = getBaseNH();
      const nativeRow = findNativeRecentSeriesRow();
      const row = document.createElement('div');
      row.id = 'nh-recent-series-row';
      row.dataset.key = key;
      row.innerHTML = renderRecentSeriesInner(nhRecentSeries.data, libId, base);

      if (!nhRsPlace(row)) return;

      try {
        const sib = nativeRow || nhShelfRows().find(r => r.id !== 'nh-recent-series-row');
        const pad = nhShelfIndent(sib);
        if (pad) { row.style.paddingLeft = pad.left; row.style.paddingRight = pad.right; }
      } catch (e) {}

      // Navigation is handled by a single delegated listener (nhBindRecentSeriesNav),
      // not per-card handlers, the row's innerHTML is rebuilt on data changes, which
      // would strip listeners bound to individual <a> elements and let the browser
      // follow the raw href, reloading the page and killing playback.
      nhBindRecentSeriesNav();
      // Scroll arrows, the ones ABS gives its own shelves (#21).
      nhShelfArrows(row, '.nh-rs-heading', '.nh-rs-scroll');
    } catch (e) {}
  }

  // One capture-phase listener on a stable ancestor. Intercepts clicks on any current
  // or future .nh-rs-card and routes them client-side, so the media player survives.
  // Tagged on the node itself (not a module flag) so it re-binds if #bookshelf is
  // replaced on library switches.
  function nhBindRecentSeriesNav() {
    const host = document.body;
    if (!host || host.dataset.nhRsNav === '1') return;
    host.dataset.nhRsNav = '1';
    host.addEventListener('click', (e) => {
      const card = e.target.closest && e.target.closest('.nh-rs-card');
      if (!card) return;
      const rt = card.getAttribute('data-route');
      if (rt && nhRouterPush(rt)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  // Series deck scaling. Baseline constants (196/168/12/24) were designed at slider=100
  // (getSizeMultiplier = 100/120), so scale = m * 1.2 keeps slider 100 pixel-identical
  // to the baseline. Pure store read, no DOM measurement, no calibration. If the getter
  // is missing the vars stay unset and CSS fallbacks freeze the baseline look.
  // A store.watch updates the vars synchronously on slider commits: ABS re-measures its
  // dummy card right after the commit, and if the vars lag one mutation tick the shelf
  // computes slots from the previous size (rows overlap / titles clipped).
  let nhSeriesWatched = false;
  function nhSeriesScale() {
    if (nhSettings.customSeriesCards === false) return;
    const store = window.$nuxt && window.$nuxt.$store;
    if (!store) return;
    let m;
    try { m = store.getters['user/getSizeMultiplier']; } catch (e) { return; }
    if (typeof m !== 'number' || !(m > 0.05) || !(m < 10)) return;
    // 1.6:1 mode grows tile heights x1.6, so shrink the base scale to keep the
    // stacked cards' footprint close to the stock series cards at the same slider.
    const s = m * (document.documentElement.classList.contains('nh-covers-std') ? 0.85 : 1.2);
    const root = document.documentElement.style;
    root.setProperty('--nh-series-w', Math.round(196 * s) + 'px');
    root.setProperty('--nh-series-cover', Math.round(168 * s) + 'px');
    root.setProperty('--nh-series-off1', Math.round(12 * s) + 'px');
    root.setProperty('--nh-series-off2', Math.round(24 * s) + 'px');
    if (!nhSeriesWatched && typeof store.watch === 'function') {
      nhSeriesWatched = true;
      try { store.watch((state, getters) => getters['user/getSizeMultiplier'], () => nhSeriesScale()); } catch (e) {}
      // ABS measures its dummy card once in mounted(), before these vars existed on a
      // cold load, and window resize only recomputes columns from that stale measurement
      // (windowResize -> executeRebuild -> initSizeData; no re-measure). Call the
      // component's own setCardSize + executeRebuild once, as soon as it exists.
      let tries = 0;
      const nudge = setInterval(() => {
        tries++;
        const el = document.getElementById('bookshelf');
        const vm = el && el.__vue__;
        if (vm && typeof vm.setCardSize === 'function') {
          clearInterval(nudge);
          Promise.resolve(vm.setCardSize()).then(() => { if (typeof vm.executeRebuild === 'function') vm.executeRebuild(); }).catch(() => {});
        } else if (tries > 20) clearInterval(nudge);
      }, 300);
    }
  }

  // Mark <html> when the current library prefers standard 1.6:1 covers, so CSS can
  // adapt card typography per mode. Getter returns 1.6 or 1 (square).
  function nhCoverModeClass() {
    let r = 1;
    try { r = window.$nuxt.$store.getters['libraries/getBookCoverAspectRatio'] || 1; } catch (e) { return; }
    const want = r > 1;
    if (document.documentElement.classList.contains('nh-covers-std') !== want) {
      nh3Cls(document.documentElement, 'toggle', 'nh-covers-std', want);
    }
  }

  // Series page single-scroll: shift the header up in lockstep with the grid,
  // capped at the header's own overflow, a short header effectively stays
  // pinned, a long one (expanded description) scrolls away with the books.
  function nhSeriesSyncScroll() {
    const h = document.getElementById('nh-series-header');
    const bs = document.getElementById('bookshelf');
    if (!h || !bs) return;
    if (window.innerWidth < 1024) {
      if (h.scrollTop) h.scrollTop = 0;
      if (bs.dataset.nhSpExtra) { bs.style.removeProperty('--nh-sp-extra'); delete bs.dataset.nhSpExtra; }
      // Phones: the page wrapper scrolls and the shelf is full-height, header
      // and books are one flow. Nothing to sync, and nothing may be left over
      // from the desktop path.
      if (h.style.transform) h.style.transform = '';
      return;
    }
    if (h.style.transform) h.style.transform = '';
    // The header is a column-height box with hidden internal scroll; we drive
    // its scrollTop in lockstep with the grid, so the page reads as ONE scroll.
    const over = Math.max(0, h.scrollHeight - h.clientHeight);
    // Guarantee the grid can scroll at least `over` px (short shelf + long
    // description = unreachable header tail). naturalRange is deliberately NOT
    // clamped: when the grid's content is SHORTER than its viewport it goes
    // negative, and the spacer must absorb that deficit too.
    const extra = parseInt(bs.dataset.nhSpExtra || '0', 10) || 0;
    const naturalRange = (bs.scrollHeight - extra) - bs.clientHeight;
    const need = Math.max(0, Math.ceil(over - naturalRange));
    if (Math.abs(need - extra) > 2) {
      bs.dataset.nhSpExtra = String(need);
      if (need) bs.style.setProperty('--nh-sp-extra', need + 'px');
      else bs.style.removeProperty('--nh-sp-extra');
    }
    const want = Math.min(bs.scrollTop, over);
    if (Math.abs(h.scrollTop - want) > 1) h.scrollTop = want;
  }

  // Tag finished covers. Anchored on [id^="cover-area-"], the progressBar's real
  // positioned ancestor, book cards on this build don't carry cy-id="card", which is
  // why the previous card-anchored tagger matched nothing. bg-success is confirmed
  // present on finished bars (user-supplied DOM), so the class check is sufficient
  // and needs no Vue access (works from extensions too).
  function nhTagFinished() {
    document.querySelectorAll('[cy-id="progressBar"]').forEach((p) => {
      const host = p.closest('[id^="cover-area-"]') || p.closest('[cy-id="card"]');
      if (host) host.classList.toggle('nh-finished', p.classList.contains('bg-success'));
    });
  }

  // Series detail page header: series name, authors, count · duration, and the
  // description of book #1 (smallest whole sequence ≥ 1; 0.x novellas lose to real
  // entries; fractional beats none). Data read straight from the bookshelf vm's
  // loaded entities, no extra API call. Idempotent: updates in place each cycle.
  function nhSeriesHeader() {
    const onSeries = NH3.route().name === 'series-page';
    // ABS 3: the header becomes the first child of the box under the toolbar,
    // beside ABS's own grid wrapper (which stays the scroller and re-measures itself)
    const stb = onSeries ? document.querySelector('.page-bg-gradient .box-shadow-toolbar') : null;
    const gh = stb ? stb.nextElementSibling : null;
    const bookshelf = gh ? Array.prototype.find.call(gh.children, (c) => c.id !== 'nh-series-header') : null;
    const existing = document.getElementById('nh-series-header');
    if (!onSeries || !bookshelf) {
      if (existing) {
        const par = existing.parentNode;
        existing.remove();
        if (par && par.classList) par.classList.remove('nh-series-cols');
      }
      if (bookshelf) {
        bookshelf.classList.remove('nh-with-series-header');
        if (bookshelf.parentNode && bookshelf.parentNode.classList) bookshelf.parentNode.classList.remove('nh-series-cols');
      }
      document.documentElement.style.removeProperty('--nh-sh-h');
      nh3Cls(document.body, 'remove', 'nh-series-page');
      nh3Cls(document.body, 'remove', 'nh-series-ready');
      if (window.__nhRatingsMount) try { window.__nhRatingsMount(null, null); } catch (e) {}
      return;
    }
    // PHASE 1, structure, synchronously on the FIRST tick of the route (before any
    // data): build the header shell with skeleton bars, enter the two-column layout,
    // and re-measure the shelf ONCE. Books then render at their final width straight
    // away; the fetched text later fills a column whose size never changes, no more
    // "everything shifts left once the description arrives".
    let h = existing;
    if (!h) {
      h = document.createElement('div');
      h.id = 'nh-series-header';
      h.className = 'nh-sh-loading';
      h.dataset.born = String(Date.now());
      h.innerHTML = '<div class="nh-sh-cover"></div><div class="nh-sh-eyebrow"><span class="nh-sh-eyelabel">Series</span><span class="nh-sh-tools"></span></div><h1></h1><div class="nh-sh-author"></div><div class="nh-sh-stats"></div><div class="nh-sh-rate"></div><p class="nh-sh-desc"></p><button type="button" class="nh-sh-more" style="display:none"></button>';
      bookshelf.parentNode.insertBefore(h, bookshelf);
    }
    bookshelf.classList.add('nh-with-series-header');
    nh3Cls(document.body, 'add', 'nh-series-page');
    if (bookshelf.parentNode && bookshelf.parentNode.classList) bookshelf.parentNode.classList.add('nh-series-cols');
    // The header is always a SIBLING above the shelf: on phones the wrapper
    // scrolls both as one flow, on desktop it is the left column pane. It lived
    // inside #bookshelf for one round; that put it at the mercy of ABS's shelf
    // rebuilds and of a scroller whose position resets on every viewport-height
    // change (Android URL bar).
    if (h.parentElement === bookshelf) bookshelf.parentNode.insertBefore(h, bookshelf);
    document.documentElement.style.setProperty('--nh-sh-h', h.offsetHeight + 'px');

    nh3Cls(document.body, 'add', 'nh-series-ready');

    // PHASE 2, content, once the series' books are in (one list call per series)
    const seriesId = NH3.route().id;
    const ents = nh3SeriesEnts(NH3.route().libId, seriesId);
    if (!ents || !ents.length) return;

    let seriesName = '', best = null, bestScore = Infinity, dur = 0;
    const authors = [];
    const authorIds = {};
    ents.forEach((e) => {
      const md = (e.media && e.media.metadata) || {};
      if (e.media && e.media.duration) dur += e.media.duration;
      if (md.authorName && authors.indexOf(md.authorName) === -1) authors.push(md.authorName);
      (md.authors || []).forEach((a) => { if (a && a.id && a.name && !authorIds[a.name]) authorIds[a.name] = a.id; });
      const se = md.series;
      if (se && se.name && !seriesName) seriesName = se.name;
      const q = se ? parseFloat(se.sequence) : NaN;
      // integer ≥1 scores its own value (1 wins), fractional ≥1 after all integers,
      // sub-1 novellas after those, sequence-less last
      const score = isFinite(q) ? (q >= 1 ? (Number.isInteger(q) ? q : q + 1000) : q + 2000) : 3000;
      if (score < bestScore) { bestScore = score; best = e; }
    });

    let desc = '';
    try {
      const raw = best && best.media && best.media.metadata && best.media.metadata.description;
      if (raw) {
        // Keep paragraph structure: <br>/<p> become newlines, then strip the rest.
        // .nh-sh-desc renders white-space:pre-line, so these breaks survive,         // same treatment the admin's pasted formatting gets. Parsed inertly.
        desc = nhHtmlToText(raw, true).replace(/\n{3,}/g, '\n\n').trim();
      }
    } catch (e) {}
    // Admin-written override wins over book #1's blurb (null while still loading).
    const customDesc = nhSdText(seriesId);
    if (customDesc) desc = customDesc;

    const TT = nhGsT();
    const total = ents.length;
    const allLoaded = true;
    const durStr = allLoaded && dur > 60 ? Math.floor(Math.round(dur / 60) / 60) + 'h ' + (Math.round(dur / 60) % 60) + 'm' : '';
    const statsLine = [total + ' ' + nhWordForm(total, TT.shBookForms || PANEL_T.en.shBookForms), durStr].filter(Boolean).join(' · ');

    h.classList.remove('nh-sh-loading');
    const set = (sel, txt) => { const el = h.querySelector(sel); if (el && el.textContent !== txt) el.textContent = txt; };
    set('.nh-sh-eyelabel', TT.shSeries || PANEL_T.en.shSeries);
    set('h1', seriesName);
    set('.nh-sh-stats', statsLine);
    set('.nh-sh-desc', desc);
    const dEl = h.querySelector('.nh-sh-desc');
    dEl.style.display = desc ? '' : 'none';

    // Read-more: shown only when the clamp actually cuts the text off.
    const moreBtn = h.querySelector('.nh-sh-more');
    if (moreBtn) {
      if (!moreBtn.dataset.nhInit) {
        moreBtn.dataset.nhInit = '1';
        moreBtn.addEventListener('click', () => dEl.classList.toggle('nh-open'));
      }
      const openD = dEl.classList.contains('nh-open');
      const clamped = !openD && !!desc && dEl.scrollHeight > dEl.clientHeight + 2;
      moreBtn.style.display = (openD || clamped) ? '' : 'none';
      const moreTxt = openD ? (TT.sdLess || PANEL_T.en.sdLess) : (TT.sdMore || PANEL_T.en.sdMore);
      if (moreBtn.textContent !== moreTxt) moreBtn.textContent = moreTxt; // an unchanged write would wake the observer again
    }

    // Author line with clickable names (SPA-routed to the author page). Rebuilt
    // only when the author set changes; names without a resolvable id stay text.
    const authEl = h.querySelector('.nh-sh-author');
    if (authEl) {
      const libm = location.pathname.match(/\/library\/([^/]+)\//);
      const auMap = nhAuthorIdMap(libm ? libm[1] : '');
      Object.keys(auMap).forEach((n) => { if (!authorIds[n]) authorIds[n] = auMap[n]; });
      const sig = authors.slice(0, 2).map((n) => n + ':' + (authorIds[n] || '')).join('|') + (authors.length > 2 ? '|+' : '');
      if (authEl.dataset.nhSig !== sig) {
        authEl.dataset.nhSig = sig;
        authEl.textContent = '';
        if (authors.length) {
          const byTxt = typeof TT.shBy === 'string' ? TT.shBy : PANEL_T.en.shBy;
          if (byTxt) authEl.appendChild(document.createTextNode(byTxt));
          authors.slice(0, 2).forEach((name, i) => {
            if (i) authEl.appendChild(document.createTextNode(', '));
            const aid = authorIds[name];
            if (aid) {
              const a = document.createElement('a');
              a.textContent = name;
              a.href = NH3.base + NH3.v3path('/author/' + aid);
              a.addEventListener('click', (e) => { e.preventDefault(); nhRouterPush('/author/' + aid); });
              authEl.appendChild(a);
            } else {
              authEl.appendChild(document.createTextNode(name));
            }
          });
          if (authors.length > 2) authEl.appendChild(document.createTextNode(typeof TT.shMore === 'string' ? TT.shMore : PANEL_T.en.shMore));
        }
      }
    }

    // A3 (revised per user): the series rating is DERIVED from the books' own
    // ratings, there is no separate user-entered series rating. Tear down any
    // widget instance an older build left mounted, then render the aggregate.
    if (window.__nhRatingsMount) { try { window.__nhRatingsMount(null, null); } catch (e) {} }
    nhSeriesBooksAvg(h, ents);
    nhSeriesHeaderCover(h, seriesId, ents, ents.length);

    document.documentElement.style.setProperty('--nh-sh-h', h.offsetHeight + 'px');
  }

  // Books-average line for the series header: mean of each rated book's average
  // rating, over the series' loaded entities. Needs the WHOLE ratings store,   // fetched once per series route (tiny at family scale) and recomputed from
  // cache on later ticks. Skipped entirely while the ratings widget itself is
  // disabled or its backend is absent (rtLive=false, same backend, same fate).
  const nhSrAvg = { path: null, items: null, fetching: false, tries: 0 };
  // nhSrToken: prelude (cookie handoff placeholder)
  function nhSeriesBooksAvg(h, ents) {
    const slot = h.querySelector('.nh-sh-rate');
    if (!slot) return;
    if (nhSrAvg.path !== location.pathname) {
      nhSrAvg.path = location.pathname;
      nhSrAvg.items = null;
      nhSrAvg.tries = 0;
      slot.textContent = '';
      delete slot.dataset.nhVal;
    }
    if (!nhSrAvg.items) {
      const path = nhSrAvg.path;
      const token = nhSrToken();
      if (!nhSrAvg.fetching && nhSrAvg.tries < 5 && token) {
        nhSrAvg.fetching = true;
        nhSrAvg.tries++;
        fetch('/_nh/api/ratings', { headers: { Authorization: 'Bearer ' + token }, credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            nhSrAvg.fetching = false;
            if (nhSrAvg.path !== path) return;
            if (j && j.items) nhSrAvg.items = j.items;
            else nhSrAvg.tries = 5; // backend said no, stop asking this route
          })
          .catch(() => { nhSrAvg.fetching = false; });
      }
      return;
    }
    let sum = 0, rated = 0;
    ents.forEach((e) => {
      const rs = nhSrAvg.items[e.id];
      if (!rs) return;
      const stars = Object.keys(rs).map((k) => rs[k] && rs[k].stars).filter((v) => typeof v === 'number');
      if (!stars.length) return;
      sum += stars.reduce((a, b) => a + b, 0) / stars.length;
      rated++;
    });
    if (!rated) { if (slot.firstChild) slot.textContent = ''; slot.style.display = 'none'; delete slot.dataset.nhVal; return; }
    const avg = sum / rated;
    slot.style.display = '';
    const sig = avg.toFixed(2) + ':' + rated + ':' + ents.length;
    if (slot.dataset.nhVal === sig) return;
    slot.dataset.nhVal = sig;
    slot.textContent = '';
    const stars = document.createElement('span');
    stars.className = 'nh-rt-stars';
    const base = document.createElement('span');
    base.textContent = '★★★★★';
    const fill = document.createElement('span');
    fill.className = 'nh-rt-fill';
    fill.textContent = '★★★★★';
    stars.appendChild(base);
    stars.appendChild(fill);
    nhStarFill(stars, fill, avg);
    const score = document.createElement('span');
    score.className = 'nh-rt-score';
    score.textContent = nhStarText(avg);
    const TT = nhGsT();
    const txt = document.createElement('span');
    txt.className = 'nh-sh-rate-note';
    txt.textContent = rated + '/' + ents.length + ' ' + (TT.shRated || PANEL_T.en.shRated);
    slot.appendChild(stars);
    slot.appendChild(score);
    slot.appendChild(txt);
  }


  // ######## ported from ABS 2: library list helpers (global search) (lines 5711-6039) ########
  // ===================== GLOBAL CROSS-LIBRARY SEARCH (A2) =====================
  // Replaces the appbar's per-library search with a fan-out across every library
  // the user can access (the native panel stays available via the toggle). ABS's
  // own input is kept, identical look, v-model untouched, we listen on it, hide
  // the native .globalSearchMenu with a body class, and render our own merged
  // panel: books deduped by normalized title+author carrying one library chip per
  // copy; series and authors merged by name the same way. All user strings render
  // via textContent. /api/libraries is already permission-filtered server-side,
  // so restricted users only ever fan out over their own libraries.
  const nhGs = { libs: null, q: '', seq: 0, results: null, flat: [], sel: -1, open: false, timer: null, fetching: false, abort: null, input: null, lists: {} };

  // ABS has no $nuxt.$i18n, language comes from the user's ABS setting via
  // getUserLanguage(), exactly like the settings panel (panelT). An earlier
  // version read $i18n.locale, which threw and silently pinned everything
  // added in v2.0 to English (user report).
  // nhGsT: prelude

  // Pluralize with Polish three-form support: [one, few, many]; two-form
  // languages pass [one, many]. (Mirror of book-details' nhRtWord.)
  // write only a real change: these run on every pass, and a rewrite wakes the observer again
  function nhTxt(el, txt) { txt = String(txt); if (el.textContent !== txt) el.textContent = txt; }
  function nhWordForm(n, forms) {
    if (!Array.isArray(forms) || !forms.length) return '';
    if (forms.length === 2) return n === 1 ? forms[0] : forms[1];
    if (n === 1) return forms[0];
    const d = n % 10, h = n % 100;
    if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return forms[1];
    return forms[2];
  }

  function nhGsNorm(s) {
    s = String(s || '').toLowerCase();
    try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
    return s.replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function nhGsLibs() {
    if (nhGs.libs) return Promise.resolve(nhGs.libs);
    const tok = nhSrToken();
    if (!tok) return Promise.resolve(null);
    return fetch('/api/libraries', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const libs = j && (j.libraries || j);
        if (Array.isArray(libs) && libs.length) nhGs.libs = libs.map((l) => ({ id: l.id, name: l.name, mt: l.mediaType || '' }));
        return nhGs.libs;
      })
      .catch(() => null);
  }

  // one row per title / name, with a chip for every library that has it
  function nhGsMerge(res) {
    const maps = {};
    const put = (kind, key, fresh, copy) => {
      const m = maps[kind] || (maps[kind] = new Map());
      let row = m.get(key);
      if (!row) { row = Object.assign({ copies: [] }, fresh); m.set(key, row); }
      if (!row.copies.some((c) => c.path === copy.path)) row.copies.push(copy);
    };
    const enc = (v) => encodeURIComponent(btoa(unescape(encodeURIComponent(v))));
    res.forEach((pair) => {
      const lib = pair && pair.lib, j = pair && pair.j;
      if (!j) return;
      const L = '/library/' + lib.id;
      const named = (list, kind, path) => (list || []).forEach((x) => { if (x && x.name) put(kind, nhGsNorm(x.name) || x.name, { name: x.name }, { lib: lib, path: L + path(x) }); });
      (j.book || []).concat(j.podcast || []).forEach((b) => {
        const li = b.libraryItem;
        if (!li) return;
        const md = (li.media && li.media.metadata) || {}, author = md.authorName || md.author || '';
        put('books', (nhGsNorm(md.title) || md.title) + '|' + (nhGsNorm(author) || author), { title: md.title || '?', author: author, subtitle: md.subtitle || '' }, { lib: lib, itemId: li.id, path: L + '/item/' + li.id });
      });
      (j.episodes || []).forEach((x) => {
        const li = x.libraryItem || x, ep = li.recentEpisode || x.episode || {};
        const md = (li.media && li.media.metadata) || {};
        if (li.id && ep.title) put('episodes', li.id + '|' + ep.title, { title: ep.title, author: md.title || '' }, { lib: lib, itemId: li.id, path: L + '/item/' + li.id });
      });
      named((j.series || []).map((x) => x.series || x), 'series', (x) => '/series/' + x.id);
      named(j.authors, 'authors', (x) => '/authors/' + x.id);
      named(j.narrators, 'narrators', (x) => '/items?filter=narrators.' + enc(x.name));
      named(j.tags, 'tags', (x) => '/items?filter=tags.' + enc(x.name));
      named(j.genres, 'genres', (x) => '/items?filter=genres.' + enc(x.name));
      named(j.collections, 'collections', (x) => '/collection/' + x.id);
      named(j.playlists, 'playlists', (x) => '/playlist/' + x.id);
    });
    const out = {};
    Object.keys(maps).forEach((k) => { out[k] = Array.from(maps[k].values()); });
    return out;
  }

  // Collections and playlists have no search of their own: ABS sends them whole,
  // books and all. ABS 3's box waits for both before it even starts searching,
  // which is what makes it slow. Here they come after the results, kept 5 minutes.
  function nhGsLists(lib) {
    const c = nhGs.lists[lib.id];
    if (c && Date.now() - c.at < 300000) return c.p;
    const get = (what) => fetch('/api/libraries/' + lib.id + '/' + what, { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null)).then((j) => ((j && j.results) || []).map((x) => ({ id: x.id, name: x.name })), () => []);
    const p = Promise.all([get('collections'), get('playlists')]).then((r) => ({ collections: r[0], playlists: r[1] }));
    nhGs.lists[lib.id] = { at: Date.now(), p: p };
    return p;
  }

  function nhGsRun(q) {
    const seq = ++nhGs.seq;
    if (nhGs.abort) nhGs.abort.abort();
    const ctl = nhGs.abort = new AbortController();
    nhGs.fetching = true;
    nhRsItems(); // warm the ratings map so result rows can carry stars (A7)
    nhGsRender();
    nhGsLibs().then((libs) => {
      if (seq !== nhGs.seq) return;
      if (!libs) { nhGs.fetching = false; nhGsRender(); return; }
      const cur = NH3.libId(), tok = nhSrToken();
      // the library you are in comes first, the others in their own order
      const list = libs.slice().sort((a, b) => (b.id === cur) - (a.id === cur));
      const res = list.map(() => null), low = q.toLowerCase();
      let left = list.length;
      const show = () => {
        if (seq !== nhGs.seq) return;
        const was = nhGs.flat[nhGs.sel];
        nhGs.fetching = left > 0;
        nhGs.results = nhGsMerge(res);
        nhGs.sel = -1;
        nhGsRender();
        if (was) { nhGs.sel = nhGs.flat.findIndex((t) => t.path === was.path); nhGsMark(); }
      };
      list.forEach((lib, i) => {
        fetch('/api/libraries/' + lib.id + '/search?q=' + encodeURIComponent(q) + '&limit=8', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include', signal: ctl.signal })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
          .then((j) => {
            if (seq !== nhGs.seq) return;
            res[i] = { lib: lib, j: j };
            left--;
            // an empty first answer is not "no results" while others are still out
            show();
            if (left) return;
            list.forEach((l, k) => nhGsLists(l).then((x) => {
              if (seq !== nhGs.seq) return;
              const hit = (a) => a.filter((e) => String(e.name || '').toLowerCase().indexOf(low) !== -1).slice(0, 8);
              const c = hit(x.collections), p = hit(x.playlists);
              if (!c.length && !p.length) return;
              res[k] = { lib: l, j: Object.assign({}, res[k] && res[k].j, { collections: c, playlists: p }) };
              show();
            }));
          });
      });
    });
  }

  function nhGsGo(t) {
    const input = nhGs.input;
    if (input) { input.value = ''; nhGsOnInput(input); input.blur(); }
    nhGsClose();
    NH3.go(t.path);
    // phones: leave ABS's search mode, as its own box does
    const back = document.querySelector('header.box-shadow-appbar .shrink-0.md\\:hidden button');
    if (input && back && back.offsetParent && back.closest('div.shrink-0').nextElementSibling && back.closest('div.shrink-0').nextElementSibling.contains(input)) back.click();
  }

  function nhGsClose() {
    nhGs.open = false;
    nhGs.sel = -1;
    const p = document.getElementById('nh-gs-panel');
    if (p) p.remove();
  }

  function nhGsChip(target, name, solo) {
    const chip = document.createElement('span');
    chip.className = 'nh-gs-chip' + (solo ? ' nh-gs-chip-solo' : '');
    chip.textContent = name;
    chip.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); nhGsGo(target); });
    return chip;
  }

  function nhGsRender() {
    if (!nhGs.open) return;
    const wrap = nhGs.input && nhGs.input.isConnected && nhGs.input.closest('.nh-gs-box');
    if (!wrap) return;
    let panel = document.getElementById('nh-gs-panel');
    // phones: the top bar cuts off whatever hangs below it, so the list lives on the page there
    const at = window.innerWidth < 768 ? document.body : wrap;
    if (!panel || panel.parentElement !== at) {
      if (panel) panel.remove();
      panel = document.createElement('div');
      panel.id = 'nh-gs-panel';
      // mousedown, not click: it fires before the input's blur can close us
      panel.addEventListener('mousedown', (e) => e.preventDefault());
      at.appendChild(panel);
    }
    const T = nhGsT(), W = window.$nuxt.$strings, r = nhGs.results || {};
    const multiLib = nhGs.libs && nhGs.libs.length > 1;
    const box = document.createDocumentFragment();
    nhGs.flat = [];
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
    const section = (list, head, icon) => {
      if (!list || !list.length) return;
      box.appendChild(mk('div', 'nh-gs-head', head));
      list.forEach((x) => {
        const c0 = x.copies[0], idx = nhGs.flat.length;
        nhGs.flat.push(c0);
        const row = mk('div', 'nh-gs-row');
        row.dataset.idx = String(idx);
        if (c0.itemId) {
          const img = mk('img', 'nh-gs-cover');
          img.loading = 'lazy'; img.alt = '';
          img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
          img.src = NH3.base + '/api/items/' + c0.itemId + '/cover?width=120';
          row.appendChild(img);
        } else row.appendChild(mk('span', 'nh-gs-icon material-symbols', icon));
        const txt = mk('div', 'nh-gs-text');
        txt.appendChild(mk('p', 'nh-gs-title', x.title || x.name));
        // a hit in the subtitle: show it, or the row looks like a mistake
        const low = nhGs.q.trim().toLowerCase(), inSub = x.subtitle && x.title.toLowerCase().indexOf(low) < 0 && x.subtitle.toLowerCase().indexOf(low) >= 0;
        if (inSub) txt.appendChild(mk('p', 'nh-gs-sub', x.subtitle));
        if (x.author) txt.appendChild(mk('p', 'nh-gs-sub', x.author));
        // Search spans every library, so the gate is the HIT's library, not the
        // one being browsed.
        if (c0.itemId && list === r.books && nhSettings.showRatings !== false && nhSettings.showCardRatings !== false && nhRatingsLibOn(c0.lib.id)) {
          const rr = nhRsAvg(c0.itemId);
          if (rr) txt.appendChild(nhCrStarsEl(rr, 'nh-gs-stars'));
        }
        row.appendChild(txt);
        if (multiLib) {
          const chips = mk('div', 'nh-gs-chips');
          x.copies.forEach((c) => chips.appendChild(nhGsChip(c, c.lib.name, x.copies.length === 1)));
          row.appendChild(chips);
        }
        row.addEventListener('click', () => nhGsGo(c0));
        row.addEventListener('mousemove', () => { if (nhGs.sel !== idx) { nhGs.sel = idx; nhGsMark(); } });
        box.appendChild(row);
      });
    };
    section(r.books, T.gsBooks || PANEL_T.en.gsBooks);
    section(r.series, T.gsSeries || PANEL_T.en.gsSeries, 'stacks');
    section(r.authors, T.gsAuthors || PANEL_T.en.gsAuthors, 'person');
    section(r.narrators, W.LabelNarrators, 'mic');
    section(r.episodes, W.LabelEpisodes);
    section(r.collections, W.LabelCollections, 'collections_bookmark');
    section(r.playlists, W.LabelPlaylists, 'queue_music');
    section(r.tags, W.LabelTags, 'sell');
    section(r.genres, W.LabelGenres, 'category');
    if (!nhGs.flat.length) box.appendChild(mk('div', 'nh-gs-msg', nhGs.fetching ? (T.gsSearching || PANEL_T.en.gsSearching) : (T.gsNoResults || PANEL_T.en.gsNoResults)));
    panel.replaceChildren(box);
    nhGsMark();
  }

  function nhGsMark() {
    const panel = document.getElementById('nh-gs-panel');
    if (!panel) return;
    panel.querySelectorAll('.nh-gs-row').forEach((el) => {
      const on = Number(el.dataset.idx) === nhGs.sel;
      el.classList.toggle('nh-gs-sel', on);
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function nhGsOnInput(input) {
    const q = input.value.trim();
    nhGs.q = input.value;
    clearTimeout(nhGs.timer);
    const x = input.closest('.nh-gs-box').querySelector('.nh-gs-x');
    if (x) nh3Cls(x, 'toggle', 'nh-on', !!input.value);
    if (q.length < 2) {
      nhGs.seq++;
      if (nhGs.abort) nhGs.abort.abort();
      nhGs.results = null;
      nhGs.fetching = false;
      nhGsClose();
      return;
    }
    nhGs.open = true;
    nhGs.fetching = true;
    nhGs.timer = setTimeout(() => nhGsRun(q), 200);
    nhGsRender();
  }

  // Search placeholder override: ABS ships some awkward forms ("Szukanie.."),   // replace with the natural imperative where we know it; other languages keep
  // ABS's native placeholder untouched.
  const NH_SEARCH_PH = { en: 'Search…', pl: 'Szukaj…', de: 'Suchen…', fr: 'Rechercher…', es: 'Buscar…', it: 'Cerca…', pt: 'Pesquisar…', nl: 'Zoeken…', cs: 'Hledat…', sk: 'Hľadať…', da: 'Søg…', sv: 'Sök…', no: 'Søk…', fi: 'Hae…', ru: 'Искать…', uk: 'Шукати…', be: 'Шукаць…', bg: 'Търсене…', hr: 'Traži…', sl: 'Išči…', hu: 'Keresés…', ro: 'Căutare…', lt: 'Ieškoti…', lv: 'Meklēt…', et: 'Otsi…', el: 'Αναζήτηση…', tr: 'Ara…', ca: 'Cerca…', eu: 'Bilatu…', is: 'Leita…', ja: '検索…', ko: '검색…', zh: '搜索…', ar: 'بحث…', he: 'חיפוש…', fa: 'جستجو…', hi: 'खोजें…', bn: 'খুঁজুন…', gu: 'શોધો…', vi: 'Tìm kiếm…' };

  // ABS 3's box is React's: typing in it always starts ABS's own search. So ours is
  // a separate box in the same place, and ABS's is hidden while the switch is on.
  function nhGlobalSearch() {
    const on = nhSettings.globalSearch !== false;
    const native = document.querySelector('header.box-shadow-appbar input[role="combobox"][aria-controls="global-search-menu"]');
    const nframe = native && native.closest('[cy-id="control-wrapper"]'), host = nframe && nframe.parentElement;
    let box = document.querySelector('header.box-shadow-appbar .nh-gs-box');
    if (!on || !host) {
      if (box) { nhGsClose(); if (box.parentElement) box.parentElement.classList.remove('nh-gs-host'); box.remove(); nhGs.input = null; nhGs.q = ''; }
      return;
    }
    if (box && box.parentElement === host) return;
    if (box) box.remove();
    box = document.createElement('div');
    box.className = 'nh-gs-box';
    const frame = nframe.cloneNode(false);
    frame.removeAttribute('cy-id');
    const input = document.createElement('input');
    input.type = 'text';
    input.className = native.className;
    input.id = 'nh-gs-input';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('aria-label', native.getAttribute('aria-label') || '');
    input.placeholder = NH_SEARCH_PH[NH3.lang().split('-')[0].toLowerCase()] || native.placeholder;
    frame.appendChild(input);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'nh-gs-x';
    x.innerHTML = '<span class="material-symbols nh-gs-i1">search</span><span class="material-symbols nh-gs-i2">close</span>';
    x.setAttribute('aria-label', window.$nuxt.$strings.ButtonCancel || '');
    x.addEventListener('mousedown', (e) => e.preventDefault());
    x.addEventListener('click', () => { input.value = ''; nhGsOnInput(input); input.focus(); });
    box.appendChild(frame);
    box.appendChild(x);
    nhGs.input = input;
    input.addEventListener('input', () => nhGsOnInput(input));
    input.addEventListener('focus', () => { if (nhGs.q.trim().length >= 2) { nhGs.open = true; nhGsRender(); } });
    input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) nhGsClose(); }, 150));
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      const n = nhGs.flat.length;
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && nhGs.open) {
        e.preventDefault();
        if (!n) return;
        nhGs.sel = e.key === 'ArrowDown' ? (nhGs.sel + 1) % n : (nhGs.sel <= 0 ? n - 1 : nhGs.sel - 1);
        nhGsMark();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const q = input.value.trim(), t = nhGs.open && nhGs.sel >= 0 && nhGs.flat[nhGs.sel];
        if (t) nhGsGo(t);
        else if (q) nhGsGo({ path: '/library/' + NH3.libId() + '/search?q=' + encodeURIComponent(q) }); // ABS's full results page
      } else if (e.key === 'Escape') {
        e.preventDefault();
        nhGsClose();
        input.blur();
      }
    });
    const focused = document.activeElement === native, typed = native.value;
    host.appendChild(box);
    host.classList.add('nh-gs-host');
    if (typed) { input.value = typed; nhGsOnInput(input); }
    if (focused) input.focus({ preventScroll: true });
  }
  // phones: ABS mounts its box on a tap and focuses it at once; take over in the same
  // moment, or the keyboard would close again
  document.addEventListener('focusin', (e) => {
    if (NH3.ready && e.target.matches && e.target.matches('header.box-shadow-appbar input[aria-controls="global-search-menu"]')) { try { nhGlobalSearch(); } catch (err) {} }
  });
  // usually it is the same box, only shown: ABS's focus call lands on its hidden one
  let nhGsWasOff = false;
  const nhGsShown = () => !!(nhGs.input && nhGs.input.getClientRects().length);
  window.addEventListener('click', () => { nhGsWasOff = !nhGsShown(); }, true);
  window.addEventListener('click', () => { if (nhGsWasOff && nhGsShown() && window.innerWidth < 768) nhGs.input.focus({ preventScroll: true }); nhGsWasOff = false; });


  // ######## ported from ABS 2: series covers (lines 6040-6231) ########
  // ===================== SERIES COVERS (A1) =====================
  // Admin-uploaded custom cover per series, stored in the nh_theme_data volume
  // (/data/nh/series-covers/<seriesId>.<ext>) via the existing admin DAV path.
  // Discovery is ONE njs call returning {seriesId: ext}, no per-card probing.
  // Consumers: series grid cards (tile replaces the stack), the Recent Series
  // row, and the series header (plus its admin pencil/remove buttons).
  const nhSc = { map: null, descs: null, avatars: null, descText: {}, fetching: false, tries: 0, ts: 0 };

  // Cache-buster for the three mutable public files (series covers, series
  // descriptions, user avatars). It MUST be wall-clock, not a counter.
  // This started life as `ts = (ts || 1) + 1`, which restarts at 0 on every page
  // load and therefore hands out ?v=2, ?v=3 ... again and again, for different
  // bytes each time. nginx serves those files with a 300s cache, so the browser
  // was perfectly entitled to answer the second ?v=2 from its cache and show the
  // PREVIOUS image. That is why replacing a series cover looked like it did
  // nothing, and why it started working again about five minutes later.
  // Reproduced in Chrome: PUT red, fetch ?v=2, PUT blue, fetch ?v=2, still red.
  // Date.now() never repeats across loads, so every write gets its own URL.
  function nhScBump() { nhSc.ts = Date.now(); }

  function nhScFetch() {
    if (nhSc.fetching || nhSc.map || nhSc.tries >= 5) return;
    const tok = nhSrToken();
    if (!tok) return;
    nhSc.fetching = true;
    nhSc.tries++;
    fetch('/_nh/api/series-meta', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
      .then((r) => {
        if (r.status === 404 || r.status === 405) { nhSc.map = {}; nhSc.descs = {}; nhSc.avatars = {}; nhSc.tries = 99; return null; } // old proxy: feature off, stay quiet
        return r.ok ? r.json() : null;
      })
      .then((j) => {
        nhSc.fetching = false;
        if (j && j.covers) { nhSc.map = j.covers; nhSc.descs = j.descs || {}; nhSc.avatars = j.avatars || {}; }
      })
      .catch(() => { nhSc.fetching = false; });
  }

  // Custom series description (admin override, /data/nh/series-desc/<id>.txt).
  // Returns the text once loaded; triggers a lazy fetch and returns null while
  // pending, the tick re-renders when it lands. Keyed by ts so saves refresh.
  function nhSdText(seriesId) {
    if (!seriesId || !nhSc.descs || !nhSc.descs[seriesId]) return null;
    const key = seriesId + ':' + nhSc.ts;
    const cached = nhSc.descText[key];
    if (cached !== undefined) return cached || null;
    nhSc.descText[key] = ''; // fetch exactly once per key
    fetch('/_nh/series-desc/' + seriesId + '.txt' + (nhSc.ts ? '?v=' + nhSc.ts : ''))
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => { nhSc.descText[key] = String(t || '').trim(); })
      .catch(() => {});
    return null;
  }

  function nhSdSave(sid, text, cb) {
    const body = String(text || '').trim().slice(0, 5000);
    if (!body) return nhSdClear(sid, cb);
    fetch('/_nh/data/series-desc/' + sid + '.txt', { method: 'PUT', headers: { Authorization: 'Bearer ' + nhSrToken(), 'Content-Type': 'text/plain; charset=utf-8' }, body: body })
      .then((r) => {
        if (!r.ok) { if (cb) cb(false); return; }
        if (!nhSc.descs) nhSc.descs = {};
        nhSc.descs[sid] = 1;
        nhScBump();
        nhSc.descText[sid + ':' + nhSc.ts] = body;
        if (cb) cb(true);
      })
      .catch(() => { if (cb) cb(false); });
  }

  function nhSdClear(sid, cb) {
    fetch('/_nh/data/series-desc/' + sid + '.txt', { method: 'DELETE', headers: { Authorization: 'Bearer ' + nhSrToken() } })
      .then((r) => {
        const good = r.ok || r.status === 404;
        if (good && nhSc.descs) { delete nhSc.descs[sid]; nhScBump(); }
        if (cb) cb(good);
      })
      .catch(() => { if (cb) cb(false); });
  }

  // Small editor modal (reuses the ratings popup chrome). Save writes the
  // override; "Restore book description" deletes it and the header falls back
  // to book #1's blurb on the next tick.
  function nhSdOpenEditor(sid) {
    const T = nhGsT();
    const old = document.getElementById('nh-sd-modal');
    if (old) old.remove();
    const overlay = document.createElement('div');
    overlay.id = 'nh-sd-modal';
    const bg = document.createElement('div');
    bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div');
    box.className = 'nh-rt-modal-box';
    const closeModal = () => overlay.remove();
    bg.addEventListener('click', closeModal);
    const head = document.createElement('div');
    head.className = 'nh-rt-modal-head';
    const title = document.createElement('span');
    title.textContent = T.scEditDesc || PANEL_T.en.scEditDesc;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'nh-rt-modal-x';
    x.textContent = '×';
    x.addEventListener('click', closeModal);
    head.appendChild(title);
    head.appendChild(x);
    box.appendChild(head);
    const ta = document.createElement('textarea');
    ta.className = 'nh-sd-ta';
    ta.maxLength = 5000;
    const hdrDesc = document.querySelector('#nh-series-header .nh-sh-desc');
    ta.value = (nhSdText(sid) || (hdrDesc ? hdrDesc.textContent : '') || '').trim();
    box.appendChild(ta);
    const row = document.createElement('div');
    row.className = 'nh-rt-actions';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'nh-rt-btn';
    save.textContent = T.sdSave || PANEL_T.en.sdSave;
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'nh-rt-link';
    clear.textContent = T.sdClear || PANEL_T.en.sdClear;
    const status = document.createElement('span');
    status.className = 'nh-rt-status';
    save.addEventListener('click', () => { status.textContent = '…'; nhSdSave(sid, ta.value, (ok2) => { if (ok2) closeModal(); else status.textContent = '✗'; }); });
    clear.addEventListener('click', () => { status.textContent = '…'; nhSdClear(sid, (ok2) => { if (ok2) closeModal(); else status.textContent = '✗'; }); });
    row.appendChild(save);
    row.appendChild(clear);
    row.appendChild(status);
    box.appendChild(row);
    overlay.appendChild(bg);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    ta.focus();
  }

  // Resolves once the cover map is loaded (or after ~1.5s), lets the Recent
  // Series row render with custom covers on the first pass.
  function nhScReady() {
    return new Promise((res) => {
      const t0 = Date.now();
      (function chk() {
        if (nhSc.map || Date.now() - t0 > 1500) return res();
        nhScFetch();
        setTimeout(chk, 150);
      })();
    });
  }

  function nhScUrl(seriesId) {
    const ext = nhSc.map && seriesId ? nhSc.map[seriesId] : null;
    return ext ? '/_nh/series-covers/' + seriesId + '.' + ext + (nhSc.ts ? '?v=' + nhSc.ts : '') : null;
  }

  // Series grid cards: swap the stacked tile for the uploaded cover.
  function nhSeriesCardCovers() {
    const cards = document.querySelectorAll('[id^="series-card-"]');
    if (!cards.length) return;
    if (!nhSc.map) { nhScFetch(); return; }
    cards.forEach((card) => {
      let sid = card.dataset.nhSid;
      if (!sid) {
        try { sid = card.__vue__ && card.__vue__.series && card.__vue__.series.id; } catch (e) {}
        if (sid) card.dataset.nhSid = sid;
      }
      if (!sid) return;
      const url = nhScUrl(sid);
      let tile = card.querySelector('.nh-sc-tile');
      if (url) {
        card.classList.add('nh-has-custom');
        const area = card.querySelector('[cy-id="covers-area"]');
        if (!tile && area) {
          tile = document.createElement('div');
          tile.className = 'nh-sc-tile';
          area.appendChild(tile);
        }
        if (tile) {
          const bg = 'url("' + url + '")';
          // Re-assert via COMPUTED style too: a Vue card re-mount can clone the
          // tile without its inline style, leaving a blank fallback-colored box.
          if (tile.dataset.nhBg !== url || getComputedStyle(tile).backgroundImage === 'none') {
            tile.style.backgroundImage = bg;
            tile.dataset.nhBg = url;
          }
        }
      } else {
        card.classList.remove('nh-has-custom');
        if (tile) tile.remove();
      }
    });
  }


  // ######## ported from ABS 2: series completion badge (lines 6232-6784) ########
  // ===================== SERIES COMPLETION BADGE (GitHub #13) =====================
  // Stock ABS paints a green/yellow progress bar across the bottom of a series
  // card. The theme rebuilds covers-area into the stacked deck, so that bar is
  // gone, this puts the information back as a corner badge on the front cover.
  // Green tick = every book finished, amber tick = started but not all done.
  // An untouched series gets NOTHING on purpose: a badge on every card is noise,
  // and "not started" is exactly what the absence of a badge already means. This
  // matches what ABS itself signals.
  // NOTE: books[] only ever holds the books IN THIS LIBRARY, so "complete" means
  // complete as far as this server knows, a series missing book 5 reads as done.
  //
  // FIELD FIX (Pawel, v2.1.1): a card's own books[] is NOT a reliable book list.
  // Reported: series showing green with nothing finished, and 1-of-3 showing green.
  // Both are the same fault, if the card only knows about ONE book, one finished
  // book IS "all of them". So the badge no longer trusts card data: it counts
  // against a per-library map built from the series endpoint, which always returns
  // the complete books[] per series. Card ids are a fallback for the brief window
  // before that map lands, and while it is missing NO badge is drawn at all,   // showing a wrong badge and correcting it a second later is worse than waiting.
  const NH_SP_TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.8 9.5 17.8 19.5 6.8"/></svg>';
  // Started-but-not-finished draws a RING FILLED TO THE FRACTION READ, not a tick.
  // Two reasons: it cannot be mistaken for the finished badge even if the colours
  // are hard to tell apart (Pawel saw them as one colour at two brightnesses), and
  // it says how far in you are without hovering.
  function nhSpRing(frac) {
    const C = 2 * Math.PI * 8; // r=8 in the 24x24 viewBox
    const on = Math.max(C * 0.08, C * Math.min(1, Math.max(0, frac))); // always a visible arc
    return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="4.2" opacity="0.32"/>' +
      '<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"' +
      ' stroke-dasharray="' + on.toFixed(2) + ' ' + (C - on).toFixed(2) + '" transform="rotate(-90 12 12)"/></svg>';
  }
  // (nhSpBooks, not nhSp, nhSp is already the start-page redirect state.)
  // Cached PER LIBRARY. One shared map meant that switching libraries left the
  // previous library's data in place, and any series missing from it fell back to
  // card data, the exact untrustworthy source this was built to stop using.
  // #42 follow-up (tbellefeuille, 2026-12-17: laggy pages, progress not saving,
  // this request on top of the network tab): it used to ask ABS for EVERY series
  // with all its books in one go (limit=100000), on every library page whether a
  // series card was showing or not, and when that failed (a reverse proxy timing
  // out on a big library) it asked again on the very next tick, 7 times in 20s
  // in the probe. On a big library that kept the server busy nonstop and the
  // player's progress saves timed out behind it. Now it only runs when a series
  // card is on screen, in pages of 100 by name with a breather in between (cards
  // badge as their page lands, each series' book list is whole within a page),
  // and a failure waits 1, then 5, then 30 minutes before the next try.
  const NH_SP_PAGE = 100;
  const NH_SP_WAIT = [60e3, 300e3, 1800e3];
  const nhSpBooks = { maps: {}, partial: {}, fetching: {}, fails: {}, retryAt: {} };
  function nhSpEnsureMap(libId) {
    if (!libId) return null;
    if (nhSpBooks.maps[libId]) return nhSpBooks.maps[libId];
    if (nhSpBooks.fetching[libId]) return null;
    if (Date.now() < (nhSpBooks.retryAt[libId] || 0)) return null;
    nhSpBooks.fetching[libId] = true;
    const base = getBaseNH();
    const tok = getTokenNH();
    const map = {};
    nhSpBooks.partial[libId] = map;
    const fail = () => {
      delete nhSpBooks.fetching[libId];
      const n = (nhSpBooks.fails[libId] || 0) + 1;
      nhSpBooks.fails[libId] = n;
      nhSpBooks.retryAt[libId] = Date.now() + NH_SP_WAIT[Math.min(n, NH_SP_WAIT.length) - 1];
    };
    const page = (pg) => {
      // limit=0 means ZERO ROWS on the series endpoint (unlike items), see the A8 notes.
      fetch(base + '/api/libraries/' + libId + '/series?sort=name&limit=' + NH_SP_PAGE + '&page=' + pg, {
        headers: tok ? { Authorization: 'Bearer ' + tok } : {},
        credentials: 'include',
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d || !Array.isArray(d.results)) { fail(); return; }
          d.results.forEach((s) => {
            if (!s || !s.id) return;
            map[s.id] = (s.books || []).map((b) => b.id || b.libraryItemId).filter(Boolean);
          });
          const total = Number(d.total) || 0;
          const more = d.results.length === NH_SP_PAGE && (!total || (pg + 1) * NH_SP_PAGE < total) && pg < 2000;
          if (more) { setTimeout(() => page(pg + 1), 250); return; }
          delete nhSpBooks.fetching[libId];
          delete nhSpBooks.fails[libId];
          nhSpBooks.maps[libId] = map;
        })
        .catch(fail);
    };
    page(0);
    return null;
  }
  // Authoritative ids only. There is deliberately NO fallback to the card's own
  // books[]: that list can be short, and a short list makes a part-read series
  // look finished, which is the bug this whole path exists to prevent. A series
  // the map does not know about (another library, a stale card, a page not in
  // yet) gets no badge.
  function nhSpIdsFor(libId, sid) {
    const map = libId ? (nhSpBooks.maps[libId] || nhSpBooks.partial[libId]) : null;
    const ids = map && map[sid];
    return ids && ids.length ? ids : null;
  }
  // FINISHED BOOKS ONLY (Pawel, v2.1.3). Merely being part-way through a book no
  // longer marks the series: the badge answers "how much of this have I actually
  // finished", so a series you have dipped into but completed nothing in stays
  // clean, exactly like one you have never opened.
  // (The Progress FILTER is unchanged and still has its own "In progress" value -
  // that one is for finding what you are mid-way through, which is a different
  // question from what this badge is for.)
  function nhSpState(bookIds) {
    const pg = nhLfProgressMap();
    let done = 0;
    (bookIds || []).forEach((id) => { if (pg[id] === 'finished') done++; });
    const n = (bookIds || []).length;
    if (!n || !done) return null;
    return { state: done === n ? 'all' : 'some', done: done, n: n };
  }
  function nhSpLabel(st) {
    const T = panelT();
    // Green says the COUNT too ("All 3 finished"). It used to say a bare "Series
    // finished", which meant a badge computed from a wrong book count looked
    // exactly like a right one - hovering now tells you which it is.
    if (st.state === 'all') return (T.spAllN || PANEL_T.en.spAllN).replace('{n}', st.n);
    return (T.spSome || PANEL_T.en.spSome).replace('{d}', st.done).replace('{n}', st.n);
  }
  // One badge element, reused. Returns the element so callers can place it.
  function nhSpPaint(host, st, sig) {
    let b = host.querySelector(':scope > .nh-sp');
    if (!st) { if (b) b.remove(); return null; }
    if (!b) {
      b = document.createElement('div');
      b.className = 'nh-sp';
      host.appendChild(b);
    }
    if (b.dataset.sig !== sig) {
      b.dataset.sig = sig;
      b.classList.toggle('nh-sp-all', st.state === 'all');
      b.classList.toggle('nh-sp-some', st.state === 'some');
      // Inline SVG, never the material-symbols font (injected spans do not get
      // ligature substitution on every build) and never a text glyph either - its
      // weight is whatever the UI font happens to give, which came out spindly
      // (Pawel). Finished = tick, part-read = a ring filled to the fraction, so
      // the two never read as "the same badge, one brighter".
      b.innerHTML = st.state === 'all' ? NH_SP_TICK : nhSpRing(st.n ? st.done / st.n : 0);
      b.title = nhSpLabel(st);
      b.setAttribute('aria-label', b.title);
    }
    return b;
  }
  // Console aid: window.__nhSpDebug() prints, for every series on screen, the book
  // count the badge used and the TITLES it counted as finished. A "finished green
  // but I finished nothing" report is then one paste instead of a round trip -
  // either the titles are wrong (our count is off) or they are books ABS really
  // does have marked finished (and the badge is right).
  function nhSpDebug() {
    const libId = getLibIdNH();
    const map = nhSpBooks.maps[libId];
    if (!map) { console.log('[NanoHive] series map not loaded yet for library', libId); return; }
    const pg = nhLfProgressMap();
    const base = getBaseNH();
    const tok = getTokenNH();
    return fetch(base + '/api/libraries/' + libId + '/items?limit=0', { headers: tok ? { Authorization: 'Bearer ' + tok } : {}, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const title = {};
        ((d && d.results) || []).forEach((li) => { title[li.id] = ((li.media && li.media.metadata) || {}).title || li.id; });
        const rows = [];
        document.querySelectorAll('[id^="series-card-"]').forEach((c) => {
          let s = null;
          try { s = c.__vue__ && c.__vue__.series; } catch (e) {}
          if (!s || !s.id) return;
          const ids = map[s.id] || [];
          const fin = ids.filter((i) => pg[i] === 'finished');
          const started = ids.filter((i) => pg[i] === 'progress');
          rows.push({
            series: s.name,
            booksKnown: ids.length,
            booksOnCard: (s.books || []).length,
            finished: fin.length,
            started: started.length,
            // Mirrors nhSpState: started-but-none-finished draws nothing. `started`
            // is still reported because it is the first thing you want to know when
            // a series you expected to be marked is not.
            badge: !fin.length ? 'none' : (fin.length === ids.length ? 'GREEN' : 'amber'),
            finishedTitles: fin.map((i) => title[i] || i).join(' | '),
          });
        });
        console.table(rows);
        return rows;
      });
  }
  try { window.__nhSpDebug = nhSpDebug; } catch (e) {}

  function nhSeriesProgress() {
    if (nhSettings.seriesProgressBadge === false) {
      document.querySelectorAll('.nh-sp').forEach((n) => n.remove());
      return;
    }
    const libId = getLibIdNH();
    // Only series cards need the map (collapsed-series book cards carry their
    // own complete list), so pages without one never ask for it (#42).
    const seriesCards = document.querySelectorAll('[id^="series-card-"]');
    if (libId && seriesCards.length) nhSpEnsureMap(libId);

    // (a) the series grid and the home shelves: real series cards.
    seriesCards.forEach((card) => {
      const area = card.querySelector('[cy-id="covers-area"]');
      if (!area) return;
      // Cards are virtual and recycled, so the ids are re-read every tick and the
      // signature carries the series id - a stale badge on a reused card is the
      // exact bug the rating badge had.
      let sid = '';
      try {
        const s = card.__vue__ && card.__vue__.series;
        sid = (s && s.id) || '';
      } catch (e) {}
      if (!sid) return;
      const ids = nhSpIdsFor(libId, sid);
      // No authoritative book list for this series (map still loading, or the card
      // belongs to another library) -> clear any badge rather than guess.
      if (!ids) { const old = area.querySelector(':scope > .nh-sp'); if (old) old.remove(); return; }
      const st = nhSpState(ids);
      nhSpPaint(area, st, sid + ':' + (st ? st.state + st.done + '/' + st.n : 'none'));
    });

    // (b) "Collapse series" on the library page does NOT produce series cards: it
    // produces book-card-* whose libraryItem carries a collapsedSeries object.
    // Those were getting no badge at all. Its libraryItemIds IS the complete list
    // (numBooks matches it), so it needs no map lookup.
    document.querySelectorAll('[id^="book-card-"]').forEach((card) => {
      let cs = null;
      try { cs = card.__vue__ && card.__vue__.libraryItem && card.__vue__.libraryItem.collapsedSeries; } catch (e) {}
      const area = card.querySelector('[id^="cover-area-"]');
      if (!cs || !area) {
        // the card may have been recycled from a collapsed series to a plain book
        const stale = area && area.querySelector(':scope > .nh-sp');
        if (stale) stale.remove();
        return;
      }
      const ids = (cs.libraryItemIds || []).filter(Boolean);
      if (!ids.length) return;
      const st = nhSpState(ids);
      nhSpPaint(area, st, (cs.id || cs.name || '') + ':' + (st ? st.state + st.done + '/' + st.n : 'none'));
    });
  }

  // An image over the 4MB write cap is DOWNSCALED here, not rejected. It used to
  // be a hard stop, and the only feedback was a tiny "✗ 4MB" glyph next to the
  // SERIES eyebrow. Pawel hit exactly that (2026-08-13): a big cover appeared to
  // upload and silently change nothing, on a page where the identical flow had
  // worked before with smaller files. Nothing on screen ever uses more than the
  // header composite's 1400px, so re-encoding at 1600px JPEG loses nothing
  // visible and lands far under the cap, which /_nh/data/ still enforces
  // server-side (client_max_body_size). Trade-off: an oversized animated GIF
  // comes out as its first frame. A small file still uploads byte-identical.
  function nhScShrink(f) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(f);
      const im = new Image();
      im.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const MAX = 1600;
          const sc = Math.min(1, MAX / Math.max(im.width, im.height));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(im.width * sc));
          cv.height = Math.max(1, Math.round(im.height * sc));
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          // 0.88 is visually lossless for cover art; the 0.72 retry is a
          // safety net that no real image should ever need.
          cv.toBlob((b) => {
            if (b && b.size <= 4 * 1024 * 1024) return resolve(b);
            cv.toBlob((b2) => (b2 && b2.size <= 4 * 1024 * 1024 ? resolve(b2) : reject(new Error('too big'))), 'image/jpeg', 0.72);
          }, 'image/jpeg', 0.88);
        } catch (e) { reject(e); }
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
      im.src = url;
    });
  }

  function nhScUpload(fileInput, sid, statusEl) {
    const f = fileInput.files && fileInput.files[0];
    if (!f || !sid) return;
    const byMime = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
    let ext = byMime[f.type] || (f.name.split('.').pop() || '').toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
    if (!/^(png|jpg|webp|gif|avif)$/.test(ext)) { if (statusEl) statusEl.textContent = '✗'; fileInput.value = ''; return; }
    if (statusEl) statusEl.textContent = '…';
    const tok = nhSrToken();
    const doPut = (body, ex) => fetch('/_nh/data/series-covers/' + sid + '.' + ex, { method: 'PUT', headers: { Authorization: 'Bearer ' + tok }, body: body })
      .then((r) => {
        if (!r.ok) throw new Error(r.status);
        const old = nhSc.map && nhSc.map[sid];
        if (old && old !== ex) {
          fetch('/_nh/data/series-covers/' + sid + '.' + old, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } }).catch(() => {});
        }
        if (!nhSc.map) nhSc.map = {};
        nhSc.map[sid] = ex;
        nhScBump(); // cache-bust every consumer
        if (statusEl) statusEl.textContent = '';
        fileInput.value = '';
      });
    const up = f.size > 4 * 1024 * 1024 ? nhScShrink(f).then((b) => doPut(b, 'jpg')) : doPut(f, ext);
    up.catch(() => { if (statusEl) statusEl.textContent = '✗'; fileInput.value = ''; });
  }

  function nhScDelete(sid, statusEl) {
    const ext = nhSc.map && nhSc.map[sid];
    if (!ext) return;
    fetch('/_nh/data/series-covers/' + sid + '.' + ext, { method: 'DELETE', headers: { Authorization: 'Bearer ' + nhSrToken() } })
      .then((r) => {
        if (r.ok || r.status === 404) { delete nhSc.map[sid]; nhScBump(); }
        else if (statusEl) statusEl.textContent = '✗';
      })
      .catch(() => { if (statusEl) statusEl.textContent = '✗'; });
  }

  // Author name -> id map for the header's clickable author links. The series
  // page's bookshelf entities are MINIFIED (authorName string only, no authors[]
  // with ids), so ids come from the library's authors list, fetched once per
  // library and cached. Family-scale libraries make this a small payload.
  const nhAu = { libId: null, map: null, fetching: false };
  function nhAuthorIdMap(libId) {
    if (!libId) return {};
    if (nhAu.libId === libId && nhAu.map) return nhAu.map;
    if (nhAu.libId !== libId) { nhAu.libId = libId; nhAu.map = null; }
    if (!nhAu.fetching) {
      const tok = nhSrToken();
      if (tok) {
        nhAu.fetching = true;
        fetch('/api/libraries/' + libId + '/authors', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            nhAu.fetching = false;
            if (j && Array.isArray(j.authors) && nhAu.libId === libId) {
              const m = {};
              j.authors.forEach((a) => { if (a && a.id && a.name) m[a.name] = a.id; });
              nhAu.map = m;
            }
          })
          .catch(() => { nhAu.fetching = false; });
      }
    }
    return nhAu.map || {};
  }

  // Composite header cover: when a series has NO uploaded artwork, collage the
  // first few book covers on a canvas (client-side, cached per session).
  // Header-only - cards and the recent-series row keep the stacked look unless
  // an admin uploads a real cover (user request). The seriesCoverMode setting
  // (A6) picks the fallback layout: 'deck' (layered diagonal), 'grid' (2×2),
  // 'first' (book #1's cover, no canvas), or 'off'.
  const nhScComp = {};
  const nhScCompTries = {};
  function nhScCompositeUrl(seriesId, ents, mode, total) {
    const grid = mode === 'grid';
    const key = (grid ? 'g:' : 'd:') + seriesId;
    const cur = nhScComp[key];
    if (cur === 'pending') return null;
    if (cur) return cur === 'none' ? null : cur;
    const ids = [];
    const max = grid ? 4 : 3;
    // Over-collect: books without a cover file 404 at load time, so extras keep
    // the layout full (first `max` that actually load are used).
    (ents || []).forEach((e) => { if (e && e.id && ids.length < max + 4 && ids.indexOf(e.id) === -1) ids.push(e.id); });
    if (!ids.length) return null;
    // The shelf loads entities lazily, so an early tick can see fewer books than
    // the layout wants (grid especially). Wait a few ticks for the rest before
    // committing to the session cache; render with what's there if they never come.
    const want = Math.min(max, total || ids.length);
    if (ids.length < want && (nhScCompTries[key] = (nhScCompTries[key] || 0) + 1) < 12) return null;
    nhScComp[key] = 'pending';
    const std = document.documentElement.classList.contains('nh-covers-std');
    // Sized for HiDPI/ultrawide displays: 1200px sources into a 1400px canvas at
    // JPEG .9 - the earlier 600px/900px/.82 pipeline read visibly soft on 5K.
    const W = 1400, H = std ? 2240 : 1400;
    const tk = window.__NH_TOKEN || getTokenNH();
    const tq = tk ? '&token=' + encodeURIComponent(tk) : '';
    Promise.all(ids.map((id) => new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = '/api/items/' + id + '/cover?width=1200' + tq;
    }))).then((imgs) => {
      const good = imgs.filter(Boolean).slice(0, max);
      if (!good.length) { nhScComp[key] = 'none'; return; }
      try {
        const cv = document.createElement('canvas');
        cv.width = W;
        cv.height = H;
        const ctx = cv.getContext('2d');
        const n = good.length;
        // object-fit: cover crop of im into a dw×dh destination
        const coverFit = (im, dw, dh) => {
          const sRatio = im.width / im.height, dRatio = dw / dh;
          let sx = 0, sy = 0, sW = im.width, sH = im.height;
          if (sRatio > dRatio) { sW = im.height * dRatio; sx = (im.width - sW) / 2; }
          else { sH = im.width / dRatio; sy = (im.height - sH) / 2; }
          return [sx, sy, sW, sH];
        };
        if (grid) {
          // COVER GRID: 2×2 with thin gaps; fewer books degrade gracefully
          // (3 = two up top + one full-width, 2 = side by side, 1 = full bleed).
          const G = 10;
          ctx.fillStyle = '#141414';
          ctx.fillRect(0, 0, W, H);
          const cw = (W - G) / 2, ch = (H - G) / 2;
          const cells =
            n >= 4 ? [[0, 0, cw, ch], [cw + G, 0, cw, ch], [0, ch + G, cw, ch], [cw + G, ch + G, cw, ch]] :
            n === 3 ? [[0, 0, cw, ch], [cw + G, 0, cw, ch], [0, ch + G, W, ch]] :
            n === 2 ? [[0, 0, cw, H], [cw + G, 0, cw, H]] :
            [[0, 0, W, H]];
          cells.forEach((c, idx) => {
            const im = good[idx];
            const f = coverFit(im, c[2], c[3]);
            ctx.drawImage(im, f[0], f[1], f[2], f[3], c[0], c[1], c[2], c[3]);
          });
        } else {
          // LAYERED diagonal deck (user request): every cover is drawn FULL-BLEED
          // on its own layer; each successive layer is clipped from its slanted
          // boundary to the right edge, so the cut reveals the layer beneath -
          // with a soft shadow cast along the cut for real depth.
          const sw = W / n;
          const k = W * 0.08;
          const topX = (i) => i * sw + k;
          const botX = (i) => i * sw - k;
          good.forEach((im, idx) => {
            ctx.save();
            if (idx > 0) {
              ctx.beginPath();
              ctx.moveTo(topX(idx), 0);
              ctx.lineTo(W, 0);
              ctx.lineTo(W, H);
              ctx.lineTo(botX(idx), H);
              ctx.closePath();
              ctx.clip();
            }
            const f = coverFit(im, W, H);
            ctx.drawImage(im, f[0], f[1], f[2], f[3], 0, 0, W, H);
            if (idx > 0) {
              // uniform-width shadow hugging the slanted cut: gradient axis runs
              // perpendicular to the boundary line
              const L = Math.sqrt(H * H + 4 * k * k), sh = 90;
              const g = ctx.createLinearGradient(topX(idx), 0, topX(idx) + sh * H / L, sh * 2 * k / L);
              g.addColorStop(0, 'rgba(0,0,0,0.55)');
              g.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = g;
              ctx.fillRect(0, 0, W, H); // clip confines it to this layer
            }
            ctx.restore();
          });
        }
        nhScComp[key] = cv.toDataURL('image/jpeg', 0.9);
      } catch (e) { nhScComp[key] = 'none'; }
    });
    return null;
  }

  // Header cover, run from nhSeriesHeader phase 2 each tick. Admin actions live in
  // the series toolbar kebab menu (user request) - the header only hosts the hidden
  // file input and a tiny status glyph. Custom upload wins; otherwise the user's
  // seriesCoverMode picks the generated fallback (deck / grid / first book / off).
  function nhSeriesHeaderCover(h, seriesId, ents, total) {
    const cov = h.querySelector('.nh-sh-cover');
    if (!cov) return;
    nhScFetch();
    const mode = ['deck', 'first', 'grid', 'off'].indexOf(nhSettings.seriesCoverMode) !== -1 ? nhSettings.seriesCoverMode : 'grid';
    let url = nhScUrl(seriesId);
    if (!url && mode !== 'off') {
      if (mode === 'first') {
        const first = (ents || []).filter((e) => e && e.id)[0];
        if (first) {
          const tk = window.__NH_TOKEN || getTokenNH();
          url = '/api/items/' + first.id + '/cover?width=1200' + (tk ? '&token=' + encodeURIComponent(tk) : '');
        }
      } else {
        url = nhScCompositeUrl(seriesId, ents, mode, total);
      }
    }
    cov.classList.toggle('nh-on', !!url);
    if (url) {
      const bg = 'url("' + url + '")';
      if (cov.style.backgroundImage !== bg || getComputedStyle(cov).backgroundImage === 'none') cov.style.backgroundImage = bg;
    } else {
      cov.style.backgroundImage = '';
    }
    const tools = h.querySelector('.nh-sh-tools');
    if (!tools || !isUserAdmin()) return;
    tools.dataset.sid = seriesId;
    if (!tools.dataset.nhInit) {
      tools.dataset.nhInit = '1';
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = 'image/png,image/jpeg,image/webp,image/gif,image/avif';
      file.style.display = 'none';
      file.className = 'nh-sc-file';
      const status = document.createElement('span');
      status.className = 'nh-sh-editstatus';
      file.addEventListener('change', () => nhScUpload(file, tools.dataset.sid, status));
      tools.appendChild(status);
      tools.appendChild(file);
    }
    nhScMenuItems(seriesId, tools);
  }

  // Inject "Set/Remove series cover" into the series-page toolbar kebab (the same
  // three-dot menu that has Mark as Finished etc). Rows copy the native item
  // markup so the unified menu CSS styles them identically; the tick re-adds them
  // if a Vue re-render wipes the menu. Closing is done by toggling the kebab's own
  // trigger button so Vue's showMenu state stays in sync.
  function nhScMenuItems(seriesId, tools) {
    // ABS 3's three-dot menu is React's own popup, so the admin actions sit as
    // small buttons next to the SERIES label instead
    if (!tools.querySelector('.nh-sc-mi-set')) {
      const T = nhGsT();
      const mk = (cls, icon, label, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'nh3-sh-tool ' + cls;
        b.title = label;
        b.setAttribute('aria-label', label);
        const i = document.createElement('span'); i.className = 'material-symbols'; i.textContent = icon;
        b.appendChild(i);
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
        tools.insertBefore(b, tools.querySelector('.nh-sh-editstatus'));
        return b;
      };
      mk('nh-sc-mi-set', 'image', T.scSet || PANEL_T.en.scSet, () => { const fi = tools.querySelector('.nh-sc-file'); if (fi) fi.click(); });
      mk('nh-sc-mi-rem', 'hide_image', T.scRemove || PANEL_T.en.scRemove, () => nhScDelete(tools.dataset.sid, tools.querySelector('.nh-sh-editstatus')));
      mk('nh-sc-mi-desc', 'edit_note', T.scEditDesc || PANEL_T.en.scEditDesc, () => nhSdOpenEditor(tools.dataset.sid));
    }
    const rem = tools.querySelector('.nh-sc-mi-rem');
    if (rem) rem.style.display = nhScUrl(seriesId) ? '' : 'none';
  }



  // ######## ported from ABS 2: ratings map, card badges, Hardcover, Goodreads matcher, importer, star geometry (lines 6785-8812) ########
  // ===================== SHARED RATINGS MAP + CARD BADGES (A7) =====================
  // ONE session-wide copy of the whole ratings store feeds every browse surface:
  // card badges, global-search rows, the library rating filter (A8), and the
  // series header aggregate. Refreshed in the background when >60s old so other
  // users' ratings drift in; local saves patch it instantly via the
  // 'nh-rating-change' event book-details fires (no refetch).
  const nhRs = { items: null, at: 0, sig: '', fetching: false, tries: 0, dead: false };

  // ---- Community ratings map (#27): itemId -> { r, n, src, url } or { miss } ----
  // Same shape of life as nhRs: content signature, dead on 404, 60s refresh.
  const nhCm = { items: null, at: 0, sig: '', fetching: false, tries: 0, dead: false, gr: null, lean: null };
  function nhCmSig(items) {
    let n = 0, s = 0;
    Object.keys(items || {}).forEach((k) => { const e = items[k]; if (e && typeof e.r === 'number') { n++; s += e.r * 100 + e.n; } });
    return n + ':' + s;
  }
  function nhCmOn() { return nhSettings.communityRatings !== false; }
  // Ratings switched off (or a proxy too old to have them) takes away the rating
  // sort and the rating filters, and nothing else. It used to take the whole
  // panel, the author and series sort included (#48).
  function nhLfRatingsOn() { return nhSettings.showRatings !== false && !nhRs.dead; }
  function nhLfDimsOk(arr) { return arr.filter((d) => (d !== 'community' || nhCmOn()) && (d !== 'rating' || nhLfRatingsOn())); }
  function nhCmItems() {
    if (nhCm.dead || !nhCmOn()) return nhCm.items;
    const stale = Date.now() - nhCm.at > 60000;
    if ((!nhCm.items || stale) && !nhCm.fetching && nhCm.tries < 5) {
      const tok = nhSrToken();
      if (tok) {
        nhCm.fetching = true;
        nhCm.tries++;
        fetch('/_nh/api/community', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
          .then((r) => {
            if (r.status === 404 || r.status === 405) { nhCm.dead = true; return null; }
            return r.ok ? r.json() : null;
          })
          .then((j) => {
            nhCm.fetching = false;
            if (j && j.items) { nhCm.items = j.items; nhCm.at = Date.now(); nhCm.sig = nhCmSig(j.items); nhCm.tries = 0; }
          })
          .catch(() => { nhCm.fetching = false; });
      }
    }
    return nhCm.items;
  }
  function nhCmEntry(id) { const m = nhCm.items; const e = m && m[id]; return e && typeof e.r === 'number' ? e : null; }
  function nhCmScore(id) { const e = nhCmEntry(id); return e ? e.r : -1; }
  function nhCmCount(id) { const e = nhCmEntry(id); return e ? (Number(e.n) || 0) : 0; }
  // #37 (wtanksleyjr, PR #38): Wilson score lower bound, the average Goodreads
  // could still plausibly have given what we have seen. 1 rating of 5.0 sorts
  // like a 3.0, 5 like 4.33, 10 like 4.6; thousands are back at the plain
  // average. The 1-5 stars are mapped to 0-1 and back. -1 = no score.
  function nhCmTrust(id) {
    const e = nhCmEntry(id);
    const n = e ? Number(e.n) || 0 : 0;
    if (!e || n <= 0) return -1;
    const p = (Math.max(1, Math.min(5, e.r)) - 1) / 4;
    const z = 1, z2 = 1;
    const lower = Math.max(0, (p + z2 / (2 * n) - z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n));
    return 1 + 4 * lower;
  }
  function nhCmBucket(id) {
    const e = nhCmEntry(id);
    if (!e) return 'none';
    return e.r >= 4.5 ? '4.5+' : e.r >= 4 ? '4+' : e.r >= 3.5 ? '3.5+' : e.r >= 3 ? '3+' : 'under3';
  }
  window.__nhCmEntry = nhCmEntry;
  // Content signature, NOT a timestamp. The A8 view and the open panel key their
  // rebuild on this; keying on nhRs.at meant every 60s background refetch bumped
  // the signature with IDENTICAL data and the whole filtered shelf tore itself
  // down and re-rendered - Pawel's "it refreshes every once in a while" flicker.
  function nhRsSig(items) {
    let s = '';
    try { s = JSON.stringify(items); } catch (e) { return String(Date.now()); }
    let h = 0;
    for (let i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
    return s.length + ':' + h;
  }
  function nhRsItems() {
    if (!nhLfRatingsOn()) return nhRs.items;
    const stale = Date.now() - nhRs.at > 60000;
    if ((!nhRs.items || stale) && !nhRs.fetching && nhRs.tries < 5) {
      const tok = nhSrToken();
      if (tok) {
        nhRs.fetching = true;
        nhRs.tries++;
        // admins read the gated twin: every name, masked rows flagged anon
        fetch(isUserAdmin() ? '/_nh/api/ratings-admin' : '/_nh/api/ratings', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
          .then((r) => {
            if (r.status === 404 || r.status === 405) { nhRs.dead = true; return null; } // old proxy: feature off
            return r.ok ? r.json() : null;
          })
          .then((j) => {
            nhRs.fetching = false;
            if (j && j.items) { nhRs.items = j.items; nhRs.at = Date.now(); nhRs.sig = nhRsSig(j.items); nhRs.tries = 0; }
          })
          .catch(() => { nhRs.fetching = false; });
      }
    }
    return nhRs.items;
  }

  function nhRsAvg(itemId) {
    const rs = nhRs.items && itemId ? nhRs.items[itemId] : null;
    if (!rs) return null;
    let sum = 0, n = 0;
    Object.keys(rs).forEach((k) => {
      const v = rs[k] && rs[k].stars;
      if (typeof v === 'number') { sum += v; n++; }
    });
    return n ? { avg: sum / n, n: n } : null;
  }

  // Scoped variant (#23): one user's stars instead of the average. n stays a
  // count so every rated/unrated check downstream keeps working unchanged.
  function nhRsAvgFor(itemId, uid) {
    if (!uid) return nhRsAvg(itemId);
    const rs = nhRs.items && itemId ? nhRs.items[itemId] : null;
    const v = rs && rs[uid] && rs[uid].stars;
    return typeof v === 'number' ? { avg: v, n: 1 } : null;
  }

  // Everyone who has rated anything, for the "whose ratings" picker, with how
  // many ratings each of them holds (shown as the row badge - Pawel: without
  // it, a one-rating user in the list reads like a bug).
  // `within`: an optional Set of item ids. When given, only ratings on THOSE
  // items count and zero-count users are dropped - the Monika case: her one
  // rating lives in the Polish library, so offering her in the English library
  // and answering "0 books" read as broken. Series-key ratings never count
  // (they are not books the filter could show).
  function nhRsRaters(within) {
    const rs = nhRs.items || {};
    const seen = {};
    Object.keys(rs).forEach((item) => {
      if (item.indexOf('series:') === 0) return;
      if (within && !within.has(item)) return;
      Object.keys(rs[item] || {}).forEach((uid) => {
        const e = rs[item][uid];
        if (!e || typeof e.stars !== 'number') return;
        // a masked name (names-privacy, #27 follow-up) cannot be offered in
        // the picker; admins get the name with an anon mark instead
        if (!e.user && !e.anon && !e.hidden) return;
        if (!seen[uid]) seen[uid] = { name: e.user || '?', n: 0, anon: !!(e.anon || e.hidden) };
        seen[uid].n++;
        if (e.anon || e.hidden) seen[uid].anon = true;
      });
    });
    return Object.keys(seen).map((id) => ({ id: id, name: seen[id].name, n: seen[id].n }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  window.addEventListener('nh-rating-change', (e) => {
    const d = (e && e.detail) || {};
    if (!d.itemId || !nhRs.items) return;
    if (d.ratings && Object.keys(d.ratings).length) nhRs.items[d.itemId] = d.ratings;
    else delete nhRs.items[d.itemId];
    nhRs.at = Date.now();
    nhRs.sig = nhRsSig(nhRs.items); // a real change SHOULD rebuild the view
    // wipe render signatures so the next tick redraws badges + the A8 panel
    document.querySelectorAll('.nh-cr').forEach((b) => { delete b.dataset.nhCrSig; });
    nhLf.viewSig = '';
  });

  // ===================== HARDCOVER SYNC (#26) =====================
  // Push the user's NanoHive ratings to their Hardcover account. Every call
  // goes through /_nh/hc: nginx relays to Hardcover's GraphQL API because the
  // browser cannot reach it directly (CORS). The user's own token rides the
  // X-NH-HC header and the location is gated on the ABS token, so the relay
  // only works for signed-in users of THIS server. Hardcover ratings are HALF
  // stars 0.5-5, so quarter ratings round to the nearest half.
  const nhHc = { q: Promise.resolve(), last: 0, map: null, busy: false };
  const NH_HC_GAP = 1100; // Hardcover allows 60 requests/min - space them out

  function nhHcKey() {
    const k = String(nhSettings.hcKey || '').trim();
    return k ? k.replace(/^Bearer\s+/i, '') : '';
  }
  // Hardcover takes halves; quarters round DOWN (Pawel: a 4.25 is a 4, not a 4.5)
  function nhHcHalf(s) { return Math.max(0.5, Math.floor(Number(s) * 2) / 2); }
  function nhHcMap() {
    if (!nhHc.map) {
      try { nhHc.map = JSON.parse(localStorage.getItem('nh-hc-map')) || {}; } catch (e) { nhHc.map = {}; }
    }
    return nhHc.map;
  }
  function nhHcMapSave() { try { localStorage.setItem('nh-hc-map', JSON.stringify(nhHc.map || {})); } catch (e) {} }
  const nhHcStr = (s) => JSON.stringify(String(s == null ? '' : s)); // JSON strings are valid GraphQL literals
  const nhHcNorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  // One serialized, throttled GraphQL call: a bulk push and a live save can
  // never interleave past the rate limit because everything shares the queue.
  // Transient failures (HTML error pages, 429/5xx, network blips - observed in
  // the wild: they cost Pawel a "Mind Hack unmatched") retry with a backoff;
  // real GraphQL errors do not.
  function nhHcGql(query) {
    const once = () => {
      const wait = Math.max(0, nhHc.last + NH_HC_GAP - Date.now());
      return new Promise((res) => setTimeout(res, wait)).then(() => {
        nhHc.last = Date.now();
        return fetch('/_nh/hc', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + nhSrToken(),
            'X-NH-HC': 'Bearer ' + nhHcKey(),
          },
          credentials: 'include',
          body: JSON.stringify({ query: query }),
        });
      }).then((r) => r.text().then((txt) => {
        let j = null;
        try { j = JSON.parse(txt); } catch (e) {}
        if (!r.ok || !j) { const e2 = new Error('hc transport ' + r.status); e2.transient = true; throw e2; }
        if (j.errors && j.errors.length) {
          const msg = j.errors[0].message || 'hc error';
          const e3 = new Error(msg);
          e3.transient = /rate|throttl|timeout|limit/i.test(msg);
          throw e3;
        }
        return j.data || {};
      }));
    };
    const run = () => once().catch((e) => {
      if (!e.transient) throw e;
      return new Promise((res) => setTimeout(res, 2500)).then(once).catch((e2) => {
        if (!e2.transient) throw e2;
        return new Promise((res) => setTimeout(res, 6000)).then(once);
      });
    });
    const p = nhHc.q.then(run, run);
    nhHc.q = p.catch(() => {});
    return p;
  }

  // ---- Community matcher (#27): Goodreads through the abs-tract helper ----
  // Book pages fill the map in by themselves (book-details.js), one book per
  // visit; there is no whole-library run any more.
  function nhCmNorm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function nhCmTokenScore(a, b) {
    a = nhCmNorm(a); b = nhCmNorm(b);
    if (!a || !b) return 0;
    if (a === b) return 100;
    if (a.indexOf(b) === 0 || b.indexOf(a) === 0) return 90;
    const A = a.split(' '), B = b.split(' ');
    let c = 0;
    A.forEach((w) => { if (B.indexOf(w) >= 0) c++; });
    return Math.round(200 * c / (A.length + B.length));
  }
  // Title forms to try, most specific first: the title as given (minus
  // "(Unabridged)"-style tags), then without a subtitle / series tail
  // ("Camino Ghosts: A Novel (Camino, Book 3)" -> "Camino Ghosts",
  // "Throne of Glass bk 1" -> "Throne of Glass"), then for long titles the
  // first two words ("Freefall Expeditionary Force Mavericks" -> "Freefall
  // Expeditionary"), which is what Goodreads' title search actually answers.
  // Title forms. For SCORING: the title as given (minus "(Unabridged)"-style
  // tags) and its parts around a subtitle / series separator, each cleaned of
  // "Book 3", "#1", "(BBC)", "[02]". For QUERIES (forQuery): the same, ordered
  // most-promising first, plus a two-word stub for long titles. A part that is
  // just a series label with a number ("Minecraft 11") goes LAST: it finds
  // twenty other Minecraft books and never the right one.
  function nhCmTitleVariants(t, forQuery) {
    const base = String(t || '').replace(/\s*[\(\[][^\)\]]*(unabridged|abridged|audiobook|audio|edition|narrated)[^\)\]]*[\)\]]/ig, '').trim();
    const clean = (v) => String(v || '')
      .replace(/\s*\[[^\]]*\]\s*/g, ' ')                                     // [02], [Unabridged], anywhere
      .replace(/\s*\([^\)]*\)\s*$/, '').replace(/^\s*\([^\)]*\)\s*/, '')
      .replace(/,\s*(?:book|bk|vol\.?|volume|part|tom)\s*\d+.*$/i, '')
      .replace(/\s+(?:book|bk|vol\.?|volume|part|tom)\.?\s*\d+\s*$/i, '').replace(/\s*#\d+\s*$/, '').trim();
    const weak = (v) => { const w = v.split(/\s+/); return w.length <= 2 && /\d/.test(v) || /^(?:book|bk|vol\.?|volume|part|tom)\s*\d+$/i.test(v); };
    const out = [];
    const add = (v) => { v = String(v || '').trim(); if (v.length >= 3 && out.indexOf(v) < 0) out.push(v); };
    add(base);
    // "Boxcar Children 107- The Giant Yo-Yo Mystery": a dash glued to a number is a separator too
    const parts = base.replace(/(\d)-\s+/g, '$1 - ').split(/\s*[:–—]\s+|\s+-\s+/).map(clean).filter((p) => p.length >= 3);
    const strong = parts.filter((p) => !weak(p)), weakOnes = parts.filter(weak);
    strong.forEach(add);
    if (forQuery) {
      const first = strong[0] || clean(base);
      const words = first.split(/\s+/);
      if (words.length >= 4) add(words.slice(0, 2).join(' '));
      weakOnes.forEach(add);
    }
    return out;
  }
  // What a lookup asks Goodreads, in order: the full title and its strong
  // parts, then "Title (Series)" (#36: Goodreads titles carry the series in
  // brackets, and a short title on its own can drown in unrelated books; the
  // reporter found "First of My Kind (First of My Kind)" works), then the
  // two-word stub and the weak parts. The helper's queryForms is the twin.
  function nhCmQueryForms(title, series) {
    const all = nhCmTitleVariants(title, true);
    const head = nhCmTitleVariants(title, false);
    series = String(series || '').trim();
    if (!series || !head.length) return all;
    const out = head.slice();
    const add = (v) => { if (out.indexOf(v) < 0) out.push(v); };
    add((head.length > 1 ? head[1] : head[0]) + ' (' + series + ')');
    all.slice(head.length).forEach(add);
    return out;
  }
  // First series name without its number: "Saga #2, Other #1" -> "Saga".
  function nhCmSeriesOf(seriesName) {
    return String(seriesName || '').split(', ')[0].replace(/\s+#[\d.]+$/, '').trim();
  }
  window.__nhCmSeriesOf = nhCmSeriesOf;
  // Goodreads titles carry the series in brackets: "Jade City (The Green Bone
  // Saga, #1)". Scoring ignores that tail, display keeps it.
  function nhCmBare(t) {
    let s = String(t || '').trim(), prev = '';
    while (s !== prev) { prev = s; s = s.replace(/\s*[\(\[][^\(\)\[\]]*[\)\]]\s*$/, '').trim(); }
    return s;
  }
  // Goodreads through abs-tract (#27), a small container the admin runs next
  // to the theme. The relay answers 404 while NH_GOODREADS_UPSTREAM is unset;
  // remembered for the session, and the card shows the setup steps instead.
  // /ratings is NanoHive's lean endpoint (one Goodreads call); a stock abs-tract
  // only has /search, which is slow and fails under load, so it is the fallback.
  // A 5xx gets two more tries (2s, 5s): the shared Goodreads key is rate limited.
  function nhCmGr(query, attempt) {
    if (nhCm.gr === false) return Promise.resolve(null);
    const path = nhCm.lean === false ? 'search' : 'ratings';
    return fetch('/_nh/gr/' + path + '?' + query, { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' })
      .then((r) => {
        if (r.status === 404) {
          if (path === 'ratings') { nhCm.lean = false; return nhCmGr(query, attempt); }
          nhCm.gr = false; return null;
        }
        if (!r.ok) {
          // an expired login is not Goodreads being slow: no retries, ABS will ask to sign in again
          if (r.status === 401 || r.status === 403) throw new Error('gr auth ' + r.status);
          if ((attempt || 0) < 2) return new Promise((res) => setTimeout(res, (attempt || 0) ? 5000 : 2000)).then(() => nhCmGr(query, (attempt || 0) + 1));
          throw new Error('gr ' + r.status);
        }
        nhCm.gr = true;
        return r.json();
      })
      .then((j) => (j && Array.isArray(j.matches) ? j.matches : (Array.isArray(j) ? j : [])));
  }
  function nhCmCandGr(m) {
    const t = String(m.title || '') + (m.subtitle ? ': ' + m.subtitle : '');
    return { src: 'gr', key: String(m.goodreadsId || ''), url: String(m.goodreadsUrl || ''), title: t, by: m.author || '', year: m.publishedYear || '', r: typeof m.goodreadsAverageRating === 'number' ? m.goodreadsAverageRating : null, n: Number(m.goodreadsRatingsCount) || 0 };
  }
  // Best candidate by title+author overlap; among the near-equal ones the most
  // rated wins, that is the edition Goodreads treats as the book itself.
  function nhCmBest(meta, cands) {
    let bestC = 0;
    const scored = (cands || []).filter((c) => c.r != null && c.n > 0).map((c) => {
      let t = 0;
      const ct = nhCmBare(c.title);
      // Score against the real title forms only, never the two-word search
      // stub: "Wrath of" must not make a Percy Jackson book look right.
      // Every form of ours against every form of theirs: "Drama Alert!" has to
      // meet "Diary of Nate the Minecraft Ninja 22: Drama Alert!" on its own part.
      const theirs = nhCmTitleVariants(ct);
      nhCmTitleVariants(meta.title).forEach((v) => { theirs.forEach((x) => { t = Math.max(t, nhCmTokenScore(v, x)); }); });
      let a = nhCmTokenScore(meta.author, c.by);
      const surname = nhCmNorm(meta.author).split(' ').pop();
      if (a < 60 && surname && surname.length > 2 && nhCmNorm(c.by).indexOf(surname) >= 0) a = 70;
      let conf = Math.round(t * 0.7 + a * 0.3);
      // Same title, unrelated author, hardly anyone rated it: that is another
      // book that happens to share the name, not ours. Popular ones with an
      // exact title (a co-author listed differently) still pass.
      if (meta.author && a === 0 && c.n < 1000 && conf < 85) conf = 0;
      if (conf > bestC) bestC = conf;
      return { c: c, conf: conf };
    });
    if (bestC < 70) return null;
    const near = scored.filter((s) => s.conf >= Math.max(70, bestC - 8));
    near.sort((x, y) => (y.c.n - x.c.n) || (y.conf - x.conf));
    return near[0].c;
  }
  function nhCmEntryOf(c) {
    return { r: Math.round(c.r * 100) / 100, n: c.n, src: c.src, key: c.key, url: c.url, title: c.title, by: c.by, at: Date.now() };
  }
  // ISBN query first (exact), then title + author. The helper being down or
  // not set up is NOT a miss: the promise rejects and the caller tries later.
  // ISBN first (exact), then each title form in turn until one matches. Every
  // query is one Goodreads call, so the forms only get tried on a miss.
  function nhCmLookup(meta) {
    const isbn = String(meta.isbn || '').replace(/[^0-9Xx]/g, '');
    const au = meta.author ? '&author=' + encodeURIComponent(meta.author) : '';
    if (nhCm.gr === false) return Promise.reject(new Error('gr off'));
    const queries = (isbn ? ['query=' + encodeURIComponent(isbn)] : []).concat(nhCmQueryForms(meta.title, meta.series).map((v) => 'query=' + encodeURIComponent(v) + au));
    const step = (i) => {
      if (i >= queries.length) return null;
      return nhCmGr(queries[i]).then((m) => {
        if (nhCm.gr === false) throw new Error('gr off');
        return nhCmBest(meta, (m || []).map(nhCmCandGr)) || step(i + 1);
      });
    };
    return step(0).then((c) => {
      if (nhCm.gr === false) throw new Error('gr off');
      if (c) return nhCmEntryOf(c);
      return { miss: 1, at: Date.now() };
    });
  }
  // For the admin's "wrong book?" picker: rated candidates on top.
  // The short title form finds the most; the full one is tried only when the
  // short one returns nothing.
  function nhCmCandidates(meta) {
    // Cleaned parts first, the raw title next, the stub and weak parts last.
    const forms = nhCmQueryForms(meta.title, meta.series);
    const order = forms.length > 1 ? [forms[1], forms[0]].concat(forms.slice(2)) : forms;
    const au = meta.author ? '&author=' + encodeURIComponent(meta.author) : '';
    const step = (i) => {
      if (i >= order.length) return Promise.resolve([]);
      return nhCmGr('query=' + encodeURIComponent(order[i]) + au).catch(() => null).then((m) => ((m && m.length) ? m : step(i + 1)));
    };
    return step(0).then((m) => {
      const out = (m || []).map(nhCmCandGr);
      const rated = out.filter((c) => c.r != null && c.n > 0), rest = out.filter((c) => !(c.r != null && c.n > 0));
      return rated.concat(rest).slice(0, 12);
    });
  }
  window.__nhCmCandidates = nhCmCandidates;
  // A pasted Goodreads link (or just the number) in the picker's search box
  // (#36): "https://www.goodreads.com/book/show/12345-some-title" -> "12345".
  function nhCmGoodreadsId(text) {
    const v = String(text || '').trim();
    const m = v.match(/goodreads\.com\/(?:[a-z-]+\/)?book\/show\/(\d{1,12})/i) || v.match(/^(\d{1,12})$/);
    return m ? m[1] : '';
  }
  window.__nhCmGoodreadsId = nhCmGoodreadsId;
  // ONE book by its Goodreads id through our helper. Resolves to a candidate
  // list (empty when Goodreads does not know the id), or null when the helper
  // is a stock abs-tract without the /book route.
  function nhCmById(gid) {
    if (!/^\d{1,12}$/.test(String(gid || ''))) return Promise.resolve([]);
    return fetch('/_nh/gr/book?id=' + gid, { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' })
      .then((r) => {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('gr ' + r.status);
        return r.json().then((j) => ((j && j.matches) || []).map(nhCmCandGr));
      });
  }
  window.__nhCmById = nhCmById;
  // Whole-library scan (#34), run BY THE HELPER: the books to check are
  // uploaded once, the helper works through them on its own (one Goodreads
  // call at a time), and every open page pulls the results into the store
  // now and then. Closing the tab, a sleeping phone or an expired login no
  // longer stop it. One run at a time (the helper answers 409 otherwise).
  // Books that already have a score or a manual pick are skipped; a miss
  // younger than six hours too.
  const nhCmScan = {
    skipped: null,
    H() { return { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' }; },
    // Every book of the chosen libraries, with what a lookup needs.
    books(libIds) {
      const H = this.H();
      const books = [];
      const pageLib = (libId, n) => fetch('/api/libraries/' + libId + '/items?limit=500&page=' + n, H).then((r) => (r.ok ? r.json() : null)).then((j) => {
        const rows = (j && j.results) || [];
        rows.forEach((it) => { const md = (it.media && it.media.metadata) || {}; books.push({ id: it.id, title: md.title || '', author: md.authorName || '', isbn: md.isbn || '', series: nhCmSeriesOf(md.seriesName), addedAt: it.addedAt || 0 }); });
        if (rows.length === 500 && n < 39) return pageLib(libId, n + 1);
      });
      return libIds.reduce((p, id) => p.then(() => pageLib(id, 0)), Promise.resolve()).then(() => books);
    },
    post(body) {
      return fetch('/_nh/gr-admin/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include', body: JSON.stringify(body) })
        .then((r) => { if (r.status === 409) return { busy: true }; if (!r.ok) throw new Error('scan ' + r.status); return r.json(); });
    },
    // Fresh numbers for books that already have a Goodreads match (#40): one
    // call per book by its Goodreads id, no searching, so every match stays
    // as it is (hand-picked ones too). recent = only books added to the
    // library in the last 12 months (new books are the ones whose numbers move).
    refresh(libIds, recent) {
      const self = this;
      self.skipped = null;
      return self.books(libIds)
        .then((books) => fetch('/_nh/api/community', self.H()).then((r) => (r.ok ? r.json() : null)).then((j) => ({ books: books, have: (j && j.items) || {} })))
        .then((x) => {
          const since = Date.now() - 365 * 86400000;
          const todo = x.books.filter((b) => {
            const e = x.have[b.id];
            if (!e || typeof e.r !== 'number' || !/^\d{1,12}$/.test(String(e.key || ''))) return false;
            return !recent || (b.addedAt || 0) >= since;
          }).map((b) => ({ id: b.id, title: b.title, author: b.author, gid: String(x.have[b.id].key) }));
          if (!todo.length) return { nothing: true };
          return self.post({ mode: 'refresh', books: todo });
        });
    },
    start(libIds, all) {
      const self = this, H = self.H();
      return self.books(libIds)
        .then((books) => fetch('/_nh/api/community', H).then((r) => (r.ok ? r.json() : null)).then((j) => { j = j || {}; j.books = books; return j; }))
        .then((j) => {
          const have = (j && j.items) || {};
          const fresh = Date.now() - 6 * 3600000;
          let skipped = 0;
          // "Everything again" re-checks every book except the admin's manual picks.
          const todo = j.books.filter((b) => { const e = have[b.id]; if (!e) return true; if (e.manual || (!all && (typeof e.r === 'number' || (e.miss && e.at > fresh)))) { skipped++; return false; } return true; })
            .map((b) => ({ id: b.id, title: b.title, author: b.author, isbn: b.isbn, series: b.series }));
          self.skipped = skipped;
          if (!todo.length) return { nothing: true };
          return self.post({ books: todo });
        });
    },
    status() { return fetch('/_nh/gr/scan', this.H()).then((r) => (r.ok ? r.json() : null)).catch(() => null); },
    missed() { return fetch('/_nh/gr/scan/missed', this.H()).then((r) => (r.ok ? r.json() : null)).then((j) => ((j && j.items) || [])).catch(() => []); },
    stop() { return fetch('/_nh/gr-admin/scan/stop', Object.assign({ method: 'POST' }, this.H())).catch(() => {}); },
    // Pull whatever the helper has finished into the community store (server
    // side; nothing is uploaded from here). Cheap when there is nothing new.
    sync() { return fetch('/_nh/api/community-sync', this.H()).then((r) => (r.ok ? r.json() : null)).catch(() => null); },
  };
  // Every open page does the pulling, once a minute, for as long as a helper
  // is set up: a scan finishes into the store even if the admin closed the
  // settings long ago. Stops for the session when there is no helper.
  const nhCmSync = { at: Date.now() - 50000, off: false, busy: false };
  function nhCmSyncTick() {
    if (nhCmSync.off || nhCmSync.busy || nhCm.dead || nhCm.gr === false || !nhCmOn()) return;
    if (Date.now() - nhCmSync.at < 60000 || !nhSrToken()) return;
    nhCmSync.at = Date.now(); nhCmSync.busy = true;
    nhCmScan.sync().then((j) => {
      nhCmSync.busy = false;
      if (j && j.helper === 'off') { nhCmSync.off = true; return; }
      if (j && j.pulled) { nhCm.at = 0; nhCm.items = null; nhCmItems(); try { nhLf.viewSig = ''; } catch (e) {} }
      nhCmAutoRefresh();
    });
  }
  // Server saves go out one after the other. Two switches clicked quickly used to
  // send two saves at once, and the older one could land last and win.
  let nhSrvLast = Promise.resolve();
  function nhSrvQueue(job) {
    const run = nhSrvLast.then(job);
    nhSrvLast = run.catch(() => {});
    return run;
  }
  // One or a few server-config keys changed WITHOUT writing back this page's
  // possibly stale copy of everything else: read the file fresh, merge, save.
  function nhSrvCfgPatch(patch) {
    const H = { Authorization: 'Bearer ' + nhSrToken() };
    return nhSrvQueue(() => fetch('/_nh/server-config.json?ts=' + Date.now(), { headers: H, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
      .then((cur) => {
        const merged = Object.assign({}, cur && typeof cur === 'object' ? cur : {});
        Object.keys(patch).forEach((k) => { if (patch[k] === undefined) delete merged[k]; else merged[k] = patch[k]; });
        delete merged.themeVersion;
        return fetch('/_nh/data/server-config.json', { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify(merged) })
          .then((r) => { if (r.ok) Object.keys(patch).forEach((k) => { if (patch[k] === undefined) delete uiServerSettings[k]; else uiServerSettings[k] = patch[k]; }); return { ok: r.ok, cfg: merged }; });
      }));
  }
  // Automatic number refresh (#40): every 30 or 90 days, set on the Goodreads
  // card. Nothing on the server can start it by itself, so the first admin
  // page that is open once it is due starts it (checked once a minute along
  // with the sync above); the helper then works through it in the background.
  // cmRefreshAt is written BEFORE starting so a second tab does not start
  // another one (the helper would answer 409 anyway).
  const nhCmAuto = { next: 0 };
  function nhCmIsAdmin() { try { return !!window.$nuxt.$store.getters['user/getIsAdminOrUp']; } catch (e) { return false; } }
  function nhCmAutoRefresh() {
    const days = Number(uiServerSettings.cmAutoRefresh) || 0;
    if (!days || Date.now() < nhCmAuto.next || !nhCmIsAdmin() || nhCm.gr === false) return;
    if (Date.now() - (Number(uiServerSettings.cmRefreshAt) || 0) < days * 86400000) return;
    nhCmAuto.next = Date.now() + 10 * 60000; // whatever happens below, not again for ten minutes
    fetch('/_nh/server-config.json?ts=' + Date.now(), { headers: { Authorization: 'Bearer ' + nhSrToken() }, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((cfg) => {
        if (!cfg) return null;
        const d2 = Number(cfg.cmAutoRefresh) || 0;
        if (!d2 || Date.now() - (Number(cfg.cmRefreshAt) || 0) < d2 * 86400000) { uiServerSettings.cmRefreshAt = cfg.cmRefreshAt; uiServerSettings.cmAutoRefresh = cfg.cmAutoRefresh; return null; }
        return nhCmScan.status().then((st) => {
          if (!st || st.running) return null; // helper away or busy: try again later
          return fetch('/api/libraries', { headers: { Authorization: 'Bearer ' + nhSrToken() } }).then((r) => (r.ok ? r.json() : null)).then((j) => {
            const off = Array.isArray(cfg.cmScanLibsOff) ? cfg.cmScanLibsOff : [];
            const libs = ((j && j.libraries) || []).filter((l) => l.mediaType === 'book' && off.indexOf(l.id) < 0).map((l) => l.id);
            if (!libs.length) return null;
            return nhSrvCfgPatch({ cmRefreshAt: Date.now() }).then(() => nhCmScan.refresh(libs, cfg.cmRefreshRecent === true));
          });
        });
      })
      .catch(() => {});
  }
  // Where might the helper be? ABS's own custom metadata providers first (an
  // abs-tract used for metadata already has its URL there), then the compose
  // service name, the docker host, and the host this page was opened on. Each
  // candidate is asked one question through the admin-only probe; the first
  // one that answers with rating numbers wins.
  function nhCmDiscover() {
    const H = { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' };
    const norm = (u) => String(u || '').trim().replace(/\/+$/, '');
    const cands = [];
    const push = (u) => { u = norm(u); if (u && /^https?:\/\//.test(u) && cands.indexOf(u) < 0) cands.push(u); };
    return fetch('/api/custom-metadata-providers', H).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
      ((j && j.providers) || []).forEach((p) => {
        const u = norm(p.url);
        if (!u) return;
        push(u);
        if (!/\/goodreads$/.test(u)) push(u.replace(/\/[^/]*$/, '') + '/goodreads');
      });
      ['http://abs-tract:5555/goodreads', 'http://host.docker.internal:5555/goodreads', 'http://' + location.hostname + ':5555/goodreads', 'http://172.17.0.1:5555/goodreads', 'http://127.0.0.1:5555/goodreads'].forEach(push);
      const tryOne = (i) => {
        if (i >= cands.length) return null;
        const probe = (p) => fetch('/_nh/gr-probe?p=' + p + '&up=' + cands[i], H).then((r) => (r.ok ? r.json() : (r.status === 404 && p === 'ratings' ? probe('search') : null))).catch(() => null);
        return probe('ratings')
          .then((j2) => {
            const m = (j2 && j2.matches) || [];
            if (m.length && m.some((x) => typeof x.goodreadsRatingsCount === 'number')) return cands[i];
            return tryOne(i + 1);
          });
      };
      return tryOne(0);
    });
  }
  window.__nhCmOff = () => nhCm.gr === false || !nhCmOn();
  window.__nhCmEnabled = nhCmOn;
  window.__nhCmLookup = nhCmLookup;

  function nhHcMeta(itemId) {
    if (!nhHc.meta) nhHc.meta = {};
    if (nhHc.meta[itemId]) return Promise.resolve(nhHc.meta[itemId]);
    return fetch('/api/items/' + itemId, { headers: { Authorization: 'Bearer ' + nhSrToken() } })
      .then((r) => (r.ok ? r.json() : null))
      .then((it) => {
        const md = (it && it.media && it.media.metadata) || {};
        const m = {
          title: md.title || '',
          author: (md.authors && md.authors[0] && md.authors[0].name) || md.authorName || '',
          isbn: md.isbn || '',
          asin: md.asin || '',
        };
        nhHc.meta[itemId] = m;
        return m;
      });
  }

  // ABS item -> Hardcover book id. Identity first (ISBN/ASIN edition lookup),
  // then a title+author search whose best hit must actually match the title.
  // Resolutions are cached in localStorage; misses retry after a day.
  function nhHcResolve(itemId, retryMiss) {
    const map = nhHcMap();
    const hit = map[itemId];
    if (hit && hit.b) return Promise.resolve(hit.b);
    // a manual bulk run always retries cached misses - the cache only guards
    // the automatic per-save path from hammering the same absent book
    if (!retryMiss && hit && hit.miss && Date.now() - hit.ts < 24 * 3600 * 1000) return Promise.resolve(null);
    return nhHcMeta(itemId).then((m) => {
      if (!m || !m.title) return null;
      const idQ = [];
      if (m.isbn) {
        const digits = m.isbn.replace(/[^0-9Xx]/g, '');
        idQ.push('{' + (digits.length === 10 ? 'isbn_10' : 'isbn_13') + ': {_eq: ' + nhHcStr(digits) + '}}');
      }
      if (m.asin) idQ.push('{asin: {_eq: ' + nhHcStr(m.asin) + '}}');
      const viaEditions = idQ.length
        ? nhHcGql('query { editions(where: {_or: [' + idQ.join(', ') + ']}, limit: 1) { book_id } }')
            .then((d) => (d.editions && d.editions[0] && d.editions[0].book_id) || null)
            .catch(() => null)
        : Promise.resolve(null);
      return viaEditions.then((bid) => {
        if (bid) return bid;
        // Search by TITLE ONLY: the books search matches on titles, so a query
        // with the author glued on can miss books that are plainly there
        // (Pawel's Mind Hack). The author is checked against the HITS instead.
        return nhHcGql('query { search(query: ' + nhHcStr(m.title) + ', query_type: "Book", per_page: 10, page: 1) { results } }')
          .then((d) => {
            let hits = [];
            try {
              const res = typeof d.search.results === 'string' ? JSON.parse(d.search.results) : d.search.results;
              hits = (res && res.hits) || [];
            } catch (e) {}
            // leading articles are noise: ABS "Stars My Destination" must find
            // Hardcover's "The Stars My Destination"
            const deArticle = (s) => s.replace(/^(the|a|an) /, '');
            const want = deArticle(nhHcNorm(m.title));
            const wantAuthor = nhHcNorm(m.author);
            const titleOk = (h) => {
              const t = deArticle(nhHcNorm(h.document && h.document.title));
              return t && want && (t === want || t.indexOf(want) === 0 || want.indexOf(t) === 0);
            };
            const authorOk = (h) => {
              if (!wantAuthor) return true;
              const d2 = h.document || {};
              const names = d2.author_names || d2.author_name || (d2.contributions || []).map((c) => (c && c.author && c.author.name) || '');
              const a = nhHcNorm(Array.isArray(names) ? names.join(' ') : String(names || ''));
              if (!a) return true; // no author on the hit: do not veto a title match
              return wantAuthor.split(' ').some((tok) => tok.length > 2 && a.indexOf(tok) >= 0);
            };
            const best = hits.find((h) => titleOk(h) && authorOk(h)) || hits.find(titleOk);
            return best ? Number(best.document.id) : null;
          })
          .catch(() => null);
      });
    }).then((bid) => {
      const m2 = nhHcMap();
      m2[itemId] = bid ? { b: bid } : { miss: 1, ts: Date.now() };
      nhHcMapSave();
      return bid;
    });
  }

  // Returns 'created' | 'updated' | 'same' | 'unmatched'. force always writes
  // (the overwrite mode); without it an equal rating is left alone.
  function nhHcPush(itemId, stars, force, retryMiss) {
    if (!nhHcKey()) return Promise.reject(new Error('no key'));
    return nhHcResolve(itemId, retryMiss).then((bid) => {
      if (!bid) return 'unmatched';
      return nhHcGql('query { me { id user_books(where: {book_id: {_eq: ' + bid + '}}) { id rating } } }').then((d) => {
        const me = Array.isArray(d.me) ? d.me[0] : d.me;
        const ub = me && me.user_books && me.user_books[0];
        const rating = nhHcHalf(stars);
        if (ub && !force && Number(ub.rating) === rating) return 'same';
        if (ub) return nhHcGql('mutation { update_user_book(id: ' + ub.id + ', object: {rating: ' + rating + '}) { id } }').then(() => 'updated');
        // creating an entry needs a status - Read (3) is the only honest one
        // for a book being rated
        return nhHcGql('mutation { insert_user_book(object: {book_id: ' + bid + ', status_id: 3, rating: ' + rating + '}) { id } }').then(() => 'created');
      });
    });
  }

  // Live: each rating saved on a book page goes straight out while the toggle
  // is on. Removals stay local - wiping someone's Hardcover entry because they
  // cleared a star here would lose their reading dates over a misclick.
  window.addEventListener('nh-rating-change', (e) => {
    try {
      if (nhSettings.hcSync !== true || !nhHcKey()) return;
      const d = (e && e.detail) || {};
      if (!d.itemId || String(d.itemId).indexOf('series:') === 0) return;
      let uid = null;
      try { uid = window.$nuxt.$store.state.user.user.id; } catch (err) {}
      const mine = uid && d.ratings && d.ratings[uid];
      if (!mine || !mine.stars) return;
      nhHcPush(d.itemId, mine.stars, true).catch((err) => console.warn('[NanoHive] hardcover: ' + err.message));
    } catch (err) {}
  });

  // Bulk push from the panel: all ratings (overwrite) or only the ones that
  // differ from what Hardcover already has. While it runs, a spinner plus the
  // book currently being matched (Pawel: "it was not obvious"); afterwards the
  // unmatched titles are listed as links, not just counted.
  function nhHcBulk(diffOnly, status, missHost) {
    const T = nhGsT();
    if (nhHc.busy) return;
    if (!nhHcKey()) { if (status) status.textContent = T.hcNoKey || PANEL_T.en.hcNoKey; return; }
    nhHc.busy = true;
    if (missHost) missHost.textContent = '';
    const setStatus = (txt, spin) => {
      if (!status) return;
      status.textContent = '';
      if (spin) {
        const s = document.createElement('span');
        s.className = 'material-symbols nh-hc-spin';
        s.textContent = 'progress_activity';
        status.appendChild(s);
      }
      status.appendChild(document.createTextNode(txt));
    };
    setStatus('…', true);
    let uid = null;
    try { uid = window.$nuxt.$store.state.user.user.id; } catch (e) {}
    fetch('/_nh/api/ratings', { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (store) => {
        const items = (store && store.items) || {};
        const mine = Object.keys(items).filter((id) => id.indexOf('series:') !== 0 && items[id][uid] && items[id][uid].stars);
        let done = 0, n = 0;
        const missedIds = [];
        for (const id of mine) {
          n++;
          let title = '';
          try { title = (await nhHcMeta(id)).title; } catch (e) {}
          setStatus(n + ' / ' + mine.length + (title ? ' · ' + title : ''), true);
          try {
            const res = await nhHcPush(id, items[id][uid].stars, !diffOnly, true);
            if (res === 'unmatched') missedIds.push(id); else done++;
          } catch (e) { missedIds.push(id); }
        }
        setStatus((T.hcDone || PANEL_T.en.hcDone).replace('%d', done).replace('%d', missedIds.length), false);
        if (missHost && missedIds.length) {
          const head = document.createElement('p');
          head.className = 'nh-hint';
          head.style.marginBottom = '2px';
          head.textContent = T.hcMissHead || PANEL_T.en.hcMissHead;
          missHost.appendChild(head);
          for (const id of missedIds) {
            let title = id;
            try { title = (await nhHcMeta(id)).title || id; } catch (e) {}
            const a = document.createElement('a');
            a.className = 'nh-hc-miss-row';
            a.href = NH3.base + NH3.v3path('/item/' + id);
            a.textContent = title;
            missHost.appendChild(a);
          }
        }
      })
      .catch(() => { setStatus(T.srvErr || PANEL_T.en.srvErr, false); })
      .then(() => { nhHc.busy = false; });
  }

  // The other direction (#26): PULL the user's Hardcover ratings and feed them
  // into the SAME import pipeline the CSV files use - Hardcover has no CSV
  // export (open roadmap request), but with the key on file one API call
  // replaces the file dance. status_id 3 = Read drives the finished-marking.
  function nhHcImportPull(status) {
    const T = nhGsT();
    if (nhHc.busy) return;
    if (!nhHcKey()) { if (status) status.textContent = T.hcNoKey || PANEL_T.en.hcNoKey; return; }
    nhHc.busy = true;
    if (status) status.textContent = '…';
    nhHcGql('query { me { user_books(limit: 1000) { rating status_id book { title contributions { author { name } } editions(limit: 5) { isbn_13 isbn_10 asin } } } } }')
      .then((d) => {
        const me = Array.isArray(d.me) ? d.me[0] : d.me;
        const ubs = (me && me.user_books) || [];
        const parsed = { src: 'hardcover', total: ubs.length, unrated: 0, items: [] };
        ubs.forEach((u, i) => {
          const stars = Number(u.rating);
          const bk = u.book || {};
          if (!isFinite(stars) || stars <= 0 || !bk.title) { parsed.unrated++; return; }
          const authors = (bk.contributions || []).map((c) => c && c.author && c.author.name).filter(Boolean).join(', ');
          const isbns = [], asins = [];
          (bk.editions || []).forEach((ed) => {
            [ed && ed.isbn_13, ed && ed.isbn_10].forEach((v) => {
              if (!v) return;
              nhImpIsbnKeys(String(v)).forEach((k) => { if (isbns.indexOf(k) < 0) isbns.push(k); });
            });
            const a = ed && ed.asin && nhImpAsin(String(ed.asin));
            if (a && asins.indexOf(a) < 0) asins.push(a);
          });
          parsed.items.push({
            n: i + 1, title: bk.title, authors: authors,
            stars: Math.max(0.25, Math.min(5, Math.round(stars * 4) / 4)),
            review: '', isbns: isbns, asins: asins,
            read: u.status_id === 3,
            tKeys: nhImpTitleKeys(bk.title), surs: nhImpSurnames(authors),
          });
        });
        if (!parsed.items.length) { if (status) status.textContent = (nhImpT())('impErrNoRated'); return null; }
        return Promise.all([nhImpFetchIndex(), nhImpFetchMine()]).then((out) => {
          if (status) status.textContent = '';
          nhImpOpen(parsed, out[0].idx, out[1], out[0].libs);
        });
      })
      .catch(() => { if (status) status.textContent = T.srvErr || PANEL_T.en.srvErr; })
      .then(() => { nhHc.busy = false; });
  }

  // ===================== RATING IMPORT - StoryGraph / Goodreads CSV =====================
  // Bring an existing reading history in. The export has no idea what a library
  // item id is, so everything hinges on matching its rows to books on THIS server:
  //   1. ISBN-13 / ISBN-10 (indexed in both forms, so a 10 in the file finds a 13
  //      in the library and vice versa) or Amazon ASIN - an identity, trusted.
  //   2. Normalised title + author, exact after folding.
  //   3. A scored fuzzy pass, which is what actually carries most real files:
  //      StoryGraph leaves the ISBN empty for a good share of rows (35 of 317 in
  //      the file this was built against, 8 of them rated) and the titles differ
  //      in subtitle, edition noise and punctuation.
  // Nothing is written until the user has seen the matches: everything below only
  // BUILDS a plan, and the modal is where it gets confirmed.

  // --- CSV ---------------------------------------------------------------------
  // Written out rather than split(',') because reviews contain commas, quotes and
  // newlines, and Goodreads wraps its ISBNs as ="9780…" to stop Excel eating them.
  function nhImpCsv(text) {
    const s = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], cur = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) {
        if (c === '"') {
          if (s[i + 1] === '"') { cur += '"'; i++; } else q = false;
        } else if (c !== '\r') cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (c !== '\r') cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  function nhImpCell(v) {
    // Goodreads: ="9780306406157"  ->  9780306406157
    const s = String(v == null ? '' : v).trim();
    const m = /^="?(.*?)"?$/.exec(s);
    return (m ? m[1] : s).trim();
  }

  // --- ISBN --------------------------------------------------------------------
  function nhIsbnTo13(i10) {
    if (!/^[0-9]{9}[0-9X]$/.test(i10)) return '';
    const core = '978' + i10.slice(0, 9);
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += (+core[i]) * (i % 2 ? 3 : 1);
    return core + String((10 - (sum % 10)) % 10);
  }
  function nhIsbnTo10(i13) {
    if (!/^978[0-9]{10}$/.test(i13)) return '';
    const core = i13.slice(3, 12);
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += (+core[i]) * (10 - i);
    const c = (11 - (sum % 11)) % 11;
    return core + (c === 10 ? 'X' : String(c));
  }
  // Every form one identifier can be written as, so both sides of a comparison can
  // be indexed under all of them and the lookup is a plain hash hit.
  function nhImpIsbnKeys(raw) {
    const out = [];
    const add = (v) => { if (v && out.indexOf(v) < 0) out.push(v); };
    String(raw == null ? '' : raw).split(/[\s,;|]+/).forEach((part) => {
      const v = nhImpCell(part).toUpperCase().replace(/[^0-9X]/g, '');
      if (/^[0-9]{13}$/.test(v)) { add(v); add(nhIsbnTo10(v)); }
      else if (/^[0-9]{9}[0-9X]$/.test(v)) { add(v); add(nhIsbnTo13(v)); }
    });
    return out;
  }
  function nhImpAsin(raw) {
    const v = nhImpCell(raw).toUpperCase().replace(/[^0-9A-Z]/g, '');
    return /^B[0-9A-Z]{9}$/.test(v) ? v : '';
  }

  // --- folding + keys ----------------------------------------------------------
  // NFD strips accents from composed letters, but a fair few are single code points
  // that never decompose - Polish ł above all, which matters here (the file that
  // drove this is half Polish). Those are transliterated by hand first.
  const NH_IMP_XLIT = {
    'ł': 'l', 'đ': 'd', 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss',
    'þ': 'th', 'ð': 'd', 'ı': 'i', 'ħ': 'h', 'ŋ': 'n', 'ŧ': 't'
  };
  function nhImpFold(s) {
    let out = String(s == null ? '' : s).toLowerCase();
    out = out.replace(/[‘’ʼ´`]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–-−]/g, '-');
    out = out.replace(/[łđøæœßþðıħŋŧ]/g, (c) => NH_IMP_XLIT[c] || c);
    try { out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return out;
  }
  function nhImpKey(t) {
    return nhImpFold(t)
      .replace(/\([^)]*\)/g, ' ')        // (Discworld #3), (Unabridged)
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }
  // A leading article is dropped as an ALTERNATIVE key, never as the only one: this
  // list cannot be right for 40 languages ("de" is an article in Dutch and a
  // preposition in Polish), so both forms are indexed and either may match.
  const NH_IMP_ART = /^(?:the|a|an|der|die|das|den|dem|le|la|les|un|une|el|los|las|il|lo|gli|os|het|een|de|ett|en)\s+/;
  function nhImpTitleKeys(title, subtitle) {
    const keys = [];
    const push = (v) => {
      const k = nhImpKey(v);
      if (k && keys.indexOf(k) < 0) keys.push(k);
    };
    const t = String(title == null ? '' : title);
    if (subtitle) push(t + ' ' + subtitle);
    push(t);
    // "The Sixth Extinction: An Unnatural History" -> "The Sixth Extinction",
    // which is how the same book is usually catalogued in a library.
    push(t.split(/\s*[:;]\s+|\s+[-–-]\s+/)[0]);
    keys.slice().forEach((k) => { const s = k.replace(NH_IMP_ART, ''); if (s && keys.indexOf(s) < 0) keys.push(s); });
    return keys;
  }
  // Surnames, not full names: "H.P. Lovecraft" and "Howard Phillips Lovecraft" have
  // to agree, and the same book is credited differently on either side. The two-word
  // tail is kept as well for "Le Guin" / "van Gogh" style names.
  // Author fields on BOTH sides are comma-joined lists that can hold translators and
  // illustrators (StoryGraph's own export puts the Polish translator first on some
  // rows), so this deliberately returns a SET and matching is any-to-any.
  function nhImpSurnames(raw) {
    const out = [];
    nhImpFold(raw).split(/[,;&/|]|\band\b/).forEach((part) => {
      const toks = part.replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9']+/g, ' ').trim().split(/\s+/).filter(Boolean);
      if (!toks.length) return;
      const last = toks[toks.length - 1];
      if (last.length >= 2 && out.indexOf(last) < 0) out.push(last);
      if (toks.length >= 2) {
        const tail = toks[toks.length - 2] + ' ' + last;
        if (out.indexOf(tail) < 0) out.push(tail);
      }
    });
    return out;
  }

  // Dice coefficient over character bigrams: cheap, needs no matrix, and unlike a
  // raw edit distance it is not thrown by a missing subtitle or a swapped word.
  function nhImpSim(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
    const A = {};
    let na = 0, nb = 0, inter = 0;
    for (let i = 0; i < a.length - 1; i++) { const g = a.substr(i, 2); A[g] = (A[g] || 0) + 1; na++; }
    for (let i = 0; i < b.length - 1; i++) {
      const g = b.substr(i, 2);
      nb++;
      if (A[g] > 0) { A[g]--; inter++; }
    }
    return (na + nb) ? (2 * inter) / (na + nb) : 0;
  }

  // --- parse a whole export ----------------------------------------------------
  // Both exports carry a rating column and a title; everything else is optional,
  // so the detector keys on the rating column's name and nothing more fragile.
  function nhImpParse(text) {
    const rows = nhImpCsv(text).filter((r) => r.length > 1);
    if (rows.length < 2) return { error: 'empty' };
    const head = rows[0].map((h) => nhImpCell(h));
    const at = (name) => head.indexOf(name);
    const col = { title: at('Title') };
    let src = '';
    if (at('Star Rating') >= 0) {
      src = 'storygraph';
      col.stars = at('Star Rating'); col.authors = at('Authors');
      col.review = at('Review'); col.uid = [at('ISBN/UID')];
      col.shelf = at('Read Status'); // 'read' = they finished it
    } else if (at('My Rating') >= 0) {
      src = 'goodreads';
      col.stars = at('My Rating'); col.authors = at('Author');
      col.extra = at('Additional Authors'); col.review = at('My Review');
      col.uid = [at('ISBN13'), at('ISBN')];
      col.shelf = at('Exclusive Shelf'); // 'read' = they finished it
    } else {
      // Generic branch, built for the HARDCOVER export (Pawel brought one and
      // it bounced): their columns are not published anywhere, so headers are
      // matched loosely - title + rating found = a usable file, whatever wrote
      // it. Every ISBN-ish column is collected.
      const norm = head.map((x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
      const find = (names) => {
        for (let k = 0; k < names.length; k++) { const i2 = norm.indexOf(names[k]); if (i2 >= 0) return i2; }
        return -1;
      };
      col.title = find(['title', 'book title', 'book', 'name']);
      col.stars = find(['rating', 'my rating', 'star rating', 'stars', 'user rating']);
      if (col.title >= 0 && col.stars >= 0) {
        src = 'hardcover';
        col.authors = find(['author', 'authors', 'author name', 'author names', 'contributors']);
        col.review = find(['review', 'my review', 'review text']);
        col.shelf = find(['status', 'read status', 'shelf', 'exclusive shelf']);
        col.uid = [];
        norm.forEach((hname, i2) => { if (hname.indexOf('isbn') >= 0 || hname.indexOf('asin') >= 0) col.uid.push(i2); });
      }
    }
    if (!src || col.title < 0) return { error: 'unknown' };

    const out = { src: src, total: rows.length - 1, unrated: 0, items: [] };
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const cell = (n) => (n >= 0 && n < r.length ? nhImpCell(r[n]) : '');
      const raw = parseFloat(cell(col.stars));
      if (!isFinite(raw) || raw <= 0) { out.unrated++; continue; }
      // The store takes quarter steps, which is exactly StoryGraph's own precision,
      // so a 3.75 survives intact. Goodreads has quarter stars too since October 2026.
      const stars = Math.max(0.25, Math.min(5, Math.round(raw * 4) / 4));
      const title = cell(col.title);
      if (!title) { out.unrated++; continue; }
      let authors = cell(col.authors);
      if (col.extra >= 0) {
        const ex = cell(col.extra);
        if (ex) authors = authors ? (authors + ', ' + ex) : ex;
      }
      const isbns = [], asins = [];
      (col.uid || []).forEach((n) => {
        const v = cell(n);
        if (!v) return;
        nhImpIsbnKeys(v).forEach((k) => { if (isbns.indexOf(k) < 0) isbns.push(k); });
        const a = nhImpAsin(v);
        if (a && asins.indexOf(a) < 0) asins.push(a);
      });
      // finished-marking (Pawel): the shelf column says whether they read it;
      // a file without one still gets read=true - a rating implies they did
      const shelf = col.shelf >= 0 ? cell(col.shelf).toLowerCase() : '';
      const isRead = col.shelf < 0 || shelf === 'read' || shelf === 'finished' || shelf === 'completed' || shelf === 'done' || shelf === '3';
      out.items.push({
        n: i, title: title, authors: authors, stars: stars,
        review: cell(col.review), isbns: isbns, asins: asins,
        read: isRead,
        tKeys: nhImpTitleKeys(title), surs: nhImpSurnames(authors)
      });
    }
    if (!out.items.length) return { error: 'norated', total: out.total };
    return out;
  }

  // --- library index -----------------------------------------------------------
  // The token buckets keep the fuzzy pass off a full cross product. Three-letter
  // words have to be in them: an earlier cut indexed only words of 4+, which left
  // every title built entirely of short words unreachable, "The Art of War" sat in
  // no bucket at all, so nothing could ever fuzzy-match it. Three letters only pays
  // off with a stop list, or "the" alone would put the whole library in one bucket.
  const NH_IMP_STOP = (
    'the and of a an to in on for with at by or from my is it as but be no not ' +
    'de la le les el il un une los las das der die den dem ein eine het een ett ' +
    'van von di del al e y o os as w z i na do po za od se si sie jest'
  ).split(' ').reduce((m, w) => { m[w] = 1; return m; }, {});
  const nhImpTok = (tk) => tk.split(' ').filter((w) => w.length >= 3 && !NH_IMP_STOP[w]);

  function nhImpIndex(recs) {
    const idx = { recs: recs, isbn: {}, asin: {}, ta: {}, t: {}, tok: {} };
    const push = (bag, k, rec) => { if (!k) return; (bag[k] || (bag[k] = [])).push(rec); };
    recs.forEach((rec) => {
      rec.isbns.forEach((k) => push(idx.isbn, k, rec));
      if (rec.asin) push(idx.asin, rec.asin, rec);
      rec.tKeys.forEach((tk) => {
        push(idx.t, tk, rec);
        rec.surs.forEach((s) => push(idx.ta, tk + '|' + s, rec));
        nhImpTok(tk).forEach((w) => push(idx.tok, w, rec));
      });
    });
    return idx;
  }

  function nhImpRec(it, libName) {
    const md = (it.media && it.media.metadata) || {};
    const isbns = md.isbn ? nhImpIsbnKeys(md.isbn) : [];
    return {
      id: it.id, libId: it.libraryId, libName: libName || '',
      title: md.title || '', subtitle: md.subtitle || '', author: md.authorName || '',
      isbns: isbns, asin: nhImpAsin(md.asin),
      tKeys: nhImpTitleKeys(md.title, md.subtitle), surs: nhImpSurnames(md.authorName)
    };
  }

  const nhImpOnce = (arr) => arr.filter((v, i) => arr.indexOf(v) === i);

  // --- match one row -----------------------------------------------------------
  // Confidence, in order: an identifier is an identity; an exact folded title WITH
  // an agreeing author is safe; anything else is a suggestion for the user to
  // confirm. `how` is what the row shows as its reason, so a questionable match is
  // never presented as a certainty.
  const NH_IMP_AUTO = 0.90;   // fuzzy score that may be pre-checked, author agreeing
  const NH_IMP_SHOW = 0.70;   // fuzzy score worth offering at all
  const NH_IMP_BLIND = 0.95;  // fuzzy score accepted with no author to check against

  function nhImpMatch(row, idx) {
    const seen = {};
    const cands = [];
    const add = (rec, how, score) => {
      if (!rec || seen[rec.id]) return;
      seen[rec.id] = 1;
      cands.push({ rec: rec, how: how, score: score });
    };
    const titleFit = (rec) => {
      let best = 0;
      row.tKeys.forEach((a) => { rec.tKeys.forEach((b) => { const s = nhImpSim(a, b); if (s > best) best = s; }); });
      return best;
    };
    const authorFit = (rec) => row.surs.some((s) => rec.surs.indexOf(s) >= 0);

    // 1. identifiers
    row.isbns.forEach((k) => (idx.isbn[k] || []).forEach((rec) => add(rec, 'isbn', 1)));
    row.asins.forEach((k) => (idx.asin[k] || []).forEach((rec) => add(rec, 'asin', 1)));
    // 2. exact folded title + agreeing author
    row.tKeys.forEach((tk) => {
      row.surs.forEach((s) => (idx.ta[tk + '|' + s] || []).forEach((rec) => add(rec, 'title', 1)));
    });
    // 3. exact folded title, author unknown or credited differently
    row.tKeys.forEach((tk) => (idx.t[tk] || []).forEach((rec) => add(rec, 'titleonly', titleFit(rec))));
    // 4. fuzzy, over books that share a distinctive word with the title
    const pool = {};
    row.tKeys.forEach((tk) => nhImpTok(tk).forEach((w) => {
      (idx.tok[w] || []).forEach((rec) => { pool[rec.id] = rec; });
    }));
    // A title made only of stop words ("It", "Us") shares no indexable word with
    // anything, so it would never reach the fuzzy pass. Fall back to the whole
    // shelf, but only while that is cheap, a huge library must not freeze the tab.
    if (!Object.keys(pool).length && idx.recs.length <= 4000) {
      idx.recs.forEach((rec) => { pool[rec.id] = rec; });
    }
    Object.keys(pool).forEach((id) => {
      const rec = pool[id];
      const s = titleFit(rec);
      if (s >= NH_IMP_SHOW) add(rec, 'fuzzy', s);
    });

    cands.forEach((c) => { c.author = authorFit(c.rec); });
    const rank = { isbn: 4, asin: 4, title: 3, titleonly: 2, fuzzy: 1 };
    cands.sort((a, b) => (rank[b.how] - rank[a.how]) || (b.score - a.score) || (b.author - a.author));

    if (!cands.length) return { row: row, how: 'none', cands: [] };
    const top = cands[0];
    // Two different books answering the same identifier or the same exact title is
    // not a match, it is a question, a duplicate edition, or two books that really
    // are called the same thing. Only fall through to certainty when it is unique.
    const ties = cands.filter((c) => c.how === top.how && c.score >= top.score - 0.001).length;
    let sure = false;
    if (top.how === 'isbn' || top.how === 'asin') sure = ties === 1;
    else if (top.how === 'title') sure = ties === 1;
    else if (top.how === 'fuzzy' && top.author && top.score >= NH_IMP_AUTO) sure = ties === 1;
    else if ((top.how === 'fuzzy' || top.how === 'titleonly') && !row.surs.length && top.score >= NH_IMP_BLIND) sure = ties === 1;
    return { row: row, how: sure ? top.how : 'check', pick: top, cands: cands.slice(0, 6), ties: ties };
  }

  // Build the whole plan: parsed rows x the libraries that take part in ratings.
  // Returns groups the modal renders directly. `already` is split out rather than
  // silently overwritten, someone else's import must not quietly rewrite a rating
  // the user typed in by hand.
  function nhImpPlan(parsed, idx, mine) {
    const groups = { auto: [], check: [], already: [], none: [] };
    parsed.items.forEach((row) => {
      const m = nhImpMatch(row, idx);
      m.sel = m.how !== 'none' && m.how !== 'check';
      m.chosen = m.pick ? m.pick.rec.id : '';
      if (m.how === 'none') groups.none.push(m);
      else if (mine[m.chosen] !== undefined) { m.mine = mine[m.chosen]; m.sel = false; groups.already.push(m); }
      else if (m.how === 'check') groups.check.push(m);
      else groups.auto.push(m);
    });
    // Two rows landing on one book (two editions of the same title), the second
    // would silently overwrite the first, so it is flagged and left unchecked.
    const taken = {};
    ['auto', 'check', 'already'].forEach((g) => groups[g].forEach((m) => {
      if (!m.chosen) return;
      if (taken[m.chosen]) { m.dup = true; m.sel = false; }
      else taken[m.chosen] = m;
    }));
    groups.check.sort((a, b) => ((b.pick && b.pick.score) || 0) - ((a.pick && a.pick.score) || 0));
    return groups;
  }

  // --- data the plan needs -----------------------------------------------------
  function nhImpMe() {
    try {
      const u = window.$nuxt && window.$nuxt.$store.state.user.user;
      return u && u.id ? String(u.id) : '';
    } catch (e) { return ''; }
  }

  // Only libraries that take part in ratings, a match in a library whose ratings
  // are switched off would be written and then never shown anywhere.
  function nhImpFetchIndex() {
    const tok = nhSrToken();
    if (!tok) return Promise.reject(new Error('no token'));
    return nhGsLibs().then((libs) => {
      const use = (libs || []).filter((l) => nhRatingsLibOn(l.id));
      if (!use.length) return { idx: nhImpIndex([]), libs: [] };
      return Promise.all(use.map((l) => fetch('/api/libraries/' + l.id + '/items?limit=0', {
        headers: { Authorization: 'Bearer ' + tok }, credentials: 'include'
      }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => ({ lib: l, j: j }))))
        .then((res) => {
          const recs = [];
          res.forEach((pair) => {
            if (!pair.j || !Array.isArray(pair.j.results)) return;
            pair.j.results.forEach((it) => recs.push(nhImpRec(it, pair.lib.name)));
          });
          return { idx: nhImpIndex(recs), libs: use.map((l) => l.name), failed: res.filter((x) => !x.j).length };
        });
    });
  }

  // What the caller has already rated, so those rows can be held back instead of
  // silently overwritten. Read fresh rather than from the 60s cache: the whole
  // point is to be accurate about what is already there.
  function nhImpFetchMine() {
    const tok = nhSrToken(), me = nhImpMe();
    if (!tok || !me) return Promise.resolve({});
    return fetch('/_nh/api/ratings', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const out = {};
        const items = (j && j.items) || {};
        Object.keys(items).forEach((id) => {
          const mine = items[id] && items[id][me];
          if (mine && typeof mine.stars === 'number') out[id] = mine.stars;
        });
        return out;
      })
      .catch(() => ({}));
  }

  // --- write -------------------------------------------------------------------
  // Chunked by SERIALISED SIZE, not by row count: the nginx location caps the body
  // at 64k and njs cannot read a body nginx spooled to a temp file, so a hundred
  // long reviews must not be sent as one request. Each chunk is one store rewrite.
  const NH_IMP_CHUNK = 44000;
  function nhImpChunks(rows) {
    const out = [];
    let cur = [], size = 2;
    rows.forEach((row) => {
      const len = JSON.stringify(row).length + 1;
      if (cur.length && (size + len > NH_IMP_CHUNK || cur.length >= 200)) { out.push(cur); cur = []; size = 2; }
      cur.push(row); size += len;
    });
    if (cur.length) out.push(cur);
    return out;
  }

  function nhImpWrite(rows, onProgress) {
    const tok = nhSrToken();
    if (!tok) return Promise.reject(new Error('no token'));
    const chunks = nhImpChunks(rows);
    const res = { saved: 0, rejected: 0, failed: 0 };
    let done = 0;
    return chunks.reduce((chain, chunk) => chain.then(() => fetch('/_nh/api/ratings', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ items: chunk })
    }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (j && j.ok) { res.saved += j.saved || 0; res.rejected += j.rejected || 0; }
      else res.failed += chunk.length;
      done += chunk.length;
      if (onProgress) onProgress(done, rows.length);
    }).catch(() => {
      res.failed += chunk.length;
      done += chunk.length;
      if (onProgress) onProgress(done, rows.length);
    })), Promise.resolve()).then(() => res);
  }

  // Everything above is pure; expose it so the test rig can drive the matcher on
  // real exports without a browser session.
  window.__nhImp = {
    csv: nhImpCsv, parse: nhImpParse, index: nhImpIndex, rec: nhImpRec,
    match: nhImpMatch, plan: nhImpPlan, sim: nhImpSim, fold: nhImpFold,
    titleKeys: nhImpTitleKeys, surnames: nhImpSurnames, isbnKeys: nhImpIsbnKeys,
    to13: nhIsbnTo13, to10: nhIsbnTo10, chunks: nhImpChunks,
    fetchIndex: nhImpFetchIndex, fetchMine: nhImpFetchMine, write: nhImpWrite,
    open: nhImpOpen
  };

  // ===================== GOODREADS + STORYGRAPH EXPORT =====================
  // Goodreads closed its API and StoryGraph never had one, so nothing can be sent
  // there live. This makes the CSV their import pages take: rated and finished books,
  // in quarter stars (Goodreads has those since October 2026).
  // Goodreads finds a book by ISBN, or by the Audible ASIN in the same column; books
  // with neither are listed apart, because it would drop them without a word.
  // StoryGraph takes a copy of the Goodreads file (its own template, all 24 columns)
  // and the ISBN is optional there, so books without one go along but are listed apart.
  // What went into a file is remembered per user as short fingerprints of
  // book + stars + finish date (+ review), so a changed rating counts as new again.
  const NH_GR_CAP = 1200; // per site, 4 characters each: the server takes 16 KB of settings in all
  const NH_GR_TO = {
    gr: { name: 'Goodreads', mem: 'grDone', none: 'grNone', noneHint: 'grNoneHint', rev: 'grRev', saved: 'grSaved', open: 'grOpen',
      file: 'goodreads-import.csv', url: 'https://www.goodreads.com/review/import', find: 'https://www.goodreads.com/search?q=' },
    sg: { name: 'StoryGraph', mem: 'sgDone', none: 'sgNone', noneHint: 'sgNoneHint', rev: 'sgRev', saved: 'sgSaved', open: 'sgOpen',
      file: 'storygraph-import.csv', url: 'https://app.thestorygraph.com/import-goodreads', find: 'https://app.thestorygraph.com/browse?search_term=', loose: true }
  };
  const nhGr = { busy: false };

  function nhGrHash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h = (h ^ (h >>> 24)) & 0xffffff;
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    return A[h >> 18] + A[(h >> 12) & 63] + A[(h >> 6) & 63] + A[h & 63];
  }
  const nhGrLocalKey = (to) => (to.loose ? 'nh-sg-done-' : 'nh-gr-done-') + nhImpMe();
  function nhGrLoad(to) {
    const out = {};
    let local = '';
    try { local = localStorage.getItem(nhGrLocalKey(to)) || ''; } catch (e) {}
    [String(nhSettings[to.mem] || ''), local].forEach((s) => {
      for (let i = 0; i + 4 <= s.length; i += 4) out[s.slice(i, i + 4)] = 1;
    });
    return out;
  }
  function nhGrSave(to, list) {
    try { localStorage.setItem(nhGrLocalKey(to), list.join('')); } catch (e) {}
    nhSettings[to.mem] = list.slice(-NH_GR_CAP).join('');
    saveSettings();
  }

  // a number Goodreads can look up: a real ISBN (the check digit has to fit), else the ASIN
  function nhGrIdent(md) {
    const parts = (String(md.isbn || '') + ' ' + String(md.asin || '')).split(/[\s,;|]+/);
    for (let i = 0; i < parts.length; i++) {
      const v = parts[i].toUpperCase().replace(/^ISBN:?/, '').replace(/-/g, '');
      if (/^97[89][0-9]{10}$/.test(v)) {
        let sum = 0;
        for (let k = 0; k < 13; k++) sum += (+v[k]) * (k % 2 ? 3 : 1);
        if (sum % 10 === 0) return v;
      } else if (/^[0-9]{9}[0-9X]$/.test(v)) {
        const i13 = nhIsbnTo13(v);
        if (i13 && nhIsbnTo10(i13) === v) return i13;
      }
    }
    return nhImpAsin(md.asin);
  }
  const nhGrStars = (v) => (v > 0 ? Math.max(0.25, Math.min(5, Math.round(v * 4) / 4)) : 0);
  function nhGrDate(ts) {
    if (!ts) return '';
    const d = new Date(ts), p = (n) => (n < 10 ? '0' : '') + n;
    return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate());
  }
  const nhGrIsbn = (r) => (/^97[89][0-9]{10}$/.test(r.ident) ? r.ident : '');
  const nhGrMark = (r, rev) => nhGrHash([r.id, nhGrStars(r.stars), nhGrDate(r.read), rev && r.review ? r.review : ''].join('|'));

  function nhGrCollect() {
    const me = nhImpMe(), H = { headers: { Authorization: 'Bearer ' + nhSrToken() }, credentials: 'include' };
    // a failed read must stop the export: a half list would look like a whole one
    const get = (u) => fetch(u, H).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
    if (!me) return Promise.reject(new Error('no user'));
    return Promise.all([
      nhGsLibs().then((libs) => {
        if (!libs) throw new Error('no libraries');
        return Promise.all(libs.filter((l) => l.mt === 'book').map((l) => get('/api/libraries/' + l.id + '/items?limit=0').then((j) => ({ lib: l, items: j.results || [] }))));
      }),
      get('/_nh/api/ratings').then((j) => (j && j.items) || {}),
      get('/api/me'),
      get('/_nh/api/community').then((j) => (j && j.items) || {}).catch(() => ({}))
    ]).then((res) => {
      const read = {};
      (res[2].mediaProgress || []).forEach((p) => { if (p.isFinished && !p.episodeId) read[p.libraryItemId] = p.finishedAt || p.lastUpdate || 0; });
      const out = [], byKey = {};
      const norm = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      res[0].forEach((pack) => pack.items.forEach((it) => {
        const rt = res[1][it.id] && res[1][it.id][me];
        const stars = rt && typeof rt.stars === 'number' ? rt.stars : 0;
        if (!stars && !(it.id in read)) return;
        const md = (it.media && it.media.metadata) || {}, cm = res[3][it.id];
        const row = {
          id: it.id, libId: pack.lib.id, title: md.title || '', author: md.authorName || '', ident: nhGrIdent(md),
          year: md.publishedYear || '', publisher: md.publisher || '', stars: stars, ts: (rt && rt.ts) || 0,
          review: (rt && rt.review) || '', read: read[it.id] || 0, added: it.addedAt || 0,
          url: cm && /^https:\/\/www\.goodreads\.com\//.test(cm.url || '') ? cm.url : ''
        };
        // the same book in two libraries is one book on Goodreads
        const key = norm(md.title) ? [norm(md.title), norm(md.subtitle), norm(md.authorName)].join('|') : it.id;
        const old = byKey[key];
        if (!old) { byKey[key] = row; out.push(row); return; }
        if ((!old.ident && row.ident) || (!nhGrIsbn(old) && nhGrIsbn(row))) { old.ident = row.ident; old.id = row.id; old.libId = row.libId; }
        if (row.stars && (!old.stars || row.ts > old.ts)) { old.stars = row.stars; old.ts = row.ts; old.review = row.review; }
        old.read = Math.max(old.read, row.read);
        old.url = old.url || row.url;
      }));
      return out.sort((a, b) => a.title.localeCompare(b.title));
    });
  }

  function nhGrCsv(rows, withReviews) {
    const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const head = ['Title', 'Author', 'ISBN', 'My Rating', 'Average Rating', 'Publisher', 'Binding', 'Year Published', 'Original Publication Year', 'Date Read', 'Date Added', 'Bookshelves', 'My Review'];
    return [head.join(',')].concat(rows.map((r) => [
      r.title, r.author.split(', ')[0], r.ident, nhGrStars(r.stars) || '', '', r.publisher, 'Audiobook', r.year, '', nhGrDate(r.read), '', 'read',
      withReviews ? r.review.replace(/</g, '&lt;').replace(/\r?\n/g, '<br/>') : ''
    ].map(cell).join(','))).join('\r\n') + '\r\n';
  }
  // StoryGraph's own template: these headings, in this order. Title, Author, My Rating,
  // Date Added, Exclusive Shelf and Read Count must never be empty.
  function nhSgCsv(rows, withReviews) {
    const cell = (v) => { const s = String(v == null ? '' : v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const head = 'Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies';
    return [head].concat(rows.map((r) => {
      const who = r.author.split(', ');
      return ['', r.title, who[0] || 'Unknown', '', who.slice(1).join(', '), '', nhGrIsbn(r), nhGrStars(r.stars), '', r.publisher, 'Audiobook', '', r.year, '',
        nhGrDate(r.read), nhGrDate(r.added || r.read || Date.now()), '', '', 'read',
        withReviews ? r.review.replace(/</g, '&lt;').replace(/\r?\n/g, '<br/>') : '', '', '', 1, 0].map(cell).join(',');
    })).join('\r\n') + '\r\n';
  }
  function nhGrDownload(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function nhGrStart(site, onlyNew, status) {
    if (nhGr.busy) return;
    nhGr.busy = true;
    status.textContent = nhImpT()('impMatching');
    nhGrCollect()
      .then((rows) => { status.textContent = ''; nhGrOpen(NH_GR_TO[site], rows, onlyNew); })
      .catch(() => { status.textContent = nhImpT()('impErrLoad'); })
      .then(() => { nhGr.busy = false; });
  }

  function nhGrOpen(to, rows, onlyNew) {
    nhImpClose();
    const t = nhImpT(), done = nhGrLoad(to), state = { unrated: true, reviews: false }, picked = {};
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const btn = (cls, txt, fn) => { const b = el('button', cls, txt); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const link = (cls, txt, href) => { const a = el('a', cls, txt); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
    const overlay = el('div', 'nh-gr');
    overlay.id = 'nh-imp-modal';
    const bg = el('div', 'nh-imp-bg'), box = el('div', 'nh-imp-box');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', to.name);
    const onKey = (e) => {
      if (!overlay.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    };
    const close = () => { document.removeEventListener('keydown', onKey, true); nhImpClose(); };
    document.addEventListener('keydown', onKey, true);
    bg.addEventListener('click', close);
    const head = el('div', 'nh-imp-head');
    head.appendChild(el('span', 'nh-imp-h', to.name));
    const x = btn('nh-imp-x', '×', close);
    x.setAttribute('aria-label', t('impCancel'));
    head.appendChild(x);
    const tiles = el('div', 'nh-imp-tiles'), opts = el('div', 'nh-imp-opts'), body = el('div', 'nh-imp-body');
    const foot = el('div', 'nh-imp-foot'), note = el('div', 'nh-gr-note'), acts = el('div', 'nh-imp-acts');
    const cancel = btn('nh-imp-cancel', t('impCancel'), close), go = btn('nh-imp-go', '', save);
    acts.appendChild(cancel); acts.appendChild(go);
    foot.appendChild(note); foot.appendChild(acts);
    [head, tiles, opts, body, foot].forEach((n) => box.appendChild(n));
    overlay.appendChild(bg); overlay.appendChild(box);

    const itemUrl = (r) => (window.NH3 ? NH3.base + '/library/' + r.libId + '/item/' + r.id : getBaseNH() + '/item/' + r.id);
    const option = (label, on, fn) => {
      const w = el('label', 'nh-imp-opt'), c = el('input');
      c.type = 'checkbox'; c.checked = on;
      c.addEventListener('change', () => { fn(c.checked); render(); });
      w.appendChild(c); w.appendChild(el('span', '', label));
      opts.appendChild(w);
    };
    if (rows.some((r) => !r.stars)) option(t('grUnrated'), true, (v) => { state.unrated = v; });
    if (rows.some((r) => r.review)) option(t(to.rev), false, (v) => { state.reviews = v; });

    let groups;
    const isOn = (r) => (r.id in picked ? picked[r.id] : !onlyNew || groups.old.indexOf(r) < 0);
    const chosen = () => groups.fresh.concat(to.loose ? groups.none : [], groups.old).filter(isOn);
    function count() {
      const n = chosen().length;
      go.textContent = nhImpFmt(t('grGo'), [n]);
      go.disabled = !n;
    }
    function names(r) {
      const s = el('span', 'nh-imp-src'), b = el('b');
      b.appendChild(link('', r.title, itemUrl(r)));
      s.appendChild(b); s.appendChild(el('i', '', r.author));
      return s;
    }
    function section(key, list, hint, side, row) {
      if (!list.length) return;
      const sec = el('section', 'nh-imp-sec'), h = el('h3');
      sec.dataset.group = key;
      h.appendChild(el('span', '', t(key) + ' (' + list.length + ')'));
      if (side) h.appendChild(side);
      sec.appendChild(h);
      if (hint) sec.appendChild(el('p', 'nh-imp-hint', hint));
      list.forEach((r) => sec.appendChild(row(r)));
      body.appendChild(sec);
    }
    const findLink = (r) => link('nh-gr-find', to.name + ' ↗', (!to.loose && r.url) || to.find + encodeURIComponent((r.title + ' ' + r.author.split(', ')[0]).trim()));
    function pickRow(r) {
      const row = el('div', 'nh-imp-row'), w = el('label', 'nh-imp-cbw'), c = el('input', 'nh-imp-cb');
      c.type = 'checkbox'; c.checked = isOn(r);
      c.setAttribute('aria-label', r.title);
      c.addEventListener('change', () => { picked[r.id] = c.checked; count(); });
      w.appendChild(c); row.appendChild(w);
      const st = el('span', 'nh-imp-stars' + (r.stars ? '' : ' nh-gr-nostar'));
      if (r.stars) st.textContent = nhImpStars(nhGrStars(r.stars));
      row.appendChild(st);
      row.appendChild(names(r));
      row.appendChild(el('span', 'nh-gr-date', nhGrDate(r.read).replace(/\//g, '-')));
      if (to.loose && !nhGrIsbn(r)) row.appendChild(findLink(r));
      else row.appendChild(el('span', 'nh-imp-why', nhGrIsbn(r) ? 'ISBN' : 'ASIN'));
      return row;
    }
    function noneRow(r) {
      const row = el('div', 'nh-imp-row');
      row.appendChild(el('span', 'nh-imp-stars' + (r.stars ? '' : ' nh-gr-nostar'), r.stars ? nhImpStars(r.stars) : ''));
      row.appendChild(names(r));
      row.appendChild(findLink(r));
      return row;
    }
    const allBtn = (list) => btn('nh-imp-all', t('impAll'), () => {
      const want = list.some((r) => !isOn(r));
      list.forEach((r) => { picked[r.id] = want; });
      render();
    });
    function render() {
      const show = rows.filter((r) => r.stars || state.unrated), top = body.scrollTop;
      groups = { fresh: [], old: [], none: [] };
      show.forEach((r) => {
        const old = done[nhGrMark(r, state.reviews)];
        if (to.loose) (old ? groups.old : nhGrIsbn(r) ? groups.fresh : groups.none).push(r);
        else (!r.ident ? groups.none : old ? groups.old : groups.fresh).push(r);
      });
      tiles.textContent = '';
      [['fresh', 'grReady', ' nh-imp-ok'], ['none', to.none, ' nh-imp-warn'], ['old', 'grDone', '']].forEach((d) => {
        const c = el('div', 'nh-imp-tile' + d[2]);
        c.appendChild(el('div', 'nh-imp-tn', groups[d[0]].length)); c.appendChild(el('div', 'nh-imp-tl', t(d[1])));
        tiles.appendChild(c);
      });
      body.textContent = '';
      section('grReady', groups.fresh, '', allBtn(groups.fresh), pickRow);
      if (to.loose) section(to.none, groups.none, t(to.noneHint), allBtn(groups.none), pickRow);
      else section(to.none, groups.none, t(to.noneHint), btn('nh-imp-all nh-gr-list', t('grList'), () => nhGrDownload('goodreads-no-isbn.csv', nhGrCsv(groups.none, state.reviews))), noneRow);
      section('grDone', groups.old, '', allBtn(groups.old), pickRow);
      body.scrollTop = top;
      count();
    }
    function save() {
      const list = chosen();
      if (!list.length) return;
      nhGrDownload(to.file, (to.loose ? nhSgCsv : nhGrCsv)(list, state.reviews));
      // keep the marks that still fit a book, drop the ones a newer rating replaced
      const keep = {};
      rows.forEach((r) => [false, true].forEach((v) => { const m = nhGrMark(r, v); if (done[m]) keep[m] = 1; }));
      list.forEach((r) => { const m = nhGrMark(r, state.reviews); delete keep[m]; keep[m] = 1; });
      nhGrSave(to, Object.keys(keep));
      note.textContent = nhImpFmt(t(to.saved), [list.length]);
      cancel.textContent = t('impCloseBtn');
      go.replaceWith(link('nh-imp-go', t(to.open), to.url));
      box.classList.add('nh-gr-saved');
    }
    render();
    document.body.appendChild(overlay);
    nhModalLock();
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
  }

  // --- the review dialog -------------------------------------------------------
  // A dry run is the whole feature: fuzzy matching against someone's library WILL
  // get things wrong, so every row is shown with the reason it matched before
  // anything is written, and the questionable ones carry a picker over the runners-up.
  function nhImpT() {
    const T = nhGsT();
    return (k) => T[k] || PANEL_T.en[k] || k;
  }
  // The dialog shows what is in the FILE and what will be written, at the store's
  // own quarter precision, deliberately NOT through nhStarText(), which snaps to
  // the reader's display-granularity setting. On the default half-star setting that
  // printed an imported 4.25 as "4.5" next to a row that was about to save 4.25.
  const nhImpStars = (v) => String(Number((+v || 0).toFixed(2)));

  // "%d rows, %d rated" style filling, positional, in order, no library needed.
  function nhImpFmt(s, args) {
    let i = 0;
    return String(s == null ? '' : s).replace(/%[sd]/g, () => {
      const v = args[i++];
      return v === undefined ? '' : String(v);
    });
  }

  function nhImpClose() {
    const m = document.getElementById('nh-imp-modal');
    if (m) m.remove();
    nhModalLock();
  }

  function nhImpOpen(parsed, idx, mine, libs) {
    nhImpClose();
    const t = nhImpT();
    const groups = nhImpPlan(parsed, idx, mine);
    const all = groups.auto.concat(groups.check, groups.already);
    const anyReview = parsed.items.some((r) => r.review);

    const overlay = document.createElement('div');
    overlay.id = 'nh-imp-modal';
    overlay.innerHTML =
      '<div class="nh-imp-bg"></div>' +
      '<div class="nh-imp-box" role="dialog" aria-modal="true">' +
        '<div class="nh-imp-head">' +
          '<span class="nh-imp-h">' + t('impTitle') + '</span>' +
          '<button type="button" class="nh-imp-x" aria-label="' + t('impCancel') + '">×</button>' +
        '</div>' +
        '<div class="nh-imp-sub"></div>' +
        '<div class="nh-imp-tiles"></div>' +
        '<div class="nh-imp-opts"></div>' +
        '<div class="nh-imp-body"></div>' +
        '<div class="nh-imp-foot">' +
          '<div class="nh-imp-prog"><div class="nh-imp-bar"></div><span class="nh-imp-pt"></span></div>' +
          '<div class="nh-imp-acts">' +
            '<button type="button" class="nh-imp-cancel">' + t('impCancel') + '</button>' +
            '<button type="button" class="nh-imp-go"></button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    nhModalLock();

    const box = overlay.querySelector('.nh-imp-box');
    const sub = overlay.querySelector('.nh-imp-sub');
    const tiles = overlay.querySelector('.nh-imp-tiles');
    const opts = overlay.querySelector('.nh-imp-opts');
    const body = overlay.querySelector('.nh-imp-body');
    const go = overlay.querySelector('.nh-imp-go');
    const foot = overlay.querySelector('.nh-imp-foot');

    sub.textContent = nhImpFmt(t('impFrom'), [parsed.src === 'goodreads' ? 'Goodreads' : parsed.src === 'hardcover' ? 'Hardcover' : 'StoryGraph', parsed.total, parsed.items.length]);
    if (libs && libs.length) {
      const l = document.createElement('div');
      l.className = 'nh-imp-libs';
      l.textContent = nhImpFmt(t('impLibs'), [libs.join(', ')]);
      sub.appendChild(l);
    }

    const tile = (n, lab, cls) => {
      const d = document.createElement('div');
      d.className = 'nh-imp-tile' + (cls ? ' ' + cls : '');
      d.innerHTML = '<div class="nh-imp-tn">' + n + '</div><div class="nh-imp-tl"></div>';
      d.querySelector('.nh-imp-tl').textContent = lab;
      return d;
    };
    tiles.appendChild(tile(groups.auto.length, t('impMatched'), 'nh-imp-ok'));
    tiles.appendChild(tile(groups.check.length, t('impCheck'), 'nh-imp-warn'));
    tiles.appendChild(tile(groups.already.length, t('impAlready')));
    tiles.appendChild(tile(groups.none.length, t('impNone')));

    // options
    const optRow = (label, on, cb) => {
      const w = document.createElement('label');
      w.className = 'nh-imp-opt';
      const cb2 = document.createElement('input');
      cb2.type = 'checkbox'; cb2.checked = !!on;
      const sp = document.createElement('span');
      sp.textContent = label;
      w.appendChild(cb2); w.appendChild(sp);
      cb2.addEventListener('change', () => cb(cb2.checked));
      return w;
    };
    const state = { reviews: anyReview, over: false };
    if (anyReview) {
      opts.appendChild(optRow(nhImpFmt(t('impReviews'), [parsed.items.filter((r) => r.review).length]), true, (v) => { state.reviews = v; refresh(); }));
    }
    if (groups.already.length) {
      opts.appendChild(optRow(t('impOver'), false, (v) => {
        state.over = v;
        groups.already.forEach((m) => { m.sel = v && !m.dup; });
        render();
        refresh();
      }));
    }

    // rows
    const howLabel = (m) => {
      if (m.dup) return t('impDup');
      const c = m.cands.find((x) => x.rec.id === m.chosen) || m.pick;
      const h = c ? c.how : '';
      if (!c) return '';
      if (h === 'isbn') return 'ISBN';
      if (h === 'asin') return 'ASIN';
      if (h === 'title') return t('impByTitle');
      return Math.round((c.score || 0) * 100) + '%';
    };
    // Two candidates can be the SAME book in two libraries, the sandbox has Pride
    // and Prejudice twice, and then a title-and-author label reads identically for
    // both, which makes the picker useless. The library name is what tells them apart.
    const candLabel = (c) => c.rec.title + (c.rec.author ? ' · ' + c.rec.author : '')
      + (libs && libs.length > 1 && c.rec.libName ? ' · ' + c.rec.libName : '')
      + '  (' + (c.how === 'isbn' || c.how === 'asin' ? c.how.toUpperCase() : Math.round(c.score * 100) + '%') + ')';

    const mkRow = (m, group) => {
      const row = document.createElement('div');
      row.className = 'nh-imp-row' + (m.dup ? ' nh-imp-isdup' : '');
      row.dataset.n = String(m.row.n);
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'nh-imp-cb';
      cb.checked = !!m.sel;
      // an already-rated row with the SAME value has nothing to offer; one with
      // a DIFFERENT value stays checkable = "change mine to the imported one"
      cb.disabled = !m.chosen || (group === 'already' && m.mine === m.row.stars);
      cb.addEventListener('change', () => { m.sel = cb.checked; refresh(); });
      // A 17px checkbox is not a thumb-sized target; the label around it is what
      // gets the 34px hit area on a touchscreen (a wrapping label toggles natively).
      const cbw = document.createElement('label');
      cbw.className = 'nh-imp-cbw';
      cbw.appendChild(cb);
      row.appendChild(cbw);

      const stars = document.createElement('span');
      stars.className = 'nh-imp-stars';
      stars.textContent = nhImpStars(m.row.stars);
      row.appendChild(stars);

      const src = document.createElement('span');
      src.className = 'nh-imp-src';
      src.innerHTML = '<b></b><i></i>';
      src.querySelector('b').textContent = m.row.title;
      src.querySelector('i').textContent = m.row.authors || '';
      row.appendChild(src);

      const arrow = document.createElement('span');
      arrow.className = 'nh-imp-arrow';
      arrow.textContent = '→';
      row.appendChild(arrow);

      const why = document.createElement('span');
      why.className = 'nh-imp-why' + (m.dup ? ' nh-imp-whydup' : '');

      // The questionable rows get a picker over the runners-up, plus an explicit
      // "skip", leaving a wrong match selectable but unchecked is worse UX than
      // letting the reader correct it here. The picker IS the destination on those
      // rows: printing the chosen book beside it said the same thing twice and left
      // the row cramped on a phone.
      if (group === 'check' && m.cands.length) {
        const sel = document.createElement('select');
        sel.className = 'nh-imp-pick';
        m.cands.forEach((c) => {
          const o = document.createElement('option');
          o.value = c.rec.id;
          o.textContent = candLabel(c);
          sel.appendChild(o);
        });
        const skip = document.createElement('option');
        skip.value = ''; skip.textContent = t('impSkip');
        sel.appendChild(skip);
        sel.value = m.chosen || '';
        sel.addEventListener('change', () => {
          m.chosen = sel.value;
          if (!m.chosen) { m.sel = false; cb.checked = false; }
          cb.disabled = !m.chosen;
          why.textContent = howLabel(m);
          refresh();
        });
        row.appendChild(sel);
        nhSelectify(sel, true);
      } else {
        const dst = document.createElement('span');
        dst.className = 'nh-imp-dst';
        const rec = (m.cands.find((c) => c.rec.id === m.chosen) || m.pick || {}).rec;
        if (rec) {
          const b = document.createElement('b');
          b.textContent = rec.title;
          const i2 = document.createElement('i');
          i2.textContent = rec.author || '';
          dst.appendChild(b); dst.appendChild(i2);
          if (libs && libs.length > 1 && rec.libName) {
            const chip = document.createElement('em');
            chip.className = 'nh-imp-lib';
            chip.textContent = rec.libName;
            dst.appendChild(chip);
          }
        }
        row.appendChild(dst);
      }

      why.textContent = howLabel(m);
      row.appendChild(why);

      if (group === 'already' && typeof m.mine === 'number') {
        const cur = document.createElement('span');
        cur.className = 'nh-imp-mine';
        cur.textContent = nhImpFmt(t('impYours'), [nhImpStars(m.mine)]);
        row.appendChild(cur);
      }

      return row;
    };

    const section = (key, list, group, hint) => {
      if (!list.length) return;
      const sec = document.createElement('section');
      sec.className = 'nh-imp-sec';
      sec.dataset.group = group;
      const h = document.createElement('h3');
      h.innerHTML = '<span></span>';
      h.querySelector('span').textContent = t(key) + ' (' + list.length + ')';
      if (group !== 'none') {
        const tog = document.createElement('button');
        tog.type = 'button';
        tog.className = 'nh-imp-all';
        tog.textContent = t('impAll');
        tog.addEventListener('click', () => {
          const want = list.some((m) => !m.sel && m.chosen);
          list.forEach((m) => {
            if (m.chosen && !m.dup && !(group === 'already' && m.mine === m.row.stars)) m.sel = want;
          });
          render();
          refresh();
        });
        h.appendChild(tog);
      }
      sec.appendChild(h);
      if (hint) {
        const p = document.createElement('p');
        p.className = 'nh-imp-hint';
        p.textContent = hint;
        sec.appendChild(p);
      }
      if (group === 'none') {
        const ul = document.createElement('div');
        ul.className = 'nh-imp-nolist';
        list.forEach((m) => {
          const d = document.createElement('div');
          d.textContent = m.row.title + (m.row.authors ? ' · ' + m.row.authors : '');
          ul.appendChild(d);
        });
        sec.appendChild(ul);
      } else {
        list.forEach((m) => sec.appendChild(mkRow(m, group)));
      }
      body.appendChild(sec);
    };

    function render() {
      body.textContent = '';
      section('impCheck', groups.check, 'check', t('impCheckHint'));
      section('impMatched', groups.auto, 'auto');
      section('impAlready', groups.already, 'already', t('impAlreadyHint'));
      section('impNone', groups.none, 'none', t('impNoneHint'));
    }

    function chosenRows() {
      const out = [], taken = {};
      all.forEach((m) => {
        if (!m.sel || !m.chosen || taken[m.chosen]) return;
        taken[m.chosen] = 1;
        const row = { itemId: m.chosen, stars: m.row.stars };
        if (state.reviews && m.row.review) row.review = m.row.review;
        if (m.row.read) row.read = true; // for the finished-marking offer; the store POST ignores it
        out.push(row);
      });
      return out;
    }

    function refresh() {
      const n = chosenRows().length;
      go.textContent = nhImpFmt(t('impGo'), [n]);
      go.disabled = !n;
    }

    render();
    refresh();

    // The Escape listener is on `document`, so it has to come off on EVERY close path
    // (the ✕ and the scrim included) or each opened dialog leaves one behind.
    const esc = (e) => {
      if (e.key !== 'Escape' || !document.getElementById('nh-imp-modal')) return;
      // a themed dropdown inside the dialog owns Escape first
      if (document.querySelector('.nh-sel.nh-open')) return;
      e.stopPropagation();
      close();
    };
    const close = () => {
      document.removeEventListener('keydown', esc, true);
      nhImpClose();
    };
    overlay.querySelector('.nh-imp-x').addEventListener('click', close);
    overlay.querySelector('.nh-imp-cancel').addEventListener('click', close);
    overlay.querySelector('.nh-imp-bg').addEventListener('click', close);
    document.addEventListener('keydown', esc, true);
    overlay.__nhClose = close;

    go.addEventListener('click', () => {
      // After the run this same button becomes "Close" (nhImpDone rebinds it), and an
      // `onclick` assignment does NOT replace a listener added with addEventListener,       // so without this guard clicking Close would re-import everything first.
      if (overlay.dataset.nhDone) return;
      const rows = chosenRows();
      if (!rows.length) return;
      box.classList.add('nh-imp-busy');
      go.disabled = true;
      const bar = overlay.querySelector('.nh-imp-bar');
      const pt = overlay.querySelector('.nh-imp-pt');
      foot.classList.add('nh-imp-working');
      pt.textContent = nhImpFmt(t('impWorking'), [0, rows.length]);
      nhImpWrite(rows, (done, total) => {
        bar.style.width = Math.round((done / total) * 100) + '%';
        pt.textContent = nhImpFmt(t('impWorking'), [done, total]);
      }).then((res) => {
        // Every browse surface caches the store for 60s and card badges cache their
        // own rendered value; both have to be dropped or nothing shows until reload.
        nhRs.items = null; nhRs.at = 0; nhRs.tries = 0;
        document.querySelectorAll('.nh-cr').forEach((b) => { delete b.dataset.nhCrSig; });
        nhLf.viewSig = '';
        nhImpDone(res, rows);
      });
    });

    return overlay;
  }

  // The result replaces the dialog's body: a list of rows the user has already
  // approved is not information any more, and a bare toast would hide a failure.
  function nhImpDone(res, rows) {
    const t = nhImpT();
    const overlay = document.getElementById('nh-imp-modal');
    if (!overlay) return;
    overlay.dataset.nhDone = '1';          // the import handler must not fire again
    const box = overlay.querySelector('.nh-imp-box');
    box.classList.remove('nh-imp-busy');
    overlay.querySelector('.nh-imp-sub').textContent = '';
    overlay.querySelector('.nh-imp-tiles').textContent = '';
    overlay.querySelector('.nh-imp-opts').textContent = '';
    const body = overlay.querySelector('.nh-imp-body');
    body.textContent = '';
    const p = document.createElement('p');
    p.className = 'nh-imp-result';
    p.textContent = nhImpFmt(t('impDone'), [res.saved]);
    body.appendChild(p);
    const lost = (res.failed || 0) + (res.rejected || 0);
    if (lost) {
      const w = document.createElement('p');
      w.className = 'nh-imp-result nh-imp-bad';
      w.textContent = nhImpFmt(t('impFail'), [lost]);
      body.appendChild(w);
    }
    // Finished-marking (Pawel): the rows the source marks as read can become
    // finished on THIS server too, one PATCH each, offered - never assumed.
    const finIds = (rows || []).filter((r) => r.read).map((r) => r.itemId);
    if (finIds.length) {
      const q = document.createElement('p');
      q.className = 'nh-imp-result';
      q.style.marginTop = '14px';
      q.textContent = nhImpFmt(t('impMarkQ'), [finIds.length]);
      body.appendChild(q);
      const mk = document.createElement('button');
      mk.type = 'button';
      mk.className = 'nh-imp-btn';
      mk.textContent = (nhGsT().ysMarkDone || PANEL_T.en.ysMarkDone);
      body.appendChild(mk);
      const st = document.createElement('p');
      st.className = 'nh-imp-result';
      body.appendChild(st);
      mk.addEventListener('click', async () => {
        if (mk.disabled) return;
        mk.disabled = true;
        const tok = nhSrToken();
        let done = 0;
        for (const id of finIds) {
          st.textContent = done + ' / ' + finIds.length;
          try {
            const r2 = await fetch('/api/me/progress/' + id, {
              method: 'PATCH',
              headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
              body: JSON.stringify({ isFinished: true }),
            });
            if (r2.ok) done++;
          } catch (e) {}
        }
        st.textContent = nhImpFmt(t('impMarkDone'), [done]);
      });
    }
    overlay.querySelector('.nh-imp-foot').classList.remove('nh-imp-working');
    const go = overlay.querySelector('.nh-imp-go');
    go.textContent = t('impCloseBtn');
    go.disabled = false;
    // the dialog's own close, so the document-level Escape listener comes off too
    go.onclick = overlay.__nhClose || nhImpClose;
    overlay.querySelector('.nh-imp-cancel').style.display = 'none';
  }

  // --- the panel card ----------------------------------------------------------
  function nhImpMountCard(host) {
    if (!host || host.dataset.nhImp) return;
    host.dataset.nhImp = '1';
    const t = nhImpT();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nh-imp-btn';
    btn.textContent = t('impBtn');
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.csv,text/csv';
    file.className = 'nh-imp-file';
    const note = document.createElement('div');
    note.className = 'nh-imp-note';
    host.appendChild(btn);
    host.appendChild(file);
    host.appendChild(note);

    const say = (msg, bad) => {
      note.textContent = msg || '';
      note.classList.toggle('nh-imp-bad', !!bad);
    };

    btn.addEventListener('click', () => { file.value = ''; file.click(); });
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      say(t('impReading'));
      const fr = new FileReader();
      fr.onerror = () => say(t('impErrRead'), true);
      fr.onload = () => {
        let parsed;
        try { parsed = nhImpParse(fr.result); } catch (e) { parsed = { error: 'unknown' }; }
        if (parsed.error) {
          say(t(parsed.error === 'norated' ? 'impErrNoRated' : (parsed.error === 'empty' ? 'impErrEmpty' : 'impErrUnknown')), true);
          return;
        }
        say(t('impMatching'));
        Promise.all([nhImpFetchIndex(), nhImpFetchMine()]).then((out) => {
          const built = out[0];
          if (!built.libs.length) { say(t('impErrNoLibs'), true); return; }
          say('');
          nhImpOpen(parsed, built.idx, out[1], built.libs);
        }).catch(() => say(t('impErrLoad'), true));
      };
      fr.readAsText(f, 'utf-8');
    });
  }

  // ===================== STAR-FILL GEOMETRY (shared) =====================
  // Every star widget is two text layers ('★★★★★' grey + amber) with the amber
  // one clipped by width. Clipping at value/5 of the ROW lands mid-BOX of the
  // fractional glyph, but the ★ ink sits left of its box middle (side bearings,
  // plus trailing letter-spacing, which Chrome counts into the row and Firefox
  // does not) so a half star read visibly past its middle (Pawel's screenshot).
  // This clips at the fractional glyph's INK instead: char boxes via Range
  // (engine truth in both browsers), ink span via canvas, cached per font|size.
  // Exposed as window.__nhStarFill for book-details.js (loaded after this file).
  const nhStarInkCache = {};
  function nhStarInkFor(cs) {
    const key = cs.fontFamily + '|' + cs.fontSize + '|' + cs.fontWeight;
    let m = nhStarInkCache[key];
    if (m) return m;
    try {
      const px = Math.max(12, Math.min(96, parseFloat(cs.fontSize) || 16));
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(px * 3); cv.height = Math.ceil(px * 2);
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.font = (cs.fontStyle || 'normal') + ' ' + (cs.fontWeight || '400') + ' ' + px + 'px ' + (cs.fontFamily || 'sans-serif');
      ctx.textBaseline = 'top';
      const x0 = Math.ceil(px / 2);
      ctx.fillText('★', x0, Math.ceil(px / 4));
      const adv = ctx.measureText('★').width;
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let minX = -1, maxX = -1;
      for (let x = 0; x < cv.width; x++) {
        for (let y = 0; y < cv.height; y++) {
          if (d[(y * cv.width + x) * 4 + 3] > 16) { if (minX < 0) minX = x; maxX = x; break; }
        }
      }
      m = (adv > 0 && minX >= 0) ? { adv: adv / px, l: (minX - x0) / adv, w: (maxX + 1 - minX) / adv } : null;
    } catch (e) { m = null; }
    nhStarInkCache[key] = m || { adv: 1, l: 0, w: 1 }; // degenerate → same as naive
    return nhStarInkCache[key];
  }

  // Rating precision (github #1). Half stars used to be hardcoded into every
  // picker; whole stars and StoryGraph-style quarter stars are now both offered.
  // The step governs what a new rating can BE and how any value is DRAWN, so a
  // reader on whole stars never sees a partly-lit glyph.
  function nhStarStep() {
    const s = parseFloat(nhSettings.starStep);
    return (s === 1 || s === 0.5 || s === 0.25) ? s : 0.5;
  }
  function nhStarSnap(v) {
    const st = nhStarStep();
    return Math.round(Math.max(0, Math.min(5, +v || 0)) / st) * st;
  }
  // Number shown beside the stars. Whole/half steps never need more than one
  // decimal; quarters do, and trailing zeros are dropped either way (4.25, 4.5, 4).
  function nhStarText(v) {
    const s = nhStarSnap(v);
    return String(Number(s.toFixed(nhStarStep() === 0.25 ? 2 : 1)));
  }
  window.__nhStarStep = nhStarStep;
  window.__nhStarSnap = nhStarSnap;
  window.__nhStarText = nhStarText;

  function nhStarFill(starsEl, fillEl, v) {
    // One choke point for every star widget in the theme, including the book
    // page's (it calls this through window.__nhStarFill), snapping here is what
    // makes the precision setting reach all of them.
    v = nhStarSnap(v);
    const n = Math.floor(v), f = v - n;
    if (!f) { fillEl.style.width = (n / 5 * 100) + '%'; return; }
    let done = false;
    try {
      const base = starsEl.firstElementChild;
      const tn = base && base.firstChild;
      if (tn && tn.nodeType === 3 && tn.textContent.length >= n + 1) {
        const sr = starsEl.getBoundingClientRect();
        if (sr.width > 0) {
          const rg = document.createRange();
          rg.setStart(tn, n); rg.setEnd(tn, n + 1);
          const b = rg.getBoundingClientRect();
          if (b.width > 0) {
            const cs = getComputedStyle(base);
            const ink = nhStarInkFor(cs);
            const advPx = ink.adv * (parseFloat(cs.fontSize) || 16);
            const clip = (b.left - sr.left) + (ink.l + f * ink.w) * advPx;
            fillEl.style.width = Math.max(0, clip).toFixed(1) + 'px';
            fillEl.__nhSfN = 0;
            done = true;
          }
        }
      }
    } catch (e) {}
    if (!done) {
      // Detached or hidden right now (badges are built before being appended):
      // naive % as a stopgap, then a few frame-delayed retries once measurable.
      fillEl.style.width = (v / 5 * 100) + '%';
      const tries = fillEl.__nhSfN = (fillEl.__nhSfN || 0) + 1;
      if (tries <= 4) requestAnimationFrame(() => nhStarFill(starsEl, fillEl, v));
    }
  }
  window.__nhStarFill = nhStarFill;

  // Small reusable stars element. Default: "★★★★☆ (3)" (stars + review count,
  // used in search rows). noCount: "4.5 ★★★★☆" (avg number + stars, the card
  // badge form, user request).
  function nhCrStarsEl(r, cls, noCount) {
    const wrap = document.createElement('span');
    wrap.className = 'nh-cr-wrap' + (cls ? ' ' + cls : '');
    if (noCount) {
      const num = document.createElement('span');
      num.className = 'nh-cr-num';
      num.textContent = nhStarText(r.avg);
      wrap.appendChild(num);
    }
    const stars = document.createElement('span');
    stars.className = 'nh-rt-stars nh-cr-stars';
    const base = document.createElement('span');
    base.textContent = '★★★★★';
    const fill = document.createElement('span');
    fill.className = 'nh-rt-fill';
    fill.textContent = '★★★★★';
    stars.appendChild(base);
    stars.appendChild(fill);
    nhStarFill(stars, fill, r.avg);
    wrap.appendChild(stars);
    if (!noCount) {
      const n = document.createElement('span');
      n.className = 'nh-cr-n';
      n.textContent = '(' + r.n + ')';
      wrap.appendChild(n);
    }
    return wrap;
  }

  // Tick decorator: star badge over every rated book cover (library grid, home
  // shelves, series page, search results page). Cards are VIRTUAL, ABS recycles
  // the same book-card-<n> element for different books while scrolling, so the
  // badge is re-validated against the card vm's CURRENT item id each tick.
  // Paints (or clears) the caption badge for one card. `host` is the caption box
  // ABS already renders -- the badge is absolutely positioned inside it, so the
  // card keeps the height Vue computed for it. `anchor` is the truncating text
  // line the badge shares; it gets a measured padding-right so the two never
  // overlap. A fixed reserve cannot work: the badge scales with the cover-size
  // control, so its width is only knowable after it is in the DOM.
  function nhCrPaint(host, anchor, r, sig) {
    let badge = host.querySelector('.nh-cr');
    if (!r) {
      if (badge) badge.remove();
      if (anchor && anchor.style.paddingRight) anchor.style.paddingRight = '';
      return;
    }
    if (badge && badge.dataset.nhCrSig === sig) return;
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'nh-cr';
      host.appendChild(badge);
    }
    badge.dataset.nhCrSig = sig;
    badge.textContent = '';
    badge.appendChild(nhCrStarsEl(r, '', true));
    badge.title = nhStarText(r.avg) + ' / 5 (' + r.n + ')';
    if (anchor) {
      // Only on a signature change, so this forced measure runs about as often
      // as a card is recycled -- not every tick.
      const w = Math.ceil(badge.getBoundingClientRect().width);
      if (w > 0) anchor.style.paddingRight = (w + 8) + 'px';
      // The badge is bottom-anchored in CSS, which is only the author line while
      // the caption has two lines. ABS adds a THIRD line ("Finished <date>",
      // "Added <date>") whenever the shelf is sorted by a field the card does
      // not otherwise show, and the badge then sat on top of that text. Pin it
      // to the band the anchor line actually occupies. Measured against the host
      // rather than offsetTop so it does not depend on the offsetParent chain.
      const hr = host.getBoundingClientRect();
      const ar = anchor.getBoundingClientRect();
      if (hr.height > 0 && ar.height > 0) {
        badge.style.top = (ar.top - hr.top) + 'px';
        badge.style.height = ar.height + 'px';
        badge.style.bottom = 'auto';
      }
    }
  }

  function nhCardRatings() {
    const on = nhSettings.showRatings !== false && nhSettings.showCardRatings !== false
      && nhRatingsLibOn(nhCurLibId());
    if (!on) {
      document.querySelectorAll('.nh-cr').forEach((b) => b.remove());
      document.querySelectorAll('[cy-id="line2"][style*="padding-right"], [cy-id="detailBottomDisplayTitle"][style*="padding-right"]')
        .forEach((el) => { el.style.paddingRight = ''; });
      return;
    }
    if (!nhRsItems()) return;
    // series cards: derived rating = mean of the member books' averages (same
    // math as the series header/A8 filter), on the caption's title line
    document.querySelectorAll('[id^="series-card-"]').forEach((card) => {
      const host = card.querySelector('[cy-id="detailBottomText"]');
      if (!host) return;
      let s = null;
      try { s = card.__vue__ && card.__vue__.series; } catch (e) {}
      let sum = 0, n = 0;
      if (s && Array.isArray(s.books)) s.books.forEach((bk) => { const r2 = nhRsAvg(bk.id); if (r2) { sum += r2.avg; n++; } });
      const r = n ? { avg: sum / n, n: n } : null;
      nhCrPaint(host, host.querySelector('[cy-id="detailBottomDisplayTitle"]'), r, (s && s.id ? s.id : '') + ':' + (r ? r.avg.toFixed(2) : '') + ':' + n);
    });
    // our own book tiles on a collection page: the author row is a flex line, so
    // the badge is a sibling and needs no measured reserve
    document.querySelectorAll('.nh-col-tile').forEach((tile) => {
      const host = tile.querySelector('.nh-col-arow');
      if (!host) return;
      const id = ((tile.getAttribute('href') || '').split('/item/')[1] || '').split(/[?#]/)[0];
      const r = id ? nhRsAvg(id) : null;
      nhCrPaint(host, null, r, id + ':' + (r ? r.avg.toFixed(2) + ':' + r.n : 'none'));
    });
    const cards = document.querySelectorAll('[id^="book-card-"]');
    if (!cards.length) return;
    cards.forEach((card) => {
      const host = card.querySelector('[id^="description-area-"]');
      if (!host) return;
      let id = null;
      try { id = card.__vue__ && card.__vue__.libraryItem && card.__vue__.libraryItem.id; } catch (e) {}
      const r = id ? nhRsAvg(id) : null;
      // line2 is the author; on a card with no author it is absent and the title
      // row is the last line, so that becomes the anchor instead.
      const anchor = host.querySelector('[cy-id="line2"]') || host.querySelector('[cy-id="title"]');
      nhCrPaint(host, anchor, r, id + ':' + (r ? r.avg.toFixed(2) + ':' + r.n : 'none'));
    });
  }

  // Swap the card-hover play triangle for the rounder play_circle glyph (user
  // request; the read button's auto_stories glyph stays). The overlay markup is
  // always in the DOM (hover only reveals it), so the swap never flashes. CSS
  // can't select by ligature text, hence JS.
  function nhCardPlayIcon() {
    // Unconditional now that the hover-polish toggle is gone (see the CSS block
    // in applySettings for why the removed key must not be read here either).
    document.querySelectorAll('[id^="cover-area-"] div[class*="hover:scale-110"] .material-symbols').forEach((s) => {
      if (s.textContent === 'play_arrow') s.textContent = 'play_circle';
    });
    // Hide the ebook-format tag (epub/pdf, hover overlay) on books that HAVE
    // audio, it reads like the whole book is an ebook (user report). Cards are
    // recycled, so re-assert against the CURRENT item every tick.
    document.querySelectorAll('[id^="book-card-"]').forEach((card) => {
      const ca = card.querySelector('[id^="cover-area-"]');
      if (!ca) return;
      let hasAudio = false;
      try {
        const md = card.__vue__ && card.__vue__.libraryItem && card.__vue__.libraryItem.media;
        hasAudio = !!(md && (md.numTracks || md.numEpisodes || md.duration));
      } catch (e) {}
      const fmt = ca.querySelector('div[class*="absolute"] > span[class*="text-white/80"]');
      if (fmt && fmt.parentElement) fmt.parentElement.style.display = hasAudio ? 'none' : '';
    });
  }


  // ######## ported from ABS 2: filter and sort panel (lines 8813-10561) ########
  // ===================== LIBRARY RATING SORT & FILTER (A8 v2) =====================
  // Rating options live INSIDE the native Filter/Sort dropdowns (user request,   // one control surface, not two): a "Rating" section injected into the filter
  // menu and a "Rating" entry in the sort menu, rows cloned from native markup.
  // They COMPOSE with the native state: the overlay grid fetches with the user's
  // current filterBy/orderBy applied server-side (genre filter + rated-only works
  // together; native order is kept unless rating sort is chosen). While active
  // the dropdown button labels carry the combined state; clearing every rating
  // option hands straight back to the untouched native shelf.
  // sorts: ORDERED list of levels [{d, dir}], pick order = precedence, each
  // click cycles ↑ → ↓ → off. filters: {dim: [values]}, OR within a dimension,
  // AND across dimensions, AND with ABS's native filter (server-side) and the
  // rating quick-filters. nhLf.sort stays a derived STRING signature so every
  // existing truthiness/signature check keeps working unchanged.
  // who: '' = everyone's average; a userId scopes BOTH the rating sort and the
  // rating quick-filters to that one person's stars (GitHub #23).
  const nhLf = { mode: 'items', sort: '', sorts: [], filter: '', filters: {}, who: '', sub: null, libId: null, items: null, itemsKey: '', fetching: false, view: null, viewSig: '', needReset: false, libTotal: null, libTotalKey: '', libTotalFetching: false };
  const NH_LF_FILTERS = ['rated', 'min4', 'min3', 'unrated'];
  const NH_LF_SORT_DIMS = ['author', 'series', 'title', 'year', 'added', 'duration', 'narrator', 'rating', 'community'];
  // v2.1: tag / publisher / series / format added so the new panel is a SUPERSET
  // of ABS's own filter menu. That matters because the panel replaces those
  // dropdowns rather than sitting next to them, anything ABS could filter by and
  // this could not would simply have become unreachable.
  const NH_LF_FILTER_DIMS = ['genre', 'author', 'narrator', 'series', 'tag', 'publisher', 'language', 'decade', 'progress', 'format', 'tracks', 'missing', 'community'];
  // #39: any filter value can be turned around ("not Ebook", "not Fantasy"):
  // clicking a ticked value once more stores it with this prefix.
  const NH_LF_NOT = '!';
  // ABS's own words for ABS's own fields, already in the reader's language.
  function nhAbsStr(key, fallback) {
    try { const v = window.$nuxt.$strings[key]; if (v) return v; } catch (e) {}
    return fallback;
  }
  // "Missing info" (#39), ABS's list plus cover and chapters, in this order.
  const NH_LF_MISSING = [
    ['cover', 'LabelCover', 'Cover'], ['description', 'LabelDescription', 'Description'], ['author', 'LabelAuthor', 'Author'],
    ['narrator', 'LabelNarrator', 'Narrator'], ['series', 'LabelSeries', 'Series'], ['genres', 'LabelGenres', 'Genres'],
    ['tags', 'LabelTags', 'Tags'], ['year', 'LabelPublishYear', 'Publish Year'], ['publisher', 'LabelPublisher', 'Publisher'],
    ['language', 'LabelLanguage', 'Language'], ['subtitle', 'LabelSubtitle', 'Subtitle'], ['isbn', '', 'ISBN'], ['asin', '', 'ASIN'],
    ['chapters', 'LabelChapters', 'Chapters'],
  ];
  const NH_LF_TRACKS = [['single', 'LabelTracksSingleTrack', 'Single-track'], ['multi', 'LabelTracksMultiTrack', 'Multi-track'], ['none', 'LabelTracksNone', 'No tracks']];
  // The series LIST page has different objects (no media metadata of its own), so
  // it gets the dimensions that can be derived from its member books.
  const NH_LF_SERIES_SORT_DIMS = ['title', 'rating', 'books', 'progress'];
  const NH_LF_SERIES_FILTER_DIMS = ['progress'];

  function nhLfSyncSortSig() {
    // `opt` is part of the signature: switching Author between surname order and
    // first-name order changes the result, so the view has to be rebuilt for it.
    nhLf.sort = nhLf.sorts.map((s) => s.d + (s.opt ? ':' + s.opt : '') + (s.dir < 0 ? '-' : '+')).join(',');
  }
  // Per-level options. Author is the only dimension with one so far: ABS gives us
  // both "Dickens, Charles" (authorNameLF) and "Charles Dickens" (authorName), and
  // sorting was silently always the former (Pawel asked for the choice).
  const NH_LF_SORT_OPTS = {
    author: [{ v: '', k: 'mfBySurname' }, { v: 'first', k: 'mfByFirstName' }],
    // #37: the plain Goodreads average, or one where few ratings count less
    // (a single 5-star from the author's mum no longer tops the list).
    community: [{ v: '', k: 'mfGrRaw' }, { v: 'trust', k: 'mfGrTrust' }],
  };
  function nhLfOptLabel(T, d, opt) {
    const list = NH_LF_SORT_OPTS[d];
    if (!list) return '';
    const found = list.find((o) => (o.v || '') === (opt || '')) || list[0];
    return T[found.k] || PANEL_T.en[found.k] || found.v || '';
  }
  function nhLfFxSig() {
    const ks = Object.keys(nhLf.filters).filter((k) => nhLf.filters[k] && nhLf.filters[k].length);
    return ks.sort().map((k) => k + ':' + nhLf.filters[k].slice().sort().join('|')).join(';');
  }
  function nhLfFxCount() {
    return Object.keys(nhLf.filters).reduce((n, k) => n + ((nhLf.filters[k] || []).length), 0);
  }
  function nhLfDimLabel(T, d) {
    const K = {
      author: 'lfAuthor', series: 'lfSeries', title: 'lfTitle', year: 'lfYear', added: 'lfAdded',
      duration: 'lfDuration', narrator: 'lfNarrator', rating: 'lfSort', genre: 'lfGenre',
      language: 'lfLanguage', decade: 'lfYear', progress: 'lfProgress',
      tag: 'lfTag', publisher: 'lfPublisher', format: 'lfFormat', books: 'lfBooks', community: 'lfCommunity',
      missing: 'lfMissInfo',
    }[d];
    if (d === 'tracks') return nhAbsStr('LabelTracks', 'Tracks');
    return T[K] || PANEL_T.en[K] || d;
  }
  function nhLfMeta(li) { return (li.media && li.media.metadata) || {}; }
  function nhLfSeriesKey(md) {
    // seriesName is "Name #2" ("A #1, B #4" for multi-series, first wins);
    // a standalone book interleaves by TITLE where a series name would sort.
    const first = String(md.seriesName || '').split(', ')[0];
    const m2 = first.match(/^(.*?)\s+#([\d.]+)$/);
    return {
      group: (m2 ? m2[1] : (first || String(md.title || ''))).toLowerCase(),
      seq: m2 ? parseFloat(m2[2]) : Infinity,
    };
  }
  // versions of one book count as one (books.js)
  const nhLfOnce = (l) => (nhLf.mode !== 'series' && NH3.books ? NH3.books.fold(l) : l);
  function nhLfProgressOf(pgMap, id) { return pgMap[id] || 'none'; }
  function nhLfProgressMap() {
    const map = {};
    try {
      (window.$nuxt.$store.state.user.user.mediaProgress || []).forEach((p) => {
        if (!p || !p.libraryItemId) return;
        map[p.libraryItemId] = p.isFinished ? 'finished' : ((p.progress || 0) > 0 ? 'progress' : 'none');
      });
    } catch (e) {}
    const my = NH3.mine ? NH3.mine.state().items : {};
    Object.keys(my).forEach((id) => { if (my[id].d && map[id] !== 'finished') map[id] = 'dnf'; });
    return map;
  }
  // What a series counts as, from its member books: done / started / untouched.
  // Same three buckets a single book has, so one Progress filter covers both pages.
  function nhLfSeriesProgress(pg, li) {
    const ids = (li.books || []).map((b) => b.id || b.libraryItemId).filter(Boolean);
    if (!ids.length) return 'none';
    let done = 0, started = 0;
    ids.forEach((id) => { const s = pg[id]; if (s === 'finished') done++; else if (s === 'progress' || s === 'dnf') started++; });
    if (done === ids.length) return 'finished';
    return (done || started) ? 'progress' : 'none';
  }
  // Format/status flags, the part of ABS's native filter menu that is not a
  // free-text field. Multi-valued: an item can be both audio and ebook.
  function nhLfFormats(li) {
    const md = nhLfMeta(li);
    const media = li.media || {};
    const out = [];
    if (media.numTracks || media.duration || media.numAudioFiles) out.push('audio');
    if (media.ebookFormat || media.ebookFile) out.push('ebook');
    if (md.abridged) out.push('abridged');
    if (md.explicit) out.push('explicit');
    if (li.isMissing) out.push('missing');
    if (li.isInvalid) out.push('invalid');
    return out;
  }
  // Tracks (#39), ABS's three buckets.
  function nhLfTracks(li) {
    const m = li.media || {};
    const n = Number(m.numTracks != null ? m.numTracks : m.numAudioFiles) || 0;
    return n === 1 ? 'single' : n > 1 ? 'multi' : 'none';
  }
  // Missing info (#39): which of the fields in NH_LF_MISSING this book lacks.
  function nhLfMissing(li) {
    const md = nhLfMeta(li), m = li.media || {};
    const empty = (v) => v == null || (Array.isArray(v) ? !v.length : !String(v).trim());
    const out = [];
    if (!m.coverPath) out.push('cover');
    if (empty(md.description)) out.push('description');
    if (empty(md.authorName)) out.push('author');
    if (empty(md.narratorName)) out.push('narrator');
    if (empty(md.seriesName)) out.push('series');
    if (empty(md.genres)) out.push('genres');
    if (empty(m.tags || md.tags)) out.push('tags');
    if (empty(md.publishedYear)) out.push('year');
    if (empty(md.publisher)) out.push('publisher');
    if (empty(md.language)) out.push('language');
    if (empty(md.subtitle)) out.push('subtitle');
    if (empty(md.isbn)) out.push('isbn');
    if (empty(md.asin)) out.push('asin');
    // chapters only mean something for audio
    if ((Number(m.numTracks) || Number(m.numAudioFiles) || 0) > 0 && !(Number(m.numChapters) > 0)) out.push('chapters');
    return out;
  }
  // What one book (or series, on the series page) answers for a filter
  // dimension, as a list. The values catalog and the filtering both use it,
  // so the counts always agree with what a click shows.
  function nhLfItemVals(dim, li, pg) {
    if (nhLf.mode === 'series') return dim === 'progress' ? [nhLfSeriesProgress(pg, li)] : null;
    const md = nhLfMeta(li);
    if (dim === 'genre') return md.genres || [];
    if (dim === 'tag') return (li.media && li.media.tags) || md.tags || [];
    if (dim === 'author') return String(md.authorName || '').split(', ').map((s) => s.trim()).filter(Boolean);
    if (dim === 'narrator') return String(md.narratorName || '').split(', ').map((s) => s.trim()).filter(Boolean);
    if (dim === 'publisher') return md.publisher ? [md.publisher] : [];
    // "Name #3, Other #1" -> each series name without its sequence number
    if (dim === 'series') return String(md.seriesName || '').split(', ').map((s) => s.replace(/\s+#[\d.]+$/, '').trim()).filter(Boolean);
    if (dim === 'language') return md.language ? [md.language] : [];
    if (dim === 'decade') { const y = parseInt(md.publishedYear, 10); return y ? [Math.floor(y / 10) * 10 + 's'] : []; }
    if (dim === 'progress') return [nhLfProgressOf(pg, li.id)];
    if (dim === 'format') return nhLfFormats(li);
    if (dim === 'tracks') return [nhLfTracks(li)];
    if (dim === 'missing') return nhLfMissing(li);
    if (dim === 'community') return [nhCmBucket(li.id)];
    return null;
  }
  // A dimension's picked values -> does this book pass? Ticked values: any of
  // them (OR). "Not" values: none of them. null = the dimension does not apply.
  function nhLfPass(vals, have) {
    if (!have) return true;
    let inc = false, incHit = false;
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      if (typeof v === 'string' && v.charAt(0) === NH_LF_NOT) { if (have.indexOf(v.slice(1)) >= 0) return false; }
      else { inc = true; if (!incHit && have.indexOf(v) >= 0) incHit = true; }
    }
    return !inc || incHit;
  }
  // value catalog for a filter dimension, with counts, from the fetched items
  function nhLfValues(dim, T) {
    const cnt = new Map();
    const add = (v) => { if (v || v === 0) cnt.set(v, (cnt.get(v) || 0) + 1); };
    const pg = dim === 'progress' ? nhLfProgressMap() : null;
    (nhLf.items || []).forEach((li) => { (nhLfItemVals(dim, li, pg) || []).forEach(add); });
    let vals = [...cnt.entries()].map(([v, n]) => ({ v: v, n: n }));
    if (dim === 'tracks' || dim === 'missing') {
      const order = (dim === 'tracks' ? NH_LF_TRACKS : NH_LF_MISSING).map((x) => x[0]);
      vals.sort((a, b) => order.indexOf(a.v) - order.indexOf(b.v));
    } else if (dim === 'progress') {
      const order = { finished: 0, progress: 1, dnf: 2, none: 3 };
      vals.sort((a, b) => (order[a.v] === undefined ? 9 : order[a.v]) - (order[b.v] === undefined ? 9 : order[b.v]));
    } else if (dim === 'decade') vals.sort((a, b) => b.v.localeCompare(a.v));
    else if (dim === 'format') {
      const order = ['audio', 'ebook', 'abridged', 'explicit', 'missing', 'invalid'];
      vals.sort((a, b) => order.indexOf(a.v) - order.indexOf(b.v));
    } else if (dim === 'community') {
      const order = ['4.5+', '4+', '3.5+', '3+', 'under3', 'none'];
      vals.sort((a, b) => order.indexOf(a.v) - order.indexOf(b.v));
    } else vals.sort((a, b) => (b.n - a.n) || String(a.v).localeCompare(String(b.v)));
    // No cap: the panel searches and paginates these itself, and a 60-value cut
    // silently hid most authors in a big library.
    return vals;
  }
  function nhLfValueLabel(T, dim, v) {
    if (typeof v === 'string' && v.charAt(0) === NH_LF_NOT) {
      return (T.lfNot || PANEL_T.en.lfNot).replace('{v}', nhLfValueLabel(T, dim, v.slice(1)));
    }
    if (dim === 'tracks' || dim === 'missing') {
      const row = (dim === 'tracks' ? NH_LF_TRACKS : NH_LF_MISSING).filter((x) => x[0] === v)[0];
      return row ? (row[1] ? nhAbsStr(row[1], row[2]) : row[2]) : v;
    }
    if (dim === 'progress') {
      return v === 'finished' ? (T.lfPgFinished || PANEL_T.en.lfPgFinished)
        : v === 'progress' ? (T.lfPgInProgress || PANEL_T.en.lfPgInProgress)
        : v === 'dnf' ? T.dnfName
        : (T.lfPgNot || PANEL_T.en.lfPgNot);
    }
    if (dim === 'format') {
      const K = { audio: 'lfFmtAudio', ebook: 'lfFmtEbook', abridged: 'lfFmtAbridged', explicit: 'lfFmtExplicit', missing: 'lfFmtMissing', invalid: 'lfFmtInvalid' }[v];
      return (K && (T[K] || PANEL_T.en[K])) || v;
    }
    if (dim === 'community') {
      if (v === 'none') return T.lfUnrated || PANEL_T.en.lfUnrated;
      if (v === 'under3') return '< 3';
      return v.replace('+', '★+');
    }
    return v;
  }

  // Restore the shelf's own fetcher and refresh it back to native data.
  function nhLfRelease(vm) {
    nh3LfGridOff();
    if (vm && vm.__nhLfPatched) {
      if (vm.__nhOrigFetch) vm.fetchEntites = vm.__nhOrigFetch;
      vm.__nhLfPatched = false;
      // The natSig block has usually JUST scheduled its stale-margin nudge for
      // this same clear (filter leaving changes natSig). Letting that
      // setCardSize+executeRebuild fire 60ms into the resetEntities re-fetch
      // races two rebuilds over one shelf, cards from both layouts pile up as
      // a broken mosaic (Pawel's clear-filters screenshot). The reset alone
      // re-lays everything; the nudge is redundant here.
      clearTimeout(nhLf.relayoutT);
      try { vm.resetEntities(); } catch (e) {} // patched ⇒ we were serving; refresh to native
    }
    nhLf.viewSig = '';
    nhLf.view = null;
  }

  function nhLfReset() {
    document.querySelectorAll('.nh-lf-count, .nh-lf-clearx').forEach((el) => el.remove());
    clearTimeout(nhLf.relayoutT); // never let a scheduled nudge outlive the page it measured
    try { nhFfTeardown(); } catch (e) {}
    nhLf.sort = '';
    nhLf.sorts = [];
    nhLf.filter = '';
    nhLf.filters = {};
    nhLf.sub = null;
    // Clear the native signature too. nhLfNative() returns a DIFFERENT default per
    // mode ('name' for series vs 'media.metadata.title' for items), so a stale
    // signature from the previous mode made a plain Books<->Series navigation look
    // like a filter change and fired the relayout below on every such hop.
    nhLf.natSig = undefined;
    const bs = nh3GridHost();
    nhLfRelease(bs && bs.__vue__);
    // The no-match panel is only maintained by the ACTIVE-filter render path, so
    // clearing the filter left it (and the body class hiding the shelf) in place
    // forever, the Clear button looked dead (Pawel). Tear it down here, where
    // every clear route converges.
    nhLfEmptyState(false);
  }

  // ---------- remember the view per library (GitHub #17) ----------
  // ABS keeps your sort and filter in its user settings, so its choice survives a
  // reload. Ours lived only in memory and was gone the moment you navigated away,
  // which reads as the sort "not working" rather than "not saved".
  // Stored in the theme's own per-user settings, so it rides the same server sync
  // and follows you to another browser. Keyed by library AND mode, because the
  // books view and the series view have different dimensions entirely.
  function nhLfViewKey(libId, mode) { return libId + ':' + (mode || 'items'); }
  function nhLfPersist() {
    if (!nhLf.libId) return;
    const key = nhLfViewKey(nhLf.libId, nhLf.mode);
    const views = { ...(nhSettings.libViews || {}) };
    const fx = {};
    Object.keys(nhLf.filters || {}).forEach((k) => {
      if (nhLf.filters[k] && nhLf.filters[k].length) fx[k] = nhLf.filters[k].slice();
    });
    const empty = !nhLf.sorts.length && !nhLf.filter && !Object.keys(fx).length;
    if (empty) delete views[key];
    else views[key] = { s: nhLf.sorts.map((x) => ({ d: x.d, dir: x.dir, opt: x.opt })), f: nhLf.filter || '', fx: fx };
    // Cap it: one entry per library per mode is tiny, but a server that has had
    // libraries deleted should not accumulate their views forever.
    const keys = Object.keys(views);
    if (keys.length > 40) delete views[keys[0]];
    nhSettings.libViews = views;
    saveSettings();
  }
  function nhLfRestore(libId, mode) {
    const saved = (nhSettings.libViews || {})[nhLfViewKey(libId, mode)];
    if (!saved) return;
    const dims = nhLfDimsOk(mode === 'series' ? NH_LF_SERIES_SORT_DIMS : NH_LF_SORT_DIMS);
    const fdims = nhLfDimsOk(mode === 'series' ? NH_LF_SERIES_FILTER_DIMS : NH_LF_FILTER_DIMS);
    // Drop anything this build no longer offers, so a removed dimension cannot
    // wedge a library into a sort nobody can see or clear.
    nhLf.sorts = (saved.s || []).filter((x) => x && dims.indexOf(x.d) >= 0)
      .map((x) => ({ d: x.d, dir: x.dir < 0 ? -1 : 1, opt: x.opt }));
    nhLf.filter = nhLfRatingsOn() && NH_LF_FILTERS.indexOf(saved.f) >= 0 ? saved.f : '';
    nhLf.filters = {};
    Object.keys(saved.fx || {}).forEach((k) => {
      if (fdims.indexOf(k) >= 0 && Array.isArray(saved.fx[k]) && saved.fx[k].length) nhLf.filters[k] = saved.fx[k].slice();
    });
    nhLfSyncSortSig();
    nhLf.viewSig = '';
  }

  function nhLfFilterLabel(T) {
    return nhLf.filter === 'rated' ? (T.lfRated || PANEL_T.en.lfRated) :
      nhLf.filter === 'unrated' ? (T.lfUnrated || PANEL_T.en.lfUnrated) :
      nhLf.filter === 'min4' ? '4★+' : nhLf.filter === 'min3' ? '3★+' : '';
  }

  // The two toolbar dropdowns: [0] = filter, [1] = sort (the kebab comes later).
  function nhLfDropdowns(toolbar) {
    // ABS 3: two select boxes (div.h-9 wrappers) before the kebab
    const w = toolbar ? Array.from(toolbar.querySelectorAll('div.relative.h-9')) : [];
    const btn = (x) => (x ? x.querySelector('button') : null);
    return { filter: btn(w[0]), sort: btn(w[1]) };
  }

  // Fetch (once per native filter/sort state) the full item list the overlay
  // composes over. Also called the moment a dropdown OPENS, so on big libraries
  // the list is usually already loaded by the time a rating option is picked.
  // Mode-aware native state: the items page and the series page keep their
  // sort/filter under different user-settings keys.
  function nhLfNative() {
    let st = {};
    try { st = window.$nuxt.$store.state.user.settings || {}; } catch (e) {}
    if (nhLf.mode === 'series') {
      return { fb: st.seriesFilterBy || 'all', ob: st.seriesSortBy || 'name', od: !!st.seriesSortDesc, fbKey: 'seriesFilterBy' };
    }
    return { fb: st.filterBy || 'all', ob: st.orderBy || 'media.metadata.title', od: !!st.orderDesc, fbKey: 'filterBy' };
  }
  // ABS's own filter / sort select components (#29). The modern panel hides
  // their dropdowns, so it shows and drives that state itself, reusing their
  // localized selectedText and the sort component's item list.
  function nhLfNativeVm(kind) {
    try {
      const toolbar = nh3Toolbar();
      let w = toolbar && nhLfDropdowns(toolbar)[kind];
      // Books use controls-library-sort-select (items in selectItems); the series
      // page uses the plain controls-sort-select (items prop). Same shape otherwise.
      const want = kind === 'filter' ? ['controls-library-filter-select'] : ['controls-library-sort-select', 'controls-sort-select'];
      while (w && w !== toolbar) {
        const vm = w.__vue__;
        // Nuxt's auto-registered components carry the tag, not always a name.
        const nm = vm && vm.$options && (vm.$options.name || vm.$options._componentTag);
        if (want.indexOf(nm) >= 0) return vm;
        w = w.parentElement;
      }
    } catch (e) {}
    return null;
  }
  function nhLfNativePatch(patch) {
    try { window.$nuxt.$store.dispatch('user/updateUserSettings', patch); } catch (e) {}
    nhLf.viewSig = '';
    setTimeout(() => { try { nhFfRender(); } catch (e) {} }, 80);
  }

  // A failed request must not turn into one request per tick (#42: the whole
  // library list is a heavy ask on a big server). Each key waits 30 seconds,
  // then 2, then 10 minutes before trying again.
  const NH_LF_WAIT = [30e3, 120e3, 600e3];
  const nhLfFails = {};
  function nhLfMayTry(key) { const f = nhLfFails[key]; return !f || Date.now() >= f.at; }
  function nhLfFailed(key) {
    const f = nhLfFails[key] || { n: 0 };
    f.n++;
    f.at = Date.now() + NH_LF_WAIT[Math.min(f.n, NH_LF_WAIT.length) - 1];
    nhLfFails[key] = f;
  }

  // One GET per URL at a time, the answer kept for a minute, at most 4 running
  // at once. The Stats page cards each asked for /api/users and every user's
  // listening stats on their own: 36 requests in the same second for 18 users
  // in Pawel's HAR (#42 follow-up), the server flat out for 5 seconds. Every
  // caller gets its own copy, so one card tidying the data cannot touch another.
  const nhSg = { cache: {}, queue: [], running: 0 };
  function nhSgPump() {
    while (nhSg.running < 4 && nhSg.queue.length) {
      const job = nhSg.queue.shift();
      nhSg.running++;
      job().then(() => { nhSg.running--; nhSgPump(); });
    }
  }
  function nhSharedGet(url, tok) {
    let ent = nhSg.cache[url];
    if (!ent || (!ent.pending && Date.now() - ent.at > 60e3)) {
      ent = { pending: true, at: 0, p: null };
      nhSg.cache[url] = ent;
      ent.p = new Promise((resolve) => {
        nhSg.queue.push(() => fetch(url, { headers: { Authorization: 'Bearer ' + tok } })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
          .then((j) => {
            ent.pending = false;
            ent.at = Date.now();
            if (j === null && nhSg.cache[url] === ent) delete nhSg.cache[url];
            resolve(j);
          }));
        nhSgPump();
      });
    }
    return ent.p.then((j) => {
      if (j === null || typeof j !== 'object') return j;
      try { return structuredClone(j); } catch (e) { return JSON.parse(JSON.stringify(j)); }
    });
  }

  // Unfiltered library total (denominator for the count pill when only a
  // NATIVE filter is active, the shelf itself then holds the filtered count).
  function nhLfEnsureLibTotal(libId) {
    const key = nhLf.mode + '|' + libId;
    if (nhLf.libTotalKey === key && nhLf.libTotal !== null) return;
    if (nhLf.libTotalKey !== key) { nhLf.libTotalKey = key; nhLf.libTotal = null; }
    if (nhLf.libTotalFetching || !nhLfMayTry('tot|' + key)) return;
    const tok = nhSrToken();
    if (!tok) return;
    nhLf.libTotalFetching = true;
    fetch('/api/libraries/' + libId + '/' + (nhLf.mode === 'series' ? 'series' : 'items') + '?limit=1', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        nhLf.libTotalFetching = false;
        if (!j || typeof j.total !== 'number') { nhLfFailed('tot|' + key); return; }
        delete nhLfFails['tot|' + key];
        if (nhLf.libTotalKey === key) nhLf.libTotal = j.total;
      })
      .catch(() => { nhLf.libTotalFetching = false; nhLfFailed('tot|' + key); });
  }

  // Pawel's HAR (#42 follow-up): every return to Library downloaded the whole
  // library again (1.3 MB and about 1.3 s of server work on his ~1,800 books,
  // ABS's own first shelf waiting behind it), because the list was dropped the
  // moment you left the page. Lists are now kept per view for 10 minutes, at
  // most 3 of them, and all thrown away the moment ABS says a book was added,
  // changed or removed. No way to hear ABS = no keeping, same as before.
  const NH_LF_KEEP = 10 * 60e3;
  const nhLfCache = {};          // key -> { at, items }
  let nhLfSock = null;
  function nhLfCacheLive() {
    let s = null;
    try { s = window.$nuxt && window.$nuxt.$root && window.$nuxt.$root.socket; } catch (e) {}
    if (!s || typeof s.on !== 'function') return false;
    if (s !== nhLfSock) {
      // a new socket (fresh login) starts with nothing kept
      Object.keys(nhLfCache).forEach((k) => delete nhLfCache[k]);
      const drop = () => { Object.keys(nhLfCache).forEach((k) => delete nhLfCache[k]); };
      // 'disconnect' too: news sent while the line was down never arrives
      ['item_added', 'item_updated', 'item_removed', 'items_added', 'items_updated', 'disconnect'].forEach((ev) => { try { s.on(ev, drop); } catch (e) {} });
      nhLfSock = s;
    }
    return true;
  }
  function nhLfCacheKeep(key, items) {
    if (!nhLfCacheLive()) return;
    nhLfCache[key] = { at: Date.now(), items: items };
    const keys = Object.keys(nhLfCache).sort((a, b) => nhLfCache[b].at - nhLfCache[a].at);
    keys.slice(3).forEach((k) => delete nhLfCache[k]);
  }

  function nhLfEnsureItems(libId) {
    const nat = nhLfNative();
    const key = nhLf.mode + '|' + libId + '|' + nat.fb + '|' + nat.ob + '|' + (nat.od ? 1 : 0);
    if (nhLf.itemsKey !== key) {
      nhLf.itemsKey = key;
      nhLf.items = null;
      nhLf.fetching = false;
      const kept = nhLfCache[key];
      if (kept && Date.now() - kept.at < NH_LF_KEEP && nhLfCacheLive() && nhLfSock.connected !== false) nhLf.items = kept.items;
    }
    if (!nhLf.items && !nhLf.fetching && nhLfMayTry('it|' + key)) {
      const tok = nhSrToken();
      if (tok) {
        nhLf.fetching = true;
        // items: limit=0 = unlimited; series: limit=0 returns ZERO rows, use a big cap
        const url = '/api/libraries/' + libId + '/' + (nhLf.mode === 'series' ? 'series?limit=100000' : 'items?limit=0') +
          '&filter=' + encodeURIComponent(nat.fb) + '&sort=' + encodeURIComponent(nat.ob) + '&desc=' + (nat.od ? 1 : 0);
        fetch(url, { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            nhLf.fetching = false;
            if (!j || !Array.isArray(j.results)) { nhLfFailed('it|' + key); return; }
            delete nhLfFails['it|' + key];
            nhLfCacheKeep(key, j.results);
            if (nhLf.itemsKey === key) nhLf.items = j.results;
          })
          .catch(() => { nhLf.fetching = false; nhLfFailed('it|' + key); });
      }
    }
    return { key: key, nat: nat };
  }

  // Build a menu row that matches the native listbox markup: li AND inner text
  // span classes are cloned from a real native row so typography/padding always
  // match. The active mark is a plain ✓/↓/↑ character, the material-symbols
  // ligature does NOT reliably apply to injected spans (renders as the literal
  // word "check" on some builds).
  function nhLfMenuItem(ul, key, label, mark, onPick) {
    // clone from a NON-selected native row, the first row is usually the
    // active one and carries a selected-state bg- class we must not inherit.
    // `mark` is the right-side character(s): '✓', '1↑', '›', '' for none,     // plain characters only (material-symbols ligatures don't apply reliably
    // to injected spans).
    const lis = ul.querySelectorAll('li:not(.nh-lf-mi):not(.nh-lf-mhead)');
    const nativeLi = Array.prototype.find.call(lis, (el) => !/(^|\s)bg-/.test(String(el.className))) || lis[0] || null;
    const nativeSpan = nativeLi ? nativeLi.querySelector('span:not(.material-symbols)') : null;
    // Vue SCOPED styles key off data-v-* attributes, classes alone aren't
    // enough, without the scope attribute the native row background/padding
    // rules never match the injected rows.
    const cloneScope = (from, to) => {
      if (!from) return;
      Array.prototype.forEach.call(from.attributes, (at) => {
        if (at.name.indexOf('data-v-') === 0) to.setAttribute(at.name, at.value);
      });
    };
    const li = document.createElement('li');
    li.className = (nativeLi ? nativeLi.className : 'select-none relative py-2 pr-9 cursor-pointer hover:bg-white/5') + ' nh-lf-mi';
    cloneScope(nativeLi, li);
    li.dataset.key = key;
    const txt = document.createElement('span');
    txt.className = (nativeSpan ? nativeSpan.className : 'font-normal block truncate') + ' nh-lf-mtxt';
    cloneScope(nativeSpan, txt);
    txt.textContent = label;
    li.appendChild(txt);
    if (mark) {
      const chk = document.createElement('span');
      chk.className = 'nh-lf-mcheck';
      chk.textContent = mark;
      li.appendChild(chk);
    }
    li.addEventListener('click', (e) => { e.stopPropagation(); onPick(); });
    return li;
  }

  // Inject/refresh the Rating section in an open dropdown menu. Menus are
  // Vue-rendered on open and swapped for submenus, so this runs each tick and
  // rebuilds our rows whenever they are missing or stale.
  function nhLfInjectMenus(toolbar, T) {
    const dd = nhLfDropdowns(toolbar);
    [['filter', dd.filter], ['sort', dd.sort]].forEach((pair) => {
      const kind = pair[0], btn = pair[1];
      if (!btn) return;
      if (!btn.dataset.nhLfWarm) {
        btn.dataset.nhLfWarm = '1';
        btn.addEventListener('click', () => {
          if (nhLf.libId) { nhLfEnsureItems(nhLf.libId); nhRsItems(); nhCmItems(); }
          // a fresh open always starts at the MAIN list, a submenu drill-down
          // must not survive the close. Vue's own toggle ran first (its
          // listener predates ours), so showMenu already holds the new state.
          let r2 = btn.parentElement;
          while (r2 && !/(^|\s)h-9(\s|$)/.test(String(r2.className))) r2 = r2.parentElement;
          if (r2 && r2.__vue__ && r2.__vue__.showMenu) nhLf.sub = null;
        });
      }
      // the dropdown's OUTER wrapper (w-36 sm:w-44 md:w-48) holds both the
      // button and its menu; btn.closest('.relative') is an inner box without it
      let rel = btn.parentElement;
      while (rel && rel !== toolbar && !/(^|\s)h-9(\s|$)/.test(String(rel.className))) rel = rel.parentElement;
      if (!rel || rel === toolbar) return;
      // the filter dropdown has a main list AND a submenu page (first row =
      // arrow_left "Back"), only ever inject into the main one. The items
      // page's sort menu is ul.librarySortMenu; the series page's sort menu is
      // a plain listbox, hence the fallback.
      const isNatSub = (u) => {
        const g = u.firstElementChild && u.firstElementChild.querySelector('.material-symbols');
        return !!(g && g.textContent.trim() === 'arrow_left');
      };
      // Tag ABS's own value lists (compact styling hook that does not depend on
      // :has support) in their OWN pass, find() below short-circuits on the
      // main list and would never reach the submenu sitting after it.
      Array.prototype.forEach.call(rel.querySelectorAll('ul:not(.librarySortMenu)'), (u) => {
        u.classList.toggle('nh-lf-natsub', isNatSub(u));
      });
      const pickUl = () => Array.prototype.find.call(rel.querySelectorAll('ul:not(.librarySortMenu)'), (u) => !isNatSub(u)) || null;
      const ul = kind === 'sort' ? (rel.querySelector('ul.librarySortMenu') || pickUl()) : pickUl();
      // menu closed (unmounted, or v-show hidden)? a submenu drill-down must
      // not survive into the next open, reopening lands on the main list.
      if (kind === 'filter' && nhLf.sub && (!ul || !ul.getBoundingClientRect().height)) nhLf.sub = null;
      if (!ul) return;
      // rebuild our rows when missing or when the active state changed (menus
      // are re-rendered by Vue on open and swapped for submenu pages)
      const cur = nhLf.sort + '|' + nhLf.filter + '|' + nhLfFxSig() + '|' + (nhLf.sub || '') + '|' + ((nhLf.items || []).length ? 1 : 0) + '|' + (nhLfRatingsOn() ? 1 : 0);
      if (ul.querySelector('.nh-lf-mi') && ul.dataset.nhLfState === cur) return;
      ul.querySelectorAll('.nh-lf-mi, .nh-lf-mhead').forEach((n) => n.remove());
      ul.dataset.nhLfState = cur;
      const mkHead = (txt) => {
        const h = document.createElement('li');
        h.className = 'nh-lf-mhead';
        h.textContent = txt;
        return h;
      };
      // clicks mutate state and let the next tick redraw the rows in place,       // the menu STAYS OPEN so several levels/values can be stacked in one go
      // classic mode's equivalent of nhFfApply, same persistence (#17)
      const touch = () => { nhLf.viewSig = ''; try { nhLfPersist(); } catch (e) {} };
      if (kind === 'filter') {
        // native submenu page? (content replaced, e.g. genre list), detect by
        // the "All" row being absent; skip injecting there
        const first = ul.querySelector('li');
        if (!first) return;
        const natives = () => Array.prototype.filter.call(ul.children, (n) => !/nh-lf-/.test(n.className));
        if (nhLf.sub) {
          ul.classList.add('nh-lf-subopen');
          // OUR value submenu: native rows give way (restored on Back/close)
          natives().forEach((n) => { if (!n.dataset.nhLfHid) { n.dataset.nhLfHid = n.style.display || ''; n.style.display = 'none'; } });
          ul.style.maxHeight = '360px';
          ul.style.overflowY = 'auto';
          const dim = nhLf.sub;
          ul.appendChild(mkHead(nhLfDimLabel(T, dim)));
          ul.appendChild(nhLfMenuItem(ul, 'back', (T.ctBack || PANEL_T.en.ctBack), '', () => {
            nhLf.sub = null;
          }));
          nhLfValues(dim, T).forEach((o) => {
            const on = (nhLf.filters[dim] || []).indexOf(o.v) >= 0;
            ul.appendChild(nhLfMenuItem(ul, 'v:' + o.v, nhLfValueLabel(T, dim, o.v) + '  (' + o.n + ')', on ? '✓' : '', () => {
              const arr = nhLf.filters[dim] = (nhLf.filters[dim] || []);
              const i2 = arr.indexOf(o.v);
              if (i2 >= 0) arr.splice(i2, 1); else arr.push(o.v);
              touch();
            }));
          });
          if (!(nhLf.items || []).length) ul.appendChild(mkHead('…'));
          return;
        }
        ul.classList.remove('nh-lf-subopen');
        natives().forEach((n) => { if (n.dataset.nhLfHid !== undefined) { n.style.display = n.dataset.nhLfHid; delete n.dataset.nhLfHid; } });
        ul.style.maxHeight = '';
        ul.style.overflowY = '';
        ul.appendChild(mkHead(T.lfSecFilters || PANEL_T.en.lfSecFilters));
        (nhLfRatingsOn() ? NH_LF_FILTERS : []).forEach((key) => {
          const label = key === 'rated' ? (T.lfRated || PANEL_T.en.lfRated) : key === 'unrated' ? (T.lfUnrated || PANEL_T.en.lfUnrated) : key === 'min4' ? '4★+' : '3★+';
          ul.appendChild(nhLfMenuItem(ul, key, label, nhLf.filter === key ? '✓' : '', () => {
            nhLf.filter = nhLf.filter === key ? '' : key;
            touch();
          }));
        });
        // stackable dimension filters: value submenus, OR within a dimension,
        // AND across dimensions and with the native filter
        {
          nhLfDimsOk(nhLf.mode === 'series' ? NH_LF_SERIES_FILTER_DIMS : NH_LF_FILTER_DIMS).forEach((dim) => {
            const nOn = (nhLf.filters[dim] || []).length;
            ul.appendChild(nhLfMenuItem(ul, 'dim:' + dim, nhLfDimLabel(T, dim) + (nOn ? '  (' + nOn + ')' : ''), '›', () => {
              nhLf.sub = dim;
              if (nhLf.libId) { nhLfEnsureItems(nhLf.libId); nhRsItems(); nhCmItems(); }
            }));
          });
        }
      } else {
        // SORT: a multi-level builder. Every dimension is a row; clicking
        // cycles ↑ → ↓ → off; pick order = precedence, shown as "1↑".
        ul.appendChild(mkHead(T.lfSecSort || PANEL_T.en.lfSecSort));
        const dims = nhLfDimsOk(nhLf.mode === 'series' ? NH_LF_SERIES_SORT_DIMS : NH_LF_SORT_DIMS);
        dims.forEach((d) => {
          const idx = nhLf.sorts.findIndex((s) => s.d === d);
          const lvl = idx >= 0 ? nhLf.sorts[idx] : null;
          const mark = lvl ? (idx + 1) + (lvl.dir < 0 ? '↓' : '↑') : '';
          // rating starts DESCENDING (best first), everything else A→Z first
          const def = (d === 'rating' || d === 'community') ? -1 : 1;
          ul.appendChild(nhLfMenuItem(ul, 's:' + d, nhLfDimLabel(T, d), mark, () => {
            if (!lvl) nhLf.sorts.push({ d: d, dir: def });
            else if (lvl.dir === def) lvl.dir = -def;
            else nhLf.sorts.splice(idx, 1);
            nhLfSyncSortSig();
            touch();
          }));
        });
      }
    });
  }

  // Reflect the combined state on the dropdown buttons' labels. NEVER mutate
  // Vue's own text node (replacing it detaches it from the vdom and future
  // native updates silently patch the orphan): the native span is only hidden,
  // and a sibling span of ours shows the combined text, re-derived from the
  // still-live hidden native label each tick.
  // A funnel on the filter button, arrows on the sort button, the two
  // dropdowns were indistinguishable (Pawel). Inline SVG, never the icon font
  // (ligatures don't apply to injected spans on some builds).
  const NH_LF_ICONS = {
    filter: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M3 5h18l-7 8.4V19l-4 2.2v-7.8L3 5z"/></svg>',
    sort: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M7.5 4 3.5 9h3v11h2V9h3l-4-5zm9 16 4-5h-3V4h-2v11h-3l4 5z"/></svg>',
  };
  function nhLfButtonLabels(toolbar, T) {
    const dd = nhLfDropdowns(toolbar);
    const ensureIcon = (btn, kind) => {
      if (!btn || btn.querySelector('.nh-lf-ico')) return;
      // INSIDE the button's flex span, as a flex item, the button itself is
      // inline-block, so a sibling span pushed the (block) label row to a
      // second line, rendering it under the pill (Pawel's phone screenshot).
      const host = btn.querySelector(':scope > .flex') || btn;
      host.classList.add('nh-lf-hasico');
      const ico = document.createElement('span');
      ico.className = 'nh-lf-ico';
      ico.innerHTML = NH_LF_ICONS[kind];
      host.insertBefore(ico, host.firstChild);
    };
    ensureIcon(dd.filter, 'filter');
    ensureIcon(dd.sort, 'sort');
    const apply = (btn, activeLabel, replaceEntirely) => {
      if (!btn) return;
      const span = btn.querySelector('.truncate:not(.nh-lf-lbl)');
      if (!span) return;
      let ours = btn.querySelector('.nh-lf-lbl');
      if (activeLabel) {
        if (!ours) {
          ours = document.createElement('span');
          ours.className = span.className + ' nh-lf-lbl';
          span.parentElement.insertBefore(ours, span.nextSibling);
        }
        span.style.display = 'none';
        const text = replaceEntirely ? activeLabel : span.textContent.trim() + ' · ' + activeLabel;
        if (ours.textContent !== text) ours.textContent = text;
      } else {
        if (ours) ours.remove();
        span.style.display = '';
      }
    };
    // filter button: native label (+ rating quick-filter) (+ how many stacked
    // dimension values are active, e.g. "+2")
    const fxN = nhLfFxCount();
    const fParts = [];
    if (nhLf.filter) fParts.push(nhLfFilterLabel(T));
    if (fxN) fParts.push('+' + fxN);
    const fLbl = fParts.join(' · ');
    apply(dd.filter, fLbl, nhLfNative().fb === 'all');
    // sort button: the level chain, e.g. "Author ↑ · Series ↑"
    const sLbl = nhLf.sorts.length
      ? nhLf.sorts.map((s) => nhLfDimLabel(T, s.d) + (s.dir < 0 ? ' ↓' : ' ↑')).join(' · ')
      : '';
    apply(dd.sort, sLbl, true);
  }

  // ===================== FILTER & SORT PANEL (v2.1, Reddit request) =====================
  // The old surface injected rows into ABS's two dropdowns: sorting was a stack you
  // could only build by clicking rows in the right order and reading "1↑ 2↓" marks,
  // filter values hid behind a drill-down that showed at most 60 of them, and the
  // whole state was only legible by opening both menus. This replaces both dropdowns
  // with ONE pill and one panel where the entire state is visible and editable at
  // once, plus a chip row so the common case (drop one filter) needs no panel at all.
  //
  // The engine underneath is unchanged, nhLf.sorts / nhLf.filters and the shelf
  // takeover already did multi-level sorting and stacked filters. This is a new way
  // to drive them, which is why `modernFilters: false` can hand the old dropdowns
  // back without losing a single feature.
  //
  // Rendering is EVENT-DRIVEN, never from the 500ms tick: a tick-driven rebuild
  // would steal focus from the search box on every keystroke. The tick only asks for
  // a redraw when the underlying data changes (items arriving, ratings refreshing).
  const nhFf = { open: false, q: '', dataSig: '', openDims: {}, showAll: {}, addOpen: false };

  function nhFfOn() { return nhSettings.modernFilters !== false; }
  function nhFfDims() { return nhLfDimsOk(nhLf.mode === 'series' ? NH_LF_SERIES_FILTER_DIMS : NH_LF_FILTER_DIMS); }
  function nhFfSortDims() { return nhLfDimsOk(nhLf.mode === 'series' ? NH_LF_SERIES_SORT_DIMS : NH_LF_SORT_DIMS); }
  function nhFfT(k) { const T = nhGsT(); return T[k] || PANEL_T.en[k] || k; }
  function nhFfCount() { return nhLfFxCount() + (nhLf.filter ? 1 : 0) + (nhLf.who ? 1 : 0); }

  // Numeric dimensions read better as "highest first" than "Z to A".
  function nhFfDirLabel(d, dir) {
    const numeric = ['year', 'added', 'duration', 'rating', 'books', 'progress', 'community'].indexOf(d) >= 0;
    if (dir < 0) return nhFfT(numeric ? 'mfDescNum' : 'mfDesc');
    return nhFfT(numeric ? 'mfAscNum' : 'mfAsc');
  }

  // Every control in the panel funnels through here, so this is the one place the
  // view needs saving from (#17). Clear-all lands here too, with empty state, which
  // is what drops the stored entry.
  function nhFfApply() {
    nhLf.viewSig = '';
    try { nhLfPersist(); } catch (e) {}
    try { nhLibFilter(); } catch (e) {}
    nhFfRender();
  }

  function nhFfClearAll() {
    nhLf.sort = '';
    nhLf.sorts = [];
    nhLf.filter = '';
    nhLf.filters = {};
    nhLf.who = '';
    nhLf.sub = null;
    const nat = nhLfNative();
    if (nat.fb !== 'all') {
      const patch = {};
      patch[nat.fbKey] = 'all';
      try { window.$nuxt.$store.dispatch('user/updateUserSettings', patch); } catch (e) {}
    }
    nhFfApply();
  }

  // ---- the toolbar pill ----
  function nhFfEnsurePill(toolbar) {
    // Park it where the native filter dropdown was, so the toolbar keeps its shape.
    let host = null;
    const fBtn = nhLfDropdowns(toolbar).filter;
    let w = fBtn ? fBtn.parentElement : null;
    while (w && w !== toolbar && !/(^|\s)h-9(\s|$)/.test(String(w.className))) w = w.parentElement;
    if (w && w !== toolbar && w.parentElement) host = w;
    let pill = toolbar.querySelector('#nh-ff-btn');
    // While books are being picked ABS takes its dropdowns away: the button stays on
    // the same line, just as far from the edge as it was.
    const line = toolbar.firstElementChild && toolbar.firstElementChild.id !== 'nh-ff-btn' ? toolbar.firstElementChild : toolbar;
    const rtl = document.documentElement.dir === 'rtl';
    const gap = (el) => { const a = line.getBoundingClientRect(), b = el.getBoundingClientRect(); return Math.round(rtl ? b.left - a.left : a.right - b.right); };
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.id = 'nh-ff-btn';
      pill.setAttribute('aria-haspopup', 'dialog');
      pill.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        nhFf.open = !nhFf.open;
        if (nhFf.open && nhLf.libId) { nhLfEnsureItems(nhLf.libId); nhRsItems(); nhCmItems(); }
        nhFfRender();
      });
      if (host && host.parentElement) host.parentElement.insertBefore(pill, host);
      else {
        line.appendChild(pill);
        pill.style.marginInlineStart = 'auto';
        const cs = getComputedStyle(line), pad = parseFloat(rtl ? cs.paddingLeft : cs.paddingRight) || 0;
        if (nhFf.edge > pad) pill.style.marginInlineEnd = (nhFf.edge - pad) + 'px';
      }
    } else if (host && host.parentElement && pill.nextElementSibling !== host) {
      // made before ABS drew its dropdowns: move it to their spot
      host.parentElement.insertBefore(pill, host);
      pill.style.marginInlineStart = pill.style.marginInlineEnd = '';
    }
    if (host && pill.offsetWidth) nhFf.edge = gap(pill);
    const n = nhFfCount();
    const levels = nhLf.sorts.length;
    if (pill.getAttribute('aria-expanded') !== String(!!nhFf.open)) pill.setAttribute('aria-expanded', String(!!nhFf.open));
    pill.classList.toggle('nh-ff-live', !!(n || levels));
    const sig = n + '|' + levels + '|' + nhFfT('mfButton');
    if (pill.dataset.sig !== sig) {
      pill.dataset.sig = sig;
      pill.innerHTML = NH_LF_ICONS.filter +
        '<span class="nh-ff-btn-lbl"></span>' +
        (n || levels ? '<span class="nh-ff-pip">' + (n + levels) + '</span>' : '');
      pill.querySelector('.nh-ff-btn-lbl').textContent = nhFfT('mfButton');
    }
    return pill;
  }

  // ---- chips: the active state, always visible, one click to drop ----
  function nhFfEnsureChips(toolbar) {
    let bar = toolbar.querySelector('#nh-ff-chips');
    const parts = [];
    nhLf.sorts.forEach((s, i) => parts.push({
      kind: 'sort', key: s.d,
      label: (i + 1) + '. ' + nhLfDimLabel(nhGsT(), s.d) + (s.opt ? ' (' + nhLfOptLabel(nhGsT(), s.d, s.opt) + ')' : '') + ' ' + (s.dir < 0 ? '↓' : '↑'),
    }));
    if (nhLf.filter) parts.push({ kind: 'rating', key: nhLf.filter, label: nhLfFilterLabel(nhGsT()) || nhLf.filter });
    if (nhLf.who) {
      const u = nhRsRaters().filter((x) => x.id === nhLf.who)[0];
      parts.push({ kind: 'who', key: nhLf.who, label: '★ ' + ((u && u.name) || '?') });
    }
    Object.keys(nhLf.filters).forEach((dim) => {
      (nhLf.filters[dim] || []).forEach((v) => parts.push({
        kind: 'dim', key: dim, val: v,
        label: nhLfValueLabel(nhGsT(), dim, v),
      }));
    });
    // ABS's own filter (a tag picked from the search dropdown, a genre from a
    // book page) used to be invisible AND unclearable once the panel hid the
    // native dropdown (#29). It is a chip like any other now.
    const natF = nhLfNative();
    if (natF.fb !== 'all') {
      const fvm = nhLfNativeVm('filter');
      parts.push({ kind: 'native', key: natF.fb, label: 'ABS: ' + ((fvm && fvm.selectedText) || natF.fb) });
    }
    if (!parts.length) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'nh-ff-chips';
      const pill = toolbar.querySelector('#nh-ff-btn');
      if (pill && pill.parentElement) pill.parentElement.insertBefore(bar, pill.nextSibling);
      else toolbar.appendChild(bar);
    }
    // The label is part of the signature: the native chip's text resolves a tick
    // after ABS's filter data lands.
    const sig = parts.map((p) => p.kind + ':' + p.key + ':' + (p.val || '') + ':' + p.label).join('|');
    if (bar.dataset.sig === sig) return;
    bar.dataset.sig = sig;
    bar.textContent = '';
    parts.forEach((p) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'nh-ff-chip' + (p.kind === 'sort' ? ' nh-ff-chip-sort' : '') + (p.kind === 'dim' && typeof p.val === 'string' && p.val.charAt(0) === NH_LF_NOT ? ' nh-ff-chip-not' : '');
      c.title = nhFfT('mfRemove') + ': ' + p.label;
      const t = document.createElement('span');
      t.textContent = p.label;
      c.appendChild(t);
      const x = document.createElement('i');
      x.textContent = '✕';
      c.appendChild(x);
      c.addEventListener('click', () => {
        if (p.kind === 'sort') {
          const i = nhLf.sorts.findIndex((s) => s.d === p.key);
          if (i >= 0) nhLf.sorts.splice(i, 1);
          nhLfSyncSortSig();
        } else if (p.kind === 'rating') {
          nhLf.filter = '';
        } else if (p.kind === 'who') {
          nhLf.who = '';
        } else if (p.kind === 'native') {
          const patch = {};
          patch[nhLfNative().fbKey] = 'all';
          nhLfNativePatch(patch);
        } else {
          const arr = nhLf.filters[p.key] || [];
          const i = arr.indexOf(p.val);
          if (i >= 0) arr.splice(i, 1);
          if (!arr.length) delete nhLf.filters[p.key];
        }
        nhFfApply();
      });
      bar.appendChild(c);
    });
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'nh-ff-chip nh-ff-chip-clear';
    clear.textContent = nhFfT('mfClear');
    clear.addEventListener('click', nhFfClearAll);
    bar.appendChild(clear);
  }

  // ---- the panel ----
  function nhFfPopEl() {
    let pop = document.getElementById('nh-ff-pop');
    if (pop) return pop;
    pop = document.createElement('div');
    pop.id = 'nh-ff-pop';
    pop.setAttribute('role', 'dialog');
    pop.innerHTML = '<div class="nh-ff-cols"><div class="nh-ff-col nh-ff-sortcol"></div><div class="nh-ff-col nh-ff-filtercol"></div></div><div class="nh-ff-foot"></div>';
    document.body.appendChild(pop);
    // Click-outside and Escape close it. Registered once, on the element's life.
    document.addEventListener('mousedown', (e) => {
      if (!nhFf.open) return;
      if (pop.contains(e.target)) return;
      if (e.target.closest && e.target.closest('#nh-ff-btn')) return;
      nhFf.open = false;
      nhFfRender();
    }, true);
    document.addEventListener('keydown', (e) => {
      if (nhFf.open && e.key === 'Escape') { nhFf.open = false; nhFfRender(); }
    });
    return pop;
  }

  function nhFfPosition(pop, pill) {
    const r = pill.getBoundingClientRect();
    pop.style.visibility = 'hidden';
    pop.style.display = 'block';
    const pw = pop.offsetWidth || 640;
    // Hangs from the pill's RIGHT edge (the pill lives on the right of the
    // toolbar, so left-aligning it threw the panel across the page), clamped so
    // it can never run off either side of the window.
    let left = Math.min(r.right - pw, window.innerWidth - pw - 12);
    if (left < 12) left = 12;
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(r.bottom + 8) + 'px';
    // The panel scrolls internally rather than growing past the viewport, the
    // same lesson as the edit modal (#14).
    pop.style.maxHeight = Math.max(240, window.innerHeight - r.bottom - 24) + 'px';
    pop.style.visibility = '';
  }

  function nhFfSortRows(col) {
    const T = nhGsT();
    col.textContent = '';
    const h = document.createElement('h3');
    h.textContent = nhFfT('mfSort');
    col.appendChild(h);
    const list = document.createElement('div');
    list.className = 'nh-ff-levels';
    const svm = nhLfNativeVm('sort');
    if (!nhLf.sorts.length && !svm) {
      const empty = document.createElement('p');
      empty.className = 'nh-ff-empty';
      empty.textContent = nhFfT('mfNoSort');
      list.appendChild(empty);
    }
    nhLf.sorts.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'nh-ff-level';
      const num = document.createElement('span');
      num.className = 'nh-ff-num';
      num.textContent = String(i + 1);
      row.appendChild(num);
      const lbl = document.createElement('span');
      lbl.className = 'nh-ff-lvl-lbl';
      lbl.textContent = nhLfDimLabel(T, s.d);
      row.appendChild(lbl);
      // direction toggle, spelled out, "Z to A" beats an arrow nobody decodes
      const ctl = document.createElement('div');
      ctl.className = 'nh-ff-lvl-ctl';
      const dir = document.createElement('button');
      dir.type = 'button';
      dir.className = 'nh-ff-dir';
      dir.textContent = (s.dir < 0 ? '↓ ' : '↑ ') + nhFfDirLabel(s.d, s.dir);
      dir.addEventListener('click', () => { s.dir = -s.dir; nhLfSyncSortSig(); nhFfApply(); });
      ctl.appendChild(dir);
      // Per-level option, currently only Author (surname order vs first-name order).
      const opts = NH_LF_SORT_OPTS[s.d];
      if (opts && opts.length > 1) {
        const ob = document.createElement('button');
        ob.type = 'button';
        ob.className = 'nh-ff-dir nh-ff-opt';
        ob.textContent = nhLfOptLabel(T, s.d, s.opt);
        ob.addEventListener('click', () => {
          const i2 = opts.findIndex((o) => (o.v || '') === (s.opt || ''));
          s.opt = opts[(i2 + 1) % opts.length].v || undefined;
          nhLfSyncSortSig();
          nhFfApply();
        });
        ctl.appendChild(ob);
      }
      row.appendChild(ctl);
      // precedence: move a level up, because pick order used to be the ONLY way
      const up = document.createElement('button');
      up.type = 'button';
      up.className = 'nh-ff-move';
      up.textContent = '↑';
      up.title = nhFfT('mfSort');
      up.disabled = i === 0;
      up.addEventListener('click', () => {
        if (i === 0) return;
        const tmp = nhLf.sorts[i - 1];
        nhLf.sorts[i - 1] = nhLf.sorts[i];
        nhLf.sorts[i] = tmp;
        nhLfSyncSortSig();
        nhFfApply();
      });
      row.appendChild(up);
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'nh-ff-rm';
      rm.textContent = '✕';
      rm.title = nhFfT('mfRemove');
      rm.addEventListener('click', () => { nhLf.sorts.splice(i, 1); nhLfSyncSortSig(); nhFfApply(); });
      row.appendChild(rm);
      list.appendChild(row);
    });
    // ABS's own sort, always the LAST level: the composed list is sorted level by
    // level and ties keep the server's order (#29). The panel hides ABS's dropdown,
    // so this row is where that order is seen and changed.
    if (svm) {
      const nat = nhLfNative();
      const row = document.createElement('div');
      row.className = 'nh-ff-level nh-ff-level-nat';
      const num = document.createElement('span');
      num.className = 'nh-ff-num';
      num.textContent = String(nhLf.sorts.length + 1);
      row.appendChild(num);
      const lbl = document.createElement('span');
      lbl.className = 'nh-ff-lvl-lbl';
      lbl.textContent = nhFfT('mfNoSort') + ': ' + (svm.selectedText || nat.ob);
      lbl.title = nhFfT('mfNoSort');
      row.appendChild(lbl);
      const ctl = document.createElement('div');
      ctl.className = 'nh-ff-lvl-ctl';
      const numeric = /year|duration|size|addedat|time|tracks|progress|sequence/i.test(nat.ob);
      const dir = document.createElement('button');
      dir.type = 'button';
      dir.className = 'nh-ff-dir';
      dir.textContent = (nat.od ? '↓ ' : '↑ ') + nhFfT(nat.od ? (numeric ? 'mfDescNum' : 'mfDesc') : (numeric ? 'mfAscNum' : 'mfAsc'));
      dir.addEventListener('click', () => {
        const p = {};
        p[nhLf.mode === 'series' ? 'seriesSortDesc' : 'orderDesc'] = !nat.od;
        nhLfNativePatch(p);
      });
      ctl.appendChild(dir);
      const ch = document.createElement('button');
      ch.type = 'button';
      ch.className = 'nh-ff-dir nh-ff-opt';
      ch.textContent = nhFfT('mfNatChange');
      ch.addEventListener('click', () => { nhFf.natOpen = !nhFf.natOpen; nhFfRender(); });
      ctl.appendChild(ch);
      row.appendChild(ctl);
      list.appendChild(row);
      if (nhFf.natOpen) {
        const menu = document.createElement('div');
        menu.className = 'nh-ff-addmenu';
        (svm.selectItems || svm.items || []).forEach((it) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = it.text;
          if (it.value === nat.ob) b.classList.add('nh-ff-cur');
          b.addEventListener('click', () => {
            const p = {};
            p[nhLf.mode === 'series' ? 'seriesSortBy' : 'orderBy'] = it.value;
            nhFf.natOpen = false;
            nhLfNativePatch(p);
          });
          menu.appendChild(b);
        });
        list.appendChild(menu);
      }
    }
    col.appendChild(list);

    const unused = nhFfSortDims().filter((d) => !nhLf.sorts.some((s) => s.d === d));
    if (unused.length) {
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'nh-ff-add';
      add.textContent = '+ ' + nhFfT('mfAddSort');
      add.addEventListener('click', () => { nhFf.addOpen = !nhFf.addOpen; nhFfRender(); });
      col.appendChild(add);
      if (nhFf.addOpen) {
        const menu = document.createElement('div');
        menu.className = 'nh-ff-addmenu';
        unused.forEach((d) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = nhLfDimLabel(T, d);
          b.addEventListener('click', () => {
            // rating and the other numeric axes start at "highest first"
            const def = ['rating', 'added', 'progress', 'books', 'community'].indexOf(d) >= 0 ? -1 : 1;
            nhLf.sorts.push({ d: d, dir: def });
            nhLfSyncSortSig();
            nhFf.addOpen = false;
            nhFfApply();
          });
          menu.appendChild(b);
        });
        col.appendChild(menu);
      }
    }
  }

  function nhFfFilterCol(col) {
    const T = nhGsT();
    col.textContent = '';
    const head = document.createElement('div');
    head.className = 'nh-ff-fhead';
    const h = document.createElement('h3');
    h.textContent = nhFfT('mfFilter');
    head.appendChild(h);
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'nh-ff-search';
    search.placeholder = nhFfT('mfSearch');
    search.value = nhFf.q;
    search.addEventListener('input', () => {
      nhFf.q = search.value;
      nhFfFilterCol(col);
      const s2 = col.querySelector('.nh-ff-search');
      if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); }
    });
    head.appendChild(search);
    col.appendChild(head);

    const body = document.createElement('div');
    body.className = 'nh-ff-facets';
    col.appendChild(body);

    if (!nhLf.items) {
      const p = document.createElement('p');
      p.className = 'nh-ff-empty';
      p.textContent = nhFfT('mfLoading');
      body.appendChild(p);
      return;
    }

    const q = nhFf.q.trim().toLowerCase();
    const section = (key, title, rows, exclusive) => {
      if (!rows.length) return;
      const wrap = document.createElement('div');
      wrap.className = 'nh-ff-sec';
      const hd = document.createElement('button');
      hd.type = 'button';
      hd.className = 'nh-ff-sec-h';
      // A search collapses nothing: if you typed, you want to see the matches.
      const open = q ? true : (nhFf.openDims[key] !== undefined ? nhFf.openDims[key] : (key === 'rating' || key === 'who' || key === 'progress' || key === 'format' || key === 'community'));
      hd.innerHTML = '<span class="nh-ff-caret">' + (open ? '▾' : '▸') + '</span>';
      const ht = document.createElement('span');
      ht.textContent = title;
      hd.appendChild(ht);
      const chosen = key === 'rating' ? (nhLf.filter ? 1 : 0) : key === 'who' ? (nhLf.who ? 1 : 0) : (nhLf.filters[key] || []).length;
      if (chosen) {
        const b = document.createElement('span');
        b.className = 'nh-ff-secn';
        b.textContent = String(chosen);
        hd.appendChild(b);
      }
      hd.addEventListener('click', () => {
        nhFf.openDims[key] = !open;
        nhFfFilterCol(col);
      });
      wrap.appendChild(hd);
      if (open) {
        const ul = document.createElement('div');
        ul.className = 'nh-ff-vals';
        const cap = nhFf.showAll[key] ? rows.length : 10;
        rows.slice(0, cap).forEach((r) => {
          const lab = document.createElement('label');
          lab.className = 'nh-ff-val' + (r.not ? ' nh-ff-val-not' : '');
          const cb = document.createElement('input');
          cb.type = exclusive ? 'radio' : 'checkbox';
          if (exclusive) cb.name = 'nh-ff-' + key;
          cb.checked = r.on || !!r.not;
          cb.addEventListener('change', r.toggle);
          lab.appendChild(cb);
          const t = document.createElement('span');
          t.className = 'nh-ff-vlbl';
          t.textContent = r.label;
          lab.appendChild(t);
          if (r.n !== undefined) {
            const n = document.createElement('span');
            n.className = 'nh-ff-vn';
            n.textContent = String(r.n);
            lab.appendChild(n);
          }
          ul.appendChild(lab);
        });
        if (rows.length > cap) {
          const more = document.createElement('button');
          more.type = 'button';
          more.className = 'nh-ff-more';
          more.textContent = nhFfT('mfMore').replace('{n}', rows.length);
          more.addEventListener('click', () => { nhFf.showAll[key] = true; nhFfFilterCol(col); });
          ul.appendChild(more);
        }
        wrap.appendChild(ul);
      }
      body.appendChild(wrap);
    };

    // Rating is single-choice (the engine models it as one value), so it renders
    // as radios and re-clicking the chosen one clears it.
    const ratingRows = (nhLfRatingsOn() ? NH_LF_FILTERS : []).map((k) => ({
      label: k === 'rated' ? (T.lfRated || PANEL_T.en.lfRated) : k === 'unrated' ? (T.lfUnrated || PANEL_T.en.lfUnrated) : k === 'min4' ? '4★+' : '3★+',
      on: nhLf.filter === k,
      toggle: () => { nhLf.filter = nhLf.filter === k ? '' : k; nhFfApply(); },
    })).filter((r) => !q || r.label.toLowerCase().indexOf(q) >= 0);
    section('rating', T.lfSort || PANEL_T.en.lfSort, ratingRows, true);

    // Whose ratings (#23): scopes the rating sort AND the quick-filters above to
    // one person's stars. Only offered once a second rater exists, with a single
    // rater the average IS that person. Counted against THIS library's items so
    // nobody is offered where they have nothing to show.
    let within = null;
    if (nhLf.items) {
      within = new Set();
      nhLf.items.forEach((li) => {
        if (nhLf.mode === 'series') (li.books || []).forEach((bk) => within.add(bk.id || bk.libraryItemId));
        else within.add(li.id);
      });
    }
    const raters = nhLfRatingsOn() ? nhRsRaters(within) : [];
    // Offered from ONE rater up (was >= 2): in a library where only one person
    // has rated, the whole section vanished and the person filter read as
    // broken (Pawel's My Audiobooks). Filtering to one person's books is
    // useful even when the averages equal their stars.
    if (raters.length >= 1 || nhLf.who) {
      const whoRows = [{
        label: T.lfEveryone || PANEL_T.en.lfEveryone,
        on: !nhLf.who,
        toggle: () => { nhLf.who = ''; nhFfApply(); },
      }].concat(raters.map((u) => ({
        // admin view: masked raters keep their name but carry the opted-out tag
        label: u.name + (u.anon ? ' · ' + (nhFfT('socOpted')) : ''),
        n: u.n,
        on: nhLf.who === u.id,
        toggle: () => {
          nhLf.who = nhLf.who === u.id ? '' : u.id;
          // Picking a person with no rating filter or sort active would change
          // nothing visible (Pawel hit exactly that), so it implies "Rated":
          // choosing monika means "show me monika's books". Explicit state, the
          // radio above lights up, and any other rating choice is left alone.
          if (nhLf.who && !nhLf.filter && !nhLf.sorts.some((s) => s.d === 'rating')) nhLf.filter = 'rated';
          nhFfApply();
        },
      }))).filter((r) => !q || r.label.toLowerCase().indexOf(q) >= 0);
      section('who', T.lfWho || PANEL_T.en.lfWho, whoRows, true);
    }

    // #39: off -> ticked -> "not" -> off. A value of type number (none so far)
    // cannot carry the prefix, so it simply toggles.
    nhFfDims().forEach((dim) => {
      const vals = nhLfValues(dim, T);
      const rows = vals.map((o) => {
        const notV = typeof o.v === 'string' ? NH_LF_NOT + o.v : null;
        const cur = nhLf.filters[dim] || [];
        const isNot = notV != null && cur.indexOf(notV) >= 0;
        return {
          label: isNot ? nhLfValueLabel(T, dim, notV) : nhLfValueLabel(T, dim, o.v),
          // searching finds a value by its own name, ticked or not
          find: nhLfValueLabel(T, dim, o.v),
          n: o.n,
          on: cur.indexOf(o.v) >= 0,
          not: isNot,
          toggle: () => {
            const arr = nhLf.filters[dim] = (nhLf.filters[dim] || []);
            const i = arr.indexOf(o.v), j = notV != null ? arr.indexOf(notV) : -1;
            if (i >= 0) { arr.splice(i, 1); if (notV != null) arr.push(notV); }
            else if (j >= 0) arr.splice(j, 1);
            else arr.push(o.v);
            if (!arr.length) delete nhLf.filters[dim];
            nhFfApply();
          },
        };
      }).filter((r) => !q || String(r.find).toLowerCase().indexOf(q) >= 0);
      section(dim, nhLfDimLabel(T, dim), rows, false);
    });

    // how to say "not" (#39), once, above the lists
    if (body.children.length && !q) {
      const tip = document.createElement('p');
      tip.className = 'nh-ff-tip';
      tip.textContent = nhFfT('mfNotHint');
      body.insertBefore(tip, body.firstChild);
    }

    if (!body.children.length) {
      const p = document.createElement('p');
      p.className = 'nh-ff-empty';
      p.textContent = nhFfT('mfNoValues');
      body.appendChild(p);
    }
  }

  // IDEMPOTENT, and it has to stay that way (GitHub #17). This runs on the tick.
  // The first version rebuilt the whole footer every call, which mutated the DOM,
  // which retriggered the mutation-observer tick, which rebuilt it again: the Done
  // button was being replaced ~14 times a second. A click needs mousedown AND
  // mouseup on the SAME element, so a real press (60ms and up) never produced a
  // click and Done looked dead. A synthetic .click() still worked, which is why the
  // probe passed. Build the buttons ONCE, then only touch the count text.
  function nhFfFoot(foot) {
    let info = foot.querySelector(':scope > .nh-ff-info');
    if (!info) {
      foot.textContent = '';
      info = document.createElement('span');
      info.className = 'nh-ff-info';
      foot.appendChild(info);
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'nh-ff-foot-btn';
      clear.textContent = nhFfT('mfClear');
      clear.addEventListener('click', nhFfClearAll);
      foot.appendChild(clear);
      const done = document.createElement('button');
      done.type = 'button';
      done.className = 'nh-ff-foot-btn nh-ff-done';
      done.textContent = nhFfT('mfDone');
      done.addEventListener('click', () => { nhFf.open = false; nhFfRender(); });
      foot.appendChild(done);
    }
    const txt = (nhLf.view && nhLf.items)
      ? nhFfT('mfShowing').replace('{n}', nhLfOnce(nhLf.view).length).replace('{t}', nhLfOnce(nhLf.items).length)
      : '';
    if (info.textContent !== txt) info.textContent = txt;
  }

  // Full rebuild. Only ever from a user action or a real data change, see nhFfSync.
  function nhFfRender() {
    const toolbar = nh3Toolbar();
    if (!toolbar) return;
    const pill = nhFfEnsurePill(toolbar);
    nhFfEnsureChips(toolbar);
    const pop = nhFfPopEl();
    if (!nhFf.open) { pop.style.display = 'none'; return; }
    nhFfSortRows(pop.querySelector('.nh-ff-sortcol'));
    nhFfFilterCol(pop.querySelector('.nh-ff-filtercol'));
    nhFfFoot(pop.querySelector('.nh-ff-foot'));
    nhFfPosition(pop, pill);
  }
  // The TICK path. Keeps the pill and chips current (both no-op unless their
  // signature changed) and re-anchors an open panel, but never touches the panel's
  // contents, rebuilding those 500ms apart would rip focus out of the search box
  // mid-word and reset every collapsed section under the user's hands.
  function nhFfSync() {
    const toolbar = nh3Toolbar();
    if (!toolbar) return;
    const pill = nhFfEnsurePill(toolbar);
    nhFfEnsureChips(toolbar);
    const pop = document.getElementById('nh-ff-pop');
    if (!pop) return;
    if (!nhFf.open) { pop.style.display = 'none'; return; }
    nhFfPosition(pop, pill);
    // Only the footer's live count is cheap enough to refresh every tick, and it
    // holds no focusable state.
    nhFfFoot(pop.querySelector('.nh-ff-foot'));
  }

  // Tear the whole surface down, leaving the route, or switching to classic mode.
  function nhFfTeardown() {
    nhFf.open = false;
    nhFf.addOpen = false;
    nhFf.natOpen = false;
    const pop = document.getElementById('nh-ff-pop');
    if (pop) pop.style.display = 'none';
    document.querySelectorAll('#nh-ff-btn, #nh-ff-chips').forEach((n) => n.remove());
    nh3Cls(document.body, 'remove', 'nh-ff-active');
    document.querySelectorAll('.nh-ff-nat').forEach((n) => n.classList.remove('nh-ff-nat'));
  }

  // Mark ABS's two dropdown wrappers so CSS can hide them while our panel owns
  // the toolbar. Marking (not removing) keeps Vue's own DOM intact, so classic
  // mode is one class away and nothing has to be rebuilt.
  function nhFfHideNative(toolbar) {
    const dd = nhLfDropdowns(toolbar);
    [dd.filter, dd.sort].forEach((btn) => {
      if (!btn) return;
      let w = btn.parentElement;
      while (w && w !== toolbar && !/(^|\s)h-9(\s|$)/.test(String(w.className))) w = w.parentElement;
      if (w && w !== toolbar && !w.classList.contains('nh-ff-nat')) w.classList.add('nh-ff-nat');
    });
    nh3Cls(document.body, 'add', 'nh-ff-active');
  }

  function nhLibFilter() {
    const m = location.pathname.match(/\/library\/([^/]+)\/(?:items|(series))\/?$/);
    if (!m) {
      nhLfReset();
      // Forget which library we were on, so coming BACK counts as a change and the
      // saved view is restored (#17). Without this, leaving the shelf cleared the
      // state while libId stayed put, so re-entry took the "nothing changed" path
      // and the sort was silently gone. A reload worked, which made it look like
      // persistence was fine.
      nhLf.libId = null;
      nhLf.mode = null;
      return;
    }
    const libId = m[1];
    const mode = m[2] ? 'series' : 'items';
    // ratings going on or off counts as a change too: the saved view comes back
    // without, or again with, its rating sort and filter
    const rated = nhLfRatingsOn();
    if (nhLf.libId !== libId || nhLf.mode !== mode || nhLf.rated !== rated) {
      if (!rated) nhLf.who = '';
      nhLf.rated = rated;
      nhLf.libId = libId;
      nhLf.mode = mode;
      nhLf.items = null;
      nhLf.itemsKey = '';
      nhLf.fetching = false;
      nhLfReset();
      nhLfRestore(libId, mode);
    }
    const toolbar = nh3Toolbar();
    const bookshelf = nh3GridHost();
    if (!toolbar || !bookshelf) return;
    const T = nhGsT();

    // v2.1: one panel instead of two dropdowns, unless the user asked for the
    // classic menus back. Only ONE of the two surfaces is ever wired up.
    if (nhFfOn()) {
      nhFfHideNative(toolbar);
      // Redraw an OPEN panel only when the data behind it changes (the item list
      // arriving, ratings refreshing). Everything else is the cheap sync path.
      const dataSig = ((nhLf.items || []).length) + '|' + nhRs.sig + '|' + nhCm.sig + '|' + nhLf.mode + '|' + (nhLf.libId || '');
      if (nhFf.open && nhFf.dataSig !== dataSig) {
        nhFf.dataSig = dataSig;
        nhFfRender();
      } else {
        nhFf.dataSig = dataSig;
        nhFfSync();
      }
    } else {
      nhFfTeardown();
      nhLfInjectMenus(toolbar, T);
      nhLfButtonLabels(toolbar, T);
    }

    const active = !!(nhLf.sort || nhLf.filter || nhLfFxSig());
    const vm = bookshelf.__vue__;
    const natNow = nhLfNative();

    // Pawel: after applying a filter the grid sometimes sits with far too much side
    // margin, and applying a second one puts it right, a stale column/padding
    // calculation in ABS's LazyBookshelf, which only recomputes on resize.
    //
    // This used to fire a GLOBAL synthetic window resize 320ms later. That was the
    // "everything shows and then reloads all elements" flicker: 320ms lands AFTER the
    // page mask has lifted, and ABS answers a resize by destroying and re-creating
    // every card and every cover <img> in full view (measured: 36 tagged cards and 36
    // tagged imgs all replaced). On a real server that also re-requests every visible
    // cover. A global resize additionally re-lays the appbar, player and modals.
    //
    // Now: nudge ONLY this shelf, promptly, and behind the shelf mask so the rebuild
    // is never seen. The underlying stale-width cause is separately prevented by
    // `scrollbar-gutter: stable` (core.js), this stays as belt-and-braces for
    // browsers that lack scrollbar-gutter support.
    // natNow exposes `od`, not `desc`, the old `natNow.desc` was permanently
    // undefined, so sort-direction changes never registered here at all.
    const natSig = natNow.fb + '|' + natNow.ob + '|' + (natNow.od ? 1 : 0) + '|' + (nhLf.filter || '') + '|' + (nhLf.sort || '') + '|' + nhLfFxSig();
    if (nhLf.natSig !== undefined && nhLf.natSig !== natSig) {
      clearTimeout(nhLf.relayoutT);
      nhLf.relayoutT = setTimeout(() => {
        try {
          const bs2 = nh3GridHost();
          const v = bs2 && bs2.__vue__;
          if (!v) return;
          nhMaskShelfForRebuild();
          if (typeof v.setCardSize === 'function') {
            Promise.resolve(v.setCardSize())
              .then(() => { try { if (v.executeRebuild) v.executeRebuild(); } catch (e) {} })
              .catch(() => {});
          } else if (typeof v.executeRebuild === 'function') {
            v.executeRebuild();
          }
        } catch (e) {}
      }, 60);
    }
    nhLf.natSig = natSig;

    // pill host: directly LEFT of the filter dropdown
    const hostEl = (function () {
      const fBtn2 = nhLfDropdowns(toolbar).filter;
      let host = fBtn2 ? fBtn2.parentElement : null;
      while (host && host !== toolbar && !/(^|\s)h-9(\s|$)/.test(String(host.className))) host = host.parentElement;
      return (host && host !== toolbar && host.parentElement) ? host : null;
    })();

    // clear-all ✕: shown whenever ANY filter is active (rating or native).
    // The new panel carries its own Clear, in the chip row and in the footer, so
    // the toolbar ✕ would just be a third one.
    let clr = toolbar.querySelector('.nh-lf-clearx');
    const showClear = !nhFfOn() && !!(active || natNow.fb !== 'all');
    if (showClear && !clr && hostEl) {
      clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'nh-lf-clearx';
      clr.textContent = '✕';
      clr.title = T.lfClear || PANEL_T.en.lfClear;
      clr.addEventListener('click', () => {
        nhLf.sort = '';
        nhLf.sorts = [];
        nhLf.filter = '';
        nhLf.filters = {};
        nhLf.sub = null;
        nhLf.viewSig = '';
        const nat2 = nhLfNative();
        if (nat2.fb !== 'all') {
          const patch = {};
          patch[nat2.fbKey] = 'all';
          try { window.$nuxt.$store.dispatch('user/updateUserSettings', patch); } catch (e) {}
        }
        try { nhLfPersist(); } catch (e) {} // clearing is a choice worth remembering too
        nhLibFilter();
      });
      hostEl.parentElement.insertBefore(clr, hostEl);
    } else if (!showClear && clr) {
      clr.remove();
    }

    // count pill shows for RATING filters and for native filters alike (user
    // request, the N / M readout shouldn't disappear for plain native filters)
    let cnt = toolbar.querySelector('.nh-lf-count');
    const showCnt = !!(active || natNow.fb !== 'all');
    if (!showCnt && cnt) { cnt.remove(); cnt = null; }
    if (showCnt && !cnt) {
      cnt = document.createElement('span');
      cnt.className = 'nh-lf-count';
      if (hostEl) hostEl.parentElement.insertBefore(cnt, clr && clr.parentElement ? clr : hostEl);
      else toolbar.appendChild(cnt);
    }
    if (!active) {
      if (cnt) {
        // native-only filter: shelf total / library total
        nhLfEnsureLibTotal(libId);
        const tp = toolbar.querySelector('p > span');
        const shown = tp ? ((tp.textContent.match(/[\d.,\s]+/) || ['…'])[0].trim() || '…') : '…';
        const cntTxt = shown + ' / ' + (nhLf.libTotal === null ? '…' : nhLf.libTotal);
        if (cnt.textContent !== cntTxt) cnt.textContent = cntTxt;
      }
      nhLfRelease(vm);
      return;
    }

    // items list composed WITH the native filter/sort (server-side)
    const key = nhLfEnsureItems(libId).key;
    // Ratings only gate the view when a level or filter needs them (#29): a
    // server whose ratings call keeps failing used to leave the native shelf up
    // for good, which reads as "my sort does nothing, ABS's title order wins".
    const rsReady = nhRsItems();
    const needRs = !!(nhLf.filter || nhLf.who || nhLf.sorts.some((s) => s.d === 'rating'));
    const cmReady = nhCmItems();
    const needCm = !!(nhLf.filters.community || nhLf.sorts.some((s) => s.d === 'community'));
    if (!nhLf.items || (needRs && !rsReady) || (needCm && !cmReady)) { nhTxt(cnt, '…'); return; } // native shelf stays until ready

    // Build the composed view (full minified item objects, the same shape the
    // shelf fetches itself, so it can render them natively).
    const viewSig = key + '|' + nhLf.sort + '|' + nhLf.filter + '|' + nhLf.who + '|' + nhLfFxSig() + '|' + nhRs.sig + '|' + nhCm.sig;
    if (nhLf.viewSig !== viewSig) {
      nhLf.viewSig = viewSig;
      // series rating = mean of its rated books' averages (same math as the
      // series header); n = how many of its books are rated
      let list = nhLf.items.map((li) => {
        if (nhLf.mode === 'series') {
          let sum = 0, n = 0;
          (li.books || []).forEach((bk) => {
            const r2 = nhRsAvgFor(bk.id, nhLf.who);
            if (r2) { sum += r2.avg; n++; }
          });
          return { e: li, t: li.name || '', avg: n ? sum / n : -1, n: n };
        }
        const r = nhRsAvgFor(li.id, nhLf.who);
        return { e: li, t: ((li.media && li.media.metadata) || {}).title || '', avg: r ? r.avg : -1, n: r ? r.n : 0 };
      });
      // Stacked dimension filters: OR within a dimension, AND across dimensions
      // (and with the native filter, applied server-side in the items fetch).
      // A "not" value (#39) leaves out every book that has it.
      const fxKeys = Object.keys(nhLf.filters).filter((k) => nhLf.filters[k] && nhLf.filters[k].length);
      if (fxKeys.length) {
        const pg = fxKeys.indexOf('progress') >= 0 ? nhLfProgressMap() : null;
        list = list.filter((x) => fxKeys.every((k) => nhLfPass(nhLf.filters[k], nhLfItemVals(k, x.e, pg))));
      }
      if (nhLf.filter === 'rated') list = list.filter((x) => x.n);
      else if (nhLf.filter === 'unrated') list = list.filter((x) => !x.n);
      else if (nhLf.filter === 'min4') list = list.filter((x) => x.avg >= 4);
      else if (nhLf.filter === 'min3') list = list.filter((x) => x.avg >= 3);
      // Multi-level sort: compare level by level in pick order; final tiebreak
      // is title A→Z. Series is a composite level (name, then sequence, with
      // standalones interleaving by title, Plex-style); a book with no value
      // for a level sorts last within it.
      if (nhLf.sorts.length) {
        const pgS = nhLf.mode === 'series' ? nhLfProgressMap() : null;
        list.forEach((x) => {
          if (nhLf.mode === 'series') {
            const ids = (x.e.books || []).map((b) => b.id || b.libraryItemId).filter(Boolean);
            const done = ids.filter((id) => pgS[id] === 'finished').length;
            x.k = {
              title: String(x.t || '').toLowerCase(),
              rating: x.avg,
              books: ids.length,
              // fraction finished, so a half-read series sorts between the two ends
              progress: ids.length ? done / ids.length : 0,
            };
            return;
          }
          const md = nhLfMeta(x.e);
          const sk = nhLfSeriesKey(md);
          x.k = {
            author: String(md.authorNameLF || md.authorName || '').toLowerCase(),
            // "Charles Dickens" rather than "Dickens, Charles", the Author level
            // can be sorted either way.
            authorFirst: String(md.authorName || md.authorNameLF || '').toLowerCase(),
            seriesG: sk.group, seriesQ: sk.seq,
            title: String(md.titleIgnorePrefix || md.title || x.t || '').toLowerCase(),
            year: parseInt(md.publishedYear, 10) || Infinity,
            added: x.e.addedAt || 0,
            duration: (x.e.media && x.e.media.duration) || 0,
            narrator: String(md.narratorName || '').toLowerCase() || '￿',
            rating: x.avg,
            community: nhCmScore(x.e.id),
            communityN: nhCmCount(x.e.id),
            communityTrust: nhCmTrust(x.e.id),
          };
        });
        // Takes the LEVEL, not just the dimension name, because a level can carry
        // an option (Author by surname vs by first name).
        const one = (a, b, lvl) => {
          const d = lvl.d;
          if (d === 'series') return a.k.seriesG.localeCompare(b.k.seriesG) || (a.k.seriesQ === b.k.seriesQ ? 0 : (a.k.seriesQ < b.k.seriesQ ? -1 : 1)) || a.k.title.localeCompare(b.k.title);
          if (d === 'community') {
            // trust: few ratings count less (#37). Plain: the average, and a
            // tie (two books at 5.0) goes to the one more people rated.
            if (lvl.opt === 'trust') return a.k.communityTrust === b.k.communityTrust ? 0 : (a.k.communityTrust < b.k.communityTrust ? -1 : 1);
            if (a.k.community !== b.k.community) return a.k.community < b.k.community ? -1 : 1;
            return a.k.communityN === b.k.communityN ? 0 : (a.k.communityN < b.k.communityN ? -1 : 1);
          }
          const key = (d === 'author' && lvl.opt === 'first') ? 'authorFirst' : d;
          if (key === 'author' || key === 'authorFirst' || key === 'narrator' || key === 'title') {
            return String(a.k[key] || '').localeCompare(String(b.k[key] || ''));
          }
          return a.k[key] === b.k[key] ? 0 : (a.k[key] < b.k[key] ? -1 : 1);
        };
        list.sort((a, b) => {
          for (const s2 of nhLf.sorts) {
            const c = one(a, b, s2) * (s2.dir < 0 ? -1 : 1);
            if (c) return c;
          }
          // Stable sort: a tie keeps ABS's own order, the last row in the panel (#29).
          return 0;
        });
      }
      nhLf.view = list.map((x) => x.e);
      nhLf.needReset = true;
    }
    const shown = nhLfOnce(nhLf.view);
    nhTxt(cnt, shown.length + ' / ' + nhLfOnce(nhLf.items).length);

    // ABS 3: its grid is fed by the Next server, so the composed list gets our own
    // grid in its place (nh3LfGrid), same cards, badges and play button.
    if (nhLf.needReset) nhLf.needReset = false;
    nh3LfGrid(shown, nhLf.mode);
    nhLfEmptyState(nhLf.view.length === 0);
  }

  // A filter that matches nothing is not an empty library. ABS only knows the
  // shelf came back with no rows, so it offers "scan" and "add books", wrong and
  // alarming when you simply filtered to rated books and have not rated any.
  // Ours says what actually happened and offers the one useful action.
  function nhLfEmptyState(on) {
    const bs = nh3GridHost();
    nh3Cls(document.body, 'toggle', 'nh-lf-none', !!on);
    let el = document.getElementById('nh-lf-none');
    if (!on || !bs) { if (el) el.remove(); return; }
    if (el && el.parentElement === bs) return;
    const T = nhGsT();
    el = el || document.createElement('div');
    el.id = 'nh-lf-none';
    el.textContent = '';
    const p = document.createElement('p');
    p.className = 'nh-lf-none-t';
    p.textContent = T.lfNone || PANEL_T.en.lfNone;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nh-lf-none-btn';
    b.textContent = T.lfClear || PANEL_T.en.lfClear;
    // Clear means ALL of it: a native filter (Progress etc.) kept the shelf
    // empty after our rating filter was gone, and the button looked broken.
    b.addEventListener('click', () => {
      try {
        const nat = nhLfNative();
        if (nat.fb !== 'all') {
          const patch = {};
          patch[nat.fbKey] = 'all';
          window.$nuxt.$store.dispatch('user/updateUserSettings', patch);
        }
      } catch (e) {}
      try { nhLfReset(); } catch (e) {}
    });
    el.appendChild(p); el.appendChild(b);
    bs.appendChild(el);
  }


  // ######## ported from ABS 2: server ranking (lines 12035-12258) ########
  // ===================== ADMIN STATS: FAMILY SCOREBOARD + DRILL-DOWN (A11) =====================
  // On /config/stats, admins get a "Family Scoreboard" card at the top: every
  // user ranked by listening time (week/month/year/all), each row opening a
  // per-user drill-down. Data via the admin-authorized /api/users/<id>/
  // listening-stats endpoint (same shape as /api/me/listening-stats).
  const nhSb = { fetching: false, tries: 0, users: null, stats: {}, period: 'week', renderedSig: '' };

  // Big listening totals read better as days + hours than as a four-digit hour
  // count, so anything past a day formats as "5d 3h" and the plain hour figure
  // is kept as a second line underneath (nhSbSub) for comparing users.
  function nhSbFmt(secs) {
    // Round to minutes FIRST and carry upward, rounding each unit separately
    // produced "12h 60m".
    let m = Math.round(Math.max(0, secs || 0) / 60);
    const d = Math.floor(m / 1440); m -= d * 1440;
    const h = Math.floor(m / 60); m -= h * 60;
    if (d > 0) return d + 'd ' + h + 'h';
    if (h > 0) return h + 'h ' + m + 'm';
    return m + 'm';
  }
  function nhSbHours(secs) {
    const h = (secs || 0) / 3600;
    return (h >= 10 ? Math.round(h) : Math.round(h * 10) / 10) + ' h';
  }
  // Second line: the overall hour count, on EVERY value with any time in it.
  // It used to appear only past a full day, which made Week/Month tiles read
  // differently from Year/All time (Pawel: all levels should show hours).
  function nhSbSub(secs) { return (secs || 0) > 0 ? nhSbHours(secs) : ''; }
  function nhSbPeriodTotal(stats, period) {
    if (!stats) return 0;
    if (period === 'all') return stats.totalTime || 0;
    const days = stats.days || {};
    const n = period === 'week' ? 7 : (period === 'month' ? 30 : 365);
    const now = Date.now(); let sum = 0;
    for (let i = 0; i < n; i++) { const ds = new Date(now - i * 86400000).toISOString().slice(0, 10); sum += days[ds] || 0; }
    return sum;
  }

  // Profile photos: served from /data/nh/user-avatars via the proxy; the
  // {userId: ext} map arrives with the series-meta payload (nhSc.avatars).
  // The photo layers OVER the initial-letter avatar, on 404 the img removes
  // itself and the letter simply shows again.
  function nhAvatarUrl(uid) {
    const ext = nhSc.avatars && uid ? nhSc.avatars[uid] : null;
    return ext ? '/_nh/user-avatars/' + uid + '.' + ext + (nhSc.ts ? '?v=' + nhSc.ts : '') : null;
  }
  function nhAvatarInto(el, uid) {
    const url = nhAvatarUrl(uid);
    if (!url) return;
    const img = document.createElement('img');
    img.alt = '';
    img.src = url;
    img.addEventListener('error', () => img.remove());
    el.appendChild(img);
  }
  // Photos are shown in circles, so a non-square upload has to become square
  // somewhere. Doing it in the browser at upload time (rather than leaning on
  // object-fit at every render site) means the stored file is already correct
  // and NOTHING can stretch it later:
  //   • near-square           -> crop, biased up a little so faces survive
  //   • clearly non-square    -> the whole photo, centred on a blurred copy of
  //                              itself, so no part of it is cut away
  // Output is capped at 640px (the largest circle we draw is 62px, even at 4x
  // DPR that is plenty) which also keeps every upload well under the 2MB limit.
  const NH_AV_SIDE = 640;
  const NH_AV_CROP_RATIO = 1.35; // beyond this, padding beats cropping
  function nhAvatarNormalize(file, cb) {
    if (!file || !/^image\//.test(file.type || '') || /svg/.test(file.type || '')) { cb(file); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    const done = (out) => { URL.revokeObjectURL(url); cb(out || file); };
    img.onerror = () => done(null);
    img.onload = function () {
      try {
        const w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) { done(null); return; }
        const ratio = Math.max(w, h) / Math.min(w, h);
        if (ratio <= 1.02 && Math.max(w, h) <= NH_AV_SIDE) { done(null); return; } // already fine, keep the original bytes
        const side = Math.min(NH_AV_SIDE, Math.max(w, h));
        const c = document.createElement('canvas');
        c.width = side; c.height = side;
        const x = c.getContext('2d');
        if (ratio <= NH_AV_CROP_RATIO) {
          const s = Math.min(w, h);
          // Portraits: take the crop from 30% down rather than dead centre,           // heads sit in the top half of most photos.
          const sx = (w - s) / 2;
          const sy = h > w ? (h - s) * 0.3 : (h - s) / 2;
          x.drawImage(img, sx, sy, s, s, 0, 0, side, side);
        } else {
          const cov = Math.max(side / w, side / h);
          try { x.filter = 'blur(18px)'; } catch (e) {}
          x.drawImage(img, (side - w * cov) / 2, (side - h * cov) / 2, w * cov, h * cov);
          try { x.filter = 'none'; } catch (e) {}
          x.fillStyle = 'rgba(20,17,13,0.45)';
          x.fillRect(0, 0, side, side);
          const con = Math.min(side / w, side / h);
          x.drawImage(img, (side - w * con) / 2, (side - h * con) / 2, w * con, h * con);
        }
        const png = /png/i.test(file.type);
        c.toBlob((b) => done(b), png ? 'image/png' : 'image/jpeg', 0.92);
      } catch (e) { done(null); }
    };
    img.src = url;
  }

  // Upload/remove a photo through the njs endpoint (raw bytes; server sniffs
  // the type). forUser only works for admins, the server enforces it.
  function nhAvatarSave(rawFile, uid, cb) {
    if (!rawFile) return;
    nhAvatarNormalize(rawFile, (file) => nhAvatarPut(file, uid, cb));
  }
  function nhAvatarPut(file, uid, cb) {
    if (!file) { cb(false); return; }
    if (file.size > 2 * 1024 * 1024) { cb(false, 'size'); return; }
    const tok = window.__NH_TOKEN || getTokenNH();
    fetch('/_nh/api/avatar-admin?forUser=' + encodeURIComponent(uid), {
      method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/octet-stream' }, body: file
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || !j.ext) { cb(false); return; }
        if (!nhSc.avatars) nhSc.avatars = {};
        nhSc.avatars[uid] = j.ext;
        nhScBump();
        nhSb.renderedSig = '';
        cb(true);
      })
      .catch(() => cb(false));
  }
  function nhAvatarClear(uid, cb) {
    const tok = window.__NH_TOKEN || getTokenNH();
    fetch('/_nh/api/avatar-admin?forUser=' + encodeURIComponent(uid), { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } })
      .then((r) => {
        if (!r.ok) { cb(false); return; }
        if (nhSc.avatars) delete nhSc.avatars[uid];
        nhScBump();
        nhSb.renderedSig = '';
        cb(true);
      })
      .catch(() => cb(false));
  }

  function nhStatsUserModal(user) {
    const stats = nhSb.stats[user.id];
    const T = nhGsT();
    const old = document.getElementById('nh-us-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-us-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const hleft = document.createElement('span'); hleft.className = 'nh-us-hleft';
    const hav = document.createElement('span'); hav.className = 'nh-av-prev nh-us-hav'; hav.textContent = (user.username || '?').charAt(0).toUpperCase();
    nhAvatarInto(hav, user.id);
    const title = document.createElement('span'); title.textContent = user.username;
    hleft.appendChild(hav); hleft.appendChild(title);
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×'; x.addEventListener('click', close);
    head.appendChild(hleft); head.appendChild(x); box.appendChild(head);

    const goal = nh3GoalOf(user.id);
    if (goal) {
      const g = document.createElement('div'); g.className = 'nh-us-goal';
      g.innerHTML = '<i>' + nh3Ring(goal.n, goal.g, 44) + (goal.n >= goal.g ? NH3.icon('military_tech') : '') + '</i><div><b></b><small></small></div>';
      g.querySelector('b').textContent = panelT().goTitle.replace('{0}', new Date().getFullYear()) + ': ' + goal.n + ' / ' + goal.g;
      g.querySelector('small').textContent = nh3GoalSay(goal.n, goal.g);
      box.appendChild(g);
    }
    if (!stats) {
      const p = document.createElement('div'); p.className = 'nh-sb-loading'; p.textContent = '…'; box.appendChild(p);
    } else {
      const tiles = document.createElement('div'); tiles.className = 'nh-us-tiles';
      const mk = (val, lab, sub) => {
        const t = document.createElement('div'); t.className = 'nh-us-tile';
        const v = document.createElement('div'); v.className = 'nh-us-val'; v.textContent = val; t.appendChild(v);
        const s = document.createElement('div'); s.className = 'nh-us-sub'; s.textContent = sub || ' '; t.appendChild(s);
        const l = document.createElement('div'); l.className = 'nh-us-lab'; l.textContent = lab; t.appendChild(l); return t;
      };
      const wk = nhSbPeriodTotal(stats, 'week'), mo = nhSbPeriodTotal(stats, 'month');
      tiles.appendChild(mk(nhSbFmt(stats.totalTime), T.sbAll || PANEL_T.en.sbAll, nhSbSub(stats.totalTime)));
      tiles.appendChild(mk(nhSbFmt(wk), T.sbWeek || PANEL_T.en.sbWeek, nhSbSub(wk)));
      tiles.appendChild(mk(nhSbFmt(mo), T.sbMonth || PANEL_T.en.sbMonth, nhSbSub(mo)));
      tiles.appendChild(mk(String(Object.keys(stats.items || {}).length), T.sbBooks || PANEL_T.en.sbBooks, ''));
      box.appendChild(tiles);
      const items = Object.keys(stats.items || {}).map((k) => stats.items[k]).sort((a, b) => (b.timeListening || 0) - (a.timeListening || 0)).slice(0, 6);
      if (items.length) {
        const th = document.createElement('div'); th.className = 'nh-us-sec'; th.textContent = T.sbTopBooks || PANEL_T.en.sbTopBooks; box.appendChild(th);
        const ul = document.createElement('div'); ul.className = 'nh-us-books';
        items.forEach((it) => {
          const row = document.createElement('div'); row.className = 'nh-us-book';
          const nm = document.createElement('span'); nm.className = 'nh-us-bt'; nm.textContent = (it.mediaMetadata && it.mediaMetadata.title) || '-';
          const tm = document.createElement('span'); tm.className = 'nh-us-btime'; tm.textContent = nhSbFmt(it.timeListening);
          row.appendChild(nm); row.appendChild(tm); ul.appendChild(row);
        });
        box.appendChild(ul);
      }
    }
    if (nh3FinOf(user.id) !== null) {
      if (user.id === NH3.uid || nhSb.mode === 'admin') box.appendChild(nh3FinList(user.id));
      else if (!goal) { const p = document.createElement('div'); p.className = 'nh-us-sec'; p.textContent = panelT().fnYear.replace('{0}', new Date().getFullYear()) + ': ' + nh3FinOf(user.id); box.appendChild(p); }
    }
    overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);
  }

  // The year heatmap on "Your Stats" ships a fixed GitHub-green ramp written as an
  // INLINE background-color on every cell, so it stayed green on an amber (or any
  // other) accent and read as a transplant from another app. CSS cannot outrank an
  // inline style without knowing the value, so the cells are repainted here:
  // each known ramp step maps to the accent at a matching alpha, and the empty
  // cells to a faint neutral. Matching is done on the COMPUTED colour, which the
  // browser normalises to "rgb(r, g, b)", the raw style attribute is serialised
  // differently by different engines and would work in Chrome only.
  const NH_HEAT_RAMP = {
    'rgb(45, 45, 45)': 'rgba(255,255,255,0.05)',   // no listening
    'rgb(14, 68, 41)': 0.30,                        // ramp 1 → accent alpha
    'rgb(0, 109, 50)': 0.52,
    'rgb(38, 166, 65)': 0.76,
    'rgb(57, 211, 83)': 1,
  };
  let nhHeatRgb = null;
  function nhAccentRgb() {
    const raw = (getComputedStyle(document.documentElement).getPropertyValue('--nh-amber') || '').trim();
    if (nhHeatRgb && nhHeatRgb.src === raw) return nhHeatRgb.v;
    let v = '224,194,122';
    const m = raw.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) {
      let h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      v = parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16);
    } else {
      const r = raw.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (r) v = r[1] + ',' + r[2] + ',' + r[3];
    }
    nhHeatRgb = { src: raw, v: v };
    return v;
  }

  // ######## ported from ABS 2: autoplay next in series, modal lock (lines 12259-12393) ########
  // ===================== AUTOPLAY NEXT IN SERIES =====================
  // ABS stops at the end of a book. When this is on, the next volume of the same
  // series starts by itself.
  // The trigger is deliberately narrow: playback STOPPED and the book that was
  // playing is now marked finished. Listening to the <audio> "ended" event would
  // be wrong, that fires between every track of a multi-file book, and reacting
  // to isFinished alone would hijack the speakers when someone merely ticks a
  // book off by hand. `done` makes it fire at most once per book per session.
  const nhAp = { last: null, done: {}, busy: false };

  function nhApSeriesOf(md) {
    // /api/items returns series as an object on the item, as an array in the
    // listening-stats metadata. Accept either.
    const s = md && md.series;
    if (!s) return null;
    const one = Array.isArray(s) ? s[0] : s;
    return one && one.id ? one : null;
  }
  function nhApSeq(v) {
    const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  async function nhApPlayNext(finishedId) {
    const tok = nhSrToken();
    if (!tok) return;
    const H = { Authorization: 'Bearer ' + tok };
    const item = await fetch('/api/items/' + finishedId, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const md = item && item.media && item.media.metadata;
    const ser = nhApSeriesOf(md);
    if (!ser || !item.libraryId) return;
    const here = nhApSeq(ser.sequence);
    // ABS filters a library by series with a base64 (unpadded) series id.
    let key = '';
    try { key = btoa(ser.id).replace(/=/g, ''); } catch (e) { return; }
    const list = await fetch('/api/libraries/' + item.libraryId + '/items?filter=series.' + key + '&limit=300', { headers: H })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const rows = (list && list.results) || [];
    if (!rows.length) return;
    let prog = [];
    try { prog = (NH3.user && NH3.user.mediaProgress) || []; } catch (e) {}
    const finished = {};
    prog.forEach((x) => { if (x && x.isFinished) finished[x.libraryItemId] = 1; });
    rows.forEach((x) => { if (nh3Dnf(x.id)) finished[x.id] = 1; }); // given up on: passed over too
    const all = rows.map((it) => ({
      id: it.id,
      title: (it.media && it.media.metadata && it.media.metadata.title) || '',
      seq: nhApSeq(((it.media && it.media.metadata && it.media.metadata.series) || {}).sequence),
      audio: !!(it.media && (it.media.numTracks || (it.media.audioFiles || []).length)),
    }));
    // Plenty of libraries have series with no sequence numbers at all. Order by
    // sequence when there is one, otherwise keep the order ABS returned, which
    // is the series order it shows everywhere else. "Next" is then simply the
    // first playable, unfinished book after this one, either way.
    const numbered = all.filter((x) => x.seq !== null);
    const ordered = numbered.length ? numbered.slice().sort((a, b) => a.seq - b.seq) : all;
    let after;
    const idx = ordered.findIndex((x) => x.id === finishedId);
    if (idx >= 0) after = ordered.slice(idx + 1);
    else if (here !== null) after = ordered.filter((x) => x.seq !== null && x.seq > here);
    else after = ordered;
    const next = after.find((x) => x.audio && !finished[x.id]);
    if (!next) return;
    const ok = await NH3.play(next.id).catch(() => false);
    if (!ok) return;
    const T = nhGsT();
    nhApToast((T.apNext || PANEL_T.en.apNext) + ' · ' + next.title);
  }

  // Autoplay without a word is unnerving, so say what just started.
  function nhApToast(msg) {
    const old = document.getElementById('nh-ap-toast');
    if (old) old.remove();
    const t = document.createElement('div');
    t.id = 'nh-ap-toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => { t.classList.add('nh-ap-out'); }, 4200);
    setTimeout(() => { t.remove(); }, 5000);
  }

  function nhAutoplaySeries() {
    if (nhSettings.autoplaySeries !== true) return;
    // ABS 3: the player lives in its MediaContext. A finished book stays loaded,
    // paused on its last second, so the signal is the current book having run out.
    const m = NH3.ctx('media', (v) => typeof v.playItem === 'function' && 'playerControls' in v);
    if (!m) return;
    const cur = m.libraryItemIdStreaming || null;
    if (!cur || nhAp.done[cur] || nhAp.busy) return;
    // ABS 3 has its own queue: when it is about to play the next one, stay out of it
    if (m.hasNextItemInQueue && m.playerQueueAutoPlay) return;
    const a = document.querySelector('audio');
    // Both halves matter. "Audio ended" alone fires between the tracks of a
    // multi-file book; "marked finished" alone would grab the speakers when
    // someone simply ticks a book off by hand.
    const atEnd = !!a && (a.ended || (a.duration && a.currentTime >= a.duration - 1.5));
    if (!atEnd || Date.now() - (nhAp.at || 0) < 4000) return;
    nhAp.at = Date.now();
    nhAp.busy = true;
    NH3.json('/api/me/progress/' + cur).catch(() => null).then((p) => {
      // ABS 3 leaves a book that just played out at 100% for a while before it
      // flips the finished flag, so a full progress bar counts too
      if (!p || !(p.isFinished || p.progress >= 0.995)) { nhAp.busy = false; return; }
      nhAp.done[cur] = 1;
      return NH3.me(true).then(() => nhApPlayNext(cur)).catch(() => {}).then(() => { nhAp.busy = false; });
    });
  }

  // While one of our overlays is up, the page underneath must not scroll, its
  // scrollbar sat right beside the sheet's own (Pawel: "two scrolls" on Year in
  // review). Driven from the tick rather than from every open/close site: the
  // overlays are created and removed in a dozen places, and a missed call there
  // would leave the app permanently unscrollable.
  // How much every scroller must keep free at the bottom so its last line is not
  // hidden behind the floating player. MEASURED, because the player is taller on
  // phones than on the desktop, the old flat 190px cleared it on a desktop and
  // still buried ~18-76px of content on a phone.
  function nhPlayerPad() {
    const root = document.documentElement;
    const pl = document.getElementById('mediaPlayerContainer');
    if (!pl) { if (root.style.getPropertyValue('--nh-player-pad')) root.style.removeProperty('--nh-player-pad'); return; }
    const r = pl.getBoundingClientRect();
    if (!r.height) return;
    // Phones need a deeper lip: ABS paints a card's caption OUTSIDE the card box
    // (measured 35px of title/author hanging below the last row), so padding sized
    // to the shelf alone still left the text under the player.
    const lip = window.innerWidth <= 640 ? 48 : 16;
    const want = Math.ceil(window.innerHeight - r.top) + lip;
    const cur = parseFloat(root.style.getPropertyValue('--nh-player-pad')) || 0;
    if (Math.abs(want - cur) >= 4) root.style.setProperty('--nh-player-pad', want + 'px');
  }

  const NH_MODAL_IDS = '#nh-yir-modal, #nh-sd-modal, #nh-col-modal, #nh-ct-modal, #nh-ab-modal, #nh-us-modal, #nh-ae-modal, #nh-rf-sheet, #nh-rt-modal, #nh-imp-modal, #nh-hx-modal, #nh-rd-modal, #nh-amf-confirm';
  function nhModalLock() {
    nh3Cls(document.body, 'toggle', 'nh-modal-open', !!document.querySelector(NH_MODAL_IDS));
  }


  // ######## ported from ABS 2: themed date picker (lines 12394-12756) ########
  // ===================== THEMED DATE PICKER =====================
  // The popup a native <input type=date> opens is browser chrome, no page CSS
  // reaches it, so it kept appearing as the stock white-on-grey calendar next to
  // our themed fields (Pawel's screenshot). The date inputs stay in the DOM
  // exactly as they were (value + change event, so every save handler is
  // untouched) but hidden, and nhDateWrap puts a text box in front of each one.
  // #43 (bramvandenbussche): the fields could not be typed into and the calendar
  // only stepped one month at a time, so going back a few years was a click
  // marathon. Now on a computer you type the date straight into the box (Enter
  // or leaving the field saves, the calendar follows as you type), and the
  // calendar title is two buttons: the month opens a month grid, the year a
  // year grid. Touch screens keep the box read-only, a keyboard sliding up over
  // the calendar helps nobody there, and the grids are the fix that matters.
  // Exposed as window.__nhDateWrap so book-details.js (loaded after this file)
  // builds the same field.
  const nhDp = { input: null, field: null, view: null, mode: 'day', yStart: 0, preview: '', path: '' };

  // A real click closes the popover via pointerdown-outside before any nav, but
  // keyboard or programmatic navigation has no pointerdown, without this the
  // calendar floats over the NEXT page (seen live in the r10 probe).
  function nhDpRouteGuard() {
    if (nhDp.input && nhDp.path !== location.pathname && document.getElementById('nh-dp')) nhDpClose();
  }

  function nhDpIso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // The numbers follow the BROWSER's locale, which is what the native date field
  // showed before (15.04.2023, 04/15/2023, 2023/04/15); month names follow the
  // ABS language like the rest of the UI.
  let nhDpFmtC = null;
  function nhDpNumFmt() {
    if (nhDpFmtC) return nhDpFmtC;
    const loc = (navigator.languages && navigator.languages[0]) || navigator.language || 'en-US';
    let f;
    try { f = new Intl.DateTimeFormat(loc, { year: 'numeric', month: '2-digit', day: '2-digit', numberingSystem: 'latn' }); }
    catch (e) { f = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' }); }
    let order = [];
    try { order = f.formatToParts(new Date(2023, 3, 15)).map((p) => p.type).filter((t) => t === 'year' || t === 'month' || t === 'day'); } catch (e) {}
    if (order.length !== 3) order = ['month', 'day', 'year'];
    nhDpFmtC = { f: f, order: order };
    return nhDpFmtC;
  }
  function nhDpShow(iso) {
    const p = String(iso || '').split('-');
    if (p.length !== 3) return '';
    try { return nhDpNumFmt().f.format(new Date(+p[0], +p[1] - 1, +p[2])); } catch (e) { return iso; }
  }
  // What people type: the field's own order with any separator or none at all
  // (15042023, 150423), two-digit years, ISO 2023-04-15 whatever the locale, and
  // day + month alone for this year. Returns ISO, or '' when it is not a real date.
  function nhDpParse(txt) {
    const s = String(txt || '')
      .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
      .replace(/[\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
    let g = s.split(/\D+/).filter(Boolean);
    const order = nhDpNumFmt().order;
    const now = new Date();
    if (g.length === 1 && (g[0].length === 8 || g[0].length === 6)) {
      const yl = g[0].length === 8 ? 4 : 2;
      const one = g[0];
      let at = 0;
      g = order.map((t) => { const n = t === 'year' ? yl : 2; const part = one.slice(at, at + n); at += n; return part; });
    }
    let y, m, d;
    if (g.length === 3 && g[0].length === 4) {
      y = +g[0]; m = +g[1]; d = +g[2];
    } else if (g.length === 3) {
      const v = {};
      order.forEach((t, i) => { v[t] = g[i]; });
      y = +v.year; m = +v.month; d = +v.day;
      if (v.year.length <= 2) { y += 2000; if (y > now.getFullYear() + 1) y -= 100; }
    } else if (g.length === 2) {
      const v = {};
      order.filter((t) => t !== 'year').forEach((t, i) => { v[t] = g[i]; });
      y = now.getFullYear(); m = +v.month; d = +v.day;
    } else {
      return '';
    }
    if (!(y >= 1900 && y <= now.getFullYear() + 1 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return '';
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() !== m - 1 || dt.getDate() !== d) return '';
    return nhDpIso(dt);
  }

  function nhDpViewOf(iso) {
    const p = String(iso || '').split('-');
    let v = p.length === 3 ? new Date(+p[0], +p[1] - 1, 1) : new Date();
    if (isNaN(v.getTime())) v = new Date();
    return v;
  }

  function nhDpClose() {
    const el = document.getElementById('nh-dp');
    if (el) el.remove();
    nhDp.input = null;
    nhDp.field = null;
    nhDp.preview = '';
    document.removeEventListener('keydown', nhDpKey, true);
    document.removeEventListener('pointerdown', nhDpOutside, true);
    window.removeEventListener('scroll', nhDpClose, true);
  }
  function nhDpKey(e) {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    const f = nhDp.field, inp = nhDp.input;
    if (f && inp && f !== inp) { f.value = nhDpShow(inp.value); f.classList.remove('nh-dp-bad'); }
    nhDpClose();
  }
  function nhDpOutside(e) {
    const el = document.getElementById('nh-dp');
    if (el && !el.contains(e.target) && e.target !== nhDp.field) nhDpClose();
  }

  // Puts the date into the real (hidden) input and fires the change its owner
  // listens to. Same date again: only the text box is tidied.
  function nhDpCommit(inp, field, iso) {
    if (field && field !== inp) {
      field.value = nhDpShow(iso || inp.value);
      field.classList.remove('nh-dp-bad');
    }
    if (!iso || iso === inp.value) return;
    inp.value = iso;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // The year grid pages by 12 and the first page ends on this year.
  function nhDpToYears() {
    const cur = new Date().getFullYear();
    const k = Math.floor((cur - nhDp.view.getFullYear()) / 12);
    nhDp.yStart = cur - 11 - 12 * k;
    nhDp.mode = 'year';
  }

  function nhDpRender() {
    const el = document.getElementById('nh-dp');
    if (!el || !nhDp.input) return;
    const lang = getUserLanguage();
    const view = nhDp.view;
    const vy = view.getFullYear(), vm = view.getMonth();
    const selIso = nhDp.preview || nhDp.input.value || '';
    const sp = selIso.split('-');
    const selY = +sp[0], selM = +sp[1] - 1;
    const now = new Date();
    const todayIso = nhDpIso(now);
    el.textContent = '';
    el.dataset.mode = nhDp.mode;

    const btn = (cls, txt, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = cls; b.textContent = txt;
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); nhDpRender(); });
      return b;
    };

    const head = document.createElement('div'); head.className = 'nh-dp-head';
    const mid = document.createElement('div'); mid.className = 'nh-dp-labs';
    let prev, next;
    if (nhDp.mode === 'year') {
      const a = nhDp.yStart;
      prev = btn('nh-dp-nav', '‹', () => { nhDp.yStart -= 12; });
      next = btn('nh-dp-nav', '›', () => { nhDp.yStart += 12; });
      if (a + 11 >= now.getFullYear()) next.disabled = true;
      const s = document.createElement('span'); s.className = 'nh-dp-span';
      s.textContent = a + '-' + (a + 11);
      mid.appendChild(s);
    } else if (nhDp.mode === 'month') {
      prev = btn('nh-dp-nav', '‹', () => { nhDp.view = new Date(vy - 1, vm, 1); });
      next = btn('nh-dp-nav', '›', () => { nhDp.view = new Date(vy + 1, vm, 1); });
      let yt = String(vy);
      try { yt = new Intl.DateTimeFormat(lang, { year: 'numeric' }).format(view); } catch (e) {}
      mid.appendChild(btn('nh-dp-lab', yt, nhDpToYears));
    } else {
      prev = btn('nh-dp-nav', '‹', () => { nhDp.view = new Date(vy, vm - 1, 1); });
      next = btn('nh-dp-nav', '›', () => { nhDp.view = new Date(vy, vm + 1, 1); });
      // Month and year as two buttons, in the language's own order (Japanese
      // puts the year first).
      let parts = [];
      try { parts = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).formatToParts(view); } catch (e) {}
      if (!parts.some((p) => p.type === 'month') || !parts.some((p) => p.type === 'year')) {
        parts = [{ type: 'month', value: view.toLocaleDateString(lang, { month: 'long' }) }, { type: 'year', value: String(vy) }];
      }
      parts.forEach((p) => {
        if (p.type === 'month') mid.appendChild(btn('nh-dp-lab', p.value, () => { nhDp.mode = 'month'; }));
        else if (p.type === 'year') mid.appendChild(btn('nh-dp-lab', p.value, nhDpToYears));
      });
    }
    head.appendChild(prev); head.appendChild(mid); head.appendChild(next);
    el.appendChild(head);

    if (nhDp.mode !== 'day') {
      const grid = document.createElement('div'); grid.className = 'nh-dp-grid3';
      for (let i = 0; i < 12; i++) {
        if (nhDp.mode === 'month') {
          let lab = String(i + 1);
          try { lab = new Date(vy, i, 1).toLocaleDateString(lang, { month: 'short' }); } catch (e) {}
          grid.appendChild(btn('nh-dp-cell' + (vy === selY && i === selM ? ' nh-dp-sel' : '') +
            (vy === now.getFullYear() && i === now.getMonth() ? ' nh-dp-today' : ''), lab,
            () => { nhDp.view = new Date(vy, i, 1); nhDp.mode = 'day'; }));
        } else {
          const yr = nhDp.yStart + i;
          grid.appendChild(btn('nh-dp-cell' + (yr === selY ? ' nh-dp-sel' : '') + (yr === now.getFullYear() ? ' nh-dp-today' : ''),
            String(yr), () => { nhDp.view = new Date(yr, vm, 1); nhDp.mode = 'month'; }));
        }
      }
      el.appendChild(grid);
      return;
    }

    const grid = document.createElement('div'); grid.className = 'nh-dp-grid';
    // 2026-01-05 is a Monday, locale weekday names without shipping a table.
    for (let i = 0; i < 7; i++) {
      const w = document.createElement('span'); w.className = 'nh-dp-w';
      try { w.textContent = new Date(Date.UTC(2026, 0, 5 + i)).toLocaleDateString(lang, { weekday: 'short', timeZone: 'UTC' }).slice(0, 2); } catch (e) { w.textContent = 'MTWTFSS'[i]; }
      grid.appendChild(w);
    }
    // Monday-first grid; 42 cells covers every month shape.
    const first = new Date(vy, vm, 1);
    const lead = (first.getDay() + 6) % 7;
    for (let c = 0; c < 42; c++) {
      const d = new Date(vy, vm, 1 - lead + c);
      const iso = nhDpIso(d);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nh-dp-day' + (d.getMonth() !== vm ? ' nh-dp-out' : '') +
        (iso === selIso ? ' nh-dp-sel' : '') + (iso === todayIso ? ' nh-dp-today' : '');
      b.textContent = String(d.getDate());
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const inp = nhDp.input, f = nhDp.field;
        nhDpClose();
        if (!inp) return;
        nhDpCommit(inp, f, iso);
        if (f && f !== inp) f.blur();
      });
      grid.appendChild(b);
    }
    el.appendChild(grid);
  }

  // field = the text box nhDateWrap made, or an old-style readOnly date input.
  function nhDpOpen(field) {
    const inp = field._nhDpInput || field;
    if (nhDp.field === field && document.getElementById('nh-dp')) {
      if (field === inp) nhDpClose();   // old-style field: a second click closes
      return;
    }
    nhDpClose();
    nhDp.input = inp;
    nhDp.field = field;
    nhDp.path = location.pathname;
    nhDp.mode = 'day';
    nhDp.preview = '';
    nhDp.view = nhDpViewOf(inp.value);
    const el = document.createElement('div');
    el.id = 'nh-dp';
    // Clicks inside the calendar must not pull focus out of the text box, or its
    // blur would save a half-typed date before the click lands.
    el.addEventListener('mousedown', (e) => e.preventDefault());
    document.body.appendChild(el);
    nhDpRender();
    // Below the field, flipped above when there is no room, clamped to the
    // viewport. Every mode keeps the same height, so this holds while browsing.
    const r = field.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    let top = r.bottom + 6;
    if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    const left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
    el.style.top = Math.round(top) + 'px';
    el.style.left = Math.round(left) + 'px';
    document.addEventListener('keydown', nhDpKey, true);
    document.addEventListener('pointerdown', nhDpOutside, true);
    window.addEventListener('scroll', nhDpClose, true);
  }

  // Wraps a caller's <input type=date> (value and change handler already set).
  // The date input stays the real value and goes hidden; a text box shows and
  // edits it; our calendar icon sits on top (readOnly date inputs lost the
  // browser's own glyph, core.js .nh-date-wrap).
  function nhDateWrap(inp) {
    const w = document.createElement('span'); w.className = 'nh-date-wrap';
    const f = document.createElement('input');
    f.type = 'text';
    f.className = inp.className + ' nh-dp-txt';
    f.title = inp.title || '';
    if (f.title) f.setAttribute('aria-label', f.title);
    f.autocomplete = 'off';
    f.spellcheck = false;
    f.value = nhDpShow(inp.value);
    f.placeholder = f.value;            // cleared box still shows the format
    f.size = Math.max(10, f.value.length + 1);
    f._nhDpInput = inp;
    let touch = false;
    try { touch = matchMedia('(hover: none) and (pointer: coarse)').matches; } catch (e) {}
    if (touch) f.readOnly = true;
    inp.readOnly = true;
    inp.tabIndex = -1;
    inp.style.display = 'none';
    const isOpen = () => nhDp.field === f && !!document.getElementById('nh-dp');
    let fresh = false;
    f.addEventListener('focus', () => { fresh = true; nhDpOpen(f); });
    // First click selects the whole date, so typing replaces it; a second click
    // puts the caret where you clicked.
    f.addEventListener('click', () => {
      if (fresh && !f.readOnly) f.select();
      fresh = false;
      if (!isOpen()) nhDpOpen(f);
    });
    f.addEventListener('input', () => {
      f.classList.remove('nh-dp-bad');
      if (!isOpen()) nhDpOpen(f);
      const iso = nhDpParse(f.value);
      nhDp.preview = iso;
      if (iso) { nhDp.mode = 'day'; nhDp.view = nhDpViewOf(iso); }
      nhDpRender();
    });
    f.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        const iso = nhDpParse(f.value);
        if (!iso) { f.classList.add('nh-dp-bad'); return; }
        nhDpCommit(inp, f, iso);
        if (isOpen()) nhDpClose();
      } else if (e.key === 'ArrowDown' && !isOpen()) {
        e.preventDefault();
        nhDpOpen(f);
      }
    });
    // Leaving the box saves a valid date and quietly undoes anything else.
    f.addEventListener('blur', () => {
      const iso = nhDpParse(f.value);
      if (iso) nhDpCommit(inp, f, iso);
      else { f.value = nhDpShow(inp.value); f.classList.remove('nh-dp-bad'); }
      if (isOpen()) nhDpClose();
    });
    w.appendChild(inp);
    w.appendChild(f);
    const ic = document.createElement('span'); ic.className = 'nh-date-ico';
    w.appendChild(ic);
    return w;
  }
  window.__nhDateWrap = nhDateWrap;
  window.__nhDatePicker = nhDpOpen;

  // Fallback opener for any old-style readOnly date field (the text boxes
  // above handle themselves).
  const NH_DP_OLD = 'input.nh-ys-date:not(.nh-dp-txt), input.nh-bd-dt-inp:not(.nh-dp-txt)';
  document.addEventListener('click', (e) => {
    const inp = e.target.closest && e.target.closest(NH_DP_OLD);
    if (!inp || inp.type !== 'date') return;
    e.preventDefault();
    nhDpOpen(inp);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const inp = e.target && e.target.matches && e.target.matches(NH_DP_OLD) ? e.target : null;
    if (!inp || inp.type !== 'date') return;
    e.preventDefault();
    nhDpOpen(inp);
  }, true);


  // ######## ported from ABS 2: your listening, finished tools, 7-day chart (lines 12757-13317) ########
  // ===================== "YOUR LISTENING" INSIGHTS =====================
  // ABS's Your Stats page shows four numbers, a 7-day chart and a year heatmap,
  // and stops there, while /api/me/listening-stats already carries a per-item
  // breakdown (title, authors, narrators) and a dayOfWeek map it never renders.
  // This panel spends that data: streaks, which weekday you actually listen on,
  // the week-over-week trend, and the books/authors/narrators you spend time
  // with. It also fills the width the fixed-width native columns left empty.
  const nhYs = { data: null, fetching: false, tried: 0, sig: '' };

  function nhYsFetch() {
    if (nhYs.data || nhYs.fetching || nhYs.tried > 3) return;
    const tok = nhSrToken();
    if (!tok) return;
    nhYs.fetching = true; nhYs.tried++;
    fetch('/api/me/listening-stats', { headers: { Authorization: 'Bearer ' + tok } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { nhYs.data = j || null; nhYs.fetching = false; })
      .catch(() => { nhYs.fetching = false; });
  }

  // Date maths in UTC on the Y-M-D parts: the keys are plain local dates, and
  // doing this with real Date arithmetic makes a streak break on a DST boundary.
  function nhYsDayNum(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000 : null;
  }
  function nhYsTodayNum() {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  }

  function nhYsDigest(st) {
    const raw = (st && st.days) || {};
    const days = {};
    Object.keys(raw).forEach((k) => { const n = nhYsDayNum(k); if (n !== null && raw[k] > 0) days[n] = raw[k]; });
    const nums = Object.keys(days).map(Number).sort((a, b) => a - b);
    if (!nums.length) return null;

    let longest = 0, run = 0, prev = null;
    nums.forEach((n) => { run = (prev !== null && n - prev === 1) ? run + 1 : 1; if (run > longest) longest = run; prev = n; });

    // Today with nothing played yet must not read as a broken streak, so start
    // from today when it counts and from yesterday otherwise.
    const today = nhYsTodayNum();
    let cur = 0, at = days[today] ? today : today - 1;
    while (days[at]) { cur++; at--; }

    const span = (from, to) => { let s = 0; for (let n = from; n <= to; n++) s += days[n] || 0; return s; };
    const week = span(today - 6, today);
    const prevWeek = span(today - 13, today - 7);
    const totalSecs = nums.reduce((s, n) => s + days[n], 0);
    const best = nums.reduce((b, n) => (days[n] > (days[b] || 0) ? n : b), nums[0]);

    const items = (st && st.items) || {};
    const books = Object.keys(items).map((k) => items[k])
      .filter((it) => it && it.timeListening > 0)
      .sort((a, b) => b.timeListening - a.timeListening);
    const tally = (pick) => {
      const acc = {};
      books.forEach((it) => {
        const md = it.mediaMetadata || {};
        (pick(md) || []).forEach((name) => { if (name) acc[name] = (acc[name] || 0) + it.timeListening; });
      });
      return Object.keys(acc).map((k) => ({ name: k, secs: acc[k] })).sort((a, b) => b.secs - a.secs).slice(0, 5);
    };
    return {
      cur: cur, longest: longest, daysCount: nums.length,
      week: week, prevWeek: prevWeek,
      perDay: totalSecs / nums.length,
      best: days[best],
      dow: (st && st.dayOfWeek) || null,
      books: books.slice(0, 5),
      authors: tally((md) => (md.authors || []).map((a) => a.name)),
      narrators: tally((md) => md.narrators || []),
    };
  }

  // Small cover thumbs (stats lists, finished list, sessions card). ABS sends
  // covers with no caching info at all, so the browser downloaded a cover again
  // for every spot it sat in (one book in Top books, Best rated and Longest =
  // 3-4 downloads on staging) and again on every redraw (the sessions card
  // every 30s). Now each cover is fetched once per visit and every spot gets
  // the local copy. A book without a cover (404) is remembered as such and its
  // thumb stays the plain tile, it used to ask once per spot. Any other failure
  // falls back to the plain address, so a cover still shows the way it always
  // did. The store hangs off the function so it exists whenever the first
  // caller runs.
  function nhThumbBg(el, url) {
    const m = nhThumbBg.m || (nhThumbBg.m = new Map());
    const key = url.replace(/[?&]token=[^&]*/, '');
    const set = (x, src) => { if (src !== 'none') x.style.backgroundImage = 'url("' + src + '")'; };
    let ent = m.get(key);
    if (ent && ent.src) { set(el, ent.src); return; }
    if (ent) { ent.wait.push(el); return; }
    ent = { src: '', wait: [el] };
    m.set(key, ent);
    const done = (src) => { ent.src = src; ent.wait.forEach((x) => set(x, src)); ent.wait = []; };
    fetch(url).then((r) => {
      if (r.status === 404) return 'none';
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.blob().then((b) => URL.createObjectURL(b));
    }).then(done).catch(() => done(url));
    if (m.size > 600) {
      const k = m.keys().next().value; const old = m.get(k); m.delete(k);
      if (old && /^blob:/.test(old.src)) URL.revokeObjectURL(old.src);
    }
  }

  // Books in the stats lists open their page: a real link (middle click works),
  // in the library the book is in when the server statistics have looked it up.
  function nh3BookA(id, cls) {
    const a = document.createElement(id ? 'a' : 'span');
    a.className = cls;
    if (!id) return a;
    const lib = Object.keys(nhLs.libItems).find((l) => nhLs.libItems[l] && nhLs.libItems[l][id]);
    const path = lib ? '/library/' + lib + '/item/' + id : NH3.v3path('/item/' + id);
    a.href = NH3.base + path;
    a.classList.add('nh3-book-a');
    a.addEventListener('click', (e) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); NH3.go(path);
    });
    return a;
  }
  function nhYsBarRow(name, secs, max, thumb, id) {
    const row = nh3BookA(id, 'nh-ys-row');
    if (thumb) { const c = document.createElement('span'); c.className = 'nh-ys-thumb'; nhThumbBg(c, thumb); row.appendChild(c); }
    const mid = document.createElement('span'); mid.className = 'nh-ys-mid';
    const nm = document.createElement('span'); nm.className = 'nh-ys-name'; nm.textContent = name; nm.title = name;
    const bar = document.createElement('span'); bar.className = 'nh-ys-bar';
    const fill = document.createElement('span'); fill.className = 'nh-ys-fill';
    fill.style.width = Math.max(3, Math.round((secs / (max || 1)) * 100)) + '%';
    bar.appendChild(fill);
    mid.appendChild(nm); mid.appendChild(bar);
    const tm = document.createElement('span'); tm.className = 'nh-ys-time'; tm.textContent = nhSbFmt(secs);
    row.appendChild(mid); row.appendChild(tm);
    return row;
  }

  // ---- finished-book tools -------------------------------------------------
  // Two things ABS has the data for but never surfaces: what you finished lately
  // (with a wrong date you can correct, ABS stamps finishedAt when you tick the
  // box, not when you actually finished), and the books sitting at 97-99% that
  // never got marked because the file has credits or silence at the end.
  // "Almost done" criteria (Pawel, v2.5.0): a book counts as abandoned-near-the-
  // end when it is 94%+ in, has not been touched for three days, AND something
  // ELSE was played after it, you moved on without finishing. The last clause
  // keeps a book you only paused yesterday-equivalent (nothing played since)
  // out of everyone's face.
  const NH_ALMOST_MIN = 0.94;
  const NH_ALMOST_IDLE = 3 * 24 * 3600 * 1000;

  function nhAmfList() {
    let prog = [];
    try { prog = window.$nuxt.$store.state.user.user.mediaProgress || []; } catch (e) {}
    const now = Date.now();
    return prog.filter((x) => {
      if (!x || x.isFinished || !x.libraryItemId || x.episodeId || nh3Dnf(x.libraryItemId)) return false;
      const p = Math.max(x.progress || 0, x.ebookProgress || 0);
      if (p < NH_ALMOST_MIN || p >= 1) return false;
      const lu = x.lastUpdate || 0;
      if (now - lu < NH_ALMOST_IDLE) return false;
      return prog.some((o) => o && o !== x && o.libraryItemId && (o.lastUpdate || 0) > lu);
    }).sort((a, b) => (b.lastUpdate || 0) - (a.lastUpdate || 0));
  }

  function nhFdRows() {
    let prog = [];
    try { prog = window.$nuxt.$store.state.user.user.mediaProgress || []; } catch (e) {}
    const done = prog.filter((x) => x && x.isFinished && x.libraryItemId)
      .sort((a, b) => (b.finishedAt || b.lastUpdate || 0) - (a.finishedAt || a.lastUpdate || 0)).slice(0, 6);
    const almost = nhAmfList().slice(0, 6);
    return { done: done, almost: almost };
  }

  // Titles are not in mediaProgress; fetch once and reuse the rate-row cache.
  function nhFdTitle(id, el) {
    if (nhRfTitles[id]) { el.textContent = nhRfTitles[id]; return; }
    el.textContent = '…';
    const tk = nhSrToken();
    if (!tk) return;
    fetch('/api/items/' + id, { headers: { Authorization: 'Bearer ' + tk } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const nm = j && j.media && j.media.metadata && j.media.metadata.title;
        if (nm) { nhRfTitles[id] = nm; el.textContent = nm; }
      }).catch(() => {});
  }

  function nhFdPatch(id, body, onOk) {
    const tk = nhSrToken();
    if (!tk) return;
    fetch('/api/me/progress/' + id, { method: 'PATCH', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((r) => { if (r.ok && onOk) onOk(); })
      .catch(() => {});
  }

  function nhFdIsoDay(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function nhFdCards(wrap, t) {
    const rows = nhFdRows();
    const tk = window.__NH_TOKEN || getTokenNH();
    const tq = tk ? '&token=' + encodeURIComponent(tk) : '';
    // Both lists present: side by side in two columns (Pawel) instead of a wide
    // card stacked over a narrow one. Alone, each keeps its old footprint.
    const both = rows.done.length && rows.almost.length;
    let host = wrap;
    if (both) {
      host = document.createElement('div');
      host.className = 'nh-fd-cols';
      wrap.appendChild(host);
    }
    if (rows.done.length) {
      // Full width: a cover, a title and a whole date do not fit one column of
      // the insights grid, and the date field was being cut to "26 / 07 / 202".
      const card = document.createElement('div'); card.className = 'nh-ys-card' + (both ? '' : ' nh-ys-wide');
      const h = document.createElement('div'); h.className = 'nh-ys-h'; h.textContent = t('ysFinished'); card.appendChild(h);
      const list = document.createElement('div'); list.className = 'nh-ys-fgrid'; card.appendChild(list);
      rows.done.forEach((p) => {
        const row = document.createElement('div'); row.className = 'nh-ys-frow';
        const th = nh3BookA(p.libraryItemId, 'nh-ys-thumb');
        nhThumbBg(th, '/api/items/' + p.libraryItemId + '/cover?width=80' + tq);
        row.appendChild(th);
        const nm = nh3BookA(p.libraryItemId, 'nh-ys-name'); nhFdTitle(p.libraryItemId, nm);
        // The hidden date input holds the value; nhDateWrap adds the typeable
        // box and our calendar (#43).
        const date = document.createElement('input');
        date.type = 'date'; date.className = 'nh-ys-date'; date.title = t('ysEditDate');
        date.value = nhFdIsoDay(p.finishedAt);
        const dWrap = nhDateWrap(date);
        date.addEventListener('change', () => {
          if (!date.value) return;
          const parts = date.value.split('-');
          const ms = new Date(+parts[0], +parts[1] - 1, +parts[2], 12, 0, 0).getTime();
          date.classList.add('nh-ys-saving');
          nhFdPatch(p.libraryItemId, { finishedAt: ms }, () => {
            date.classList.remove('nh-ys-saving');
            try { window.$nuxt.$store.state.user.user.mediaProgress.forEach((x) => { if (x.libraryItemId === p.libraryItemId) x.finishedAt = ms; }); } catch (e) {}
            nhYs.bump = (nhYs.bump || 0) + 1;
          });
        });
        row.appendChild(nm); row.appendChild(dWrap);
        list.appendChild(row);
      });
      host.appendChild(card);
    }
    if (rows.almost.length) {
      const card = document.createElement('div'); card.className = 'nh-ys-card';
      card.id = 'nh-ys-almost'; // the avatar badge deep-links here
      const h = document.createElement('div'); h.className = 'nh-ys-h'; h.textContent = t('ysAlmost'); card.appendChild(h);
      rows.almost.forEach((p) => {
        const row = document.createElement('div'); row.className = 'nh-ys-frow';
        const nm = nh3BookA(p.libraryItemId, 'nh-ys-name'); nhFdTitle(p.libraryItemId, nm);
        const pct = document.createElement('span'); pct.className = 'nh-ys-pct';
        pct.textContent = Math.floor((p.progress || 0) * 100) + '%';
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'nh-ys-done'; btn.title = t('ysMarkDone');
        btn.setAttribute('aria-label', t('ysMarkDone'));
        btn.innerHTML = '<span class="material-symbols">check_circle</span>';
        btn.addEventListener('click', () => {
          nhAmfConfirm(nm.textContent, () => {
            btn.disabled = true;
            nhFdPatch(p.libraryItemId, { isFinished: true }, () => {
              row.classList.add('nh-ys-gone');
              try {
                const mp = window.$nuxt.$store.state.user.user.mediaProgress;
                mp.forEach((x) => { if (x.libraryItemId === p.libraryItemId) { x.isFinished = true; x.progress = 1; x.finishedAt = Date.now(); } });
              } catch (e) {}
              setTimeout(() => { nhYs.bump = (nhYs.bump || 0) + 1; }, 260);
            });
          });
        });
        row.appendChild(nm); row.appendChild(pct); row.appendChild(btn);
        card.appendChild(row);
      });
      host.appendChild(card);
    }
  }

  function nhYsList(title, rows, thumbFor) {
    const card = document.createElement('div'); card.className = 'nh-ys-card';
    const h = document.createElement('div'); h.className = 'nh-ys-h'; h.textContent = title; card.appendChild(h);
    const max = rows.reduce((m, r) => Math.max(m, r.secs), 0);
    rows.forEach((r) => card.appendChild(nhYsBarRow(r.name, r.secs, max, thumbFor ? thumbFor(r) : null, r.id)));
    return card;
  }

  function nhYourStatsExtras() {
    const grid = nh3StatsHost();
    if (!grid) { return; }
    nhYsFetch();
    const d = nhYs.data ? nhYsDigest(nhYs.data) : null;
    if (!d) return;
    // Home is the chart/sessions ROW, not the card: the chart is stuck at 384px
    // and the session list only wants ~500, so on a wide card the rest of that
    // row was empty. As a third flex child the panel takes exactly that surplus
    // and wraps underneath when there isn't any. Falls back to sitting above the
    // heatmap if ABS ever restructures the row.
    // ABS 3: the block's column, right above the year heatmap (where v2 had it)
    const spot = nh3YsSpot();
    const host = spot ? spot.host : grid;
    // The finished/almost lists come from the live store, so they join the
    // signature, otherwise ticking a book off would not redraw the panel.
    const fd = nhSettings.finishedTools === false ? { done: [], almost: [] } : nhFdRows();
    const sig = [d.cur, d.longest, d.daysCount, d.week, d.prevWeek, Math.round(d.perDay), d.best,
      d.books.map((b) => b.id + ':' + b.timeListening).join(','), d.authors.length, d.narrators.length,
      fd.done.map((x) => x.libraryItemId + ':' + (x.finishedAt || 0)).join(','),
      fd.almost.map((x) => x.libraryItemId + ':' + Math.round((x.progress || 0) * 1000)).join(','),
      nhYs.bump || 0].join('|');
    const existing = document.getElementById('nh-ys');
    if (existing && existing.dataset.sig === sig && existing.parentElement === host && (!spot || existing.nextElementSibling === spot.before)) return;

    const T = nhGsT();
    const t = (k) => T[k] || PANEL_T.en[k];
    const panel = existing || document.createElement('div');
    panel.id = 'nh-ys';
    panel.dataset.sig = sig;
    panel.textContent = '';

    const head = document.createElement('h2'); head.className = 'nh-ys-title'; head.textContent = t('ysTitle');
    panel.appendChild(head);
    const wrap = document.createElement('div'); wrap.className = 'nh-ys-grid'; panel.appendChild(wrap);

    // --- streak ---
    const sc = document.createElement('div'); sc.className = 'nh-ys-card nh-ys-figs';
    const sh = document.createElement('div'); sh.className = 'nh-ys-h'; sh.textContent = t('ysStreak'); sc.appendChild(sh);
    const mkFig = (val, lab) => {
      const f = document.createElement('div'); f.className = 'nh-ys-fig';
      const v = document.createElement('div'); v.className = 'nh-ys-val'; v.textContent = val;
      const l = document.createElement('div'); l.className = 'nh-ys-lab'; l.textContent = lab;
      f.appendChild(v); f.appendChild(l); return f;
    };
    const figs = document.createElement('div'); figs.className = 'nh-ys-figrow';
    figs.appendChild(mkFig(String(d.cur), t('ysCurrent')));
    figs.appendChild(mkFig(String(d.longest), t('ysLongest')));
    figs.appendChild(mkFig(String(d.daysCount), t('ysDaysTotal')));
    sc.appendChild(figs);
    wrap.appendChild(sc);

    // --- pace: this week against the one before it ---
    const pc = document.createElement('div'); pc.className = 'nh-ys-card nh-ys-figs';
    const ph = document.createElement('div'); ph.className = 'nh-ys-h'; ph.textContent = t('ysPace'); pc.appendChild(ph);
    const prow = document.createElement('div'); prow.className = 'nh-ys-figrow';
    const wk = mkFig(nhSbFmt(d.week), t('ysThisWeek'));
    if (d.prevWeek > 0) {
      const pct = Math.round(((d.week - d.prevWeek) / d.prevWeek) * 100);
      const tag = document.createElement('span');
      tag.className = 'nh-ys-delta ' + (pct >= 0 ? 'up' : 'down');
      tag.textContent = (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '%';
      wk.querySelector('.nh-ys-lab').appendChild(tag);
    }
    prow.appendChild(wk);
    prow.appendChild(mkFig(nhSbFmt(d.perDay), t('ysPerDay')));
    prow.appendChild(mkFig(nhSbFmt(d.best), t('ysBestDay')));
    pc.appendChild(prow);
    wrap.appendChild(pc);

    // --- which weekday, from the dayOfWeek map ABS computes but never shows ---
    if (d.dow) {
      const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const max = order.reduce((m, k) => Math.max(m, d.dow[k] || 0), 0);
      if (max > 0) {
        const wc = document.createElement('div'); wc.className = 'nh-ys-card';
        const wh = document.createElement('div'); wh.className = 'nh-ys-h'; wh.textContent = t('ysWhen'); wc.appendChild(wh);
        const cols = document.createElement('div'); cols.className = 'nh-ys-week';
        const lang = getUserLanguage();
        order.forEach((k, idx) => {
          const secs = d.dow[k] || 0;
          const col = document.createElement('div'); col.className = 'nh-ys-day' + (secs === max ? ' nh-ys-top' : '');
          col.title = nhSbFmt(secs);
          const track = document.createElement('span'); track.className = 'nh-ys-dtrack';
          const f = document.createElement('span'); f.className = 'nh-ys-dfill';
          f.style.height = Math.max(3, Math.round((secs / max) * 100)) + '%';
          track.appendChild(f);
          const lab = document.createElement('span'); lab.className = 'nh-ys-dlab';
          // 2026-01-05 is a Monday, a fixed anchor so the short weekday names
          // come from the browser's locale instead of a table we have to ship.
          let nm = k.slice(0, 3);
          try { nm = new Date(Date.UTC(2026, 0, 5 + idx)).toLocaleDateString(lang, { weekday: 'short', timeZone: 'UTC' }); } catch (e) {}
          lab.textContent = nm;
          col.appendChild(track); col.appendChild(lab);
          cols.appendChild(col);
        });
        wc.appendChild(cols);
        wrap.appendChild(wc);
      }
    }

    const tk = window.__NH_TOKEN || getTokenNH();
    const tq = tk ? '&token=' + encodeURIComponent(tk) : '';
    if (d.books.length) {
      wrap.appendChild(nhYsList(t('ysTopBooks'),
        d.books.map((b) => ({ name: (b.mediaMetadata && b.mediaMetadata.title) || '-', secs: b.timeListening, id: b.id })),
        (r) => '/api/items/' + r.id + '/cover?width=80' + tq));
    }
    if (d.authors.length) wrap.appendChild(nhYsList(t('ysTopAuthors'), d.authors));
    if (d.narrators.length) wrap.appendChild(nhYsList(t('ysTopNarrators'), d.narrators));
    if (nhSettings.finishedTools !== false) nhFdCards(wrap, t);

    if (panel.parentElement !== host || (spot && panel.nextElementSibling !== spot.before)) host.insertBefore(panel, spot ? spot.before : null);
  }

  // Two blocks on Your Stats have a fixed intrinsic width: the 7-day chart (its
  // bars are absolutely positioned against a 384px box) and the year heatmap
  // (ABS sizes it once on mount and overshoots its container by ~24px, which is
  // what put a scrollbar under it on a phone). Neither can simply be told to be
  // narrower, so each is SCALED to the room it has.
  // The negative margins are the point: a scale never shrinks the layout box, so
  // without them the block keeps its full-size footprint and leaves exactly the
  // scaled-away strip as dead space, which is what ABS's own scale-75 did below
  // lg, under-filling the width AND leaving a gap after it.
  function nhFitInto(el, avail, naturalW, maxScale) {
    if (!el || !avail) return;
    const h = el.offsetHeight; // layout metrics ignore scale
    const w = naturalW || el.offsetWidth;
    if (!w || !h) return;
    const cap = maxScale || 1;
    const sig = Math.round(avail) + ':' + Math.round(w) + ':' + h + ':' + cap;
    if (el.dataset.nhFit === sig) return;
    el.dataset.nhFit = sig;
    // Scales UP as well as down when a cap above 1 is given: these blocks are
    // DOM boxes, not bitmaps, so enlarging them stays crisp and they finally use
    // the room they are given instead of sitting small in the middle of it.
    const s = Math.min(cap, avail / w);
    // Only skip when the scale really is 1. The old guard was >= 0.999, written
    // when this could only ever shrink, with a cap above 1 it swallowed every
    // enlargement and stripped the transform straight back off.
    if (Math.abs(s - 1) < 0.01) {
      el.style.removeProperty('transform');
      el.style.removeProperty('margin-right');
      el.style.removeProperty('margin-bottom');
      return;
    }
    el.style.setProperty('transform-origin', 'top left');
    el.style.setProperty('transform', 'scale(' + s.toFixed(4) + ')');
    // Signed, not a literal minus: scaling UP needs POSITIVE margins to make
    // room for the extra size, scaling down needs negative ones to reclaim it.
    el.style.setProperty('margin-right', Math.round(w * (s - 1)) + 'px');
    el.style.setProperty('margin-bottom', Math.round(h * (s - 1)) + 'px');
  }

  // ABS's caption always says "N days listened in the last year", but it sizes
  // the grid to its container and on a phone only draws the last few months,   // so the sentence claimed a year while the chart showed five months. Name the
  // window that is actually on screen when it is short of a full year.
  // The month row is found by geometry, not by matching month names: the labels
  // are localised, but the months are the ones sharing the topmost row (weekday
  // labels sit further down the left edge).
  function nhHeatmapCaption() {
    const hm = document.getElementById('heatmap');
    const cap = hm && hm.querySelector('p');
    if (!cap) return;
    const labels = [...hm.querySelectorAll('div')].filter((d) => !d.children.length && (d.textContent || '').trim() && /text-gray-300/.test(d.className || ''));
    if (labels.length < 4) return;
    const boxes = labels.map((d) => ({ t: d.getBoundingClientRect().top, l: d.getBoundingClientRect().left, x: d.textContent.trim() }));
    const top = Math.min.apply(null, boxes.map((b) => b.t));
    const months = boxes.filter((b) => b.t - top < 4).sort((a, b) => a.l - b.l);
    if (!months.length) return;
    if (!cap.dataset.nhOrig) cap.dataset.nhOrig = cap.textContent.trim();
    const base = cap.dataset.nhOrig;
    const T = nhGsT();
    const range = months.length >= 12 ? '' : ' · ' + (T.hmShowing || PANEL_T.en.hmShowing) + ' ' +
      months[0].x + (months.length > 1 ? '–' + months[months.length - 1].x : '');
    const want = base + range;
    if (cap.textContent !== want) cap.textContent = want;
  }

  function nhStatsFit() {
    const grid = document.getElementById('nh-stats-grid');
    if (!grid) return;
    const col = grid.querySelector('.configContent div[class*="scale-75"]');
    // The row is the flex container; its content box is the room the column has.
    if (col && col.parentElement) {
      const par = col.parentElement;
      const cs = getComputedStyle(par);
      let avail = par.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
      // Side by side (md+) the column is one of several children, so it may only
      // have part of the row, but it is also flex:0 0 auto there and the row
      // wraps, so its own offsetWidth is the honest answer whenever it fits.
      if (avail > col.offsetWidth) avail = col.offsetWidth;
      nhFitInto(col, avail);
    }
    // Fit the heatmap's OUTER wrapper (#heatmap > div.mx-auto), not the bordered
    // box inside it. That wrapper is shrink-to-fit around the grid, so it is the
    // element that actually overhangs, scaling its child left the wrapper at its
    // full width and the container still reported the overflow.
    const hm = document.getElementById('heatmap');
    const wrap = hm && hm.firstElementChild;
    if (wrap && hm.clientWidth) {
      const inner = hm.querySelector('[class*="border-white/25"]');
      if (inner && inner.style.transform) { // clear an earlier attempt at the wrong element
        inner.style.removeProperty('transform');
        inner.style.removeProperty('margin-right');
        inner.style.removeProperty('margin-bottom');
        delete inner.dataset.nhFit;
      }
      nhFitInto(wrap, hm.clientWidth, 0, 1.6);
    }
  }

  // ===================== OUR OWN 7-DAY CHART =====================
  // Replaces ABS's Minutes-Listening block wholesale. That one is a 384px box of
  // absolutely-positioned bars at scale(.75): it cannot stretch, cannot centre,
  // and two rounds of transform surgery destabilised the card, so it is hidden
  // (CSS) and this block, built from the same /api/me/listening-stats days map,
  // takes its place: fluid width, theme type, accent on the heaviest day.
  function nhWeekChart() {
    if (NH3.route().name !== 'account-stats') return;
    // ABS 3: div.mt-6 > div.flex-col > [chart + sessions row, heatmap]; ours goes first in the row
    const spot = nh3YsSpot();
    const row = spot && spot.host.querySelector(':scope > div[class*="md:flex-row"]');
    if (!row) return;
    nhYsFetch();
    const st = nhYs.data;
    if (!st) return;
    const T = nhGsT();
    const t = (k) => T[k] || PANEL_T.en[k];
    const lang = getUserLanguage();
    const now = new Date();
    const days = [];
    for (let k = 6; k >= 0; k--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k);
      const key = nhDpIso(d);
      days.push({ key: key, lab: d.toLocaleDateString(lang, { weekday: 'short' }), secs: (st.days && st.days[key]) || 0 });
    }
    const max = Math.max.apply(null, days.map((d) => d.secs));
    const total = days.reduce((s, d) => s + d.secs, 0);
    const dig = nhYsDigest(st);
    const sig = days.map((d) => d.key + ':' + d.secs).join(',') + '|' + (dig ? dig.cur : 0);
    let el = document.getElementById('nh-wk');
    if (el && el.dataset.sig === sig && el.parentElement === row && row.firstElementChild === el) return;
    if (!el) { el = document.createElement('div'); el.id = 'nh-wk'; }
    el.dataset.sig = sig;
    el.textContent = '';

    const h = document.createElement('h2'); h.className = 'nh-wk-title'; h.textContent = t('wkTitle');
    el.appendChild(h);

    // The summary figures come FIRST, as tiles (Pawel: numbers before shape,     // the flat row under the bars was easy to miss). Scoreboard tile classes so
    // the whole stats page keeps one tile look.
    const tiles = document.createElement('div'); tiles.className = 'nh-sb-tiles nh-wk-tiles';
    const mkTile = (val, lab2, sub) => {
      const x = document.createElement('div'); x.className = 'nh-sb-tile';
      const v = document.createElement('div'); v.className = 'nh-sb-tval'; v.textContent = val; x.appendChild(v);
      const s2 = document.createElement('div'); s2.className = 'nh-sb-tsub'; s2.textContent = sub || ' '; x.appendChild(s2);
      const l = document.createElement('div'); l.className = 'nh-sb-tlab'; l.textContent = lab2; x.appendChild(l);
      return x;
    };
    tiles.appendChild(mkTile(nhSbFmt(total), t('ysThisWeek'), nhSbSub(total)));
    tiles.appendChild(mkTile(nhSbFmt(total / 7), t('wkAvg'), ''));
    tiles.appendChild(mkTile(nhSbFmt(max), t('ysBestDay'), ''));
    tiles.appendChild(mkTile(String(dig ? dig.cur : 0), t('wkRow'), ''));
    el.appendChild(tiles);

    const bars = document.createElement('div'); bars.className = 'nh-wk-bars';
    days.forEach((d) => {
      const col = document.createElement('div');
      col.className = 'nh-wk-day' + (max > 0 && d.secs === max ? ' nh-wk-top' : '');
      col.title = nhSbFmt(d.secs);
      const v = document.createElement('span'); v.className = 'nh-wk-v';
      v.textContent = d.secs > 0 ? nhSbFmt(d.secs) : '';
      const track = document.createElement('span'); track.className = 'nh-wk-track';
      const fill = document.createElement('span'); fill.className = 'nh-wk-fill';
      fill.style.height = max > 0 ? Math.max(3, Math.round((d.secs / max) * 100)) + '%' : '3%';
      track.appendChild(fill);
      const lab = document.createElement('span'); lab.className = 'nh-wk-lab'; lab.textContent = d.lab;
      col.appendChild(v); col.appendChild(track); col.appendChild(lab);
      bars.appendChild(col);
    });
    el.appendChild(bars);

    if (row.firstElementChild !== el) row.insertBefore(el, row.firstChild);
  }


  // ######## ported from ABS 2: server statistics (lines 13318-13689) ########
  // ===================== SERVER STATISTICS (admin, /config/library-stats) =====
  // ABS's Library Stats page counts files in one library. This replaces it with
  // what an admin actually asks: what does the whole SERVER listen to, most
  // listened books, best rated, top genres, top authors, across every user,
  // with a per-library filter. Built from the same admin listening-stats calls
  // the ranking uses plus the ratings store; genres and authors come from the
  // metadata each listened item already carries, so no library scan is needed
  // until a specific library filter asks for one.
  const nhLs = { users: null, stats: {}, fetching: false, tries: 0, ratings: null, libs: null, libSel: 'all', libItems: {}, libFetching: {}, genres: {}, titles: {}, sig: '' };

  function nhLsAgg() {
    const filt = nhLs.libSel !== 'all' ? nhLs.libItems[nhLs.libSel] : null;
    const inLib = (id) => !filt || filt[id];
    const perItem = {}, perAuthor = {}, perGenre = {}, perUser = {};
    let total = 0;
    (nhLs.users || []).forEach((u) => {
      const st = nhLs.stats[u.id];
      if (!st || !st.items) return;
      let mine = 0;
      Object.keys(st.items).forEach((k) => {
        const it = st.items[k];
        const id = it.id || k;
        if (!it || !(it.timeListening > 0) || !inLib(id)) return;
        const secs = it.timeListening;
        mine += secs;
        const md = it.mediaMetadata || {};
        if (!perItem[id]) perItem[id] = { secs: 0, n: 0, title: md.title || '' };
        perItem[id].secs += secs; perItem[id].n++;
        if (!perItem[id].title && md.title) perItem[id].title = md.title;
        (md.authors || []).forEach((a) => { if (a && a.name) perAuthor[a.name] = (perAuthor[a.name] || 0) + secs; });
        // Live library genres first (#31): the session snapshot keeps whatever
        // genres a book had when it was played, so a cleaned-up library kept
        // surfacing its old Audible ladder ("Literature & Fiction"...).
        (nhLs.genres[id] || md.genres || []).forEach((g) => { if (g) perGenre[g] = (perGenre[g] || 0) + secs; });
      });
      if (mine > 0) { total += mine; perUser[u.id] = mine; }
    });
    const top = (map) => Object.keys(map).map((k) => ({ name: k, secs: map[k] })).sort((a, b) => b.secs - a.secs);
    return {
      total: total,
      listeners: Object.keys(perUser).length,
      played: Object.keys(perItem).length,
      books: Object.keys(perItem).map((id) => ({ id: id, title: perItem[id].title, secs: perItem[id].secs, n: perItem[id].n })).sort((a, b) => b.secs - a.secs).slice(0, 10),
      authors: top(perAuthor).slice(0, 10),
      genres: top(perGenre).slice(0, 5),
    };
  }

  function nhLsBestRated(filt) {
    const items = (nhLs.ratings && nhLs.ratings.items) || {};
    const out = [];
    Object.keys(items).forEach((id) => {
      if (id.indexOf('series:') === 0) return;
      if (filt && !filt[id]) return;
      const rs = items[id];
      let sum = 0, n = 0;
      Object.keys(rs).forEach((uid) => { const v = rs[uid] && rs[uid].stars; if (typeof v === 'number') { sum += v; n++; } });
      if (n) out.push({ id: id, avg: sum / n, n: n });
    });
    return out.sort((a, b) => (b.avg - a.avg) || (b.n - a.n)).slice(0, 5);
  }

  function nhLsTitle(id) {
    if (nhLs.titles[id]) return nhLs.titles[id];
    for (const uid of Object.keys(nhLs.stats)) {
      const it = nhLs.stats[uid] && nhLs.stats[uid].items && nhLs.stats[uid].items[id];
      const nm = it && it.mediaMetadata && it.mediaMetadata.title;
      if (nm) { nhLs.titles[id] = nm; return nm; }
    }
    if (nhRfTitles[id]) return nhRfTitles[id];
    const tok = nhSrToken();
    if (tok && nhLs.titles[id] === undefined) {
      nhLs.titles[id] = null;   // in flight; '' after a failed fetch stops retries
      fetch('/api/items/' + id, { headers: { Authorization: 'Bearer ' + tok } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const nm = j && j.media && j.media.metadata && j.media.metadata.title;
          nhLs.titles[id] = nm || '';
          if (nm) nhLs.sig = '';
        }).catch(() => { nhLs.titles[id] = ''; });
    }
    return '';
  }

  function nhLsFetchLibItems(libId) {
    if (nhLs.libItems[libId] || nhLs.libFetching[libId]) return;
    nhLs.libFetching[libId] = true;
    const tok = nhSrToken();
    const map = {};
    // Paged to the end (20k cap). The id map is the library filter; the genres
    // per item are the LIVE source for the genre card (#31), the play-session
    // snapshots are only the fallback for items that are gone.
    const page = (n) => fetch('/api/libraries/' + libId + '/items?limit=500&page=' + n, { headers: { Authorization: 'Bearer ' + tok } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const rows = (j && j.results) || [];
        rows.forEach((it) => {
          map[it.id] = 1;
          const md = (it.media && it.media.metadata) || {};
          if (Array.isArray(md.genres)) nhLs.genres[it.id] = md.genres;
        });
        if (rows.length === 500 && n < 39) return page(n + 1);
        if (rows.length === 500) console.warn('[NanoHive] server stats: library scan capped at 20000 items');
      });
    page(0).catch(() => {}).then(() => { nhLs.libItems[libId] = map; nhLs.libFetching[libId] = false; nhLs.sig = ''; });
  }

  // ABS's own request for the same address (core.js notes it while it runs and
  // for a minute after), or null. Gives up waiting after 20s so a request that
  // never finishes cannot hold our card back; the caller then asks itself.
  function nhAbsSeen(url) {
    try {
      const m = window.__nhAbsShare;
      const s = m && m[new URL(url, location.origin).pathname.replace(/^\/audiobookshelf(?=\/)/, '')];
      if (!s || Date.now() - s.at > 60e3) return null;
      return Promise.race([s.p, new Promise((r) => setTimeout(() => r(null), 20e3))]);
    } catch (e) { return null; }
  }

  // Library numbers (#33), fetched once per library and summed for "all".
  // ABS's Stats page asks for the current library's numbers itself, so that
  // answer is reused (nhAbsSeen) and only the other libraries are asked for.
  const nhLsG = { stats: {}, series: {}, fetching: {} };
  function nhLsGlanceFetch(libId) {
    if (nhLsG.stats[libId] !== undefined || nhLsG.fetching[libId]) return;
    nhLsG.fetching[libId] = true;
    const H = { headers: { Authorization: 'Bearer ' + nhSrToken() } };
    const statsUrl = '/api/libraries/' + libId + '/stats';
    Promise.all([
      (nhAbsSeen(statsUrl) || Promise.resolve(null))
        .then((j) => j || fetch(statsUrl, H).then((r) => (r.ok ? r.json() : null))),
      fetch('/api/libraries/' + libId + '/series?limit=1', H).then((r) => (r.ok ? r.json() : null)),
    ]).then((res) => {
      nhLsG.stats[libId] = res[0] || null;
      nhLsG.series[libId] = (res[1] && typeof res[1].total === 'number') ? res[1].total : 0;
      nhLsG.fetching[libId] = false;
      nhLs.sig = '';
    }).catch(() => { nhLsG.stats[libId] = null; nhLsG.fetching[libId] = false; });
  }
  function nhLsGlance() {
    const libs = (nhLs.libs || []).filter((l) => l.mediaType === 'book' && (nhLs.libSel === 'all' || l.id === nhLs.libSel));
    if (!libs.length) return null;
    libs.forEach((l) => nhLsGlanceFetch(l.id));
    const have = libs.filter((l) => nhLsG.stats[l.id]);
    if (!have.length) return null;
    const out = { items: 0, authors: 0, series: 0, genres: 0, duration: 0, size: 0, longest: [] };
    const genreSet = {};
    have.forEach((l) => {
      const s = nhLsG.stats[l.id];
      out.items += s.totalItems || 0;
      out.authors += s.totalAuthors || 0;
      out.series += nhLsG.series[l.id] || 0;
      out.duration += s.totalDuration || 0;
      out.size += s.totalSize || 0;
      (s.genresWithCount || []).forEach((g) => { genreSet[g.genre] = 1; });
      (s.longestItems || []).forEach((b) => out.longest.push(b));
    });
    out.genres = Object.keys(genreSet).length;
    out.longest.sort((a, b) => (b.duration || 0) - (a.duration || 0));
    out.longest = out.longest.slice(0, 8);
    return out;
  }
  function nhLsFmtSize(bytes) {
    const gb = bytes / 1073741824;
    if (gb >= 100) return Math.round(gb) + ' GB';
    if (gb >= 1) return (Math.round(gb * 10) / 10) + ' GB';
    return Math.round(bytes / 1048576) + ' MB';
  }

  function nhLibraryStats() {
    // The sidebar's "Library Stats" goes to /library/<id>/stats, that is the
    // page this replaces for admins. (/config/library-stats is NOT a route in
    // ABS; round 9 mounted only there, which is why Pawel never saw the page.
    // The config match stays for builds that might grow one.)
    const onCfg = false;
    const onLib = NH3.route().name === 'stats';
    const on = (onCfg || onLib) && isUserAdmin();
    const old = document.getElementById('nh-libstats');
    if (!on) {
      if (document.body.classList.contains('nh-libstats')) {
        nh3Cls(document.body, 'remove', 'nh-libstats');
        nh3Cls(document.body, 'remove', 'nh-libstats-cfg');
        // give the native page back exactly what we hid
        document.querySelectorAll('[data-nh-ls-hid]').forEach((c) => { c.style.display = c.dataset.nhLsHid; delete c.dataset.nhLsHid; });
        if (old) old.remove();
        nhLs.sig = '';
      }
      return;
    }
    // On the library route the stats page's own scroller is (confusingly) named
    // #bookshelf, a plain div here, NOT the virtual shelf. Mounting inside it
    // inherits the toolbar clearance and native scrolling; its siblings (the
    // library nav strip) stay untouched.
    // ABS 3: the page's padded box (its only child is the max-w-4xl column)
    const ls4 = document.querySelector('.page-bg-gradient .max-w-4xl');
    const container = ls4 && ls4.parentElement;
    if (!container) return;
    nh3Cls(document.body, 'add', 'nh-libstats');
    nh3Cls(document.body, 'toggle', 'nh-libstats-cfg', onCfg);
    // Anything the /config/stats dashboard left behind is removed, EXCEPT the
    // ranking board, which nhStatsScoreboard now legitimately mounts at the
    // bottom of this page (round 14). The grid may still hold the Vue-owned
    // .configContent, hand it back BEFORE removing (the reuse trap).
    document.querySelectorAll('#nh-stats-grid').forEach((g) => {
      const cc = g.querySelector('.configContent');
      if (cc && g.parentElement) g.parentElement.insertBefore(cc, g);
      g.remove();
    });
    document.querySelectorAll('#nh-wk, #nh-ys').forEach((el) => { el.remove(); });
    document.querySelectorAll('#nh-libstats').forEach((el) => { if (el !== old) el.remove(); });
    // Hide the native page IN PLACE, nothing is moved, so Vue's reuse of these
    // nodes across config routes (the trap the stats grid hit) cannot bite.
    Array.prototype.forEach.call(container.children, (c) => {
      if (c.id !== 'nh-libstats' && !c.dataset.nhLsHid) { c.dataset.nhLsHid = c.style.display || ''; c.style.display = 'none'; }
    });

    const tok = nhSrToken();
    if (!nhLs.libs && tok) {
      nhLs.libs = [];
      fetch('/api/libraries', { headers: { Authorization: 'Bearer ' + tok } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { nhLs.libs = (j && j.libraries) || []; nhLs.sig = ''; }).catch(() => {});
    }
    if (!nhLs.users && !nhLs.fetching && tok && nhLs.tries < 5) {
      nhLs.fetching = true; nhLs.tries++;
      Promise.all([
        nhSharedGet('/api/users', tok),
        fetch('/_nh/api/ratings', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]).then((res) => {
        nhLs.ratings = res[1] || { items: {} };
        const us = (res[0] && (res[0].users || res[0])) || [];
        nhLs.users = us.filter((u) => u.isActive !== false).map((u) => ({ id: u.id, username: u.username }));
        nhLs.fetching = false;
        nhLs.users.forEach((u) => {
          nhSharedGet('/api/users/' + u.id + '/listening-stats', tok)
            .then((st) => { if (st) { nhLs.stats[u.id] = st; nhLs.sig = ''; } }).catch(() => {});
        });
      }).catch(() => { nhLs.fetching = false; });
    }
    if (!nhLs.users) return;
    // Every library is scanned once for live genres (#31); the selected one also
    // serves as the item filter.
    (nhLs.libs || []).forEach((l) => nhLsFetchLibItems(l.id));
    if (nhLs.libSel !== 'all' && !nhLs.libItems[nhLs.libSel]) { nhLsFetchLibItems(nhLs.libSel); }

    const T = nhGsT();
    const t = (k) => T[k] || PANEL_T.en[k];
    const agg = nhLsAgg();
    const best = nhLsBestRated(nhLs.libSel !== 'all' ? nhLs.libItems[nhLs.libSel] : null);
    const loaded = nhLs.users.filter((u) => nhLs.stats[u.id]).length;
    const sig = [nhLs.libSel, loaded, agg.total, agg.played, best.map((b) => b.id + b.avg).join(','), (nhLs.libs || []).length].join('|');
    // The guard must read nhLs.sig, async arrivals (best-rated TITLES, library
    // filter maps) blank it to force a redraw, and the computed signature alone
    // does not change when they land (r10 probe: a column of "…" that never
    // resolved).
    let el = old;
    if (el && nhLs.sig === sig && el.parentElement === container) return;
    if (!el) { el = document.createElement('div'); el.id = 'nh-libstats'; container.appendChild(el); }
    nhLs.sig = sig;
    el.textContent = '';

    const head = document.createElement('div'); head.className = 'nh-sb-head';
    const h2 = document.createElement('h2'); h2.className = 'nh-sb-title'; h2.textContent = t('lsTitle');
    const sel = document.createElement('select'); sel.className = 'nh-ls-sel';
    const optAll = document.createElement('option'); optAll.value = 'all'; optAll.textContent = t('lsAll');
    sel.appendChild(optAll);
    (nhLs.libs || []).forEach((l) => {
      const o = document.createElement('option'); o.value = l.id; o.textContent = l.name;
      if (nhLs.libSel === l.id) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', () => { nhLs.libSel = sel.value; nhLs.sig = ''; el.dataset.sig = ''; });
    head.appendChild(h2); head.appendChild(sel);
    nhSelectify(sel, true);
    el.appendChild(head);

    const tiles = document.createElement('div'); tiles.className = 'nh-sb-tiles';
    const mkTile = (val, lab, sub) => {
      const x = document.createElement('div'); x.className = 'nh-sb-tile';
      const v = document.createElement('div'); v.className = 'nh-sb-tval'; v.textContent = val; x.appendChild(v);
      const s2 = document.createElement('div'); s2.className = 'nh-sb-tsub'; s2.textContent = sub || ' '; x.appendChild(s2);
      const l = document.createElement('div'); l.className = 'nh-sb-tlab'; l.textContent = lab; x.appendChild(l);
      return x;
    };
    tiles.appendChild(mkTile(nhSbFmt(agg.total), t('sbTotal'), nhSbSub(agg.total)));
    tiles.appendChild(mkTile(String(agg.listeners), t('sbListeners'), ''));
    tiles.appendChild(mkTile(String(agg.played), t('lsPlayed'), ''));
    el.appendChild(tiles);

    // Library at a glance (#33): the plain numbers ABS's own stats page had
    // (our page replaced it). Per library from /api/libraries/:id/stats, or
    // summed over every book library for "all".
    const gl = nhLsGlance();
    if (gl) {
      const gh = document.createElement('div'); gh.className = 'nh-ys-h'; gh.style.margin = '14px 0 8px'; gh.textContent = t('lsGlance');
      el.appendChild(gh);
      const gt = document.createElement('div'); gt.className = 'nh-sb-tiles';
      gt.appendChild(mkTile(String(gl.items), t('lsBooks'), ''));
      gt.appendChild(mkTile(String(gl.authors), t('lsAuthorsN'), ''));
      gt.appendChild(mkTile(String(gl.series), t('lsSeriesN'), ''));
      gt.appendChild(mkTile(String(gl.genres), t('lsGenresN'), ''));
      gt.appendChild(mkTile(nhSbFmt(gl.duration), t('lsDuration'), nhSbSub(gl.duration)));
      gt.appendChild(mkTile(nhLsFmtSize(gl.size), t('lsSize'), ''));
      el.appendChild(gt);
    }

    const wrap = document.createElement('div'); wrap.className = 'nh-ys-grid nh-ls-grid';
    const tk = window.__NH_TOKEN || getTokenNH();
    const tq = tk ? '&token=' + encodeURIComponent(tk) : '';
    if (agg.books.length) {
      wrap.appendChild(nhYsList(t('ysTopBooks'),
        agg.books.map((b) => ({ name: b.title || nhLsTitle(b.id) || '…', secs: b.secs, id: b.id })),
        (r) => '/api/items/' + r.id + '/cover?width=80' + tq));
    }
    if (best.length) {
      const card = document.createElement('div'); card.className = 'nh-ys-card';
      const bh = document.createElement('div'); bh.className = 'nh-ys-h'; bh.textContent = t('lsBest'); card.appendChild(bh);
      best.forEach((b) => {
        const rowEl = nh3BookA(b.id, 'nh-ys-row');
        const th = document.createElement('span'); th.className = 'nh-ys-thumb';
        nhThumbBg(th, '/api/items/' + b.id + '/cover?width=80' + tq);
        const mid = document.createElement('span'); mid.className = 'nh-ys-mid';
        const nm = document.createElement('span'); nm.className = 'nh-ys-name';
        nm.textContent = nhLsTitle(b.id) || '…';
        mid.appendChild(nm);
        mid.appendChild(nhCrStarsEl({ avg: b.avg, n: b.n }, '', true));
        rowEl.appendChild(th); rowEl.appendChild(mid);
        card.appendChild(rowEl);
      });
      wrap.appendChild(card);
    }
    if (agg.genres.length) wrap.appendChild(nhYsList(t('lsGenres') + ' (' + t('lsByTime') + ')', agg.genres));
    if (gl && gl.longest.length) wrap.appendChild(nhYsList(t('lsLongest'), gl.longest.map((b) => ({ name: b.title, secs: b.duration, id: b.id })), (r) => r.id ? '/api/items/' + r.id + '/cover?width=80' + tq : null));
    if (agg.authors.length) wrap.appendChild(nhYsList(t('ysTopAuthors'), agg.authors));
    if (!agg.books.length && !best.length) {
      const none = document.createElement('p'); none.className = 'nh-sb-empty'; none.textContent = t('yirNone');
      wrap.appendChild(none);
    }
    el.appendChild(wrap);
  }

  // The settings sidebar entry that opens the page above still said "Library
  // Stats" (Pawel: "in settings I still see Library Stats"). For admins the
  // link opens Server Statistics, so the label says so. Hide-and-sibling, a
  // textContent write on a Vue-bound node orphans its text from the vdom.
  function nhLsNavLabel() {
    const links = document.querySelectorAll('div.w-44 a');
    if (!links.length) return;
    const admin = isUserAdmin();
    const T = nhGsT();
    const txt = T.lsTitle || PANEL_T.en.lsTitle;
    links.forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!/\/library\/[^/]+\/stats\/?$/.test(href)) return;
      const native = a.querySelector('p:not(.nh-ls-navlbl)');
      let ours = a.querySelector('.nh-ls-navlbl');
      if (!admin) {
        if (ours) ours.remove();
        if (native && native.style.display === 'none') native.style.display = '';
        return;
      }
      if (!native) return; // Vue mid-patch; next tick
      if (native.style.display !== 'none') native.style.display = 'none';
      if (!ours) {
        ours = document.createElement('p');
        ours.className = (native.className ? native.className + ' ' : '') + 'nh-ls-navlbl';
        native.parentNode.insertBefore(ours, native.nextSibling);
      }
      if (ours.textContent !== txt) ours.textContent = txt;
    });
  }


  // ######## ported from ABS 2: open problem reports (lines 13690-14001) ########
  // ===================== ADMIN BADGE: OPEN PROBLEM REPORTS ====================
  // A count on the appbar's account button so an admin learns about new reports
  // without opening the settings panel. Read-only, the queue itself lives in
  // the panel's Administration card. Refreshed every 5 minutes; the panel's
  // list/resolve handlers push fresher counts into nhRb when they touch the API.
  const nhRb = { count: null, ts: 0, fetching: false };
  const NH_RB_EVERY = 2 * 60 * 1000; // Pawel: badge + queue refresh every 2 minutes

  function nhReportsBadge() {
    const link = nh3AccountBtn();
    if (!link) return;
    let b = link.querySelector('.nh-rp-badge');
    if (!isUserAdmin()) { if (b) b.remove(); return; }
    const tok = nhSrToken();
    if (tok && !nhRb.fetching && (nhRb.count === null || Date.now() - nhRb.ts > NH_RB_EVERY)) {
      nhRb.fetching = true;
      fetch('/_nh/api/reports-admin', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { nhRb.count = j && Array.isArray(j.reports) ? j.reports.length : 0; })
        .catch(() => { if (nhRb.count === null) nhRb.count = 0; })
        .then(() => { nhRb.ts = Date.now(); nhRb.fetching = false; });
    }
    if (!nhRb.count) { if (b) b.remove(); return; }
    const T = nhGsT();
    const shown = nhRb.count > 9 ? '9+' : String(nhRb.count);
    const label = nhRb.count + ' · ' + (T.rpBadge || PANEL_T.en.rpBadge);
    if (!b) {
      b = document.createElement('span'); b.className = 'nh-rp-badge';
      b.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); NH3.go('/account'); });
      link.appendChild(b);
    }
    if (b.textContent !== shown) b.textContent = shown;
    if (b.title !== label) b.title = label;
  }

  // The queue itself, at the bottom of the ACCOUNT page (Pawel: the badge must
  // lead somewhere reviewable, and admin plumbing does not belong in the
  // customization panel). The badge sits on the account button, so its click
  // already lands here. Vue owns the column, presence is re-checked per tick.
  const NH_ACC_RP_EVERY = 2 * 60 * 1000;
  function nhAccountReports() {
    const on = NH3.route().name === 'account' && isUserAdmin();
    const old = document.getElementById('nh-acc-reports');
    if (!on) { if (old) old.remove(); return; }
    // ABS 2.36.0 renamed this column max-w-xl -> max-w-2xl (it grew an auth
    // sessions table). Match either, and only then fall back to the first child
    //, the fallback works but is blind to any wrapper ABS adds later.
    const col = document.querySelector('.page-bg-gradient .max-w-2xl');
    if (!col) return;
    if (old && old.parentElement === col) {
      // keep the queue fresh while the page stays open (Pawel: 2 minutes)
      if (Date.now() - (+old.dataset.ts || 0) > NH_ACC_RP_EVERY) {
        old.dataset.ts = String(Date.now());
        nhReportsAdminRender(old.querySelector('.nh-rp-list'));
      }
      return;
    }
    if (old) old.remove();
    const T = nhGsT();
    const card = document.createElement('div');
    card.id = 'nh-acc-reports';
    card.dataset.ts = String(Date.now());
    const h = document.createElement('h2'); h.className = 'nh-acc-rp-t'; h.textContent = T.rpCard || PANEL_T.en.rpCard;
    const hint = document.createElement('p'); hint.className = 'nh-acc-rp-hint'; hint.textContent = T.rpHint || PANEL_T.en.rpHint;
    const list = document.createElement('div'); list.className = 'nh-rp-list';
    card.appendChild(h); card.appendChild(hint); card.appendChild(list);
    // at the TOP of the account column (Pawel), right under the page heading
    const h1 = col.querySelector(':scope > h1');
    if (h1 && h1.nextSibling) col.insertBefore(card, h1.nextSibling);
    else col.insertBefore(card, col.firstChild);
    nhReportsAdminRender(list);
  }

  function nhHeatmapSkin() {
    const hm = document.getElementById('heatmap');
    if (!hm) return;
    // data-nh-heat is the guard, not the colour: once repainted a cell no longer
    // matches the ramp, and Vue re-rendering one hands back a fresh untagged node.
    const cells = hm.querySelectorAll('div:not([data-nh-heat])');
    if (!cells.length) return;
    const rgb = nhAccentRgb();
    cells.forEach((c) => {
      const bg = getComputedStyle(c).backgroundColor;
      const step = NH_HEAT_RAMP[bg];
      if (step === undefined) return;
      c.dataset.nhHeat = '1';
      c.style.setProperty('background-color', typeof step === 'number' ? 'rgba(' + rgb + ',' + step + ')' : step, 'important');
      c.style.setProperty('outline', 'none', 'important');
    });
  }

  function nhStatsScoreboard() {
    if (nhSettings.statsRanking === false) return;
    const onCfg = NH3.route().name === 'account-stats';
    // The board ALSO renders under the Server statistics content (Pawel:
    // "put Server ranking under server statistics, so it's visible there too").
    // Mount target there is #nh-libstats itself, it only exists for admins.
    const lsHost = /\/library\/[^/]+\/stats\/?$/.test(location.pathname) ? document.getElementById('nh-libstats') : null;
    if (!onCfg && !lsHost) {
      if (document.body.classList.contains('nh-stats-dash') || document.getElementById('nh-scoreboard')) {
        nh3Cls(document.body, 'remove', 'nh-stats-dash');
        const g = document.getElementById('nh-stats-grid');
        if (g) {
          // CRITICAL: Vue reuses ONE .configContent element across ALL config
          // pages (class flips to page-Users etc. in place). It's still inside
          // our grid, hand it back to its original parent BEFORE removing the
          // grid, or the next config page's content is destroyed with it.
          const cc = g.querySelector('.configContent');
          if (cc && g.parentElement) g.parentElement.insertBefore(cc, g);
          g.remove();
        }
        const c = document.getElementById('nh-scoreboard'); if (c) c.remove();
        nhSb.renderedSig = '';
      }
      return;
    }
    let admin = false;
    try { admin = !!(window.$nuxt.$store.getters['user/getIsAdminOrUp']); } catch (e) {}
    nhSb.mode = admin ? 'admin' : 'shared';
    let wrap;
    if (onCfg) {
      // ABS 3: our block under its own stats (nh3StatsHost)
      wrap = nh3StatsHost();
      if (!wrap) return;
    } else {
      // Server statistics page: the board goes at the BOTTOM of #nh-libstats.
      // No grid, no configContent adoption, no body class (that class carries
      // the config-page padding).
      wrap = lsHost;
    }
    nhScFetch(); // loads the avatars map (shared series-meta payload)
    const tok = nhSrToken();
    if (!nhSb.users && !nhSb.fetching && tok && nhSb.tries < 5) {
      nhSb.fetching = true; nhSb.tries++;
      if (admin) {
        // Admins read the real thing for the NUMBERS (every user's sessions, no
        // opt-in needed) but still honour the opt-OUT: "Share my listening stats"
        // off means gone from the board and out of the totals, for everyone
        // including admins (Pawel). Absence from the shared store cannot mean
        // that, a user who has simply not opened the app since is absent too,         // so the filter is the explicit tombstone the DELETE leaves behind.
        Promise.all([
          nhSharedGet('/api/users', tok),
          fetch('/_nh/api/stats-admin', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]).then((res) => {
          const j = res[0];
          const shared = (res[1] && res[1].users) || {};
          const out = {};
          Object.keys(shared).forEach((id) => { if (shared[id] && shared[id].out) out[id] = 1; });
          const us = (j && (j.users || j)) || [];
          // Admins see EVERYONE (Pawel); an opt-out only earns the row a marker
          // instead of removing it from the board.
          nhSb.users = us.filter((u) => u.isActive !== false).map((u) => ({ id: u.id, username: u.username, type: u.type, opted: !!out[u.id] }));
          nhSb.goals = (res[1] && res[1].goals) || {};
          nhSb.fins = {};
          Object.keys(shared).forEach((id) => { if (shared[id] && shared[id].fin) nhSb.fins[id] = shared[id].fin; });
          nhSb.fetching = false;
          // an admin can count finished books straight from ABS, so those are never behind
          nhSb.users.forEach((x) => {
            if (x.id === NH3.uid) return;
            nhSharedGet('/api/users/' + x.id, tok).then((u) => {
              if (!u || !Array.isArray(u.mediaProgress)) return;
              const f = { y: new Date().getFullYear(), n: nh3GoalCount(u.mediaProgress) };
              nhSb.fins[x.id] = f;
              if (nhSb.goals[x.id]) { nhSb.goals[x.id].n = f.n; nhSb.goals[x.id].y = f.y; }
              NH3.schedule();
            }).catch(() => {});
          });
          nhSb.users.forEach((u) => {
            nhSharedGet('/api/users/' + u.id + '/listening-stats', tok)
              .then((st) => { if (st) nhSb.stats[u.id] = st; }).catch(() => {});
          });
        }).catch(() => { nhSb.fetching = false; });
      } else {
        // Everyone else sees the OPT-IN shared store (A5), each participant's own
        // browser posts their summary there. Normalised into the same shape the
        // admin path produces, so the board below is one code path.
        fetch('/_nh/api/stats', { headers: { Authorization: 'Bearer ' + tok } })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            nhSb.fetching = false;
            const recs = (j && j.users) || {};
            nhSb.goals = (j && j.goals) || {};
            nhSb.fins = {};
            Object.keys(recs).forEach((id) => { if (recs[id] && !recs[id].out && recs[id].fin) nhSb.fins[id] = recs[id].fin; });
            // Tombstones (opted out) carry no figures, skip them outright.
            nhSb.users = Object.keys(recs).filter((id) => recs[id] && !recs[id].out).map((id) => ({ id: id, username: recs[id].user || '?' }));
            nhSb.users.forEach((u) => {
              const rec = recs[u.id];
              const items = {};
              (rec.books || []).forEach((b, n) => { items['b' + n] = { timeListening: b.s, mediaMetadata: { title: b.t } }; });
              nhSb.stats[u.id] = { totalTime: rec.total || 0, days: rec.days || {}, items: items };
            });
          })
          .catch(() => { nhSb.fetching = false; nhSb.users = []; });
      }
    }
    if (!nhSb.users) return;

    const rows = nhSb.users.map((u) => ({ u: u, secs: nhSbPeriodTotal(nhSb.stats[u.id], nhSb.period) })).sort((a, b) => b.secs - a.secs);
    const loaded = nhSb.users.filter((u) => nhSb.stats[u.id]).length;
    const avSig = nhSc.avatars ? Object.keys(nhSc.avatars).sort().join('.') + ':' + (nhSc.ts || 0) : 'x';
    const sig = nhSb.mode + '|' + nhSb.period + '|' + loaded + '|' + avSig + '|' + rows.map((r) => r.u.id + ':' + r.secs + (r.u.opted ? '!' : '') + JSON.stringify(nh3GoalOf(r.u.id)) + nh3FinOf(r.u.id)).join(',') + NH3.lang() + '|' + (nhSettings.familyStats ? 1 : 0);
    let card = document.getElementById('nh-scoreboard');
    // Belt and braces (Pawel saw a doubled ranking on staging): if any stray
    // copy of the board exists, an interrupted cleanup, a re-parented grid,     // keep only the one getElementById returned and drop the rest.
    document.querySelectorAll('#nh-scoreboard').forEach((el) => { if (el !== card) el.remove(); });
    if (card && card.parentElement === wrap && nhSb.renderedSig === sig) return;
    nhSb.renderedSig = sig;
    const T = nhGsT();
    if (!card) { card = document.createElement('div'); card.id = 'nh-scoreboard'; }
    if (card.parentElement !== wrap) wrap.appendChild(card);
    card.textContent = '';

    const head = document.createElement('div'); head.className = 'nh-sb-head';
    const h2 = document.createElement('h2'); h2.className = 'nh-sb-title';
    // One name in every language and every mode (Pawel): the shared-mode board
    // called itself "Family listening", which read as a different feature.
    h2.textContent = T.sbTitle || PANEL_T.en.sbTitle;
    const headRight = document.createElement('div'); headRight.className = 'nh-sb-headright';
    // Year in Review is the caller's OWN year, so it needs no shared data and is
    // offered to every user, admin or not.
    const yir = document.createElement('button');
    yir.type = 'button'; yir.className = 'nh-sb-yir';
    yir.textContent = T.yirBtn || PANEL_T.en.yirBtn;
    yir.addEventListener('click', () => nhYearInReview());
    if (rows.length) {
      const toggle = document.createElement('div'); toggle.className = 'nh-sb-toggle';
      [['week', T.sbWeek || PANEL_T.en.sbWeek], ['month', T.sbMonth || PANEL_T.en.sbMonth], ['year', T.sbYear || PANEL_T.en.sbYear], ['all', T.sbAll || PANEL_T.en.sbAll]].forEach((o) => {
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'nh-sb-pill' + (nhSb.period === o[0] ? ' nh-on' : ''); btn.textContent = o[1];
        btn.addEventListener('click', () => { nhSb.period = o[0]; nhSb.renderedSig = ''; nhStatsScoreboard(); });
        toggle.appendChild(btn);
      });
      headRight.appendChild(toggle);
    }
    headRight.appendChild(yir);
    head.appendChild(h2); head.appendChild(headRight); card.appendChild(head);

    // Shared board with nobody in it yet: explain how to join instead of showing
    // a wall of zeroes.
    if (nhSb.mode !== 'admin' && !rows.length) {
      const empty = document.createElement('div'); empty.className = 'nh-sb-empty';
      empty.textContent = nhSettings.familyStats
        ? (T.fsWaiting || PANEL_T.en.fsWaiting)
        : (T.fsJoin || PANEL_T.en.fsJoin);
      card.appendChild(empty);
      return;
    }

    // Summary tiles (period-aware): server total, active listeners, average each.
    const totalSecs = rows.reduce((s, r) => s + r.secs, 0);
    const active = rows.filter((r) => r.secs > 0).length;
    const avg = active ? totalSecs / active : 0;
    const tiles = document.createElement('div'); tiles.className = 'nh-sb-tiles';
    const mkTile = (val, lab, sub) => {
      const t = document.createElement('div'); t.className = 'nh-sb-tile';
      const v = document.createElement('div'); v.className = 'nh-sb-tval'; v.textContent = val;
      t.appendChild(v);
      // always present, even when empty, so every tile's label sits on one line
      const s = document.createElement('div'); s.className = 'nh-sb-tsub'; s.textContent = sub || ' '; t.appendChild(s);
      const l = document.createElement('div'); l.className = 'nh-sb-tlab'; l.textContent = lab;
      t.appendChild(l); return t;
    };
    tiles.appendChild(mkTile(nhSbFmt(totalSecs), T.sbTotal || PANEL_T.en.sbTotal, nhSbSub(totalSecs)));
    tiles.appendChild(mkTile(String(active), T.sbListeners || PANEL_T.en.sbListeners, ''));
    tiles.appendChild(mkTile(nhSbFmt(avg), T.sbAvg || PANEL_T.en.sbAvg, nhSbSub(avg)));
    card.appendChild(tiles);

    // Podium, top 3 (arranged 2 · 1 · 3; #1 gold and tallest). Click → drill-down.
    const top = rows.slice(0, 3);
    const goalIn = (list) => list.some((r) => nh3GoalOf(r.u.id) || nh3FinOf(r.u.id) !== null);
    if (top.length) {
      const podium = document.createElement('div'); podium.className = 'nh-sb-podium';
      // A family board can have one or two participants; keep the podium centred
      // and sized to what it holds instead of leaving two empty thirds.
      if (top.length === 1) podium.style.gridTemplateColumns = 'minmax(200px, 340px)';
      else if (top.length === 2) podium.style.gridTemplateColumns = 'repeat(2, minmax(180px, 300px))';
      const order = top.length >= 3 ? [1, 0, 2] : (top.length === 2 ? [1, 0] : [0]);
      order.forEach((idx) => {
        const r = top[idx]; if (!r) return;
        const pod = document.createElement('button'); pod.type = 'button'; pod.className = 'nh-sb-pod p' + (idx + 1);
        pod.addEventListener('click', () => nhStatsUserModal(r.u));
        // The rank used to be an emoji medal, which every OS draws in its own
        // style, on Windows a blue-ribboned sticker that belonged to no part of
        // this theme. It is now a numbered chip pinned to the portrait, coloured
        // by place, so the podium is ours end to end.
        const av = document.createElement('div'); av.className = 'nh-sb-pod-av'; av.textContent = (r.u.username || '?').charAt(0).toUpperCase();
        nhAvatarInto(av, r.u.id);
        const avw = document.createElement('div'); avw.className = 'nh-sb-pod-avw';
        avw.appendChild(av);
        const badge = document.createElement('span'); badge.className = 'nh-sb-pod-rank'; badge.textContent = String(idx + 1);
        avw.appendChild(badge);
        const nm = document.createElement('div'); nm.className = 'nh-sb-pod-name'; nm.textContent = r.u.username;
        if (r.u.opted) nm.appendChild(nhSbOptedIcon());
        const tm = document.createElement('div'); tm.className = 'nh-sb-pod-time'; tm.textContent = nhSbFmt(r.secs);
        pod.appendChild(avw); pod.appendChild(nm); pod.appendChild(tm);
        const s = document.createElement('div'); s.className = 'nh-sb-pod-sub'; s.textContent = nhSbSub(r.secs) || ' '; pod.appendChild(s);
        if (goalIn(top)) pod.appendChild(nh3GoalChip(r.u.id));
        podium.appendChild(pod);
      });
      card.appendChild(podium);
    }

    // The rest (rank 4+) as TILES rather than a bar list, a column of bars
    // scaled to an arbitrary maximum said little and read as filler; a photo,
    // a name and a time per tile is the same information, legible at a glance.
    const rest = rows.slice(3);
    if (rest.length) {
      const grid = document.createElement('div'); grid.className = 'nh-sb-grid';
      rest.forEach((r, i) => {
        const cardEl = document.createElement('button'); cardEl.type = 'button'; cardEl.className = 'nh-sb-card' + (r.secs > 0 ? '' : ' nh-sb-idle');
        cardEl.addEventListener('click', () => nhStatsUserModal(r.u));
        const rank = document.createElement('span'); rank.className = 'nh-sb-crank'; rank.textContent = '#' + (i + 4);
        const av = document.createElement('span'); av.className = 'nh-sb-av nh-sb-cav'; av.textContent = (r.u.username || '?').charAt(0).toUpperCase();
        nhAvatarInto(av, r.u.id);
        const nm = document.createElement('span'); nm.className = 'nh-sb-cname'; nm.textContent = r.u.username;
        if (r.u.opted) nm.appendChild(nhSbOptedIcon());
        const tm = document.createElement('span'); tm.className = 'nh-sb-ctime'; tm.textContent = nhSbFmt(r.secs);
        cardEl.appendChild(rank); cardEl.appendChild(av); cardEl.appendChild(nm); cardEl.appendChild(tm);
        const s = document.createElement('span'); s.className = 'nh-sb-csub'; s.textContent = nhSbSub(r.secs) || ' '; cardEl.appendChild(s);
        // an empty line where someone has no goal, so the tiles stay level
        if (goalIn(rest)) cardEl.appendChild(nh3GoalChip(r.u.id));
        grid.appendChild(cardEl);
      });
      card.appendChild(grid);
    }
    if (loaded < nhSb.users.length) { const ld = document.createElement('div'); ld.className = 'nh-sb-loading'; ld.textContent = '…'; card.appendChild(ld); }
  }


  // ######## ported from ABS 2: shared summaries, social, year in review (lines 14002-14394) ########
  // ===================== A5: SHARED LISTENING SUMMARIES + YEAR IN REVIEW =====================
  // Opt-in. When it is on, this browser posts a SUMMARY of its own
  // /api/me/listening-stats to the proxy's store every few hours; the family
  // board on /config/stats reads that store, which is how non-admins can see a
  // leaderboard without anyone handing out admin rights. Turning it off deletes
  // the record, the flag alone would leave stale data on the server.
  const nhFs = { busy: false, tried: 0 };

  // Membership changed, so the board's cached roster is stale. Clearing users
  // (not just the render signature) is what makes it refetch: the fetch guard is
  // `if (!nhSb.users ...)`, so a signature reset alone would redraw the very same
  // list and the person who just opted out would sit there until a reload.
  // Small marker for an admin's board: this user opted out, others cannot see
  // them, the admin still can (Pawel).
  function nhSbOptedIcon() {
    const T = nhGsT();
    const s = document.createElement('span');
    s.className = 'material-symbols nh-sb-opted';
    s.textContent = 'visibility_off';
    s.title = T.socOpted || PANEL_T.en.socOpted;
    return s;
  }

  function nhSbInvalidate() {
    nhSb.users = null;
    nhSb.stats = {};
    nhSb.tries = 0;
    nhSb.fetching = false;
    nhSb.renderedSig = '';
  }
  const NH_FS_EVERY = 6 * 3600 * 1000;
  const NH_FS_DAYS = 400;

  // Admins fill the shared store for EVERYONE (round 11: a regular user opened
  // the ranking and saw two names, the store only held the browsers that had
  // synced themselves; "on by default" has to mean the board is full without
  // each person logging in). Once per NH_FS_EVERY per admin browser: one
  // summary per active user through the admin-gated twin. Opt-outs are skipped
  // here AND refused server-side, so a tombstone survives an admin sweep.
  const nhFsa = { busy: false, tried: 0 };

  function nhFsAdminSummary(st) {
    const days = {};
    const src = st.days || {};
    Object.keys(src).sort().slice(-NH_FS_DAYS).forEach((k) => { if (src[k] > 0) days[k] = Math.round(src[k]); });
    const items = st.items || {};
    const books = Object.keys(items)
      .map((k) => { const it = items[k] || {}; return { t: (it.mediaMetadata && it.mediaMetadata.title) || '', s: it.timeListening || 0 }; })
      .filter((b) => b.t && b.s > 0)
      .sort((a, b) => b.s - a.s).slice(0, 8)
      .map((b) => ({ t: b.t, s: Math.round(b.s) }));
    return { total: Math.round(st.totalTime || 0), days: days, books: books };
  }

  function nhFsAdminSeed() {
    if (!isUserAdmin()) return;
    // #25: gated on the SERVER's social flags, not on the admin's personal
    // toggle, this browser publishes other people's summaries.
    const socA = nhSocEff();
    if (!socA || !socA.time) return;
    const tok = nhSrToken();
    if (!tok || nhFsa.busy || nhFsa.tried > 2) return;
    let last = 0;
    try { last = parseInt(localStorage.getItem('nh-fsa-ts'), 10) || 0; } catch (e) {}
    if (Date.now() - last < NH_FS_EVERY) return;
    nhFsa.busy = true; nhFsa.tried++;
    const H = { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
    Promise.all([
      fetch('/api/users', { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/_nh/api/stats', { headers: H, credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(async (res) => {
      const us = ((res[0] && (res[0].users || res[0])) || []).filter((u) => u && u.isActive !== false);
      if (!us.length) { nhFsa.busy = false; return; } // /api/users failed, not an admin session after all
      const shared = (res[1] && res[1].users) || {};
      for (const u of us) {
        if (shared[u.id] && shared[u.id].out) continue;
        try {
          const st = await fetch('/api/users/' + u.id + '/listening-stats', { headers: H }).then((r) => (r.ok ? r.json() : null));
          if (!st) continue;
          const sum = nhFsAdminSummary(st);
          // The seeder NEVER sends titles: it cannot know another user's
          // shareReading consent, so content only ever arrives from the user's
          // own browser (and njs drops titles on the forUser path anyway).
          sum.books = [];
          sum.user = u.username;
          const full = await fetch('/api/users/' + u.id, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
          if (full && Array.isArray(full.mediaProgress)) sum.fin = { y: new Date().getFullYear(), n: nh3GoalCount(full.mediaProgress) };
          await fetch('/_nh/api/stats-admin?forUser=' + encodeURIComponent(u.id), { method: 'POST', headers: H, credentials: 'include', body: JSON.stringify(sum) });
        } catch (e) {}
      }
      try { localStorage.setItem('nh-fsa-ts', String(Date.now())); } catch (e) {}
      nhFsa.busy = false;
    }).catch(() => { nhFsa.busy = false; });
  }

  function nhFamilyStatsSync() {
    const tok = nhSrToken();
    if (!tok) return;
    const on = nhSettings.familyStats === true;
    if (!on) {
      // #25: unconditional once per load, same reasoning as the progress sync,       // the joined-flag guard left never-opted-in users without any tombstone.
      if (!nhFs.cleared && !nhFs.busy) {
        nhFs.busy = true;
        fetch('/_nh/api/stats', { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } })
          .then((r) => {
            if (r && r.ok) nhFs.cleared = true;
            try { localStorage.removeItem('nh-fs-on'); localStorage.removeItem('nh-fs-ts'); } catch (e) {}
            nhSbInvalidate(); // drop off the board now, not on the next reload
          })
          .catch(() => {})
          .then(() => { nhFs.busy = false; });
      }
      return;
    }
    nhFs.cleared = false;
    const soc = nhSocEff();
    // Same as the progress sync: the user's own post always goes out so a stale
    // tombstone can heal; the server serves nothing while its flag is off.
    if (!soc) return; // still resolving
    if (nhFs.busy || nhFs.tried > 3) return;
    let last = 0;
    try { last = parseInt(localStorage.getItem('nh-fs-ts'), 10) || 0; } catch (e) {}
    if (Date.now() - last < NH_FS_EVERY) return;
    nhFs.busy = true; nhFs.tried++;
    fetch('/api/me/listening-stats', { headers: { Authorization: 'Bearer ' + tok } })
      .then((r) => (r.ok ? r.json() : null))
      .then((st) => {
        if (!st) throw new Error('no stats');
        const days = {};
        const src = st.days || {};
        Object.keys(src).sort().slice(-NH_FS_DAYS).forEach((k) => { if (src[k] > 0) days[k] = Math.round(src[k]); });
        const items = st.items || {};
        const books = Object.keys(items).map((k) => ({
          t: (items[k].mediaMetadata && items[k].mediaMetadata.title) || '',
          s: Math.round(items[k].timeListening || 0),
        })).filter((b) => b.t && b.s > 0).sort((a, b) => b.s - a.s).slice(0, 10);
        // Titles ride along only with BOTH consents: the user's own shareReading
        // toggle (opt-in, #Pawel) and the server's content flag.
        const withTitles = nhSettings.shareReading === true && soc.content;
        return fetch('/_nh/api/stats', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
          body: JSON.stringify({ total: Math.round(st.totalTime || 0), days: days, books: withTitles ? books : [], fin: NH3.user ? { y: new Date().getFullYear(), n: nh3GoalCount() } : undefined }),
        });
      })
      .then((r) => {
        if (r && r.ok) {
          try { localStorage.setItem('nh-fs-on', '1'); localStorage.setItem('nh-fs-ts', String(Date.now())); } catch (e) {}
          nhSbInvalidate(); // the board includes us again
        }
      })
      .catch(() => {})
      .then(() => { nhFs.busy = false; });
  }

  // ---- Social switches (#25) ----
  // What this server shares between users, resolved SERVER-SIDE (admin file >
  // NH_SOCIAL env > built-ins) and fetched once per load. null while loading,   // callers treat that as "not yet", never as "on". A 404 means an older proxy
  // without the endpoint: behave as everything-on, which is what that proxy
  // enforces anyway.
  const nhSoc = { eff: null, fetching: false, tries: 0 };
  function nhSocEff() {
    if (!nhSoc.eff && !nhSoc.fetching && nhSoc.tries < 5) {
      const tok = nhSrToken();
      if (tok) {
        nhSoc.fetching = true;
        nhSoc.tries++;
        fetch('/_nh/api/social', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
          .then((r) => {
            if (r.status === 404 || r.status === 405) return { eff: { time: true, content: true, whoReading: true } };
            return r.ok ? r.json() : null;
          })
          .then((j) => {
            nhSoc.fetching = false;
            if (j && j.eff) nhSoc.eff = j.eff;
          })
          .catch(() => { nhSoc.fetching = false; });
      }
    }
    return nhSoc.eff;
  }

  // ---- Shared book progress (#23): posting side ----
  // Same shape as the A5 stats sync above and gated on the SAME familyStats
  // switch, "share my listening stats" honestly covers which books you are in
  // the middle of. The summary comes from the vuex user (ABS keeps mediaProgress
  // there live), so posting costs one request and no /api/me fetch. Podcast
  // episodes are skipped: the book page is the only consumer.
  const NH_PG_EVERY = 30 * 60 * 1000; // progress moves faster than stats: 30 min, not 6 h
  const nhPg = { busy: false, tried: 0 };
  const nhPga = { busy: false, tried: 0 };

  function nhPgSummary(mediaProgress) {
    const reading = [];
    const done = [];
    (mediaProgress || []).forEach((e) => {
      if (!e || !e.libraryItemId || e.episodeId) return;
      const p = Math.max(Number(e.progress) || 0, Number(e.ebookProgress) || 0);
      const ts = Number(e.finishedAt) || Number(e.lastUpdate) || 0;
      if (e.isFinished) done.push({ i: e.libraryItemId, ts: ts });
      else if (p > 0.001 && p < 1) reading.push({ i: e.libraryItemId, p: Math.round(p * 1000) / 1000, ts: ts });
    });
    reading.sort((a, b) => b.ts - a.ts);
    done.sort((a, b) => b.ts - a.ts);
    return { reading: reading.slice(0, 40), done: done.slice(0, 600) };
  }

  function nhFamilyProgressSync() {
    const tok = nhSrToken();
    if (!tok) return;
    // Governed by the OPT-IN shareReading toggle (Pawel split the consent):
    // which books you read is a different disclosure from how long you listen.
    const on = nhSettings.shareReading === true;
    if (!on) {
      // #25: the tombstone DELETE is UNCONDITIONAL (once per page load), not
      // gated on having joined from this browser. The old joined-flag guard
      // meant a user who never opted in, or who opted out on another device,       // never wrote a tombstone, and the admin seeder then published them.
      // The server no-ops when the tombstone already exists, so this is cheap.
      if (!nhPg.cleared && !nhPg.busy) {
        nhPg.busy = true;
        fetch('/_nh/api/progress', { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } })
          .then((r) => {
            if (r && r.ok) nhPg.cleared = true;
            try { localStorage.removeItem('nh-pg-on'); localStorage.removeItem('nh-pg-ts'); } catch (e) {}
          })
          .catch(() => {})
          .then(() => { nhPg.busy = false; });
      }
      return;
    }
    nhPg.cleared = false;
    const soc = nhSocEff();
    // Post whenever the USER's toggle is on, even while the server flag is off:
    // the record stays dark until an admin enables the feature, but the post
    // lifts any stale plain tombstone (andrzej case) so consent state is true.
    if (!soc) return; // still resolving
    if (nhPg.busy || nhPg.tried > 3) return;
    let last = 0;
    try { last = parseInt(localStorage.getItem('nh-pg-ts'), 10) || 0; } catch (e) {}
    if (Date.now() - last < NH_PG_EVERY) return;
    let mp = null;
    try { mp = window.$nuxt.$store.state.user.user.mediaProgress; } catch (e) {}
    if (!mp) return;
    nhPg.busy = true; nhPg.tried++;
    fetch('/_nh/api/progress', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
      body: JSON.stringify(nhPgSummary(mp)),
    })
      .then((r) => {
        if (r && r.ok) {
          try { localStorage.setItem('nh-pg-on', '1'); localStorage.setItem('nh-pg-ts', String(Date.now())); } catch (e) {}
        }
      })
      .catch(() => {})
      .then(() => { nhPg.busy = false; });
  }

  // Admin seeding twin, the nhFsAdminSeed shape: the book page is complete even
  // for people who never open the web app. Tombstones are respected here and
  // enforced again server-side.
  function nhPgAdminSeed() {
    if (!isUserAdmin()) return;
    // #25: the server switch decides, not the admin's own setting
    const socA = nhSocEff();
    if (!socA || !socA.whoReading) return;
    const tok = nhSrToken();
    if (!tok || nhPga.busy || nhPga.tried > 2) return;
    let last = 0;
    try { last = parseInt(localStorage.getItem('nh-pga-ts'), 10) || 0; } catch (e) {}
    if (Date.now() - last < NH_FS_EVERY) return;
    nhPga.busy = true; nhPga.tried++;
    const H = { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
    Promise.all([
      fetch('/api/users', { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/_nh/api/progress', { headers: H, credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(async (res) => {
      const us = ((res[0] && (res[0].users || res[0])) || []).filter((u) => u && u.isActive !== false);
      if (!us.length) { nhPga.busy = false; return; } // /api/users failed, not an admin session after all
      const shared = (res[1] && res[1].users) || {};
      for (const u of us) {
        // shareReading is ON by default now, so absence is not a refusal and
        // absent users are seedable. Tombstones (the explicit "no") still are.
        if (shared[u.id] && shared[u.id].out) continue;
        try {
          const full = await fetch('/api/users/' + u.id, { headers: H }).then((r) => (r.ok ? r.json() : null));
          if (!full || !Array.isArray(full.mediaProgress)) continue;
          const sum = nhPgSummary(full.mediaProgress);
          sum.user = u.username;
          await fetch('/_nh/api/progress-admin?forUser=' + encodeURIComponent(u.id), { method: 'POST', headers: H, credentials: 'include', body: JSON.stringify(sum) });
        } catch (e) {}
      }
      try { localStorage.setItem('nh-pga-ts', String(Date.now())); } catch (e) {}
      nhPga.busy = false;
    }).catch(() => { nhPga.busy = false; });
  }

  // ---- Year in Review: the caller's own last 12 months ----
  function nhYirMonthKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }

  function nhYearInReview() {
    const T = nhGsT();
    const old = document.getElementById('nh-yir-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-yir-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const title = document.createElement('span'); title.textContent = T.yirTitle || PANEL_T.en.yirTitle;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×';
    x.addEventListener('click', close);
    head.appendChild(title); head.appendChild(x); box.appendChild(head);
    const body = document.createElement('div'); body.className = 'nh-yir-body';
    const loading = document.createElement('div'); loading.className = 'nh-sb-loading'; loading.textContent = '…';
    body.appendChild(loading);
    box.appendChild(body);
    overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);

    const tok = nhSrToken();
    fetch('/api/me/listening-stats', { headers: tok ? { Authorization: 'Bearer ' + tok } : {} })
      .then((r) => (r.ok ? r.json() : null))
      .then((st) => {
        body.textContent = '';
        if (!st) { const e = document.createElement('div'); e.className = 'nh-sb-empty'; e.textContent = T.yirNone || PANEL_T.en.yirNone; body.appendChild(e); return; }
        const days = st.days || {};
        const now = new Date();
        // last 12 months, oldest first
        const months = [];
        for (let i = 11; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          months.push({ key: nhYirMonthKey(d), label: new Intl.DateTimeFormat(getUserLanguage(), { month: 'short' }).format(d), secs: 0 });
        }
        const byMonth = {};
        months.forEach((m) => { byMonth[m.key] = m; });
        let yearSecs = 0, activeDays = 0, best = { d: '', s: 0 };
        const cutoff = new Date(now.getFullYear(), now.getMonth() - 11, 1).toISOString().slice(0, 10);
        Object.keys(days).forEach((k) => {
          const s = days[k] || 0;
          if (s <= 0 || k < cutoff) return;
          const m = byMonth[k.slice(0, 7)];
          if (m) { m.secs += s; yearSecs += s; activeDays++; if (s > best.s) best = { d: k, s: s }; }
        });

        const tiles = document.createElement('div'); tiles.className = 'nh-us-tiles';
        const mk = (val, lab, sub) => {
          const t = document.createElement('div'); t.className = 'nh-us-tile';
          const v = document.createElement('div'); v.className = 'nh-us-val'; v.textContent = val; t.appendChild(v);
          const s = document.createElement('div'); s.className = 'nh-us-sub'; s.textContent = sub || ' '; t.appendChild(s);
          const l = document.createElement('div'); l.className = 'nh-us-lab'; l.textContent = lab; t.appendChild(l);
          return t;
        };
        tiles.appendChild(mk(nhSbFmt(yearSecs), T.yirYear || PANEL_T.en.yirYear, nhSbSub(yearSecs)));
        tiles.appendChild(mk(String(activeDays), T.yirDays || PANEL_T.en.yirDays, ''));
        tiles.appendChild(mk(best.s ? nhSbFmt(best.s) : '-', T.yirBest || PANEL_T.en.yirBest, best.d || ''));
        tiles.appendChild(mk(nhSbFmt(st.totalTime || 0), T.sbAll || PANEL_T.en.sbAll, nhSbSub(st.totalTime || 0)));
        body.appendChild(tiles);

        const secTitle = document.createElement('div'); secTitle.className = 'nh-us-sec'; secTitle.textContent = T.yirMonths || PANEL_T.en.yirMonths;
        body.appendChild(secTitle);
        const chart = document.createElement('div'); chart.className = 'nh-yir-chart';
        const max = Math.max.apply(null, months.map((m) => m.secs).concat([1]));
        months.forEach((m) => {
          const col = document.createElement('div'); col.className = 'nh-yir-col';
          const barWrap = document.createElement('div'); barWrap.className = 'nh-yir-barwrap';
          const bar = document.createElement('div'); bar.className = 'nh-yir-bar';
          bar.style.height = Math.max(2, Math.round((m.secs / max) * 100)) + '%';
          bar.title = nhSbFmt(m.secs);
          barWrap.appendChild(bar);
          const val = document.createElement('div'); val.className = 'nh-yir-val'; val.textContent = m.secs ? nhSbFmt(m.secs) : '';
          const lab = document.createElement('div'); lab.className = 'nh-yir-lab'; lab.textContent = m.label;
          col.appendChild(val); col.appendChild(barWrap); col.appendChild(lab);
          chart.appendChild(col);
        });
        body.appendChild(chart);

        const items = st.items || {};
        const top = Object.keys(items).map((k) => items[k])
          .sort((a, b) => (b.timeListening || 0) - (a.timeListening || 0)).slice(0, 6);
        if (top.length) {
          const th = document.createElement('div'); th.className = 'nh-us-sec'; th.textContent = T.sbTopBooks || PANEL_T.en.sbTopBooks;
          body.appendChild(th);
          const ul = document.createElement('div'); ul.className = 'nh-us-books';
          top.forEach((it) => {
            const row = document.createElement('div'); row.className = 'nh-us-book';
            const nm = document.createElement('span'); nm.className = 'nh-us-bt'; nm.textContent = (it.mediaMetadata && it.mediaMetadata.title) || '-';
            const tm = document.createElement('span'); tm.className = 'nh-us-btime'; tm.textContent = nhSbFmt(it.timeListening);
            row.appendChild(nm); row.appendChild(tm); ul.appendChild(row);
          });
          body.appendChild(ul);
        }
      })
      .catch(() => { body.textContent = ''; const e = document.createElement('div'); e.className = 'nh-sb-empty'; e.textContent = T.yirNone || PANEL_T.en.yirNone; body.appendChild(e); });
  }


  // ######## ported from ABS 2: per-user start page (lines 14765-14822) ########
  // ===================== PER-USER START PAGE (A4) =====================
  // Lands the browser on a chosen library view on APP ENTRY only. Deep links and
  // SPA navigation are never hijacked: the decision keys off the URL captured at
  // script parse time (before ABS's own default-library redirect can move it),
  // runs once per page load, and a sessionStorage guard keeps a tab that already
  // got its start page this session from redirecting again on reload.
  const nhSp = { entry: location.pathname, tried: false, hold: false };
  // Veil hold: when this load WILL likely redirect (setting present, tab hasn't
  // redirected yet, entry looks like a neutral app entry), keep the boot veil up
  // until the decision lands, otherwise the default home paints for a few frames
  // and then jumps to the start page (user: "very jittery"). The template's 4s
  // nh-ready timeout is the unconditional failsafe, so a wrong guess here can
  // never trap the veil. The loose regex tolerates a router base prefix; the
  // strict base-stripped check still decides the actual redirect below.
  try {
    nhSp.hold = !!(nhSettings.startPage && !sessionStorage.getItem('nh-sp-done') &&
      (/(?:^|\/)(?:login\/?)?$/.test(nhSp.entry) || /\/library\/[^/]+\/?$/.test(nhSp.entry)));
  } catch (e) {}
  function nhStartPage() {
    if (nhSp.tried) return;
    // Never veil the login form: an unauthenticated entry lands there and the
    // user has to see it. The post-login redirect is covered by the normal
    // masked page transition instead.
    if (nhSp.hold && /\/login(?:\/|$)/.test(location.pathname)) nhSp.hold = false;
    const nuxt = window.$nuxt;
    if (!nuxt || !nuxt.$router) return; // app not up yet
    const target = String(nhSettings.startPage || '');
    if (!target) { nhSp.tried = true; nhSp.hold = false; return; }
    if (!(nuxt.$store && nuxt.$store.state.user && nuxt.$store.state.user.user)) return; // wait for login
    nhSp.tried = true;
    // Release the veil hold only AFTER the redirect has actually landed (router
    // promise), releasing at push time still unveiled the interim default home
    // for a couple of frames. Every declined path releases immediately.
    const unhold = () => { nhSp.hold = false; };
    if (sessionStorage.getItem('nh-sp-done')) return unhold();
    sessionStorage.setItem('nh-sp-done', '1');
    // Strip the router base (e.g. /audiobookshelf/) off the captured entry URL.
    let entry = nhSp.entry;
    const base = (nuxt.$router.options && nuxt.$router.options.base) || '/';
    if (base !== '/' && entry.indexOf(base) === 0) entry = '/' + entry.slice(base.length);
    entry = entry.replace(/\/+$/, '') || '/';
    if (!(entry === '/' || entry === '/login' || /^\/library\/[^/]+$/.test(entry))) return unhold();
    const cut = target.indexOf(':');
    const view = target.slice(0, cut), lib = target.slice(cut + 1);
    if (!lib) return unhold();
    // authors lives UNDER /bookshelf, a bare /authors route 404s (ABS 2.35)
    const paths = { home: '', bookshelf: '/bookshelf', series: '/bookshelf/series', collections: '/bookshelf/collections', authors: '/bookshelf/authors' };
    if (paths[view] === undefined) return unhold();
    const dest = '/library/' + lib + paths[view];
    const cur = ((nuxt.$route && nuxt.$route.path) || '').replace(/\/+$/, '');
    if (cur !== dest) {
      try { Promise.resolve(nuxt.$router.push(dest)).catch(function () {}).then(unhold); }
      catch (e) { unhold(); }
    } else {
      unhold();
    }
  }


  // ######## ported from ABS 2: rate finished + mark as finished rows (lines 15352-15905) ########
  // ---- "Rate finished" home row -------------------------------------------
  // Books you have finished but never rated. Uses the same community-ratings
  // store as the book page, so a rating left anywhere makes the book drop out.
  let nhRf = { key: '', loading: false, data: null, rates: null, ratesAt: 0 };

  function nhRfHome() {
    if (nhSettings.showRateFinished === false) return null;
    const m = location.pathname.match(/\/library\/([^/]+)\/?$/);
    if (!m) return null;
    // A library that does not do ratings does not get the row that asks for them.
    return nhRatingsLibOn(m[1]) ? m[1] : null;
  }

  // Finished items belonging to ONE library. mediaProgress is server-wide and
  // carries no library id, so the row used to offer every finished item on the
  // server no matter which library you were looking at. ABS's own progress filter
  // answers per library, and the same response carries title + author, which
  // replaced a per-item fetch each. Cached for a minute, like the ratings map.
  // Which library does an item belong to? Answered per item, in one batch call.
  //
  // The obvious route, /api/libraries/:id/items?filter=progress.<base64
  // "finished">, CANNOT be trusted, and this row is the worst possible caller
  // for it. Measured against ABS 2.36.0 shortly after marking twelve books
  // finished: the profile listed 19 finished items while that query returned 3,
  // and its answer varied with the page size asked for (limit=0 -> 18, 200 -> 6,
  // 500 -> 2) before settling on 18 for every limit some minutes later. So it
  // lags progress writes, exactly the moment this row cares about, since you
  // reach it right after finishing something. Gating on it dropped most of a
  // reader's finished books, and often emptied the row completely.
  //
  // mediaProgress is authoritative for WHAT you finished and WHEN (it is the
  // user's own record), and /api/items/batch/get answers WHICH LIBRARY for the
  // handful of ids that matter, a direct item read with no filter layer in
  // front of it, in a single request, and carries the titles too.
  const nhRfLibOf = {};       // itemId -> libraryId ('' = gone / unknowable)
  const nhRfResolving = {};   // itemId -> true while a lookup is in flight
  function nhRfResolve(ids) {
    const want = ids.filter((id) => nhRfLibOf[id] === undefined && !nhRfResolving[id]);
    if (!want.length) return ids.every((id) => nhRfLibOf[id] !== undefined);
    want.forEach((id) => { nhRfResolving[id] = true; });
    const tk = window.__NH_TOKEN || getTokenNH();
    const done = (list) => {
      // Anything asked for but not returned is gone (deleted item); record it as
      // unknowable so the row never waits on it forever.
      const seen = {};
      list.forEach((it) => {
        if (!it || !it.id) return;
        seen[it.id] = true;
        nhRfLibOf[it.id] = it.libraryId || '';
        const md = (it.media && it.media.metadata) || {};
        if (md.title) nhRfTitles[it.id] = md.title;
        nhRfAuthors[it.id] = md.authorName || (md.authors || []).map((x) => x.name).join(', ') || '';
      });
      want.forEach((id) => {
        if (!seen[id]) nhRfLibOf[id] = '';
        delete nhRfResolving[id];
      });
    };
    fetch('/api/items/batch/get', {
      method: 'POST', credentials: 'include',
      headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' },
      body: JSON.stringify({ libraryItemIds: want }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((j) => { done((j && (j.libraryItems || j.results)) || []); })
      .catch((e) => {
        try { console.warn('[NanoHive] batch item lookup failed, falling back to one-by-one:', e && e.message); } catch (e2) {}
        // Older/odd deployments: ask for them individually rather than give up.
        Promise.all(want.map((id) => fetch('/api/items/' + id, { headers: { Authorization: 'Bearer ' + tk }, credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null))).then((list) => done(list.filter(Boolean)));
      });
    return false;
  }

  function nhRateFinished() {
    const libId = nhRfHome();
    const existing = document.getElementById('nh-rate-finished-row');
    if (!libId) { if (existing) existing.remove(); return; }

    // Ratings map: { items: { <itemId>: { <userId>: {...} } } }. Refreshed at most
    // once a minute -- a rating left on the book page should remove the card here
    // without a reload, but this must not become a per-tick request.
    const now = Date.now();
    if (!nhRf.loading && (!nhRf.rates || now - nhRf.ratesAt > 60000)) {
      nhRf.loading = true;
      fetch('/_nh/api/ratings', { headers: { Authorization: 'Bearer ' + (window.__NH_TOKEN || getTokenNH()) }, credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { nhRf.rates = (j && j.items) || {}; nhRf.ratesAt = Date.now(); nhRf.loading = false; })
        .catch(() => { nhRf.rates = {}; nhRf.ratesAt = Date.now(); nhRf.loading = false; });
    }
    if (!nhRf.rates) return;

    let me = null, prog = [];
    try { me = window.$nuxt.$store.state.user.user; prog = (me && me.mediaProgress) || []; } catch (e) {}
    if (!me) return;

    // Ordering comes from the profile (mediaProgress is the only thing that knows
    // when you finished something), library membership from the batch lookup.
    // Only a window of the most recent finishes is resolved, a reader with a
    // thousand finished books should not trigger a thousand lookups to fill a
    // fourteen-card row.
    const recent = prog.filter((x) => x && x.isFinished && x.libraryItemId)
      .sort((a, b) => (b.finishedAt || b.lastUpdate || 0) - (a.finishedAt || a.lastUpdate || 0))
      .map((x) => x.libraryItemId)
      .filter((id) => !(nhRf.rates[id] && nhRf.rates[id][me.id]))
      .slice(0, 60);

    if (!recent.length) { if (existing) existing.remove(); nhRf.key = libId + '|'; return; }
    // Hold the row until membership is known, rather than showing another
    // library's books for a beat and yanking them back out.
    if (!nhRfResolve(recent)) return;

    const ids = recent.filter((id) => nhRfLibOf[id] === libId).slice(0, 14);

    const key = libId + '|' + ids.join(',');
    if (!ids.length) { if (existing) existing.remove(); nhRf.key = key; return; }
    if (existing && existing.dataset.sig === key) return;

    // Titles/covers come from the store's loaded items where possible; anything
    // missing is fetched once and memoised on the row itself.
    const T = nhGsT();
    const row = existing || document.createElement('div');
    row.id = 'nh-rate-finished-row';
    row.dataset.sig = key;
    row.innerHTML = '';
    const h = document.createElement('h2');
    h.className = 'nh-rf-heading';
    h.textContent = T.rfTitle || PANEL_T.en.rfTitle;
    row.appendChild(h);
    const scroll = document.createElement('div');
    scroll.className = 'nh-rf-scroll';
    row.appendChild(scroll);

    const tk = window.__NH_TOKEN || getTokenNH();
    // Titles and authors already arrived with the batch lookup that established
    // library membership, so there is nothing left to fetch per card.
    ids.forEach((id) => {
      const a = document.createElement('a');
      a.className = 'nh-rf-card';
      a.href = NH3.base + NH3.v3path('/item/' + id);
      a.dataset.id = id;
      const coverUrl = '/api/items/' + id + '/cover?width=400' + (tk ? '&token=' + encodeURIComponent(tk) : '');
      const cov = document.createElement('div');
      cov.className = 'nh-rf-cover';
      cov.style.backgroundImage = 'url("' + coverUrl + '")';
      a.appendChild(cov);
      const t = document.createElement('p');
      t.className = 'nh-rf-title';
      t.textContent = nhRfTitles[id] || '';
      t.title = t.textContent; // one line now (2.8.2), the full title on hover
      a.appendChild(t);
      // The tile says what it is instead of only revealing stars under a cursor
      // that a phone does not have. Tapping anywhere on the tile opens the sheet.
      const cta = document.createElement('p');
      cta.className = 'nh-rf-cta';
      const ghost = document.createElement('span');
      ghost.className = 'nh-rt-stars';
      ghost.textContent = '★★★★★';
      cta.appendChild(ghost);
      const ctaLbl = document.createElement('span');
      ctaLbl.textContent = T.rfRate || PANEL_T.en.rfRate;
      cta.appendChild(ctaLbl);
      a.appendChild(cta);
      // Still a real <a> (middle-click / long-press / "open in new tab" all keep
      // working), but a plain click rates rather than navigates -- the sheet
      // carries its own link to the book page.
      a.addEventListener('click', (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button > 0) return;
        ev.preventDefault();
        nhRfSheet(id, nhRfTitles[id] || t.textContent, nhRfAuthors[id] || '', coverUrl, () => {
          // Force the ratings map to refetch so the row's own filter agrees on
          // the next pass, and collapse the card out rather than blinking it away.
          nhRf.ratesAt = 0;
          a.classList.add('nh-rf-done');
          setTimeout(() => { a.remove(); }, 260);
        });
      });
      scroll.appendChild(a);
    });

    if (!row.parentNode) {
      const host = nhHomeRowHost();
      if (host) host.appendChild(row); else return;
    }
    try {
      const sib = nhShelfRows().find((r) => r.id !== 'nh-rate-finished-row' && r.id !== 'nh-recent-series-row');
      const pad = nhShelfIndent(sib);
      if (pad) { row.style.paddingLeft = pad.left; row.style.paddingRight = pad.right; }
    } catch (e) {}
    // Scroll arrows, the ones ABS gives its own shelves (#21). After the cards are
    // in, so the first overflow measurement is against real content.
    try { nhShelfArrows(row, '.nh-rf-heading', '.nh-rf-scroll'); } catch (e) {}
    nhRfSize();
    nhRf.key = key;
  }
  const nhRfTitles = {};
  const nhRfAuthors = {};

  // Tile size for the rate row. Same approach as applyRecentSeriesSize: measure a
  // real, visible ABS cover and title rather than guessing, so the row follows the
  // cover-size button. It used to be hardcoded at 154px/0.82rem, which is why this
  // one row ignored the button and sat at its own size next to everything else.
  function nhRfSize() {
    // Sizes BOTH theme rows (rate-finished and mark-finished) off one measure.
    ['nh-rate-finished-row', 'nh-mark-finished-row', 'nh-up-next-row'].forEach((rid) => nhRfSizeOne(document.getElementById(rid)));
  }
  function nhRfSizeOne(row) {
    if (!row) return;
    let w = 0;
    const els = document.querySelectorAll('.page-bg-gradient div.pb-20 .box-shadow-book');
    for (const el of els) {
      if (el.closest('#nh-hero-container') || el.closest('#nh-recent-series-row') || el.closest('#nh-rate-finished-row') || el.closest('#nh-mark-finished-row') || el.closest('#nh-up-next-row')) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 40) { w = r.width; break; }
    }
    if (!w) { try { w = (window.$nuxt && window.$nuxt.$store && window.$nuxt.$store.state.globals && window.$nuxt.$store.state.globals.bookshelfBookWidth) || 0; } catch (e) {} }
    if (w > 40) {
      const v = Math.round(w) + 'px';
      if (row.style.getPropertyValue('--nh-rf-cw') !== v) row.style.setProperty('--nh-rf-cw', v);
    }
    const titles = document.querySelectorAll('.page-bg-gradient div.pb-20 .box-shadow-book + div.mt-2 p.text-start');
    for (const el of titles) {
      if (el.closest('#nh-hero-container') || el.closest('#nh-recent-series-row')) continue;
      if (el.getBoundingClientRect().width > 10) {
        const fs = getComputedStyle(el).fontSize;
        if (row.style.getPropertyValue('--nh-rf-fs') !== fs) row.style.setProperty('--nh-rf-fs', fs);
        break;
      }
    }
  }

  // Confirmation before any mark-as-finished write (Pawel: a one-tap write was
  // too easy to fire by accident). One dialog for the home row and the stats
  // card; the strings reuse ysMarkDone/impCancel, which every language carries.
  function nhAmfConfirm(title, onYes) {
    const T = nhGsT();
    const old = document.getElementById('nh-amf-confirm'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-amf-confirm';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const ht = document.createElement('span'); ht.textContent = T.ysMarkDone || PANEL_T.en.ysMarkDone;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×';
    x.addEventListener('click', close);
    head.appendChild(ht); head.appendChild(x);
    const bt = document.createElement('p'); bt.className = 'nh-amf-q-title'; bt.textContent = title || '';
    const q = document.createElement('p'); q.className = 'nh-amf-q'; q.textContent = T.amfConfirm || PANEL_T.en.amfConfirm;
    const actions = document.createElement('div'); actions.className = 'nh-amf-actions';
    const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'nh-amf-yes';
    yes.textContent = T.ysMarkDone || PANEL_T.en.ysMarkDone;
    yes.addEventListener('click', () => { close(); onYes(); });
    const no = document.createElement('button'); no.type = 'button'; no.className = 'nh-amf-no';
    no.textContent = T.impCancel || PANEL_T.en.impCancel;
    no.addEventListener('click', close);
    actions.appendChild(yes); actions.appendChild(no);
    box.appendChild(head); box.appendChild(bt); box.appendChild(q); box.appendChild(actions);
    overlay.appendChild(bg); overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  // ===================== MARK AS FINISHED ROW (home) =====================
  // The almost-done books (94%+, idle three days, something else played since)
  // as a home shelf: one tap marks the book finished and the card collapses
  // away. Same visual language as the rate row, so it reuses its classes,
  // resolver caches and sizing.
  const nhAmf = { key: '' };

  function nhAmfHome() {
    if (nhSettings.showMarkFinished === false) return null;
    const m = location.pathname.match(/\/library\/([^/]+)\/?$/);
    return m ? m[1] : null;
  }

  function nhMarkFinishedRow() {
    const libId = nhAmfHome();
    const existing = document.getElementById('nh-mark-finished-row');
    if (!libId) { if (existing) existing.remove(); return; }
    const list = nhAmfList();
    const cand = list.map((x) => x.libraryItemId).slice(0, 60);
    if (!cand.length) { if (existing) existing.remove(); nhAmf.key = libId + '|'; return; }
    if (!nhRfResolve(cand)) return;
    const ids = cand.filter((id) => nhRfLibOf[id] === libId).slice(0, 14);
    const key = libId + '|' + ids.join(',');
    if (!ids.length) { if (existing) existing.remove(); nhAmf.key = key; return; }
    if (existing && existing.dataset.sig === key) return;

    const T = nhGsT();
    const pmap = {};
    list.forEach((x) => { pmap[x.libraryItemId] = Math.max(x.progress || 0, x.ebookProgress || 0); });
    const row = existing || document.createElement('div');
    row.id = 'nh-mark-finished-row';
    row.dataset.sig = key;
    row.innerHTML = '';
    const h = document.createElement('h2');
    h.className = 'nh-rf-heading';
    h.textContent = T.ysMarkDone || PANEL_T.en.ysMarkDone;
    row.appendChild(h);
    const scroll = document.createElement('div');
    scroll.className = 'nh-rf-scroll';
    row.appendChild(scroll);

    const tk = window.__NH_TOKEN || getTokenNH();
    ids.forEach((id) => {
      const a = document.createElement('a');
      a.className = 'nh-rf-card';
      a.href = NH3.base + NH3.v3path('/item/' + id);
      a.dataset.id = id;
      const coverUrl = '/api/items/' + id + '/cover?width=400' + (tk ? '&token=' + encodeURIComponent(tk) : '');
      const cov = document.createElement('div');
      cov.className = 'nh-rf-cover';
      cov.style.backgroundImage = 'url("' + coverUrl + '")';
      a.appendChild(cov);
      const t = document.createElement('p');
      t.className = 'nh-rf-title';
      t.textContent = nhRfTitles[id] || '';
      t.title = t.textContent; // one line now (2.8.2), the full title on hover
      a.appendChild(t);
      const cta = document.createElement('p');
      cta.className = 'nh-rf-cta';
      const chk = document.createElement('span');
      chk.className = 'material-symbols nh-amf-chk';
      chk.textContent = 'check_circle';
      cta.appendChild(chk);
      const ctaLbl = document.createElement('span');
      ctaLbl.textContent = (T.ysMarkDone || PANEL_T.en.ysMarkDone) + (pmap[id] ? ' · ' + Math.floor(pmap[id] * 100) + '%' : '');
      cta.appendChild(ctaLbl);
      a.appendChild(cta);
      // Real <a> for middle-click; a plain click asks, then marks finished.
      a.addEventListener('click', (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button > 0) return;
        ev.preventDefault();
        nhAmfConfirm(nhRfTitles[id] || t.textContent, () => {
          nhFdPatch(id, { isFinished: true }, () => {
            try {
              const mp = window.$nuxt.$store.state.user.user.mediaProgress;
              mp.forEach((x) => { if (x.libraryItemId === id) { x.isFinished = true; x.progress = 1; x.finishedAt = Date.now(); } });
            } catch (e) {}
            a.classList.add('nh-rf-done');
            setTimeout(() => { a.remove(); if (!scroll.children.length) row.remove(); }, 260);
          });
        });
      });
      scroll.appendChild(a);
    });

    if (!row.parentNode) {
      const host = nhHomeRowHost();
      if (host) host.appendChild(row); else return;
    }
    try {
      const sib = nhShelfRows().find((r) => r.id !== 'nh-mark-finished-row' && r.id !== 'nh-rate-finished-row' && r.id !== 'nh-recent-series-row');
      const pad = nhShelfIndent(sib);
      if (pad) { row.style.paddingLeft = pad.left; row.style.paddingRight = pad.right; }
    } catch (e) {}
    try { nhShelfArrows(row, '.nh-rf-heading', '.nh-rf-scroll'); } catch (e) {}
    nhRfSize();
    nhAmf.key = key;
  }

  // Avatar badge: how many books are waiting to be marked finished. Click leads
  // to the Almost done card on the stats page (the badge intercepts, the
  // account link underneath keeps working for normal clicks elsewhere).
  function nhAmfBadge() {
    const link = nh3AccountBtn();
    if (!link) return;
    let b = link.querySelector('.nh-amf-badge');
    const on = nhSettings.showMarkFinished !== false && nhSettings.finishedTools !== false;
    const n = on ? nhAmfList().length : 0;
    if (!n) { if (b) b.remove(); return; }
    const T = nhGsT();
    const shown = n > 9 ? '9+' : String(n);
    const label = n + ' · ' + (T.ysAlmost || PANEL_T.en.ysAlmost);
    if (!b) {
      b = document.createElement('span');
      b.className = 'nh-amf-badge';
      b.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        // the Almost done card lives on Your Stats (/config/stats), NOT the
        // library stats page (that one is the server ranking)
        try { sessionStorage.setItem('nh-amf-goto', '1'); } catch (e) {}
        NH3.go('/account/stats');
      });
      link.appendChild(b);
    }
    if (b.textContent !== shown) b.textContent = shown;
    if (b.title !== label) b.title = label;
  }

  // The badge's landing: once the stats page has painted the Almost done card,
  // scroll it into view and flash it, then forget the errand.
  function nhAmfGoto() {
    let want = null;
    try { want = sessionStorage.getItem('nh-amf-goto'); } catch (e) {}
    if (!want) return;
    const card = document.getElementById('nh-ys-almost');
    if (!card) return;
    try { sessionStorage.removeItem('nh-amf-goto'); } catch (e) {}
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('nh-amf-flash');
    setTimeout(() => { card.classList.remove('nh-amf-flash'); }, 2600);
  }

  // Rate sheet: one book, one oversized star row, an explicit Save. Replaces
  // rating straight off the tile, that needed hover to even appear, and where it
  // did appear on touch a stray tap wrote a rating with no confirmation.
  function nhRfSheet(id, title, author, coverUrl, onSaved) {
    const T = nhGsT();
    const old = document.getElementById('nh-rf-sheet');
    if (old) old.remove();
    let value = 0;

    const overlay = document.createElement('div');
    overlay.id = 'nh-rf-sheet';
    const bg = document.createElement('div');
    bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div');
    box.className = 'nh-rt-modal-box';
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', close);

    const head = document.createElement('div');
    head.className = 'nh-rt-modal-head';
    const htxt = document.createElement('span');
    htxt.textContent = T.rfSheet || PANEL_T.en.rfSheet;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'nh-rt-modal-x';
    x.textContent = '×';
    x.addEventListener('click', close);
    head.appendChild(htxt); head.appendChild(x);
    box.appendChild(head);

    const top = document.createElement('div');
    top.className = 'nh-rf-sheet-top';
    const cv = document.createElement('div');
    cv.className = 'nh-rf-sheet-cover';
    cv.style.backgroundImage = 'url("' + coverUrl + '")';
    const meta = document.createElement('div');
    meta.className = 'nh-rf-sheet-meta';
    const mt = document.createElement('p');
    mt.className = 'nh-rf-sheet-t';
    mt.textContent = title || '';
    const ma = document.createElement('p');
    ma.className = 'nh-rf-sheet-a';
    ma.textContent = author || '';
    meta.appendChild(mt); meta.appendChild(ma);
    top.appendChild(cv); top.appendChild(meta);
    box.appendChild(top);

    // Same two-layer widget as the book page (grey base + amber overlay clipped
    // by width), which gives half-stars for free.
    const pick = document.createElement('div');
    pick.className = 'nh-rf-pick';
    const stars = document.createElement('span');
    stars.className = 'nh-rt-stars';
    const base = document.createElement('span');
    base.textContent = '★★★★★';
    const fill = document.createElement('span');
    fill.className = 'nh-rt-fill';
    fill.textContent = '★★★★★';
    fill.style.width = '0%';
    stars.appendChild(base); stars.appendChild(fill);
    pick.appendChild(stars);
    box.appendChild(pick);

    // Empty until a rating is picked: the old "Pick a rating" line only restated
    // the row of stars right above it. The element stays so its reserved height
    // keeps the buttons from jumping when the value appears.
    const val = document.createElement('p');
    val.className = 'nh-rf-val';
    box.appendChild(val);

    // Pointer events, not mouse events: this has to preview under a dragging
    // thumb as well as a hovering cursor.
    const valueAt = (clientX) => {
      const r = stars.getBoundingClientRect();
      if (!r.width) return 0;
      // Quantise to the chosen step rather than to a hardcoded half star; the
      // smallest pickable rating is one step, never zero.
      const st = nhStarStep();
      const v = Math.ceil(((clientX - r.left) / r.width) * (5 / st)) * st;
      return Math.max(st, Math.min(5, v));
    };
    // The readout follows the preview, not just the commit: at quarter-star
    // precision the stars alone cannot tell you whether you are on 4.25 or 4.5.
    const showVal = (v) => { val.textContent = v ? nhStarText(v) + ' / 5' : ''; };
    const preview = (v) => { nhStarFill(stars, fill, v); showVal(v); };
    const commit = (v) => { value = v; nhStarFill(stars, fill, v); showVal(v); save.disabled = false; };
    stars.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !ev.buttons) preview(valueAt(ev.clientX)); else if (ev.buttons) commit(valueAt(ev.clientX)); });
    // Back to whatever is actually picked, which is nothing until the first tap,
    // and the line then goes empty again rather than keeping a hovered value.
    stars.addEventListener('pointerleave', () => preview(value));
    stars.addEventListener('pointerdown', (ev) => { ev.preventDefault(); commit(valueAt(ev.clientX)); });

    const acts = document.createElement('div');
    acts.className = 'nh-rt-actions';
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'nh-rt-btn';
    save.textContent = T.sdSave || PANEL_T.en.sdSave;
    save.disabled = true;
    // A real button, matching Save's shape in a quieter fill, an underlined link
    // beside a solid button read as two different kinds of control.
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'nh-rt-btn nh-rf-btn2';
    open.textContent = T.rfOpen || PANEL_T.en.rfOpen;
    open.addEventListener('click', () => { close(); nhRouterPush('/item/' + id); });
    const status = document.createElement('span');
    status.className = 'nh-rt-status';
    save.addEventListener('click', () => {
      if (!value || save.disabled) return;
      save.disabled = true;
      status.textContent = '…';
      fetch('/_nh/api/ratings', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + (window.__NH_TOKEN || getTokenNH()), 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ itemId: id, stars: value, review: '' })
      }).then((r) => {
        if (!r.ok) { save.disabled = false; status.textContent = '✗'; return; }
        status.textContent = '';
        close();
        if (onSaved) onSaved();
      }).catch(() => { save.disabled = false; status.textContent = '✗'; });
    });
    // Open on the left, Save on the right (Pawel).
    acts.appendChild(open); acts.appendChild(save); acts.appendChild(status);
    box.appendChild(acts);

    overlay.appendChild(bg);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  // The single element that holds every home shelf row. All rows share one parent
  // (measured), so this is where our injected rows belong too.
  function nhHomeRowHost() {
    return NH3.route().name === 'home' ? nh3HomeScope() : null;
  }


  // ######## ported from ABS 2: home order, rhythm and the rest (lines 15906-16526) ########
  // ---- home section order --------------------------------------------------
  // Keys are ABS's own shelfIds plus our injected rows. Labels come from each
  // row's live <h2>, so the reorder list is automatically in the UI language
  // without translating ABS's shelf names ourselves.
  // A shelf the theme has hidden is still in the DOM (applySettings sets
  // display:none on it), so it must not appear in the reorder list -- the native
  // "Recent Series" shelf is hidden whenever our custom row replaces it, and
  // listing both showed "Recent Series" twice with identical labels.
  function nhSectionHidden(el) {
    if (!el) return true;
    if (getComputedStyle(el).display === 'none') return true;
    // A shelf HOSTING our hero carousel is not a hidden shelf. The carousel replaces
    // that shelf's strip, so the strip is display:none while the section itself is the
    // biggest thing on the page. In STANDARD view the strip is a CHILD of the section,
    // so the inner-row test below condemned the whole section: it dropped out of the
    // reorder list, never received an order value, and an item with no `order` in a flex
    // container sorts to the very top -- Continue Listening stayed pinned first no
    // matter what order the user chose. In DETAIL view the section IS the strip, which
    // is why it only ever misbehaved in one of the two views.
    if (el.dataset && el.dataset.heroInjected === 'true') return false;
    if (el.querySelector('#nh-hero-container')) return false;
    return false;
  }

  function nhHomeSections() {
    const host = nhHomeRowHost();
    if (!host) return [];
    const out = [];
    Array.prototype.forEach.call(host.children, (el) => {
      if (!(el instanceof HTMLElement)) return;
      if (nhSectionHidden(el)) return;
      const key = el.id || nhShelfId(el);
      if (!key) return;
      const h2 = el.querySelector('h2');
      out.push({ key: key, label: (h2 && h2.textContent.trim()) || key, el: el });
    });
    return out;
  }

  function nhHomeOrderApply() {
    if (!nhRfHome() && !/\/library\/[^/]+\/?$/.test(location.pathname)) return;
    const secs = nhHomeSections();
    if (secs.length < 2) return;
    // Remember what exists so the settings panel can offer a list even when the
    // user is not standing on the home page. Written BEFORE the early return for
    // "no order set yet" -- otherwise the panel can never show a list until an
    // order exists, and an order can never be set without a list.
    try { localStorage.setItem('nh-home-sections', JSON.stringify(secs.map((s) => ({ key: s.key, label: s.label })))); } catch (e) {}
    const host = nhHomeRowHost();
    if (!host) return;
    const order = Array.isArray(nhSettings.homeOrder) ? nhSettings.homeOrder : [];
    if (!order.length) {
      // Reset ("use ABS order") has to undo both halves, or the page keeps the last
      // arrangement until a reload.
      if (host.classList.contains('nh-home-flexed')) {
        host.classList.remove('nh-home-flexed');
        secs.forEach((s) => { if (s.el.style.order) s.el.style.order = ''; });
      }
      return;
    }
    const rank = {};
    order.forEach((k, i) => { rank[k] = i; });
    const want = secs.slice().sort((a, b) => {
      const ra = rank[a.key], rb = rank[b.key];
      if (ra === undefined && rb === undefined) return 0;   // both unknown: keep ABS order
      if (ra === undefined) return 1;                        // unknown sinks below ordered ones
      if (rb === undefined) return -1;
      return ra - rb;
    });
    // CSS order, NOT appendChild. Moving ABS's own shelf nodes desynchronised
    // Vue's virtual DOM: it re-inserted them in its own order, we moved them
    // back, and the shelves re-mounted on every pass -- which is what made every
    // book tile on the home page flicker continuously. Setting `order` never
    // touches the tree, so Vue has nothing to react to.
    //
    // The flex context is marked on the HOST -- the element whose children carry
    // those order values -- and marked HERE rather than guessed at in CSS. The old
    // rule (`body.nh-home-ordered #bookshelf div:has(> .bookshelf-row)`) styled
    // whichever div directly contains a shelf strip, which is the host only in
    // ABS's DETAIL home view. In its STANDARD (skeuomorphic) view that is each
    // shelf's OWN wrapper, so the host stayed display:block, `order` does nothing
    // outside a flex/grid parent, and reordering saved but never moved anything
    // (reported from the field). Marking the resolved element cannot drift.
    host.classList.add('nh-home-flexed');
    want.forEach((s, i) => {
      const v = String(i + 1);
      if (s.el.style.order !== v) s.el.style.order = v;
    });
  }

  // ---- even gaps between home rows (2.8.2) ---------------------------------
  // Pawel: "the space between horizontal categories is not unified". ABS's own
  // rows sit 2.75em apart: 0.5em left under the cards, a 1.5em row margin and
  // 0.75em of header padding, where em is the card-size font (16px at the default
  // size, 44px gap; it scales with the +/- control). Every other row type has its
  // own insides: our Rate what you finished row had no header padding (32px above
  // it), the author row keeps more room under its cards, the series row carried
  // a 2.2rem margin, and a custom section order turns the list into a flex column
  // where margins add up instead of collapsing. So nothing here guesses: per row
  // it measures where the heading text starts below the row's top and where the
  // lowest card ends above its bottom, and gives each row the padding-top that
  // leaves exactly 2.75em between the cards above and the heading. Margins are
  // zeroed by .nh-home-rhythm (core.js). Every value is relative to the row's own
  // box, so a second pass changes nothing, and padding never wakes the DOM
  // observer (it only watches childList).
  const NH_RH_CARDS = '[id^="book-card-"], [id^="series-card-"], [id^="author-card-"], [id^="collection-card-"], [id^="playlist-card-"], .nh-rf-card, .nh-rs-card';
  const nhRhCache = new WeakMap();
  function nhRhInsets(row, box, pad) {
    const sig = Math.round(box.width) + 'x' + Math.round(box.height - pad) + ':' + row.childElementCount;
    const c = nhRhCache.get(row);
    if (c && c.sig === sig && Date.now() - c.at < 3000) return c;
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.width > 0 ? r : null; };
    const hero = row.querySelector('#nh-hero-container');
    // heading: the row's title (ABS h2, placard h2, ours), or the hero's greeting
    let headEl = hero ? (hero.firstElementChild || hero) : null;
    if (!headEl) headEl = Array.prototype.find.call(row.querySelectorAll('h2'), (h) => !!vis(h)) || null;
    // content: the lowest card, or for the hero its slides and arrows
    let bottom = -Infinity;
    const take = (el) => { const r = vis(el); if (r && r.bottom > bottom) bottom = r.bottom; };
    if (hero) {
      Array.prototype.forEach.call(hero.children, take);
    } else {
      const cards = row.querySelectorAll(NH_RH_CARDS);
      for (let i = 0; i < cards.length && i < 60; i++) take(cards[i]);
      // What a card shows can hang below its box: at small card sizes our star
      // line under the author wraps out of ABS's card (14px at the smallest
      // size). So the first cards are also looked inside.
      for (let i = 0; i < cards.length && i < 12; i++) {
        const inner = cards[i].querySelectorAll('*');
        for (let k = 0; k < inner.length && k < 60; k++) {
          const el = inner[k];
          if (el.tagName === 'IMG' || (!el.children.length && el.textContent.trim())) take(el);
        }
      }
      if (bottom === -Infinity) {
        // a row type we do not know: anything that paints (text, images, covers)
        const all = row.querySelectorAll('img, p, span, h3, div');
        for (let i = 0; i < all.length && i < 400; i++) {
          const el = all[i];
          if (el.tagName === 'IMG' || (!el.children.length && el.textContent.trim())) take(el);
        }
      }
    }
    if (bottom === -Infinity) return null;
    let headTop = box.top + pad;
    if (headEl) { const hr = vis(headEl); if (hr) headTop = hr.top; }
    const out = { sig, at: Date.now(), head: headTop - box.top - pad, slack: box.bottom - bottom };
    nhRhCache.set(row, out);
    return out;
  }
  function nhHomeRhythm() {
    if (!document.body.classList.contains('nh-home') && !/\/library\/[^/]+\/?$/.test(location.pathname)) return;
    const host = nhHomeRowHost();
    if (!host) return;
    if (!host.classList.contains('nh-home-rhythm')) host.classList.add('nh-home-rhythm');
    const absRow = host.querySelector('.bookshelf-row');
    const em = parseFloat(getComputedStyle(absRow || host).fontSize) || 16;
    const gap = Math.round(2.75 * em);
    // our rows' heading-to-covers spacing follows the same size (core.js)
    if (host.style.getPropertyValue('--nh-row-em') !== em + 'px') host.style.setProperty('--nh-row-em', em + 'px');
    // read everything, then write
    const rows = [];
    Array.prototype.forEach.call(host.children, (el) => {
      if (!(el instanceof HTMLElement) || getComputedStyle(el).display === 'none') return;
      const box = el.getBoundingClientRect();
      if (box.height < 4) return;
      const pad = parseFloat(el.style.paddingTop) || 0;
      const mar = parseFloat(el.style.marginTop) || 0;
      const ins = nhRhInsets(el, box, pad);
      if (ins) rows.push({ el, box, pad, mar, ins });
    });
    rows.sort((a, b) => a.box.top - b.box.top);
    rows.forEach((r, i) => {
      // The first row keeps the page's own top spacing. Every other row gets
      // padding-top for the space it needs, or, when even with none the gap
      // would already be too big (under the welcome carousel at the smallest
      // card size), a negative margin that pulls it up the difference.
      let pad = '', mar = '';
      if (i > 0) {
        const prev = rows[i - 1];
        // with none of our own padding or margin, the gap would be:
        const bare = (r.box.top - r.mar + r.ins.head) - (prev.box.bottom - prev.ins.slack);
        const need = Math.round(gap - bare);
        pad = Math.max(0, need) + 'px';
        if (need < 0) mar = need + 'px';
      }
      const off = (cur, want) => Math.abs((parseFloat(cur) || 0) - (parseFloat(want) || 0)) >= 1 || (!want && cur);
      if (off(r.el.style.paddingTop, pad)) { r.el.style.paddingTop = pad; nhRhCache.delete(r.el); }
      if (off(r.el.style.marginTop, mar)) {
        if (mar) r.el.style.setProperty('margin-top', mar, 'important'); else r.el.style.removeProperty('margin-top');
      }
    });
  }

  // The home rows in one list (Pawel: it used to be a "hide" list and an order list).
  // Names come from the last home page that was drawn, so they read like the page does;
  // rows that are switched off, or empty right now, keep their place with a name of ours.
  function nhHomeRowDefs() {
    const T = nhGsT();
    const word = (k) => { try { return window.$nuxt.$strings[k] || ''; } catch (e) { return ''; } };
    const hide = (k) => ({ get: () => !nhSettings[k], set: (on) => { nhSettings[k] = !on; } });
    const show = (k) => ({ get: () => nhSettings[k] !== false, set: (on) => { nhSettings[k] = on; } });
    const rs = nhSettings.showCustomRecentSeries && nhSettings.customSeriesCards !== false ? 'nh-recent-series-row' : 'recent-series';
    return [
      // Up next stands in for Continue Series (the same books): one or the other, or neither
      { key: 'nh-up-next-row', label: T.unTitle, get: () => nhSettings.showUpNext !== false && !nhSettings.hideHomeContinueSeries, set: (on) => { nhSettings.showUpNext = on; nhSettings.hideHomeContinueSeries = !on; } },
      Object.assign({ key: 'continue-series', label: word('LabelContinueSeries') }, { get: () => !nhSettings.hideHomeContinueSeries && nhSettings.showUpNext === false, set: (on) => { nhSettings.hideHomeContinueSeries = !on; nhSettings.showUpNext = false; } }),
      Object.assign({ key: 'recently-added', label: word('LabelRecentlyAdded') }, hide('hideHomeRecentlyAdded')),
      Object.assign({ key: rs, label: T.rsCard }, hide('hideHomeRecentSeries')),
      Object.assign({ key: 'discover', label: word('LabelDiscover') }, hide('hideHomeDiscover')),
      Object.assign({ key: 'listen-again', label: word('LabelListenAgain') }, hide('hideHomeListenAgain')),
      Object.assign({ key: 'newest-authors', label: word('LabelNewestAuthors') }, hide('hideHomeNewAuthors')),
      Object.assign({ key: 'nh-rate-finished-row', label: T.rfTitle }, show('showRateFinished')),
      Object.assign({ key: 'nh-mark-finished-row', label: T.ysMarkDone }, show('showMarkFinished')),
    ];
  }
  function nhHomeOrderUI(host) {
    const T = nhGsT();
    const wrap = document.createElement('div');
    wrap.className = 'nh-ho-wrap';
    const list = document.createElement('div');
    list.className = 'nh-ho-list';
    wrap.appendChild(list);
    let dragging = false;
    const MEM = 'nh-home-rows'; // the last list, so a row keeps its place while it is off
    const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };

    const render = () => {
      if (dragging) return;
      const defs = nhHomeRowDefs();
      const def = {}; defs.forEach((d) => { def[d.key] = d; });
      const twin = { 'recent-series': 'nh-recent-series-row', 'nh-recent-series-row': 'recent-series' };
      const stale = (k) => twin[k] && !def[k]; // the other form of Recent series
      const rows = read('nh-home-sections').filter((r) => r && r.key && !stale(r.key));
      const put = (r, prev) => {
        if (rows.some((x) => x.key === r.key)) return;
        const at = prev ? rows.findIndex((x) => x.key === prev) : -1;
        rows.splice(at >= 0 ? at + 1 : rows.length, 0, r);
      };
      const mem = read(MEM).filter((r) => r && r.key && def[r.key]);
      mem.forEach((r, i) => put({ key: r.key, label: def[r.key].label || r.label }, i ? mem[i - 1].key : ''));
      defs.forEach((d) => put({ key: d.key, label: d.label }));
      const saved = Array.isArray(nhSettings.homeOrder) ? nhSettings.homeOrder : [];
      const rank = {}; saved.forEach((k, i) => { rank[k] = i; });
      Object.keys(twin).forEach((k) => { if (rank[k] === undefined && rank[twin[k]] !== undefined) rank[k] = rank[twin[k]]; });
      rows.sort((a, b) => {
        const ra = rank[a.key], rb = rank[b.key];
        if (ra === undefined && rb === undefined) return 0;
        if (ra === undefined) return 1;
        if (rb === undefined) return -1;
        return ra - rb;
      });
      try { localStorage.setItem(MEM, JSON.stringify(rows.map((r) => ({ key: r.key, label: r.label })))); } catch (e) {}
      const commit = (order) => {
        nhSettings.homeOrder = order;
        saveSettings();
        nhHoSig = nhHoSnapshotSig();
        render();
        try { nhHomeOrderApply(); } catch (e) {}
      };
      const move = (i, by) => {
        const keys = rows.map((r) => r.key);
        keys.splice(i + by, 0, keys.splice(i, 1)[0]);
        commit(keys);
        // the keyboard stays on the row it is moving
        const b = list.children[i + by] && list.children[i + by].querySelectorAll('.nh-ho-btn')[by < 0 ? 0 : 1];
        if (b && !b.disabled) b.focus({ preventScroll: true });
      };
      list.innerHTML = '';
      rows.forEach((r, i) => {
        const d = def[r.key];
        const item = document.createElement('div');
        item.className = 'nh-ho-item';
        item.dataset.key = r.key;
        const grip = document.createElement('span');
        grip.className = 'nh-ho-grip';
        grip.setAttribute('aria-hidden', 'true');
        grip.innerHTML = '<svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor"><circle cx="2" cy="2" r="1.5"/><circle cx="8" cy="2" r="1.5"/><circle cx="2" cy="8" r="1.5"/><circle cx="8" cy="8" r="1.5"/><circle cx="2" cy="14" r="1.5"/><circle cx="8" cy="14" r="1.5"/></svg>';
        grip.addEventListener('pointerdown', (e) => {
          if (e.button) return;
          e.preventDefault();
          dragging = true;
          item.classList.add('nh-drag');
          const onMove = (ev) => {
            const next = Array.prototype.find.call(list.querySelectorAll('.nh-ho-item:not(.nh-drag)'), (x) => { const b = x.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
            const before = next || list.querySelector('.nh-ho-reset');
            // the others step around the dragged row: taking that one out of the page, even
            // for an instant, would end a finger's drag
            const all = Array.from(list.children), at = all.indexOf(item), to = all.indexOf(before);
            if (to > at) all.slice(at + 1, to).forEach((x) => list.insertBefore(x, item));
            else all.slice(to, at).reverse().forEach((x) => list.insertBefore(x, item.nextSibling));
          };
          const done = () => {
            removeEventListener('pointermove', onMove, true);
            removeEventListener('pointerup', done, true);
            removeEventListener('pointercancel', done, true);
            dragging = false;
            item.classList.remove('nh-drag');
            const keys = Array.prototype.map.call(list.querySelectorAll('.nh-ho-item'), (x) => x.dataset.key);
            if (keys.join() !== rows.map((x) => x.key).join()) commit(keys);
          };
          addEventListener('pointermove', onMove, true);
          addEventListener('pointerup', done, true);
          addEventListener('pointercancel', done, true);
        });
        const nm = document.createElement('span');
        nm.className = 'nh-ho-name';
        nm.textContent = r.label || (d && d.label) || r.key;
        const arrow = (by, icon, say, off) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'nh-ho-btn';
          b.innerHTML = '<span class="material-symbols" aria-hidden="true">' + icon + '</span>';
          b.title = say;
          b.setAttribute('aria-label', say + ': ' + nm.textContent);
          b.disabled = off;
          b.addEventListener('click', () => move(i, by));
          return b;
        };
        const sw = document.createElement('span');
        sw.className = 'nh-ho-sw';
        if (d) {
          const on = d.get();
          item.classList.toggle('nh-ho-off', !on);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'border rounded-full flex items-center ' + (on ? 'bg-success border-success justify-end' : 'bg-primary border-black-100 justify-start');
          b.style.cssText = 'width: 40px; transition: all 0.2s;';
          b.innerHTML = '<span class="rounded-full border border-black-50 shadow-sm bg-white" style="width: 20px; height: 20px;"></span>';
          b.setAttribute('role', 'switch');
          b.setAttribute('aria-checked', String(on));
          b.setAttribute('aria-label', nm.textContent);
          b.addEventListener('click', () => {
            d.set(!on);
            saveSettings(); applySettings(); render();
            const again = Array.prototype.find.call(list.children, (x) => x.dataset.key === r.key);
            if (again) again.querySelector('.nh-ho-sw button').focus({ preventScroll: true });
          });
          sw.appendChild(b);
        }
        item.appendChild(grip); item.appendChild(nm);
        item.appendChild(arrow(-1, 'arrow_upward', T.moveUp, i === 0));
        item.appendChild(arrow(1, 'arrow_downward', T.moveDown, i === rows.length - 1));
        item.appendChild(sw);
        list.appendChild(item);
      });
      const reset = document.createElement('button');
      reset.type = 'button'; reset.className = 'nh-ho-reset';
      reset.textContent = T.hoReset;
      reset.addEventListener('click', () => { try { localStorage.removeItem(MEM); } catch (e) {} commit([]); });
      list.appendChild(reset);
    };
    render.wrap = wrap;
    nhHoRender = render;
    nhHoSig = nhHoSnapshotSig();
    render();
    host.appendChild(wrap);
  }

  // Hiding a shelf changes what this list should contain, but the list was built
  // once when the panel opened, so a hidden section sat there until you closed
  // the panel and reopened it. The underlying snapshot is already correct within a
  // tick (nhHomeOrderApply re-records it from the live home page, which is right
  // behind the settings modal), so all that was missing was a re-render.
  let nhHoRender = null;
  let nhHoSig = '';
  function nhHoSnapshotSig() {
    let raw = '';
    try { raw = localStorage.getItem('nh-home-sections') || ''; } catch (e) {}
    return raw + '|' + JSON.stringify(nhSettings.homeOrder || []) + '|' + nhSettings.showCustomRecentSeries + nhSettings.customSeriesCards;
  }
  function nhHomeOrderSync() {
    // A rebuilt panel leaves the previous closure pointing at a detached node.
    if (!nhHoRender || !nhHoRender.wrap || !nhHoRender.wrap.isConnected) { nhHoRender = null; nhHoSig = ''; return; }
    const sig = nhHoSnapshotSig();
    if (sig === nhHoSig) return;
    nhHoSig = sig;
    nhHoRender();
  }

  // Author cards carry NO id on ABS 2.35 (an [id^="author-card-"] selector matches
  // nothing), so the only stable hooks are cy-id plus the /author/ href. Photo-less
  // cards get an initial medallion drawn by CSS from this attribute, mirroring the
  // narrators page. Runs globally rather than from nhAuthorsBar, because the same
  // card appears in the home page's "Newest Authors" shelf, which that function
  // never sees. The shelf is virtualized and recycles nodes, so this re-runs every
  // tick; it only writes when the value actually changed, so the observer does not
  // thrash.
  function nhAuthorCardInitials() {
    document.querySelectorAll('#bookshelf a[href*="/author/"] [cy-id="imageArea"]').forEach((ia) => {
      if (ia.querySelector('img')) { if (ia.hasAttribute('data-nh-ini')) ia.removeAttribute('data-nh-ini'); return; }
      const p = ia.parentElement && ia.parentElement.querySelector('[cy-id="textInline"] p');
      const ch = (((p && p.textContent.trim().charAt(0)) || '?')).toUpperCase();
      if (ia.getAttribute('data-nh-ini') !== ch) ia.setAttribute('data-nh-ini', ch);
    });
  }

  // Multi-select puts ABS into a mode where a fixed bar covers the appbar. Flag
  // it on <body> so the theme's own appbar additions can step out of the way --
  // the bar and the appbar are both z-index 60, so which one wins is decided by
  // DOM order and varies between ABS builds.
  function nhSelectionClass() {
    let on = false;
    try {
      const g = window.$nuxt.$store.state.globals;
      on = !!(g && Array.isArray(g.selectedMediaItems) && g.selectedMediaItems.length);
    } catch (e) {}
    nh3Cls(document.body, 'toggle', 'nh-selecting', on);
  }

  // Cover-art gate. A settled layout is NOT a finished page: the grid revealed
  // fully laid out with empty cover boxes and the art popped in a beat later
  // (user: "trickle of elements, I see stuff loading"). Wait for the covers that
  // are actually in the first viewport, rows below the fold can stream in unseen
  //, and only on a budget that starts when the STRUCTURE settled, so a slow link
  // degrades to the old behaviour instead of sitting on the 3.5s failsafe.
  // budget: how long to wait for the art once the structure is there. Home
  // passes a short one (#35): on a slow link the shelves sat blank for an
  // extra 1.2s after everything else was ready (measured 2.7s -> 4.0s), and
  // the covers fade in by themselves anyway (nhCoverFadeIn).
  let nhCoverT0 = 0;
  function nhCoversReady(scope, budget) {
    if (!scope) return true;
    if (!nhCoverT0) nhCoverT0 = Date.now();
    if (Date.now() - nhCoverT0 > (budget || 1200)) return true;
    const vh = window.innerHeight || 0;
    const imgs = scope.querySelectorAll('img');
    // Cap the scan: a 120-card shelf must not cost a full layout pass per tick.
    // getBoundingClientRect (not offsetParent), the page is opacity:0 here, which
    // keeps layout, and fixed-position ancestors have no offsetParent.
    for (let i = 0, seen = 0; i < imgs.length && seen < 40; i++) {
      const img = imgs[i];
      // No src yet = ABS has not resolved this cover; that is a structural wait,
      // already covered by the branch gates. Only judge images actually fetching.
      if (!img.getAttribute('src')) continue;
      const r = img.getBoundingClientRect();
      if (!r.width || r.bottom <= 0 || r.top >= vh) continue;
      seen++;
      if (!img.complete) return false;
    }
    return true;
  }

  // Covers that miss the reveal gate must EASE in, not snap. ABS resizes covers on
  // demand, so a first visit to a shelf can take seconds per thumbnail, no reveal
  // gate can wait that out without leaving the user on a blank canvas. Fading each
  // cover as it decodes is what turns the leftover "stuff loading" into something
  // that reads as intentional. ONE delegated capturing listener per scroller (load
  // does not bubble, but it does capture), a per-image handler on a 120-card shelf
  // would cost more than it saves.
  function nhCoverFadeIn() {
    ['bookshelf', 'item-page-wrapper'].forEach(function (id) {
      const el = document.getElementById(id);
      if (!el || el.dataset.nhImgFade === '1') return;
      el.dataset.nhImgFade = '1';
      el.addEventListener('load', function (e) {
        const t = e.target;
        if (t && t.tagName === 'IMG') t.classList.add('nh-img-in');
      }, true);
    });
  }

  // Reveal + re-arm the entrance window. The eased card entrance has to outlive the
  // REVEAL, not the route change: the fixed 2.2s window from navigation had already
  // expired by the time a slow library page appeared, so every card that mounted
  // afterwards popped in instead of fading.
  function nhPageShown(body) {
    body.classList.add('nh-page-ready');
    nhEnterWindow(1200);
  }

  // ABS syncs the user's saved sort into the URL a beat AFTER the shelf first
  // mounts (search "" -> "?sort=media.metadata.title&desc=0"), and that re-query
  // tears the shelf down to zero cards and refetches it. Whether it lands before or
  // after our reveal is a RACE decided by library size and link speed: on the dev
  // sandbox it lands first and the mask covers it, on Pawel's server it lands second
  // so the page appeared and then visibly "reloaded all elements". Hold the reveal
  // until the sync has landed. Bounded, builds that never sync (or libraries with
  // no saved sort) must not sit masked waiting for a param that is not coming.
  // Pre-seed the route query so ABS's post-mount sync is a NO-OP.
  //
  // Verified against an UNTHEMED ABS on :13378, stock Audiobookshelf pushes the bare
  // path and then replaceStates the user's saved sort onto it, which re-queries and
  // rebuilds the whole shelf. We cannot drop that without losing sort persistence and
  // deep links. Instead we arrive with the query already applied, via a router guard
  // that runs BEFORE the page component mounts, so ABS finds nothing to change.
  //
  // The params are LEARNED from ABS, never reconstructed: whatever it settles on for a
  // route is what we replay next time. So we can't drift from its logic (the books grid
  // and the series list use different param sets), and if it ever changes its mind it
  // simply replaceStates once more and we re-learn.
  // localStorage, not session: a first visit in a fresh session would otherwise still
  // pay the double fetch. If the saved sort was changed elsewhere the replayed query
  // is stale for exactly one navigation, ABS replaceStates its own value and we
  // re-learn it, so this is self-correcting rather than something that can go wrong.
  const NH_Q_KEY = 'nh-route-q';
  let nhQMap = {};
  try { nhQMap = JSON.parse(localStorage.getItem(NH_Q_KEY) || '{}') || {}; } catch (e) {}
  const NH_Q_ROUTES = /\/bookshelf(\/series)?\/?$/;

  // Router-relative path. location.pathname carries the deployment prefix (ABS is
  // commonly served under /audiobookshelf) but the router's to.path never does, so
  // keying the map on the raw pathname made every lookup miss.
  function nhRelPath() {
    const base = getBaseNH();
    const p = location.pathname;
    return (base && p.indexOf(base) === 0 ? p.slice(base.length) : p) || '/';
  }

  function nhRememberQuery() {
    const p = nhRelPath();
    if (!NH_Q_ROUTES.test(p) || !location.search) return;
    if (nhQMap[p] === location.search) return;
    nhQMap[p] = location.search;
    try { localStorage.setItem(NH_Q_KEY, JSON.stringify(nhQMap)); } catch (e) {}
  }

  let nhRouterHooked = false;
  function nhHookRouter() {
    if (nhRouterHooked) return;
    const r = window.$nuxt && window.$nuxt.$router;
    if (!r || typeof r.beforeEach !== 'function') return;
    nhRouterHooked = true;
    r.beforeEach(function (to, from, next) {
      try {
        if (nhSettings.pageTransitions === false) return next();
        // Only bare navigations: an explicit query (a filter link, a deep link, the
        // user's own sort click) is the user's intent and must pass through untouched.
        if (to.query && Object.keys(to.query).length) return next();
        if (!NH_Q_ROUTES.test(to.path)) return next();
        const remembered = nhQMap[to.path];
        if (!remembered) return next();
        const query = {};
        remembered.replace(/^\?/, '').split('&').forEach(function (kv) {
          if (!kv) return;
          const i = kv.indexOf('=');
          const k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
          query[k] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1));
        });
        // replace, not push, so this never adds a back-button step. The redirected
        // navigation re-enters this guard with a non-empty query and passes straight
        // through, so there is no loop.
        return next({ path: to.path, query: query, replace: true });
      } catch (e) {}
      next();
    });
  }

  function nhSortSynced(bs) {
    // ONLY the books grid and the series list get a sort param. Collections and
    // playlists share the same #bookshelf component, so vm.orderBy is stale from the
    // last books grid, but never sync one, and gating them just burned the full
    // bound (measured: collections reveal 1740ms instead of ~400ms).
    if (!/\/bookshelf(\/series)?\/?$/.test(location.pathname)) return true;
    if (Date.now() - nhMaskT0 > 1400) return true;
    const vm = bs && bs.__vue__;
    if (!vm || !vm.orderBy) return true;
    return /[?&]sort=/.test(location.search);
  }

  function nhPageReveal() {
    const body = document.body;
    if (!body.classList.contains('nh-page-loading') || body.classList.contains('nh-page-ready')) return;
    const overdue = Date.now() - nhMaskT0 > 3500; // failsafe: never stay hidden
    if (!overdue) {
      const path = location.pathname;
      const page = document.querySelector('#app-content .page');
      // Some routes render NO page container at all (the sandbox's ABS build
      // serves a blank authors list, upstream quirk), don't sit masked on
      // nothing until the 3.5s failsafe.
      if (!page) {
        if (Date.now() - nhMaskT0 > 1200) nhPageShown(body);
        return;
      }
      if (/\/library\/[^/]+\/?$/.test(path)) {
        // HOME: wait for shelves, plus the hero (container or its skeleton, both
        // appear the instant the Continue Listening shelf is identified) and the
        // custom Recent Series row (or certainty that either is not coming).
        const bs = nhShelfFresh();
        if (!bs) return;
        const shelves = nhShelfRows();
        if (!shelves.length) return;
        const clExists = shelves.some(r => nhShelfId(r) === 'continue-listening' ||
          /continue|kontynuuj|weiter|continu/.test(((r.querySelector('h2') || {}).textContent || '').toLowerCase()));
        // The REAL carousel, not its skeleton, with the first-slide-first build it
        // arrives one item-fetch after the shelf, and revealing the skeleton only to
        // swap it a beat later was the last visible home-page flicker.
        const heroSettled = nhSettings.showHeroCarousel === false || !clExists ||
          document.getElementById('nh-hero-container');
        const rsOn = nhSettings.showCustomRecentSeries && nhSettings.customSeriesCards !== false && !nhSettings.hideHomeRecentSeries;
        const rsSettled = !rsOn || document.getElementById('nh-recent-series-row') ||
          (nhRecentSeries.key && !nhRecentSeries.loading && (!nhRecentSeries.data || !nhRecentSeries.data.length));
        if (!heroSettled || !rsSettled) return;
        if (!nhCoversReady(bs, 400)) return;
      } else if (/\/item\/[^/?#]+/.test(path)) {
        // BOOK DETAIL: the redesign has landed once the metadata grid is classed
        // and the HD cover swap has run (book-details.js does both in its tick).
        const ipw = document.getElementById('item-page-wrapper');
        if (!ipw) return;
        if (!ipw.querySelector('.nh-metadata-container')) return;
        // The HD cover swap is polish, not structure, wait briefly, never hostage.
        if (!ipw.querySelector('[data-hd-fixed="true"]') && Date.now() - nhMaskT0 < 1200) return;
        if (!nhCoversReady(ipw)) return;
      } else if (document.body.classList.contains('nh-collections-page')) {
        // Collections hides #bookshelf entirely and renders its own grid, so the
        // card check below can never pass and the page sat on the 1500ms escape
        // hatch (measured: 383ms when a stale card happened to linger, 1595ms
        // otherwise). Gate on the grid we actually draw.
        const g = document.getElementById('nh-cols-grid');
        if (!g || !g.querySelector('.nh-cl-card')) {
          if (Date.now() - nhMaskT0 < 1500) return;
        }
      } else if (/\/library\/[^/]+\/(bookshelf|narrators|authors)/.test(path)) {
        // Grid pages: at least one card rendered, on the FRESH shelf, not the
        // outgoing page's still-mounted one. Two escape hatches: some builds
        // render authors/narrators with NO #bookshelf at all (blank-page ABS
        // quirk), and legitimately empty grids (filter with 0 results) never
        // get a card, neither may hold the mask to the 3.5s failsafe.
        const bs = nhShelfFresh();
        if (!bs) {
          if (Date.now() - nhMaskT0 < 1200) return;
        } else if (!bs.querySelector('[cy-id="card"], [id^="book-card-"], [id^="cover-area-"], [id^="series-card-"], [id^="collection-card-"], [id^="author-card-"], [id^="narrator-card-"]')) {
          if (Date.now() - nhMaskT0 < 1500) return;
        } else if (!nhSortSynced(bs)) {
          // Checked BEFORE the geometry/cover gates: these cards are about to be
          // destroyed by the sync, so measuring or waiting on them is wasted budget.
          return;
        } else if (!nhGridSettled(bs)) {
          // Pawel's priority: no trickle-in. ABS lays the shelf out with the
          // DEFAULT cover size and re-lays it once the user's saved size arrives,
          // which moves every card and changes the side margins a beat after the
          // reveal. Hold the mask until two consecutive samples agree.
          return;
        } else if (!nhCoversReady(bs)) {
          // ...and the boxes must have their art in them, not just their place.
          return;
        }
      } else if (path.includes('/config')) {
        if (!document.querySelector('.configContent')) return;
      } else {
        // Collection/author/playlist details and anything else: content mounted.
        if (!page.firstElementChild) return;
      }
      // Conditions met: reveal two animation frames from now, so everything this
      // tick injected/restyled has actually painted underneath the mask first.
      if (nhPgArm !== path) {
        nhPgArm = path;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (location.pathname === path) nhPageShown(body);
        }));
      }
      return;
    }
    nhPageShown(body);
  }
  try {
    const origPush = history.pushState;
    history.pushState = function () { const r = origPush.apply(this, arguments); try { nhRouteMask(); nhQueueTick(); } catch (e) {} return r; };
    const origReplace = history.replaceState;
    history.replaceState = function () { const r = origReplace.apply(this, arguments); try { nhRouteMask(); nhQueueTick(); } catch (e) {} return r; };
    window.addEventListener('popstate', function () { try { nhRouteMask(); nhQueueTick(); } catch (e) {} });
    nhRouteMask();
  } catch (e) {}

  function nhSeriesReveal() {
    const body = document.body;
    if (!body.classList.contains('nh-series-page') || body.classList.contains('nh-series-ready')) return;
    const bookshelf = document.getElementById('bookshelf');
    const h = document.getElementById('nh-series-header');
    const born = h ? (parseInt(h.dataset.born, 10) || 0) : 0;
    const overdue = born && Date.now() - born > 4000; // failsafe: never stay hidden
    if (!overdue) {
      if (!bookshelf || !h || !bookshelf.classList.contains('nh-with-series-header')) return;
      if (bookshelf.dataset.nhRebuilt !== location.pathname) return;
      // structure + badges are in: reveal two frames from now (post-paint)
      if (bookshelf.dataset.nhRevealArm !== location.pathname) {
        bookshelf.dataset.nhRevealArm = location.pathname;
        const path = location.pathname;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (location.pathname === path) body.classList.add('nh-series-ready');
        }));
      }
      return;
    }
    body.classList.add('nh-series-ready');
  }

  // Veil lift. The head-injected FOUC blocker now paints a full-screen canvas-
  // coloured veil (+spinner) over <body> instead of hiding it, so Vue boots and
  // renders UNDERNEATH, users never see the stock logo / "audiobookshelf" name
  // flash before the theme re-brands them (user report). Reveal on the first tick
  // where the app shell exists: applySettings runs EARLIER in the same tick, so by
  // now the logo/name are already swapped. The 4s head timeout stays as failsafe.
  function nhLiftVeil() {
    const html = document.documentElement;
    if (html.classList.contains('nh-ready')) return;
    if (nhSp.hold) return; // start-page redirect still pending, stay veiled (A4)
    if (!document.querySelector('#appbar a[href$="/"] img') &&
        !document.querySelector('#page-wrapper img[alt="Audiobookshelf Logo"]')) return;
    html.classList.add('nh-ready');
  }


  // ######## ported from ABS 2: book-details.js dates, report, ratings, Goodreads block (lines 601-1715) ########
  // ==========================================
  // 2.5 COMMUNITY RATINGS (server-wide, /_nh/api/ratings)
  // ==========================================
  // Stars + short reviews shared by every user of this server. The nginx side
  // (njs/nh-ratings.js) verifies identity against ABS /api/me, so the client
  // only ever sends its own Bearer token. All user-generated strings are
  // rendered via textContent - never innerHTML.
  // Resilience: right after a hard page load the Vue auth store may not have a
  // token yet, so the first fetch can 401 - retry with backoff instead of
  // latching an error. If the backend truly isn't there (404: theme deployed
  // without the njs API) the section removes itself quietly.
  const nhRt = { itemId: null, ratings: null, tries: 0, timer: null, fetching: false, gone: false, dead: false, editorOpen: false, draft: null, modalOpen: false };

  function nhRtEnabled() {
    // A library can opt out of ratings entirely (podcast libraries do by
    // default) - that decision is owned by enhancements.js, which knows the
    // current library's media type. Absent, assume the library takes part.
    if (window.__nhRatingsHere && !window.__nhRatingsHere()) return false;
    // Same precedence as the rest of the theme: user setting > UI server
    // defaults > operator env config > default ON.
    // core.js resolved user > server defaults > env already
    const layers = [NH3.settings || {}];
    for (const l of layers) {
      if (l && l.showRatings !== undefined && l.showRatings !== null && l.showRatings !== '') return l.showRatings !== false;
    }
    return true;
  }

  function nhRtToken() {
    // First choice: the token sniffed from ABS's own API traffic (core.js mirrors
    // every Authorization header the app sends) - immune to store-layout changes.
    if (window.__NH_TOKEN) return window.__NH_TOKEN;
    try {
      const st = window.$nuxt && window.$nuxt.$store;
      if (st) {
        const t = st.getters['user/getToken'] || (st.state.user.user && (st.state.user.user.accessToken || st.state.user.user.token));
        if (t) return t;
      }
    } catch (e) {}
    try { return localStorage.getItem('token') || (JSON.parse(localStorage.getItem('vuex') || '{}').user || {}).token || ''; } catch (e) { return ''; }
  }

  function nhRtMe() {
    try {
      const st = window.$nuxt && window.$nuxt.$store;
      const u = st && st.state.user && st.state.user.user;
      if (!u || !u.id) return null;
      return { id: String(u.id), name: u.username || 'me', admin: !!st.getters['user/getIsAdminOrUp'] };
    } catch (e) { return null; }
  }

  function nhRtLang() {
    try { if (window.$nuxt && window.$nuxt.$i18n && window.$nuxt.$i18n.locale) return window.$nuxt.$i18n.locale; } catch (e) {}
    return document.documentElement.lang || navigator.language || 'en';
  }

  // ---- Started / Finished dates, under the metadata block in the left column --
  // ABS records both but shows neither. The finished date is EDITABLE (a PATCH of
  // finishedAt sticks); the started date is not - ABS accepts the field, answers
  // 200 and then keeps its own value, verified twice - so it is shown as plain
  // text rather than as a picker that silently does nothing.
  const NH_BD_DT = {
    en: { started: 'Started', finished: 'Finished', edit: 'Change the finished date', editStart: 'Change the started date' },
    pl: { started: 'Rozpoczęto', finished: 'Ukończono', edit: 'Zmień datę ukończenia', editStart: 'Zmień datę rozpoczęcia' },
    de: { started: 'Begonnen', finished: 'Beendet', edit: 'Abschlussdatum ändern', editStart: 'Startdatum ändern' },
    fr: { started: 'Commencé', finished: 'Terminé', edit: 'Modifier la date de fin', editStart: 'Modifier la date de début' },
    es: { started: 'Empezado', finished: 'Terminado', edit: 'Cambiar la fecha de fin', editStart: 'Cambiar la fecha de inicio' }
  };
  function nhBdDtT() { return nh3Prefixed('bd_', NH_BD_DT.en); }

  // Our own started-date overrides, fetched once per session.
  const nhBdStarted = {};
  let nhBdStartedLoaded = false;
  function nhBdLoadStarted() {
    if (nhBdStartedLoaded) return;
    const tk = nhRtToken();
    if (!tk) return;                 // retry on a later tick once the token exists
    nhBdStartedLoaded = true;
    fetch('/_nh/api/dates', { headers: { Authorization: 'Bearer ' + tk }, credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        const it = (j && j.items) || {};
        Object.keys(it).forEach(function (k) { if (it[k] && it[k].startedAt) nhBdStarted[k] = it[k].startedAt; });
      })
      .catch(function () {});
  }

  function nhBdIso(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function nhBdDates() {
    const m = window.location.pathname.match(/\/item\/([^/?#]+)/);
    const host = nh3ItemMeta();
    const old = document.getElementById('nh-bd-dates');
    if (!m || !host) { if (old) old.remove(); return; }
    let prog = null;
    try {
      const mp = window.$nuxt.$store.state.user.user.mediaProgress || [];
      prog = mp.find((x) => x && x.libraryItemId === m[1]) || null;
    } catch (e) {}
    if (!prog || (!prog.startedAt && !prog.finishedAt)) { if (old) old.remove(); return; }
    const T = nhBdDtT();
    nhBdLoadStarted();
    const sig = m[1] + ':' + (nhBdStarted[m[1]] || prog.startedAt || 0) + ':' + (prog.finishedAt || 0);
    let box = old;
    if (box && box.dataset.sig === sig && box.previousElementSibling === host) return;
    if (!box) { box = document.createElement('div'); box.id = 'nh-bd-dates'; }
    box.dataset.sig = sig;
    box.textContent = '';

    const mk = (label) => {
      const cell = document.createElement('div'); cell.className = 'nh-bd-dt';
      const l = document.createElement('span'); l.className = 'nh-bd-dt-l'; l.textContent = label;
      cell.appendChild(l);
      return cell;
    };
    // enhancements.js nhDateWrap: a box you can type a date into plus our
    // calendar, over the hidden date input whose change event saves (#43). The
    // fallback is the old read-only field with our accent icon.
    const wrapDate = (inp) => {
      if (window.__nhDateWrap) return window.__nhDateWrap(inp);
      inp.readOnly = true;
      const w = document.createElement('span'); w.className = 'nh-date-wrap';
      w.appendChild(inp);
      const ic = document.createElement('span'); ic.className = 'nh-date-ico';
      w.appendChild(ic);
      return w;
    };
    const startMs = nhBdStarted[m[1]] || prog.startedAt;
    if (startMs) {
      const c = mk(T.started);
      const inp = document.createElement('input');
      inp.type = 'date'; inp.className = 'nh-bd-dt-inp'; inp.title = T.editStart;
      inp.readOnly = true;
      inp.value = nhBdIso(startMs);
      inp.addEventListener('change', () => {
        if (!inp.value) return;
        const p = inp.value.split('-');
        const ms = new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0).getTime();
        inp.classList.add('nh-bd-dt-saving');
        // Our own store, not ABS: it accepts startedAt and then keeps its own
        // value on every route that exists (verified five ways).
        fetch('/_nh/api/dates', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + nhRtToken(), 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ itemId: m[1], startedAt: ms })
        }).then((r) => {
          inp.classList.remove('nh-bd-dt-saving');
          if (r.ok) { nhBdStarted[m[1]] = ms; box.dataset.sig = ''; }
        }).catch(() => { inp.classList.remove('nh-bd-dt-saving'); });
      });
      c.appendChild(wrapDate(inp));
      box.appendChild(c);
    }
    if (prog.finishedAt) {
      const c = mk(T.finished);
      const inp = document.createElement('input');
      inp.type = 'date'; inp.className = 'nh-bd-dt-inp'; inp.title = T.edit;
      inp.readOnly = true;
      inp.value = nhBdIso(prog.finishedAt);
      inp.addEventListener('change', () => {
        if (!inp.value) return;
        const p = inp.value.split('-');
        const ms = new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0).getTime();
        inp.classList.add('nh-bd-dt-saving');
        fetch('/api/me/progress/' + m[1], {
          method: 'PATCH',
          headers: { Authorization: 'Bearer ' + nhRtToken(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ finishedAt: ms })
        }).then((r) => {
          inp.classList.remove('nh-bd-dt-saving');
          if (!r.ok) return;
          try {
            window.$nuxt.$store.state.user.user.mediaProgress.forEach((x) => { if (x.libraryItemId === m[1]) x.finishedAt = ms; });
          } catch (e) {}
        }).catch(() => { inp.classList.remove('nh-bd-dt-saving'); });
      });
      c.appendChild(wrapDate(inp));
      box.appendChild(c);
    }
    if (!box.childNodes.length) { if (box.parentNode) box.remove(); return; }
    if (box.previousElementSibling !== host || box.parentNode !== host.parentNode) {
      host.parentNode.insertBefore(box, host.nextSibling);
    }
  }

  // ---- Report a problem -----------------------------------------------------
  // Deliberately NOT injected into ABS's three-dot menu. That button is a wrapper
  // that is not directly clickable, its dropdown markup has changed between ABS
  // builds, and an entry hidden in there could not be verified end to end. A
  // labelled link under the metadata is always present, testable, and easier to
  // find when something is actually wrong with a book.
  const NH_RP_REASONS = ['missing', 'quality', 'play', 'wrong', 'chapters', 'other'];
  const NH_RP_T = {
    en: { menu: 'Report a problem', title: 'Report a problem', what: 'What is wrong?', note: 'Anything else the admin should know? (optional)', send: 'Send report', sent: 'Sent. Thanks.', fail: 'Could not send',
      missing: 'Missing or incomplete content', quality: 'Bad audio quality', play: 'Will not play', wrong: 'Wrong book, cover or metadata', chapters: 'Chapters are wrong', other: 'Something else' },
    pl: { menu: 'Zgłoś problem', title: 'Zgłoś problem', what: 'Co jest nie tak?', note: 'Coś jeszcze, co powinien wiedzieć administrator? (opcjonalnie)', send: 'Wyślij zgłoszenie', sent: 'Wysłano. Dzięki.', fail: 'Nie udało się wysłać',
      missing: 'Brakująca lub niepełna treść', quality: 'Zła jakość dźwięku', play: 'Nie odtwarza się', wrong: 'Zła książka, okładka lub metadane', chapters: 'Błędne rozdziały', other: 'Coś innego' },
    de: { menu: 'Problem melden', title: 'Problem melden', what: 'Was stimmt nicht?', note: 'Sonst noch etwas für die Administration? (optional)', send: 'Meldung senden', sent: 'Gesendet. Danke.', fail: 'Senden fehlgeschlagen',
      missing: 'Fehlender oder unvollständiger Inhalt', quality: 'Schlechte Tonqualität', play: 'Spielt nicht ab', wrong: 'Falsches Buch, Cover oder Metadaten', chapters: 'Kapitel stimmen nicht', other: 'Etwas anderes' },
    fr: { menu: 'Signaler un problème', title: 'Signaler un problème', what: 'Quel est le problème ?', note: 'Autre chose à signaler ? (facultatif)', send: 'Envoyer', sent: 'Envoyé. Merci.', fail: 'Envoi impossible',
      missing: 'Contenu manquant ou incomplet', quality: 'Mauvaise qualité audio', play: 'Ne se lit pas', wrong: 'Mauvais livre, couverture ou métadonnées', chapters: 'Chapitres incorrects', other: 'Autre chose' },
    es: { menu: 'Informar de un problema', title: 'Informar de un problema', what: '¿Qué ocurre?', note: '¿Algo más que deba saber el administrador? (opcional)', send: 'Enviar informe', sent: 'Enviado. Gracias.', fail: 'No se pudo enviar',
      missing: 'Contenido ausente o incompleto', quality: 'Mala calidad de audio', play: 'No se reproduce', wrong: 'Libro, portada o metadatos incorrectos', chapters: 'Capítulos incorrectos', other: 'Otra cosa' }
  };
  function nhRpT() {
    // The shared panel dictionary carries rp* in every language (round 12);
    // the local table below stays as the fallback shape.
    try {
      const T = window.__nhPanelT && window.__nhPanelT();
      if (T && T.rpTitle) {
        return { menu: T.rpMenu, title: T.rpTitle, what: T.rpWhat, note: T.rpNote, send: T.rpSend, sent: T.rpSent, fail: T.rpFail,
          missing: T.rpMissing, quality: T.rpQuality, play: T.rpPlay, wrong: T.rpWrong, chapters: T.rpChapters, other: T.rpOther };
      }
    } catch (e) {}
    return NH_RP_T[(nhRtLang().split('-')[0] || 'en').toLowerCase()] || NH_RP_T.en;
  }

  function nhRpDialog(itemId, title) {
    const T = nhRpT();
    const old = document.getElementById('nh-rp-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-rp-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const h = document.createElement('span'); h.textContent = T.title;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×';
    x.addEventListener('click', close);
    head.appendChild(h); head.appendChild(x); box.appendChild(head);

    const bk = document.createElement('p'); bk.className = 'nh-rp-book'; bk.textContent = title || '';
    box.appendChild(bk);
    const lbl = document.createElement('p'); lbl.className = 'nh-rp-lbl'; lbl.textContent = T.what;
    box.appendChild(lbl);
    // A real radio group: keyboard-navigable and announced correctly, unlike a
    // row of divs.
    const group = document.createElement('div'); group.className = 'nh-rp-reasons';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', T.what);
    let chosen = '';
    NH_RP_REASONS.forEach((key, idx) => {
      const id = 'nh-rp-r-' + key;
      const row = document.createElement('label'); row.className = 'nh-rp-reason'; row.htmlFor = id;
      const inp = document.createElement('input');
      inp.type = 'radio'; inp.name = 'nh-rp-reason'; inp.id = id; inp.value = key;
      if (idx === 0) { inp.checked = true; chosen = key; }
      inp.addEventListener('change', () => { if (inp.checked) chosen = key; });
      const span = document.createElement('span'); span.textContent = T[key];
      row.appendChild(inp); row.appendChild(span);
      group.appendChild(row);
    });
    box.appendChild(group);

    const ta = document.createElement('textarea');
    ta.id = 'nh-rp-note'; ta.maxLength = 600; ta.placeholder = T.note;
    box.appendChild(ta);

    const acts = document.createElement('div'); acts.className = 'nh-rt-actions';
    const send = document.createElement('button'); send.type = 'button'; send.className = 'nh-rt-btn'; send.textContent = T.send;
    const status = document.createElement('span'); status.className = 'nh-rt-status';
    send.addEventListener('click', () => {
      send.disabled = true; status.textContent = '…';
      fetch('/_nh/api/reports', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + nhRtToken(), 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ itemId: itemId, title: title || '', reason: chosen, note: ta.value || '' })
      }).then((r) => {
        if (!r.ok) { send.disabled = false; status.textContent = T.fail; return; }
        status.textContent = T.sent;
        setTimeout(close, 1100);
      }).catch(() => { send.disabled = false; status.textContent = T.fail; });
    });
    acts.appendChild(send); acts.appendChild(status);
    box.appendChild(acts);
    overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);
  }

  // Preferred home for the report action: FIRST entry of the book page's
  // three-dot menu. That menu is a Vue component whose `items` array we can
  // unshift into - far more robust than injecting DOM into a dropdown whose
  // markup ABS has changed before. Its action name is ours, so the emit is
  // intercepted here rather than handed to ABS, which would not know it.
  function nhKebabReport() {
    // ABS 3's item menu is a React popup we cannot add to: the standalone button is used.
    if (window.$nuxt && window.$nuxt.__nh3) return false;
    // The tracks table's row kebabs also carry [aria-haspopup=menu] - and sit
    // earlier in the DOM, which is exactly how the entry first shipped into the
    // WRONG menu (Pawel's screenshot: Report above Download/Delete/More Info).
    // The real item menu is the ui-context-menu-dropdown in the Play-button row;
    // it has NO aria-haspopup, so it is identified by its vm's own items
    // (Collections / Playlists / …), never by markup.
    // First, take the entry back out of any tracks menu it was put into.
    document.querySelectorAll('#item-page-wrapper .tracksTable [aria-haspopup="menu"], #item-page-wrapper table [aria-haspopup="menu"]').forEach((el) => {
      let tvm = null;
      try { tvm = el.__vue__ || (el.parentElement && el.parentElement.__vue__); } catch (e) {}
      if (tvm && Array.isArray(tvm.items)) {
        const idx = tvm.items.findIndex((x) => x && x.action === 'nh-report');
        if (idx >= 0) tvm.items.splice(idx, 1);
      }
    });
    let vm = null;
    const cands = document.querySelectorAll('#item-page-wrapper div.relative');
    for (const el of cands) {
      if (el.closest('.tracksTable, table')) continue;
      let cvm = null;
      try { cvm = el.__vue__; } catch (e) {}
      // 'playlists' too, not just 'collections': Collections needs the update
      // permission, so a REGULAR user's item menu is e.g. [playlists, download]
      // and matching on collections alone left them the fallback link (Pawel).
      // Playlists is in every signed-in user's item menu; download alone is NOT
      // a valid marker - the tracks-table kebabs are download-only.
      if (cvm && Array.isArray(cvm.items) &&
          cvm.items.some((x) => x && (x.action === 'collections' || x.action === 'playlists' || x.action === 'nh-report'))) { vm = cvm; break; }
    }
    if (!vm || !Array.isArray(vm.items)) return false;
    if (!vm.__nhRpHooked) {
      vm.__nhRpHooked = true;
      const orig = vm.$emit.bind(vm);
      vm.$emit = function (name) {
        const args = Array.prototype.slice.call(arguments, 1);
        const a = args[0];
        const act = a && (a.action || a);
        if (act === 'nh-report') {
          const mm = window.location.pathname.match(/\/item\/([^/?#]+)/);
          const h1 = document.querySelector('.page-bg-gradient h1');
          if (mm) nhRpDialog(mm[1], h1 ? h1.textContent.trim() : '');
          return;                       // never forward an action ABS cannot handle
        }
        return orig.apply(vm, arguments);
      };
    }
    // `items` may be recomputed by ABS; the guard means the tick simply re-adds it.
    if (!vm.items.some((x) => x && x.action === 'nh-report')) {
      vm.items.unshift({ text: nhRpT().menu, action: 'nh-report' });
    }
    return true;
  }

  function nhReportLink() {
    const m = window.location.pathname.match(/\/item\/([^/?#]+)/);
    const host = nh3ItemMeta();
    const old = document.getElementById('nh-rp-link');
    if (!m || !host) { if (old) old.remove(); return; }
    // In the menu is where Pawel wants it. The standalone link stays only as a
    // fallback for a build where the menu component is not what we expect -
    // otherwise the feature would simply vanish.
    if (nhKebabReport()) { if (old) old.remove(); return; }
    let btn = old;
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'nh-rp-link';
      btn.innerHTML = '<span class="material-symbols">flag</span>';
      btn.appendChild(document.createTextNode(' ' + nhRpT().menu));
      btn.addEventListener('click', () => {
        const h1 = document.querySelector('.page-bg-gradient h1');
        const mm = window.location.pathname.match(/\/item\/([^/?#]+)/);
        if (mm) nhRpDialog(mm[1], h1 ? h1.textContent.trim() : '');
      });
    }
    // after the dates block when there is one, otherwise straight after metadata
    const dates = document.getElementById('nh-bd-dates');
    const anchor = (dates && dates.parentNode === host.parentNode) ? dates : host;
    if (btn.previousElementSibling !== anchor || btn.parentNode !== anchor.parentNode) {
      anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    }
  }

  const NH_RT_T = {
    en: { ratingWords: ['rating', 'ratings'], reviewWords: ['review', 'reviews'], yourLabel: 'Your rating:', rateHint: 'Click to rate', ph: 'Add a short review (optional)…', save: 'Save', clear: 'Remove', addReview: 'Add a review', editReview: 'Edit review', you: 'you', err: 'Could not save', del: 'remove' },
    pl: { ratingWords: ['ocena', 'oceny', 'ocen'], reviewWords: ['recenzja', 'recenzje', 'recenzji'], yourLabel: 'Twoja ocena:', rateHint: 'Kliknij, aby ocenić', ph: 'Dodaj krótką recenzję (opcjonalnie)…', save: 'Zapisz', clear: 'Usuń', addReview: 'Dodaj recenzję', editReview: 'Edytuj recenzję', you: 'ty', err: 'Nie udało się zapisać', del: 'usuń' }
  };
  function nhRtT() { return nh3Prefixed('rt_', NH_RT_T.en); }

  // "Anonymous" for masked rating names, in all 40 languages: bridged from
  // enhancements.js (loads before this file and owns the full tables).
  function nhRtAnonLabel() {
    try { const v = window.__nhAnonLabel && window.__nhAnonLabel(); if (v) return v; } catch (e) {}
    return (nhRtLang().split('-')[0] || 'en').toLowerCase() === 'pl' ? 'Anonim' : 'Anonymous';
  }

  // Pluralize with Polish three-form support: [one, few, many]; English: [one, many].
  function nhRtWord(n, forms) {
    if (forms.length === 2) return n === 1 ? forms[0] : forms[1];
    if (n === 1) return forms[0];
    const d = n % 10, h = n % 100;
    if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return forms[1];
    return forms[2];
  }

  // Ink-aware clip so a half star splits at the glyph's visual middle - the
  // shared helper lives in enhancements.js (always loaded first); the naive
  // row-percentage stays as the fallback shape.
  function nhRtFillSet(wrap, fill, v) {
    if (window.__nhStarFill) { window.__nhStarFill(wrap, fill, v); return; }
    fill.style.width = (Math.max(0, Math.min(5, v || 0)) / 5 * 100) + '%';
  }

  // Every rating number on this page, formatted for the chosen precision - a
  // hardcoded toFixed(1) turned a 4.25 quarter-star rating into "4.3".
  function nhRtStarText(v) {
    return window.__nhStarText ? window.__nhStarText(v) : String(Number((+v || 0).toFixed(2)));
  }

  // The ★ glyph comes from whatever symbol font the platform falls back to
  // (Segoe UI Symbol on Windows), and several of those draw the ink LOW inside
  // the line box - so a flex-centred row shows the stars sagging under the
  // score and review text (Pawel's long-unreproducible report; it is font-
  // dependent, which is why another machine looked fine). Measure the actual
  // ink of the rendered glyph against the font's line box with canvas metrics
  // and counter-shift the element by exactly that difference.
  function nhRtStarNudge(el, tries) {
    try {
      // stars replaced before they reached the page never connect: stop waiting after ~1s
      if (!el.isConnected) { const n = (tries || 0) + 1; if (n < 60) requestAnimationFrame(function () { nhRtStarNudge(el, n); }); return; }
      const cs = getComputedStyle(el);
      const ctx2 = (nhRtStarNudge._c = nhRtStarNudge._c || document.createElement('canvas').getContext('2d'));
      ctx2.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' / ' + cs.lineHeight + ' ' + cs.fontFamily;
      const g = ctx2.measureText('★');
      const f = ctx2.measureText('Hg');
      if (g.actualBoundingBoxAscent === undefined || f.fontBoundingBoxAscent === undefined) return;
      const inkMid = (g.actualBoundingBoxAscent - g.actualBoundingBoxDescent) / 2;
      const boxMid = (f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2;
      const off = inkMid - boxMid; // negative = ink sits low = translate up
      if (Math.abs(off) > 0.5) el.style.transform = 'translateY(' + off.toFixed(2) + 'px)';
    } catch (e) {}
  }

  function nhRtStarsEl(value, big) {
    const wrap = document.createElement('span');
    wrap.className = 'nh-rt-stars';
    if (big) wrap.id = 'nh-rt-picker';
    const base = document.createElement('span');
    base.textContent = '★★★★★';
    const fill = document.createElement('span');
    fill.className = 'nh-rt-fill';
    fill.textContent = '★★★★★';
    wrap.appendChild(base); wrap.appendChild(fill);
    nhRtFillSet(wrap, fill, value || 0);
    wrap._fill = fill;
    requestAnimationFrame(function () { nhRtStarNudge(wrap); });
    return wrap;
  }

  function nhRtHeaders(json) {
    const h = {};
    const t = nhRtToken();
    if (t) h['Authorization'] = 'Bearer ' + t;
    if (json) h['Content-Type'] = 'application/json';
    return h;
  }

  function nhRtRemove() {
    const s = document.getElementById('nh-ratings');
    if (s) s.remove();
    const m = document.getElementById('nh-rt-modal');
    if (m) m.remove();
  }

  function nhRtRetry(itemId) {
    nhRt.tries++;
    if (nhRt.tries > 6) {
      nhRt.dead = true;
      try { console.warn('[NanoHive] ratings: giving up after retries, last HTTP status: ' + (nhRt.lastStatus || 'network/no-token')); } catch (e) {}
      nhRtRemove();
      return;
    }
    clearTimeout(nhRt.timer);
    nhRt.timer = setTimeout(() => { if (nhRt.itemId === itemId) nhRtFetch(itemId); }, 1200 * nhRt.tries);
  }

  function nhRtFetch(itemId) {
    if (nhRt.fetching) return;
    if (!nhRtToken()) { nhRt.lastStatus = 'no-token'; nhRtRetry(itemId); return; } // auth store not hydrated yet
    nhRt.fetching = true;
    // admins read the nginx-gated twin: names privacy (#27 follow-up) masks
    // the regular view, the twin returns everything with anon/hidden flags
    const meAdm = nhRtMe();
    fetch((meAdm && meAdm.admin ? '/_nh/api/ratings-admin' : '/_nh/api/ratings') + '?item=' + encodeURIComponent(itemId), { headers: nhRtHeaders(), credentials: 'include' })
      .then(r => {
        if (r.status === 404 || r.status === 405) { nhRt.gone = true; return null; } // no njs backend behind this proxy
        if (!r.ok) { nhRt.lastStatus = r.status; throw new Error(r.status); }
        return r.json();
      })
      .then(j => {
        nhRt.fetching = false;
        if (nhRt.itemId !== itemId) return; // navigated away meanwhile
        if (nhRt.gone) { nhRtRemove(); return; }
        nhRt.ratings = (j && j.items && j.items[itemId]) || {};
        nhRt.tries = 0;
        nhRtRender();
      })
      .catch(() => {
        nhRt.fetching = false;
        // Distinguish "never had a token" from "request died on the wire".
        if (typeof nhRt.lastStatus !== 'number') nhRt.lastStatus = 'network-error';
        if (nhRt.itemId === itemId) nhRtRetry(itemId);
      });
  }

  function nhRtSave(stars, review, forUser, statusEl) {
    const body = { itemId: nhRt.itemId, stars: stars, review: review || '' };
    if (forUser) body.forUser = forUser;
    // Moderating someone else's rating goes through the admin-gated twin of the
    // endpoint: admin-ness is proven by nginx replaying the token against an
    // admin-only ABS route, because the token itself no longer says.
    const url = forUser ? '/_nh/api/ratings-admin' : '/_nh/api/ratings';
    fetch(url, { method: 'POST', headers: nhRtHeaders(true), credentials: 'include', body: JSON.stringify(body) })
      .then(r => {
        if (!r.ok) {
          return r.text().then(t => {
            try { console.warn('[NanoHive] ratings save failed: HTTP ' + r.status + ' ' + String(t).slice(0, 200)); } catch (e) {}
            throw new Error(r.status);
          });
        }
        return r.json();
      })
      .then(j => {
        nhRt.ratings = (j.items && j.items[body.itemId]) || {};
        nhRt.err = false;
        if (nhRt.closing) { nhRt.closing = false; nhRt.editorOpen = false; nhRt.draft = null; }
        nhRtRender();
        // Let the card badges / library filter (enhancements.js) patch their
        // shared ratings map without a refetch.
        try { window.dispatchEvent(new CustomEvent('nh-rating-change', { detail: { itemId: body.itemId, ratings: nhRt.ratings } })); } catch (e) {}
      })
      .catch(() => { nhRt.closing = false; if (statusEl) statusEl.textContent = nhRtT().err; });
  }

  function nhRtEl(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }
  // "4.0" next to "4.5": scores in one row keep one shape
  function nhRtOneDec(v) { const t = nhRtStarText(v); return /^\d+$/.test(t) ? t + '.0' : t; }

  // Stars you can point at: hovering shows the value, a click gives it.
  function nhRtPick(stars, rest, show, pick) {
    const valFrom = (e) => {
      const rect = stars.getBoundingClientRect();
      // Rating precision is a setting (full / half / quarter stars)
      const st = (window.__nhStarStep && window.__nhStarStep()) || 0.5;
      const v = Math.ceil(((e.clientX - rect.left) / rect.width) * (5 / st)) * st;
      return Math.max(st, Math.min(5, v));
    };
    stars.addEventListener('mousemove', (e) => { const v = valFrom(e); nhRtFillSet(stars, stars._fill, v); show(v); });
    stars.addEventListener('mouseleave', () => { nhRtFillSet(stars, stars._fill, rest); show(null); });
    stars.addEventListener('click', (e) => pick(valFrom(e), e));
  }

  // Your own rating in the row. Not rated yet: click a star. Rated: a click opens the
  // small window with the big stars, the review and Remove. A finger is too wide for the
  // small stars, so a tap always opens that window.
  function nhRtMine(T, mine) {
    const g = nhRtEl('span', 'nh-rt-g nh-rt-me');
    const P = (window.__nhPanelT && window.__nhPanelT()) || {};
    const toggle = (on) => {
      nhRt.editorOpen = on;
      if (on) { if (nhRt.draft === null) nhRt.draft = (mine && mine.review) || ''; nhCmW.qOpen = false; nhCmW.pick = null; }
      nhRtRender();
      const pop = on && document.querySelector('#nh-ratings .nh-rt-mypop');
      if (pop) pop.focus({ preventScroll: true });
    };
    const btn = nhRtEl('button', 'nh-rt-meb');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', String(!!nhRt.editorOpen));
    btn.title = mine ? (mine.review ? T.editReview : T.addReview) : T.rateHint;
    btn.setAttribute('aria-label', T.yourLabel + ' ' + (mine ? nhRtStarText(mine.stars) : T.rateHint));
    const lab = nhRtEl('span', 'nh-rt-melab', mine ? (P.rtRowYou || 'You') : (P.rfRate || 'Rate'));
    const stars = nhRtStarsEl(mine ? mine.stars : 0);
    const status = nhRtEl('span', 'nh-rt-status');
    btn.append(lab, stars);
    g.append(btn, status);
    btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(!nhRt.editorOpen); });
    if (!mine) {
      const word = lab.textContent;
      nhRtPick(stars, 0, (v) => {
        if (v !== null && !lab.style.minWidth) lab.style.minWidth = lab.offsetWidth + 'px'; // the number takes the word's place, nothing moves
        nhTxt(lab, v === null ? word : nhRtStarText(v));
        lab.classList.toggle('nh-rt-on', v !== null);
      }, (v, e) => {
        if (matchMedia('(hover: none)').matches || !e.detail) return;
        e.stopPropagation();
        status.textContent = '…';
        nhRtSave(v, '', null, status);
      });
    }
    if (nhRt.editorOpen) g.appendChild(nhRtMyPop(T, mine, toggle));
    return g;
  }

  function nhRtMyPop(T, mine, toggle) {
    const pop = nhRtEl('div', 'nh-rt-cm-pop nh-rt-mypop');
    pop.tabIndex = -1;
    pop.setAttribute('role', 'dialog');
    const name = T.yourLabel.replace(/\s*[:：]\s*$/, '');
    pop.setAttribute('aria-label', name);
    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') toggle(false); }); // ABS's player shortcuts
    const status = nhRtEl('span', 'nh-rt-status');
    const row = nhRtEl('div', 'nh-rt-big');
    const stars = nhRtStarsEl(mine ? mine.stars : 0, true);
    const rest = mine ? nhRtStarText(mine.stars) : '';
    const score = nhRtEl('b', 'nh-rt-score', rest);
    nhRtPick(stars, mine ? mine.stars : 0, (v) => { nhTxt(score, v === null ? rest : nhRtStarText(v)); score.classList.toggle('nh-rt-score-preview', v !== null); }, (v) => {
      status.textContent = '…';
      nhRtSave(v, (mine && mine.review) || '', null, status);
    });
    row.append(stars, score);
    pop.append(nhRtEl('div', 'nh-rt-cm-pt', name), row);
    if (!mine) { pop.appendChild(status); return pop; }
    const ta = nhRtEl('textarea');
    ta.id = 'nh-rt-review';
    ta.maxLength = 1500;
    ta.placeholder = T.ph;
    ta.setAttribute('aria-label', mine.review ? T.editReview : T.addReview);
    ta.value = nhRt.draft || '';
    ta.addEventListener('input', () => { nhRt.draft = ta.value; });
    const act = nhRtEl('div', 'nh-rt-actions');
    const save = nhRtEl('button', 'nh-rt-btn', T.save);
    save.type = 'button';
    save.addEventListener('click', () => { nhRt.closing = true; status.textContent = '…'; nhRtSave(mine.stars, ta.value.trim(), null, status); });
    const del = nhRtEl('button', 'nh-rt-link', T.clear);
    del.type = 'button';
    del.addEventListener('click', () => { nhRt.closing = true; status.textContent = '…'; nhRtSave(0, '', null, status); });
    act.append(save, status, del);
    pop.append(ta, act);
    return pop;
  }

  // Lines between two groups only where both stand in the same row, and an open window
  // stays on the screen. Runs after a repaint and when the width changes.
  function nhRtFit(section) {
    if (!section.isConnected) return;
    const mid = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
    const bar = section.querySelector('.nh-rt-bar');
    if (!bar) return;
    bar.querySelectorAll('.nh-rt-sep').forEach((s) => {
      let n = s.nextElementSibling;
      if (n && n.classList.contains('nh-rt-br')) n = n.nextElementSibling;
      s.classList.toggle('nh-rt-off', !n || Math.abs(mid(n) - mid(s.previousElementSibling)) > 14);
    });
    const end = bar.lastElementChild, before = end.previousElementSibling;
    end.classList.toggle('nh-rt-low', !!before && end.offsetHeight > 0 && Math.abs(mid(end) - mid(before)) > 14);
    const pop = bar.querySelector('.nh-rt-cm-pop');
    if (pop) {
      pop.style.translate = '';
      const r = pop.getBoundingClientRect(), over = r.right - (document.documentElement.clientWidth - 12);
      const dx = over > 0 ? -over : r.left < 12 ? 12 - r.left : 0;
      if (dx) pop.style.translate = Math.round(dx) + 'px 0';
    }
    if (!section._ro) {
      let w = section.offsetWidth;
      section._ro = new ResizeObserver(() => { if (section.offsetWidth !== w) { w = section.offsetWidth; nhRtFit(section); } });
      section._ro.observe(section);
    }
  }

  function nhRtRender() {
    const oldModal = document.getElementById('nh-rt-modal');
    if (oldModal) oldModal.remove();
    const section = document.getElementById('nh-ratings');
    if (!section) return;
    const T = nhRtT();
    const lang = nhRtLang();
    // the small buttons at the end (note, bookmarks) are mine.js's: their box outlives a repaint
    const end = section.querySelector('.nh-rt-end') || nhRtEl('span', 'nh-rt-end');
    const typing = document.activeElement && document.activeElement.id === 'nh-rt-review' ? document.activeElement.selectionStart : -1;
    section.textContent = '';

    const ratings = nhRt.ratings || {};
    const entries = Object.keys(ratings).map(k => Object.assign({ uid: k }, ratings[k]))
      .filter(e => typeof e.stars === 'number')
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const me = nhRtMe();
    const mine = me ? ratings[me.id] : null;
    const avg = entries.length ? entries.reduce((s, e) => s + e.stars, 0) / entries.length : 0;
    const nRev = entries.filter(e => e.review).length;
    const countText = entries.length + ' ' + nhRtWord(entries.length, T.ratingWords) + (nRev ? ' · ' + nRev + ' ' + nhRtWord(nRev, T.reviewWords) : '');

    // --- ONE row: this server | Goodreads | you ... note, bookmarks. Everything else
    // (reviews, changing or removing your rating, fixing a Goodreads match) is one click away.
    const bar = nhRtEl('div', 'nh-rt-bar');
    const add = (el, cls) => {
      if (!el) return;
      if (bar.firstChild) { bar.appendChild(nhRtEl('span', 'nh-rt-sep' + (cls || ''))); if (cls) bar.appendChild(nhRtEl('span', 'nh-rt-br')); }
      bar.appendChild(el);
    };
    if (entries.length) {
      const b = nhRtEl('button', 'nh-rt-g nh-rt-sum');
      b.type = 'button';
      b.title = countText;
      const st = nhRtEl('span', 'nh-rt-one', '★');
      requestAnimationFrame(() => nhRtStarNudge(st));
      b.append(st, nhRtEl('b', 'nh-rt-score', nhRtOneDec(avg)), nhRtEl('span', 'nh-rt-count', entries.length + ' ' + nhRtWord(entries.length, T.ratingWords)));
      b.addEventListener('click', () => { nhRt.modalOpen = true; nhRtRender(); });
      add(b);
    }
    // the series page uses this widget too, and has no Goodreads score
    if (nhCmW.id === nhRt.itemId) try { add(nhCmW.chip(T, me)); } catch (e) {}
    if (me && nhRt.ratings) add(nhRtMine(T, mine), ' nh-rt-sep-me');
    bar.appendChild(end);
    section.appendChild(bar);
    nhRtFit(section);
    const ta = typing >= 0 && section.querySelector('#nh-rt-review');
    if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(typing, typing); }

    // --- Reviews popup (opened from the counts link; lives on <body> so it sits
    // above the appbar and player, which have their own stacking contexts) ---
    if (nhRt.modalOpen && entries.length) {
      const overlay = document.createElement('div');
      overlay.id = 'nh-rt-modal';
      const bg = document.createElement('div');
      bg.className = 'nh-rt-modal-bg';
      const box = document.createElement('div');
      box.className = 'nh-rt-modal-box';
      const closeModal = () => { nhRt.modalOpen = false; nhRtRender(); };
      bg.addEventListener('click', closeModal);
      const head = document.createElement('div');
      head.className = 'nh-rt-modal-head';
      const title = document.createElement('span');
      title.textContent = entries.length + ' ' + nhRtWord(entries.length, T.ratingWords) + (nRev ? ' · ' + nRev + ' ' + nhRtWord(nRev, T.reviewWords) : '');
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'nh-rt-modal-x';
      x.textContent = '×';
      x.addEventListener('click', closeModal);
      head.appendChild(title);
      head.appendChild(x);
      box.appendChild(head);

      entries.forEach(e => {
        const row = document.createElement('div');
        row.className = 'nh-rt-row';
        const top = document.createElement('div');
        top.className = 'nh-rt-row-top';
        const user = document.createElement('span');
        user.className = 'nh-rt-user';
        // names privacy: a masked row arrives with user '' (translated label
        // bridged from the main tables); admin rows keep the name plus a mark
        user.textContent = (e.user || nhRtAnonLabel()) + (me && e.uid === me.id ? ' (' + T.you + ')' : '');
        if (e.anon || e.hidden) {
          const priv = document.createElement('span');
          priv.className = 'material-symbols nh-rt-priv';
          priv.textContent = 'visibility_off';
          user.appendChild(priv);
        }
        top.appendChild(user);
        top.appendChild(nhRtStarsEl(e.stars));
        const num = document.createElement('span');
        num.className = 'nh-rt-avg';
        num.textContent = nhRtStarText(e.stars);
        top.appendChild(num);
        if (e.ts) {
          const date = document.createElement('span');
          date.className = 'nh-rt-date';
          try { date.textContent = new Date(e.ts).toLocaleDateString(lang); } catch (err2) { date.textContent = ''; }
          top.appendChild(date);
        }
        if (me && me.admin && e.uid !== me.id) {
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'nh-rt-del';
          del.textContent = T.del;
          del.addEventListener('click', () => { if (window.confirm(T.clear + '?')) nhRtSave(0, '', e.uid, null); });
          top.appendChild(del);
        }
        row.appendChild(top);
        if (e.review) {
          const p = document.createElement('p');
          p.className = 'nh-rt-text';
          p.textContent = e.review;
          row.appendChild(p);
        }
        box.appendChild(row);
      });

      overlay.appendChild(bg);
      overlay.appendChild(box);
      document.body.appendChild(overlay);
    }
  }

  function nhRtMaintain() {
    const m = window.location.pathname.match(/\/item\/([^/?#]+)/);
    const itemId = m ? m[1] : null;
    let section = document.getElementById('nh-ratings');
    // A leftover series-mounted instance (enhancements' header can outlive the
    // route by a tick) must never be adopted as the book-page section.
    if (section && section.dataset.nhExternal === '1') { section.remove(); section = null; }

    if (!itemId || !nhRtEnabled()) {
      if (section) section.remove();
      const m = document.getElementById('nh-rt-modal');
      if (m) m.remove();
      nhRt.itemId = null;
      return;
    }

    // Backend absent (404) or retries exhausted for this item: stay hidden quietly.
    if (nhRt.itemId === itemId && (nhRt.gone || nhRt.dead)) {
      if (section) section.remove();
      return;
    }

    // Anchor directly under the Play/Read action row; description as fallback.
    const nh3w = nh3ItemWrap();
    const nh3pb = nh3w && nh3PlayBtn(nh3w);
    const btnRow = nh3pb ? nh3pb.parentElement : null;
    const desc = nh3w ? (nh3w.querySelector(':scope > div > .default-style') || {}).parentElement || null : null;
    const recreated = !section;
    if (!section) {
      if (!btnRow && !desc) return; // page still mounting
      section = document.createElement('div');
      section.id = 'nh-ratings';
      if (btnRow) btnRow.insertAdjacentElement('afterend', section);
      else desc.insertAdjacentElement('beforebegin', section);
    }

    // (Re)load when the item changed OR Vue re-rendered the page and ate the old
    // section (recreated). Renders only happen on state changes, never on the
    // 500ms tick, so the review textarea is safe to type in.
    if (nhRt.itemId !== itemId || recreated) {
      if (nhRt.itemId !== itemId) {
        nhRt.gone = false; nhRt.dead = false; nhRt.tries = 0;
        nhRt.editorOpen = false; nhRt.draft = null; nhRt.modalOpen = false;
      }
      nhRt.itemId = itemId;
      nhRt.ratings = null;
      clearTimeout(nhRt.timer);
      nhRtRender();
      nhRtFetch(itemId);
      nhRtCmFetch(itemId);
    }
  }

  // ---- Community score (#27): what Goodreads readers think -----------------
  // One entry per book in /data/nh/community.json, filled in as pages are
  // visited (any signed-in user may fill a gap, never overwrite). The widget is
  // a small factory: the book page owns one, the Edit details window another
  // (same code, own state, own host), so an admin can fix matches book after
  // book with the window's Next arrow.
  const nhCmTried = {};
  function nhCmFmtN(n) { try { return Number(n).toLocaleString(nhRtLang()); } catch (e) { return String(n); } }
  function nhCmMeta(itemId) {
    return fetch('/api/items/' + itemId, { headers: nhRtHeaders(false) })
      .then((r) => (r.ok ? r.json() : null))
      .then((it) => {
        const md = (it && it.media && it.media.metadata) || {};
        // the series rides along for the "Title (Series)" search form (#36)
        const series = (md.series && md.series[0] && md.series[0].name) || (window.__nhCmSeriesOf ? window.__nhCmSeriesOf(md.seriesName) : '');
        return { title: md.title || '', author: (md.authors && md.authors[0] && md.authors[0].name) || md.authorName || '', isbn: md.isbn || '', series: series || '' };
      });
  }
  // What the line says while there is no score: a miss the admin marked
  // "Not on Goodreads" (#41) is 'gone', a miss found by a lookup is 'miss'.
  function nhCmMissState(e) { return (e && e.miss) ? (e.manual ? 'gone' : 'miss') : null; }
  function nhCmWidget(render) {
    // state: what the line says while there is no score: 'looking' during the
    // lookup, 'miss' when Goodreads had nothing, 'err' when the helper failed.
    const W = { id: null, entry: null, pick: null, busy: false, qOpen: false, refreshing: false, query: '', state: null };
    const P = () => (window.__nhPanelT && window.__nhPanelT()) || {};
    W.setItem = (itemId) => {
      if (W.id === itemId) return;
      W.id = itemId; W.entry = null; W.pick = null; W.qOpen = false; W.query = ''; W.state = null;
      if (window.__nhCmEnabled && !window.__nhCmEnabled()) return;
      fetch('/_nh/api/community?item=' + encodeURIComponent(itemId), { headers: nhRtHeaders(false), credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (W.id !== itemId) return;
          const e = j && j.items && j.items[itemId];
          W.entry = e || null;
          if (W.entry && typeof W.entry.r === 'number') { W.state = null; render(); return; }
          W.state = nhCmMissState(e);
          if (!W.auto(itemId, e)) render();
        }).catch(() => {});
    };
    // No score yet: look it up now and store it. A recorded miss is retried
    // after six hours (Goodreads and the helper have bad moments).
    // Returns true when a lookup was started (the line then says "looking").
    W.auto = (itemId, existing, again) => {
      if ((!again && nhCmTried[itemId]) || typeof window.__nhCmLookup !== 'function') return false;
      if (existing && existing.manual) return false;
      if (existing && existing.miss && (Date.now() - (existing.at || 0)) < 6 * 3600000) return false;
      if (window.__nhCmOff && window.__nhCmOff()) return false;
      nhCmTried[itemId] = again ? 'retried' : true;
      W.state = 'looking'; render();
      nhCmMeta(itemId)
        .then((meta) => (meta.title ? window.__nhCmLookup(meta) : null))
        .then((entry) => {
          if (W.id !== itemId) return;
          if (!entry) { W.state = 'miss'; render(); return; }
          const body = { set: {} };
          body.set[itemId] = entry;
          return fetch('/_nh/api/community', { method: 'POST', headers: nhRtHeaders(true), credentials: 'include', body: JSON.stringify(body) })
            .then((r) => { if (W.id !== itemId) return; if (r.ok) W.entry = entry; W.state = (typeof entry.r === 'number') ? null : 'miss'; render(); });
        })
        .catch(() => {
          if (W.id !== itemId) return;
          if (window.__nhCmOff && window.__nhCmOff()) { W.state = null; render(); return; }
          W.state = 'err'; render();
          if (!again) setTimeout(() => { if (W.id === itemId) W.auto(itemId, existing, true); }, 20000);
        });
      return true;
    };
    // panelHost: render the box INLINE there (full width, in the page flow)
    // instead of floating under the line; used inside the Edit details window.
    W.line = (host, T, me, panelHost) => {
      if (window.__nhCmEnabled && !window.__nhCmEnabled()) return false;
      const e = W.entry;
      const has = !!(e && typeof e.r === 'number');
      const admin = !!(me && me.admin) && !(window.__nhCmOff && window.__nhCmOff());
      const st = has ? null : W.state;
      if (!has && !admin && !st) return false;
      // "Not on Goodreads" is the admin's call (#41): readers see nothing at all
      if (st === 'gone' && !admin) return false;
      const line = document.createElement('div');
      line.className = 'nh-rt-cm';
      if (st) {
        // everyone sees what is going on: looking, nothing found, helper down
        const s = document.createElement('span'); s.className = 'nh-rt-cm-state nh-rt-cm-' + st;
        s.textContent = st === 'looking' ? (P().cmLooking || 'Looking on Goodreads…') : st === 'miss' ? (P().cmNoMatchYet || 'No Goodreads match found') : st === 'gone' ? (P().cmNotGr || 'Not on Goodreads') : (P().cmGrErr || 'Goodreads not reachable, will try again');
        line.appendChild(s);
      }
      if (has) {
        const num = document.createElement('span'); num.className = 'nh-rt-cm-num'; num.textContent = nhRtStarText(e.r); line.appendChild(num);
        line.appendChild(nhRtStarsEl(e.r, false));
        const n = document.createElement('span'); n.className = 'nh-rt-cm-n'; n.textContent = nhCmFmtN(e.n) + ' ' + nhRtWord(e.n, T.ratingWords); line.appendChild(n);
        const a = document.createElement('a'); a.className = 'nh-rt-cm-src'; a.href = e.url || '#'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Goodreads ↗'; line.appendChild(a);
      }
      if (has || admin) {
        const q = document.createElement('button');
        q.type = 'button'; q.className = 'nh-rt-cm-q'; q.textContent = '?';
        q.title = has ? (e.title || '') : (P().cmFind || 'Find a community rating…');
        q.addEventListener('click', (ev) => { ev.stopPropagation(); W.qOpen = !W.qOpen; if (!W.qOpen) W.pick = null; render(); });
        line.appendChild(q);
      }
      if (W.qOpen && (has || admin)) {
        const pop = W.pop(T, e, has, admin);
        if (panelHost) { pop.classList.add('nh-rt-cm-inline'); panelHost.appendChild(pop); } else line.appendChild(pop);
      }
      host.appendChild(line);
      return true;
    };
    // the same line, small, for the row on the book page: logo, score, how many. A click opens the box.
    W.chip = (T, me) => {
      if (window.__nhCmEnabled && !window.__nhCmEnabled()) return null;
      const e = W.entry, has = !!(e && typeof e.r === 'number');
      const admin = !!(me && me.admin) && !(window.__nhCmOff && window.__nhCmOff());
      const st = has ? null : W.state;
      if (!has && !admin && !st) return null;
      if (st === 'gone' && !admin) return null;
      const g = nhRtEl('span', 'nh-rt-g nh-rt-gr'), b = nhRtEl(has || admin ? 'button' : 'span', 'nh-rt-grb');
      const logo = nhRtEl('span', 'nh-bs-logo');
      logo.style.setProperty('--nh-bs-logo', 'url("/_nh/booksites/goodreads.png")');
      b.appendChild(logo);
      if (has) {
        b.append(nhRtEl('b', 'nh-rt-score', nhRtOneDec(e.r)), nhRtEl('span', 'nh-rt-count', nhCmFmtN(e.n)));
        b.title = 'Goodreads: ' + (e.title || '');
        b.setAttribute('aria-label', 'Goodreads ' + nhRtStarText(e.r) + ', ' + nhCmFmtN(e.n) + ' ' + nhRtWord(e.n, T.ratingWords));
      } else {
        const long = st === 'looking' ? (P().cmLooking || 'Looking on Goodreads…') : st === 'miss' ? (P().cmNoMatchYet || 'No Goodreads match found') : st === 'gone' ? (P().cmNotGr || 'Not on Goodreads') : st ? (P().cmGrErr || 'Goodreads not reachable, will try again') : (P().cmFind || 'Find a community rating…');
        b.appendChild(nhRtEl('span', 'nh-rt-cm-state nh-rt-cm-' + (st || 'none'), st === 'looking' ? '…' : st === 'miss' ? (P().cmNone || 'No match') : st ? long : '?'));
        b.title = long;
        b.setAttribute('aria-label', long);
      }
      g.appendChild(b);
      if (has || admin) {
        b.type = 'button';
        b.setAttribute('aria-expanded', String(!!W.qOpen));
        b.addEventListener('click', (ev) => { ev.stopPropagation(); W.qOpen = !W.qOpen; if (!W.qOpen) W.pick = null; else nhRt.editorOpen = false; render(); });
        if (W.qOpen) g.appendChild(W.pop(T, e, has, admin));
      }
      return g;
    };
    W.pop = (T, e, has, admin) => {
      const pop = document.createElement('div');
      pop.className = 'nh-rt-cm-pop';
      pop.addEventListener('click', (ev) => ev.stopPropagation());
      pop.addEventListener('keydown', (ev) => ev.stopPropagation());
      if (W.pick) { pop.appendChild(W.picker(T)); return pop; }
      if (has) {
        const t = document.createElement('div'); t.className = 'nh-rt-cm-pt'; t.textContent = (e.title || '') + (e.by ? ' · ' + e.by : ''); pop.appendChild(t);
        const n = document.createElement('div'); n.className = 'nh-rt-cm-pn'; n.textContent = nhRtOneDec(e.r) + ' · ' + nhCmFmtN(e.n) + ' ' + nhRtWord(e.n, T.ratingWords); pop.appendChild(n);
        const a = document.createElement('a'); a.className = 'nh-rt-cm-src'; a.href = e.url || '#'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = (P().cmOpen || 'Open on Goodreads') + ' ↗'; pop.appendChild(a);
      } else {
        const t = document.createElement('div'); t.className = 'nh-rt-cm-pn';
        t.textContent = W.state === 'looking' ? (P().cmLooking || 'Looking on Goodreads…') : W.state === 'err' ? (P().cmGrErr || 'Goodreads not reachable, will try again') : W.state === 'gone' ? (P().cmNotGr || 'Not on Goodreads') : (P().cmNone || 'No match');
        pop.appendChild(t);
      }
      if (admin) {
        const row = document.createElement('div');
        row.className = 'nh-rt-cm-prow';
        if (has) {
          const rf = document.createElement('button');
          rf.type = 'button'; rf.className = 'nh-rt-btn nh-rt-cm-use';
          rf.textContent = W.refreshing ? '…' : (P().cmRefresh || 'Refresh');
          rf.disabled = !!W.refreshing;
          rf.addEventListener('click', () => W.refresh(e));
          row.appendChild(rf);
        }
        const fix = document.createElement('button');
        fix.type = 'button'; fix.className = 'nh-rt-btn nh-rt-cm-use';
        fix.textContent = has ? (P().cmWrong || 'Wrong book?') : (P().cmFind || 'Find a community rating…');
        fix.addEventListener('click', () => { W.pick = 'loading'; render(); W.search(''); });
        row.appendChild(fix);
        // #41: the book simply is not on Goodreads (a web serial chapter, a
        // home recording). Clears a wrong match too; scans leave it alone.
        if (W.state !== 'gone') row.appendChild(W.notGrBtn());
        pop.appendChild(row);
      }
      return pop;
    };
    W.notGrBtn = () => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'nh-rt-btn nh-rt-cm-use nh-rt-cm-notgr';
      b.textContent = P().cmNotGr || 'Not on Goodreads';
      b.addEventListener('click', () => W.save({ miss: 1, manual: 1, at: Date.now() }));
      return b;
    };
    // One book by its Goodreads id: a pasted link in the search box (#36).
    W.byId = (gid) => {
      const id = W.id;
      if (!id || W.busy || typeof window.__nhCmById !== 'function') return;
      W.busy = true;
      window.__nhCmById(gid)
        .then((list) => { W.busy = false; if (W.id !== id) return; W.pick = list || []; render(); })
        .catch(() => { W.busy = false; if (W.id === id) { W.pick = []; render(); } });
    };
    // Candidates for this book; `custom` is the admin's own search text.
    W.search = (custom) => {
      const id = W.id;
      if (!id || W.busy || typeof window.__nhCmCandidates !== 'function') return;
      W.busy = true;
      nhCmMeta(id)
        .then((meta) => { if (!W.query) W.query = meta.title; return window.__nhCmCandidates(custom ? { title: custom, author: meta.author, isbn: '' } : meta); })
        .then((list) => { W.busy = false; if (W.id !== id) return; W.pick = list || []; render(); })
        .catch(() => { W.busy = false; if (W.id === id) { W.pick = []; render(); } });
    };
    W.save = (entry, keepOpen) => {
      const id = W.id;
      const body = { set: {} };
      body.set[id] = entry;
      return fetch('/_nh/api/community-admin', { method: 'POST', headers: nhRtHeaders(true), credentials: 'include', body: JSON.stringify(body) })
        .then((r) => { if (r.ok && W.id === id) { W.entry = entry; W.state = (typeof entry.r === 'number') ? null : nhCmMissState(entry); W.pick = null; if (!keepOpen) W.qOpen = false; render(); } });
    };
    W.picker = (T) => {
      const box = document.createElement('div');
      box.className = 'nh-rt-cm-pick';
      // Your own search text, for titles our guesses get wrong ("Minecraft 11 - Castle Redstone").
      const sf = document.createElement('div'); sf.className = 'nh-rt-cm-sf';
      const inp = document.createElement('input'); inp.type = 'text'; inp.className = 'nh-rt-cm-si'; inp.value = W.query || ''; inp.placeholder = P().cmSearchPh2 || 'Title, or paste a Goodreads link';
      inp.setAttribute('autocomplete', 'off'); inp.setAttribute('data-lpignore', 'true'); inp.setAttribute('data-1p-ignore', ''); inp.setAttribute('data-bwignore', '');
      // A Goodreads link (or its number) opens that exact book (#36).
      const go = () => {
        const v = inp.value.trim(); if (!v) return;
        W.query = v; W.pick = 'loading'; render();
        const gid = window.__nhCmGoodreadsId ? window.__nhCmGoodreadsId(v) : '';
        if (gid) W.byId(gid); else W.search(v);
      };
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); go(); } });
      const gb = document.createElement('button'); gb.type = 'button'; gb.className = 'nh-rt-btn nh-rt-cm-use'; gb.textContent = '🔍'; gb.title = P().cmSearchPh || 'Search Goodreads…'; gb.addEventListener('click', go);
      sf.appendChild(inp); sf.appendChild(gb); box.appendChild(sf);
      if (W.pick === 'loading') { const l = document.createElement('div'); l.className = 'nh-rt-cm-pn'; l.textContent = '…'; box.appendChild(l); return box; }
      // #41: was a small "No match" that read like a status, not a choice
      const nrow = document.createElement('div'); nrow.className = 'nh-rt-cm-prow';
      nrow.appendChild(W.notGrBtn());
      box.appendChild(nrow);
      if (!W.pick.length) { const l = document.createElement('div'); l.className = 'nh-rt-cm-pn'; l.textContent = P().cmNone || 'No match'; box.appendChild(l); }
      W.pick.forEach((c) => {
        const row = document.createElement('div'); row.className = 'nh-rt-cm-row';
        const txt = document.createElement('span');
        txt.textContent = 'Goodreads · ' + c.title + (c.by ? ' · ' + c.by : '') + (c.year ? ' · ' + c.year : '') + (c.r != null ? ' · ' + nhRtStarText(c.r) + ' (' + nhCmFmtN(c.n) + ')' : '');
        row.appendChild(txt);
        if (c.r != null && c.n > 0) {
          const use = document.createElement('button');
          use.type = 'button'; use.className = 'nh-rt-btn nh-rt-cm-use'; use.textContent = P().cmUse || 'Use this';
          use.addEventListener('click', () => W.save({ r: Math.round(c.r * 100) / 100, n: c.n, src: c.src, key: c.key, url: c.url, title: c.title, by: c.by, manual: 1, at: Date.now() }));
          row.appendChild(use);
        } else {
          const nv = document.createElement('span'); nv.className = 'nh-rt-cm-novotes'; nv.textContent = P().cmNoVotes || 'no ratings yet'; row.appendChild(nv);
        }
        box.appendChild(row);
      });
      return box;
    };
    // Same Goodreads id, fresh numbers; everything else (manual pick included)
    // kept. Read straight by the id now (#40): searching by title again could
    // not find a book picked by hand, and the button quietly did nothing.
    // A stock abs-tract without that route still goes through the search.
    W.refresh = (e) => {
      const id = W.id;
      if (!id || W.refreshing || typeof window.__nhCmCandidates !== 'function') return;
      W.refreshing = true; render();
      const bySearch = () => nhCmMeta(id).then((meta) => window.__nhCmCandidates(meta));
      const direct = (/^\d{1,12}$/.test(String(e.key || '')) && typeof window.__nhCmById === 'function') ? window.__nhCmById(String(e.key)) : Promise.resolve(null);
      direct
        .then((list) => (list === null ? bySearch() : list))
        .then((list) => {
          const same = (list || []).find((c) => c.key && c.key === e.key && c.r != null && c.n > 0);
          if (!same) return null;
          return W.save(Object.assign({}, e, { r: Math.round(same.r * 100) / 100, n: same.n, at: Date.now() }), true);
        })
        .catch(() => {})
        .then(() => { W.refreshing = false; render(); });
    };
    W.close = () => { if (W.qOpen) { W.qOpen = false; W.pick = null; render(); } };
    return W;
  }
  // The book page's widget, painted by nhRtRender.
  // News from Goodreads swaps only its own part of the row: redrawing all of it could
  // swallow a click on the stars that falls into the same moment.
  const nhCmW = nhCmWidget(() => {
    const s = document.getElementById('nh-ratings');
    const old = s && s.querySelector('.nh-rt-gr');
    const now = old && nhCmW.id === nhRt.itemId && !!s.querySelector('.nh-rt-mypop') === !!nhRt.editorOpen ? nhCmW.chip(nhRtT(), nhRtMe()) : null;
    if (!now) { nhRtRender(); return; }
    old.replaceWith(now);
    nhRtFit(s);
  });
  function nhRtCmFetch(itemId) { nhCmW.setItem(itemId); }
  // The Edit details window's widget: enhancements.js finds the open window
  // and hands over a host element plus the item it currently shows.
  const nhCmEm = { w: null, host: null, panel: null };
  window.__nhCmMount = function (host, itemId, panelHost) {
    if (!nhCmEm.w) nhCmEm.w = nhCmWidget(() => { if (nhCmEm.host && document.body.contains(nhCmEm.host)) nhCmEm.paint(); });
    nhCmEm.paint = () => { const h = nhCmEm.host; h.textContent = ''; if (nhCmEm.panel) nhCmEm.panel.textContent = ''; nhCmEm.w.line(h, nhRtT(), nhRtMe(), nhCmEm.panel); };
    const changed = nhCmEm.host !== host || nhCmEm.w.id !== itemId;
    nhCmEm.host = host; nhCmEm.panel = panelHost || null;
    nhCmEm.w.setItem(itemId);
    if (changed || !host.childElementCount) nhCmEm.paint();
  };
  window.addEventListener('nh3-rate-fit', () => { const s = document.getElementById('nh-ratings'); if (s) nhRtFit(s); });
  // Click anywhere else, or Escape, closes an open popover (a review being written is kept until the next book).
  const nhRtMyClose = () => { if (nhRt.editorOpen) { nhRt.editorOpen = false; nhRtRender(); } };
  document.addEventListener('click', () => { nhRtMyClose(); nhCmW.close(); if (nhCmEm.w) nhCmEm.w.close(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { nhRtMyClose(); nhCmW.close(); if (nhCmEm.w) nhCmEm.w.close(); } });

  // Series-page mount API: enhancements.js calls this every tick from the series
  // header with key "series:<seriesId>". It reuses the SAME widget state, renderer
  // and endpoints - a book page and a series page never coexist, so one instance
  // serves both. Returns true while the widget is (or just became) live; false
  // when disabled, torn down, or the backend is absent. Call with a null host to
  // tear down (also clears the body-level reviews popup and the shared state).
  window.__nhRatingsMount = function (host, key) {
    let section = document.getElementById('nh-ratings');
    const external = section && section.dataset.nhExternal === '1';
    if (!host || !host.isConnected || !key || !nhRtEnabled()) {
      // Tear down only what a series mount owns: the external section, the popup,
      // and series-keyed state. Book-page sections are nhRtMaintain's business.
      if (external || (!section && nhRt.itemId && nhRt.itemId.indexOf('series:') === 0)) {
        if (external) section.remove();
        const modal = document.getElementById('nh-rt-modal');
        if (modal) modal.remove();
        clearTimeout(nhRt.timer);
        nhRt.itemId = null;
      }
      return false;
    }
    // Backend absent (404) or retries exhausted for this key: stay hidden quietly -
    // recreating the section would refetch in a loop.
    if (nhRt.itemId === key && (nhRt.gone || nhRt.dead)) {
      if (external) section.remove();
      return false;
    }
    if (section && (!external || section.parentNode !== host)) { section.remove(); section = null; }
    const recreated = !section;
    if (!section) {
      section = document.createElement('div');
      section.id = 'nh-ratings';
      section.dataset.nhExternal = '1';
      host.appendChild(section);
    }
    if (nhRt.itemId !== key || recreated) {
      if (nhRt.itemId !== key) {
        nhRt.gone = false; nhRt.dead = false; nhRt.tries = 0;
        nhRt.editorOpen = false; nhRt.draft = null; nhRt.modalOpen = false;
      }
      nhRt.itemId = key;
      nhRt.ratings = null;
      clearTimeout(nhRt.timer);
      nhRtRender();
      nhRtFetch(key);
    }
    return true;
  };


  // ######## ported from ABS 2: admin problem reports list (lines 10853-10908) ########

  // Admin list of problem reports. Reads through the admin-gated twin route,   // the queue carries other users' names, so it must not be world-readable.
  const NH_RP_LABELS = { missing: 'rpMissing', quality: 'rpQuality', play: 'rpPlay', wrong: 'rpWrong', chapters: 'rpChapters', other: 'rpOther' };
  function nhReportsAdminRender(host) {
    if (!host) return;
    const T = nhGsT();
    const tok = nhSrToken();
    host.textContent = '…';
    if (!tok) { host.textContent = ''; return; }
    fetch('/_nh/api/reports-admin', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const rows = (j && j.reports) || [];
        nhRb.count = rows.length; nhRb.ts = Date.now(); // keep the appbar badge honest
        host.textContent = '';
        if (!rows.length) {
          const p = document.createElement('p'); p.className = 'nh-hint'; p.style.margin = '0';
          p.textContent = T.rpEmpty || PANEL_T.en.rpEmpty;
          host.appendChild(p);
          return;
        }
        rows.forEach((rp) => {
          const row = document.createElement('div'); row.className = 'nh-rp-row';
          const main = document.createElement('div'); main.className = 'nh-rp-main';
          const t = document.createElement('a'); t.className = 'nh-rp-t';
          t.textContent = rp.title || rp.itemId;
          t.href = NH3.base + NH3.v3path('/item/' + rp.itemId);
          t.addEventListener('click', (e) => { e.preventDefault(); nhRouterPush('/item/' + rp.itemId); });
          const meta = document.createElement('div'); meta.className = 'nh-rp-meta';
          const key = NH_RP_LABELS[rp.reason] || 'rpOther';
          const when = rp.ts ? new Date(rp.ts).toLocaleDateString(getUserLanguage()) : '';
          meta.textContent = (T[key] || PANEL_T.en[key]) + ' · ' + (rp.user || '?') + (when ? ' · ' + when : '');
          main.appendChild(t); main.appendChild(meta);
          if (rp.note) {
            const n = document.createElement('div'); n.className = 'nh-rp-note-txt'; n.textContent = rp.note;
            main.appendChild(n);
          }
          const done = document.createElement('button');
          done.type = 'button'; done.className = 'nh-rt-link nh-rp-done';
          done.textContent = T.rpResolve || PANEL_T.en.rpResolve;
          done.addEventListener('click', () => {
            done.disabled = true;
            fetch('/_nh/api/reports-admin?id=' + encodeURIComponent(rp.id), { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
              .then((r) => {
                if (!r.ok) { done.disabled = false; return; }
                row.remove();
                nhRb.count = Math.max(0, (nhRb.count || 1) - 1); nhRb.ts = Date.now();
              })
              .catch(() => { done.disabled = false; });
          });
          row.appendChild(main); row.appendChild(done);
          host.appendChild(row);
        });
      })
      .catch(() => { host.textContent = ''; });
  }

  // ######## ABS 3 wiring ########
  // The ported ABS 2 code builds its own markup with a handful of Tailwind
  // utility names. ABS 3 ships Tailwind 4, which only contains the utilities ABS 3
  // itself uses, so the ones ours rely on are defined here, scoped to our markup.
  (function utilityShim() {
    const S = ':where(#nh-settings-panel, #nh-settings-modal, .nh3-our, [id^="nh-"])';
    const U = {
      'flex': 'display:flex', 'block': 'display:block', 'relative': 'position:relative', 'absolute': 'position:absolute',
      'items-center': 'align-items:center', 'justify-start': 'justify-content:flex-start', 'justify-end': 'justify-content:flex-end', 'justify-center': 'justify-content:center',
      'flex-wrap': 'flex-wrap:wrap', 'shrink-0': 'flex-shrink:0', 'gap-2': 'gap:.5rem',
      'rounded-full': 'border-radius:9999px', 'rounded-lg': 'border-radius:.5rem',
      'border': 'border-width:1px;border-style:solid', 'border-2': 'border-width:2px;border-style:solid',
      'border-transparent': 'border-color:transparent', 'border-white': 'border-color:#fff', 'border-gray-500': 'border-color:#6b7280',
      'border-black-50': 'border-color:rgba(0,0,0,.25)', 'border-black-100': 'border-color:rgba(255,255,255,.14)',
      'border-success': 'border-color:var(--nh-amber)', 'border-error': 'border-color:#d9534f', 'border-accent': 'border-color:var(--nh-amber)',
      'border-white\\/10': 'border-color:rgba(255,255,255,.1)',
      'bg-white': 'background-color:#fff', 'bg-primary': 'background-color:var(--tc-primary)', 'bg-success': 'background-color:var(--nh-amber)',
      'bg-error': 'background-color:#d9534f', 'bg-white\\/10': 'background-color:rgba(255,255,255,.1)',
      'shadow-sm': 'box-shadow:0 1px 2px rgba(0,0,0,.25)', 'shadow-md': 'box-shadow:0 4px 8px rgba(0,0,0,.3)', 'shadow-lg': 'box-shadow:0 10px 20px rgba(0,0,0,.35)',
      'cursor-pointer': 'cursor:pointer', 'opacity-0': 'opacity:0', 'z-10': 'z-index:10',
      'w-full': 'width:100%', 'h-full': 'height:100%', 'w-8': 'width:2rem', 'h-8': 'height:2rem',
      'py-1': 'padding-top:.25rem;padding-bottom:.25rem', 'py-2': 'padding-top:.5rem;padding-bottom:.5rem', 'py-1\\.5': 'padding-top:.375rem;padding-bottom:.375rem',
      'px-2': 'padding-left:.5rem;padding-right:.5rem', 'px-4': 'padding-left:1rem;padding-right:1rem', 'pl-3': 'padding-left:.75rem', 'pl-4': 'padding-left:1rem',
      'mt-2': 'margin-top:.5rem', 'mb-2': 'margin-bottom:.5rem', 'ml-4': 'margin-left:1rem',
      'text-sm': 'font-size:.875rem;line-height:1.25rem', 'text-xs': 'font-size:.75rem;line-height:1rem', 'text-left': 'text-align:left',
      'text-white': 'color:var(--tc-foreground)', 'text-gray-200': 'color:var(--tc-foreground-muted)', 'text-gray-300': 'color:var(--tc-foreground-muted)', 'text-gray-500': 'color:var(--tc-foreground-subdued)',
      'transition-colors': 'transition:color .15s,background-color .15s,border-color .15s', 'transition-transform': 'transition:transform .15s', 'transition-all': 'transition:all .15s',
      'scale-105': 'transform:scale(1.05)'
    };
    let css = Object.keys(U).map((k) => S + ' .' + k + '{' + U[k] + '}').join('');
    css += S + ' .hover\\:scale-110:hover{transform:scale(1.1)}' + S + ' .hover\\:scale-105:hover{transform:scale(1.05)}' +
      S + ' .hover\\:border-white\\/30:hover{border-color:rgba(255,255,255,.3)}' + S + ' .hover\\:bg-white\\/5:hover{background-color:rgba(255,255,255,.05)}' +
      S + ' .group:hover .group-hover\\:text-white{color:var(--tc-foreground)}';
    // the switch: ABS 2 drew it with those utilities; keep its size explicit
    css += S + ' button.rounded-full.border{height:22px;padding:0 1px;}' + S + ' button.rounded-full.border > span.rounded-full{display:block;flex:none;}';
    css += ':root.theme-light ' + S + ' .border-black-100{border-color:rgba(0,0,0,.2)}';
    const st = document.createElement('style');
    st.id = 'nh3-util';
    st.textContent = css;
    document.head.appendChild(st);
  })();

  // ---- the settings panel: gear button, dialog, admin page -------------------------
  const NH3_PANEL_HASH = '#nanohive';
  function openSettingsModal() {
    let modal = document.getElementById('nh-settings-modal');
    if (modal) modal.remove();
    injectPanelStyles();
    modal = document.createElement('div');
    modal.id = 'nh-settings-modal';
    modal.innerHTML = '<div class="nh-modal-backdrop"></div><div class="nh-modal-container"><div class="nh-modal-close-row"><button type="button" class="nh-modal-close" aria-label="Close">&times;</button></div><div class="nh-modal-body"></div></div>';
    document.body.appendChild(modal);
    const body = modal.querySelector('.nh-modal-body');
    const old = document.getElementById('nh-settings-panel');
    if (old && !old.closest('#nh3-panel-page')) old.remove();
    NH3.me().then(function () {
      try { createCustomizationsPanel(body, !isUserAdmin()); } catch (e) { console.warn('[NanoHive] settings panel build failed:', e); }
    });
    const close = () => { modal.remove(); document.removeEventListener('keydown', esc, true); };
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('.nh-sel-menu')) { e.stopPropagation(); close(); } };
    modal.querySelector('.nh-modal-backdrop').addEventListener('click', close);
    modal.querySelector('.nh-modal-close').addEventListener('click', close);
    document.addEventListener('keydown', esc, true);
  }
  NH3.openSettings = openSettingsModal;

  function nh3GearButton() {
    nh3ModeButton(); nh3StatsButton();
    if (document.getElementById('nh-gear-btn')) return;
    const bar = document.querySelector('header.box-shadow-appbar > div.ms-auto');
    if (!bar) return;
    const g = document.createElement('button');
    g.type = 'button';
    g.id = 'nh-gear-btn';
    g.className = 'btn btn-borderless w-10 text-xl';
    g.setAttribute('aria-label', panelT().gearLabel);
    g.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;"><rect x="2" y="3" width="10" height="14" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="7" y="7" width="10" height="14" rx="2" stroke="currentColor" stroke-width="1.8" fill="rgba(255,255,255,0.15)"/><circle cx="12" cy="14" r="2" fill="currentColor"/></svg>';
    g.addEventListener('click', (e) => { e.preventDefault(); openSettingsModal(); });
    nh3Tip(g);
    bar.insertBefore(g, bar.firstChild);
  }
  // The name of a top bar button on hover, drawn like ABS's own label on Settings (their
  // Tooltip.tsx: same classes, 8px under the button, there at once, gone on a click).
  // One label for all of them; it reads the button's aria-label.
  let nh3TipFor = null;
  function nh3TipHide() {
    nh3TipFor = null;
    const t = document.getElementById('nh3-tip');
    if (t) { t.classList.remove('opacity-100'); t.classList.add('opacity-0'); }
  }
  function nh3TipShow(b) {
    const say = b.getAttribute('aria-label');
    if (!say) return;
    let t = document.getElementById('nh3-tip');
    if (!t) {
      t = document.createElement('div');
      t.id = 'nh3-tip';
      t.setAttribute('role', 'tooltip');
      t.setAttribute('aria-hidden', 'true');
      t.className = 'inline-block whitespace-normal wrap-break-word text-center rounded-sm bg-primary text-foreground text-xs px-2 py-1 shadow-lg z-1000 transition-opacity duration-300 opacity-0 pointer-events-none';
      t.innerHTML = '<span></span><div class="bg-primary absolute h-2 w-2 rotate-45" style="top:-4px"></div>';
      document.body.appendChild(t);
    }
    nh3TipFor = b;
    t.firstChild.textContent = say;
    const r = b.getBoundingClientRect(), w = t.offsetWidth, mid = r.left + r.width / 2;
    const x = Math.round(Math.max(8, Math.min(document.documentElement.clientWidth - w - 8, mid - w / 2)));
    t.style.transform = 'translate(' + x + 'px,' + Math.round(r.bottom + 8) + 'px)';
    t.lastChild.style.left = (mid - x - 4) + 'px';
    t.classList.remove('opacity-0'); t.classList.add('opacity-100');
  }
  function nh3Tip(b) {
    if (!b || b.__nhTip) return;
    b.__nhTip = 1;
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') nh3TipShow(b); });
    b.addEventListener('pointerleave', nh3TipHide);
    b.addEventListener('pointerdown', nh3TipHide);
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) nh3TipShow(b); });
    b.addEventListener('blur', nh3TipHide);
    b.addEventListener('click', nh3TipHide);
  }
  NH3.tip = nh3Tip;
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nh3TipFor) nh3TipHide(); });
  // Your Stats, one click away in the top bar (ABS 3 only has it in the account menu).
  // On phones the bar is full, so it stays in that menu.
  function nh3StatsButton() {
    const bar = document.querySelector('header.box-shadow-appbar > div.ms-auto');
    if (!bar) return;
    let a = document.getElementById('nh3-stats-btn');
    if (!a) {
      a = document.createElement('a');
      a.id = 'nh3-stats-btn';
      a.href = NH3.base + '/account/stats';
      a.className = 'btn btn-borderless w-10 text-xl';
      a.innerHTML = '<span class="material-symbols" aria-hidden="true">equalizer</span>';
      a.addEventListener('click', (e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); NH3.go('/account/stats'); });
      const m = document.getElementById('nh-mode-btn');
      bar.insertBefore(a, m ? m.nextSibling : bar.firstChild);
    }
    const say = window.$nuxt.$strings.HeaderYourStats || 'Your Stats';
    if (a.getAttribute('aria-label') !== say) a.setAttribute('aria-label', say);
    nh3Tip(a);
    a.classList.toggle('nh-on', NH3.route().name === 'account-stats');
  }

  // Admins also get the panel as a page in ABS's own Settings, with the
  // Administration tab: /settings/...#nanohive. The settings content is hidden
  // with a class on <html> (React's own nodes are never restyled one by one) and
  // our page sits next to it in the same scroller.
  // ABS's router remembers a page opened with our #nanohive (a refresh on it) and puts
  // it back when its own link to that same page is clicked: left = drop it again.
  let nh3PanelLeft = false;
  function nh3DropPanelHash() {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  window.addEventListener('popstate', () => { nh3PanelLeft = false; });
  function nh3PanelOpen(e) {
    e.preventDefault();
    nh3PanelLeft = false;
    // nh3P = opened from the menu, so there is a page to go back to
    if (location.hash !== NH3_PANEL_HASH) history.pushState(Object.assign({}, history.state, { nh3P: 1 }), '', location.pathname + NH3_PANEL_HASH);
    NH3.schedule();
  }
  // Phones: ABS shows Settings as a page of big rows (its side menu is there too, but hidden)
  function nh3SettingsRow() {
    if (document.getElementById('nh3-set-row')) return;
    const first = document.querySelector('.page-bg-gradient nav > a[href*="/settings/"]');
    if (!first) return;
    const a = document.createElement('a');
    a.id = 'nh3-set-row';
    a.href = location.pathname + NH3_PANEL_HASH;
    a.className = first.className;
    a.innerHTML = '<div class="flex items-center justify-between"><span>NanoHive Theme</span><span class="material-symbols text-xl" aria-hidden="true">arrow_forward</span></div>';
    a.addEventListener('click', nh3PanelOpen);
    first.parentNode.insertBefore(a, first);
  }
  function nh3SettingsNav() {
    const r = NH3.route();
    if (nh3PanelLeft && r.name === 'settings' && location.hash === NH3_PANEL_HASH) nh3DropPanelHash();
    const page = document.getElementById('nh3-panel-page');
    const want = r.name === 'settings' && location.hash === NH3_PANEL_HASH;
    nh3Cls(document.documentElement, 'toggle', 'nh3-on-panel', want);
    if (r.name !== 'settings') { if (page) page.remove(); return; }
    nh3SettingsRow();
    const navLink = document.querySelector('nav a[href*="/settings/"]:not(#nh3-set-row)');
    const nav = navLink && navLink.closest('nav');
    if (nav && !nav.querySelector('#nh3-set-nav')) {
      const a = document.createElement('a');
      a.id = 'nh3-set-nav';
      a.href = location.pathname + NH3_PANEL_HASH;
      a.className = navLink.className.replace(/\bbg-nav-item-selected\b/, '');
      a.textContent = 'NanoHive Theme'; // a name, the same in every language (and in the ABS 2 theme)
      a.addEventListener('click', nh3PanelOpen);
      nav.insertBefore(a, nav.firstChild);
    }
    const mine = document.getElementById('nh3-set-nav');
    if (mine) mine.classList.toggle('nh3-set-on', want);
    if (!want) { if (page) page.remove(); return; }
    if (page && document.body.contains(page)) return;
    const scroller = document.querySelector('.page-bg-gradient > div.overflow-y-auto');
    if (!scroller) return;
    injectPanelStyles();
    const host = document.createElement('div');
    host.id = 'nh3-panel-page';
    scroller.appendChild(host);
    NH3.me().then(function () {
      const old = document.getElementById('nh-settings-panel');
      if (old && !old.closest('#nh-settings-modal')) old.remove();
      try { createCustomizationsPanel(host, false, true); } catch (e) { console.warn('[NanoHive] settings page build failed:', e); }
    });
  }
  // A click on one of ABS's own settings links leaves our page.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('nav a[href*="/settings"]');
    if (!a || a.id === 'nh3-set-nav' || a.id === 'nh3-set-row' || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    nh3PanelLeft = true;
    if (location.hash === NH3_PANEL_HASH) {
      nh3DropPanelHash();
      // already on that page underneath: uncovering it is all there is to do
      if (a.pathname === location.pathname) { e.preventDefault(); e.stopPropagation(); }
      setTimeout(NH3.schedule, 0);
    }
  }, true);
  window.addEventListener('hashchange', () => NH3.schedule());
  // Phones: the arrow at the top goes back to the list of settings, not out of them.
  document.addEventListener('click', (e) => {
    if (location.hash !== NH3_PANEL_HASH || !/\/settings\/?$/.test(location.pathname) || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest && e.target.closest('header a');
    if (!a || !/arrow_back/.test(a.textContent)) return;
    e.preventDefault(); e.stopPropagation();
    if (history.state && history.state.nh3P) { history.back(); return; }
    nh3DropPanelHash();
    NH3.schedule();
  }, true);

  (function settingsCss() {
    const st = document.createElement('style');
    st.id = 'nh3-settings-css';
    st.textContent = [
      'html.nh3-on-panel .page-bg-gradient > div.overflow-y-auto > :not(#nh3-panel-page){display:none !important;}',
      'html.nh3-on-panel nav a.bg-nav-item-selected[href*="/settings"]:not(#nh3-set-nav){background:transparent !important;box-shadow:none;color:var(--tc-foreground-muted) !important;font-weight:inherit;}',
      // the page you are on, clearly marked in every palette
      'nav a:is(#nh3-set-nav.nh3-set-on, .bg-nav-item-selected[href*="/settings"]){background:rgba(var(--nh-amber-rgb),0.2) !important;box-shadow:inset 3px 0 0 var(--nh-amber);color:var(--tc-foreground) !important;font-weight:600;}',
      '#nh3-panel-page{padding:24px 8px 40px;}',
      '#nh3-stats-btn{display:inline-flex;align-items:center;justify-content:center;}@media (max-width:767.98px){#nh3-stats-btn{display:none;}}',
      // book page: ABS 2 tucked the stars up under a taller action row; here they get their own line
      '.page-bg-gradient #nh-ratings{margin:18px 0 8px;}',
      // the ratings row: this server | Goodreads | you ... note and bookmarks
      '.nh-rt-bar{display:flex;align-items:center;flex-wrap:wrap;gap:9px 18px;min-height:36px;max-width:712px;font-family:var(--nh-sans,system-ui);font-size:.95rem;line-height:1.2;color:var(--nh-text-2);}',
      '.nh-rt-bar button{font-family:inherit;}.nh-rt-g{position:relative;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;}',
      '.nh-rt-g :is(.nh-rt-grb,.nh-rt-meb){display:inline-flex;align-items:center;gap:8px;min-height:32px;color:inherit;}.nh-rt-bar button.nh-rt-sum{min-height:32px;color:inherit;}',
      '.nh-rt-bar .nh-rt-score{display:inline;min-width:0;font:600 1.12rem/1 var(--nh-serif),serif;color:var(--nh-text-1);font-variant-numeric:tabular-nums;}.nh-rt-bar .nh-rt-sum .nh-rt-score{font-size:1.45rem;}',
      '.nh-rt-one{color:var(--nh-amber);font-size:1.45rem;line-height:1;}.nh-rt-count{color:var(--nh-muted);font-size:.92rem;}.nh-rt-sum .nh-rt-count{text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(128,120,108,.55);}',
      '.nh-rt-gr .nh-bs-logo{position:static;transform:none;margin:0;flex:none;width:15px;height:15px;opacity:.85;}.nh-rt-melab{color:var(--nh-muted);font-size:.92rem;font-variant-numeric:tabular-nums;}.nh-rt-melab.nh-rt-on{color:var(--nh-amber-text,var(--nh-amber));}',
      '.nh-rt-me .nh-rt-meb .nh-rt-stars{font-size:1.18rem;letter-spacing:1.5px;}',
      '@media (hover:hover){.nh-rt-bar :is(.nh-rt-sum,.nh-rt-grb[type],.nh-rt-meb):hover :is(.nh-rt-count,.nh-rt-melab:not(.nh-rt-on)){color:var(--nh-text-1);}}',
      '.nh-rt-bar :is(.nh-rt-sum,.nh-rt-grb,.nh-rt-meb):focus-visible{outline:2px solid var(--nh-amber);outline-offset:4px;border-radius:6px;}',
      '.nh-rt-sep{width:1px;height:18px;background:var(--nh-text-1);opacity:.2;}.nh-rt-sep.nh-rt-off{visibility:hidden;}.nh-rt-br{display:none;}',
      '.nh-rt-end{display:flex;gap:8px;margin-inline-start:auto;}.nh-rt-end.nh-rt-low{margin-inline-start:0;}.nh-rt-end:empty{display:none;}',
      '.nh-rt-g > .nh-rt-cm-pop{white-space:normal;top:calc(100% + 10px);font-family:var(--nh-sans,system-ui);}.nh-rt-gr > .nh-rt-cm-pop{width:max-content;max-width:min(620px,92vw);}',
      '.nh-rt-mypop{width:380px;padding:16px 18px 14px;gap:10px;outline:none;}.nh-rt-mypop > :is(textarea,.nh-rt-actions){width:100%;}.nh-rt-mypop .nh-rt-actions{margin-top:0;}.nh-rt-mypop .nh-rt-actions .nh-rt-link{margin-inline-start:auto;}',
      '.nh-rt-big{display:flex;align-items:center;gap:14px;}.nh-rt-mypop #nh-rt-picker{font-size:2.1rem;letter-spacing:3px;}.nh-rt-mypop .nh-rt-big .nh-rt-score{font-size:1.45rem;}.nh-rt-mypop #nh-rt-review{min-height:84px;}',
      '@media (max-width:767.98px){.page-bg-gradient .nh-rt-bar{justify-content:center;gap:5px 16px;max-width:none;}.nh-rt-br{display:block;flex:0 0 100%;height:0;}.nh-rt-sep-me{display:none;}.nh-rt-end,.nh-rt-end.nh-rt-low{margin:0;}',
      '.nh-rt-bar .nh-rt-g{position:static;}.nh-rt-g > .nh-rt-cm-pop,.nh-rt-gr > .nh-rt-cm-pop{left:0;right:0;width:auto;min-width:0;max-width:none;}}',
      // book-site links: the same 36px square as ABS 3's Edit / Mark as finished buttons
      '.page-bg-gradient a.nh-bs-btn{width:2.25rem !important;height:2.25rem !important;min-width:2.25rem !important;border-radius:var(--radius-md,8px);border-color:var(--tc-border,rgba(255,255,255,0.15));}',
      '.page-bg-gradient a.nh-bs-btn .nh-bs-logo{width:18px;height:18px;}',
      '.page-bg-gradient .nh-bs-row{margin:0 2px;}',
      '.page-bg-gradient #nh-bd-dates{border-top-color:var(--tc-border,rgba(255,255,255,0.08));}',
      '.page-bg-gradient #nh-rp-link{color:var(--tc-foreground-subdued,#8a8075);}',
      '.page-bg-gradient #nh-rp-link:hover{color:var(--nh-amber);}',
      '.page-bg-gradient div.pb-20.nh-home-flexed > *{margin-top:var(--nh3-row-gap,1.5rem) !important;}',
      // Your Stats: our block is a column under ABS's own stats (the ABS 2 grid sized #nh-ys as a flex row item)
      '.page-bg-gradient #nh-stats-grid{flex-direction:column !important;align-items:stretch !important;margin-top:8px;}',
      '.page-bg-gradient #nh-stats-grid > *{flex:none !important;}',
      'header.box-shadow-appbar > div.ms-auto > div:last-child > button{position:relative;overflow:visible;}',
      // series page: our header column beside ABS's grid (no floating toolbar to clear on ABS 3)
      '.page-bg-gradient #nh-series-header{padding:28px 16px 32px 34px !important;}',
      '.page-bg-gradient .nh-series-cols > :not(#nh-series-header){flex:1 1 auto;min-width:0;}',
      '@media (max-width:1023.98px){.page-bg-gradient #nh-series-header{padding:20px 18px 6px !important;}.page-bg-gradient .nh-series-cols > :not(#nh-series-header){height:auto !important;}.page-bg-gradient .nh-series-cols > :not(#nh-series-header) > .overflow-y-auto{height:auto !important;overflow:visible !important;}}',
      // series cards: v2's deck and badges come from pages.js + styles.js
      'header.box-shadow-appbar > div.ms-auto > div:last-child > button .nh-acc-av{margin:0;width:24px;height:24px;font-size:12px;}',
      '.nh3-sh-tool{display:inline-flex;align-items:center;justify-content:center;width:26px;height:22px;border-radius:6px;background:var(--nh-ctl-bg,rgba(255,255,255,0.06));color:var(--nh-muted,#b8ad9c);border:0;cursor:pointer;vertical-align:middle;}',
      '.nh3-sh-tool:hover{color:var(--nh-amber,#e0c27a);background:var(--nh-ctl-hi,rgba(255,255,255,0.1));}',
      '.nh3-sh-tool .material-symbols{font-size:16px;letter-spacing:0;text-transform:none;}',
      '#nh-acc-reports{margin-top:24px;}',
      // the filter panel's grid stands in for ABS's while a NanoHive sort/filter is on
      'html.nh3-lf-on .box-shadow-toolbar + div > :not(#nh3-lf-grid):not(#nh-lf-none){display:none !important;}',
      'body.nh-lf-none .box-shadow-toolbar + div > :not(#nh-lf-none){display:none !important;}',
      '#nh3-lf-grid{padding:2rem clamp(12px,3vw,40px) 6rem;}',
      '#nh3-lf-grid .nh3-lf-cards{display:grid;grid-template-columns:repeat(auto-fill,var(--nh3-lf-cw,152px));justify-content:center;gap:1.75rem 1.5rem;}',
      '.nh3-lf-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:12%;text-align:center;background:linear-gradient(160deg,var(--nh-raised),var(--nh-canvas));font-family:var(--nh-serif);font-size:1.05em;line-height:1.25;color:var(--nh-text-2);}',
      '.nh3-lf-card{display:block;position:relative;font-size:var(--nh3-lf-fs,1rem);min-width:0;color:inherit;text-decoration:none;}',
      '.nh3-lf-cover{position:relative;aspect-ratio:1/1;border-radius:14px;box-shadow:0 10px 26px rgba(0,0,0,0.40);overflow:hidden;background:var(--nh-raised);}',
      'html.nh-covers-std .nh3-lf-cover{aspect-ratio:1/1.6;}',
      '.nh3-lf-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}',
      '.nh3-lf-prog{position:absolute;left:0;bottom:0;height:4px;background:var(--nh-amber);z-index:2;}',
      '.nh3-lf-prog.nh3-lf-done{background:var(--color-success,#22c55e);}',
      '.nh3-lf-play{position:absolute;inset:0;margin:auto;width:3rem;height:3rem;border-radius:50%;border:0;background:rgba(0,0,0,0.55);color:#fff;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .15s, transform .15s;z-index:3;cursor:pointer;font-size:1.8rem;}',
      '.nh3-lf-card:hover .nh3-lf-play,.nh3-lf-play:focus-visible{opacity:1;}',
      '.nh3-lf-play:hover{transform:scale(1.08);background:var(--nh-amber);color:var(--nh-amber-ink);}',
      '.nh3-lf-cap{position:relative;}',
      '.nh3-lf-t{margin:0;font-size:0.9em;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--nh-serif);font-weight:500;color:var(--nh-text-2);}',
      '.nh3-lf-a{margin:2px 0 0;font-size:0.8em;color:var(--nh-muted-2);}',
      '.nh3-lf-sentinel{height:1px;}',
      // where the filter pill lives (ABS's dropdown wrappers are hidden by .nh-ff-nat)
      '.box-shadow-toolbar #nh-ff-btn{height:2.25rem;}',
      // cover captions: the badge sits at the end of the author line (nhCrPaint measures it), as on ABS 2
      '.nh3-lf-cap > .nh-cr .nh-cr-stars{font-size:0.74em;letter-spacing:0.05em;}',
      '.nh3-lf-cap > .nh-cr .nh-cr-num{font-size:0.72em;font-weight:600;color:var(--nh-text-2);text-shadow:none;}',
      '.nh3-lf-cap > .nh-cr{position:absolute;inset-inline-end:0;bottom:0.14em;z-index:5;display:flex;align-items:center;pointer-events:none;}',
      '.box-shadow-book ~ div.mt-2 > .nh-cr{position:absolute;inset-inline-end:0;bottom:0.14em;z-index:5;display:flex;align-items:center;pointer-events:none;}',
      '.box-shadow-book ~ div.mt-2 > .nh-cr .nh-cr-stars{font-size:0.74em;letter-spacing:0.05em;}',
      '.box-shadow-book ~ div.mt-2 > .nh-cr .nh-cr-num{font-size:0.72em;font-weight:600;color:var(--nh-text-2);text-shadow:none;}'
    ].join('');
    document.head.appendChild(st);
  })();

  // ---- run everything off app.js's one observer ---------------------------------------
  const nh3Warned = {};
  // ---- the book page ----------------------------------------------------------------
  // ABS 3: the right column (div.flex-1) holds the title block, the details list
  // (rows of div.w-32 labels), the progress box, the action row (Play is
  // button.bg-success) and the description. Our blocks go between them, as on ABS 2.
  function nh3ItemWrap() {
    if (NH3.route().name !== 'item') return null;
    const h1 = document.querySelector('.page-bg-gradient h1');
    return h1 ? h1.closest('div.flex-1') : null;
  }
  function nh3PlayBtn(wrap) {
    if (!wrap) return null;
    // Play/Read is the green one; a book you cannot play still has the action row.
    // Always a direct child of that row, so .parentElement is the row itself.
    const b = wrap.querySelector(':scope > div > button.bg-success');
    if (b) return b;
    const row = wrap.querySelector(':scope > div.pt-4.flex-wrap');
    return row ? row.firstElementChild : null;
  }
  // ABS's own details block (label column .w-32 + value), in the column beside the cover
  function nh3ItemMetaSrc() {
    const w = nh3ItemWrap();
    const rows = w && w.querySelector(':scope > div > div.flex > div.w-32');
    return rows ? rows.parentElement.parentElement : null;
  }
  // Where our blocks (dates, report link) hang: under our copy of the details when
  // it is there (v2: the left column), else under ABS's own block.
  function nh3ItemMeta() {
    const w = nh3ItemWrap();
    if (!w) return null;
    const ours = document.getElementById('nh-meta');
    if (ours && ours.isConnected) return ours;
    return nh3ItemMetaSrc() || w.firstElementChild;
  }

  // ---- the book page look (ABS 2 book-details.js enhanceBookDetails, on ABS 3) ------------
  // v2 MOVED ABS's details grid under the cover. React owns those nodes and puts them
  // back, so here the details are a copy in v2's own markup (.nh-metadata-container,
  // rows .flex.py-0.5 > div > span + div), which makes the v2 rules apply as they are.
  // pages.js hides ABS's block once the copy exists. Same row order as v2.
  const NH3_META_ORDER = { narrators: 1, genres: 2, year: 3, duration: 4, publishers: 5, size: 6, languages: 7, tags: 99 };
  function nh3ItemRow() {
    const w = nh3ItemWrap();
    const row = w && w.parentElement;
    return row && row.querySelector(':scope > div > [cy-id="mediaCard"]') ? row : null;
  }
  function nh3MetaKinds(src) {
    // filter links say what a row is in any language; the plain rows are, in ABS 3's
    // order, publish year (or podcast type), then duration, then size
    const rows = [...src.children].filter((r) => r.querySelector(':scope > div.w-32'));
    const plain = rows.filter((r) => !r.querySelector('a[href*="filter="]'));
    return rows.map((r) => {
      const a = r.querySelector('a[href*="filter="]');
      if (a) { const m = /filter=([a-z]+)\./.exec(a.getAttribute('href') || ''); return m ? m[1] : 'other'; }
      const i = plain.indexOf(r), n = plain.length;
      if (i === n - 1) return 'size';
      if (i === n - 2) return 'duration';
      return i === 0 ? 'year' : 'other';
    });
  }
  function nh3MetaCopy(row) {
    const src = nh3ItemMetaSrc();
    let box = document.getElementById('nh-meta');
    if (!src) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'nh-meta';
      box.className = 'nh-metadata-container';
      // the copied links are plain anchors: hand them to the app's router
      box.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        NH3.go(a.getAttribute('href'));
      });
    }
    const sig = src.textContent + '|' + src.querySelectorAll('a').length;
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.textContent = '';
      const kinds = nh3MetaKinds(src);
      [...src.children].filter((r) => r.querySelector(':scope > div.w-32')).forEach((r, i) => {
        const lab = r.querySelector(':scope > div.w-32');
        const val = lab.nextElementSibling;
        if (!val) return;
        const item = document.createElement('div');
        item.className = 'flex py-0.5';
        item.dataset.kind = kinds[i];
        item.style.order = String(NH3_META_ORDER[kinds[i]] || 50);
        item.style.gridColumn = kinds[i] === 'tags' ? '1 / -1' : 'auto';
        const l = document.createElement('div');
        const sp = document.createElement('span');
        sp.textContent = lab.textContent.trim();
        l.appendChild(sp);
        const v = document.createElement('div');
        [...val.childNodes].forEach((n) => v.appendChild(n.cloneNode(true)));
        item.appendChild(l);
        item.appendChild(v);
        box.appendChild(item);
      });
    }
    // desktop: under the cover; narrower: right above the description (v2)
    if (window.matchMedia('(min-width: 1024px)').matches) {
      const col = row.firstElementChild;
      const card = col.querySelector(':scope > [cy-id="mediaCard"]');
      if (card && (box.parentNode !== col || box.previousElementSibling !== card)) card.after(box);
    } else {
      const right = row.querySelector(':scope > div.flex-1');
      const desc = right && (right.querySelector(':scope > div.mt-6:has(> .default-style)') || right.querySelector(':scope > div.mt-6.flex.flex-col.gap-4'));
      // the dates and the report link hang between it and the description: that still counts as in place
      let next = box.nextElementSibling;
      while (next && (next.id === 'nh-bd-dates' || next.id === 'nh-rp-link')) next = next.nextElementSibling;
      if (desc && (!box.isConnected || next !== desc)) desc.before(box);
    }
  }
  // v2 section 2: an 800px cover over ABS's 400px one. ABS's stays underneath, so
  // the box is never empty while the big one loads (or if it never does).
  function nh3HdCover(row) {
    const card = row.querySelector(':scope > div > [cy-id="mediaCard"]');
    const img = card && card.querySelector('img[cy-id="coverImage"]');
    if (!img || !/\/api\/items\//.test(img.getAttribute('src') || '')) return;
    let hd = card.querySelector('img.nh-hd-cover');
    let want = '';
    try { const u = new URL(img.getAttribute('src'), location.origin); u.searchParams.set('width', '800'); want = u.pathname + u.search; } catch (e) { return; }
    if (hd && hd.dataset.src === want) return;
    if (!hd) {
      hd = document.createElement('img');
      hd.className = 'nh-hd-cover';
      hd.alt = '';
      hd.setAttribute('aria-hidden', 'true');
      hd.addEventListener('error', () => hd.remove());
      img.after(hd);
    }
    hd.dataset.src = want;
    hd.src = want;
  }
  // v2 section 3: a thin progress line instead of ABS's "Your Progress" box. Its
  // close button presses ABS's own reset button (hidden with the box), so the
  // confirmation and the reset are ABS's.
  function nh3ProgressLine(row) {
    const right = row.querySelector(':scope > div.flex-1');
    const panel = right && right.querySelector(':scope > div[role="region"].max-w-max');
    let cu = document.getElementById('nh-custom-progress');
    if (!panel) { if (cu) cu.remove(); return; }
    let percent = 0;
    const first = panel.querySelector('p');
    const m = first && /(\d+)\s*%/.exec(first.textContent);
    if (m) percent = parseInt(m[1], 10);
    const remEl = panel.querySelector('p.text-foreground-muted');
    const remainingText = remEl ? remEl.textContent.trim() : '';
    if (!(percent > 0 || remainingText)) { if (cu) cu.remove(); return; }
    const sig = percent + '|' + remainingText;
    if (cu && cu.dataset.sig === sig && cu.previousElementSibling === panel) return;
    if (!cu) {
      cu = document.createElement('div');
      cu.id = 'nh-custom-progress';
      cu.style.cssText = 'width: 100%; max-width: 600px; margin-top: 16px; margin-bottom: 36px; position: relative;';
    }
    cu.dataset.sig = sig;
    cu.innerHTML = `
      <div style="height: 5px; background: rgba(255,255,255,0.08); border-radius: 3px; overflow: hidden; width: 100%; margin-bottom: 12px;">
          <div style="height: 100%; width: ${percent}%; background: #e8a23e; border-radius: 3px; box-shadow: 0 0 10px rgba(232,162,62,0.5);"></div>
      </div>
      <div style="display: flex; justify-content: space-between; font-size: 0.95rem; color: #8a8075; font-family: system-ui, sans-serif;">
          <span>${NH3.esc(remainingText)}</span>
          <span style="color: #d8cfc2; font-weight: 500;">${percent}%</span>
      </div>`;
    const reset = panel.querySelector('button[aria-label]');
    if (reset) {
      const x = document.createElement('div');
      x.className = 'nh-cp-x';
      x.innerHTML = '<span class="material-symbols" style="font-size: 1.2rem; color: #9a9085; cursor: pointer; transition: color 0.2s;">close</span>';
      x.style.cssText = 'position: absolute; right: 0; top: -26px;';
      x.title = reset.getAttribute('aria-label');
      x.addEventListener('mouseenter', () => { x.firstChild.style.color = '#ffffff'; });
      x.addEventListener('mouseleave', () => { x.firstChild.style.color = '#9a9085'; });
      x.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const b = nh3ItemRow() && nh3ItemRow().querySelector('div.flex-1 > div[role="region"].max-w-max button[aria-label]');
        if (b) b.click();
      });
      cu.appendChild(x);
    }
    if (cu.previousElementSibling !== panel) panel.after(cu);
  }
  // v2 section 4: the finished mark on the cover, where ABS's (hidden) bar says done
  function nh3FinishedBadge(row) {
    const card = row.querySelector(':scope > div > [cy-id="mediaCard"]');
    if (!card) return;
    const bar = card.querySelector('[cy-id="progressBar"]');
    const p = NH3.progressFor && NH3.progressFor(NH3.route().id);
    const finished = !!((bar && bar.classList.contains('bg-success')) || (p && p.isFinished));
    let badge = document.getElementById('nh-finished-badge');
    if (finished && !(badge && card.contains(badge))) {
      if (badge) badge.remove();
      badge = document.createElement('div');
      badge.id = 'nh-finished-badge';
      badge.setAttribute('aria-label', 'Finished');
      badge.innerHTML = '<span class="material-symbols">check</span>';
      card.appendChild(badge);
    } else if (!finished && badge) badge.remove();
  }
  function nh3ItemLook() {
    const row = nh3ItemRow();
    if (!row) {
      ['nh-meta', 'nh-custom-progress', 'nh-finished-badge'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); });
      return;
    }
    nh3MetaCopy(row);
    nh3HdCover(row);
    nh3ProgressLine(row);
    nh3FinishedBadge(row);
  }

  function nh3BookPage() {
    if (!nh3ItemWrap()) return;
    nh3ItemLook();
    nhRtMaintain();
    nhBdDates();
    nhReportLink();
    injectBookSites();
    nhWhoReading();
  }

  // ---- the home page ------------------------------------------------------------------
  // Shelves the user hid (by ABS's shelf id, the same in every language), and ABS's
  // own Recent Series whenever our expanded row replaces it. Same rules as ABS 2.
  const NH3_HIDE_BY_SHELF = { 'recently-added': 'hideHomeRecentlyAdded', 'recent-series': 'hideHomeRecentSeries', 'continue-series': 'hideHomeContinueSeries', 'listen-again': 'hideHomeListenAgain', 'discover': 'hideHomeDiscover', 'newest-authors': 'hideHomeNewAuthors' };
  function nh3HideShelves() {
    nhShelfRows().forEach((row) => {
      const id = nhShelfId(row);
      const key = NH3_HIDE_BY_SHELF[id];
      let hide = !!(key && nhSettings[key]);
      if (id === 'recent-series' && nhSettings.showCustomRecentSeries && nhSettings.customSeriesCards !== false) hide = true;
      // Up next lists the same books and more: one row, not two
      if (id === 'continue-series' && document.getElementById('nh-up-next-row')) hide = true;
      if (hide) { if (row.style.display !== 'none') row.style.display = 'none'; }
      else if (row.style.display === 'none' && !row.dataset.heroInjected) row.style.display = '';
    });
  }
  function nh3Home() {
    if (NH3.route().name !== 'home' || !nh3HomeScope()) return;
    nh3HideShelves();
    injectHeroBanner();
    manageRecentSeries();
    applyRecentSeriesSize();
    nhShelfArrowsTick();
    nhRateFinished();
    nhMarkFinishedRow();
    nh3UpNext();
    nh3Goal();
    nh3FinSync();
    nhRfSize();
    // a custom order makes the list a flex column (ABS 2 CSS zeroes the row
    // margins there): keep ABS 3's own gap, measured once while it is still a block
    const scope = nh3HomeScope();
    if (scope && !scope.style.getPropertyValue('--nh3-row-gap') && !scope.classList.contains('nh-home-flexed')) {
      const first = nhShelfRows()[1] || nhShelfRows()[0];
      const mt = first && getComputedStyle(first).marginTop;
      if (mt && parseFloat(mt) > 0) scope.style.setProperty('--nh3-row-gap', mt);
    }
    nhHomeOrderApply();
    // our rows take ABS's own edge bleed, so the shelf indent they copy lines up
    ['nh-recent-series-row', 'nh-rate-finished-row', 'nh-mark-finished-row', 'nh-up-next-row'].forEach((id) => { const r = document.getElementById(id);
      if (!r) return;
      if (!r.classList.contains('bleed-mx')) r.classList.add('bleed-mx');
      // what the shared look below (nh3-extras) is measured in: ABS's row em and indent
      const like = nhShelfRows().find((x) => x.classList.contains('mt-6e') && x.offsetHeight);
      const set = (k, v) => { if (v && r.style.getPropertyValue(k) !== v) r.style.setProperty(k, v); };
      if (like) set('--nh-row-em', getComputedStyle(like).fontSize);
      set('--nh3-ind', r.style.paddingLeft);
    });
    // ABS 3 rows bleed to the page edges and indent their content: line the
    // carousel up with the shelf titles on both sides.
    const hero = document.getElementById('nh-hero-container');
    const ind = hero && nhShelfIndent(hero.parentElement);
    // v2's carousel stopped 32px short of the shelf edge on the right, so the menu
    // dots sit outside it; phones: even
    const padR = window.innerWidth > 640 ? 'calc(' + (ind && ind.left) + ' + 32px)' : (ind && ind.left);
    if (ind && ind.left && (hero.style.paddingLeft !== ind.left || hero.style.paddingRight !== padR)) {
      hero.style.boxSizing = 'border-box';
      hero.style.paddingLeft = ind.left;
      hero.style.paddingRight = padR;
    }
  }

  // ---- up next: the next book in every series you are partway through ------------------------------
  // ABS's own Continue Series row only knows series with nothing in progress. This one looks at the
  // series of the books you touched last, in progress or finished, and picks the first book after
  // the furthest one you got to. It takes that row's place on the page.
  // Cost: one batch lookup, then one request per series (12 at most, 3 at a time), and the answer
  // is kept until your progress changes.
  const nh3Un = { key: '', busy: false, list: null, failAt: 0 };
  const nh3Dnf = (id) => !!(NH3.mine && NH3.mine.dnf(id));
  function nh3UnSig(libId) {
    const mp = (NH3.user && NH3.user.mediaProgress) || [];
    const rows = mp.filter((x) => x && x.libraryItemId && !x.episodeId && (x.isFinished || (x.progress || 0) > 0 || (x.ebookProgress || 0) > 0))
      .sort((a, b) => (b.lastUpdate || 0) - (a.lastUpdate || 0)).slice(0, 60);
    return { rows: rows, key: libId + '|' + rows.map((x) => x.libraryItemId + (x.isFinished ? 'f' : nh3Dnf(x.libraryItemId) ? 'd' : 'p')).sort().join(',') };
  }
  const nh3SeqNum = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isNaN(n) ? null : n; };
  async function nh3UnLoad(libId, rows) {
    if (!rows.length) return [];
    const state = {};
    ((NH3.user && NH3.user.mediaProgress) || []).forEach((x) => { if (!x.episodeId) state[x.libraryItemId] = x; });
    const got = await NH3.json('/api/items/batch/get', { method: 'POST', body: JSON.stringify({ libraryItemIds: rows.map((x) => x.libraryItemId) }) });
    const byId = {};
    (got.libraryItems || []).forEach((it) => { if (it && it.libraryId === libId) byId[it.id] = it; });
    const series = [];
    rows.forEach((x) => {
      const it = byId[x.libraryItemId];
      const list = (it && it.media && it.media.metadata && it.media.metadata.series) || [];
      list.forEach((se) => { if (se && se.id && !series.some((q) => q.id === se.id)) series.push({ id: se.id, name: se.name }); });
    });
    const out = [];
    const todo = series.slice(0, 12).map((se, i) => ({ se, i }));
    const work = async () => {
      let job;
      while ((job = todo.shift())) {
        const se = job.se;
        const j = await NH3.json('/api/libraries/' + libId + '/items?limit=200&minified=1&filter=series.' + encodeURIComponent(btoa(se.id)));
        const books = (j.results || []).map((b) => {
          const md = (b.media && b.media.metadata) || {};
          const s2 = Array.isArray(md.series) ? md.series.find((q) => q.id === se.id) : md.series;
          let seq = s2 && s2.sequence;
          if (seq == null) { const m = new RegExp(se.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' #([^,]+)').exec(md.seriesName || ''); seq = m && m[1]; }
          return { b, seq, n: nh3SeqNum(seq) };
        }).filter((q) => q.n !== null).sort((a, b) => a.n - b.n);
        let far = -1;
        books.forEach((q, i) => { const p = state[q.b.id]; if (p && (p.isFinished || (p.progress || 0) > 0 || (p.ebookProgress || 0) > 0) && !nh3Dnf(q.b.id)) far = i; });
        if (far < 0) continue;
        // a second edition of the same number is not the next book
        const next = books.slice(far + 1).find((q) => q.n > books[far].n && !(state[q.b.id] && state[q.b.id].isFinished));
        if (!next || nh3Dnf(next.b.id)) continue;
        out.push({ i: job.i, id: next.b.id, title: (next.b.media.metadata || {}).title || '', series: se.name, seq: String(next.seq), dur: next.b.media.duration || 0, cover: !!next.b.media.coverPath });
      }
    };
    await Promise.all([work(), work(), work()]);
    out.sort((a, b) => a.i - b.i);
    return out.filter((x, i) => out.findIndex((y) => y.id === x.id) === i);
  }
  function nh3UnitFmt(n, unit) { try { return new Intl.NumberFormat(NH3.lang(), { style: 'unit', unit: unit, unitDisplay: 'short' }).format(n); } catch (e) { return n + (unit === 'hour' ? ' h' : ' min'); } }
  function nh3Dur(sec) {
    const m = Math.max(1, Math.round(sec / 60)), h = Math.floor(m / 60);
    return h ? nh3UnitFmt(h, 'hour') + (m % 60 && h < 20 ? ' ' + nh3UnitFmt(m % 60, 'minute') : '') : nh3UnitFmt(m, 'minute');
  }
  // The row it belongs under: ABS's Continue Series, else the carousel, else the row the carousel is
  // about to take (it can be built after this one, and Up next then stood above the welcome line).
  function nh3UnAfter(host) {
    const rows = nhShelfRows(), is = (id) => rows.find((r) => nhShelfId(r) === id);
    let at = is('continue-series') || document.getElementById('nh-hero-container') || is('continue-listening');
    while (at && at.parentElement !== host) at = at.parentElement;
    return at || null;
  }
  function nh3UnPlace(row) {
    const at = row.parentElement && nh3UnAfter(row.parentElement);
    if (at && at !== row && (row.compareDocumentPosition(at) & 4)) at.after(row);
  }
  function nh3UpNext() {
    const old = document.getElementById('nh-up-next-row');
    const libId = NH3.route().libId;
    if (nhSettings.showUpNext === false || nhSettings.hideHomeContinueSeries || !libId || nhLibMediaType(libId) === 'podcast') { if (old) old.remove(); return; }
    if (!NH3.user) return;
    const sig = nh3UnSig(libId);
    if (nh3Un.key !== sig.key) {
      if (nh3Un.busy || Date.now() - nh3Un.failAt < 60000) return;
      const store = 'nh3-upnext:' + NH3.uid;
      try {
        const c = JSON.parse(sessionStorage.getItem(store) || 'null');
        if (c && c.key === sig.key && Date.now() - c.at < 1800000) { nh3Un.key = sig.key; nh3Un.list = c.list; }
      } catch (e) {}
      if (nh3Un.key !== sig.key) {
        nh3Un.busy = true;
        nh3UnLoad(libId, sig.rows).then((list) => {
          nh3Un.key = sig.key; nh3Un.list = list;
          try { sessionStorage.setItem(store, JSON.stringify({ key: sig.key, at: Date.now(), list: list })); } catch (e) {}
        }).catch(() => { nh3Un.failAt = Date.now(); }).then(() => { nh3Un.busy = false; NH3.schedule(); });
        return;
      }
    }
    const list = nh3Un.list || [];
    if (!list.length) { if (old) old.remove(); return; }
    const T = panelT();
    const mark = nh3Un.key + '|' + NH3.lang();
    if (old && old.dataset.sig === mark && old.isConnected) { nh3UnPlace(old); return; }
    const row = old || document.createElement('div');
    row.id = 'nh-up-next-row';
    row.dataset.sig = mark;
    row.innerHTML = '<h2 class="nh-rf-heading"></h2><div class="nh-rf-scroll"></div>';
    row.querySelector('h2').textContent = T.unTitle;
    const scroll = row.querySelector('.nh-rf-scroll');
    list.forEach((x) => {
      const a = document.createElement('a');
      a.className = 'nh-rf-card nh3-un-card';
      a.href = NH3.itemUrl(libId, x.id);
      a.innerHTML = '<div class="nh-rf-cover"></div><p class="nh-rf-title"></p><p class="nh3-un-se"></p><p class="nh3-un-len"></p>';
      const cov = a.querySelector('.nh-rf-cover');
      if (x.cover) cov.style.backgroundImage = 'url("' + NH3.cover(x.id, 400) + '")';
      else { cov.classList.add('nh3-un-none'); cov.textContent = x.title; }
      a.querySelector('.nh-rf-title').textContent = x.title;
      a.querySelector('.nh3-un-se').textContent = x.series + ' #' + x.seq;
      a.querySelector('.nh3-un-len').textContent = x.dur ? nh3Dur(x.dur) : '';
      a.title = x.title;
      a.addEventListener('click', (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button > 0) return; ev.preventDefault(); NH3.go('/library/' + libId + '/item/' + x.id); });
      scroll.appendChild(a);
    });
    if (!row.parentNode) {
      const host = nhHomeRowHost();
      if (!host) return;
      const at = nh3UnAfter(host);
      if (at) at.after(row); else host.insertBefore(row, host.firstChild);
    } else nh3UnPlace(row);
    const sib = nhShelfRows().find((r) => getComputedStyle(r).display !== 'none') || nhShelfRows()[0];
    const pad = nhShelfIndent(sib);
    if (pad) { row.style.paddingLeft = pad.left; row.style.paddingRight = pad.right; }
    try { nhShelfArrows(row, '.nh-rf-heading', '.nh-rf-scroll'); } catch (e) {}
    nh3HideShelves();
  }

  // ---- a yearly goal: a small ring next to the welcome line -----------------------------------------
  function nh3GoalCount(list) {
    const y = new Date().getFullYear();
    return (list || (NH3.user && NH3.user.mediaProgress) || []).filter((x) => x && x.isFinished && !x.episodeId && x.finishedAt && new Date(x.finishedAt).getFullYear() === y).length;
  }
  function nh3Ring(done, goal, size) {
    const r = 15.9155, p = goal > 0 ? Math.min(100, done / goal * 100) : 0;
    return '<svg viewBox="0 0 36 36" width="' + size + '" height="' + size + '" aria-hidden="true"><circle cx="18" cy="18" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".16" stroke-width="3.2"/>' +
      (p > 0 ? '<circle cx="18" cy="18" r="' + r + '" fill="none" stroke="var(--nh-amber-star)" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="' + p.toFixed(1) + ' 100" transform="rotate(-90 18 18)"/>' : '') + '</svg>';
  }
  function nh3Goal() {
    const hero = document.getElementById('nh-hero-container');
    const line = hero && hero.firstElementChild;
    const old = document.getElementById('nh-goal');
    if (!line || !NH3.user || nhSettings.showGoal === false) { if (old) old.remove(); return; }
    const goal = Math.max(0, Math.min(999, parseInt(nhSettings.yearGoal, 10) || 0)), done = nh3GoalCount();
    const T = panelT(), sig = goal + '/' + done + NH3.lang();
    if (old && old.dataset.sig === sig && old.parentElement === line) return;
    const b = old || document.createElement('button');
    b.type = 'button';
    b.id = 'nh-goal';
    b.dataset.sig = sig;
    b.innerHTML = nh3Ring(done, goal, 38) + (goal && done >= goal ? NH3.icon('military_tech') : '') + '<span><b></b><small></small></span>';
    b.classList.toggle('nh-goal-done', !!goal && done >= goal);
    b.title = goal ? T.goTitle.replace('{0}', new Date().getFullYear()) + ': ' + nh3GoalSay(done, goal) : '';
    b.querySelector('b').textContent = goal ? done + ' / ' + goal : String(done);
    b.querySelector('small').textContent = !goal ? T.goSet : done >= goal ? nh3GoalSay(done, goal) : T.goTitle.replace('{0}', new Date().getFullYear());
    if (!old) b.addEventListener('click', nh3GoalSheet);
    if (b.parentElement !== line) line.appendChild(b);
  }
  function nh3GoalSay(done, goal) {
    const T = panelT(), year = new Date().getFullYear(), start = new Date(year, 0, 1), end = new Date(year + 1, 0, 1);
    const due = goal * (Date.now() - start) / (end - start), diff = Math.trunc(done - due);
    return !goal ? T.goNone : done > goal ? T.goPast.replace('{0}', done - goal) : done === goal ? T.goDone : diff >= 1 ? T.goAhead.replace('{0}', diff) : diff <= -1 ? T.goBehind.replace('{0}', -diff) : T.goOnTrack;
  }
  // The server ranking shows everyone's goal: { g: goal, n: finished this year }, or null.
  // Our own numbers are live, the others' come with the shared stats (njs statsGoals).
  function nh3GoalOf(id) {
    if (id === NH3.uid) {
      const g = parseInt(nhSettings.yearGoal, 10) || 0;
      return g > 0 && nhSettings.showGoal !== false && NH3.user ? { g: Math.min(999, g), n: nh3GoalCount() } : null;
    }
    const x = nhSb.goals && nhSb.goals[id];
    return x && x.g > 0 && x.n >= 0 && x.y === new Date().getFullYear() ? x : null;
  }
  // Books finished this year, goal or no goal: a number, or null when we do not know.
  function nh3FinOf(id) {
    if (id === NH3.uid) return NH3.user ? nh3GoalCount() : null;
    const f = nhSb.fins && nhSb.fins[id];
    return f && f.y === new Date().getFullYear() ? f.n : null;
  }
  // The books behind that number, newest first. Only for yourself and for admins. A book with
  // no listening time was ticked off by hand or by an import: ABS dates those the day it happened.
  function nh3FinList(id) {
    const T = panelT(), year = new Date().getFullYear(), me = id === NH3.uid, tok = nhSrToken();
    const box = document.createElement('details');
    box.className = 'nh3-fin';
    box.innerHTML = '<summary><span></span><b></b>' + NH3.icon('expand_more') + '</summary><div class="nh3-fin-list"></div>';
    box.querySelector('summary span').textContent = T.fnYear.replace('{0}', year);
    const n0 = nh3FinOf(id);
    box.querySelector('b').textContent = n0 === null ? '' : n0;
    const list = box.lastChild;
    let got = false;
    box.addEventListener('toggle', () => {
      if (!box.open || got) return;
      got = true;
      list.textContent = '\u2026';
      Promise.all([
        me ? NH3.me(true) : nhSharedGet('/api/users/' + id, tok),
        nhSharedGet(me ? '/api/me/listening-stats' : '/api/users/' + id + '/listening-stats', tok)
      ]).then((r) => {
        const items = (r[1] && r[1].items) || {};
        const rows = ((r[0] && r[0].mediaProgress) || []).filter((x) => x && x.isFinished && !x.episodeId && x.finishedAt && new Date(x.finishedAt).getFullYear() === year).sort((a, b) => b.finishedAt - a.finishedAt);
        const need = rows.filter((x) => !x.displayTitle).map((x) => x.libraryItemId);
        const names = {};
        const wait = need.length ? NH3.post('/api/items/batch/get', { libraryItemIds: need }).then((q) => q.json()).then((j) => { ((j && j.libraryItems) || []).forEach((i) => { names[i.id] = i.media && i.media.metadata && i.media.metadata.title; }); }).catch(() => {}) : Promise.resolve();
        return wait.then(() => {
          list.textContent = '';
          box.querySelector('b').textContent = rows.length;
          rows.slice(0, 500).forEach((x) => {
            const a = nh3BookA(x.libraryItemId, 'nh3-fin-row');
            a.innerHTML = '<span class="nh3-fin-t"><span></span><small></small></span><span class="nh3-fin-d"></span>';
            a.querySelector('.nh3-fin-t span').textContent = x.displayTitle || names[x.libraryItemId] || '-';
            const secs = (items[x.libraryItemId] && items[x.libraryItemId].timeListening) || 0, sm = a.querySelector('small');
            if (secs >= 60) sm.textContent = nhSbFmt(secs); else if (!(x.ebookProgress > 0)) sm.textContent = T.fnMarked; // read in the reader: no time to show
            let d = '';
            try { d = new Date(x.finishedAt).toLocaleDateString(NH3.lang(), { day: 'numeric', month: 'short' }); } catch (e) { d = new Date(x.finishedAt).toLocaleDateString(); }
            a.lastChild.textContent = d;
            a.addEventListener('click', () => { const m = box.closest('.nh3-modal, #nh-us-modal'); if (m) setTimeout(() => m.remove(), 0); });
            list.appendChild(a);
          });
        });
      }).catch(() => { got = false; list.textContent = ''; box.open = false; });
    });
    return box;
  }

  function nh3GoalChip(id) {
    const x = nh3GoalOf(id), s = document.createElement('span');
    s.className = 'nh-sb-goal';
    if (!x) {
      const f = nh3FinOf(id);
      if (f === null) return s;
      s.innerHTML = NH3.icon('check_circle') + '<b></b>';
      s.classList.add('nh-sb-fin'); const w = panelT().fnYear.replace('{0}', new Date().getFullYear()) + ':'; s.title = w + ' ' + f;
      s.querySelector('b').innerHTML = '<span></span><span></span>'; s.querySelector('b span').textContent = w; s.querySelector('b').lastChild.textContent = f; // the words may shorten, the number never does
      return s;
    }
    s.innerHTML = (x.n >= x.g ? NH3.icon('military_tech') : nh3Ring(x.n, x.g, 18)) + '<b></b>';
    s.querySelector('b').textContent = x.n + ' / ' + x.g;
    s.classList.toggle('nh-sb-goal-done', x.n >= x.g);
    s.title = panelT().goTitle.replace('{0}', new Date().getFullYear()) + ': ' + nh3GoalSay(x.n, x.g);
    return s;
  }
  // Tell the server when the number of finished books changes (it goes along with the
  // stats every few hours anyway, this is for the days a book gets finished).
  const nh3Fin = { busy: false, tried: 0 };
  function nh3FinSync() {
    if (!NH3.user || !NH3.uid || nhSettings.familyStats !== true || nh3Fin.busy || nh3Fin.tried > 5) return;
    const fin = { y: new Date().getFullYear(), n: nh3GoalCount() }, key = 'nh-fs-fin:' + NH3.uid, sig = fin.y + ':' + fin.n;
    try { if (localStorage.getItem(key) === sig) return; } catch (e) { return; }
    nh3Fin.busy = true;
    nh3Fin.tried++;
    fetch('/_nh/api/stats', { method: 'POST', headers: { Authorization: 'Bearer ' + nhSrToken(), 'Content-Type': 'application/json' }, body: JSON.stringify({ finOnly: 1, fin: fin }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && j.ok && !j.skipped) { localStorage.setItem(key, sig); nh3Fin.tried = 0; } })
      .catch(() => {})
      .then(() => { nh3Fin.busy = false; });
  }
  function nh3GoalSheet() {
    const T = panelT(), year = new Date().getFullYear(), done = nh3GoalCount();
    let goal = parseInt(nhSettings.yearGoal, 10) || 0;
    const m = NH3.modal({ title: T.goTitle.replace('{0}', year), cls: 'nh3-goal' });
    const box = (m.body || (m.querySelector && m.querySelector('.nh3-modal-body')) || document.querySelector('.nh3-goal .nh3-modal-body'));
    box.innerHTML = '<div class="nh3-go-ring"></div><p class="nh3-go-say"></p><div class="nh3-go-step"><button type="button" data-d="-1" aria-label="-">' + NH3.icon('remove') + '</button><input type="number" min="0" max="999" inputmode="numeric"><button type="button" data-d="1" aria-label="+">' + NH3.icon('add') + '</button></div><p class="nh3-go-hint"></p>';
    const inp = box.querySelector('input');
    inp.setAttribute('aria-label', T.goBooks);
    box.querySelector('.nh3-go-hint').textContent = T.goBooks;
    const draw = () => {
      box.querySelector('.nh3-go-ring').innerHTML = nh3Ring(done, goal, 132) + '<b>' + done + '</b>';
      box.querySelector('.nh3-go-say').innerHTML = (goal && done >= goal ? NH3.icon('military_tech') : '') + '<span></span>';
      box.querySelector('.nh3-go-say').lastChild.textContent = nh3GoalSay(done, goal);
      box.querySelector('.nh3-go-say').classList.toggle('nh-goal-done', !!goal && done >= goal);
    };
    const set = (v, keep) => {
      goal = Math.max(0, Math.min(999, parseInt(v, 10) || 0));
      if (!keep) inp.value = goal || '';
      nhSettings.yearGoal = goal; saveSettings(); draw(); nh3Goal();
    };
    box.appendChild(nh3FinList(NH3.uid));
    inp.value = goal || '';
    inp.placeholder = '0';
    inp.addEventListener('input', () => set(inp.value, true));
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('change', () => { inp.value = goal || ''; });
    box.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => set((goal || (b.dataset.d > 0 ? Math.max(done, 11) : 0)) + Number(b.dataset.d))));
    draw();
  }

  // ---- a book page in its cover's colour ----------------------------------------------------------------
  // The strongest colour of the cover becomes the accent on that page only: buttons, stars, progress,
  // links. Greys and near-black covers keep the normal accent. Same cover, same answer: remembered.
  const nh3Cc = { map: {}, id: '' };
  function nh3PickColour(img) {
    const N = 64, cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, N, N);
    const d = cx.getImageData(0, 0, N, N).data, bins = {};
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, c = mx - mn;
      if (c < 0.12 || l < 0.1 || l > 0.94) continue;
      const h = 60 * (mx === r ? ((g - b) / c + 6) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4);
      const k = Math.floor(((h + 10) % 360) / 20), o = bins[k] || (bins[k] = { w: 0, n: 0, sh: {} });
      const w = Math.sqrt(c) * (1 - 0.6 * Math.abs(l - 0.52)); // how much of the cover counts more than how loud it is
      const q = Math.floor(l * 8) * 10 + Math.floor(c * 5), t = o.sh[q] || (o.sh[q] = { w: 0, r: 0, g: 0, b: 0 });
      o.w += w; o.n++;
      t.w += w; t.r += d[i] * w; t.g += d[i + 1] * w; t.b += d[i + 2] * w;
    }
    const top = (m) => Object.keys(m).map((k) => m[k]).sort((x, y) => y.w - x.w)[0];
    const best = top(bins);
    if (!best || best.n < N * N * 0.03) return null;
    const t = top(best.sh); // the shade there is most of, as it is printed: no averaging across shades
    return [t.r / t.w, t.g / t.w, t.b / t.w].map(Math.round);
  }
  const nh3Lum = (c) => { const q = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; };
  function nh3CoverColours() {
    const page = document.querySelector('.page-bg-gradient');
    const r = NH3.route();
    const id = r.name === 'item' && nhSettings.coverColors !== false ? (/\/item\/([^/?#]+)/.exec(location.pathname) || [])[1] : '';
    let st = document.getElementById('nh3-cc');
    if (!id || !page) { if (st) st.remove(); nh3Cc.id = ''; return; }
    if (!(id in nh3Cc.map)) {
      nh3Cc.map[id] = undefined;
      const im = new Image();
      im.onload = () => { try { nh3Cc.map[id] = nh3PickColour(im); } catch (e) { nh3Cc.map[id] = null; } NH3.schedule(); };
      im.onerror = () => { nh3Cc.map[id] = null; };
      im.src = NH3.cover(id, 120);
    }
    const c = nh3Cc.map[id];
    if (!c) { if (st && nh3Cc.id !== id) st.remove(); return; }
    if (st && nh3Cc.id === id) return;
    nh3Cc.id = id;
    // The buttons wear the colour as it is. Only a cover too dark to be seen on the page is lifted,
    // and stars, links and progress lines, being thin, get a lighter one when they need it.
    const lift = (rgb, min) => { let q = rgb, i = 0; while (nh3Lum(q) < min && i++ < 40) q = q.map((x) => Math.round(x + (255 - x) * 0.05)); return q; };
    const btn = lift(c, 0.07), rgb = lift(c, 0.3), bl = nh3Lum(btn);
    const ink = (bl + 0.05) / 0.056 >= 1.05 / (bl + 0.05) ? '#17120c' : '#ffffff';
    const v = rgb.join(', '), hex = 'rgb(' + v + ')';
    if (!st) { st = document.createElement('style'); st.id = 'nh3-cc'; document.head.appendChild(st); }
    st.textContent = '.page-bg-gradient{--nh-amber:' + hex + ';--nh-amber-rgb:' + v + ';--nh3-btn:rgb(' + btn.join(', ') + ');--nh3-btn-ink:' + ink + ';--nh-amber-ink:#17120c;--nh-amber-hover:rgba(' + v + ',.88);--nh-amber-tint:rgba(' + v + ',.12);--nh-amber-shadow:rgba(' + v + ',.3);' +
      '--nh-amber-text:var(--nh-amber);--nh-amber-star:var(--nh-amber);--tc-track-progress:var(--nh-amber);--color-yellow-300:rgba(' + v + ',.88);--color-yellow-400:' + hex + ';--color-yellow-500:' + hex + ';}' +
      ':root.theme-light .page-bg-gradient{--nh-amber-text:color-mix(in srgb, var(--nh-amber) 55%, #000);--nh-amber-star:color-mix(in srgb, var(--nh-amber) 82%, #000);--tc-track-progress:var(--nh-amber-star);}';
  }

  // look of the three
  (function () {
    const st = document.createElement('style');
    st.id = 'nh3-extras';
    const OWN = ':is(#nh-recent-series-row,#nh-rate-finished-row,#nh-mark-finished-row,#nh-up-next-row).bleed-mx';
    st.textContent = [
      // Our own rows sit exactly like ABS's: same title size, same gaps, and the strip
      // of covers runs to the page edges instead of stopping at the indent.
      OWN + '{margin:calc(var(--nh-row-em,16px)*1.5) 0 0;padding-top:calc(var(--nh-row-em,16px)*.25);}',
      OWN + ' > .nh-sa-head{margin:0 0 calc(var(--nh-row-em,16px)*.25);}',
      OWN + ' > .nh-sa-head > .nh-sa-btns{gap:4px;margin-inline-end:calc(16px - var(--nh3-ind,16px));}',
      OWN + ' > :is(.nh-rs-scroll,.nh-rf-scroll){margin-inline:calc(-1*var(--nh3-ind,0px));padding:calc(var(--nh-row-em,16px)*.75) var(--nh3-ind,0px);scroll-padding-inline:var(--nh3-ind,0px);}',
      '@media (min-width:640.02px){' + OWN + ' > .nh-sa-head > h2{font-size:calc(var(--nh-row-em,16px)*1.35);}}',
      // ABS greys out the arrow that cannot move; no disc behind it
      '.mt-6e.bleed-mx > div:first-child button:disabled{background:transparent !important;}',
      '.nh-sb-goal{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:20px;font:600 .8rem/1 var(--nh-sans,system-ui);color:var(--nh-text-2);white-space:nowrap;}',
      '.nh-sb-podium{grid-template-columns:minmax(0,1fr) minmax(0,1.12fr) minmax(0,1fr);}.nh-sb-card,.nh-sb-pod{container:nhsbc/inline-size;}.nh-sb-fin b{display:flex;gap:.3em;min-width:0;}.nh-sb-fin b span:first-child{overflow:hidden;text-overflow:ellipsis;min-width:0;}.nh-sb-fin b span:last-child{flex:none;}@container nhsbc (max-width:190px){.nh-sb-fin b span:first-child{display:none;}}',
      '.nh-sb-goal{max-width:100%;min-width:0;}.nh-sb-goal b{font-weight:600;overflow:hidden;text-overflow:ellipsis;line-height:1.3;}.nh-ug-fin > span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}',
      '.nh-sb-goal-done b,.nh-sb-goal-done .material-symbols,#nh-goal.nh-goal-done > .material-symbols{color:var(--nh-amber-text,var(--nh-amber));}',
      '.nh-sb-goal .material-symbols{font-size:18px;line-height:1;}',
      '#nh-goal{position:relative;}#nh-goal.nh-goal-done > .material-symbols{position:absolute;left:10px;top:50%;width:38px;text-align:center;transform:translateY(-50%);font-size:20px;line-height:1;}',
      '#nh-goal.nh-goal-done small{color:var(--nh-amber-text,var(--nh-amber));}',
      '@media (max-width:640px){#nh-goal.nh-goal-done > .material-symbols{left:50%;top:auto;bottom:-7px;width:18px;height:18px;line-height:18px;transform:translateX(-50%);font-size:13px;border-radius:50%;background:var(--nh-amber);color:#1a1510;}}',
      '.nh3-fin{margin-top:16px;border-top:1px solid var(--nh-hairline-lit);text-align:start;}',
      '.nh3-fin summary{display:flex;align-items:center;gap:8px;padding:12px 2px;cursor:pointer;list-style:none;font-weight:600;font-size:.92rem;}',
      '.nh3-fin summary::-webkit-details-marker{display:none;}',
      '.nh3-fin summary b{color:var(--nh-amber-text,var(--nh-amber));}',
      '.nh3-fin summary .material-symbols{margin-inline-start:auto;transition:transform .15s;}.nh3-fin[open] summary .material-symbols{transform:rotate(180deg);}',
      '.nh3-fin-list{max-height:min(46vh,420px);overflow-y:auto;}',
      '.nh3-fin-row{display:flex;align-items:center;gap:14px;padding:8px 10px;border-radius:10px;color:inherit;text-decoration:none;}',
      '.nh3-fin-row:hover{background:var(--nh-ctl-bg,rgba(255,255,255,.05));}',
      '.nh3-fin-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}.nh3-fin-t span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.92rem;}',
      '.nh3-fin-t small{font-size:.78rem;color:var(--nh-muted);}',
      '.nh3-fin-d{flex:none;font-size:.82rem;color:var(--nh-muted);font-variant-numeric:tabular-nums;}',
      '.nh3-finm .nh3-modal-box{width:min(520px,100%);}.nh3-finm .nh3-fin{margin-top:0;border-top:0;}',
      '.nh-ug-fin{display:inline-flex;align-items:center;gap:6px;max-width:100%;margin:4px 0 2px -6px;padding:3px 8px 3px 6px;border:0;border-radius:8px;background:none;color:var(--nh-text-2);font:inherit;font-size:.82rem;text-align:start;cursor:pointer;}',
      '.nh-ug-fin:hover:not(:disabled){background:var(--nh-ctl-bg,rgba(255,255,255,.06));color:var(--nh-text-1);}.nh-ug-fin:disabled{cursor:default;opacity:.7;}.nh-ug-fin .material-symbols{font-size:16px;line-height:1;}',
      '.nh-us-goal{display:flex;align-items:center;gap:14px;margin:0 0 16px;color:var(--nh-text-1);}',
      '.nh-us-goal i{position:relative;display:flex;font-style:normal;}.nh-us-goal i .material-symbols{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:23px;color:var(--nh-amber-text,var(--nh-amber));}.nh-us-goal div{display:flex;flex-direction:column;gap:3px;}.nh-us-goal b{font-weight:600;font-size:1rem;}.nh-us-goal small{font-size:.85rem;color:var(--nh-muted);}',
      '.nh3-un-card{color:inherit;text-decoration:none;}',
      '.nh3-un-card p{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.nh3-un-card .nh3-un-se,.nh3-un-card .nh3-un-len{font-size:.8rem;line-height:1.4;color:var(--nh-muted);}',
      '.nh3-un-card .nh3-un-se{margin-top:3px;}',
      '.nh3-un-none{display:flex;align-items:center;justify-content:center;text-align:center;padding:12%;font-family:var(--nh-serif);background-color:var(--nh-raised);}',
      '#nh-goal{display:flex;align-items:center;gap:12px;padding:8px 16px 8px 10px;border-radius:14px;border:1px solid transparent;background:none;color:var(--nh-text-1);cursor:pointer;text-align:start;transition:background .15s,border-color .15s;}',
      '#nh-goal:hover{background:var(--nh-ctl-bg,rgba(255,255,255,.05));border-color:var(--nh-hairline-lit);}',
      '#nh-goal svg{flex:none;}',
      '#nh-goal b{display:block;font-family:var(--nh-serif);font-weight:500;font-size:1.05rem;line-height:1.2;font-variant-numeric:tabular-nums;}',
      '#nh-goal small{display:block;font-size:.76rem;color:var(--nh-muted);white-space:nowrap;}',
      '@media (max-width:640px){#nh-goal{padding:4px;gap:0;margin-inline-end:16px;}#nh-goal small{display:none;}#nh-goal{position:relative;}#nh-goal span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;}header.box-shadow-appbar > div.ms-auto > .btn,#nh-mode-btn,#nh-gear-btn{width:34px !important;padding-inline:0 !important;}#nh-goal b{word-spacing:-2px;font-size:.62rem;font-family:var(--nh-sans,system-ui);font-weight:600;}#nh-goal svg{width:42px;height:42px;}}',
      '.nh3-goal .nh3-modal-box{width:min(380px,100%);}',
      '.nh3-goal .nh3-modal-body{text-align:center;}',
      '.nh3-go-ring{position:relative;width:132px;height:132px;margin:6px auto 14px;}',
      '.nh3-go-ring b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--nh-serif);font-size:2.3rem;font-weight:500;}',
      '.nh3-go-say{font-size:.98rem;margin:0 0 18px;display:flex;align-items:center;justify-content:center;gap:6px;}.nh3-go-say.nh-goal-done{color:var(--nh-amber-text,var(--nh-amber));font-weight:600;}.nh3-go-say .material-symbols{font-size:22px;line-height:1;}',
      '.nh3-go-step{display:flex;justify-content:center;align-items:center;gap:10px;}',
      '.nh3-go-step button{width:42px;height:42px;border-radius:12px;border:1px solid var(--nh-hairline-lit);background:var(--nh-ctl-bg,rgba(255,255,255,.05));color:inherit;cursor:pointer;}',
      '.nh3-go-step input{width:92px;height:42px;text-align:center;border-radius:12px;border:1px solid var(--nh-hairline-lit);background:transparent;color:inherit;font-size:1.15rem;-moz-appearance:textfield;}',
      '.nh3-go-step input::-webkit-inner-spin-button{display:none;}',
      '.nh3-go-hint{margin:10px 0 4px;font-size:.8rem;color:var(--nh-muted);}'
    ].join('\n');
    document.head.appendChild(st);
  })();

  // ---- the library filter panel's grid --------------------------------------------------
  // ABS 3's grid pages come from the Next server, so they cannot be fed our list the
  // way ABS 2's shelf could. When a NanoHive sort or filter is on, this grid stands
  // in for ABS's: same card shape (cover box + caption), so the rating badges and
  // progress bars apply as everywhere else. Built in pages of 120 as you scroll.
  function nh3Toolbar() {
    const r = NH3.route();
    if (r.name !== 'items' && r.name !== 'series') return null;
    return document.querySelector('.page-bg-gradient .box-shadow-toolbar');
  }
  function nh3GridHost() {
    const tb = nh3Toolbar();
    return tb ? tb.nextElementSibling : null;
  }
  const nh3Lf = { sig: '', shown: 0, list: null, mode: '', io: null };
  // The chips and the N / M count can be made before ABS draws its dropdowns, and
  // then land at the end of the toolbar (a second line). Keep them just before
  // the Filter & sort button: chips, count, button.
  function nh3LfPark() {
    const pill = document.getElementById('nh-ff-btn');
    const par = pill && pill.parentElement;
    if (!par || !nh3Toolbar()) return;
    const cnt = nh3Toolbar().querySelector('.nh-lf-count');
    const chips = document.getElementById('nh-ff-chips');
    if (cnt && cnt.nextElementSibling !== pill) par.insertBefore(cnt, pill);
    const after = cnt || pill;
    if (chips && chips.nextElementSibling !== after) par.insertBefore(chips, after);
  }
  function nh3LfGridOff() {
    nh3Cls(document.documentElement, 'remove', 'nh3-lf-on');
    const g = document.getElementById('nh3-lf-grid');
    if (g) g.remove();
    nh3Lf.sig = ''; nh3Lf.list = null; nh3Lf.shown = 0;
    if (nh3Lf.io) { try { nh3Lf.io.disconnect(); } catch (e) {} nh3Lf.io = null; }
  }
  function nh3LfCard(e, mode, lib) {
    const a = document.createElement('a');
    a.className = 'nh3-lf-card';
    let id, title, sub, coverId, url, prog = 0;
    if (mode === 'series') {
      const books = e.books || [];
      id = e.id; title = e.name || ''; const cb = books.find((b) => b && b.media && b.media.coverPath) || books[0]; coverId = cb && (cb.id || cb.libraryItemId); if (cb && cb.media && !cb.media.coverPath) coverId = null;
      sub = books.length + ' ' + NH3.word(books.length, [(NH3.strings().lfBook || 'book'), (NH3.strings().lfBooks || 'books')]);
      url = '/library/' + lib + '/series/' + id;
    } else {
      const md = (e.media && e.media.metadata) || {};
      id = e.id; title = md.title || ''; sub = md.authorName || ''; coverId = e.media && e.media.coverPath ? id : null;
      url = '/library/' + lib + '/item/' + id;
      const p = NH3.progressFor(id);
      if (p) prog = p.isFinished ? 1 : Math.max(0, Math.min(1, p.progress || 0));
    }
    a.href = NH3.base + url;
    a.dataset.id = id || '';
    a.innerHTML = '<div class="nh3-lf-cover box-shadow-book">' +
      (coverId ? '<img loading="lazy" alt="" src="' + NH3.base + '/api/items/' + encodeURIComponent(coverId) + '/cover?width=400">' : '<div class="nh3-lf-ph"><span></span></div>') +
      (prog > 0 ? '<div class="nh3-lf-prog' + (prog >= 1 ? ' nh3-lf-done' : '') + '" style="width:' + (prog * 100).toFixed(1) + '%"></div>' : '') +
      (mode !== 'series' && e.media && (e.media.numTracks || e.media.duration) ? '<button type="button" class="nh3-lf-play" aria-label="Play">' + NH3.icon('play_arrow', 'fill') + '</button>' : '') +
      '</div><div class="nh3-lf-cap mt-2"><p class="nh3-lf-t text-start"></p><p class="nh3-lf-a truncate"></p></div>';
    a.querySelector('.nh3-lf-t').textContent = title;
    const ph = a.querySelector('.nh3-lf-ph span');
    if (ph) ph.textContent = title;
    const im = a.querySelector('.nh3-lf-cover img');
    if (im) im.addEventListener('error', () => { const d = document.createElement('div'); d.className = 'nh3-lf-ph'; d.innerHTML = '<span></span>'; d.firstChild.textContent = title; im.replaceWith(d); }, { once: true });
    a.querySelector('.nh3-lf-t').title = title;
    a.querySelector('.nh3-lf-a').textContent = sub;
    a.addEventListener('click', (ev) => {
      const play = ev.target.closest && ev.target.closest('.nh3-lf-play');
      if (play) { ev.preventDefault(); ev.stopPropagation(); NH3.play(id); return; }
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button > 0) return;
      ev.preventDefault();
      NH3.go(url);
    });
    return a;
  }
  function nh3LfMore() {
    const g = document.getElementById('nh3-lf-grid');
    if (!g || !nh3Lf.list) return;
    const inner = g.querySelector('.nh3-lf-cards');
    const lib = NH3.libId();
    const end = Math.min(nh3Lf.list.length, nh3Lf.shown + 120);
    const frag = document.createDocumentFragment();
    for (let i = nh3Lf.shown; i < end; i++) frag.appendChild(nh3LfCard(nh3Lf.list[i], nh3Lf.mode, lib));
    inner.appendChild(frag);
    nh3Lf.shown = end;
    const more = g.querySelector('.nh3-lf-sentinel');
    if (more) more.style.display = nh3Lf.shown < nh3Lf.list.length ? '' : 'none';
  }
  function nh3LfGrid(list, mode) {
    const host = nh3GridHost();
    if (!host || !list) return;
    // card width: what ABS's own grid uses at the current size setting
    if (!document.documentElement.classList.contains('nh3-lf-on')) {
      const nat = host.querySelector('.box-shadow-book');
      const w = nat && nat.getBoundingClientRect().width;
      if (w > 40) {
        document.documentElement.style.setProperty('--nh3-lf-cw', Math.round(w) + 'px');
        document.documentElement.style.setProperty('--nh3-lf-fs', getComputedStyle(nat).fontSize); // words the size of ABS's
      }
    }
    nh3Cls(document.documentElement, 'add', 'nh3-lf-on');
    let g = document.getElementById('nh3-lf-grid');
    const sig = mode + '|' + list.length + '|' + list.slice(0, 50).map((x) => x.id).join(',') + '|' + (list.length ? list[list.length - 1].id : '');
    if (g && g.parentElement === host && nh3Lf.sig === sig) return;
    if (!g) {
      g = document.createElement('div');
      g.id = 'nh3-lf-grid';
      g.innerHTML = '<div class="nh3-lf-cards"></div><div class="nh3-lf-sentinel"></div>';
    }
    if (g.parentElement !== host) host.insertBefore(g, host.firstChild);
    g.querySelector('.nh3-lf-cards').textContent = '';
    nh3Lf.sig = sig; nh3Lf.list = list; nh3Lf.mode = mode; nh3Lf.shown = 0;
    host.scrollTop = 0;
    nh3LfMore();
    if (nh3Lf.io) { try { nh3Lf.io.disconnect(); } catch (e) {} }
    try {
      nh3Lf.io = new IntersectionObserver((ents) => { if (ents.some((x) => x.isIntersecting)) nh3LfMore(); }, { root: host, rootMargin: '600px' });
      nh3Lf.io.observe(g.querySelector('.nh3-lf-sentinel'));
    } catch (e) {}
  }

  // The books of one series, minified list rows (title, authors, series, description,
  // duration), cached per series for 2 minutes
  const nh3Ser = { key: '', at: 0, rows: null, busy: false };
  function nh3SeriesEnts(libId, sid) {
    if (!libId || !sid) return null;
    const key = libId + '/' + sid;
    if (nh3Ser.key === key && nh3Ser.rows && Date.now() - nh3Ser.at < 120000) return nh3Ser.rows;
    if (nh3Ser.key !== key) { nh3Ser.key = key; nh3Ser.rows = null; }
    if (!nh3Ser.busy) {
      nh3Ser.busy = true;
      let b64 = '';
      try { b64 = btoa(sid).replace(/=/g, ''); } catch (e) {}
      NH3.json('/api/libraries/' + libId + '/items?filter=series.' + encodeURIComponent(b64) + '&limit=500&collapseseries=0')
        .then((j) => { if (nh3Ser.key === key) { nh3Ser.rows = ((j && j.results) || []).filter(Boolean); nh3Ser.at = Date.now(); } })
        .catch(() => {})
        .then(() => { nh3Ser.busy = false; NH3.schedule(); });
    }
    return nh3Ser.rows;
  }

  // ---- series cards: our uploaded cover + the finished / in progress badge ---------------
  // ABS 3 keeps its test ids, so a series card is [cy-id="seriesCard"] and its React
  // props carry the series. The cover box is the card's first child.
  function nh3SeriesCards() {
    const cards = document.querySelectorAll('[cy-id="seriesCard"]');
    const badges = nhSettings.seriesProgressBadge !== false;
    const libId = NH3.libId();
    if (cards.length) { nhScFetch(); if (badges && libId) nhSpEnsureMap(libId); }
    cards.forEach((card) => {
      const area = card.firstElementChild;
      if (!area) return;
      const p = NH3.propsUp(card, (q) => q.series && q.series.id, 6);
      const sid = p ? p.series.id : '';
      if (!sid) return;
      // custom cover, as the front cover of ABS's fanned stack
      const url = nhSc.map ? nhScUrl(sid) : null;
      let tile = area.querySelector(':scope > .nh-sc-tile');
      if (url) {
        card.classList.add('nh-has-custom');
        if (!tile) { tile = document.createElement('div'); tile.className = 'nh-sc-tile'; area.appendChild(tile); }
        if (tile.dataset.nhBg !== url) { tile.style.backgroundImage = 'url("' + url + '")'; tile.dataset.nhBg = url; }
      } else {
        card.classList.remove('nh-has-custom');
        if (tile) tile.remove();
      }
      // finished / started badge
      if (!badges) { const o = area.querySelector(':scope > .nh-sp'); if (o) o.remove(); return; }
      const ids = nhSpIdsFor(libId, sid);
      if (!ids) { const o = area.querySelector(':scope > .nh-sp'); if (o) o.remove(); return; }
      const st = nhSpState(ids);
      nhSpPaint(area, st, sid + ':' + (st ? st.state + st.done + '/' + st.n : 'none'));
    });
    // "Collapse series" in the library makes book cards that stand for a whole series
    if (!badges || NH3.route().name !== 'items') return;
    document.querySelectorAll('.page-bg-gradient ' + NH_CARD_SEL).forEach((card) => {
      const area = card.querySelector(':scope > .box-shadow-book');
      if (!area) return;
      const li = NH3.itemOf(card);
      const cs = li && li.collapsedSeries;
      if (!cs) { const o = area.querySelector(':scope > .nh-sp'); if (o) o.remove(); return; }
      const ids = (cs.libraryItemIds || []).filter(Boolean);
      if (!ids.length) return;
      const st = nhSpState(ids);
      nhSpPaint(area, st, (cs.id || cs.name || '') + ':' + (st ? st.state + st.done + '/' + st.n : 'none'));
    });
  }

  // ---- narrators page: v2's card grid (A9) on ABS 3 ---------------------------------------
  // The same cards as ABS 2: a cover collage from the narrator's books, the name and the
  // book count, a click opens the library filtered to that narrator. ABS 3 draws a table
  // in its own scroller; our grid goes into that scroller and CSS hides the table
  // (pages.js), so ABS's page stays untouched underneath.
  const nhNr = { libId: null, list: null, fetching: false, byName: null, itemsFetching: false, sig: '', q: '', sort: 'books', tints: {}, qTimer: null };

  // average colour of the first cover, a soft tint for the card
  function nhNrTint(name, img, card) {
    const cached = nhNr.tints[name];
    if (cached) { card.style.background = cached; return; }
    try {
      const cv = document.createElement('canvas');
      cv.width = 4; cv.height = 4;
      const ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0, 4, 4);
      const d = ctx.getImageData(0, 0, 4, 4).data;
      let r = 0, g = 0, bl = 0;
      for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; bl += d[k + 2]; }
      const n2 = d.length / 4;
      r = Math.round(r / n2); g = Math.round(g / n2); bl = Math.round(bl / n2);
      const bg = 'linear-gradient(160deg, rgba(' + r + ',' + g + ',' + bl + ',0.26) 0%, rgba(' + r + ',' + g + ',' + bl + ',0.07) 70%)';
      nhNr.tints[name] = bg;
      card.style.background = bg;
    } catch (e) {}
  }

  // ---- authors page toolbar (v2 A9 companion) on ABS 3 -----------------------------------
  // v2: our count, a name filter and (admins) "Tidy authors". v2's filter fed ABS 2's own
  // author shelf; ABS 3's grid comes from the server, so while a filter is typed our
  // grid of the same author tiles (ABS's own markup and classes, so pages.js styles
  // them like the real ones) stands in for it.
  const nhAuF = { libId: null, list: null, fetching: false, q: '', qTimer: null, sig: '', cell: null };

  // Admin tool: authors left behind with no books. Always lists them and asks
  // first, this deletes records in ABS, so it must never be one careless click.
  function nhAuthorTidy(libId) {
    const T = nhGsT();
    const tok = nhSrToken();
    if (!tok || !libId) return;
    const old = document.getElementById('nh-ae-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-ae-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const ttl = document.createElement('span'); ttl.textContent = T.aeTitle || PANEL_T.en.aeTitle;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×';
    x.addEventListener('click', close);
    head.appendChild(ttl); head.appendChild(x); box.appendChild(head);
    const body = document.createElement('div'); body.className = 'nh-ae-body';
    body.textContent = '…';
    box.appendChild(body);
    overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);

    fetch('/api/libraries/' + libId + '/authors', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const all = (j && (j.authors || j.results)) || [];
        const empty = all.filter((a) => a && a.numBooks === 0);
        body.textContent = '';
        if (!empty.length) {
          const p = document.createElement('p'); p.className = 'nh-sb-empty';
          p.textContent = T.aeNone || PANEL_T.en.aeNone;
          body.appendChild(p);
          return;
        }
        const list = document.createElement('div'); list.className = 'nh-ae-list';
        empty.forEach((a) => {
          const row = document.createElement('div'); row.className = 'nh-ae-row';
          row.textContent = a.name || a.id;
          list.appendChild(row);
        });
        body.appendChild(list);
        const acts = document.createElement('div'); acts.className = 'nh-rt-actions';
        const go = document.createElement('button'); go.type = 'button'; go.className = 'nh-rt-btn';
        go.textContent = (T.aeRemove || PANEL_T.en.aeRemove) + ' (' + empty.length + ')';
        const status = document.createElement('span'); status.className = 'nh-rt-status';
        go.addEventListener('click', () => {
          go.disabled = true;
          status.textContent = T.aeWorking || PANEL_T.en.aeWorking;
          let done = 0;
          Promise.all(empty.map((a) => fetch('/api/authors/' + a.id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
            .then((r) => { if (r.ok) done++; }).catch(() => {})))
            .then(() => {
              status.textContent = (T.aeDone || PANEL_T.en.aeDone) + ' ' + done + '/' + empty.length;
              nhAuF.list = null;              // the cached author list is stale now
              setTimeout(() => { close(); try { location.reload(); } catch (e) {} }, 900);
            });
        });
        acts.appendChild(go); acts.appendChild(status);
        body.appendChild(acts);
      })
      .catch(() => { body.textContent = '✗'; });
  }

  function nhAuTile(a, libId, T) {
    const cell = nhAuF.cell;
    const wrap = document.createElement('div');
    const card = document.createElement('a');
    card.setAttribute('cy-id', 'authorCard');
    card.className = 'relative z-30 rounded-xs cursor-pointer block';
    card.href = getBaseNH() + '/library/' + libId + '/authors/' + a.id;
    card.style.width = cell.w + 'px';
    card.style.height = cell.h + 'px';
    card.addEventListener('click', (e) => { e.preventDefault(); NH3.go('/library/' + libId + '/authors/' + a.id); });
    const box = document.createElement('div');
    box.className = 'bg-primary box-shadow-book relative inset-s-0 top-0 z-10 w-full overflow-hidden rounded-sm';
    box.style.height = cell.h + 'px';
    const inner = document.createElement('div');
    inner.className = 'absolute inset-s-0 top-0 z-10 h-full w-full overflow-hidden rounded-sm';
    if (a.imagePath) {
      const pic = document.createElement('div');
      pic.className = 'bg-primary relative h-full w-full overflow-hidden rounded-md';
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.className = 'absolute inset-s-0 top-0 h-full w-full object-cover';
      img.src = getBaseNH() + '/api/authors/' + a.id + '/image?ts=' + (a.updatedAt || '');
      pic.appendChild(img);
      inner.appendChild(pic);
    } else {
      const pic = document.createElement('div');
      pic.className = 'bg-primary h-full w-full overflow-hidden rounded-lg';
      pic.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
      inner.appendChild(pic);
    }
    const txt = document.createElement('div');
    txt.setAttribute('cy-id', 'textInline');
    txt.className = 'absolute inset-s-0 bottom-0 z-10 w-full bg-black/75 px-2 py-1';
    const nm = document.createElement('p'); nm.className = 'truncate text-center text-[0.75em] font-semibold text-white'; nm.textContent = a.name || '';
    const n = typeof a.numBooks === 'number' ? a.numBooks : 0;
    const ct = document.createElement('p'); ct.className = 'text-center text-[0.65em] text-gray-200'; ct.textContent = n + ' ' + nhWordForm(n, T.colBookForms || PANEL_T.en.colBookForms);
    txt.appendChild(nm); txt.appendChild(ct);
    inner.appendChild(txt);
    box.appendChild(inner);
    card.appendChild(box);
    wrap.appendChild(card);
    return wrap;
  }

  function nhAuthorsBar() {
    const route = NH3.route();
    const page = document.querySelector('.page-bg-gradient');
    const tb = page && page.querySelector(':scope > [cy-id="library-toolbar"] > div');
    const scroller = page && page.querySelector(':scope > [cy-id="library-toolbar"] + div');
    if (route.name !== 'authors' || !tb || !scroller) {
      if (nhAuF.libId) {
        document.querySelectorAll('#nh-au-bar, .nh-au-count, #nh3-au-grid').forEach((el) => el.remove());
        nhAuF.libId = null; nhAuF.list = null; nhAuF.q = ''; nhAuF.sig = '';
      }
      return;
    }
    const libId = route.libId;
    if (nhAuF.libId !== libId) { nhAuF.libId = libId; nhAuF.list = null; nhAuF.fetching = false; nhAuF.q = ''; nhAuF.sig = ''; }
    const T = nhGsT();
    if (!tb.querySelector(':scope > #nh-au-bar')) {
      tb.querySelectorAll(':scope > .nh-au-count').forEach((el) => el.remove());
      const cnt = document.createElement('p');
      cnt.className = 'nh-au-count';
      tb.insertBefore(cnt, tb.firstChild);
      const bar = document.createElement('div');
      bar.id = 'nh-au-bar';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'nh-nr-search';
      inp.placeholder = T.auSearch || PANEL_T.en.auSearch;
      inp.value = nhAuF.q;
      inp.addEventListener('input', () => {
        clearTimeout(nhAuF.qTimer);
        nhAuF.qTimer = setTimeout(() => { nhAuF.q = inp.value.trim().toLowerCase(); NH3.schedule(); }, 150);
      });
      bar.appendChild(inp);
      // ABS keeps an author record after its last book goes, admins can clear those
      if (isUserAdmin()) {
        const tidy = document.createElement('button');
        tidy.type = 'button';
        tidy.className = 'nh-au-tidy';
        tidy.textContent = T.aeBtn || PANEL_T.en.aeBtn;
        tidy.addEventListener('click', () => nhAuthorTidy(libId));
        bar.appendChild(tidy);
      }
      tb.appendChild(bar);
    }
    if (!nhAuF.list && !nhAuF.fetching && nhLfMayTry('au|' + libId)) {
      nhAuF.fetching = true;
      NH3.json('/api/libraries/' + libId + '/authors')
        .then((j) => {
          nhAuF.fetching = false;
          if (!j || !Array.isArray(j.authors)) { nhLfFailed('au|' + libId); return; }
          if (nhAuF.libId === libId) { nhAuF.list = j.authors; NH3.schedule(); }
        })
        .catch(() => { nhAuF.fetching = false; nhLfFailed('au|' + libId); });
    }
    // the size and spacing ABS gives its cards, our grid copies them
    const cards = scroller.querySelectorAll('[cy-id="authorCard"]:not(#nh3-au-grid *)');
    if (cards.length > 1) {
      const r0 = cards[0].getBoundingClientRect(), r1 = cards[1].getBoundingClientRect();
      const sr = scroller.getBoundingClientRect();
      if (r0.width > 0) {
        nhAuF.cell = {
          w: r0.width, h: r0.height,
          gap: Math.max(8, Math.round(r1.left - r0.right)),
          left: Math.max(0, Math.round(r0.left - sr.left)),
          fs: getComputedStyle(cards[0]).fontSize
        };
      }
    }
    const cntEl = tb.querySelector(':scope > .nh-au-count');
    const forms = T.auForms || PANEL_T.en.auForms;
    const total = nhAuF.list ? nhAuF.list.length : null;
    let grid = document.getElementById('nh3-au-grid');
    if (!nhAuF.q || !nhAuF.list || !nhAuF.cell) {
      if (grid) grid.remove();
      nhAuF.sig = '';
      if (cntEl && total != null) { const w = total + ' ' + nhWordForm(total, forms); if (cntEl.textContent !== w) cntEl.textContent = w; }
      return;
    }
    const q = nhAuF.q;
    const view = nhAuF.list.filter((a) => String(a.name || '').toLowerCase().indexOf(q) !== -1);
    // in ABS's own order (its sort menu on this page)
    let by = 'name', desc = false;
    try { const us = window.$nuxt.$store.state.user.settings; by = us.authorSortBy || 'name'; desc = !!us.authorSortDesc; } catch (e) {}
    const key = (x) => by === 'numBooks' ? (x.numBooks || 0) : by === 'addedAt' ? (x.addedAt || 0) : by === 'updatedAt' ? (x.updatedAt || 0) : String((by === 'lastFirst' ? x.lastFirst : x.name) || x.name || '').toLowerCase();
    view.sort((x, y) => { const kx = key(x), ky = key(y); const c = typeof kx === 'number' ? kx - ky : kx.localeCompare(ky); return desc ? -c : c; });
    if (cntEl) { const w = view.length + ' / ' + total + ' ' + nhWordForm(total, forms); if (cntEl.textContent !== w) cntEl.textContent = w; }
    const sig = q + '|' + by + desc + '|' + view.map((a) => a.id).join(',') + '|' + nhAuF.cell.w;
    if (grid && nhAuF.sig === sig && grid.parentElement === scroller) return;
    nhAuF.sig = sig;
    if (!grid) { grid = document.createElement('div'); grid.id = 'nh3-au-grid'; }
    if (grid.parentElement !== scroller) scroller.appendChild(grid);
    grid.style.fontSize = nhAuF.cell.fs;
    grid.style.columnGap = nhAuF.cell.gap + 'px';
    grid.style.paddingLeft = nhAuF.cell.left + 'px';
    grid.style.paddingRight = nhAuF.cell.left + 'px';
    grid.textContent = '';
    if (!view.length) {
      const e = document.createElement('p'); e.className = 'nh3-au-none'; e.textContent = T.gsNoResults || PANEL_T.en.gsNoResults;
      grid.appendChild(e);
      return;
    }
    view.forEach((a) => grid.appendChild(nhAuTile(a, libId, T)));
  }

  // ---- Settings > Users: v2's card grid (A-users) on ABS 3 ---------------------------------
  // ABS 3 kept ABS 2's table (same columns, same ligature buttons), so v2's code reads it
  // unchanged; the cards sit after the table and pages.js hides the table and widens the card.
  const NH3_SCARD = '.page-wrapper .page-bg-gradient div.max-w-4xl > div.bg-bg.rounded-md.border';
  const nhUav = { list: null, fetching: false, tries: 0, stats: {}, statTried: {}, sig: '' };

  // One file picker for every entry point (card, table row, edit modal).
  function nhAvatarPick(uid, onDone) {
    const fi = document.createElement('input');
    fi.type = 'file'; fi.accept = 'image/*'; fi.style.display = 'none';
    document.body.appendChild(fi);
    fi.addEventListener('change', () => {
      const f = fi.files && fi.files[0];
      fi.remove();
      if (!f) { onDone(false); return; }
      nhAvatarSave(f, uid, (ok) => onDone(ok));
    });
    fi.click();
  }

  function nhUsersRows() {
    return Array.from(document.querySelectorAll(NH3_SCARD + ' tr.cursor-pointer'));
  }
  function nhUsersRowFor(username) {
    return nhUsersRows().find((tr) => {
      const p = tr.querySelector('td p.truncate');
      return p && p.textContent.trim() === username;
    }) || null;
  }
  // ABS's row actions are icon buttons whose text is the ligature name.
  function nhUsersRowBtn(tr, name) {
    return Array.from(tr.querySelectorAll('button')).find((b) => b.textContent.trim() === name) || null;
  }

  // Listening totals per user (admin endpoint, same shape as /api/me).
  function nhUsersFetchStats(uid, tok) {
    if (!tok || nhUav.statTried[uid]) return;
    nhUav.statTried[uid] = true;
    nhSharedGet('/api/users/' + uid + '/listening-stats', tok)
      .then((st) => { if (st) { nhUav.stats[uid] = st; nhUav.sig = ''; } })
      .catch(() => {});
    nhSharedGet('/api/users/' + uid, tok)
      .then((u) => {
        if (!u || !Array.isArray(u.mediaProgress)) return;
        nhUav.fin = nhUav.fin || {};
        nhUav.fin[uid] = { n: nh3GoalCount(u.mediaProgress), all: u.mediaProgress.filter((x) => x && x.isFinished && !x.episodeId).length };
        nhSb.fins = nhSb.fins || {};
        nhSb.fins[uid] = { y: new Date().getFullYear(), n: nhUav.fin[uid].n };
        nhUav.sig = '';
        NH3.schedule();
      })
      .catch(() => {});
  }

  function nhUsersPage() {
    const rt = NH3.route();
    const onUsers = rt.name === 'settings' && /^users\/?$/.test(rt.sub || '');
    if (!onUsers) {
      // The grid is ours, but .configContent is Vue's and is REUSED across every
      // /config/* page, only ever remove our own node.
      if (document.body.classList.contains('nh-users-grid')) {
        nh3Cls(document.body, 'remove', 'nh-users-grid');
        const g = document.getElementById('nh-ug-grid'); if (g) g.remove();
        const gb = document.getElementById('nh-ug-bar'); if (gb) gb.remove();
        nhUav.sig = '';
      }
      return;
    }
    if (!isUserAdmin()) return;
    if (nhSettings.usersCards === false) { const g0 = document.getElementById('nh-ug-grid'); if (g0) { g0.remove(); const b0 = document.getElementById('nh-ug-bar'); if (b0) b0.remove(); nhUav.sig = ''; } return; }
    nhScFetch(); // avatars map
    const tok = nhSrToken();
    if (!nhUav.list && !nhUav.fetching && tok && nhUav.tries < 5) {
      nhUav.fetching = true; nhUav.tries++;
      fetch('/api/users', { headers: { Authorization: 'Bearer ' + tok } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          nhUav.fetching = false;
          const us = (j && (j.users || j)) || [];
          nhUav.list = {};
          us.forEach((u) => { nhUav.list[u.username] = u.id; });
          nhUav.sig = '';
        })
        .catch(() => { nhUav.fetching = false; });
    }
    // Photos are a bonus: if the avatars endpoint is unavailable the grid still
    // renders, just with initials.
    if (!nhUav.list) return;
    const avatars = nhSc.avatars || {};

    const rows = nhUsersRows();
    if (!rows.length) return;
    const table = document.querySelector(NH3_SCARD + ' table');
    if (!table || !table.parentElement) return;

    // Read everything off the native row so ABS keeps owning the formatting
    // (relative dates, account type, current activity) and our card stays a
    // presentation layer.
    const people = rows.map((tr) => {
      const nameP = tr.querySelector('td p.truncate');
      const name = nameP ? nameP.textContent.trim() : '';
      const tds = Array.from(tr.children);
      const cellText = (i) => (tds[i] ? tds[i].textContent.trim().replace(/\s+/g, ' ') : '');
      return {
        name: name,
        uid: nhUav.list[name] || null,
        type: cellText(1),
        // ABS 3 puts 'Listening: ...' and the device in two spans with no space between
        activity: (tds[2] && Array.from(tds[2].querySelectorAll('span')).map((x) => x.textContent.trim()).filter(Boolean).join(' · ')) || cellText(2),
        seen: cellText(3),
        created: cellText(4),
        online: !!tr.querySelector('td .text-success'), // ABS marks a connected user with a text-success dot
      };
    }).filter((p) => p.name);
    if (!people.length) return;

    people.forEach((p) => { if (p.uid) nhUsersFetchStats(p.uid, tok); });

    const T = nhGsT();
    const sort = nhSettings.usersSort || 'time';
    const secsOf = (p) => (p.uid && nhUav.stats[p.uid] ? (nhUav.stats[p.uid].totalTime || 0) : -1);
    const collator = (function () {
      try { return new Intl.Collator(getUserLanguage(), { sensitivity: 'base' }); } catch (e) { return null; }
    })();
    const byName = (a, b) => (collator ? collator.compare(a.name, b.name) : a.name.localeCompare(b.name));
    people.sort(sort === 'name' ? byName : (a, b) => (secsOf(b) - secsOf(a)) || byName(a, b));

    const sig = sort + '#' + people.map((p) => [p.name, p.type, p.seen, p.activity,
      (p.uid && avatars[p.uid]) || '', (p.uid && nhUav.stats[p.uid] ? Math.round(nhUav.stats[p.uid].totalTime || 0) : '-')].join('~')).join('|') + '#' + (nhSc.ts || 0);
    nh3Cls(document.body, 'add', 'nh-users-grid');
    let bar = document.getElementById('nh-ug-bar');
    let grid = document.getElementById('nh-ug-grid');
    if (grid && grid.isConnected && nhUav.sig === sig) return;
    nhUav.sig = sig;
    if (!bar) { bar = document.createElement('div'); bar.id = 'nh-ug-bar'; }
    if (!grid) { grid = document.createElement('div'); grid.id = 'nh-ug-grid'; }
    if (bar.previousElementSibling !== table || bar.parentElement !== table.parentElement) {
      table.parentElement.insertBefore(bar, table.nextSibling);
    }
    if (grid.previousElementSibling !== bar || grid.parentElement !== table.parentElement) {
      table.parentElement.insertBefore(grid, bar.nextSibling);
    }
    bar.textContent = '';
    grid.textContent = '';

    // Sort control, the choice sticks per browser, like the other panel settings.
    const toggle = document.createElement('div'); toggle.className = 'nh-ug-sort';
    [['time', T.ugSortTime || PANEL_T.en.ugSortTime], ['name', T.ugSortName || PANEL_T.en.ugSortName]].forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nh-ug-spill' + (sort === o[0] ? ' nh-on' : '');
      b.textContent = o[1];
      b.addEventListener('click', () => {
        if ((nhSettings.usersSort || 'time') === o[0]) return;
        nhSettings.usersSort = o[0];
        saveSettings();
        nhUav.sig = '';
        nhUsersPage();
      });
      toggle.appendChild(b);
    });
    bar.appendChild(toggle);

    people.forEach((p) => {
      const cardEl = document.createElement('div');
      cardEl.className = 'nh-ug-card';
      cardEl.tabIndex = 0;
      cardEl.addEventListener('click', () => {
        const tr = nhUsersRowFor(p.name); // resolve late: Vue re-renders rows
        if (tr) tr.click();
      });
      cardEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') cardEl.click(); });

      const avWrap = document.createElement('div'); avWrap.className = 'nh-ug-avwrap';
      const av = document.createElement('button');
      av.type = 'button';
      av.className = 'nh-ug-av' + (p.uid && avatars[p.uid] ? ' nh-has' : '');
      av.textContent = (p.name || '?').charAt(0).toUpperCase();
      av.title = (p.uid && avatars[p.uid]) ? (T.ugChange || PANEL_T.en.ugChange) : (T.ugAdd || PANEL_T.en.ugAdd);
      if (p.uid) nhAvatarInto(av, p.uid);
      av.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!p.uid) return;
        av.classList.add('nh-busy');
        nhAvatarPick(p.uid, () => { av.classList.remove('nh-busy'); nhUav.sig = ''; nhUsersPage(); });
      });
      const cam = document.createElement('span'); cam.className = 'nh-ug-cam material-symbols'; cam.textContent = 'photo_camera';
      av.appendChild(cam);
      avWrap.appendChild(av);
      if (p.online) { const dot = document.createElement('span'); dot.className = 'nh-ug-online'; avWrap.appendChild(dot); }
      if (p.uid && avatars[p.uid]) {
        const rm = document.createElement('button');
        rm.type = 'button'; rm.className = 'nh-ug-rm'; rm.textContent = '×';
        rm.title = T.avRemove || PANEL_T.en.avRemove;
        rm.addEventListener('click', (e) => {
          e.stopPropagation();
          nhAvatarClear(p.uid, () => { nhUav.sig = ''; nhUsersPage(); });
        });
        avWrap.appendChild(rm);
      }
      cardEl.appendChild(avWrap);

      const main = document.createElement('div'); main.className = 'nh-ug-main';
      const nameRow = document.createElement('div'); nameRow.className = 'nh-ug-namerow';
      const nm = document.createElement('span'); nm.className = 'nh-ug-name'; nm.textContent = p.name;
      nameRow.appendChild(nm);
      if (p.type) { const ty = document.createElement('span'); ty.className = 'nh-ug-type t-' + p.type.toLowerCase(); ty.textContent = p.type; nameRow.appendChild(ty); }
      main.appendChild(nameRow);

      const st = p.uid ? nhUav.stats[p.uid] : null;
      const secs = st ? (st.totalTime || 0) : 0;
      const timeRow = document.createElement('div'); timeRow.className = 'nh-ug-timerow';
      const big = document.createElement('span'); big.className = 'nh-ug-time';
      big.textContent = st ? nhSbFmt(secs) : '·';
      timeRow.appendChild(big);
      const lab = document.createElement('span'); lab.className = 'nh-ug-tlab';
      lab.textContent = (T.ugListened || PANEL_T.en.ugListened) + (st && nhSbSub(secs) ? ' · ' + nhSbSub(secs) : '');
      timeRow.appendChild(lab);
      main.appendChild(timeRow);

      const fin = p.uid && nhUav.fin ? nhUav.fin[p.uid] : null;
      const fb = document.createElement('button'); fb.type = 'button'; fb.className = 'nh-ug-fin';
      fb.innerHTML = NH3.icon('check_circle') + '<span></span>';
      fb.lastChild.textContent = panelT().fnYear.replace('{0}', new Date().getFullYear()) + ': ' + (fin ? fin.n : '\u00b7') + (fin && fin.all > fin.n ? ' \u00b7 ' + (T.sbAll || PANEL_T.en.sbAll) + ': ' + fin.all : '');
      fb.disabled = !fin || !fin.n;
      fb.addEventListener('click', (e) => { e.stopPropagation(); const l = nh3FinList(p.uid); l.open = true; NH3.modal({ title: p.name, body: l, cls: 'nh3-finm' }); });
      fb.addEventListener('keydown', (e) => e.stopPropagation());
      main.appendChild(fb);
      const meta = document.createElement('div'); meta.className = 'nh-ug-meta';
      meta.textContent = (T.ugSeen || PANEL_T.en.ugSeen) + ': ' + (p.seen || (T.ugNever || PANEL_T.en.ugNever));
      main.appendChild(meta);
      if (p.activity) { const ac = document.createElement('div'); ac.className = 'nh-ug-act'; ac.textContent = p.activity; main.appendChild(ac); }
      cardEl.appendChild(main);

      const acts = document.createElement('div'); acts.className = 'nh-ug-acts';
      [['edit', T.ugEdit || PANEL_T.en.ugEdit], ['delete', T.ugDelete || PANEL_T.en.ugDelete]].forEach((a) => {
        const tr0 = nhUsersRowFor(p.name);
        if (!tr0 || !nhUsersRowBtn(tr0, a[0])) return; // root has no delete
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'nh-ug-act-btn' + (a[0] === 'delete' ? ' nh-del' : '');
        b.title = a[1];
        const ic = document.createElement('span'); ic.className = 'material-symbols'; ic.textContent = a[0];
        b.appendChild(ic);
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const tr = nhUsersRowFor(p.name);
          const nb = tr && nhUsersRowBtn(tr, a[0]);
          if (nb) nb.click();
        });
        acts.appendChild(b);
      });
      cardEl.appendChild(acts);
      grid.appendChild(cardEl);
    });
  }

  // ---- "Update Account" modal: a profile-picture control next to the fields ----
  // ABS's modal is a generic shell, so the user is identified by the username
  // input's value (survives Vue re-renders; the Add-User modal has none yet, and
  // we simply don't inject there, there is no account to attach a photo to).
  // Goodreads line in ABS's Edit details window (#34): admins fix matches book
  // after book with the Next arrow. The window is the .modal named edit-book;
  // its owner component knows the item id. book-details.js paints the line.
  function nhEditModalGoodreads() {
    if (typeof window.__nhCmMount !== 'function' || nhSettings.communityRatings === false) return;
    // ABS 3's Edit details window has no Tools tab (Details, Cover, Chapters, Match):
    // the card goes on Match, under the search form, the place a wrong Goodreads
    // match gets fixed too. The active tab carries ABS's accent marker.
    const navs = document.querySelectorAll('.modal [cy-id="modal-panel"] nav[aria-label]');
    let live = null;
    navs.forEach((nav) => {
      const tab = Array.from(nav.querySelectorAll(':scope > button')).find((b) => b.querySelector('div.bg-yellow-400'));
      const isMatch = tab && /travel_explore/.test(tab.textContent);
      const body = nav.nextElementSibling;
      const form = body && body.querySelector('form.shrink-0');
      if (!isMatch || !form) return;
      let itemId = '';
      const p = NH3.propsUp(body, (q) => (q.libraryItem && q.libraryItem.id) || q.libraryItemId, 14);
      if (p) itemId = (p.libraryItem && p.libraryItem.id) || p.libraryItemId || '';
      if (!itemId && NH3.route().name === 'item') itemId = NH3.route().id;
      if (!itemId) return;
      let host = body.querySelector('#nh-em-cm');
      if (host && host.dataset.item !== itemId) { host.remove(); host = null; }
      if (!host) {
        host = document.createElement('div');
        host.id = 'nh-em-cm';
        host.dataset.item = itemId;
        host.className = 'w-full border border-border rounded-md p-4 my-4 shrink-0';
        const T = nhGsT();
        host.innerHTML = '<div class="flex flex-wrap items-center gap-4"><div><p class="text-lg">' + (T.cmTitle || PANEL_T.en.cmTitle) + '</p>' +
          '<p class="max-w-sm text-sm pt-2 text-foreground-muted">' + (T.cmToolHint || PANEL_T.en.cmToolHint) + '</p></div><div class="grow"></div><div class="nh-em-line" style="position:relative;"></div></div><div class="nh-em-panel"></div>';
      }
      if (host.previousElementSibling !== form) form.after(host);
      live = host;
      window.__nhCmMount(host.querySelector('.nh-em-line'), itemId, host.querySelector('.nh-em-panel'));
    });
    document.querySelectorAll('#nh-em-cm').forEach((h) => { if (h !== live) h.remove(); });
  }

  // ---- the photo in the user's account window (v2) ----
  function nhUserEditModal() {
    if (!isUserAdmin() || !nhUav.list || !nhSc.avatars) return;
    // ABS 3's account window: the username field, a password field and the permission
    // switches; an empty username is the Add User window, which has no account yet
    let modal = null, holder = null;
    document.querySelectorAll('.modal [cy-id="modal-panel"]').forEach((p) => {
      if (modal || !p.querySelector('input[type="password"]') || !p.querySelector('[role="switch"]')) return;
      const h = p.querySelector(':scope > div > div.overflow-y-auto');
      if (h && p.getBoundingClientRect().height > 0) { modal = p; holder = h; }
    });
    if (!modal || !holder) return;
    const nameInput = modal.querySelector('input[type="text"]');
    const username = nameInput ? String(nameInput.value).trim() : '';
    const uid = username ? nhUav.list[username] : null;
    const T = nhGsT();
    const sig = (uid || '') + ':' + ((uid && nhSc.avatars[uid]) || '') + ':' + (nhSc.ts || 0);
    const existing = holder.querySelector('#nh-um-photo');
    if (!uid) { if (existing) existing.remove(); return; }
    // Vue patches modal contents in place, confirm the node is still there,
    // never trust the stamp alone.
    if (existing && existing.dataset.sig === sig) return;
    if (existing) existing.remove();

    const row = document.createElement('div');
    row.id = 'nh-um-photo'; row.dataset.sig = sig;
    const prev = document.createElement('div'); prev.className = 'nh-um-prev';
    prev.textContent = (username || '?').charAt(0).toUpperCase();
    nhAvatarInto(prev, uid);
    const txt = document.createElement('div'); txt.className = 'nh-um-txt';
    const lab = document.createElement('div'); lab.className = 'nh-um-lab'; lab.textContent = T.ugPhoto || PANEL_T.en.ugPhoto;
    const btns = document.createElement('div'); btns.className = 'nh-um-btns';
    const set = document.createElement('button');
    set.type = 'button'; set.className = 'nh-um-btn';
    set.textContent = nhSc.avatars[uid] ? (T.ugChange || PANEL_T.en.ugChange) : (T.ugAdd || PANEL_T.en.ugAdd);
    set.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      set.disabled = true;
      nhAvatarPick(uid, () => { set.disabled = false; row.dataset.sig = ''; nhUserEditModal(); nhUav.sig = ''; });
    });
    btns.appendChild(set);
    if (nhSc.avatars[uid]) {
      const rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'nh-um-btn nh-um-rm'; rm.textContent = T.avRemove || PANEL_T.en.avRemove;
      rm.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        nhAvatarClear(uid, () => { row.dataset.sig = ''; nhUserEditModal(); nhUav.sig = ''; });
      });
      btns.appendChild(rm);
    }
    txt.appendChild(lab); txt.appendChild(btns);
    row.appendChild(prev); row.appendChild(txt);
    holder.insertBefore(row, holder.firstChild);
  }

  // ===================== PER-USER START PAGE (A4) =====================

  // ######## ported from ABS 2: collections (A10, enhancements.js 11090-12034) ########
  // ===================== COLLECTION DETAIL PAGE (A10) =====================
  // ABS gives collections a native detail page at /collection/<id> (route name
  // collection-id): a two-column skeleton (stacked cover left, content right)
  // whose books render through tables-collection-books-table, which is slow on
  // big collections ("loads forever", Pawel). We (E1) widen the page to the
  // same axis the series page uses, (E2) replace the table with a fast cover
  // grid built client-side from the page vm's own book list, and (E3) give
  // admins an inline description editor. Collections carry a REAL description
  // field in ABS (unlike series), so the edit just PATCHes /api/collections/<id>
  //, no proxy store needed. The page root #page-wrapper is shared with other
  // routes, so every path guards on vm.collectionId + vm.bookItems.
  const nhCol = { sig: '', fetching: false };

  // Change a collection's tile art. Same modal shell as nhColEditDesc.
  function nhColEditArt(col) {
    const T = nhGsT();
    const old = document.getElementById('nh-col-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-col-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const title = document.createElement('span'); title.textContent = T.ciTitle || PANEL_T.en.ciTitle;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×'; x.addEventListener('click', close);
    head.appendChild(title); head.appendChild(x); box.appendChild(head);

    const cur = nhColArt(col.id) || nhColMatch(col.name || '');
    const pick = nhColArtPicker(cur.icon, cur.tint, T);
    box.appendChild(pick.el);

    const row = document.createElement('div'); row.className = 'nh-rt-actions';
    // Once an override exists, renaming the collection no longer changes its icon.
    // This link is what makes that recoverable.
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'nh-rt-link';
    reset.textContent = T.ciReset || PANEL_T.en.ciReset;
    const save = document.createElement('button'); save.type = 'button'; save.className = 'nh-rt-btn'; save.textContent = T.sdSave || PANEL_T.en.sdSave;
    const status = document.createElement('span'); status.className = 'nh-rt-status';
    const after = (ok) => {
      if (!ok) { status.textContent = '✗'; return; }
      nhColSaved(null);                    // both grids rebuild with the new art
      close();
    };
    reset.addEventListener('click', () => { status.textContent = '…'; nhColArtSave(col.id, null).then(after); });
    save.addEventListener('click', () => { status.textContent = '…'; nhColArtSave(col.id, pick.get()).then(after); });
    row.appendChild(reset); row.appendChild(save); row.appendChild(status); box.appendChild(row);
    overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);
  }

  function nhColEditDesc(col) {
    const T = nhGsT();
    const old = document.getElementById('nh-col-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-col-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const title = document.createElement('span'); title.textContent = T.colEditDesc || PANEL_T.en.colEditDesc;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×'; x.addEventListener('click', close);
    head.appendChild(title); head.appendChild(x); box.appendChild(head);
    const ta = document.createElement('textarea'); ta.className = 'nh-sd-ta'; ta.maxLength = 5000;
    ta.value = (col.description || '').trim();
    box.appendChild(ta);
    const row = document.createElement('div'); row.className = 'nh-rt-actions';
    const save = document.createElement('button'); save.type = 'button'; save.className = 'nh-rt-btn'; save.textContent = T.sdSave || PANEL_T.en.sdSave;
    const status = document.createElement('span'); status.className = 'nh-rt-status';
    save.addEventListener('click', () => {
      status.textContent = '…';
      const tok = window.__NH_TOKEN || getTokenNH();
      fetch('/api/collections/' + col.id, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: col.name, description: ta.value.trim() || null })
      }).then((r) => (r.ok ? r.json() : null)).then((j) => {
        if (!j) { status.textContent = '✗'; return; }
        nhColSaved(j);
        close();
      }).catch(() => { status.textContent = '✗'; });
    });
    row.appendChild(save); row.appendChild(status); box.appendChild(row);
    overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);
    ta.focus();
  }

  // Take books out of a collection. ABS's own list had a button per row; our cover grid
  // replaces that list, so without this there was no way left to remove a book.
  // The bar lives inside the grid: the pages hide or count everything else around it.
  function nhColPickOff(grid) {
    if (!grid) return;
    grid.classList.remove('nh-col-picking');
    const bar = grid.querySelector('.nh-col-pickbar'); if (bar) bar.remove();
    grid.querySelectorAll('.nh-col-tile').forEach((t) => { t.classList.remove('nh-on'); t.removeAttribute('role'); t.removeAttribute('aria-checked'); });
  }
  function nhColPickOn(col, done) {
    const grid = document.getElementById('nh-col-grid');
    if (!grid) return;
    if (grid.classList.contains('nh-col-picking')) { nhColPickOff(grid); return; }
    const t = nhImpT();
    const bar = document.createElement('div'); bar.className = 'nh-col-pickbar';
    const hint = document.createElement('span'); hint.className = 'nh-col-pickhint'; hint.textContent = t('rcHint');
    const status = document.createElement('span'); status.className = 'nh-rt-status'; status.setAttribute('role', 'status');
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'nh-imp-cancel'; cancel.textContent = t('impCancel');
    const go = document.createElement('button'); go.type = 'button'; go.className = 'nh-imp-go';
    const picked = () => Array.prototype.map.call(grid.querySelectorAll('.nh-col-tile.nh-on'), (x) => x.dataset.nhId);
    const count = () => { const n = picked().length; go.textContent = nhImpFmt(t('rcGo'), [n]); go.disabled = !n; };
    [hint, status, cancel, go].forEach((x) => bar.appendChild(x));
    grid.classList.add('nh-col-picking');
    grid.querySelectorAll('.nh-col-tile').forEach((x) => { x.setAttribute('role', 'checkbox'); x.setAttribute('aria-checked', 'false'); });
    grid.insertBefore(bar, grid.firstChild);
    if (!grid.dataset.nhPick) {
      grid.dataset.nhPick = '1';
      // before the tile's own click, which would open the book
      grid.addEventListener('click', (e) => {
        const tile = e.target.closest('.nh-col-tile');
        if (!tile || !grid.classList.contains('nh-col-picking')) return;
        e.preventDefault(); e.stopPropagation();
        tile.setAttribute('aria-checked', String(tile.classList.toggle('nh-on')));
        if (grid.__nhPickCount) grid.__nhPickCount();
      }, true);
    }
    grid.__nhPickCount = count;
    cancel.addEventListener('click', () => nhColPickOff(grid));
    go.addEventListener('click', () => {
      const ids = picked();
      if (!ids.length || go.dataset.busy) return;
      go.dataset.busy = '1'; status.textContent = '…';
      const fail = () => { status.textContent = '✗'; delete go.dataset.busy; };
      fetch('/api/collections/' + col.id + '/batch/remove', { method: 'POST', headers: { Authorization: 'Bearer ' + (window.__NH_TOKEN || getTokenNH()), 'Content-Type': 'application/json' }, body: JSON.stringify({ books: ids }) })
        .then((r) => (r.ok ? r.json() : null))
        .then((c2) => { if (!c2) { fail(); return; } nhColPickOff(grid); done(c2); })
        .catch(fail);
    });
    count();
  }

  // Add-books modal for the collection detail page: search books (and authors,   // clicking an author adds all their books), then POST /batch/add. Books already
  // in the collection are shown ticked and non-selectable.
  function nhColAddBooks(col) {
    const T = nhGsT();
    const libId = col.libraryId;
    const old = document.getElementById('nh-ab-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-ab-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const title = document.createElement('span'); title.textContent = T.abTitle || PANEL_T.en.abTitle;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×'; x.addEventListener('click', close);
    head.appendChild(title); head.appendChild(x); box.appendChild(head);
    const wrap = document.createElement('div'); wrap.className = 'nh-ct-build';
    const existing = {}; (Array.isArray(col.books) ? col.books : []).forEach((b) => { if (b && b.id) existing[b.id] = 1; });
    const selected = {};
    const search = document.createElement('input'); search.type = 'text'; search.className = 'nh-ct-input'; search.placeholder = T.ctSearch || PANEL_T.en.ctSearch;
    wrap.appendChild(search);
    const results = document.createElement('div'); results.className = 'nh-ct-results'; wrap.appendChild(results);
    const chips = document.createElement('div'); chips.className = 'nh-ct-chips'; wrap.appendChild(chips);
    const add = document.createElement('button'); add.type = 'button'; add.className = 'nh-rt-btn'; add.textContent = T.abAdd || PANEL_T.en.abAdd;
    const updateAdd = () => { add.disabled = !Object.keys(selected).length; };
    const renderChips = () => {
      chips.textContent = '';
      Object.keys(selected).forEach((id) => {
        const c = document.createElement('span'); c.className = 'nh-ct-chip'; c.textContent = selected[id];
        const rm = document.createElement('button'); rm.type = 'button'; rm.textContent = '×';
        rm.addEventListener('click', () => { delete selected[id]; renderChips(); updateAdd(); const row = results.querySelector('[data-id="' + id + '"]'); if (row) row.classList.remove('nh-on'); });
        c.appendChild(rm); chips.appendChild(c);
      });
    };
    let seq = 0;
    const runSearch = () => {
      const q = search.value.trim(); if (!q) { results.textContent = ''; return; }
      const my = ++seq; const tok = nhSrToken();
      fetch('/api/libraries/' + libId + '/search?q=' + encodeURIComponent(q) + '&limit=10', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (my !== seq) return; results.textContent = '';
          const books = (j && Array.isArray(j.book)) ? j.book : [];
          const auth = (j && Array.isArray(j.authors)) ? j.authors : [];
          if (!books.length && !auth.length) { const e = document.createElement('div'); e.className = 'nh-ct-empty'; e.textContent = T.gsNoResults || PANEL_T.en.gsNoResults; results.appendChild(e); return; }
          const bf = T.colBookForms || PANEL_T.en.colBookForms;
          auth.slice(0, 4).forEach((a) => {
            if (!a.id) return;
            const row = document.createElement('button'); row.type = 'button'; row.className = 'nh-ct-row nh-ct-author';
            const gi = document.createElement('span'); gi.className = 'material-symbols'; gi.textContent = 'person';
            const c2 = document.createElement('span'); c2.className = 'nh-ct-atext';
            const tt = document.createElement('span'); tt.className = 'nh-ct-rt'; tt.textContent = a.name || '';
            const au = document.createElement('span'); au.className = 'nh-ct-ra'; const cnt = (typeof a.numBooks === 'number') ? a.numBooks : null; au.textContent = cnt != null ? cnt + ' ' + nhWordForm(cnt, bf) : (T.ctAddAll || PANEL_T.en.ctAddAll);
            c2.appendChild(tt); c2.appendChild(au); row.appendChild(gi); row.appendChild(c2);
            row.addEventListener('click', () => {
              if (row.dataset.busy) return; row.dataset.busy = '1'; const o = au.textContent; au.textContent = '…'; const tk2 = nhSrToken();
              fetch('/api/libraries/' + libId + '/items?filter=authors.' + encodeURIComponent(btoa(a.id)) + '&limit=0', { headers: { Authorization: 'Bearer ' + tk2 }, credentials: 'include' })
                .then((r2) => (r2.ok ? r2.json() : null))
                .then((jj) => {
                  ((jj && jj.results) || []).forEach((it) => { if (it.id && !existing[it.id]) selected[it.id] = ((it.media && it.media.metadata && it.media.metadata.title) || '(untitled)'); });
                  renderChips(); updateAdd(); au.textContent = o; delete row.dataset.busy;
                  results.querySelectorAll('.nh-ct-row[data-id]').forEach((rr) => { if (selected[rr.dataset.id]) rr.classList.add('nh-on'); });
                })
                .catch(() => { au.textContent = o; delete row.dataset.busy; });
            });
            results.appendChild(row);
          });
          books.forEach((bk) => {
            const it = bk.libraryItem || bk; const md = (it.media && it.media.metadata) || {}; const id = it.id; if (!id) return;
            const row = document.createElement('button'); row.type = 'button'; row.className = 'nh-ct-row' + (existing[id] ? ' nh-ct-have' : ''); row.dataset.id = id;
            if (selected[id]) row.classList.add('nh-on');
            const tt = document.createElement('span'); tt.className = 'nh-ct-rt'; tt.textContent = (md.title || '') + (existing[id] ? ' ✓' : '');
            const au = document.createElement('span'); au.className = 'nh-ct-ra'; au.textContent = md.authorName || '';
            row.appendChild(tt); row.appendChild(au);
            row.addEventListener('click', () => {
              if (existing[id]) return;
              if (selected[id]) { delete selected[id]; row.classList.remove('nh-on'); } else { selected[id] = md.title || '(untitled)'; row.classList.add('nh-on'); }
              renderChips(); updateAdd();
            });
            results.appendChild(row);
          });
        })
        .catch(() => {});
    };
    let tmr = null; search.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(runSearch, 250); });
    const actions = document.createElement('div'); actions.className = 'nh-rt-actions';
    const status = document.createElement('span'); status.className = 'nh-rt-status';
    updateAdd();
    add.addEventListener('click', () => {
      if (add.disabled || add.dataset.busy) return; add.dataset.busy = '1'; status.textContent = '…';
      const tok = window.__NH_TOKEN || getTokenNH();
      fetch('/api/collections/' + col.id + '/batch/add', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ books: Object.keys(selected) }) })
        .then((r) => (r.ok ? r.json() : null))
        .then((c2) => {
          if (!c2) { status.textContent = '✗'; delete add.dataset.busy; return; }
          nhColSaved(c2);
          close();
        })
        .catch(() => { status.textContent = '✗'; delete add.dataset.busy; });
    });
    actions.appendChild(add); actions.appendChild(status); wrap.appendChild(actions);
    box.appendChild(wrap); overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);
    search.focus();
  }


  // ===================== COLLECTIONS LANDING PAGE (A10) =====================
  // The native /bookshelf/collections shelf renders each collection as a wide
  // two-cover card, loading many full covers at once (slow at scale) and reading
  // generically. We hide the native cards (CSS, body.nh-collections-page) and
  // mount our own fast tile grid inside #bookshelf: each collection is an ICON
  // EMBLEM on a category-tinted card (Pawel's pick, no cover images at all, so
  // it's instant) + name + book count, click → the detail page. An admin-only
  // "New" tile opens the curated template picker. Mount pattern from narrators.

  // Curated category templates: drive BOTH the emblem shown for an existing
  // collection (matched by name keyword) AND the starter-collection picker.
  // Icons are material-symbols ligatures (already loaded by the app).
  const NH_COL_TEMPLATES = [
    { name: 'Science Fiction', icon: 'rocket_launch', tint: '#3b5bd9', kw: ['sci-fi', 'science fiction', 'scifi', 'space opera'], desc: "Worlds beyond our own, the far future, distant stars, and the ideas that stretch what's possible." },
    { name: 'Fantasy', icon: 'castle', tint: '#7048e8', kw: ['fantasy', 'epic fantasy', 'dragon', 'magic'], desc: 'Maps with dragons in the margins, myth, magic, and quests worth the long road.' },
    { name: 'Mystery & Thriller', icon: 'search', tint: '#d6336c', kw: ['myster', 'thriller', 'detective', 'suspense', 'noir'], desc: 'Locked rooms, long shadows, and the slow pleasure of piecing it together.' },
    { name: 'True Crime', icon: 'local_police', tint: '#a51111', kw: ['true crime', 'crime'], desc: 'Real cases, real stakes, the investigations that kept a nation reading.' },
    { name: 'Romance', icon: 'favorite', tint: '#e64980', kw: ['romance', 'love story'], desc: 'Hearts colliding, second chances, and the warm ache of a story that ends in an embrace.' },
    { name: 'History', icon: 'account_balance', tint: '#b0855b', kw: ['history', 'histor', 'ancient', 'politic'], desc: 'How we got here, empires, revolutions, and the quiet moments that turned the world.' },
    { name: 'War & Military', icon: 'military_tech', tint: '#5c6670', kw: ['war', 'military', 'army', 'battle'], desc: 'Courage and cost, the front lines, the strategy, and the people who lived it.' },
    { name: 'Science', icon: 'science', tint: '#1098ad', kw: ['science', 'physics', 'biology', 'cosmos', 'nature'], desc: 'The universe, explained, from the very small to the unimaginably vast.' },
    { name: 'Technology & AI', icon: 'smart_toy', tint: '#4263eb', kw: ['technolog', 'artificial intelligence', 'machine learning', 'computer', 'digital', 'robot'], desc: 'Code, machines, and minds, the tools remaking how we live and think.' },
    { name: 'Psychology & Self-Help', icon: 'psychology', tint: '#7950f2', kw: ['psycholog', 'self-help', 'self help', 'mindful', 'habit'], desc: 'The mind at work, habits, happiness, and becoming a little more yourself.' },
    { name: 'Health & Medicine', icon: 'medical_services', tint: '#2f9e44', kw: ['health', 'medic', 'fitness', 'wellness', 'nutrition'], desc: 'Body and wellbeing, the science of living longer and feeling better.' },
    { name: 'Business & Money', icon: 'trending_up', tint: '#e8850c', kw: ['business', 'money', 'finance', 'econom', 'startup', 'invest', 'leadership'], desc: 'Ideas, markets, and money, building things and making them work.' },
    { name: 'Biography & Memoir', icon: 'person', tint: '#9c6b3f', kw: ['biograph', 'memoir', 'lives', 'autobiograph'], desc: 'Real lives, well told, the people worth spending an evening with.' },
    { name: 'Poetry', icon: 'format_quote', tint: '#ae3ec9', kw: ['poet', 'poem', 'verse'], desc: 'Language distilled, verse to read slowly and return to often.' },
    { name: 'Philosophy & Religion', icon: 'self_improvement', tint: '#5f3dc4', kw: ['philosoph', 'religion', 'spiritual', 'faith', 'theolog'], desc: 'The big questions, meaning, ethics, and the search for how to live.' },
    { name: 'Food & Cooking', icon: 'restaurant', tint: '#e8590c', kw: ['food', 'cook', 'recipe', 'culinary', 'kitchen'], desc: 'The pleasures of the table, recipes, kitchens, and the stories behind the meal.' },
    { name: 'Travel & Adventure', icon: 'travel_explore', tint: '#0ca678', kw: ['travel', 'adventure', 'journey', 'explor', 'outdoor'], desc: 'Far horizons, journeys, wild places, and the pull of the open road.' },
    { name: 'Young Adult', icon: 'auto_stories', tint: '#f06595', kw: ['young adult', 'teen', 'coming of age'], desc: 'Coming of age, first loves, hard choices, and finding your feet.' },
    { name: 'Classics & Literature', icon: 'menu_book', tint: '#846358', kw: ['classic', 'literature', 'literary'], desc: 'The books that lasted, timeless stories and the writers who shaped them.' },
    { name: "Children's", icon: 'child_care', tint: '#f59f00', kw: ['children', 'kids', 'picture book', 'bedtime'], desc: 'Big adventures for small listeners, bedtime favourites and first chapter books.' }
  ];

  // Pick an emblem (icon + tint) for a collection by matching its name against
  // the template keywords; fall back to a generic book icon with a stable tint.
  // Curated template names/descriptions per UI language. Keyed by the spine's
  // ICON, which is unique per template, so the English array above needs no edit
  // and no parallel index to drift. A language defines only what it has; anything
  // missing falls back to the English spine, which is correct rather than broken.
  // `kw` here is ADDITIVE: matching unions the keywords of every language,
  // because a Polish user can still have English collection names and vice versa.
  const NH_COL_TPL_T = {
    pl: {
      rocket_launch:    { name: 'Fantastyka naukowa', desc: "Światy inne niż nasz, daleka przyszłość, obce gwiazdy i idee rozciągające wyobraźnię.", kw: ['fantastyka naukowa', 'kosmos'] },
      castle:           { name: 'Fantasy', desc: "Mapy ze smokami na marginesach, mit, magia i wyprawy warte dalekiej drogi.", kw: ['fantastyka', 'magia', 'smoki'] },
      search:           { name: 'Kryminał i thriller', desc: "Zamknięte pokoje, długie cienie i powolna przyjemność składania tropów w całość.", kw: ['kryminal', 'kryminał', 'thriller', 'detektyw', 'sensacja'] },
      local_police:     { name: 'Zbrodnie prawdziwe', desc: "Prawdziwe sprawy, prawdziwa stawka, śledztwa, które trzymały w napięciu cały kraj.", kw: ['zbrodnia', 'true crime'] },
      favorite:         { name: 'Romans', desc: "Zderzenia serc, drugie szanse i ciepły ból historii kończącej się uściskiem.", kw: ['romans', 'milosc', 'miłość'] },
      account_balance:  { name: 'Historia', desc: "Jak tu dotarliśmy, imperia, rewolucje i ciche chwile, które odmieniły świat.", kw: ['historia', 'historyczn'] },
      military_tech:    { name: 'Wojna i wojskowość', desc: "Strategia, odwaga i cena zwycięstwa, relacje z pola bitwy i z jego obrzeży.", kw: ['wojna', 'wojenn', 'wojskow'] },
      science:          { name: 'Nauka', desc: "Jak działa świat, od cząstek elementarnych po skraj obserwowalnego wszechświata.", kw: ['nauka', 'naukow', 'fizyka', 'biologia', 'przyroda'] },
      smart_toy:        { name: 'Technologia i AI', desc: "Maszyny, które uczą się myśleć, i ludzie, którzy je budują.", kw: ['technologi', 'sztuczna inteligencja', 'komputer', 'cyfrow'] },
      psychology:       { name: 'Psychologia i rozwój', desc: "Dlaczego robimy to, co robimy, umysł, nawyki i praca nad sobą.", kw: ['psycholog', 'rozwoj', 'rozwój', 'nawyk'] },
      medical_services: { name: 'Zdrowie i medycyna', desc: "Ciało, umysł i medycyna, od profilaktyki po wielkie odkrycia.", kw: ['zdrowie', 'medycyn', 'dieta', 'fitness'] },
      trending_up:      { name: 'Biznes i finanse', desc: "Rynki, decyzje i pieniądze, jak powstają firmy i jak upadają.", kw: ['biznes', 'finans', 'ekonomi', 'pieniadz', 'pieniądz', 'inwest'] },
      person:           { name: 'Biografie i wspomnienia', desc: "Prawdziwe życiorysy opowiedziane własnym głosem, wspomnienia i biografie.", kw: ['biografi', 'wspomnien', 'pamietnik', 'pamiętnik'] },
      format_quote:     { name: 'Poezja', desc: "Język ściśnięty do granic, wiersze, które zostają w pamięci.", kw: ['poezja', 'wiersz'] },
      self_improvement: { name: 'Filozofia i religia', desc: "Wielkie pytania, sens, wiara i sposoby patrzenia na życie.", kw: ['filozofi', 'religi', 'duchow', 'wiara'] },
      restaurant:       { name: 'Kuchnia', desc: "Przepisy, smaki i historie z kuchni, jedzenie jako opowieść.", kw: ['kuchnia', 'gotowan', 'przepis', 'kulinar'] },
      travel_explore:   { name: 'Podróże i przygoda', desc: "Drogi, mapy i miejsca za horyzontem, podróż jako cel sam w sobie.", kw: ['podroz', 'podróż', 'przygod', 'wyprawa'] },
      auto_stories:     { name: 'Młodzieżowe', desc: "Dorastanie, pierwsze wybory i świat widziany świeżym okiem.", kw: ['mlodziez', 'młodzież', 'nastolat'] },
      menu_book:        { name: 'Klasyka i literatura', desc: "Książki, które przetrwały, kanon i literatura z najwyższej półki.", kw: ['klasyk', 'literatur'] },
      child_care:       { name: 'Dla dzieci', desc: "Opowieści na dobranoc i pierwsze wielkie przygody, dla najmłodszych.", kw: ['dzieci', 'bajk', 'dziecie'] }
    }
  };

  // ---- per-collection icon/accent overrides -------------------------------
  // The tile art is otherwise DERIVED from the collection name on every render,
  // so a picker without a store would lose the choice on the next tick. Kept in
  // its own file, not server-config.json: the settings panel PUTs that one
  // wholesale and would erase anything else living in it. Shape is versioned and
  // leaves room for an "img" key so uploaded artwork can be added later without
  // a migration.
  const NH_COL_ART_URL = '/_nh/collection-art.json';
  let nhColArtMap = null;        // null = not loaded yet, {} = loaded and empty
  let nhColArtPending = false;

  function nhColArtLoad() {
    if (nhColArtMap || nhColArtPending) return;
    nhColArtPending = true;
    fetch(NH_COL_ART_URL, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { nhColArtMap = (j && j.cols && typeof j.cols === 'object') ? j.cols : {}; nhColArtPending = false; })
      .catch(() => { nhColArtMap = {}; nhColArtPending = false; });
  }

  function nhColArt(id) {
    if (!nhColArtMap) { nhColArtLoad(); return null; }
    const a = nhColArtMap[id];
    if (!a || !a.icon) return null;
    return { icon: a.icon, tint: a.tint || '#5c5048', name: a.name };
  }

  // Admin-only: /_nh/data/ is behind auth_request /_nh/admincheck, so a
  // non-admin would get a silent 403 here.
  function nhColArtSave(id, art) {
    if (!nhColArtMap) nhColArtMap = {};
    if (art) nhColArtMap[id] = art; else delete nhColArtMap[id];
    const body = JSON.stringify({ v: 1, cols: nhColArtMap });
    const tok = window.__NH_TOKEN || getTokenNH();
    return fetch('/_nh/data/collection-art.json', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
      body: body
    }).then((r) => r.ok).catch(() => false);
  }

  // Icons offered by the picker: the 20 curated template glyphs plus a few
  // neutral ones, so a collection that matches no template still has choices.
  const NH_COL_ICONS = ['rocket_launch', 'castle', 'search', 'local_police', 'favorite', 'account_balance',
    'military_tech', 'science', 'smart_toy', 'psychology', 'medical_services', 'trending_up', 'person',
    'format_quote', 'self_improvement', 'restaurant', 'travel_explore', 'auto_stories', 'menu_book',
    'child_care', 'library_books', 'star', 'bolt', 'landscape', 'theater_comedy', 'sports_esports'];
  const NH_COL_TINTS = ['#3b5bd9', '#7048e8', '#d6336c', '#a51111', '#e64980', '#b0855b', '#5c6670',
    '#1098ad', '#2f9e44', '#e8850c', '#ae3ec9', '#0ca678', '#846358', '#f59f00', '#5c5048', '#455a64'];

  // Icon + accent picker. Returns { el, get() } so both the create dialog and the
  // detail page can mount the same widget without duplicating the markup.
  function nhColArtPicker(icon0, tint0, T) {
    let icon = icon0 || 'library_books';
    let tint = tint0 || '#5c5048';
    const el = document.createElement('div'); el.className = 'nh-ci-wrap';

    const il = document.createElement('div'); il.className = 'nh-ci-lbl';
    il.textContent = (T && T.ctIcon) || PANEL_T.en.ctIcon; el.appendChild(il);
    const ig = document.createElement('div'); ig.className = 'nh-ci-grid'; el.appendChild(ig);
    NH_COL_ICONS.forEach((ic) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'nh-ci-opt' + (ic === icon ? ' nh-on' : '');
      b.innerHTML = '<span class="material-symbols">' + ic + '</span>';
      b.addEventListener('click', () => {
        icon = ic;
        ig.querySelectorAll('.nh-ci-opt').forEach((o) => o.classList.remove('nh-on'));
        b.classList.add('nh-on');
        prev.firstChild.textContent = ic;
      });
      ig.appendChild(b);
    });

    const cl = document.createElement('div'); cl.className = 'nh-ci-lbl';
    cl.textContent = (T && T.ctColour) || PANEL_T.en.ctColour; el.appendChild(cl);
    const cg = document.createElement('div'); cg.className = 'nh-ci-grid'; el.appendChild(cg);
    NH_COL_TINTS.forEach((tc) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'nh-ci-sw' + (tc === tint ? ' nh-on' : '');
      b.style.setProperty('--nh-sw', tc);
      b.addEventListener('click', () => {
        tint = tc;
        cg.querySelectorAll('.nh-ci-sw').forEach((o) => o.classList.remove('nh-on'));
        b.classList.add('nh-on');
        prev.style.setProperty('--nh-cl-bg', nhColEmblemBg(tint));
      });
      cg.appendChild(b);
    });

    const prev = document.createElement('div'); prev.className = 'nh-cl-emblem nh-ci-prev';
    prev.innerHTML = '<span class="material-symbols nh-cl-ico">' + icon + '</span>';
    prev.style.setProperty('--nh-cl-bg', nhColEmblemBg(tint));
    el.appendChild(prev);

    return { el: el, get: () => ({ icon: icon, tint: tint }) };
  }

  function nhColLang() {
    try { return String(getUserLanguage() || 'en').split('-')[0].toLowerCase(); } catch (e) { return 'en'; }
  }

  // One localised template. Only name/desc are translatable; icon and tint are
  // language-neutral identity.
  function nhColTplOne(t) {
    const loc = (NH_COL_TPL_T[nhColLang()] || {})[t.icon];
    if (!loc) return t;
    return Object.assign({}, t, { name: loc.name || t.name, desc: loc.desc || t.desc });
  }

  function nhColTpl() { return NH_COL_TEMPLATES.map(nhColTplOne); }

  // Normalise every non-letter to a space and match on WORD START. A bare
  // indexOf gave "Award Winners", "Software" and "Beware the Dark" the military
  // medal, because all three contain "war". Prefix keywords such as "histor"
  // still work -- only the START of the word is anchored, not the end.
  function nhColNorm(s) {
    return ' ' + String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  }

  function nhColMatch(name) {
    const n = nhColNorm(name);
    const langs = Object.keys(NH_COL_TPL_T);
    for (let i = 0; i < NH_COL_TEMPLATES.length; i++) {
      const t = NH_COL_TEMPLATES[i];
      let kws = t.kw;
      for (let L = 0; L < langs.length; L++) {
        const e = NH_COL_TPL_T[langs[L]][t.icon];
        if (e && e.kw) kws = kws.concat(e.kw);
      }
      // Keywords of 4+ characters match as a word-START PREFIX, so the curated
      // stems ("histor", "myster", "poet", "biograph") still catch their whole
      // family. Shorter ones must match a WHOLE word: the only 3-letter keyword
      // in the set is "war", and as a prefix it claimed "Warmth & Comfort".
      if (kws.some((k) => {
        const kn = nhColNorm(k);
        const body = kn.slice(1, -1);
        return body.length < 4 ? n.indexOf(kn) !== -1 : n.indexOf(' ' + body) !== -1;
      })) return nhColTplOne(t);
    }
    let h = 0;
    for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) & 0x7fffffff;
    const pal = ['#5c5048', '#4a5568', '#5b4a63', '#4a5b52', '#63564a', '#455a64'];
    return { icon: 'library_books', tint: pal[h % pal.length] };
  }

  function nhHexA(hex, a) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
    if (!m) return 'rgba(224,194,122,' + a + ')';
    return 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')';
  }

  // Glass, not candy. The genre tint is a restrained corner radial over a
  // translucent pane -- never a solid fill. The old version ended with ', ' + tint,
  // i.e. an OPAQUE colour layer, and an opaque layer reinstates the flat look no
  // matter what is composited above it (and kills the backdrop-filter, which has
  // nothing left to show through). So there is deliberately no opaque layer here:
  // the pane's transparency is what lets the blur in core.js pick up the ambient
  // cinematic background behind the grid.
  function nhColEmblemBg(tint) {
    const c = nhHexA(tint, 0.30); // flat: one colour, no gloss (ABS 2 has the glassy one)
    return 'linear-gradient(' + c + ',' + c + ')';
  }

  // POST a new collection (ABS requires >=1 book, it rejects an empty books
  // array with 400 "No books"), then PATCH the prewritten description (POST may
  // ignore it depending on ABS version, so set it explicitly). Resolves to the id.
  function nhColCreate(libId, name, desc, books) {
    const tok = window.__NH_TOKEN || getTokenNH();
    const H = { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
    return fetch('/api/collections', { method: 'POST', headers: H, body: JSON.stringify({ libraryId: libId, name: name, books: books || [] }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((col) => {
        if (!col || !col.id) return null;
        try { window.$nuxt.$store.commit('libraries/addUpdateCollection', col); } catch (e) {}
        if (!desc) return col.id;
        return fetch('/api/collections/' + col.id, { method: 'PATCH', headers: H, body: JSON.stringify({ name: name, description: desc }) })
          .then((r2) => (r2.ok ? r2.json() : null))
          .then((c2) => { if (c2) { try { window.$nuxt.$store.commit('libraries/addUpdateCollection', c2); } catch (e) {} } return col.id; })
          .catch(() => col.id);
      })
      .catch(() => null);
  }

  // Template picker modal: a curated set of starter shelves (icon + name +
  // prewritten description) plus a blank option. Picking one creates the
  // collection and opens its (empty) detail page, where books are added.
  function nhColTemplatePicker(libId) {
    const T = nhGsT();
    const old = document.getElementById('nh-ct-modal'); if (old) old.remove();
    const overlay = document.createElement('div'); overlay.id = 'nh-ct-modal';
    const bg = document.createElement('div'); bg.className = 'nh-rt-modal-bg';
    const box = document.createElement('div'); box.className = 'nh-rt-modal-box';
    const close = () => overlay.remove();
    bg.addEventListener('click', close);
    const head = document.createElement('div'); head.className = 'nh-rt-modal-head';
    const title = document.createElement('span'); title.textContent = T.ctTitle || PANEL_T.en.ctTitle;
    const x = document.createElement('button'); x.type = 'button'; x.className = 'nh-rt-modal-x'; x.textContent = '×'; x.addEventListener('click', close);
    head.appendChild(title); head.appendChild(x); box.appendChild(head);
    const body = document.createElement('div'); box.appendChild(body);

    // ---- PHASE 1: pick a template (or blank) ----
    function showPick() {
      title.textContent = T.ctTitle || PANEL_T.en.ctTitle;
      body.textContent = '';
      const gridEl = document.createElement('div'); gridEl.className = 'nh-ct-grid';
      const mk = (name, desc, icon, tint) => {
        const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'nh-ct-tile';
        const ico = document.createElement('div'); ico.className = 'nh-ct-ico'; ico.style.background = tint;
        const is = document.createElement('span'); is.className = 'material-symbols'; is.textContent = icon; ico.appendChild(is);
        const nm = document.createElement('div'); nm.className = 'nh-ct-name'; nm.textContent = name;
        tile.appendChild(ico); tile.appendChild(nm);
        if (desc) { const de = document.createElement('div'); de.className = 'nh-ct-desc'; de.textContent = desc; tile.appendChild(de); }
        // Carry the template's icon/tint through, so the picker in phase 2 opens
        // on the choice the user just made rather than re-deriving from the name.
        tile.addEventListener('click', () => showBuild(name, desc, icon, tint));
        return tile;
      };
      gridEl.appendChild(mk(T.ctBlank || PANEL_T.en.ctBlank, '', 'add', 'rgba(224,194,122,0.25)'));
      nhColTpl().forEach((t) => gridEl.appendChild(mk(t.name, t.desc, t.icon, t.tint)));
      body.appendChild(gridEl);
    }

    // ---- PHASE 2: name it, add >=1 book (ABS requires it), create ----
    function showBuild(name, desc, icon0, tint0) {
      title.textContent = name || (T.ctBlank || PANEL_T.en.ctBlank);
      body.textContent = '';
      const selected = {}; // id -> title
      const wrap = document.createElement('div'); wrap.className = 'nh-ct-build';

      const nameIn = document.createElement('input'); nameIn.type = 'text'; nameIn.className = 'nh-ct-input'; nameIn.value = name || ''; nameIn.placeholder = T.ctNamePh || PANEL_T.en.ctNamePh;
      wrap.appendChild(nameIn);
      if (desc) { const dta = document.createElement('textarea'); dta.className = 'nh-sd-ta nh-ct-desc-ta'; dta.value = desc; dta.dataset.role = 'desc'; wrap.appendChild(dta); }

      // Icon + accent, seeded from the template that was picked, or from the
      // name-derived match otherwise, so the default is never wrong. The BLANK
      // tile passes icon 'add' and a non-hex rgba tint for its own appearance --
      // neither is a valid seed, hence the guard rather than a truthiness check.
      const seedOk = icon0 && icon0 !== 'add' && /^#[0-9a-f]{6}$/i.test(String(tint0 || ''));
      const seed = seedOk ? { icon: icon0, tint: tint0 } : nhColMatch(name || '');
      const artPick = nhColArtPicker(seed.icon, seed.tint, T);
      wrap.appendChild(artPick.el);

      const search = document.createElement('input'); search.type = 'text'; search.className = 'nh-ct-input'; search.placeholder = T.ctSearch || PANEL_T.en.ctSearch;
      wrap.appendChild(search);
      const results = document.createElement('div'); results.className = 'nh-ct-results'; wrap.appendChild(results);
      const chips = document.createElement('div'); chips.className = 'nh-ct-chips'; wrap.appendChild(chips);

      const renderChips = () => {
        chips.textContent = '';
        Object.keys(selected).forEach((id) => {
          const c = document.createElement('span'); c.className = 'nh-ct-chip'; c.textContent = selected[id];
          const rm = document.createElement('button'); rm.type = 'button'; rm.textContent = '×';
          rm.addEventListener('click', () => { delete selected[id]; renderChips(); updateCreate(); const row = results.querySelector('[data-id="' + id + '"]'); if (row) row.classList.remove('nh-on'); });
          c.appendChild(rm); chips.appendChild(c);
        });
      };

      let seq = 0;
      const runSearch = () => {
        const q = search.value.trim();
        if (!q) { results.textContent = ''; return; }
        const my = ++seq;
        const tok = nhSrToken();
        fetch('/api/libraries/' + libId + '/search?q=' + encodeURIComponent(q) + '&limit=10', { headers: { Authorization: 'Bearer ' + tok }, credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            if (my !== seq) return;
            results.textContent = '';
            const books = (j && Array.isArray(j.book)) ? j.book : [];
            const auth = (j && Array.isArray(j.authors)) ? j.authors : [];
            if (!books.length && !auth.length) { const e = document.createElement('div'); e.className = 'nh-ct-empty'; e.textContent = T.gsNoResults || PANEL_T.en.gsNoResults; results.appendChild(e); return; }
            const bookForms = T.colBookForms || PANEL_T.en.colBookForms;
            // Authors first: ABS book-search doesn't match author names, so we
            // surface author matches separately, clicking one adds ALL their books.
            auth.slice(0, 4).forEach((a) => {
              if (!a.id) return;
              const row = document.createElement('button'); row.type = 'button'; row.className = 'nh-ct-row nh-ct-author';
              const gi = document.createElement('span'); gi.className = 'material-symbols'; gi.textContent = 'person';
              const col2 = document.createElement('span'); col2.className = 'nh-ct-atext';
              const tt = document.createElement('span'); tt.className = 'nh-ct-rt'; tt.textContent = a.name || '';
              const au = document.createElement('span'); au.className = 'nh-ct-ra';
              const cnt = (typeof a.numBooks === 'number') ? a.numBooks : null;
              au.textContent = (cnt != null ? cnt + ' ' + nhWordForm(cnt, bookForms) : (T.ctAddAll || PANEL_T.en.ctAddAll));
              col2.appendChild(tt); col2.appendChild(au);
              row.appendChild(gi); row.appendChild(col2);
              row.addEventListener('click', () => {
                if (row.dataset.busy) return; row.dataset.busy = '1';
                const orig = au.textContent; au.textContent = '…';
                const tk2 = nhSrToken();
                fetch('/api/libraries/' + libId + '/items?filter=authors.' + encodeURIComponent(btoa(a.id)) + '&limit=0', { headers: { Authorization: 'Bearer ' + tk2 }, credentials: 'include' })
                  .then((r2) => (r2.ok ? r2.json() : null))
                  .then((jj) => {
                    ((jj && jj.results) || []).forEach((it) => { if (it.id) selected[it.id] = ((it.media && it.media.metadata && it.media.metadata.title) || '(untitled)'); });
                    renderChips(); updateCreate();
                    au.textContent = orig; delete row.dataset.busy;
                    results.querySelectorAll('.nh-ct-row[data-id]').forEach((rr) => { if (selected[rr.dataset.id]) rr.classList.add('nh-on'); });
                  })
                  .catch(() => { au.textContent = orig; delete row.dataset.busy; });
              });
              results.appendChild(row);
            });
            books.forEach((b) => {
              const it = b.libraryItem || b;
              const md = (it.media && it.media.metadata) || {};
              const id = it.id; if (!id) return;
              const row = document.createElement('button'); row.type = 'button'; row.className = 'nh-ct-row'; row.dataset.id = id;
              if (selected[id]) row.classList.add('nh-on');
              const tt = document.createElement('span'); tt.className = 'nh-ct-rt'; tt.textContent = md.title || '';
              const au = document.createElement('span'); au.className = 'nh-ct-ra'; au.textContent = md.authorName || '';
              row.appendChild(tt); row.appendChild(au);
              row.addEventListener('click', () => {
                if (selected[id]) { delete selected[id]; row.classList.remove('nh-on'); }
                else { selected[id] = md.title || '(untitled)'; row.classList.add('nh-on'); }
                renderChips(); updateCreate();
              });
              results.appendChild(row);
            });
          })
          .catch(() => {});
      };
      let sTimer = null;
      search.addEventListener('input', () => { clearTimeout(sTimer); sTimer = setTimeout(runSearch, 250); });

      const actions = document.createElement('div'); actions.className = 'nh-rt-actions';
      const back = document.createElement('button'); back.type = 'button'; back.className = 'nh-rt-link'; back.textContent = T.ctBack || PANEL_T.en.ctBack;
      back.addEventListener('click', showPick);
      const create = document.createElement('button'); create.type = 'button'; create.className = 'nh-rt-btn'; create.textContent = T.ctCreate || PANEL_T.en.ctCreate;
      const status = document.createElement('span'); status.className = 'nh-rt-status';
      // Say WHY the button is dead. Probed against ABS 2.35.1: it answers
      // 400 "Invalid collection data. No books" both with books: [] and with the
      // key omitted, so a truly empty collection cannot be created through any
      // UI, ours or ABS's. The gate is a server constraint, not our choice.
      const hint = document.createElement('p'); hint.className = 'nh-ct-hint';
      hint.textContent = T.ctNeedBook || PANEL_T.en.ctNeedBook;
      const updateCreate = () => {
        const ok = !!(nameIn.value.trim() && Object.keys(selected).length);
        create.disabled = !ok;
        hint.style.display = Object.keys(selected).length ? 'none' : '';
      };
      nameIn.addEventListener('input', updateCreate);
      updateCreate();
      create.addEventListener('click', () => {
        if (create.disabled || create.dataset.busy) return;
        create.dataset.busy = '1'; status.textContent = '…';
        const dta = wrap.querySelector('textarea[data-role="desc"]');
        nhColCreate(libId, nameIn.value.trim(), dta ? dta.value.trim() : desc, Object.keys(selected)).then((id) => {
          if (!id) { status.textContent = '✗'; delete create.dataset.busy; return; }
          nhCl.list = null; nhCl.sig = '';
          // Persist the chosen art, then navigate. Failure is non-fatal: the tile
          // falls back to the name-derived match, which is what it did before.
          const done = () => { close(); NH3.go('/library/' + libId + '/collection/' + id); };
          if (isUserAdmin()) nhColArtSave(id, artPick.get()).then(done, done); else done();
        });
      });
      actions.appendChild(back); actions.appendChild(create); actions.appendChild(status);
      wrap.appendChild(hint);
      wrap.appendChild(actions);
      body.appendChild(wrap);
      nameIn.focus();
    }

    showPick();
    overlay.appendChild(bg); overlay.appendChild(box); document.body.appendChild(overlay);
  }

  // ---- ABS 3: the collection page ----
  // ABS 3 draws the page itself (two-book cover, title row, its own book list).
  // The v2 look goes on top: our emblem in place of the cover, the edit links
  // under the blurb, "Add books" in the title row and our cover grid in place of
  // ABS's list (pages.js hides what ours replaces). The collection comes from the
  // API once per visit, ABS 3 keeps its copy inside React.
  let nhColCache = {};
  function nhColGet(id) { return nhColCache[id] || null; }
  // after any change: our copy, both grids and ABS's own page data
  function nhColSaved(c) {
    if (c && c.id) nhColCache[c.id] = c;
    nhCol.sig = ''; nhCl.sig = ''; nhCl.list = null;
    try { const r = NH3.router(); if (r) r.refresh(); } catch (e) {}
    NH3.schedule();
  }

  function nhColOff() {
    document.querySelectorAll('#nh-col-grid, #nh-col-editrow, .nh-col-emblem, .nh-col-addbtn').forEach((el) => el.remove());
    nhCol.sig = '';
    nhColCache = {};
  }

  function nhCollectionPage() {
    const route = NH3.route();
    const page = document.querySelector('.page-bg-gradient');
    const scroller = page && page.querySelector(':scope > [cy-id="library-toolbar"] + div');
    const head = scroller && scroller.querySelector('div.mx-auto.max-w-6xl.flex');
    if (nhSettings.collectionsPages === false || route.name !== 'collection' || !head) {
      if (nhCol.sig || document.getElementById('nh-col-grid') || document.querySelector('.nh-col-emblem')) nhColOff();
      return;
    }
    const id = route.id;
    const col = nhColGet(id);
    if (!col) {
      if (!nhCol.fetching && nhLfMayTry('col|' + id)) {
        nhCol.fetching = true;
        NH3.json('/api/collections/' + id)
          .then((j) => { nhCol.fetching = false; if (j && j.id) { nhColCache[j.id] = j; NH3.schedule(); } else nhLfFailed('col|' + id); })
          .catch(() => { nhCol.fetching = false; nhLfFailed('col|' + id); });
      }
      return;
    }
    const books = (Array.isArray(col.books) ? col.books : []).filter(Boolean);
    const content = head.querySelector(':scope > div.flex-1.flex-col');
    const titleRow = content && content.firstElementChild;
    if (!content || !titleRow) return;
    const actions = titleRow.querySelector(':scope > div.shrink-0');
    const store = window.$nuxt.$store;
    const canEdit = !!(store.getters['user/getUserCanUpdate'] || store.getters['user/getIsAdminOrUp']);
    const T = nhGsT();

    // ---- the category emblem in place of ABS's two-book cover ----
    let em = head.querySelector(':scope > .nh-col-emblem');
    if (!em) {
      em = document.createElement('div');
      em.className = 'nh-cl-emblem nh-col-emblem';
      const wm = document.createElement('span'); wm.className = 'material-symbols nh-cl-wm'; wm.setAttribute('aria-hidden', 'true');
      const ic = document.createElement('span'); ic.className = 'material-symbols nh-cl-ico';
      em.appendChild(wm); em.appendChild(ic);
      head.insertBefore(em, head.firstChild);
    }
    const match = nhColArt(col.id) || nhColMatch(col.name);
    const bgv = nhColEmblemBg(match.tint);
    if (em.style.getPropertyValue('--nh-cl-bg') !== bgv) em.style.setProperty('--nh-cl-bg', bgv);
    const wmEl = em.querySelector('.nh-cl-wm'); if (wmEl && wmEl.textContent !== match.icon) wmEl.textContent = match.icon;
    const icEl = em.querySelector('.nh-cl-ico'); if (icEl && icEl.textContent !== match.icon) icEl.textContent = match.icon;

    // ---- "Edit description" (+ "Change icon" for admins) under the blurb ----
    const desc = content.querySelector(':scope > p');
    if (canEdit) {
      let er = document.getElementById('nh-col-editrow');
      if (!er) {
        er = document.createElement('div');
        er.id = 'nh-col-editrow';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nh-col-edit';
        btn.innerHTML = '<span class="material-symbols">edit</span><span class="nh-col-edit-lbl"></span>';
        btn.addEventListener('click', () => { const c = nhColGet(id); if (c) nhColEditDesc(c); });
        er.appendChild(btn);
        // /_nh/data/ is admin only, so the icon picker is too
        if (isUserAdmin()) {
          const ib = document.createElement('button');
          ib.type = 'button';
          ib.className = 'nh-col-edit nh-col-icobtn';
          ib.innerHTML = '<span class="material-symbols">palette</span><span class="nh-col-ico-lbl"></span>';
          ib.addEventListener('click', () => { const c = nhColGet(id); if (c) nhColEditArt(c); });
          er.appendChild(ib);
        }
      }
      const anchor = desc || titleRow;
      if (er.previousElementSibling !== anchor) anchor.after(er);
      const lbl = er.querySelector('.nh-col-edit-lbl');
      if (lbl && lbl.textContent !== (T.colEditDesc || PANEL_T.en.colEditDesc)) lbl.textContent = T.colEditDesc || PANEL_T.en.colEditDesc;
      const ilbl = er.querySelector('.nh-col-ico-lbl');
      if (ilbl && ilbl.textContent !== (T.colEditIcon || PANEL_T.en.colEditIcon)) ilbl.textContent = T.colEditIcon || PANEL_T.en.colEditIcon;
    }

    // ---- "Add books" as a title-row action ----
    if (canEdit && actions) {
      let ab = actions.querySelector(':scope > .nh-col-addbtn:not(.nh-col-rmbtn)');
      if (!ab) {
        ab = document.createElement('button');
        ab.type = 'button'; ab.className = 'nh-col-addbtn';
        ab.innerHTML = '<span class="material-symbols">add</span><span class="nh-col-addbtn-lbl"></span>';
        ab.addEventListener('click', () => { const c = nhColGet(id); if (c) nhColAddBooks(c); });
        actions.appendChild(ab);
      }
      const albl = ab.querySelector('.nh-col-addbtn-lbl');
      const want = T.abTitle || PANEL_T.en.abTitle;
      if (albl && albl.textContent !== want) albl.textContent = want;
      // "Remove books": pick them on the covers (nothing to pick in an empty collection)
      let rb = actions.querySelector(':scope > .nh-col-rmbtn');
      if (!rb && books.length) {
        rb = document.createElement('button');
        rb.type = 'button'; rb.className = 'nh-col-addbtn nh-col-rmbtn';
        rb.innerHTML = '<span class="material-symbols">remove</span><span class="nh-col-addbtn-lbl"></span>';
        rb.addEventListener('click', () => { const c = nhColGet(id); if (c) nhColPickOn(c, nhColSaved); });
        actions.appendChild(rb);
      } else if (rb && !books.length) { rb.remove(); rb = null; }
      if (rb) nhTxt(rb.querySelector('.nh-col-addbtn-lbl'), nhImpT()('rcBtn'));
    }

    // ---- the cover grid (rebuilt only when the book set changes) ----
    const sig = col.id + '|' + books.map((b) => b.id).join(',');
    let grid = document.getElementById('nh-col-grid');
    if (!grid || nhCol.sig !== sig) {
      nhCol.sig = sig;
      if (!grid) { grid = document.createElement('div'); grid.id = 'nh-col-grid'; }
      nhColPickOff(grid);
      grid.textContent = '';
      books.forEach((b) => {
        const md = (b.media && b.media.metadata) || {};
        const btitle = md.title || '';
        const tile = document.createElement('a');
        tile.className = 'nh-col-tile';
        tile.dataset.nhId = b.id;
        tile.href = getBaseNH() + '/library/' + (b.libraryId || col.libraryId) + '/item/' + b.id;
        tile.addEventListener('click', (e) => { e.preventDefault(); NH3.go('/library/' + (b.libraryId || col.libraryId) + '/item/' + b.id); });
        const cover = document.createElement('div');
        cover.className = 'nh-col-cover';
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.alt = btitle;
        img.src = getBaseNH() + '/api/items/' + b.id + '/cover?width=' + (nh3ZoomBig() ? 600 : 300);
        img.addEventListener('error', () => {
          img.remove();
          const ph = document.createElement('div'); ph.className = 'nh-col-ph'; ph.textContent = btitle; cover.appendChild(ph);
        });
        cover.appendChild(img);
        const dim = document.createElement('div'); dim.className = 'nh-col-dim'; cover.appendChild(dim);
        const t = document.createElement('div'); t.className = 'nh-col-t'; t.textContent = btitle;
        const arow = document.createElement('div'); arow.className = 'nh-col-arow';
        const a = document.createElement('div'); a.className = 'nh-col-a';
        a.textContent = (md.authors || []).map((x) => x.name).join(', ') || (md.authorName || '');
        if (a.textContent) a.title = a.textContent;
        arow.appendChild(a);
        tile.appendChild(cover); tile.appendChild(t); tile.appendChild(arow);
        grid.appendChild(tile);
      });
    }
    if (grid.parentNode !== content || grid.nextElementSibling) content.appendChild(grid);
  }

  // ---- ABS 3: the collections landing page ----
  const nhCl = { libId: null, list: null, fetching: false, sig: '' };
  // "New collection" as a toolbar action, after ABS's spacer (right-hand side)
  function nhColNewButton(bar, libId, T) {
    let btn = bar.querySelector(':scope > .nh-cl-newbtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'nh-cl-newbtn';
      btn.innerHTML = '<span class="material-symbols">add</span><span class="nh-cl-newbtn-lbl"></span>';
      btn.addEventListener('click', () => nhColTemplatePicker(libId));
      bar.appendChild(btn);
    }
    const lbl = btn.querySelector('.nh-cl-newbtn-lbl');
    const want = T.ctNew || PANEL_T.en.ctNew;
    if (lbl && lbl.textContent !== want) lbl.textContent = want;
  }

  function nhCollectionsLanding() {
    const route = NH3.route();
    const page = document.querySelector('.page-bg-gradient');
    const tb = page && page.querySelector(':scope > [cy-id="library-toolbar"] > div');
    const scroller = page && page.querySelector(':scope > [cy-id="library-toolbar"] + div');
    if (nhSettings.collectionsPages === false || route.name !== 'collections' || !scroller) {
      if (nhCl.sig || nhCl.list) {
        document.querySelectorAll('#nh-cols-grid, .nh-cl-count-top, .nh-cl-newbtn').forEach((el) => el.remove());
        nhCl.sig = ''; nhCl.list = null; // a fresh list on the next visit (new or changed collections)
      }
      return;
    }
    const libId = route.libId;
    if (nhCl.libId !== libId) { nhCl.libId = libId; nhCl.list = null; nhCl.fetching = false; nhCl.sig = ''; }
    if (!nhCl.list && !nhCl.fetching && nhLfMayTry('cl|' + libId)) {
      nhCl.fetching = true;
      NH3.json('/api/libraries/' + libId + '/collections?limit=0')
        .then((j) => {
          nhCl.fetching = false;
          if (!j || !Array.isArray(j.results)) { nhLfFailed('cl|' + libId); return; }
          if (nhCl.libId === libId) { nhCl.list = j.results; NH3.schedule(); }
        })
        .catch(() => { nhCl.fetching = false; nhLfFailed('cl|' + libId); });
    }
    if (!nhCl.list) return;

    const T = nhGsT();
    // our own count: ABS's sits in a span pair we cannot translate
    if (tb) {
      let cnt = tb.querySelector(':scope > .nh-cl-count-top');
      if (!cnt) { cnt = document.createElement('p'); cnt.className = 'nh-cl-count-top'; tb.insertBefore(cnt, tb.firstChild); }
      const want = nhCl.list.length + ' ' + nhWordForm(nhCl.list.length, T.colForms || PANEL_T.en.colForms);
      if (cnt.textContent !== want) cnt.textContent = want;
    }
    const store = window.$nuxt.$store;
    const canEdit = !!(store.getters['user/getUserCanUpdate'] || store.getters['user/getIsAdminOrUp']);
    if (canEdit && tb) nhColNewButton(tb, libId, T);
    // no collections: ABS's own "none yet" message stays
    if (!nhCl.list.length) { const g0 = document.getElementById('nh-cols-grid'); if (g0) g0.remove(); return; }

    const sig = libId + '|' + nhCl.list.map((c) => c.id + ':' + (c.books || []).length + ':' + (c.name || '')).join(',') + '|' + (nhColArtMap ? 1 : 0);
    let grid = document.getElementById('nh-cols-grid');
    if (nhCl.sig === sig && grid && grid.parentElement === scroller) return;
    nhCl.sig = sig;
    if (!grid) { grid = document.createElement('div'); grid.id = 'nh-cols-grid'; }
    if (grid.parentElement !== scroller) scroller.appendChild(grid);
    grid.textContent = '';
    const forms = T.colBookForms || PANEL_T.en.colBookForms;
    nhCl.list.forEach((col) => {
      const books = Array.isArray(col.books) ? col.books.filter(Boolean) : [];
      const card = document.createElement('a');
      card.className = 'nh-cl-card';
      card.href = getBaseNH() + '/library/' + libId + '/collection/' + col.id;
      card.addEventListener('click', (e) => { e.preventDefault(); NH3.go('/library/' + libId + '/collection/' + col.id); });
      const match = nhColArt(col.id) || nhColMatch(col.name);
      const emb = document.createElement('div'); emb.className = 'nh-cl-emblem';
      emb.style.setProperty('--nh-cl-bg', nhColEmblemBg(match.tint));
      const wm = document.createElement('span'); wm.className = 'material-symbols nh-cl-wm'; wm.textContent = match.icon; wm.setAttribute('aria-hidden', 'true'); emb.appendChild(wm);
      const ic = document.createElement('span'); ic.className = 'material-symbols nh-cl-ico'; ic.textContent = match.icon; emb.appendChild(ic);
      const nm = document.createElement('p'); nm.className = 'nh-cl-name'; nm.textContent = col.name || '';
      const ct = document.createElement('p'); ct.className = 'nh-cl-count'; ct.textContent = books.length + ' ' + nhWordForm(books.length, forms);
      card.appendChild(emb); card.appendChild(nm); card.appendChild(ct);
      grid.appendChild(card);
    });
  }

  function nhNarratorsPage() {
    const route = NH3.route();
    const page = document.querySelector('.page-bg-gradient');
    const tb = page && page.querySelector(':scope > [cy-id="library-toolbar"] > div');
    const scroller = page && page.querySelector(':scope > [cy-id="library-toolbar"] + div');
    if (nhSettings.narratorsCards === false || route.name !== 'narrators' || !scroller) {
      document.querySelectorAll('#nh-narrators, #nh-nr-bar, .nh-nr-count').forEach((el) => el.remove());
      return;
    }
    const libId = route.libId;
    if (nhNr.libId !== libId) {
      nhNr.libId = libId; nhNr.list = null; nhNr.fetching = false; nhNr.byName = null;
      nhNr.itemsFetching = false; nhNr.sig = ''; nhNr.q = '';
      document.querySelectorAll('#nh-narrators').forEach((el) => el.remove());
    }
    const T = nhGsT();
    if (!nhNr.list && !nhNr.fetching && nhLfMayTry('nr|' + libId)) {
      nhNr.fetching = true;
      NH3.json('/api/libraries/' + libId + '/narrators')
        .then((j) => {
          nhNr.fetching = false;
          if (!j || !Array.isArray(j.narrators)) { nhLfFailed('nr|' + libId); return; }
          if (nhNr.libId === libId) { nhNr.list = j.narrators; NH3.schedule(); }
        })
        .catch(() => { nhNr.fetching = false; nhLfFailed('nr|' + libId); });
    }
    // ONE items request builds every collage (narratorName is on the minified items)
    if (!nhNr.byName && !nhNr.itemsFetching && nhLfMayTry('nri|' + libId)) {
      nhNr.itemsFetching = true;
      NH3.json('/api/libraries/' + libId + '/items?limit=0&sort=media.metadata.title')
        .then((j) => {
          nhNr.itemsFetching = false;
          if (!(j && Array.isArray(j.results))) { nhLfFailed('nri|' + libId); return; }
          if (nhNr.libId !== libId) return;
          const map = {};
          j.results.forEach((it) => {
            const nn = ((it.media && it.media.metadata && it.media.metadata.narratorName) || '');
            if (!nn) return;
            nn.split(', ').forEach((nm) => {
              if (!map[nm]) map[nm] = [];
              if (map[nm].length < 3) map[nm].push(it.id);
            });
          });
          nhNr.byName = map;
          NH3.schedule();
        })
        .catch(() => { nhNr.itemsFetching = false; nhLfFailed('nri|' + libId); });
    }
    if (!nhNr.list) return;

    // toolbar: the count on the left, the name filter and a themed sort menu on the right
    if (tb && !tb.querySelector(':scope > #nh-nr-bar')) {
      tb.querySelectorAll(':scope > .nh-nr-count, :scope > #nh-nr-bar').forEach((el) => el.remove());
      const cnt = document.createElement('p');
      cnt.className = 'nh-nr-count';
      tb.insertBefore(cnt, tb.firstChild);
      const bar = document.createElement('div');
      bar.id = 'nh-nr-bar';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'nh-nr-search';
      inp.placeholder = T.nrSearch || PANEL_T.en.nrSearch;
      inp.value = nhNr.q;
      inp.addEventListener('input', () => {
        clearTimeout(nhNr.qTimer);
        nhNr.qTimer = setTimeout(() => { nhNr.q = inp.value.trim().toLowerCase(); nhNarratorsPage(); }, 150);
      });
      const dd = document.createElement('div');
      dd.className = 'nh-nr-dd';
      const opts = [['books', T.nrSortBooks || PANEL_T.en.nrSortBooks], ['name', T.nrSortName || PANEL_T.en.nrSortName]];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nh-nr-dd-btn';
      const lbl = document.createElement('span');
      lbl.textContent = (opts.find((o) => o[0] === nhNr.sort) || opts[0])[1];
      const chev = document.createElement('span');
      chev.className = 'nh-nr-dd-chev';
      chev.textContent = '⌄';
      btn.appendChild(lbl);
      btn.appendChild(chev);
      const menu = document.createElement('div');
      menu.className = 'nh-nr-dd-menu';
      opts.forEach((o) => {
        const row = document.createElement('div');
        row.className = 'nh-nr-dd-row';
        row.dataset.val = o[0];
        const t2 = document.createElement('span');
        t2.textContent = o[1];
        const chk = document.createElement('span');
        chk.className = 'nh-nr-dd-check';
        chk.textContent = '✓';
        row.appendChild(t2);
        row.appendChild(chk);
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          nhNr.sort = o[0];
          lbl.textContent = o[1];
          dd.classList.remove('nh-open');
          menu.querySelectorAll('.nh-nr-dd-row').forEach((r2) => r2.classList.toggle('nh-active', r2.dataset.val === nhNr.sort));
          nhNarratorsPage();
        });
        if (o[0] === nhNr.sort) row.classList.add('nh-active');
        menu.appendChild(row);
      });
      btn.addEventListener('click', (e) => { e.stopPropagation(); dd.classList.toggle('nh-open'); });
      document.addEventListener('click', (e) => { if (!dd.contains(e.target)) dd.classList.remove('nh-open'); });
      dd.appendChild(btn);
      dd.appendChild(menu);
      bar.appendChild(inp);
      bar.appendChild(dd);
      tb.appendChild(bar);
    }

    let list = nhNr.list;
    if (nhNr.q) list = list.filter((n) => String(n.name || '').toLowerCase().indexOf(nhNr.q) !== -1);
    list = list.slice();
    if (nhNr.sort === 'books') list.sort((a, b) => (b.numBooks - a.numBooks) || String(a.name).localeCompare(String(b.name)));
    else list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    const cntEl = tb && tb.querySelector(':scope > .nh-nr-count');
    if (cntEl) {
      const nf = T.nrForms || PANEL_T.en.nrForms;
      const txt = (nhNr.q ? list.length + ' / ' : '') + nhNr.list.length + ' ' + nhWordForm(nhNr.list.length, nf);
      if (cntEl.textContent !== txt) cntEl.textContent = txt;
    }

    const sig = libId + '|' + list.length + '|' + nhNr.q + '|' + nhNr.sort + '|' + (nhNr.byName ? 1 : 0);
    let grid = document.getElementById('nh-narrators');
    if (nhNr.sig === sig && grid && grid.parentNode === scroller) return;
    nhNr.sig = sig;
    if (!grid || grid.parentNode !== scroller) {
      if (grid) grid.remove();
      grid = document.createElement('div');
      grid.id = 'nh-narrators';
      scroller.appendChild(grid);
    }
    grid.textContent = '';
    const forms = T.nrBooksForms || PANEL_T.en.nrBooksForms;
    list.forEach((n) => {
      const path = '/library/' + libId + '/items?filter=narrators.' + n.id;
      const card = document.createElement('a');
      card.className = 'nh-nr-card';
      card.href = getBaseNH() + path;
      card.addEventListener('click', (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        NH3.go(path);
      });
      if (nhNr.tints[n.name]) card.style.background = nhNr.tints[n.name];
      const cov = document.createElement('div');
      cov.className = 'nh-nr-covers';
      // the initial medallion is the base layer: covers stack on top, and it shows if they fail
      const ph = document.createElement('span');
      ph.className = 'nh-nr-ph';
      ph.textContent = (n.name || '?').trim().charAt(0).toUpperCase();
      cov.appendChild(ph);
      const ids = (nhNr.byName && nhNr.byName[n.name]) || [];
      ids.slice(0, 3).forEach((iid, idx) => {
        const box = document.createElement('span');
        box.className = 'nh-nr-cbox nh-nr-c' + idx;
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.crossOrigin = 'anonymous';
        img.src = getBaseNH() + '/api/items/' + iid + '/cover?width=300';
        img.addEventListener('error', () => box.remove());
        if (idx === 0) img.addEventListener('load', () => nhNrTint(n.name, img, card));
        box.appendChild(img);
        cov.appendChild(box);
      });
      const nm = document.createElement('p');
      nm.className = 'nh-nr-name';
      nm.textContent = n.name;
      const ct = document.createElement('p');
      ct.className = 'nh-nr-count2';
      ct.textContent = n.numBooks + ' ' + nhWordForm(n.numBooks, forms);
      card.appendChild(cov);
      card.appendChild(nm);
      card.appendChild(ct);
      grid.appendChild(card);
    });
  }

  // Your photo on the account button, in place of ABS's person icon
  function nh3AccountPhoto() {
    const btns = document.querySelectorAll('header.box-shadow-appbar > div.ms-auto > div:last-child > button');
    const off = nhSettings.accountPhoto === false;
    const uid = NH3.user && NH3.user.id;
    if (uid && !off) nhScFetch(); // the avatars map
    btns.forEach((b) => {
      const icon = Array.prototype.find.call(b.children, (c) => c.classList.contains('material-symbols') && !c.classList.contains('nh-acc-av'));
      let av = b.querySelector('.nh-acc-av');
      if (off || !uid) {
        if (av) av.remove();
        if (icon && icon.style.display === 'none') icon.style.display = '';
        return;
      }
      const sig = uid + ':' + ((nhSc.avatars && nhSc.avatars[uid]) || '') + ':' + (nhSc.ts || 0);
      if (av && av.dataset.nhAv === sig) return;
      if (av) av.remove();
      av = document.createElement('span');
      av.className = 'nh-acc-av';
      av.dataset.nhAv = sig;
      av.textContent = ((NH3.user.username || '?').charAt(0) || '?').toUpperCase();
      nhAvatarInto(av, uid);
      if (icon) { icon.style.display = 'none'; b.insertBefore(av, icon); } else b.appendChild(av);
    });
  }

  // ABS ships some awkward search placeholders ("Szukanie.."): use the natural word
  function nh3SearchPh() {
    const input = document.querySelector('header.box-shadow-appbar input');
    if (!input) return;
    const ph = NH_SEARCH_PH[NH3.lang().split('-')[0].toLowerCase()];
    if (ph && input.getAttribute('placeholder') !== ph) input.setAttribute('placeholder', ph);
  }

  // The account menu button in ABS 3's top bar (the wide one, or the round one on phones)
  function nh3AccountBtn() {
    const bs = document.querySelectorAll('header.box-shadow-appbar > div.ms-auto > div:last-child > button');
    for (const b of bs) if (b.offsetParent) return b;
    return bs[0] || null;
  }

  // ---- Your Stats (/account/stats) -------------------------------------------------------
  // ABS 3 already draws the 7-day chart, recent sessions, the heatmap and its own
  // Year in Review. Ours goes underneath: your listening (streaks, top books,
  // finished tools) and the server ranking.
  function nh3StatsHost() {
    if (NH3.route().name !== 'account-stats') return null;
    const heat = document.querySelector('.page-bg-gradient .listening-heatmap-cell');
    const block = heat && heat.closest('div.mt-6');
    if (!block || !block.parentElement) return null;
    let g = document.getElementById('nh-stats-grid');
    if (!g) { g = document.createElement('div'); g.id = 'nh-stats-grid'; g.className = 'nh3-our'; }
    if (g.previousElementSibling !== block) block.parentElement.insertBefore(g, block.nextSibling);
    return g;
  }
  // the Your Stats block's column and the year heatmap in it (v2 put our panel right above it)
  function nh3YsSpot() {
    const heat = document.querySelector('.page-bg-gradient .listening-heatmap-cell');
    const col = heat && heat.closest('div.mt-6 > div.flex-col');
    if (!col) return null;
    const before = Array.prototype.find.call(col.children, (c) => c.contains(heat));
    return before ? { host: col, before: before } : null;
  }
  // How many times bigger the year heatmap can be drawn to fill its panel (the rules are in
  // pages.js, HEAT). Only the width counts, so our own change of its height cannot loop.
  let nh3HeatRo = null, nh3HeatOn = null;
  function nh3Heat() {
    const cell = document.querySelector('.page-bg-gradient .listening-heatmap-cell');
    const panel = cell && cell.closest('.bg-heatmap-bg'), box = panel && panel.parentElement;
    const w = cell ? parseFloat(cell.parentElement.style.width) : 0;
    if (!box || !w) return;
    if (nh3HeatOn !== panel && window.ResizeObserver) {
      if (nh3HeatRo) nh3HeatRo.disconnect();
      nh3HeatOn = panel;
      nh3HeatRo = new ResizeObserver(() => nh3Heat());
      nh3HeatRo.observe(panel);
    }
    // panel = 10px, 36px for the days, the drawing without its last gap, the same 14px as above, 10px
    const k = Math.max(0.6, (panel.clientWidth - 20 - 36 - 4) / (w - 2)).toFixed(3);
    if (box.style.getPropertyValue('--nh3-hk') !== k) box.style.setProperty('--nh3-hk', k);
  }
  function nh3Stats() {
    if (NH3.route().name !== 'account-stats') return;
    nh3Heat();
    nhYourStatsExtras();
    nhStatsScoreboard();
    nhWeekChart();
  }

  // ---- star badges on book covers ------------------------------------------------------
  // ABS 3 card: div.cursor-pointer > [div.box-shadow-book (cover img), div.mt-2 (caption:
  // title line, then p.truncate author)]. The item id is in the cover URL, which
  // also follows the virtual grid when it recycles a card for another book.
  function nh3CardRatings() {
    const on = nhSettings.showRatings !== false && nhSettings.showCardRatings !== false && nhRatingsLibOn(nhCurLibId());
    if (!on) {
      document.querySelectorAll('.nh-cr').forEach((b) => b.remove());
      document.querySelectorAll('p.nh3-cr-anchor').forEach((p) => { p.style.paddingRight = ''; p.classList.remove('nh3-cr-anchor'); });
      return;
    }
    if (!nhRsItems()) return;
    if (nh3Lf.mode !== 'series') document.querySelectorAll('#nh3-lf-grid .nh3-lf-card').forEach((card) => {
      const cap = card.querySelector('.nh3-lf-cap');
      const id = card.dataset.id;
      const r = id ? nhRsAvg(id) : null;
      const anchor = cap && cap.querySelector('.nh3-lf-a');
      if (cap) nhCrPaint(cap, anchor, r, id + ':' + (r ? r.avg.toFixed(2) + ':' + r.n : 'none'));
    });
    // series cards (v2): the average of the series' rated books, on the title line
    document.querySelectorAll('[cy-id="seriesCard"]').forEach((card) => {
      const host = card.querySelector('[cy-id="detailBottomText"]');
      if (!host) return;
      const p = NH3.propsUp(card, (q) => q.series && q.series.id, 6);
      const s = p && p.series;
      if (!s) return;
      let ids = Array.isArray(s.books) ? s.books.map((b) => b && (b.id || b.libraryItemId)).filter(Boolean) : null;
      if (!ids || !ids.length) ids = nhSpIdsFor(NH3.libId(), s.id) || [];
      let sum = 0, n = 0;
      ids.forEach((bid) => { const r2 = nhRsAvg(bid); if (r2) { sum += r2.avg; n++; } });
      const r = n ? { avg: sum / n, n: n } : null;
      nhCrPaint(host, host.querySelector('[cy-id="detailBottomDisplayTitle"]'), r, s.id + ':' + (r ? r.avg.toFixed(2) : '') + ':' + n);
    });
    // our book tiles on a collection page (v2): the badge sits on the author line
    document.querySelectorAll('.nh-col-tile').forEach((tile) => {
      const host = tile.querySelector('.nh-col-arow');
      if (!host) return;
      const id = ((tile.getAttribute('href') || '').split('/item/')[1] || '').split(/[?#]/)[0];
      const r = id ? nhRsAvg(id) : null;
      nhCrPaint(host, null, r, id + ':' + (r ? r.avg.toFixed(2) + ':' + r.n : 'none'));
    });
    document.querySelectorAll('.box-shadow-book img[src*="/api/items/"]').forEach((img) => {
      if (img.closest('#nh3-lf-grid')) return;
      const book = img.closest('.box-shadow-book');
      const cap = book && book.parentElement && book.parentElement.querySelector(':scope > div.mt-2');
      if (!cap) return; // the big cover on a book page has no caption
      const m = /\/api\/items\/([^/?#]+)\/cover/.exec(img.getAttribute('src') || '');
      const id = m ? m[1] : '';
      const r = id ? nhRsAvg(id) : null;
      const anchor = cap.querySelector(':scope > p.truncate') || cap.querySelector('p.truncate');
      if (anchor && !anchor.classList.contains('nh3-cr-anchor')) anchor.classList.add('nh3-cr-anchor');
      nhCrPaint(cap, anchor, r, id + ':' + (r ? r.avg.toFixed(2) + ':' + r.n : 'none'));
    });
  }

  // Data the ported code fetches lands between DOM changes (ABS 2 had a 500ms
  // tick for that). One light heartbeat while the tab is visible.
  setInterval(() => { if (!document.hidden) NH3.schedule(); }, 1000);

  // the page features wait until React owns the page's pieces (app.js, NH3.pageHydrated)
  const nh3PageHydrated = () => NH3.pageHydrated();
  // classList, but only when it changes something: these run on every pass
  function nh3Cls(el, op, a, b) {
    if (op === 'toggle') { const on = b === undefined ? !el.classList.contains(a) : !!b; if (el.classList.contains(a) !== on) el.classList.toggle(a, on); return; }
    for (let i = 2; i < arguments.length; i++) if (el.classList.contains(arguments[i]) !== (op === 'add')) el.classList[op](arguments[i]);
  }

  // ######## Match tab: show that a search is running, and let it be stopped ########
  // ABS 3 runs a search as a "server action" with no way out, and holds every later action
  // back until it has answered. Stop cancels the request and answers "no results" in its place.
  let nh3MtRun = null; // { form, stop, start, by }
  const NH3_MT_EMPTY = '0:{"a":"$@1","q":"","i":false}\n1:[]\n';
  function nh3MatchForm() {
    const f = document.querySelector('.modal.modal-bg div.flex-col.overflow-y-auto > form.shrink-0');
    return f && f.querySelector('input') && f.querySelector('button[type="submit"]') ? f : null;
  }
  (function nh3MatchFetch() {
    const next = window.fetch;
    window.fetch = function (input, init) {
      let args = null, form = null;
      try {
        if (init && init.method === 'POST' && typeof init.body === 'string' && new Headers(init.headers).get('next-action')) {
          form = nh3MatchForm();
          const a = form && JSON.parse(init.body);
          const titles = form ? [...form.querySelectorAll('input')].map((i) => i.value) : [];
          // books: provider, title, author, item id. Podcasts: just the words
          if (Array.isArray(a) && (a.length === 4 ? titles.includes(a[1]) : a.length === 1 && !!a[0] && titles.includes(a[0]))) args = a;
        }
      } catch (e) { args = null; }
      if (!args) return next.apply(this, arguments);
      const ctl = new AbortController();
      const opts = Object.assign({}, init, { signal: ctl.signal });
      const box = form.parentElement;
      box.classList.remove('nh3-mt-stopped');
      return new Promise((resolve, reject) => {
        const run = { form: form, start: Date.now(), by: '' };
        const done = () => { if (nh3MtRun === run) nh3MtRun = null; clearInterval(run.iv); };
        const dd = args.length === 4 && form.querySelector('.w-40 button');
        if (dd) run.by = [...dd.querySelectorAll('span')].map((x) => (x.children.length || /material/.test(x.className) ? '' : x.textContent.trim())).filter(Boolean)[0] || '';
        run.stop = () => {
          done();
          resolve(new Response(NH3_MT_EMPTY, { status: 200, headers: { 'Content-Type': 'text/x-component' } }));
          ctl.abort();
          box.style.setProperty('--nh3-mt-msg', JSON.stringify(panelT().mtStopped));
          box.classList.add('nh3-mt-stopped');
        };
        nh3MtRun = run;
        // left the tab or closed the window: nobody is waiting for this answer any more
        run.iv = setInterval(() => { if (!form.isConnected) run.stop(); else nh3MatchPaint(); }, 250);
        // the whole answer is read here: it starts arriving before the search is over
        next(input, opts).then((r) => r.text().then((t) => { done(); resolve(new Response(t, { status: r.status, statusText: r.statusText, headers: r.headers })); }))
          .catch((e) => { done(); reject(e); });
      });
    };
  })();
  function nh3MatchPaint() {
    const run = nh3MtRun;
    if (!run) return;
    const host = [...run.form.parentElement.children].find((x) => x !== run.form && x.matches('.flex-1.items-center.justify-center'));
    if (!host) return;
    let w = host.querySelector('.nh3-mt-wait');
    if (!w) {
      const T = panelT();
      w = document.createElement('div');
      w.className = 'nh3-mt-wait';
      w.innerHTML = '<span class="nh3-mt-spin" aria-hidden="true"></span><div class="nh3-mt-txt" role="status"></div><div class="nh3-mt-sec" aria-hidden="true"></div><button type="button" class="nh3-btn nh3-mt-stop"></button>';
      w.querySelector('.nh3-mt-txt').textContent = T.gsSearching;
      const b = w.querySelector('button');
      b.textContent = T.cmStop;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (nh3MtRun) nh3MtRun.stop(); });
      host.appendChild(w);
    }
    const s = Math.floor((Date.now() - run.start) / 1000);
    const t = (run.by ? run.by + ' \u00b7 ' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const el = w.querySelector('.nh3-mt-sec');
    if (el.textContent !== t) el.textContent = t;
  }

  // The cover size buttons (bottom right) tell only ABS's own cards. Hand the number to ours.
  function nh3Zoom() {
    const p = document.querySelector('div.fixed.z-60 [role="group"] > p[aria-live]');
    const px = p && p.offsetParent !== null ? parseInt(p.textContent, 10) : 0;
    const z = String(px >= 60 && px <= 220 ? Math.round(px / 120 * 1000) / 1000 : 1);
    const st = document.documentElement.style;
    if (st.getPropertyValue('--nh3-zoom') === z) return;
    st.setProperty('--nh3-zoom', z);
    // big covers need the sharper picture
    if (nh3ZoomBig()) document.querySelectorAll('#nh-col-grid img[src*="width=300"]').forEach((i) => { i.src = i.src.replace('width=300', 'width=600'); });
  }
  function nh3ZoomBig() { return (parseFloat(document.documentElement.style.getPropertyValue('--nh3-zoom')) || 1) > 1.2; }
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('div.fixed.z-60 [role="group"] button')) { requestAnimationFrame(nh3Zoom); setTimeout(nh3Zoom, 60); }
  });

  function nh3Run() {
    const safe = (fn) => {
      try { fn(); } catch (e) {
        if (!nh3Warned[fn.name]) { nh3Warned[fn.name] = 1; try { console.warn('[NanoHive] ' + fn.name + ' failed:', e); } catch (e2) {} }
      }
    };
    if (/\/login\/?$/.test(location.pathname)) return;
    // the ported features read the user (NH3.user) synchronously: wait for it once
    if (!NH3.user) { NH3.me().then((u) => { if (u) NH3.schedule(); }); return; }
    if (!NH3.libs && !nh3Warned.__libs) { nh3Warned.__libs = 1; NH3.libraries().then((l) => { NH3.libs = l; if (!l.length) nh3Warned.__libs = 0; }); }
    safe(nhStartPage);
    safe(nh3GearButton);
    safe(nhSelGuard);
    if (!nh3PageHydrated()) return; // the heartbeat comes back in a second
    safe(nh3SettingsNav);
    safe(nh3BookPage);
    safe(nh3CoverColours);
    safe(manageCinematic);
    safe(nh3CardRatings);
    safe(nh3Home);
    safe(nhLibFilter);
    safe(nh3LfPark);
    safe(nh3Stats);
    safe(nhLibraryStats);
    safe(nhAutoplaySeries);
    safe(nhSeriesHeader);
    safe(nh3SeriesCards);
    safe(nhNarratorsPage);
    safe(nh3Zoom);
    safe(nhCollectionsLanding);
    safe(nhAuthorsBar);
    safe(nhUsersPage);
    safe(nhUserEditModal);
    safe(nhEditModalGoodreads);
    safe(nhCollectionPage);
    safe(nhCoverModeClass);
    safe(nhHomeOrderSync);
    safe(nhDpRouteGuard);
    safe(nh3AccountPhoto);
    safe(nh3SearchPh);
    safe(nhGlobalSearch);
    safe(nhReportsBadge);
    safe(nhAmfBadge);
    safe(nhAmfGoto);
    safe(nhAccountReports);
    if (NH3.route().name !== 'account-stats') safe(nhStatsScoreboard); // its own teardown off the page
    // the shared stores the ranking and "who's reading" read from
    safe(nhFamilyStatsSync);
    safe(nhFsAdminSeed);
    safe(nhFamilyProgressSync);
    safe(nhPgAdminSeed);
    safe(nhCmSyncTick);
  }
  NH3.onChange(nh3Run);
})();
