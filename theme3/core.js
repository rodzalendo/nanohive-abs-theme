/* NanoHive ABS 3 - Core look  v0.9.1  (injected build) */

/* Runs inline in <head> on ABS 3 (the React/Next.js web client), before ABS
   paints anything. The proxy only inlines this file when the upstream is ABS 3
   (nginx $nh_flavor); ABS 2 keeps getting theme/.

   What this does:
   - resolves the look (user save > admin server defaults > env > built-in),
     with the SAME settings keys as the ABS 2 theme, so an ABS upgrade keeps
     everyone's palette, accent and font
   - paints it by overriding ABS 3's own color tokens (--tc-*), which every
     surface reads, instead of chasing component classes
   - on ABS's light theme every palette has a light twin (LIGHTS)
   - swaps the icon font for one of three other sets (theme3/icons)

   Rules for this bundle: never touch the DOM React renders before hydration
   (app.js waits for it), and keep the CSS on tokens, aria labels, roles and
   stable hrefs, not on generated ids. */

(function () {
  'use strict';
  // The proxy sets this from the page itself (/_next/ assets in <head>). If it is
  // not ABS 3 after all, stand down rather than restyle a page we do not know.
  if (!window.__NH_V3) return;

  // Every setting the ABS 2 theme has, same keys and defaults, so a server
  // moving to ABS 3 keeps everyone's saved choices.
  var DEFAULTS = {
    appName: '', showLogoText: true, colorizeLogo: false, logoUrl: '',
    accentColor: '#e0c27a', baseTheme: 'warm', mainFont: 'Merriweather', fontScale: 1.0,
    carouselTiming: 15,
    hideRailSeries: false, hideRailCollections: false, hideRailAuthors: false, hideRailNarrators: false, hideRailStats: false,
    hideHomeRecentlyAdded: false, hideHomeRecentSeries: false, hideHomeContinueSeries: false,
    hideHomeListenAgain: false, hideHomeDiscover: false, hideHomeNewAuthors: false,
    showCustomRecentSeries: true, recentSeriesCount: 12, customSeriesCards: true, showHeroCarousel: true,
    usersSort: 'time',
    familyStats: true, shareReading: true, shareRatingName: true, shareRatings: true,
    hcSync: false, hcKey: '', grDone: '', sgDone: '',
    narratorsCards: true, collectionsPages: true, usersCards: true, statsRanking: true, communityRatings: true,
    accountPhoto: true, cinematicBg: true, pageTransitions: true, bgMotion: true,
    continueReadingMode: 'combine',
    showRateFinished: true, showMarkFinished: true,
    autoplaySeries: false, finishedTools: true,
    homeOrder: [],
    showRatings: true, showCardRatings: true, ratingLibs: {}, starStep: 0.5,
    globalSearch: true, startPage: '', seriesProgressBadge: true, modernFilters: true,
    libViews: {}, seriesCoverMode: 'grid', bookSites: null,
    iconSet: 'classic', coverColors: true, showUpNext: true, showGoal: true, yearGoal: 0, themeMode: '', reader: null,
    keepSpeed: true, resumeBack: 5, latestHide: false, joinVersions: true,
    mkShape: 'round', mkFin: 'check', mkDnf: 'book_off', mkPrg: '', mkFinC: '', mkDnfC: '', mkPrgC: '', mkBar: true
  };
  var CFG = (window.NH_CONFIG && typeof window.NH_CONFIG === 'object') ? window.NH_CONFIG : {};
  var SRV = (window.NH_SERVER_CONFIG && typeof window.NH_SERVER_CONFIG === 'object') ? window.NH_SERVER_CONFIG : {};
  // Admin-saved server defaults, minus what must never become everyone's default:
  // the old build stamp, the personal consent switches, the personal Hardcover key
  // and the Goodreads helper address (a server fact, not a look). Same rules as ABS 2.
  var PERSONAL = ['themeVersion', 'familyStats', 'shareReading', 'shareRatingName', 'shareRatings', 'hcSync', 'hcKey', 'grDone', 'sgDone', 'goodreadsUrl', 'yearGoal', 'reader', 'themeMode'];
  var SRVUI = {};
  Object.keys(SRV).forEach(function (k) { if (PERSONAL.indexOf(k) === -1) SRVUI[k] = SRV[k]; });
  // Admin kill switches win over personal settings; redesigned pages are the admin's call.
  var LOCKS = { lockRatings: 'showRatings', lockCardRatings: 'showCardRatings', lockGlobalSearch: 'globalSearch', lockHeroCarousel: 'showHeroCarousel' };
  var PAGES = ['narratorsCards', 'collectionsPages', 'usersCards', 'statsRanking', 'accountPhoto', 'cinematicBg', 'pageTransitions', 'communityRatings'];
  // everyone's own choice too; only the admin's OFF is final
  var PAGES_OWN = ['cinematicBg', 'pageTransitions'];
  function forcedPage(k) { return PAGES_OWN.indexOf(k) >= 0 ? SRVUI[k] === false : Object.prototype.hasOwnProperty.call(SRVUI, k); }

  // what the proxy may write into the page before first paint (njs look(), keep in step)
  var LOOK_KEYS = ['baseTheme', 'accentColor', 'mainFont', 'fontScale', 'iconSet', 'colorizeLogo', 'showLogoText'];

  function copy(v) { return (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v; }
  function baseSettings() {
    var o = {};
    [DEFAULTS, CFG, SRVUI].forEach(function (src) { Object.keys(src).forEach(function (k) { if (k !== 'themeVersion') o[k] = copy(src[k]); }); });
    return o;
  }
  function keyFor(uid) { return uid ? 'nh-settings:' + uid : 'nh-settings'; }
  // One user's saved diff. The pre-per-user shared blob is claimed ONCE by the
  // first account that signs in, and old full dumps are turned into diffs,
  // exactly like ABS 2 does.
  function readSaved(uid) {
    var raw = null;
    try { raw = localStorage.getItem(keyFor(uid)); } catch (e) {}
    if (raw === null && uid) {
      try {
        if (!localStorage.getItem('nh-settings-claimed')) {
          var legacy = localStorage.getItem('nh-settings');
          if (legacy) {
            localStorage.setItem(keyFor(uid), legacy);
            localStorage.setItem('nh-settings-claimed', uid);
            localStorage.setItem('nh-settings-ts:' + uid, String(Date.now()));
            raw = legacy;
          }
        }
      } catch (e) {}
    }
    var saved = {};
    try { saved = JSON.parse(raw || '{}') || {}; } catch (e) {}
    // The proxy writes this user's look (as last saved on any device) into the page, so a
    // browser that has not caught up yet still paints it right the first time. app.js
    // brings over the rest of the settings a moment later.
    var look = window.NH_USER_LOOK, mineTs = 0;
    try { mineTs = parseInt(localStorage.getItem('nh-settings-ts:' + uid), 10) || 0; } catch (e) {}
    if (uid && uid === cleanUid(window.NH_USER_ID) && look && look.s && look.ts > mineTs) {
      LOOK_KEYS.forEach(function (k) { delete saved[k]; });
      Object.keys(look.s).forEach(function (k) { if (LOOK_KEYS.indexOf(k) >= 0) saved[k] = look.s[k]; });
      if (!saved._v) saved._v = 2;
    }
    if (saved && !saved._v && Object.keys(saved).length >= 20) {
      var b = baseSettings(), kept = { _v: 2 };
      Object.keys(saved).forEach(function (k) {
        if (k === '_v' || k === 'themeVersion' || !(k in b)) return;
        if (JSON.stringify(saved[k]) !== JSON.stringify(b[k])) kept[k] = saved[k];
      });
      try { localStorage.setItem(keyFor(uid), JSON.stringify(kept)); } catch (e) {}
      saved = kept;
    }
    delete saved._v;
    delete saved.themeVersion;
    return saved;
  }
  function resolve(uid) {
    var s = baseSettings();
    var saved = readSaved(uid);
    Object.keys(saved).forEach(function (k) { s[k] = copy(saved[k]); });
    Object.keys(LOCKS).forEach(function (lk) { if (SRVUI[lk]) s[LOCKS[lk]] = false; });
    PAGES.forEach(function (k) { if (forcedPage(k)) s[k] = SRVUI[k] !== false; });
    return s;
  }

  // Same palettes as the ABS 2 theme (theme/nh-early.js THEMES). Keep in step.
  var THEMES = {
    warm:    { canvas: '#181512', rail: '#120f0d', raised: '#221e1a', rgb: '24, 21, 18' },
    slate:   { canvas: '#111625', rail: '#0d111c', raised: '#1a2238', rgb: '17, 22, 37' },
    black:   { canvas: '#080808', rail: '#050505', raised: '#141414', rgb: '8, 8, 8' },
    navy:    { canvas: '#0a111a', rail: '#070c12', raised: '#101b29', rgb: '10, 17, 26' },
    mocha:   { canvas: '#231c18', rail: '#1c1613', raised: '#2e2520', rgb: '35, 28, 24' },
    pine:    { canvas: '#121a15', rail: '#0e1410', raised: '#19241d', rgb: '18, 26, 21' },
    plum:    { canvas: '#1a1320', rail: '#140e19', raised: '#261b2e', rgb: '26, 19, 32' },
    crimson: { canvas: '#1d1212', rail: '#160d0d', raised: '#2b1b1b', rgb: '29, 18, 18' },
    ocean:   { canvas: '#0b1618', rail: '#081011', raised: '#122124', rgb: '11, 22, 24' },
    sand:    { canvas: '#1c1814', rail: '#15120f', raised: '#2a241d', rgb: '28, 24, 20' },
    steel:   { canvas: '#13171c', rail: '#0e1114', raised: '#1e242b', rgb: '19, 23, 28' },
    wine:    { canvas: '#1a1014', rail: '#140c0f', raised: '#281820', rgb: '26, 16, 20' }
  };

  // The light twin of every palette, used when ABS's own theme is set to light.
  var LIGHTS = {
    warm:    { canvas: '#f7f3ec', rail: '#efe9df', raised: '#fffdf9', rgb: '247, 243, 236' },
    slate:   { canvas: '#eff3fa', rail: '#e3e9f5', raised: '#fbfcff', rgb: '239, 243, 250' },
    black:   { canvas: '#ffffff', rail: '#f4f4f4', raised: '#fafafa', rgb: '255, 255, 255' },
    navy:    { canvas: '#ecf3fa', rail: '#dde9f5', raised: '#fafdff', rgb: '236, 243, 250' },
    mocha:   { canvas: '#f4ece4', rail: '#eadfd3', raised: '#fdf9f5', rgb: '244, 236, 228' },
    pine:    { canvas: '#edf5ef', rail: '#dfebe2', raised: '#fafdfb', rgb: '237, 245, 239' },
    plum:    { canvas: '#f5f0f9', rail: '#eae1f1', raised: '#fdfbff', rgb: '245, 240, 249' },
    crimson: { canvas: '#faf0ef', rail: '#f3e2e0', raised: '#fffbfa', rgb: '250, 240, 239' },
    ocean:   { canvas: '#eaf5f6', rail: '#dae9eb', raised: '#fafeff', rgb: '234, 245, 246' },
    sand:    { canvas: '#fbf5e6', rail: '#f3ead3', raised: '#fffdf6', rgb: '251, 245, 230' },
    steel:   { canvas: '#f1f3f6', rail: '#e4e8ed', raised: '#fcfdfe', rgb: '241, 243, 246' },
    wine:    { canvas: '#faf0f4', rail: '#f2e1e8', raised: '#fffbfd', rgb: '250, 240, 244' }
  };

  // Per-user settings key, exactly like the ABS 2 theme ('nh-settings:<userId>').
  // ABS 3 keeps no token where page scripts can read it, so the proxy writes the
  // user id into the page (window.NH_USER_ID, from the login cookie). Right after
  // a login ABS 3 does not reload the page, so app.js asks the proxy (/_nh/uid)
  // and calls NH3.repaint() with the id.
  function cleanUid(x) { return (typeof x === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(x)) ? x : ''; }

  // The phone's status bar and Chrome's own bar take the page's colour (ABS 3 has a fixed
  // grey there). The first such tag in the page counts, so ours goes on top of ABS's.
  var tones = null;
  function tint() {
    var c = tones && tones[document.documentElement.classList.contains('theme-light') ? 1 : 0], m = document.getElementById('nh3-tone');
    if (!c || !document.head) return;
    if (!m) { m = document.createElement('meta'); m.id = 'nh3-tone'; m.setAttribute('name', 'theme-color'); document.head.insertBefore(m, document.head.firstChild); }
    if (m.getAttribute('content') !== c) m.setAttribute('content', c);
  }

  function paint(uid) {
    var settingsKey = keyFor(uid);
    var all = resolve(uid);

    var s = all;
    s.logoUrl = String(s.logoUrl || '').trim();
    s.appName = String(s.appName || '');
    if (!/^#[0-9a-f]{6}$/i.test(s.accentColor)) s.accentColor = DEFAULTS.accentColor;
    var scale = parseFloat(s.fontScale);
    if (!(scale >= 0.7 && scale <= 1.6)) scale = 1;
    // Only a real image source counts (#28), same rule as ABS 2.
    if (!/^(https?:\/\/\S+|data:image\/[a-z0-9.+-]+[;,]\S*|\/[^/\s]\S*)$/i.test(s.logoUrl)) s.logoUrl = '';
    var font = String(s.mainFont || DEFAULTS.mainFont).replace(/[^A-Za-z0-9 ]/g, '').trim() || DEFAULTS.mainFont;
    var t = THEMES[s.baseTheme] || THEMES.warm;
    var lt = LIGHTS[s.baseTheme] || LIGHTS.warm;

    var icons = ['line', 'light', 'solid', 'duo', 'pixel', 'sketch', 'stamp'].indexOf(s.iconSet) >= 0 ? s.iconSet : 'classic';

    var rgb = function (hex) {
      var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return m ? parseInt(m[1], 16) + ', ' + parseInt(m[2], 16) + ', ' + parseInt(m[3], 16) : '224, 194, 122';
    };
    var acc = rgb(s.accentColor);

    // Readable text on the accent: whichever of dark ink and white stands out more.
    var ink = (function () {
      var c = String(acc).split(',').map(function (v) { v = Number(v) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      var l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      return (l + 0.05) / 0.0567 >= 1.05 / (l + 0.05) ? '#14110d' : '#ffffff';
    })();

    // CSS is built from plain strings on purpose: no template literal, so a stray
    // backtick can never cut the stylesheet short (the ABS 2 core.js trap).
    var css = [
      /* --- our design vars, same names as the ABS 2 theme ------------------- */
      ':root{',
      '--nh-canvas:' + t.canvas + ';--nh-rail:' + t.rail + ';--nh-raised:' + t.raised + ';--nh-bg-rgb:' + t.rgb + ';',
      '--nh-amber:' + s.accentColor + ';--nh-amber-rgb:' + acc + ';--nh-amber-ink:' + ink + ';',
      '--nh-amber-hover:rgba(' + acc + ', 0.88);--nh-amber-tint:rgba(' + acc + ', 0.12);--nh-amber-shadow:rgba(' + acc + ', 0.30);',
      '--nh-text-1:#f4eee2;--nh-text-2:#d8cfc2;--nh-muted:#9a9085;--nh-muted-2:#8a8075;',
      // accent as text and as stars, and the hero dots: light pages get deeper ones (below)
      '--nh-amber-text:var(--nh-amber);--nh-amber-star:var(--nh-amber);--nh-dot:rgba(255,255,255,0.2);',
      '--nh-hairline:rgba(255,255,255,0.06);--nh-hairline-lit:rgba(255,255,255,0.14);',
      '--nh-serif:"' + font + '","Spectral",Georgia,serif;',
      '--nh-font-scale:' + scale + ';',
      /* accent on the spots ABS paints yellow (progress bars, active markers) */
      '--color-yellow-300:rgba(' + acc + ', 0.88);--color-yellow-400:' + s.accentColor + ';--color-yellow-500:' + s.accentColor + ';',
      '}',

      /* the listening heatmap ramps in the accent instead of green (beats ABS's .theme-* blocks) */
      ':root:is(.theme-dark,.theme-black,.theme-light){',
      '--heatmap-intensity-1:rgba(' + acc + ', 0.28);--heatmap-intensity-2:rgba(' + acc + ', 0.5);--heatmap-intensity-3:rgba(' + acc + ', 0.75);--heatmap-intensity-4:' + s.accentColor + ';--heatmap-outline-fill:rgba(' + acc + ', 0.35);',
      '}',
      /* --- ABS 3 color tokens, dark and black: our palette -------------------- */
      ':root:is(.theme-dark,.theme-black){',
      '--tc-primary:' + t.rail + ';',
      '--tc-primary-hover:' + t.raised + ';',
      '--tc-background:' + t.canvas + ';',
      '--tc-background-hover:rgba(255,255,255,0.07);',
      '--tc-background-read-only:' + t.raised + ';',
      '--tc-background-disabled:' + t.raised + ';',
      '--tc-foreground:var(--nh-text-1);',
      '--tc-foreground-muted:var(--nh-text-2);',
      '--tc-foreground-subdued:var(--nh-muted);',
      '--tc-border:rgba(255,255,255,0.08);',
      '--tc-button-selected-bg:' + t.raised + ';',
      '--tc-dropdown-item-hover:rgba(255,255,255,0.06);',
      '--tc-dropdown-item-focused:rgba(255,255,255,0.10);',
      '--tc-dropdown-item-selected:var(--nh-amber);',
      '--tc-dropdown-menu-border:var(--nh-hairline-lit);',
      '--tc-nav-item-hover:rgba(255,255,255,0.05);',
      '--tc-nav-item-selected:var(--nh-amber-tint);',
      '--tc-table-header-bg:' + t.raised + ';',
      '--tc-table-row-bg-even:rgba(255,255,255,0.025);',
      '--tc-table-row-bg-hover:rgba(255,255,255,0.05);',
      // v2's ambient glow (AMBIENT BLURRY BACKGROUND): accent light from the top right
      '--nh3-ambient:radial-gradient(circle at 80% 0%, rgba(' + acc + ', 0.30) 0%, transparent 70%), radial-gradient(circle at 20% 100%, rgba(' + t.rgb + ', 1) 0%, ' + t.canvas + ' 80%);--tc-page-gradient:var(--nh3-ambient);',
      '--tc-modal-content-box-shadow:0 18px 50px rgba(0,0,0,0.55);',
      '--tc-shadow-media-player:0 -10px 30px rgba(0,0,0,0.45);',
      '--tc-track-bg:rgba(255,255,255,0.12);',
      '--tc-track-progress:var(--nh-amber);',
      '--heatmap-bg-color:' + t.canvas + ';',
      'color-scheme:dark;',
      '}',

      /* --- light: the palette's light twin, with dark ink ---------------------- */
      ':root.theme-light{',
      '--nh-canvas:' + lt.canvas + ';--nh-rail:' + lt.rail + ';--nh-raised:' + lt.raised + ';--nh-bg-rgb:' + lt.rgb + ';',
      '--tc-primary:' + lt.rail + ';--tc-primary-hover:' + lt.raised + ';--tc-background:' + lt.canvas + ';',
      '--tc-background-read-only:' + lt.rail + ';--tc-background-disabled:' + lt.rail + ';',
      '--tc-foreground:var(--nh-text-1);--tc-foreground-muted:var(--nh-muted);--tc-foreground-subdued:var(--nh-muted-2);',
      '--tc-border:rgba(0,0,0,0.13);--tc-button-selected-bg:' + lt.raised + ';',
      '--tc-dropdown-item-hover:rgba(0,0,0,0.05);--tc-dropdown-item-focused:rgba(0,0,0,0.08);--tc-dropdown-item-selected:var(--nh-amber-text);--tc-dropdown-menu-border:rgba(0,0,0,0.14);',
      '--tc-nav-item-hover:rgba(0,0,0,0.05);--tc-nav-item-selected:rgba(' + acc + ', 0.24);',
      '--tc-table-header-bg:' + lt.rail + ';--tc-table-row-bg-even:rgba(0,0,0,0.02);--tc-table-row-bg-hover:rgba(0,0,0,0.045);',
      '--tc-track-bg:rgba(0,0,0,0.14);--tc-track-progress:var(--nh-amber-star);',
      '--nh3-ambient:radial-gradient(circle at 80% 0%, rgba(' + acc + ', 0.22) 0%, transparent 62%), linear-gradient(180deg, ' + lt.canvas + ', ' + lt.canvas + ');--tc-page-gradient:var(--nh3-ambient);',
      '--nh-text-1:#1f1a14;--nh-text-2:#3b342c;--nh-text-3:#4a4239;--nh-muted:#6b6258;--nh-muted-2:#6c6257;',
      '--nh-hairline:rgba(0,0,0,0.08);--nh-hairline-lit:rgba(0,0,0,0.16);',
      '--nh-ctl-bg:rgba(0,0,0,0.04);--nh-ctl-bg-hi:rgba(0,0,0,0.08);',
      '--nh-tile-sh:0 8px 20px rgba(0,0,0,0.12);--nh-tile-sh-hi:0 14px 28px rgba(0,0,0,0.18);--nh-tile-bd-hi:rgba(0,0,0,0.22);',
      '--nh-glass-bg:linear-gradient(158deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.7) 100%);--nh-glass-edge:inset 0 1px 0 rgba(255,255,255,0.6);',
      '--nh-raised-hover:#f1ece4;--nh-icon-base:#6b6258;--nh-appbar-bg:rgba(' + lt.rgb + ', 0.72);--nh-dot:rgba(0,0,0,0.18);',
      // the accent is a light colour: as text it needs to be a lot deeper to read on white
      '--nh-amber-text:color-mix(in srgb, var(--nh-amber) 55%, #000);--nh-amber-star:color-mix(in srgb, var(--nh-amber) 82%, #000);',
      'color-scheme:light;',
      '}',

      /* the carousel on a light page: same layout, the cover as a pale wash and dark words */
      ':root.theme-light .nh-hero-banner{box-shadow:0 14px 34px rgba(60,48,32,0.16), inset 0 0 0 1px rgba(255,255,255,0.55) !important;}',
      ':root.theme-light .nh-hero-banner .nh-hero-bg{filter:blur(60px) brightness(1.25) saturate(1.6) !important;opacity:.42;}',
      ':root.theme-light .nh-hero-banner :is(.nh-hero-title,.nh-hero-author,.nh-hero-desc){text-shadow:none !important;}',
      ':root.theme-light .nh-hero-banner .nh-hero-title{color:var(--nh-text-1) !important;}',
      ':root.theme-light .nh-hero-banner :is(.nh-hero-author,.nh-hero-desc,div:has(> .nh-hero-prog-left)){color:var(--nh-text-2) !important;}',
      ':root.theme-light .nh-hero-banner > div:has(> .nh-hero-title) > div:first-child{color:var(--nh-amber-text) !important;}',
      ':root.theme-light .nh-hero-banner .nh-hero-tags > span{background:rgba(255,255,255,0.55) !important;border-color:rgba(0,0,0,0.12) !important;color:var(--nh-text-1) !important;}',
      ':root.theme-light .nh-hero-banner div:has(> .nh-hero-prog){background:rgba(0,0,0,0.14) !important;}:root.theme-light .nh-hero-banner .nh-hero-prog{background:var(--nh-amber-star) !important;}',
      ':root.theme-light .nh-hero-banner .nh-hero-cover{box-shadow:0 14px 34px rgba(40,30,18,0.32) !important;}',
      ':root.theme-light .nh-hero-banner .nh-hero-x{background:rgba(255,255,255,0.7);color:var(--nh-text-1);border-color:rgba(0,0,0,0.14);}:root.theme-light .nh-hero-banner .nh-hero-x:hover{background:#fff;color:#000;border-color:rgba(0,0,0,0.3);}',

      /* --- icon sets: same code points and names as ABS's Material Symbols (build3/icons).
         app.js marks the few names a set does not have (nhi-x), those stay Material ------- */
      // the crossed-out book (did not finish) is ours: Material has none. One code point, the other sets draw their own
      '@font-face{font-family:"NH Extra";src:url(/_nh/v3/icons/extra.woff2?3) format("woff2");font-display:block;unicode-range:U+F0001-F0002;}',
      icons === 'classic' ? '.material-symbols{font-family:"Material Symbols Rounded","NH Extra" !important;}' : [
        '@font-face{font-family:"NH Icons";src:url(/_nh/v3/icons/' + icons + '.woff2?5) format("woff2");font-display:block;}',
        '@font-face{font-family:"NH Icons Solid";src:url(/_nh/v3/icons/' + (/pixel|sketch|stamp/.test(icons) ? icons + '-solid' : 'solid') + '.woff2?5) format("woff2");font-display:block;}',
        ':root{--nh-icons:"NH Icons","Material Symbols Rounded";}',
        '.material-symbols:not(.nhi-x){font-family:"NH Icons","Material Symbols Rounded" !important;font-weight:normal !important;font-feature-settings:"liga";}',
        '.material-symbols.nhi-s{font-family:"NH Icons Solid","Material Symbols Rounded" !important;}'
      ].join(''),

      /* --- type ---------------------------------------------------------------- */
      'html{font-size:calc(16px * var(--nh-font-scale));}',
      // page and section titles in the serif, like ABS 2
      'h1,h2.grow.font-bold{font-family:var(--nh-serif);font-weight:500;letter-spacing:-0.01em;}',
      'h2.grow.font-bold{font-size:1.35em;}',

      /* --- buttons ABS paints green: the accent instead ----------------------- */
      ':is(button,a).bg-success,.bg-accent{background-color:var(--nh-amber) !important;color:var(--nh-amber-ink) !important;}',
      ':is(button,a).bg-success:hover,.bg-accent:hover{background-color:var(--nh-amber-hover) !important;}',

      /* --- side rail ----------------------------------------------------------- */
      '.box-shadow-side{background-color:var(--nh-rail) !important;box-shadow:none !important;border-inline-end:1px solid var(--nh-hairline);}',
      // v2 LEFT NAV RAIL values: 4rem pills, 1.6rem icons, small labels
      '.box-shadow-side nav a{border-bottom:0 !important;margin:2px 6px;width:calc(100% - 12px) !important;height:4rem !important;border-radius:12px;color:var(--nh-muted-2) !important;background-color:transparent;transition:background-color .15s, color .15s;}',
      '.box-shadow-side nav a > span.truncate{font-size:0.72rem !important;line-height:1.1 !important;letter-spacing:0.01em !important;margin-top:3px !important;}',
      '.box-shadow-side nav a > span.shrink-0{color:var(--nh-icon-base);transition:color .15s ease;}',
      '.box-shadow-side nav a > span.shrink-0 > svg{width:1.6rem;height:1.6rem;}',
      '.box-shadow-side nav a > span.shrink-0 > :is(.material-symbols,.abs-icons){font-size:1.6rem !important;}',
      '.box-shadow-side nav a:hover{background-color:rgba(255,255,255,0.06) !important;color:var(--nh-text-1) !important;}',
      '.box-shadow-side nav a:hover > span.shrink-0{color:var(--nh-text-1);}',
      ':root:is(.theme-dark,.theme-black) .box-shadow-side nav a.bg-nav-item-selected{background-color:var(--nh-amber-tint) !important;color:var(--nh-amber) !important;}',
      ':root:is(.theme-dark,.theme-black) .box-shadow-side nav a.bg-nav-item-selected > span.shrink-0{color:var(--nh-amber);}',
      // v2's icons (RAIL_ICONS), painted from CSS so React's own icon is only hidden
      (function () {
        var out = [];
        [['a:first-child', 'home'], ['a[href$="/items"]', 'menu_book'], ['a[href$="/series"]', 'layers'], ['a[href$="/collections"]', 'collections_bookmark'], ['a[href$="/authors"]', 'groups'], ['a[href$="/narrators"]', 'mic'], ['a[href$="/stats"]', 'bar_chart']].forEach(function (g) {
          var at = '.box-shadow-side nav > ' + g[0] + ' > span.shrink-0';
          out.push(at + ' > *{display:none !important;}');
          out.push(at + '::before{content:"' + g[1] + '";font-family:var(--nh-icons,"Material Symbols Rounded"),"Material Symbols Outlined","Material Icons";font-size:1.6rem;font-weight:normal;font-style:normal;line-height:1;letter-spacing:normal;text-transform:none;white-space:nowrap;direction:ltr;font-feature-settings:"liga";-webkit-font-smoothing:antialiased;display:block;}');
        });
        return out.join('');
      })(),
      // light pages: amber text on a pale pill is hard to read, keep the text dark
      ':root.theme-light .box-shadow-side nav a.bg-nav-item-selected{color:var(--tc-foreground) !important;}',
      // the stock 2px edge marker: the tinted pill already says "you are here"
      '.box-shadow-side nav a > div.absolute.bg-yellow-400{display:none !important;}',
      /* --- phone menu drawer: v2 core.js MOBILE #nh-mobile-drawer, on ABS 3's own drawer --- */
      // the rail rules above size entries for an 80px column; the drawer is a 256px list
      '.box-shadow-side.fixed.z-70{background:linear-gradient(180deg, rgb(var(--nh-bg-rgb)) 0%, rgb(var(--nh-bg-rgb)) 100%) !important;border-inline-end:1px solid var(--nh-hairline-lit,rgba(255,255,255,0.12)) !important;box-shadow:14px 0 44px rgba(0,0,0,0.5) !important;}',
      ':root.theme-light .box-shadow-side.fixed.z-70{box-shadow:14px 0 44px rgba(0,0,0,0.18) !important;}',
      '.box-shadow-side.fixed.z-70 > div.border-b{border-color:var(--nh-hairline) !important;}',
      '.box-shadow-side.fixed.z-70 > div.border-b p.uppercase{color:var(--nh-muted) !important;letter-spacing:0.12em;}',
      '.box-shadow-side.fixed.z-70 > div.border-b h2{font-family:var(--nh-serif);font-weight:500;color:var(--nh-text-1) !important;}',
      '.box-shadow-side.fixed.z-70 nav{gap:2px;padding:10px 12px !important;}',
      '.box-shadow-side.fixed.z-70 nav a{position:relative;height:auto !important;width:100% !important;margin:0 !important;padding:11px 14px !important;gap:14px;border-radius:10px;color:var(--nh-text-2) !important;}',
      '.box-shadow-side.fixed.z-70 nav a > span.shrink-0{margin:0 !important;opacity:0.85;color:inherit !important;}',
      '.box-shadow-side.fixed.z-70 nav a > span.shrink-0::before, .box-shadow-side.fixed.z-70 nav a > span.shrink-0 > :is(.material-symbols,.abs-icons){font-size:1.3rem !important;}',
      '.box-shadow-side.fixed.z-70 nav a > span.shrink-0 > svg{width:1.3rem;height:1.3rem;}',
      '.box-shadow-side.fixed.z-70 nav a > span.truncate{font-family:var(--nh-serif) !important;font-size:0.98rem !important;font-weight:500 !important;line-height:1.3 !important;margin:0 !important;letter-spacing:0 !important;}',
      '.box-shadow-side.fixed.z-70 nav a:hover{background-color:rgba(255,255,255,0.05) !important;color:var(--nh-text-1) !important;}',
      ':root.theme-light .box-shadow-side.fixed.z-70 nav a:hover{background-color:rgba(0,0,0,0.05) !important;}',
      // ABS marks the page you are on with a plain bg-nav-item-hover class here (no hover: prefix)
      '.box-shadow-side.fixed.z-70 nav a.bg-nav-item-hover{background-color:var(--nh-amber-tint,rgba(224,194,122,0.12)) !important;color:var(--nh-amber) !important;}',
      '.box-shadow-side.fixed.z-70 nav a.bg-nav-item-hover::before{content:"";position:absolute;inset-inline-start:0;top:50%;transform:translateY(-50%);width:3px;height:58%;border-radius:0 3px 3px 0;background:var(--nh-amber);}',
      ':root.theme-light .box-shadow-side.fixed.z-70 nav a.bg-nav-item-hover{color:var(--tc-foreground) !important;}',

      /* --- side menu entries the user hid --------------------------------------- */
      (function () {
        var hide = [];
        [['hideRailSeries', 'series'], ['hideRailCollections', 'collections'], ['hideRailAuthors', 'authors'], ['hideRailNarrators', 'narrators'], ['hideRailStats', 'stats']].forEach(function (h) {
          if (s[h[0]] === true) hide.push('nav a[href$="/' + h[1] + '"]');
        });
        return hide.length ? hide.join(',') + '{display:none !important;}' : '';
      })(),

      /* --- logo and app name (app.js swaps the image and text) ----------------- */
      s.showLogoText === false ? ':is(header.box-shadow-appbar a[aria-label], .nh3-drawer-brand) > span.text-xl{display:none !important;}' : '',

      /* --- app bar: translucent over the page --------------------------------- */
      // v2 TOP APPBAR (FROSTED): the bar lets the page glow through
      // one glow for the whole window, as v2's fixed layer: the bar and the page share it
      // v2 put the glow on the page itself and kept the bar see-through, so the cinematic
      // backdrop (#nh-home-bg, fixed behind everything) shows through the frosted bar too
      'body{background-color:var(--nh-canvas) !important;background-image:var(--nh3-ambient) !important;background-attachment:fixed, fixed !important;}',
      'div:has(> header.box-shadow-appbar){background:transparent !important;}',
      '.page-bg-gradient{background-attachment:fixed, fixed;}',
      ':root.theme-light header.box-shadow-appbar{background-color:rgba(var(--nh-bg-rgb), 0.5) !important;}',
      'header.box-shadow-appbar{background-color:rgba(var(--nh-bg-rgb), 0.45) !important;backdrop-filter:blur(28px) saturate(150%);-webkit-backdrop-filter:blur(28px) saturate(150%);border-bottom:1px solid var(--nh-hairline-lit);box-shadow:none !important;}',
      'header.box-shadow-appbar [cy-id="control-wrapper"],header.box-shadow-appbar > div.ms-auto > div:last-child > button{background-color:rgba(255,255,255,0.05) !important;border:1px solid var(--nh-hairline-lit) !important;border-radius:11px !important;color:var(--nh-text-2) !important;}',
      'header.box-shadow-appbar [cy-id="control-wrapper"]:focus-within{background-color:rgba(255,255,255,0.1) !important;border-color:var(--nh-amber) !important;}',

      /* --- our footer line under ABS's version (app.js adds it) --------------- */
      '.nh3-vf{display:block;margin-top:3px;padding:0 2px;text-align:center;font-size:0.625rem;line-height:1.25;color:var(--nh-muted-2);text-decoration:none;overflow-wrap:anywhere;}',
      '.nh3-vf span{display:block;}',
      // ABS gives the rail footer a fixed 4rem; let it grow by our line (the menu above scrolls)
      '.box-shadow-side nav ~ div:has(.nh3-vf){height:auto !important;}',
      '.nh3-vf:hover{color:var(--nh-amber);}'
    ].join('');

    try {
      var st = document.getElementById('nh3-core');
      if (!st) { st = document.createElement('style'); st.id = 'nh3-core'; (document.head || document.documentElement).appendChild(st); }
      st.textContent = css;
      // the marks on covers as they were last time (mine.js makes them), so nothing changes shape after the first paint
      if (!document.getElementById('p3-marks')) {
        var mk = ''; try { mk = localStorage.getItem('nh3-marks:' + uid) || ''; } catch (e) {}
        if (mk) { var ms = document.createElement('style'); ms.id = 'p3-marks'; ms.textContent = mk; (document.head || document.documentElement).appendChild(ms); }
      }
      // ABS's own series cards instead of v2's stacked deck (pages.js and styles.js read this)
      document.documentElement.classList.toggle('nh-stock-series', s.customSeriesCards === false);
      document.documentElement.classList.toggle('nh-still', s.bgMotion === false);

      var families = ['Spectral:wght@400;500;600;700'];
      if (font.toLowerCase() !== 'spectral' && font !== 'OpenDyslexic') families.push(font.replace(/ /g, '+') + ':wght@400;500;600;700');
      var href = 'https://fonts.googleapis.com/css2?family=' + families.join('&family=') + '&display=swap';
      var fl = document.getElementById('nh3-font');
      if (!fl) { fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.id = 'nh3-font'; (document.head || document.documentElement).appendChild(fl); }
      if (fl.getAttribute('href') !== href) fl.setAttribute('href', href);
      if (font === 'OpenDyslexic' && !document.getElementById('nh3-font-od')) { var od = document.createElement('link'); od.rel = 'stylesheet'; od.id = 'nh3-font-od'; od.href = '/_nh/v3/fonts/opendyslexic.css'; (document.head || document.documentElement).appendChild(od); }
    } catch (e) {}

    tones = [t.canvas, lt.canvas];
    tint();
    return { settings: s, theme: t, settingsKey: settingsKey, uid: uid };
  }

  // Store only the keys that differ from the effective defaults, so a later
  // change to the server defaults still reaches everyone (same as ABS 2).
  function diffOf(settings) {
    var b = baseSettings(), diff = { _v: 2 };
    // Values the admin forces (kill switches, redesigned pages) are not the
    // user's choice: storing them would pin them after the admin changes their mind.
    var forced = {};
    Object.keys(LOCKS).forEach(function (lk) { if (SRVUI[lk]) forced[LOCKS[lk]] = 1; });
    PAGES.forEach(function (k) { if (forcedPage(k)) forced[k] = 1; });
    var mine = {};
    try { mine = JSON.parse(localStorage.getItem(keyFor(NH3.uid)) || '{}') || {}; } catch (e) {}
    Object.keys(settings).forEach(function (k) {
      if (forced[k]) { if (mine[k] !== undefined) diff[k] = mine[k]; return; }
      if (JSON.stringify(settings[k]) !== JSON.stringify(b[k])) diff[k] = settings[k];
    });
    return diff;
  }

  // Shared with the other theme3 files (they run at the end of <body>).
  var cur = paint(cleanUid(window.NH_USER_ID));
  var NH3 = window.NH3 = { cfg: CFG, srv: SRV, srvUi: SRVUI, defaults: DEFAULTS, themes: THEMES, lights: LIGHTS, locks: LOCKS, pagesKeys: PAGES, pagesOwn: PAGES_OWN, saveHooks: [], repaintHooks: [] };
  var adopt = function (c) { NH3.settings = c.settings; NH3.theme = c.theme; NH3.settingsKey = c.settingsKey; NH3.uid = c.uid; return c; };
  adopt(cur);
  NH3.tint = tint;
  NH3.goodreadsUrl = String(SRV.goodreadsUrl || '');
  NH3.isLocked = function (key) { return (PAGES_OWN.indexOf(key) >= 0 && SRVUI[key] === false) || Object.keys(LOCKS).some(function (lk) { return LOCKS[lk] === key && !!SRVUI[lk]; }); };
  NH3.baseSettings = baseSettings;
  NH3.repaint = function (newUid) {
    var c = adopt(paint(cleanUid(newUid === undefined ? NH3.uid : newUid)));
    NH3.repaintHooks.forEach(function (fn) { try { fn(c.settings); } catch (e) {} });
    return c;
  };
  // NH3.save({ key: value, ... }) or NH3.save() after editing NH3.settings in place.
  NH3.save = function (patch) {
    if (patch) Object.keys(patch).forEach(function (k) { NH3.settings[k] = patch[k]; });
    var diff = diffOf(NH3.settings);
    var ts = Date.now();
    try {
      localStorage.setItem(keyFor(NH3.uid), JSON.stringify(diff));
      localStorage.setItem('nh-settings-ts:' + NH3.uid, String(ts));
    } catch (e) {}
    NH3.repaint();
    NH3.saveHooks.forEach(function (fn) { try { fn(diff, ts); } catch (e) {} });
  };
  // A diff that came from elsewhere (the server copy of this user's settings).
  NH3.adopt = function (diff, ts) {
    var clean = {};
    Object.keys(diff || {}).forEach(function (k) { if (k !== '_v' && k !== 'themeVersion') clean[k] = diff[k]; });
    clean._v = 2;
    try {
      localStorage.setItem(keyFor(NH3.uid), JSON.stringify(clean));
      if (ts) localStorage.setItem('nh-settings-ts:' + NH3.uid, String(ts));
    } catch (e) {}
    NH3.repaint();
  };
})();
