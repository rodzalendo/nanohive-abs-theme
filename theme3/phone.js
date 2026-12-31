/* NanoHive ABS 3 - Phone and installed app  v1.1.0  (injected build) */

/* Loaded after player.js on ABS 3 (default.conf.template, $nh_tail). What a phone needs and
   ABS 3 does not bring. The looks are in pages.js, in the page's head; this is the rest:

   1. THE MENU. Your stats, the theme, light/dark and "Install app" sit at the foot of ABS's
      own menu, so the top bar keeps the library, the search and the account.
   2. THE INSTALLED APP. Chrome's install question behind our own row, and the two entries
      behind a long press on the app's icon (the manifest is njs manifest()).
   3. THE APP'S ICON, painted from the look saved for the server (logo, colour, base theme).
   4. BACK closes our windows and the menu. ABS does the same for its own windows.
   5. FINGERS. A long press on a cover selects it, without the browser's picture menu on top. */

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

  // ================================================================== the app's icon
  // The proxy cannot paint a picture, so an admin's browser does it: whenever the look saved
  // for the server is not the one the stored icon was made from. The manifest (njs) hands the
  // stored one out as long as it is "on", otherwise ours from build3/icons/app.py.
  // It is the SERVER's look and never one person's: Chrome asks for the manifest without
  // saying who is asking.
  const GOLD = '#e0c27a', FRAME = { 192: [192, 0.91, 0.22], 512: [512, 0.91, 0.22], mask: [512, 0.74, 0], ios: [180, 0.88, 0] };
  const hash = (s) => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a, 33) ^ c; b = Math.imul(b, 31) + c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const apart = (a, b) => { const x = lum(a) + 0.05, y = lum(b) + 0.05; return x > y ? x / y : y / x; };
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
  const pic = (url) => new Promise((ok, no) => {
    const i = new Image();
    if (!/^(data|blob):/.test(url)) i.crossOrigin = 'anonymous';
    i.onload = () => ok(i);
    i.onerror = () => no(new Error('no picture'));
    i.src = url;
  });
  // fetched first: on a busy page Chrome lets a picture wait behind everything else, for seconds
  async function load(url) {
    let own = '';
    try {
      const r = await fetch(url);
      if (r.ok) own = URL.createObjectURL(await r.blob());
    } catch (e) {}
    try { return await pic(own || url); } finally { if (own) URL.revokeObjectURL(own); }
  }
  // the logo without the empty space around it, painted if it should be
  async function shape(url, paint) {
    const img = await load(url), W = img.naturalWidth || 512, H = img.naturalHeight || 512;
    const k = /\.svg(\?|#|$)|^data:image\/svg/i.test(url) ? 1024 / Math.max(W, H) : Math.min(1, 1024 / Math.max(W, H));
    const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), [c, x] = sheet(w, h);
    x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data; // throws when the logo's host does not allow it
    let l = w, t = h, r = -1, b = -1, full = 0, n = 0;
    const sum = [0, 0, 0];
    for (let py = 0, i = 0; py < h; py++) {
      for (let px = 0; px < w; px++, i += 4) {
        const a = d[i + 3];
        if (a <= 40) continue;
        if (px < l) l = px;
        if (px > r) r = px;
        if (py < t) t = py;
        if (py > b) b = py;
        if (a > 240) full++;
        n++;
        sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2];
      }
    }
    if (r < 0) throw new Error('empty picture');
    const at = (t * w + l) * 4, box = { c: c, x: l, y: t, w: r - l + 1, h: b - t + 1 };
    // a picture with its own background (a photo, a finished icon) has no shape to paint
    box.photo = full / (box.w * box.h) > 0.95;
    box.edge = [d[at], d[at + 1], d[at + 2]];
    box.ink = paint && !box.photo ? rgbOf(paint) : sum.map((v) => Math.round(v / n));
    if (paint && !box.photo) { x.globalCompositeOperation = 'source-in'; x.fillStyle = paint; x.fillRect(0, 0, w, h); }
    return box;
  }
  function frame(s, kind, base) {
    // drawn large and then halved: one big step down leaves the edges jagged
    const [end, diagonal, corner] = FRAME[kind], size = end * (end < 256 ? 8 : 4);
    let [c, x] = sheet(size, size);
    const dark = (NH3.themes[base] || NH3.themes.warm).canvas, pale = (NH3.lights[base] || NH3.lights.warm).canvas;
    const square = s.photo && s.w / s.h > 0.8 && s.w / s.h < 1.25;
    // a dark logo would vanish on the dark tile
    const back = square ? 'rgb(' + s.edge.join(',') + ')' : apart(s.ink, rgbOf(dark)) < 2.2 && apart(s.ink, rgbOf(pale)) > apart(s.ink, rgbOf(dark)) ? pale : dark;
    if (corner) { x.beginPath(); x.roundRect(0, 0, size, size, size * corner); x.clip(); }
    x.fillStyle = back;
    x.fillRect(0, 0, size, size);
    const k = square ? size * (kind === 'mask' ? 0.8 : 1) / Math.min(s.w, s.h) : size * Math.min(diagonal / Math.hypot(s.w, s.h), 0.8 / Math.max(s.w, s.h));
    x.drawImage(s.c, s.x, s.y, s.w, s.h, (size - s.w * k) / 2, (size - s.h * k) / 2, s.w * k, s.h * k);
    for (let n = size / 2; n >= end; n /= 2) { const [c2, x2] = sheet(n, n); x2.drawImage(c, 0, 0, n, n); c = c2; }
    // not toBlob: Chrome keeps that for a quiet moment, seconds later on a busy page
    return new Blob([Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), (ch) => ch.charCodeAt(0))], { type: 'image/png' });
  }
  const put = (name, body) => fetch('/_nh/data/' + name, { method: 'PUT', headers: { Authorization: 'Bearer ' + NH3.TOKEN }, body: body }).then((r) => { if (!r.ok) throw new Error('not saved'); });
  let drawing = Promise.resolve(), saved = null;
  // cfg: the server settings that were just saved, if any (the page still has the old ones)
  NH3.appIcon = (cfg) => { if (cfg) saved = cfg; return (drawing = drawing.then(() => paintIcon(saved)).catch((e) => { console.warn('[NanoHive] the app icon was not drawn: ' + (e && e.message)); })); };
  async function paintIcon(cfg) {
    if (!NH3.isAdmin()) return;
    const s = Object.assign(NH3.baseSettings(), cfg || {});
    const logo = /^(https?:\/\/\S+|data:image\/[a-z0-9.+-]+[;,]\S*|\/[^/\s]\S*)$/i.test(String(s.logoUrl || '').trim()) ? s.logoUrl.trim() : '';
    const accent = /^#[0-9a-f]{6}$/i.test(s.accentColor) ? s.accentColor.toLowerCase() : GOLD;
    const paint = s.colorizeLogo ? accent : logo ? '' : GOLD, base = NH3.themes[s.baseTheme] ? s.baseTheme : 'warm';
    const res = await fetch('/_nh/app-icon.json', { cache: 'no-store' });
    if (!res.ok) return;
    const now = await res.json();
    if (!logo && paint === GOLD && base === 'warm') { if (now.on) await put('app-icon.json', '{"on":false}'); return; }
    let v = hash(['2', logo, paint, base].join('|')) + '0';
    if (now.on && now.v === v) return;
    let box;
    try { box = await shape(logo || '/_nh/v3/icons/app-logo.png', paint); } catch (e) {
      if (!logo) return;
      // not there, or on a host that keeps other sites from reading it: our logo in their
      // colour. The 1 at the end makes the next visit try theirs again.
      v = v.slice(0, -1) + '1';
      if (now.on && now.v === v) return;
      box = await shape('/_nh/v3/icons/app-logo.png', paint || GOLD);
    }
    for (const kind of Object.keys(FRAME)) await put('app-icon-' + kind + '.png', frame(box, kind, base));
    await put('app-icon.json', JSON.stringify({ on: true, v: v }));
  }
  ready(() => setTimeout(() => NH3.appIcon(), 3000));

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
