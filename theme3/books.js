/* NanoHive ABS 3 - Which books are the same  v1.0.0  (injected build) */

/* Loaded after mine.js on ABS 3 (default.conf.template, $nh_tail).

   1. VERSIONS. The same book twice with another narrator (or as an e-book) is one book in
      the library, and its page has a switch between them. Found by title and author; an
      admin can link two that are not found and take apart two that are not the same
      (njs editions(), the same for everybody).
   2. DUPLICATES. A check in the settings (admins): the same RECORDING stored twice, told by
      ASIN or ISBN, by the files themselves, and by the language. Deletes nothing. */

(function () {
  'use strict';
  if (!window.__NH_V3 || !window.NH3 || !window.NH3.player) return;
  const NH3 = window.NH3, P = NH3.player, T = NH3.T, ico = P.ico;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const LS = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const on = () => NH3.settings.joinVersions !== false;
  const pairOf = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

  // ================================================================== telling books apart
  const plain = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '').replace(/\u0142/g, 'l').replace(/\u00f8/g, 'o').replace(/\u00df/g, 'ss');
  const bare = (s) => plain(s).replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, '');
  function titleKey(s) {
    // "(Unabridged)", "[Audiobook]" say nothing about the book. With a number in them they may
    const t = plain(s).replace(/[([][^)\]\d]*[)\]]/g, ' ').replace(/[:,-]\s*(a novel|unabridged|ungekurzt)\s*$/, ' ').replace(/^\s*(the|an?)\s+(?=\S)/, '');
    return bare(t) || bare(s) || String(s || '').trim();
  }
  const people = (s) => (Array.isArray(s) ? s.map((x) => (x && x.name) || x) : String(s || '').split(/\s*[,;&]\s*|\s+and\s+/)).map(bare).filter(Boolean);
  const share = (a, b) => a.some((x) => b.indexOf(x) >= 0);

  // "English", "eng", "en-US" and "angielski" are one language
  const L3 = 'eng en ger de deu de fre fr fra fr spa es ita it por pt pol pl dut nl nld nl cze cs ces cs slo sk slk sk dan da swe sv nor no nob no nno no fin fi rus ru ukr uk bel be bul bg hrv hr slv sl hun hu rum ro ron ro lit lt lav lv est et gre el ell el tur tr cat ca baq eu eus eu ice is isl is jpn ja kor ko chi zh zho zh ara ar heb he per fa fas fa hin hi ben bn guj gu vie vi srp sr ind id tha th'.split(' ');
  let langs = null;
  function langOf(s) {
    s = String(s || '').trim().toLowerCase().replace(/[-_(].*$/, '').trim();
    if (!s || s === 'und' || s === 'mul' || s === 'zxx' || s === 'nb' || s === 'nn') return s === 'nb' || s === 'nn' ? 'no' : '';
    if (s.length === 2) return s;
    const i = L3.indexOf(s);
    if (s.length === 3 && i >= 0 && i % 2 === 0) return L3[i + 1];
    if (!langs) {
      langs = {};
      const codes = L3.filter((x, n) => n % 2 && L3.indexOf(x) === n);
      const names = (loc) => { try { return new Intl.DisplayNames([loc], { type: 'language' }); } catch (e) { return null; } };
      const list = [names('en'), names(NH3.lang())];
      codes.forEach((c) => list.concat(names(c)).forEach((d) => { try { const n = d && d.of(c); if (n) langs[n.toLowerCase()] = c; } catch (e) {} }));
    }
    return langs[s] || s;
  }
  const langName = (c) => { if (!c) return ''; try { return new Intl.DisplayNames([NH3.lang()], { type: 'language' }).of(c); } catch (e) { return c; } };

  // one short row for a book, from any shape ABS sends (a list's, a search's, the full one)
  function rowOf(li) {
    const m = li.media || {}, md = m.metadata || {}, s = [];
    if (Array.isArray(md.series)) md.series.forEach((x) => s.push([bare(x.name), String(x.sequence || '')]));
    else if (md.series && md.series.name) s.push([bare(md.series.name), String(md.series.sequence || '')]);
    else String(md.seriesName || '').split(', ').forEach((x) => { const h = /^(.*?)(?:\s+#(.+))?$/.exec(x); if (h && h[1]) s.push([bare(h[1]), h[2] || '']); });
    const nar = Array.isArray(md.narrators) ? md.narrators.join(', ') : md.narratorName || '';
    return {
      i: li.id, l: li.libraryId, t: md.title || '', a: Array.isArray(md.authors) ? md.authors.map((x) => x.name).join(', ') : md.authorName || '', n: nar, s,
      sub: md.subtitle || '', lg: md.language || '', d: m.duration || 0, z: m.size || li.size || 0, f: m.ebookFormat || (m.ebookFile && m.ebookFile.ebookFormat) || '', c: m.coverPath ? 1 : 0, ab: md.abridged ? 1 : 0,
      asin: String(md.asin || '').trim().toUpperCase(), isbn: isbn13(md.isbn), au: m.numTracks || m.numAudioFiles || (m.audioFiles || []).length || (m.tracks || []).length ? 1 : 0,
    };
  }
  function isbn13(v) {
    const s = String(v || '').replace(/[^0-9xX]/g, '').toUpperCase();
    if (s.length === 13) return s;
    if (s.length !== 10) return '';
    const b = '978' + s.slice(0, 9);
    return b + ((10 - b.split('').reduce((n, x, i) => n + Number(x) * (i % 2 ? 3 : 1), 0) % 10) % 10);
  }
  const digits = (s) => (String(s || '').match(/\d+/g) || []).join(',');
  // the same book, whoever reads it
  function sameBook(a, b) {
    if (titleKey(a.t) !== titleKey(b.t)) return false;
    if (!share(people(a.a), people(b.a))) return false;
    const la = langOf(a.lg), lb = langOf(b.lg);
    if (la && lb && la !== lb) return false;
    if (a.sub && b.sub && digits(a.sub) !== digits(b.sub)) return false; // "Volume 1" and "Volume 2"
    if (a.s.some((x) => x[1] && b.s.some((y) => y[0] === x[0] && y[1] && y[1] !== x[1]))) return false;
    const lo = Math.min(a.d, b.d), hi = Math.max(a.d, b.d);
    return !(lo > 0 && hi / lo > 3); // one part against the whole book
  }

  // ================================================================== what an admin has said
  let ed = { rev: -1, join: [], apart: [], nodup: [] }, edAt = 0, edBusy = null;
  function editions(fresh) {
    if (edBusy) return edBusy;
    if (!fresh && Date.now() - edAt < 60000) return Promise.resolve(ed);
    edBusy = NH3.json('/_nh/api/editions').then((j) => { edAt = Date.now(); if (j && Array.isArray(j.join)) setEd(j); return ed; }).catch(() => ed).then((x) => { edBusy = null; return x; });
    return edBusy;
  }
  function setEd(j) {
    if (j.rev === ed.rev) return;
    ed = j;
    Object.keys(lib).forEach((k) => { lib[k].groups = null; });
    page = {};
  }
  function tell(op, ids) {
    return NH3.api('/_nh/api/editions-admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ids }) }).then((r) => {
      if (!r.ok) throw new Error('editions ' + r.status);
      return r.json();
    }).then((j) => { setEd(j); edAt = Date.now(); NH3.schedule(); return j; });
  }
  // sets of ids that belong together
  function sets(edges) {
    const up = {}, top = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
    edges.forEach(([a, b]) => { [a, b].forEach((x) => { if (!up[x]) up[x] = x; }); const p = top(a), q = top(b); if (p !== q) up[q] = p; });
    const g = {};
    Object.keys(up).forEach((x) => { const t = top(x); (g[t] = g[t] || []).push(x); });
    return Object.keys(g).map((k) => g[k]).filter((l) => l.length > 1);
  }
  function withSaid(edges) {
    const apart = {};
    ed.apart.forEach((p) => { apart[p] = 1; });
    const l = edges.filter((e) => !apart[pairOf(e[0], e[1])]);
    ed.join.forEach((g) => g.slice(1).forEach((x) => l.push([g[0], x])));
    return l;
  }

  // ================================================================== versions in a library
  // lib[<id>]: { e: pairs found, total, upd, at: loaded, seen: checked, groups, of: id -> group }.
  // Kept on this device, so the library page only has to load everything when books changed.
  const lib = {};
  const kept = (id) => 'nh3-vers:' + NH3.uid + ':' + id;
  function index(id) {
    let x = lib[id];
    if (x && x.uid === NH3.uid) return x;
    const c = LS.get(kept(id));
    x = lib[id] = { id, uid: NH3.uid, e: (c && c.e) || [], total: c ? c.total : -1, upd: (c && c.upd) || 0, seen: 0, groups: null, of: {}, busy: null, orders: (c && c.orders) || {} };
    return x;
  }
  const store = (x) => LS.set(kept(x.id), { e: x.e, total: x.total, upd: x.upd, orders: x.orders });
  const ready = (x) => x.total >= 0;
  function groups(x) {
    if (x.groups) return x.groups;
    x.groups = sets(withSaid(x.e));
    x.of = {};
    x.groups.forEach((g) => g.forEach((i) => { x.of[i] = g; }));
    return x.groups;
  }
  const url = (id, q) => '/api/libraries/' + id + '/items?' + q;
  // everything once: pairs of the same book, and where they stand in the order asked for
  function read(x, q) {
    if (x.busy) return x.busy;
    x.busy = NH3.json(url(x.id, (q ? q + '&' : '') + 'limit=0&minified=1')).then((j) => {
      const all = (j && j.results) || [], whole = !/(^|&)(filter|collapseseries)=(?!0|&|$)/.test(q || '');
      if (whole) {
        const by = {}, e = [];
        all.forEach((li) => { const r = rowOf(li), k = titleKey(r.t); (by[k] = by[k] || []).push(r); });
        Object.keys(by).forEach((k) => { const l = by[k]; for (let a = 0; a < l.length && a < 40; a++) for (let b = a + 1; b < l.length && b < 40; b++) if (sameBook(l[a], l[b])) e.push([l[a].i, l[b].i]); });
        x.e = e; x.total = all.length; x.upd = all.reduce((n, li) => Math.max(n, li.updatedAt || 0), 0); x.seen = Date.now(); x.groups = null; x.orders = {};
        groups(x);
      }
      return all;
    }).catch(() => null).then((l) => { x.busy = null; if (l) NH3.schedule(); return l; });
    return x.busy;
  }
  // has anything changed since? one small question every ten minutes
  function current(x) {
    if (x.busy || Date.now() - x.seen < 600000) return;
    x.seen = Date.now();
    editions();
    if (!ready(x)) { read(x).then((l) => { if (l) store(x); }); return; }
    NH3.json(url(x.id, 'limit=1&page=0&minified=1&sort=updatedAt&desc=1')).then((j) => {
      const f = j && j.results && j.results[0];
      if (j.total !== x.total || (f && f.updatedAt > x.upd)) read(x).then((l) => { if (l) store(x); });
    }).catch(() => {});
  }
  // the one that stands for all: being listened to, else finished, else the first in line
  function stand(ids) {
    let best = ids[0], top = 0;
    ids.forEach((i) => {
      const p = NH3.progressFor(i);
      if (!p) return;
      const v = (p.isFinished ? 1e15 : (p.progress || p.ebookProgress || 0) > 0 ? 2e15 : 0) + (p.isFinished || p.progress || p.ebookProgress ? p.lastUpdate || 0 : 0);
      if (v > top) { top = v; best = i; }
    });
    return best;
  }
  // a list in memory (our own filtered library): only one of each
  function fold(list) {
    if (!on() || !list || !list.length) return list;
    const x = index(list[0].libraryId || NH3.libId());
    current(x);
    if (!ready(x) || !groups(x).length) return list;
    const by = new Map();
    list.forEach((li) => { const g = !li.collapsedSeries && x.of[li.id]; if (g) by.set(g, (by.get(g) || []).concat(li.id)); });
    const keep = {};
    by.forEach((ids) => { keep[stand(ids)] = 1; });
    return list.filter((li) => li.collapsedSeries || !x.of[li.id] || keep[li.id]);
  }

  // ---- ABS's own library page. It asks page by page through Next's "server actions" and
  // counts on the total being right. We know where every version stands in the order asked
  // for, so the pages can be cut anew without them. Anything unexpected: ABS's own way.
  const orderKey = (q) => q.replace(/(^|&)(limit|page|minified|include)=[^&]*/g, '').replace(/^&/, '');
  function learn(x, q) {
    return read(x, q).then((all) => {
      if (!all) return null;
      groups(x);
      const o = { total: all.length, pos: [] };
      all.forEach((li, n) => { if (!li.collapsedSeries && x.of[li.id]) o.pos.push([n, li.id]); });
      const keys = Object.keys(x.orders);
      if (keys.length > 11) delete x.orders[keys[0]];
      x.orders[q] = o;
      store(x);
      return o;
    });
  }
  const rawPages = {}; // the same raw page is needed by two neighbours
  function raw(id, q, n) {
    const k = id + '?' + q.replace(/(^|&)page=\d+/, '$1page=' + n), had = rawPages[k];
    if (had && Date.now() - had.at < 4000) return had.p;
    const p = NH3.json(url(id, q.replace(/(^|&)page=\d+/, '$1page=' + n)));
    rawPages[k] = { at: Date.now(), p };
    setTimeout(() => { delete rawPages[k]; }, 5000);
    return p;
  }
  async function cut(id, q, again) {
    const n = (k) => Number((new RegExp('(?:^|&)' + k + '=(\\d+)').exec(q) || [])[1]), size = n('limit'), at = n('page');
    if (!(size > 0) || !(at >= 0)) return null;
    const x = index(id), key = orderKey(q);
    await editions();
    current(x);
    if (ready(x) && !groups(x).length) return null;
    let o = ready(x) && x.orders[key];
    if (!o) o = await learn(x, key);
    if (!o || !groups(x).length) return null;
    if (at === 0 || !o.hide) {
      const by = new Map();
      o.pos.forEach(([, i]) => { const g = x.of[i]; if (g) by.set(g, (by.get(g) || []).concat(i)); });
      const keep = {};
      by.forEach((ids) => { keep[stand(ids)] = 1; });
      Object.defineProperty(o, 'hide', { value: o.pos.filter(([, i]) => x.of[i] && !keep[i]).map(([p]) => p), configurable: true, writable: true, enumerable: false });
    }
    const total = o.total - o.hide.length;
    const place = (j) => { for (const h of o.hide) if (h <= j) j++; else break; return j; };
    if (at * size >= total) { const r = await raw(id, q, 0); return Object.assign({}, r, { results: [], total, page: at }); }
    const from = place(at * size), to = place(Math.min((at + 1) * size, total) - 1);
    const pages = [];
    for (let k = Math.floor(from / size); k <= Math.floor(to / size); k++) pages.push(k);
    const got = await Promise.all(pages.map((k) => raw(id, q, k)));
    const where = {};
    o.pos.forEach(([p, i]) => { where[p] = i; });
    const out = [];
    let good = true;
    got.forEach((r, k) => {
      if (r.total !== o.total) good = false;
      r.results.forEach((li, j) => {
        const p = pages[k] * size + j, m = !li.collapsedSeries && x.of[li.id] ? li.id : undefined;
        if (where[p] !== m) good = false;
        if (p >= from && p <= to && o.hide.indexOf(p) < 0) out.push(li);
      });
    });
    if (!good) { // books were added, removed or renamed since
      if (again) return null;
      delete x.orders[key];
      Object.keys(rawPages).forEach((k) => delete rawPages[k]);
      x.total = -1;
      return cut(id, q, true);
    }
    return Object.assign({}, got[0], { results: out, total, page: at });
  }
  // React's wire format: a string that starts with "$" means something there
  const wire = (j) => '0:{"a":"$@1","q":"","i":false}\n1:' + JSON.stringify(j, (k, v) => (typeof v === 'string' && v[0] === '$' ? '$' + v : v)) + '\n';
  const next = window.fetch;
  window.fetch = function (input, init) {
    let a = null;
    try {
      if (NH3.uid && on() && init && init.method === 'POST' && typeof init.body === 'string' && init.body.indexOf('include=rssfeed,numEpisodesIncomplete') > 0 && new Headers(init.headers).get('next-action')) {
        a = JSON.parse(init.body);
        if (!Array.isArray(a) || a.length !== 2 || typeof a[0] !== 'string' || typeof a[1] !== 'string' || !/(^|&)limit=\d+&page=\d+/.test(a[1])) a = null;
        const l = a && (NH3.libs || []).find((x) => x.id === a[0]);
        if (l && l.mediaType !== 'book') a = null;
      }
    } catch (e) { a = null; }
    if (!a) return next.apply(this, arguments);
    const own = () => next.call(window, input, init);
    // the first time, everything has to be read once: not longer than this. Next time it is there
    const slow = new Promise((r) => setTimeout(() => r(null), 6000));
    return Promise.race([cut(a[0], a[1]), slow]).catch(() => null).then((j) => (j ? new Response(wire(j), { status: 200, headers: { 'Content-Type': 'text/x-component' } }) : own()));
  };
  // the small number on a cover that stands for more than one
  function badges() {
    const r = NH3.route(), x = on() && r.name === 'items' && NH3.libId() ? index(NH3.libId()) : null, any = x && ready(x) && groups(x).length;
    const say = (box, id) => {
      const n = any && id && x.of[id] ? String(x.of[id].length) : '';
      if ((box.getAttribute('data-nh-ver') || '') === n) return;
      if (n) box.setAttribute('data-nh-ver', n); else box.removeAttribute('data-nh-ver');
    };
    if (!any && !$('[data-nh-ver]')) return;
    $$('[cy-id="MediaCard"] > .box-shadow-book > div').forEach((box) => {
      const im = $(':scope > [cy-id="coverImage"]', box);
      if (!im) return;
      let id = '';
      if (any) { const m = /\/api\/items\/([^/?#]+)\/cover/.exec(im.getAttribute('src') || ''); id = m ? m[1] : (NH3.itemOf(box) || {}).id; if (id && x.of[id]) { const li = NH3.itemOf(box); if (li && li.collapsedSeries) id = ''; } }
      say(box, id);
    });
    if (!$('#nh3-lf-grid[data-mode="series"]')) $$('#nh3-lf-grid .nh3-lf-card').forEach((c) => say(c.firstElementChild, /\/item\//.test(c.getAttribute('href') || '') ? c.dataset.id : ''));
  }

  // ================================================================== the switch on a book's page
  const BAR = '.page-bg-gradient div.flex.flex-wrap.items-center.justify-start.gap-1.pt-4';
  let page = {}; // { id, rows }
  const byId = (ids) => NH3.json('/api/items/batch/get', { method: 'POST', body: JSON.stringify({ libraryItemIds: ids }) }).then((j) => ((j && j.libraryItems) || []).filter((li) => li.mediaType !== 'podcast'));
  function family(li) {
    const me = rowOf(li), q = String(me.t).replace(/\s*[([][^)\]\d]*[)\]]/g, '').trim() || me.t;
    return Promise.all([editions(), NH3.json('/api/libraries/' + li.libraryId + '/search?limit=40&q=' + encodeURIComponent(q)).catch(() => null)]).then(([, s]) => {
      const rows = {}, e = [];
      ((s && s.book) || []).forEach((b) => { const r = b.libraryItem && rowOf(b.libraryItem); if (r) rows[r.i] = r; });
      rows[me.i] = me;
      const l = Object.keys(rows).map((k) => rows[k]).filter((r) => r.i === me.i || sameBook(me, r));
      l.forEach((a, i) => l.slice(i + 1).forEach((b) => { if (sameBook(a, b)) e.push([a.i, b.i]); }));
      const g = sets(withSaid(e)).find((x) => x.indexOf(me.i) >= 0) || [];
      const miss = g.filter((i) => !rows[i]);
      return (miss.length ? byId(miss).then((x) => x.forEach((y) => { rows[y.id] = rowOf(y); })).catch(() => {}) : Promise.resolve()).then(() => g.map((i) => rows[i]).filter(Boolean).sort((a, b) => (b.au - a.au) || (a.n < b.n ? -1 : a.n > b.n ? 1 : a.i < b.i ? -1 : 1)));
    });
  }
  const size = (n) => { if (!n) return ''; const u = n >= 1e9 ? ['gigabyte', 1e9, 1] : n >= 1e6 ? ['megabyte', 1e6, 0] : ['kilobyte', 1e3, 0]; try { return new Intl.NumberFormat(NH3.lang(), { style: 'unit', unit: u[0], unitDisplay: 'short', maximumFractionDigits: u[2] }).format(n / u[1]); } catch (e) { return Math.round(n / 1e6) + ' MB'; } };
  function versions() {
    const r = NH3.route(), bar = r.name === 'item' && $(BAR), old = document.getElementById('nh3-vers');
    if (!bar || !NH3.fiber(bar)) { if (old) old.remove(); return; }
    const px = NH3.propsUp(bar, (p) => p.libraryItem && p.libraryItem.id === r.id, 14), li = px && px.libraryItem;
    if (!li || li.mediaType === 'podcast' || !on()) { if (old) old.remove(); return; }
    if (page.id !== r.id || page.upd !== li.updatedAt) {
      const me = page = { id: r.id, upd: li.updatedAt, li, rows: page.rows && page.rows.some((x) => x.i === r.id) ? page.rows : null };
      family(li).then((rows) => { if (page === me) { me.rows = rows; NH3.schedule(); } }).catch(() => {});
    }
    const rows = page.rows;
    if (!rows || rows.length < 2) { if (old) old.remove(); return; }
    const st = (i) => { const p = NH3.progressFor(i); return !p ? '' : p.isFinished ? 'f' : p.progress > 0 ? Math.max(1, Math.round(p.progress * 100)) + '%' : ''; };
    const box = old || NH3.el('<div id="nh3-vers" class="nh3-our"><span></span><div></div></div>');
    if (box.nextElementSibling !== bar) bar.before(box);
    const sig = [r.id, NH3.lang(), NH3.isAdmin(), rows.map((x) => x.i + x.n + x.d + st(x.i)).join()].join('|');
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.firstChild.textContent = T('vrTitle');
    const list = box.lastChild;
    list.textContent = '';
    const many = {}; // two with the same narrator need something else to tell them apart
    rows.forEach((x) => { many[x.n] = (many[x.n] || 0) + 1; });
    rows.forEach((x) => {
      const b = NH3.el('<a class="nh3-ver">' + ico(x.au ? 'headphones' : 'auto_stories') + '<span><b></b><small></small></span></a>'), s = st(x.i);
      b.href = NH3.base + NH3.itemUrl(x.l, x.i);
      $('b', b).textContent = x.au ? x.n || T('vrNoName') : (x.f || 'e-book').toUpperCase();
      $('small', b).textContent = [x.au ? NH3.fmtDur(x.d) : '', many[x.n] > 1 ? size(x.z) : '', s === 'f' ? T('lfPgFinished') : s].filter(Boolean).join(' \u00b7 ');
      if (x.i === r.id) { b.classList.add('nh3-on'); b.setAttribute('aria-current', 'true'); }
      b.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (x.i !== r.id) NH3.go(NH3.itemUrl(x.l, x.i)); });
      list.appendChild(b);
    });
    if (NH3.isAdmin()) {
      const b = NH3.el('<button type="button" class="nh3-vered">' + ico('edit') + '</button>');
      b.title = T('vrEdit'); b.setAttribute('aria-label', T('vrEdit'));
      b.addEventListener('click', () => linker(li));
      list.appendChild(b);
    }
  }
  // admins: link two that were not found, or part two that are not the same
  function linker(li) {
    const m = NH3.modal({ title: T('vrEdit'), cls: 'nh3-linker' }), me = rowOf(li);
    m.body.innerHTML = '<div class="nh3-lk-now"></div><label class="nh3-lk-l"></label><input type="search" autocomplete="off" class="nh3-lk-q"><div class="nh3-lk-list"></div>';
    $('.nh3-lk-l', m.body).textContent = T('vrHint2');
    const inp = $('input', m.body), out = $('.nh3-lk-list', m.body), cur = $('.nh3-lk-now', m.body);
    inp.placeholder = T('vrFind'); inp.setAttribute('aria-label', T('vrFind'));
    const line = (x, label, fn) => {
      const d = NH3.el('<div class="nh3-lk-row"><img alt="" loading="lazy"><span><b></b><small></small></span><button type="button" class="nh3-btn"></button></div>'), im = $('img', d);
      im.addEventListener('error', () => { im.style.visibility = 'hidden'; }, { once: true });
      if (x.c) im.src = NH3.cover(x.i, 120); else im.style.visibility = 'hidden';
      $('b', d).textContent = x.t;
      $('small', d).textContent = [x.a, x.n, x.d ? NH3.fmtDur(x.d) : (x.f || '').toUpperCase()].filter(Boolean).join(' \u00b7 ');
      const b = $('button', d);
      b.textContent = label;
      b.addEventListener('click', () => { b.disabled = true; fn().catch(() => { b.disabled = false; P.say(T('qFail')); }); });
      return d;
    };
    let rows = (page.id === li.id && page.rows) || [me];
    const again = () => family(li).then((r) => { rows = r.length ? r : [me]; draw(); find(); });
    const draw = () => {
      cur.textContent = '';
      rows.filter((x) => x.i !== li.id).forEach((x) => cur.appendChild(line(x, T('vrApart'), () => tell('apart', [x.i].concat(rows.map((y) => y.i).filter((y) => y !== x.i))).then(again))));
    };
    let turn = 0;
    const find = () => {
      const q = inp.value.trim(), my = ++turn;
      if (q.length < 2) { out.textContent = ''; return; }
      NH3.json('/api/libraries/' + li.libraryId + '/search?limit=15&q=' + encodeURIComponent(q)).then((s) => {
        if (my !== turn) return;
        out.textContent = '';
        ((s && s.book) || []).map((b) => rowOf(b.libraryItem)).filter((x) => !rows.some((y) => y.i === x.i)).forEach((x) => out.appendChild(line(x, T('vrLink'), () => tell('join', [li.id, x.i]).then(again))));
        if (!out.firstChild) { const p = document.createElement('p'); p.textContent = T('pSearchNone'); out.appendChild(p); }
      }).catch(() => {});
    };
    let wait = 0;
    inp.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(find, 250); });
    inp.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    draw();
    if (!P.small()) inp.focus();
  }
  P.more.push((s) => (NH3.isAdmin() && on() && s.li && !s.many && !s.ep && s.li.mediaType !== 'podcast' && NH3.route().name === 'item' && NH3.route().id === s.li.id ? [{ icon: 'library_books', txt: T('vrEdit'), fn: () => linker(s.li) }] : []));

  // ================================================================== duplicates
  let last = null; // the result stays while the page is open
  const D = { across: LS.get('nh3-dup-across') === true, hidden: false };
  async function check(step) {
    const libs = (await NH3.libraries()).filter((l) => l.mediaType === 'book'), rows = [];
    await editions(true);
    for (const l of libs) {
      step(T('dupRun', { n: l.name }));
      const j = await NH3.json(url(l.id, 'limit=0&minified=1'));
      ((j && j.results) || []).forEach((li) => rows.push(Object.assign(rowOf(li), { l: l.id, ln: l.name })));
    }
    const pairs = {}, by = {};
    const bin = (k, r) => { (by[k] = by[k] || []).push(r); };
    rows.forEach((r) => {
      if (r.z > 1e6) bin('f' + r.z + '|' + Math.round(r.d), r);
      if (r.asin.length >= 8) bin('a' + r.asin, r);
      if (r.isbn) bin('i' + r.isbn, r);
      bin('t' + titleKey(r.t), r);
    });
    const near = (a, b, part) => { const hi = Math.max(a.d, b.d); return hi > 0 && Math.min(a.d, b.d) > 0 ? Math.abs(a.d - b.d) <= hi * part : a.d === b.d && a.f === b.f; };
    Object.keys(by).forEach((k) => {
      const l = by[k].slice(0, 60), kind = k[0];
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const a = l[i], b = l[j];
        if (a.l !== b.l && !D.across) continue;
        let why = 0;
        if (kind === 'f') why = 3; // the same bytes and the same length
        else if (kind !== 't') why = near(a, b, 0.15) ? 2 : 0; // a number copied to a translation: the length gives it away
        else if (share(people(a.a), people(b.a))) {
          const na = people(a.n), nb = people(b.n), who = na.length && nb.length;
          if (who ? share(na, nb) && near(a, b, 0.03) : near(a, b, 0.005)) why = 1;
          if (a.sub && b.sub && digits(a.sub) !== digits(b.sub)) why = 0;
        }
        const p = pairOf(a.i, b.i);
        if (why && !(pairs[p] && pairs[p].why >= why)) pairs[p] = { a, b, why };
      }
    });
    // the files themselves: language, format, folder
    const ids = Array.from(new Set([].concat.apply([], Object.keys(pairs).map((p) => [pairs[p].a.i, pairs[p].b.i])))), more = {};
    for (let i = 0; i < ids.length; i += 40) {
      step(T('dupStep', { n: NH3.fmtNum(Math.min(ids.length, i + 40)), t: NH3.fmtNum(ids.length) }));
      (await byId(ids.slice(i, i + 40))).forEach((li) => { more[li.id] = files(li); });
    }
    const list = Object.keys(pairs).map((p) => pairs[p]).filter((p) => {
      const x = more[p.a.i], y = more[p.b.i];
      return x && y && (p.why === 3 || !x.lg || !y.lg || x.lg === y.lg);
    });
    return { list, more, count: rows.length, at: Date.now() };
  }
  const cutTo = (s, n) => (s.length > n ? s.slice(0, n).replace(/[,\s]+\S*$/, '') + '\u2026' : s);
  function files(li) {
    const m = li.media || {}, md = m.metadata || {}, af = m.audioFiles || [], votes = {};
    af.forEach((f) => { const l = langOf(f.language); if (l) votes[l] = (votes[l] || 0) + 1; });
    const tag = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0] || '', f = af[0] || {}, eb = m.ebookFile;
    return {
      lg: langOf(md.language) || tag,
      kind: af.length ? [String((f.metadata && f.metadata.ext) || f.format || '').replace('.', '').toUpperCase(), f.bitRate ? Math.round(f.bitRate / 1000) + ' kbps' : ''].filter(Boolean).join(' ') : eb ? String(eb.ebookFormat || '').toUpperCase() : '',
      path: li.path || '',
    };
  }
  function dupCard() {
    const c = NH3.el('<section class="nh-card"><h2 class="nh-card-title"></h2><div id="nh-dup"><p class="nh-hint"></p><label class="nh3-dupx"><input type="checkbox"><span></span></label><div class="nh3-dupgo"><button type="button" class="nh3-btn"></button><span role="status"></span></div><div class="nh3-duplist"></div></div></section>');
    $('h2', c).textContent = T('dupTitle');
    $('.nh-hint', c).textContent = T('dupHint');
    const box = $('input', c), go = $('.nh3-btn', c), st = $('[role="status"]', c), out = $('.nh3-duplist', c);
    $('.nh3-dupx span', c).textContent = T('dupAcross');
    box.checked = D.across;
    box.addEventListener('change', () => { D.across = box.checked; LS.set('nh3-dup-across', D.across); if (last) run(); });
    go.textContent = T('dupBtn');
    let busy = false;
    function run() {
      if (busy) return;
      busy = true; go.disabled = true; out.textContent = '';
      check((t) => { st.textContent = t; }).then((r) => { last = r; draw(); }).catch(() => { st.textContent = T('qFail'); }).then(() => { busy = false; go.disabled = false; });
    }
    go.addEventListener('click', run);
    function draw() {
      if (!last) return;
      const said = {};
      ed.nodup.forEach((p) => { said[p] = 1; });
      const isNo = (p) => !!said[pairOf(p.a.i, p.b.i)], open = last.list.filter((p) => !isNo(p)), no = last.list.filter(isNo);
      const make = (l) => sets(l.map((p) => [p.a.i, p.b.i])).map((ids) => ({ ids, why: Math.max.apply(null, l.filter((p) => ids.indexOf(p.a.i) >= 0).map((p) => p.why)) })).sort((a, b) => b.why - a.why);
      const row = {};
      last.list.forEach((p) => { row[p.a.i] = p.a; row[p.b.i] = p.b; });
      const g = make(open), h = make(no);
      st.textContent = g.length ? T('dupFound', { n: NH3.fmtNum(g.length) }) : T('dupNone', { n: NH3.fmtNum(last.count) });
      out.textContent = '';
      const show = (x, hid) => {
        const s = NH3.el('<section class="nh3-dup"><header><span></span><button type="button"></button></header></section>'), b = $('button', s);
        $('header span', s).textContent = T(['', 'dupWhyText', 'dupWhyId', 'dupWhyFile'][x.why]);
        b.textContent = T(hid ? 'dupAgain' : 'dupNot');
        b.addEventListener('click', () => { b.disabled = true; tell(hid ? 'dup' : 'nodup', x.ids).then(draw).catch(() => { b.disabled = false; P.say(T('qFail')); }); });
        x.ids.map((i) => row[i]).sort((p, q) => q.z - p.z).forEach((r) => {
          const f = last.more[r.i] || {}, a = NH3.el('<a class="nh3-duprow" target="_blank" rel="noopener"><img alt="" loading="lazy"><span><b></b><small></small><small class="nh3-duppath"></small></span>' + ico('chevron_right') + '</a>'), im = $('img', a);
          a.href = NH3.base + NH3.itemUrl(r.l, r.i);
          im.addEventListener('error', () => { im.style.visibility = 'hidden'; }, { once: true });
          if (r.c) im.src = NH3.cover(r.i, 120); else im.style.visibility = 'hidden';
          $('b', a).textContent = r.t;
          $('small', a).textContent = [cutTo(r.n || r.a, 70), r.d ? NH3.fmtDur(r.d) : '', size(r.z), langName(f.lg), f.kind, D.across ? r.ln : ''].filter(Boolean).join(' \u00b7 ');
          $('.nh3-duppath', a).textContent = f.path || '';
          s.appendChild(a);
        });
        return s;
      };
      const more = (l, hid, cap) => {
        l.slice(0, cap).forEach((x) => out.appendChild(show(x, hid)));
        if (l.length > cap) { const b = NH3.el('<button type="button" class="nh3-dupmore"></button>'); b.textContent = T('mfMore', { n: NH3.fmtNum(l.length) }); b.addEventListener('click', () => { b.remove(); l.slice(cap).forEach((x) => out.appendChild(show(x, hid))); }); out.appendChild(b); }
      };
      more(g, false, 25);
      if (g.length) { const p = document.createElement('p'); p.className = 'nh-hint'; p.textContent = T('dupDel'); out.appendChild(p); }
      if (h.length) {
        const b = NH3.el('<button type="button" class="nh3-dupmore"></button>');
        b.textContent = T('dupHidden', { n: NH3.fmtNum(h.length) });
        b.setAttribute('aria-expanded', String(D.hidden));
        b.addEventListener('click', () => { D.hidden = !D.hidden; draw(); });
        out.appendChild(b);
        if (D.hidden) more(h, true, 25);
      }
    }
    draw();
    return c;
  }

  // ================================================================== looks
  const st = document.createElement('style');
  st.id = 'nh3-books';
  st.textContent = [
    '[data-nh-ver]::before{content:"\\e53b\\2009" attr(data-nh-ver);position:absolute;z-index:30;right:.5em;bottom:.5em;display:flex;align-items:center;height:2em;padding:0 .62em 0 .5em;border-radius:99px;background:rgba(14,12,10,.82);color:#f5efe4;border:1px solid rgba(255,255,255,.18);font:700 .76em/1 var(--p3-sans,system-ui),var(--nh-icons,"Material Symbols Rounded"),"Material Symbols Rounded";font-variant-numeric:tabular-nums;pointer-events:none;box-shadow:0 2px 8px rgba(0,0,0,.4);}',
    '@media (hover:hover){[data-nh-ver]:hover::before{opacity:0;}}',
    '#nh3-vers{display:flex;flex-direction:column;gap:8px;margin-top:16px;font-family:var(--p3-sans);}#nh3-vers > span{font-size:.82rem;font-weight:600;color:var(--nh-muted);}',
    '@media (max-width:767px){#nh3-vers{align-items:center;}#nh3-vers > div{justify-content:center;}}',
    '#nh3-vers > div{display:flex;flex-wrap:wrap;gap:8px;align-items:stretch;}',
    '.nh3-ver{display:flex;align-items:center;gap:10px;max-width:290px;min-height:48px;padding:7px 15px 7px 12px;border-radius:14px;border:1px solid var(--nh-hairline-lit);background:var(--p3-hov);color:var(--nh-text-2);transition:border-color .15s;text-align:start;}',
    '.nh3-ver > .material-symbols{font-size:21px;opacity:.8;flex:none;}.nh3-ver > span:last-child{min-width:0;}.nh3-ver :is(b,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.nh3-ver b{font-size:.92rem;font-weight:600;line-height:1.3;color:var(--nh-text-1);}.nh3-ver small{font-size:.78rem;line-height:1.35;color:var(--nh-muted);font-variant-numeric:tabular-nums;}',
    '.nh3-ver.nh3-on{border-color:var(--p3-acc);box-shadow:inset 0 0 0 1px var(--p3-acc);cursor:default;}.nh3-ver.nh3-on > .material-symbols{color:var(--p3-acc-t);opacity:1;}',
    '@media (hover:hover){.nh3-ver:hover{border-color:var(--p3-acc);}}',
    '.nh3-vered{width:40px;display:flex;align-items:center;justify-content:center;border-radius:14px;color:var(--nh-muted);}.nh3-vered .material-symbols{font-size:19px;}@media (hover:hover){.nh3-vered:hover{background:var(--p3-hov);color:var(--nh-text-1);}}',
    ':is(.nh3-ver,.nh3-vered,.nh3-duprow,.nh3-dupmore,.nh3-dup header button):focus-visible{outline:2px solid var(--p3-acc);outline-offset:2px;}',
    '.nh3-lk-row,.nh3-duprow{display:flex;align-items:center;gap:12px;padding:8px 0;min-width:0;}:is(.nh3-lk-row,.nh3-duprow) img{width:46px;height:46px;flex:none;border-radius:8px;object-fit:cover;background:var(--p3-hov);}',
    ':is(.nh3-lk-row,.nh3-duprow) > span:not(.material-symbols){flex:1;min-width:0;}:is(.nh3-lk-row,.nh3-duprow) b{display:block;font-size:.93rem;font-weight:600;line-height:1.35;color:var(--nh-text-1);overflow-wrap:anywhere;}:is(.nh3-lk-row,.nh3-duprow) small{display:block;font-size:.8rem;line-height:1.45;color:var(--nh-muted);overflow-wrap:anywhere;}',
    '.nh3-lk-now:not(:empty){margin-bottom:14px;padding-bottom:8px;border-bottom:1px solid var(--nh-hairline-lit);}.nh3-lk-l{display:block;font-size:.88rem;line-height:1.5;color:var(--nh-text-2);margin-bottom:10px;}',
    '.nh3-lk-q{width:100%;height:42px;padding:0 14px;border-radius:12px;border:1px solid var(--nh-hairline-lit);background:var(--p3-hov);color:var(--nh-text-1);font:400 .95rem/1 var(--p3-sans);outline:none;}.nh3-lk-q:focus{border-color:var(--p3-acc);}.nh3-lk-list{margin-top:8px;min-height:120px;}.nh3-lk-list p{padding:16px 0;color:var(--nh-muted);font-size:.9rem;}',
    '.nh3-lk-row .nh3-btn{flex:none;}',
    '.nh3-dupx{display:flex;align-items:center;gap:10px;margin:14px 0;font-size:.92rem;color:var(--nh-text-2);cursor:pointer;}.nh3-dupx input{width:18px;height:18px;accent-color:var(--p3-acc);flex:none;}',
    '.nh3-dupgo{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;}.nh3-dupgo span{font-size:.88rem;color:var(--nh-text-2);}.nh3-dupgo button:disabled{opacity:.5;}',
    '.nh3-duplist:not(:empty){margin-top:16px;}.nh3-dup{padding:10px 14px 6px;border:1px solid var(--nh-hairline-lit);border-radius:14px;background:var(--nh-rail);}.nh3-dup + .nh3-dup{margin-top:10px;}',
    '.nh3-dup header{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:.8rem;font-weight:600;color:var(--p3-acc-t);}.nh3-dup header button,.nh3-dupmore{font:600 .82rem/1.3 var(--p3-sans);color:var(--nh-muted);padding:6px 0;cursor:pointer;}@media (hover:hover){.nh3-dup header button:hover,.nh3-dupmore:hover{color:var(--nh-text-1);}}',
    '.nh3-duprow > .material-symbols{font-size:18px;color:var(--nh-muted);}.nh3-duprow .nh3-duppath{font-size:.74rem;opacity:.85;}.nh3-duplist > .nh-hint{margin:12px 0 4px !important;}',
  ].join('\n');
  document.head.appendChild(st);

  // ================================================================== keeping it all current
  function tick() {
    if (!NH3.uid) return;
    versions();
    badges();
  }
  NH3.books = { dupCard, fold, same: (a, b) => sameBook(rowOf(a), rowOf(b)), index, titleKey, langOf, rowOf, sameBook, check, state: () => ({ lib, ed, page }) };
  NH3.onChange(tick);
})();
