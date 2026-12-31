/* NanoHive ABS 3 - Phone and installed app  v1.0.1  (injected build) */

/* Loaded after player.js on ABS 3 (default.conf.template, $nh_tail). What a phone needs and
   ABS 3 does not bring. The looks are in pages.js, in the page's head; this is the rest:

   1. THE MENU. Your stats, the theme, light/dark and "Install app" sit at the foot of ABS's
      own menu, so the top bar keeps the library, the search and the account.
   2. THE INSTALLED APP. Chrome's install question behind our own row, and the two entries
      behind a long press on the app's icon (the manifest is njs manifest()).
   3. BACK closes our windows and the menu. ABS does the same for its own windows.
   4. FINGERS. A long press on a cover selects it, without the browser's picture menu on top. */

(function () {
  'use strict';
  if (!window.__NH_V3 || !window.NH3) return;
  const NH3 = window.NH3, T = NH3.T, root = document.documentElement;
  const $ = (s, r) => (r || document).querySelector(s);
  const ico = (n) => '<span class="material-symbols" aria-hidden="true">' + n + '</span>';
  const small = () => window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;

  // ================================================================== installing
  let ask = null; // Chrome's own question, kept for our row
  const installed = () => navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => window.matchMedia('(display-mode: ' + m + ')').matches);
  const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; menu(); });
  window.addEventListener('appinstalled', () => { ask = null; menu(); });
  // shown when Chrome is ready to ask, on iPhones (they install from the Share menu), and
  // on Android over plain http, where a browser never offers it: there it says why
  const canInstall = () => !installed() && (!!ask || apple() || (/Android/.test(navigator.userAgent) && !window.isSecureContext));
  function install() {
    if (ask) {
      const e = ask;
      ask = null;
      Promise.resolve(e.prompt()).then(() => e.userChoice).catch(() => {}).then(menu);
      return;
    }
    NH3.queue.say(T(apple() ? 'inApple' : 'inHttps'));
  }

  // ================================================================== the menu's foot
  const drawer = () => $('.box-shadow-side.fixed.z-70');
  const isOpen = (d) => !!d && d.classList.contains('translate-x-0');
  function shutDrawer() { const d = drawer(); if (isOpen(d) && d.previousElementSibling) d.previousElementSibling.click(); }
  const ROWS = [
    ['stats', 'equalizer', () => T('abs_HeaderYourStats'), () => { shutDrawer(); NH3.go('/account/stats'); }],
    ['theme', 'palette', () => T('gearLabel'), () => { shutDrawer(); NH3.openSettings(); }],
    ['mode', '', () => T(light() ? 'modeDark' : 'modeLight'), () => NH3.setMode(light() ? 'dark' : 'light')],
    ['app', 'download', () => T('inApp'), () => { shutDrawer(); install(); }]
  ];
  const light = () => root.classList.contains('theme-light');
  function menu() {
    const d = drawer(), foot = d && $('nav ~ div:not(#nh3-dr)', d);
    if (!foot) return;
    let box = document.getElementById('nh3-dr');
    if (!box || box.nextElementSibling !== foot) {
      if (box) box.remove();
      box = document.createElement('div');
      box.id = 'nh3-dr';
      ROWS.forEach((r) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.k = r[0];
        b.innerHTML = ico(r[1]) + '<span></span>';
        b.addEventListener('click', r[3]);
        box.appendChild(b);
      });
      foot.parentNode.insertBefore(box, foot);
    }
    ROWS.forEach((r, i) => {
      const b = box.children[i], say = r[2](), icon = r[1] || (light() ? 'dark_mode' : 'light_mode');
      if (b.lastChild.textContent !== say) b.lastChild.textContent = say;
      if (b.firstChild.textContent !== icon) b.firstChild.textContent = icon;
    });
    const app = $('[data-k="app"]', box), off = !canInstall();
    if (app.hidden !== off) app.hidden = off;
    watchDrawer(d);
  }

  // ================================================================== Back
  // Chrome on Android asks an open CloseWatcher first when Back is pressed: no history
  // tricks, and nothing happens in browsers without it.
  const open = new Map();
  function backCloses(el, close) {
    if (!window.CloseWatcher || !small() || open.has(el)) return;
    let w;
    try { w = new window.CloseWatcher(); } catch (e) { return; }
    w.onclose = () => { open.delete(el); close(); };
    open.set(el, w);
  }
  function gone(el) { const w = open.get(el); if (w) { open.delete(el); w.destroy(); } }
  const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  const WINDOWS = [
    ['#nh-settings-modal', (el) => $('.nh-modal-close', el).click()],
    ['.nh3-modal', (el) => $('.nh3-modal-back', el).click()],
    ['#nh-imp-modal', esc],
    ['.nh-rt-modal-bg', (el) => el.click()]
  ];
  function windows() {
    open.forEach((w, el) => { if (!el.isConnected) gone(el); });
    if (!small()) return;
    WINDOWS.forEach(([sel, close]) => document.querySelectorAll(sel).forEach((el) => backCloses(el, () => close(el))));
  }
  // React only swaps the menu's classes, so it needs an eye of its own
  let eye = null, seen = null;
  function watchDrawer(d) {
    if (seen === d) return;
    if (eye) eye.disconnect();
    seen = d;
    const look = () => { if (isOpen(d)) { menu(); backCloses(d, shutDrawer); } else gone(d); };
    eye = new MutationObserver(look);
    eye.observe(d, { attributes: true, attributeFilter: ['class'] });
    look();
  }

  // ================================================================== fingers
  // ABS selects a cover after 0.45 s; Chrome then laid its "open image" menu over it
  document.addEventListener('contextmenu', (e) => {
    if (e.pointerType === 'mouse' || e.pointerType === 'pen' || !e.target.closest) return;
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    if (e.target.closest('[cy-id="MediaCard"], [cy-id="seriesCard"], [cy-id="authorCard"], [cy-id="collectionCard"], [cy-id="playlistCard"], .player-shell, #p3-q, #p3-b, #p3-m')) e.preventDefault();
  });

  // ================================================================== the icon's own entries
  // "#nh-play" and "#nh-queue": from the manifest's shortcuts. With the app already open the
  // browser hands us the address instead of loading it (launch_handler), so nothing stops.
  function wish(what) {
    if (what === 'queue') return NH3.queue.open();
    if (what === 'play') return NH3.queue.resume();
  }
  function fromHash() {
    const m = /^#nh-(play|queue)$/.exec(location.hash);
    if (!m) return;
    // ABS's router knows the address by now and would write it back: null lets it take the change over
    const clean = () => history.replaceState(null, '', location.pathname + location.search);
    clean();
    ready(() => { clean(); wish(m[1]); });
  }
  function ready(fn, n) {
    if (NH3.ready && NH3.uid && NH3.queue && NH3.queue.state().uid) fn();
    else if ((n || 0) < 80) setTimeout(ready, 250, fn, (n || 0) + 1);
  }
  if (window.launchQueue && window.launchQueue.setConsumer) {
    window.launchQueue.setConsumer((p) => {
      let u;
      try { u = new URL(p.targetURL); } catch (e) { return; }
      const m = /^#nh-(play|queue)$/.exec(u.hash);
      if (m) { ready(() => wish(m[1])); return; }
      // a link to a page of this server, opened from another app
      const here = location.pathname.replace(/\/$/, ''), there = u.pathname.replace(/\/$/, '');
      if (u.origin !== location.origin || !there.startsWith(NH3.base) || there === here || there === NH3.base) return;
      NH3.go(u.pathname + u.search);
    });
  }
  fromHash();

  const css = [
    '#nh3-dr{flex:none;display:flex;flex-direction:column;gap:2px;padding:8px 12px;border-top:1px solid var(--nh-hairline);}',
    // on a short screen (a phone on its side) the menu scrolls as one: ABS lets its own part
    // shrink instead, and our rows left it a strip of 20 px
    '.box-shadow-side.fixed.z-70 nav{flex:1 0 auto;overflow:visible;}.box-shadow-side.fixed.z-70 div:has(> nav){overscroll-behavior:contain;}',
    '#nh3-dr button{display:flex;align-items:center;gap:14px;width:100%;padding:11px 14px;border:0;border-radius:10px;background:none;color:var(--nh-text-2);font-family:var(--nh-serif);font-size:.98rem;font-weight:500;line-height:1.3;text-align:start;cursor:pointer;}',
    '#nh3-dr button[hidden]{display:none;}',
    '#nh3-dr .material-symbols{flex:none;width:21px;font-size:1.3rem;line-height:1;opacity:.85;}',
    '#nh3-dr button:is(:hover,:focus-visible){background:rgba(255,255,255,.05);color:var(--nh-text-1);}',
    ':root.theme-light #nh3-dr button{color:var(--tc-foreground);}:root.theme-light #nh3-dr button:is(:hover,:focus-visible){background:rgba(0,0,0,.05);}',
    // a page that is playing must not reload because a finger pulled too far down
    'html:has(.player-shell),html:has(.player-shell) body{overscroll-behavior-y:contain;}',
    '[cy-id="MediaCard"] img,[cy-id="seriesCard"] img,[cy-id="authorCard"] img{-webkit-touch-callout:none;}'
  ].join('\n');
  const st = document.createElement('style');
  st.id = 'nh3-phone';
  st.textContent = css;
  document.head.appendChild(st);

  NH3.onChange(menu);
  NH3.onChange(windows);
  NH3.repaintHooks.push(menu);
})();
