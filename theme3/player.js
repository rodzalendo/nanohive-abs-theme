/* NanoHive ABS 3 - Player and queue  v1.1.2  (injected build) */

/* Loaded after features.js on ABS 3 (default.conf.template, $nh_tail). Three things:

   1. THE QUEUE. ABS 3 has one in the open page only: a reload empties it and it takes one
      library at a time. Ours is a list per user on the server (/_nh/api/queue), books and
      episodes from any library, the same on the phone and on the web. ABS's own queue is
      kept as a mirror of it: while something plays, ABS always holds
        [played before] [playing] [our list] [rest of the playlist] [next in the series]
      so "next", the lock screen and the end of a book are ABS's own doing, and go on
      working with the phone locked.
   2. THE PLAYER. ABS's player keeps all its controls and logic. This file only draws it
      anew (css at the end) and marks its buttons, so the css finds them in any language.
   3. THE COVER MENU on touch screens, where ABS shows no buttons on a cover at all.

   React owns the page: we never move or change its nodes, only add our own at places
   where React does not mind, and read its state through its own data (bridge). */

(function () {
  'use strict';
  if (!window.__NH_V3 || !window.NH3) return;
  const NH3 = window.NH3, T = NH3.T, esc = NH3.esc, root = document.documentElement;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const LS = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const ico = (n, c) => '<span class="material-symbols' + (c ? ' ' + c : '') + '" aria-hidden="true">' + n + '</span>';
  const touch = () => window.matchMedia('(hover: none), (pointer: coarse)').matches && !window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
  const small = () => window.innerWidth < 1024;

  // ================================================================== ABS's player state
  // MediaProvider keeps what is playing and its queue in React state. React holds two
  // copies of the tree, but both share each state's "queue" object: lastRenderedState is
  // always what is on screen, dispatch sets a new value.
  let br = null, noBridge = false;
  function bridge() {
    if (br && br.comp.return && br.comp.memoizedState) return br;
    br = null;
    if (!NH3.ready) return null;
    let f = NH3.fiber($('.page-bg-gradient > div > *') || $('.page-bg-gradient') || $('header.box-shadow-appbar') || $('header'));
    for (let i = 0; f && i < 900; i++, f = f.return) {
      const v = f.memoizedProps && f.memoizedProps.value;
      if (!v || typeof v !== 'object' || typeof v.playItem !== 'function' || !('playerControls' in v)) continue;
      const q = [];
      for (let h = f.return && f.return.memoizedState; h; h = h.next) if (h.queue && typeof h.queue.dispatch === 'function') q.push(h.queue);
      // in this order: item, episode, queue, play the next one, full screen
      const at = q.findIndex((x) => Array.isArray(x.lastRenderedState));
      const ok = at >= 2 && q[at + 2] && typeof q[at + 1].lastRenderedState === 'boolean' && typeof q[at + 2].lastRenderedState === 'boolean';
      if (!ok) {
        if (!noBridge && window.console) console.warn('[NanoHive] this Audiobookshelf keeps its queue differently, ours is switched off');
        noBridge = true;
        return null;
      }
      noBridge = false;
      br = { prov: f, comp: f.return, item: q[at - 2], ep: q[at - 1], list: q[at], auto: q[at + 1], full: q[at + 2],
        set: q.find((x) => { const v = x.lastRenderedState; return v && typeof v === 'object' && 'playbackRate' in v && 'jumpForwardAmount' in v; }) || null };
      return br;
    }
    return null;
  }
  // the functions ABS hands to its own buttons
  function abs() {
    const b = bridge();
    if (!b) return null;
    const alt = b.prov.alternate, a = b.prov.memoizedProps, z = alt && alt.memoizedProps;
    if (z && z.value && z.value.playerQueueItems === b.list.lastRenderedState) return z.value;
    return a && a.value;
  }
  const keyOf = (i, e) => (e ? i + '.' + e : i);
  function live() {
    const b = bridge();
    if (!b) return { key: '', item: null, ep: '', list: [] };
    const item = b.item.lastRenderedState, ep = b.ep.lastRenderedState || '';
    return { key: item ? keyOf(item.id, ep) : '', item, ep, list: b.list.lastRenderedState };
  }
  const autoOn = () => { const b = bridge(); return !b || b.auto.lastRenderedState !== false; };

  // ================================================================== rows
  // { i item, e episode or '', l library, t title, s author or podcast, c has a cover, d seconds, a added (s) }
  const K = (r) => keyOf(r.i, r.e);
  const MAX = 300;
  function bookRow(li) {
    const m = li && li.media, md = m && m.metadata;
    if (!md || li.mediaType === 'podcast' || li.isMissing || li.isInvalid) return null;
    if (!(m.numTracks || m.numAudioFiles || (m.tracks && m.tracks.length) || (m.audioFiles && m.audioFiles.length))) return null;
    const who = Array.isArray(md.authors) && md.authors.length ? md.authors.map((a) => a.name).join(', ') : md.authorName || '';
    return { i: li.id, e: '', l: li.libraryId, t: md.title || '', s: who, c: m.coverPath ? 1 : 0, d: Math.round(m.duration || 0) };
  }
  function epRow(li, ep) {
    if (!ep || !ep.id) return null;
    const m = (li && li.media) || ep.podcast || {}, md = m.metadata || {};
    const d = ep.duration || (ep.audioFile && ep.audioFile.duration) || (ep.audioTrack && ep.audioTrack.duration) || 0;
    const i = (li && li.id) || ep.libraryItemId, l = (li && li.libraryId) || ep.libraryId || NH3.libId();
    return i && l ? { i, e: ep.id, l, t: ep.title || '', s: md.title || '', c: m.coverPath ? 1 : 0, d: Math.round(d) } : null;
  }
  const fromAbs = (o) => ({ i: o.libraryItemId, e: o.episodeId || '', l: o.libraryId, t: o.title || '', s: o.subtitle || '', c: o.coverPath ? 1 : 0, d: Math.round(o.duration || 0) });
  // ABS compares its rows by identity in places, so each of ours is made once
  let absObjs = {};
  function toAbs(r) {
    const k = K(r), o = absObjs[k];
    if (o && o.title === r.t && o.libraryId === r.l) return o;
    return (absObjs[k] = { libraryItemId: r.i, libraryId: r.l, episodeId: r.e || null, title: r.t, subtitle: r.s, caption: '', duration: r.d || null, coverPath: r.c ? 'cover' : null, nhq: 1 });
  }

  // ================================================================== our list
  // items: the user's own list, saved on the server. ops: changes not saved yet, kept as
  // changes so they can be repeated on top of what another device saved in the meantime.
  // cur, row: what is playing (it stays in the list until it is finished or skipped).
  // prev: played before it. from: the rest of the playlist, collection or podcast ABS
  // started. tail: the next book of the series, when that setting is on.
  const fresh = (uid) => ({ uid, items: [], ops: [], rev: 0, at: 0, cur: '', row: null, src: '', prev: [], from: null, tail: null, tailFor: '', seen: null, pos: 0, dur: 0, endAt: 0, sending: false, tries: 0, timer: 0, local: false, loading: null });
  let S = fresh('');
  let sent = new WeakSet(); // lists we gave to ABS

  function apply(list, o) {
    let l = list.slice();
    const at = (k) => l.findIndex((r) => K(r) === k);
    if (o.t === 'add') {
      if (o.next) {
        const mine = {};
        o.rows.forEach((r) => { mine[K(r)] = 1; });
        l = l.filter((r) => !mine[K(r)]);
        l.splice(o.after ? at(o.after) + 1 : 0, 0, ...o.rows);
      } else o.rows.forEach((r) => { if (at(K(r)) < 0) l.push(r); });
    } else if (o.t === 'del') l = l.filter((r) => o.keys.indexOf(K(r)) < 0);
    else if (o.t === 'move' || o.t === 'ins') {
      let r = o.row;
      const i = at(o.t === 'move' ? o.key : K(r));
      if (o.t === 'move') { if (i < 0) return l; r = l.splice(i, 1)[0]; } else if (i >= 0) return l;
      const to = o.to ? at(o.to) : -1;
      l.splice(to < 0 ? l.length : to, 0, r);
    }
    return l.slice(0, MAX);
  }
  function keep() {
    if (S.uid) LS.set('nh3-queue:' + S.uid, { rev: S.rev, items: S.items, ops: S.ops });
  }
  function change(o) {
    S.items = apply(S.items, o);
    S.ops.push(o);
    keep(); save(); mirrorOut(); paint();
  }
  function save(ms) {
    clearTimeout(S.timer);
    const s = S;
    S.timer = setTimeout(() => { if (s === S) push(); }, ms === undefined ? 350 : ms);
  }
  function push() {
    const s = S, n = s.ops.length;
    if (s.sending || !n || !s.uid || s.local) return;
    s.sending = true;
    NH3.api('/_nh/api/queue', { method: 'POST', body: JSON.stringify({ rev: s.rev, items: s.items }), keepalive: document.hidden }).then((r) => {
      if (r.status === 404) { s.local = true; return null; }
      if (r.status !== 200 && r.status !== 409) throw new Error('queue ' + r.status);
      return r.json().then((j) => ({ ok: r.status === 200, j }));
    }).then((x) => {
      s.sending = false;
      if (s !== S || !x) return;
      if (x.ok) { s.ops.splice(0, n); s.tries = 0; }
      take(x.j);
      if (x.ok) tell();
      if (s.ops.length && ++s.tries < 8) save(x.ok ? 50 : 60 + Math.random() * 240);
    }).catch(() => { s.sending = false; if (s === S && ++s.tries < 8) save(4000 * s.tries); });
  }
  // the list as the server has it, plus what was changed here since
  function take(j) {
    S.rev = Number(j.rev) || 0;
    S.items = S.ops.reduce(apply, j.items || []);
    S.at = Date.now();
    keep(); dropFinished(); mirrorOut(); paint();
  }
  function load() {
    const s = S;
    if (!s.uid || s.local) return Promise.resolve();
    if (s.loading) return s.loading;
    s.at = Date.now();
    s.loading = NH3.api('/_nh/api/queue' + (s.rev ? '?rev=' + s.rev : '')).then((r) => {
      if (r.status === 404) s.local = true; // no such address on this proxy: this browser only
      return r.ok ? r.json() : null;
    }).then((j) => { if (s === S && j && !j.same) take(j); }).catch(() => {}).then(() => { s.loading = null; if (s === S && s.ops.length && !s.sending) save(50); });
    return s.loading;
  }
  // other tabs of this browser hear about it at once, other devices when they next look
  let chan = null;
  try { chan = new BroadcastChannel('nh3-queue'); chan.onmessage = (e) => { const d = e.data || {}; if (d.u && d.u === S.uid && d.rev > S.rev) take(d); }; } catch (e) {}
  function tell() { try { if (chan) chan.postMessage({ u: S.uid, rev: S.rev, items: S.items }); } catch (e) {} }

  // a book finished after it was put in the queue is done with, wherever it was played
  function dropFinished() {
    const p = progress();
    if (!p) return;
    const gone = S.items.filter((r) => {
      if (K(r) === S.cur || !r.a) return false;
      const m = p.getForLibraryItem(r.i, r.e || undefined);
      return m && m.isFinished && m.finishedAt > r.a * 1000 + 1000;
    }).map(K);
    if (gone.length) change({ t: 'del', keys: gone });
  }

  // ABS's own live progress per user
  let ump = null;
  function progress() {
    const u = NH3.ctx('user', (v) => v.userMediaProgress && typeof v.userMediaProgress.getForLibraryItem === 'function');
    if (u) ump = u.userMediaProgress;
    return ump;
  }
  const prog = (r) => (ump && ump.getForLibraryItem(r.i, r.e || undefined)) || null;
  function leftOf(r) {
    const p = prog(r), d = r.d || (p && p.duration) || 0;
    return p && !p.isFinished && p.currentTime > 30 && d ? Math.max(0, d - p.currentTime) : d;
  }

  // ================================================================== what comes next
  function ahead() {
    const seen = {}, own = [], from = [];
    if (S.cur) seen[S.cur] = 1;
    const put = (out) => (r) => { const k = K(r); if (!seen[k]) { seen[k] = 1; out.push(r); } };
    S.items.forEach(put(own));
    if (S.from) S.from.rows.forEach(put(from));
    return { own, from, tail: S.tail && S.tailFor === S.cur && !own.length && !from.length && !seen[K(S.tail)] ? S.tail : null };
  }
  function mirror() {
    const a = ahead(), next = a.own.concat(a.from, a.tail ? [a.tail] : []), seen = {};
    seen[S.cur] = 1;
    next.forEach((r) => { seen[K(r)] = 1; });
    const before = S.prev.filter((r) => !seen[K(r)] && (seen[K(r)] = 1)).slice(-20);
    return before.concat([S.row], next).map(toAbs);
  }
  // give ABS the list, but only when it differs from the one it has
  function mirrorOut() {
    const b = bridge();
    if (!b || !S.cur || !S.row || live().key !== S.cur) return;
    const want = mirror(), have = S.out || b.list.lastRenderedState;
    if (have.length === want.length && want.every((o, i) => o === have[i])) return;
    sent.add(want);
    S.out = want;
    b.list.dispatch(want);
  }

  // Called after every change on the page, on the player's own events and once a second
  // while something plays (the page's own ticks stand still with the phone locked).
  const ears = [];
  const hear = () => ears.forEach((fn) => { try { fn(); } catch (e) { if (window.console) console.warn('[NanoHive]', e); } });
  function sync() {
    if (!S.uid) return;
    hear();
    const p = live();
    if (S.out && p.list === S.out) { S.seen = p.list; S.out = null; }
    if (p.key === S.cur && (p.list === S.seen || !p.key)) { S.seen = p.list; return; }
    const was = S.seen, old = S.cur;
    S.seen = p.list;
    if (!p.key) return closed();
    if (sent.has(p.list)) { if (p.key === old) return; step(p.key); }
    else if (p.list.length && p.list.every((o) => o.nhq)) { // ABS took rows out: a deleted book, its own Remove
      const left = {};
      p.list.forEach((o) => { left[keyOf(o.libraryItemId, o.episodeId)] = 1; });
      const gone = (was || []).map((o) => keyOf(o.libraryItemId, o.episodeId)).filter((k) => !left[k]);
      S.prev = S.prev.filter((r) => gone.indexOf(K(r)) < 0);
      if (S.from) S.from.rows = S.from.rows.filter((r) => gone.indexOf(K(r)) < 0);
      if (p.key !== old) step(p.key);
      if (S.items.some((r) => gone.indexOf(K(r)) >= 0)) change({ t: 'del', keys: gone });
    } else if (p.key === old && p.list.length > 1 && !p.list[p.list.length - 1].nhq && p.list.slice(0, -1).every((o) => o.nhq)) { // ABS's own Add to queue
      add([fromAbs(p.list[p.list.length - 1])]);
    } else adopt(p);
    S.out = null;
    mirrorOut(); paint();
  }
  function begin(key, row, src) {
    S.cur = key; S.row = row; S.src = src;
    S.tail = null; S.tailFor = ''; S.pos = 0; S.endAt = 0;
    S.dur = row ? row.d : 0;
    keepFrom(); watch(); nextInSeries();
  }
  const done = () => S.dur > 0 && S.pos >= S.dur - 8;
  // the next or the previous one of our own list started
  function step(key) {
    const old = S.row, was = S.cur, back = S.prev.length && K(S.prev[S.prev.length - 1]) === key;
    if (back) {
      const r = S.prev.pop();
      if (S.src === 'from' && S.from && old) S.from.rows.unshift(old);
      begin(key, r, S.items.some((x) => K(x) === key) ? 'own' : 'back');
      return;
    }
    if (old) S.prev = S.prev.concat([old]).slice(-30);
    if (was && S.items.some((r) => K(r) === was)) change({ t: 'del', keys: [was] });
    const own = S.items.find((r) => K(r) === key), i = S.from ? S.from.rows.findIndex((r) => K(r) === key) : -1;
    if (own) begin(key, own, 'own');
    else if (i >= 0) { const r = S.from.rows.splice(0, i + 1).pop(); begin(key, r, 'from'); }
    else if (S.tail && K(S.tail) === key) { const r = S.tail; begin(key, r, 'tail'); say(T('apNext') + ' · ' + r.t); }
    else begin(key, rowOfLive() || old, 'other');
  }
  function rowOfLive() {
    const p = live();
    if (!p.item) return null;
    if (p.ep) return epRow(p.item, ((p.item.media && p.item.media.episodes) || []).find((e) => e.id === p.ep) || { id: p.ep });
    return bookRow(p.item) || { i: p.item.id, e: '', l: p.item.libraryId, t: '', s: '', c: 0, d: 0 };
  }
  // something was started outside our list: a Play button anywhere, a playlist, a podcast
  function adopt(p) {
    const rows = p.list.map(fromAbs), at = rows.findIndex((r) => K(r) === p.key);
    if (S.cur && S.cur !== p.key && done() && S.items.some((r) => K(r) === S.cur)) change({ t: 'del', keys: [S.cur] });
    const rest = at >= 0 ? rows.slice(at + 1) : [], row = at >= 0 ? rows[at] : rowOfLive();
    const memo = LS.get('nh3-qfrom:' + S.uid);
    S.prev = at > 0 ? rows.slice(0, at) : [];
    if (rest.length || S.prev.length) S.from = { n: listName(p), rows: rest };
    // picking a book of a playlist up again later goes on with the rest of the playlist
    else if (memo && memo.k === p.key && memo.rows && memo.rows.length && Date.now() - memo.ts < 14 * 864e5) S.from = { n: memo.n, rows: memo.rows };
    else S.from = null;
    const own = S.items.findIndex((r) => K(r) === p.key);
    begin(p.key, row, own >= 0 ? 'own' : S.from ? 'from' : 'other');
    if (own > 0) change({ t: 'move', key: p.key, to: K(S.items[0]) });
  }
  function closed() {
    const was = S.cur;
    if (was && done() && S.items.some((r) => K(r) === was)) change({ t: 'del', keys: [was] });
    S.cur = ''; S.row = null; S.src = ''; S.prev = []; S.from = null; S.tail = null; S.out = null; S.pos = S.dur = 0;
    absObjs = {};
    paint();
  }
  function keepFrom() {
    const k = 'nh3-qfrom:' + S.uid;
    if (S.cur && S.from && S.from.rows.length) LS.set(k, { k: S.cur, n: S.from.n, rows: S.from.rows.slice(0, 100), ts: Date.now() });
    else { const m = LS.get(k); if (m && m.k === S.cur) LS.set(k, null); }
  }
  // the name of the playlist, collection or podcast the list came from
  function listName(p) {
    const r = NH3.route(), pods = p.list.every((o) => o.libraryItemId === p.item.id);
    if (p.ep && pods) return (p.item.media && p.item.media.metadata && p.item.media.metadata.title) || '';
    if (/^(collection|playlist|playlists|series-page|latest)$/.test(r.name) || /\/(playlists?|collection|latest)\b/.test(r.path)) {
      const h = $('.page-bg-gradient h1');
      if (h) return h.textContent.trim();
    }
    return '';
  }

  // ---- once a second while something plays -------------------------------------------
  let beat = 0;
  function watch() { if (!beat) beat = setInterval(second, 1000); }
  function second() {
    sync();
    const v = S.cur && abs();
    if (!v) { if (!S.cur) { clearInterval(beat); beat = 0; } return; }
    S.pos = v.playerControls.getCurrentTime() || 0;
    const it = live().item, d = it && it.media && it.media.duration;
    if (!live().ep && d) S.dur = d;
    // another device may have changed the list: look once more shortly before the end
    const left = S.dur - S.pos;
    if ((left < 45 && left > 0 && Date.now() - S.at > 30000) || Date.now() - S.at > (panel.on ? 20000 : 120000)) load();
    stuck(v);
    jumps();
    if (panel.on && !document.hidden) panel.time();
  }
  // the next one should have started by now: it was deleted, or its library is out of reach
  function stuck(v) {
    if (!done() || !autoOn() || (document.getElementById('audio-player') || {}).paused === false) { S.endAt = 0; return; }
    if (!S.endAt) { S.endAt = Date.now(); return; }
    const a = ahead(), next = a.own[0] || a.from[0] || a.tail;
    if (!next || Date.now() - S.endAt < 7000 || S.pos < S.dur - 2) return;
    S.endAt = Date.now() + 20000;
    playRow(next);
  }

  // ---- the next book of the series --------------------------------------------------
  // features.js has the switch (autoplaySeries) and plays it when ABS's own queue is off.
  function nextInSeries() {
    if (NH3.settings.autoplaySeries !== true || !S.row || S.row.e) return;
    const key = S.cur, uid = S.uid;
    if (S.tailFor === key) return;
    S.tailFor = key;
    const p = live(), md = p.item && p.item.media && p.item.media.metadata;
    const one = (s) => (Array.isArray(s) ? s[0] : s);
    Promise.resolve(md && one(md.series) && one(md.series).id ? p.item : NH3.json('/api/items/' + S.row.i + '?expanded=1')).then((li) => {
      const s = one(li.media.metadata.series);
      return s && s.id ? seriesRows(li.libraryId, s.id, true) : null;
    }).then((x) => {
      if (!x || uid !== S.uid || key !== S.cur) return;
      const at = x.findIndex((r) => K(r) === key);
      progress();
      S.tail = x.slice(at + 1).find((r) => { const g = prog(r); return !(g && g.isFinished) && !(NH3.mine && NH3.mine.dnf(r.i)); }) || null;
      mirrorOut(); paint();
    }).catch(() => { if (S.cur === key) S.tailFor = ''; });
  }
  const seqOf = (s) => { const n = parseFloat(String((s && s.sequence) == null ? '' : s.sequence).replace(',', '.')); return isFinite(n) ? n : null; };
  // a whole series in its order (books without a number keep ABS's order)
  function seriesRows(lib, id, all) {
    const key = btoa(id).replace(/=/g, '');
    return NH3.json('/api/libraries/' + lib + '/items?limit=300&filter=series.' + encodeURIComponent(key)).then((j) => {
      const l = ((j && j.results) || []).map((li) => {
        const s = li.media && li.media.metadata && li.media.metadata.series;
        return { r: bookRow(li), q: seqOf(Array.isArray(s) ? s.find((x) => x.id === id) || s[0] : s) };
      }).filter((x) => x.r);
      if (l.some((x) => x.q !== null)) l.sort((a, b) => (a.q === null) - (b.q === null) || a.q - b.q);
      return all ? l.map((x) => x.r) : unheard(l.map((x) => x.r));
    });
  }
  // like ABS's Play all: without what is finished, unless all of it is
  function unheard(rows) {
    progress();
    const l = rows.filter((r) => { const p = prog(r); return !(p && p.isFinished); });
    return l.length ? l : rows;
  }

  // ================================================================== doing things
  // Start one of our rows. It goes to the top of the list; what was playing stays in the
  // list if it was there and is not finished.
  function playRow(r, at) {
    const b = bridge(), v = abs();
    if (!b || !v) return Promise.resolve(false);
    const k = K(r);
    if (k === S.cur) { if (at >= 0) jump(at); else v.playerControls.playPause(); return Promise.resolve(true); }
    const mine = typeof v.beginPlayRequest === 'function' ? v.beginPlayRequest() : () => true;
    return NH3.api('/api/items/' + encodeURIComponent(r.i) + '?expanded=1').then((x) => {
      if (x.status === 404 || x.status === 403) throw new Error('gone');
      if (!x.ok) throw new Error('item ' + x.status);
      return x.json();
    }).then((li) => {
      if (!mine()) return false;
      let item = li;
      if (r.e) {
        const ep = ((li.media && li.media.episodes) || []).find((y) => y.id === r.e);
        if (!ep) throw new Error('gone');
        item = Object.assign({}, li, { libraryFiles: (li.libraryFiles || []).filter((y) => y.fileType === 'image'), media: Object.assign({}, li.media, { episodes: [ep] }) });
      }
      const old = S.row, was = S.cur, i = S.from ? S.from.rows.findIndex((y) => K(y) === k) : -1;
      if (was && done() && S.items.some((y) => K(y) === was)) S.pend = { t: 'del', keys: [was] };
      if (old) S.prev = S.prev.concat([old]);
      if (i >= 0) { const cut = S.from.rows.splice(0, i + 1); cut.pop(); S.prev = S.prev.concat(cut); }
      S.prev = S.prev.filter((y) => K(y) !== k).slice(-30);
      const own = S.items.findIndex((y) => K(y) === k);
      const tail = S.tail && K(S.tail) === k;
      begin(k, own >= 0 ? S.items[own] : r, own >= 0 ? 'own' : i >= 0 ? 'from' : tail ? 'tail' : 'other');
      if (own > 0) { const o = { t: 'move', key: k, to: K(S.items[0]) }; S.items = apply(S.items, o); S.ops.push(o); }
      if (S.pend) { S.items = apply(S.items, S.pend); S.ops.push(S.pend); S.pend = null; }
      keep(); if (S.ops.length) save();
      const list = mirror();
      sent.add(list);
      S.out = null; S.seen = list;
      abs().playItem(Object.assign({ libraryItem: item, episodeId: r.e || null, queueItems: list }, at >= 0 ? { startTime: at } : null));
      paint();
      return true;
    }).catch((e) => {
      if (e && e.message === 'gone') gone(r); else say(T('qFail'));
      return false;
    });
  }
  // to a spot in what is playing, and play from there
  function jump(at) {
    const v = abs(), a = document.getElementById('audio-player');
    v.playerControls.seek(at);
    if (a && a.paused) v.playerControls.playPause();
  }
  function gone(r) {
    const k = K(r), end = done();
    if (S.from) S.from.rows = S.from.rows.filter((y) => K(y) !== k);
    if (S.tail && K(S.tail) === k) S.tail = null;
    say(T('qGone', { t: r.t }));
    if (S.items.some((y) => K(y) === k)) change({ t: 'del', keys: [k] }); else { mirrorOut(); paint(); }
    const a = ahead(), next = a.own[0] || a.from[0];
    if (end && S.cur && next && autoOn()) playRow(next);
  }
  // Add to the end, or right after what is playing.
  function add(rows, next) {
    const a = Math.round(Date.now() / 1000);
    rows = rows.filter((r) => r && r.i && r.l && K(r) !== S.cur).map((r) => Object.assign({}, r, { a }));
    const fresh = rows.filter((r) => !S.items.some((x) => K(x) === K(r)));
    const room = MAX - S.items.length;
    if (!rows.length) return 0;
    if (fresh.length > room) { say(T('qFull')); if (room <= 0) return 0; rows = next ? rows.slice(0, room) : fresh.slice(0, room); }
    if (S.from) { const ks = rows.map(K); S.from.rows = S.from.rows.filter((r) => ks.indexOf(K(r)) < 0); }
    change({ t: 'add', rows, next: !!next, after: next && S.items.some((r) => K(r) === S.cur) ? S.cur : '' });
    return next ? rows.length : fresh.length;
  }
  function addSay(rows, next) {
    const n = add(rows, next);
    if (!n && !rows.length) return;
    say(next ? T('qSoon') : n === 1 || !n ? T('qAdded') : T('qAddedN', { n: NH3.fmtNum(n) }), T('qOpen'), () => panel.open());
  }
  function removeKey(k, quiet) {
    const i = S.items.findIndex((r) => K(r) === k), r = S.items[i], to = S.items[i + 1];
    if (i >= 0) {
      change({ t: 'del', keys: [k] });
      if (!quiet) say(T('qRemoved'), T('qUndo'), () => change({ t: 'ins', row: r, to: to ? K(to) : '' }));
    } else if (S.from && S.from.rows.some((x) => K(x) === k)) {
      S.from.rows = S.from.rows.filter((x) => K(x) !== k);
      keepFrom(); mirrorOut(); paint();
    }
  }
  function clearOwn() {
    const rows = S.items.filter((r) => K(r) !== S.cur);
    if (!rows.length) return;
    change({ t: 'del', keys: rows.map(K) });
    say(T('qCleared'), T('qUndo'), () => change({ t: 'add', rows }));
  }
  const inQueue = (k) => S.items.some((r) => K(r) === k);
  // "Continue" on the app's icon: go on with what is in the player, else with the last one heard
  function resume() {
    if (live().key) {
      const a = document.getElementById('audio-player'), v = abs();
      if (a && a.paused && v) v.playerControls.playPause();
      return Promise.resolve(true);
    }
    return NH3.json('/api/me/items-in-progress?limit=10').then((j) => {
      const r = ((j && j.libraryItems) || []).map((li) => (li.recentEpisode ? epRow(li, li.recentEpisode) : bookRow(li))).find(Boolean);
      return r ? playRow(r) : false;
    }).catch(() => false);
  }
  NH3.queue = { add: addSay, remove: removeKey, has: inQueue, play: playRow, open: () => panel.open(), resume, say, rows: { book: bookRow, episode: epRow, series: seriesRows }, state: () => S };

  // ================================================================== small message with a button
  let sayT = 0;
  function say(msg, act, fn) {
    let b = document.getElementById('p3-say');
    if (!b) { b = document.createElement('div'); b.id = 'p3-say'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = '<span></span>' + (act ? '<button type="button"></button>' : '');
    b.firstChild.textContent = msg;
    if (act) { b.lastChild.textContent = act; b.lastChild.addEventListener('click', () => { b.classList.remove('p3-on'); fn(); }); }
    clearTimeout(sayT);
    requestAnimationFrame(() => b.classList.add('p3-on'));
    sayT = setTimeout(() => b.classList.remove('p3-on'), act ? 6000 : 3500);
  }

  function hush() { const b = document.getElementById('p3-say'); if (b) b.classList.remove('p3-on'); }

  // ================================================================== Back closes our sheets
  // One history entry per open sheet, a copy of the current one, so Next.js and ABS's own
  // "Back closes the player" never notice.
  const layers = [];
  let popping = null;
  if (history.state && history.state.nh3Layer) history.replaceState(Object.assign({}, history.state, { nh3Layer: 0 }), '');
  function layerOpen(close) {
    layers.push(close);
    history.pushState(Object.assign({}, history.state, { nh3Layer: layers.length }), '');
  }
  function layerGone(close) {
    const i = layers.indexOf(close);
    if (i < 0) return Promise.resolve();
    layers.splice(i, 1);
    if (!(history.state && history.state.nh3Layer)) return Promise.resolve();
    return new Promise((res) => {
      const end = () => { if (popping === end) popping = null; res(); };
      popping = end;
      history.back();
      setTimeout(end, 500);
    });
  }
  window.addEventListener('popstate', (e) => {
    if (popping) { e.stopImmediatePropagation(); popping(); return; }
    if (layers.length) { e.stopImmediatePropagation(); layers.pop()(true); }
  }, true);

  // A sheet from the bottom on phones, used by the queue and the cover menu.
  // Swipe it down by its head to close.
  function swipeDown(box, handle, close) {
    let y0 = null, dy = 0, t0 = 0;
    handle.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a, input, label') || !small()) return;
      y0 = e.clientY; dy = 0; t0 = e.timeStamp;
      handle.setPointerCapture(e.pointerId);
      box.style.transition = 'none';
    });
    handle.addEventListener('pointermove', (e) => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      box.style.transform = 'translateY(' + dy + 'px)';
    });
    const up = (e) => {
      if (y0 === null) return;
      const fast = dy / Math.max(1, e.timeStamp - t0) > 0.5;
      y0 = null;
      box.style.transition = '';
      box.style.transform = '';
      if (dy > 110 || (fast && dy > 30)) close();
    };
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }

  // ================================================================== the queue panel
  let libNames = {};
  const panel = {
    on: false, el: null, busy: false, sig: '',
    open() {
      if (panel.on) return;
      if (!panel.el) panel.build();
      panel.on = true;
      panel.back = document.activeElement;
      panel.el.hidden = false;
      panel.el.classList.toggle('p3-sheet', small());
      root.classList.add('p3-q-open');
      hush();
      panel.sheet = small();
      if (panel.sheet) layerOpen(panel.shut);
      panel.draw(true);
      void panel.el.offsetWidth;
      panel.el.classList.add('p3-on');
      panel.el.querySelector('.p3-box').focus({ preventScroll: true });
      load();
      NH3.libraries().then((l) => { l.forEach((x) => { libNames[x.id] = x.name; }); panel.draw(true); });
      paint();
    },
    // fromBack: the Back button already took the history entry
    shut(fromBack) {
      if (!panel.on) return Promise.resolve();
      panel.on = false;
      panel.el.classList.remove('p3-on');
      root.classList.remove('p3-q-open');
      setTimeout(() => { if (!panel.on) panel.el.hidden = true; }, 260);
      if (panel.back && panel.back.isConnected && panel.back.focus) panel.back.focus({ preventScroll: true });
      paint();
      return panel.sheet && fromBack !== true ? layerGone(panel.shut) : Promise.resolve();
    },
    build() {
      const el = panel.el = NH3.el('<div id="p3-q" class="nh3-our" hidden><div class="p3-veil"></div><section class="p3-box" role="dialog" tabindex="-1">' +
        '<div class="p3-qhead"><i class="p3-bar"></i><h2></h2><span class="p3-sum"></span><button type="button" class="p3-ic p3-qm" data-a="marks">' + ico('bookmarks') + '</button><button type="button" class="p3-ic p3-qx" data-a="close">' + ico('close') + '</button></div>' +
        '<div class="p3-qbody"><button type="button" class="p3-start" data-a="start">' + ico('play_arrow', 'fill') + '<span></span></button>' +
        '<h3 data-h="now"></h3><ul data-l="now"></ul><h3 data-h="own"><span></span><button type="button" data-a="clear"></button></h3><ul data-l="own"></ul>' +
        '<h3 data-h="from"></h3><ul data-l="from"></ul><button type="button" class="p3-all" data-a="all"></button><h3 data-h="tail"></h3><ul data-l="tail"></ul>' +
        '<div class="p3-empty">' + ico('queue_music') + '<b></b><p></p></div></div>' +
        '<label class="p3-qfoot"><span></span><button type="button" role="switch" class="p3-sw" data-a="auto"><i></i></button></label></section></div>');
      document.body.appendChild(el);
      el.addEventListener('click', panel.click);
      // ABS's shortcuts (space, arrows) listen on the page: not while the focus is in here
      el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') { panel.keys(e); e.stopPropagation(); } });
      const box = $('.p3-box', el);
      swipeDown(box, $('.p3-qhead', el), () => panel.shut());
      el.addEventListener('pointerdown', (e) => { const g = e.target.closest('.p3-grab'); if (g) panel.drag(e, g.closest('li')); });
    },
    find(k) {
      const a = ahead();
      return (S.row && K(S.row) === k && S.row) || a.own.concat(a.from, a.tail ? [a.tail] : []).find((r) => K(r) === k);
    },
    click(e) {
      if (e.target.classList.contains('p3-veil')) return panel.shut();
      const link = e.target.closest('a[href]');
      if (link) {
        e.preventDefault();
        const to = link.getAttribute('href');
        const v = abs();
        const full = bridge() && bridge().full.lastRenderedState;
        const go = () => { if (full && v) v.setPlayerFullscreen(false); setTimeout(() => NH3.go(to), full ? 260 : 0); };
        if (panel.sheet || full) panel.shut().then(go); else NH3.go(to);
        return;
      }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const li = b.closest('li'), k = li && li.dataset.k, r = k && panel.find(k), a = b.dataset.a;
      if (a === 'close') panel.shut();
      else if (a === 'marks') panel.shut().then(() => NH3.mine && NH3.mine.openMarks('all'));
      else if (a === 'clear') clearOwn();
      else if (a === 'all') { panel.more = true; panel.draw(true); }
      else if (a === 'auto') { const v = abs(); if (v) v.setPlayerQueueAutoPlay(!autoOn()); setTimeout(() => panel.draw(true), 60); }
      else if (a === 'start') { const n = ahead().own[0]; if (n) panel.play(n, $('ul[data-l="own"] li', panel.el)); }
      else if (a === 'play' && r) panel.play(r, li);
      else if (a === 'del' && k) {
        const next = li.nextElementSibling || li.previousElementSibling;
        removeKey(k);
        const f = next && next.isConnected && $('[data-a="del"]', next);
        if (f && !touch()) f.focus({ preventScroll: true });
      }
    },
    play(r, li) {
      if (li) li.classList.add('p3-wait');
      playRow(r).then(() => { if (li) li.classList.remove('p3-wait'); });
    },
    keys(e) {
      const g = e.target.closest && e.target.closest('.p3-grab');
      if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      const li = g.closest('li'), k = li.dataset.k, l = ahead()[li.parentNode.dataset.l], i = l.findIndex((r) => K(r) === k), j = e.key === 'ArrowUp' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= l.length) return;
      panel.put(li.parentNode.dataset.l, k, li.parentNode.dataset.l, j);
      const n = $('li[data-k="' + k + '"] .p3-grab', panel.el);
      if (n) n.focus({ preventScroll: true });
    },
    // row k moves to place j (counted without itself) of our list or of the playlist's rest
    put(src, k, dst, j) {
      const a = ahead(), r = a.own.concat(a.from).find((x) => K(x) === k), l = a[dst].filter((x) => K(x) !== k), to = l[j] ? K(l[j]) : '';
      if (!r) return;
      if (src === 'from') S.from.rows = S.from.rows.filter((x) => K(x) !== k);
      if (dst === 'own') {
        if (src === 'own') change({ t: 'move', key: k, to });
        else change({ t: 'ins', row: Object.assign({}, r, { a: Math.round(Date.now() / 1000) }), to });
      } else {
        const at = to ? S.from.rows.findIndex((x) => K(x) === to) : S.from.rows.length;
        S.from.rows.splice(at, 0, r);
        mirrorOut(); paint();
      }
      keepFrom();
      panel.draw(true);
    },
    drag(e, li) {
      if (e.button) return;
      e.preventDefault();
      const ul = li.parentNode, src = ul.dataset.l, body = $('.p3-qbody', panel.el);
      const own = $$('ul[data-l="own"] > li', panel.el), from = src === 'from' ? $$('ul[data-l="from"] > li', panel.el) : [], head = src === 'from' ? $('h3[data-h="from"]', panel.el) : null;
      const all = src === 'from' ? own.concat([head], from) : own;
      const top0 = body.scrollTop, y0 = e.clientY, box = all.map((x) => { const q = x.getBoundingClientRect(); return { x, top: q.top, h: q.height }; });
      const at = all.indexOf(li), h = box[at].h;
      let to = at, y = y0, raf = 0, moved = false;
      panel.busy = true;
      const move = () => {
        const dy = y - y0 + body.scrollTop - top0, mid = box[at].top + h / 2 + dy;
        li.style.transform = 'translateY(' + dy + 'px)';
        to = box.filter((b, i) => i !== at && b.top + b.h / 2 < mid).length;
        box.forEach((b, i) => { if (i !== at) b.x.style.transform = i > at && i <= to ? 'translateY(' + -h + 'px)' : i < at && i >= to ? 'translateY(' + h + 'px)' : ''; });
      };
      const roll = () => { // near an edge the list scrolls on
        const q = body.getBoundingClientRect(), d = y < q.top + 46 ? -8 : y > q.bottom - 46 ? 8 : 0;
        if (d) { body.scrollTop += d; move(); }
        raf = requestAnimationFrame(roll);
      };
      const onMove = (ev) => { if (ev.pointerId !== e.pointerId) return; y = ev.clientY; if (!moved && Math.abs(y - y0) > 3) { moved = true; li.classList.add('p3-lift'); panel.el.classList.add('p3-drag'); } if (moved) move(); };
      const end = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        cancelAnimationFrame(raf);
        window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
        panel.el.classList.remove('p3-drag');
        li.classList.remove('p3-lift');
        box.forEach((b) => { b.x.style.transform = ''; });
        panel.busy = false;
        if (moved && ev.type === 'pointerup' && to !== at) {
          if (src === 'own') panel.put('own', li.dataset.k, 'own', to);
          else if (to <= own.length) panel.put('from', li.dataset.k, 'own', to);
          else panel.put('from', li.dataset.k, 'from', to - own.length - 1);
        } else panel.draw(true);
      };
      window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
      raf = requestAnimationFrame(roll);
    },
    row(r, kind) {
      const li = document.createElement('li');
      li.dataset.k = K(r);
      li.innerHTML = '<button type="button" class="p3-cov" data-a="play"><img alt="" loading="lazy" decoding="async"><i>' + ico('play_arrow', 'fill') + '</i></button>' +
        '<div class="p3-txt"><a></a><small></small>' + (kind === 'now' ? '<div class="p3-line"><i></i></div>' : '') + '</div>' +
        (kind === 'own' || kind === 'from' ? '<button type="button" class="p3-ic p3-del" data-a="del">' + ico('close') + '</button><button type="button" class="p3-ic p3-grab">' + ico('drag_handle') + '</button>' : '');
      const im = $('img', li);
      im.addEventListener('error', () => { im.removeAttribute('src'); }, { once: true });
      if (r.c) im.src = NH3.cover(r.i, 160);
      $('.p3-cov', li).setAttribute('data-l', (r.t.match(/[\p{L}\p{N}]/u) || [''])[0].toUpperCase());
      if (kind === 'own' || kind === 'from') { $('.p3-del', li).setAttribute('aria-label', T('qRemove')); $('.p3-grab', li).setAttribute('aria-label', T('qDrag')); $('.p3-grab', li).title = T('qDrag'); }
      return li;
    },
    fill(ul, rows, kind, mixed) {
      const have = {};
      Array.from(ul.children).forEach((li) => { have[li.dataset.k] = li; });
      let at = ul.firstElementChild;
      rows.forEach((r) => {
        const k = K(r);
        let li = have[k];
        if (li) delete have[k]; else li = panel.row(r, kind);
        const a = $('a', li), sm = $('small', li), d = leftOf(r), p = prog(r), part = d && p && !p.isFinished && p.currentTime > 30;
        const sub = [r.s, kind === 'now' || !d ? '' : part ? NH3.fmtDur(d) + ' ' + T('h_left') : NH3.fmtDur(d), mixed && libNames[r.l]].filter(Boolean).join(' · ');
        if (a.textContent !== r.t) { a.textContent = r.t; a.title = r.t; a.setAttribute('href', NH3.itemUrl(r.l, r.i)); $('.p3-cov', li).setAttribute('aria-label', T('h_heroPlay') + ' ' + r.t); }
        if (sm.textContent !== sub) sm.textContent = sub;
        if (li === at) at = at.nextElementSibling; else ul.insertBefore(li, at);
      });
      Object.keys(have).forEach((k) => have[k].remove());
    },
    draw(force) {
      if (!panel.on || panel.busy) return;
      progress();
      const a = ahead(), el = panel.el, show = (s, on) => { const x = $(s, el); if (x.hidden === !!on) x.hidden = !on; return x; };
      const text = (x, t) => { if (x.textContent !== t) x.textContent = t; };
      const libs = {};
      a.own.concat(a.from, S.row ? [S.row] : []).forEach((r) => { libs[r.l] = 1; });
      const mixed = Object.keys(libs).length > 1;
      text($('h2', el), T('qTitle'));
      $('.p3-box', el).setAttribute('aria-label', T('qTitle'));
      $('.p3-qx', el).setAttribute('aria-label', T('impCloseBtn'));
      const qm = $('.p3-qm', el); qm.title = T('rdMarks'); qm.setAttribute('aria-label', T('rdMarks'));
      const sum = a.own.reduce((n, r) => n + leftOf(r), 0);
      text($('.p3-sum', el), a.own.length ? NH3.fmtNum(a.own.length) + (sum ? ' · ' + NH3.fmtDur(sum) : '') : '');
      text(show('h3[data-h="now"]', S.row), T('qNow'));
      panel.fill($('ul[data-l="now"]', el), S.row ? [S.row] : [], 'now', mixed);
      text($('h3[data-h="own"] > span', el), T('qNext'));
      show('h3[data-h="own"]', a.own.length);
      text($('[data-a="clear"]', el), T('qClear'));
      panel.fill($('ul[data-l="own"]', el), a.own, 'own', mixed);
      const cap = panel.more ? 100 : 12;
      text(show('h3[data-h="from"]', a.from.length), S.from && S.from.n ? T('qFrom', { n: S.from.n }) : T('unTitle'));
      panel.fill($('ul[data-l="from"]', el), a.from.slice(0, cap), 'from', mixed);
      text(show('.p3-all', a.from.length > cap), T('mfMore', { n: NH3.fmtNum(a.from.length) }));
      text(show('h3[data-h="tail"]', a.tail), T('apNext'));
      panel.fill($('ul[data-l="tail"]', el), a.tail ? [a.tail] : [], 'tail', mixed);
      const start = show('.p3-start', !S.row && a.own.length);
      text(start.lastChild, T('h_heroPlay'));
      const none = !a.own.length && !a.from.length && !a.tail;
      show('.p3-empty', none);
      text($('.p3-empty b', el), T('qEmpty'));
      text($('.p3-empty p', el), T('qHint'));
      text($('.p3-qfoot > span', el), T('qAuto'));
      const sw = $('.p3-sw', el), on = String(autoOn());
      if (sw.getAttribute('aria-checked') !== on) sw.setAttribute('aria-checked', on);
      sw.setAttribute('aria-label', T('qAuto'));
      panel.time();
    },
    // the line under what is playing
    time() {
      const li = $('ul[data-l="now"] > li', panel.el);
      if (!li || !S.row) return;
      const d = S.dur || S.row.d, p = d ? Math.min(100, (S.pos / d) * 100) : 0, i = $('.p3-line i', li), w = p.toFixed(1) + '%';
      if (i.style.width !== w) i.style.width = w;
      const sm = $('small', li), left = d ? NH3.fmtDur(d - S.pos) + ' ' + T('h_left') : '', sub = [S.row.s, left].filter(Boolean).join(' · ');
      if (sm.textContent !== sub) sm.textContent = sub;
      const a = document.getElementById('audio-player'), ic = $('.p3-cov .material-symbols', li), want = a && !a.paused ? 'pause' : 'play_arrow';
      if (ic.textContent !== want) ic.textContent = want;
    },
  };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (sheet.on) sheet.shut();
    else if (panel.on && !$('[data-abs-modal]')) panel.shut();
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  // ================================================================== menus and buttons
  // What a node of ABS's page is about: { rows() , label, li, ep }. rows() may ask the server.
  function subject(el) {
    let f = NH3.fiber(el);
    for (let n = 0; f && n < 34; n++, f = f.return) {
      const p = f.memoizedProps;
      if (!p || typeof p !== 'object') continue;
      if (p.episode && p.episode.id && (p.libraryItem || p.episode.libraryItemId || p.libraryItemId)) {
        const li = p.libraryItem || { id: p.libraryItemId || p.episode.libraryItemId, libraryId: p.episode.libraryId, media: p.episode.podcast };
        return one(epRow(li, p.episode), li, p.episode);
      }
      if (p.libraryItem && p.libraryItem.id && p.libraryItem.media) {
        const li = p.libraryItem, ep = li.recentEpisode;
        return li.mediaType === 'podcast' ? (ep ? one(epRow(li, ep), li, ep) : null) : one(bookRow(li), li, null);
      }
      if (p.series && p.series.id && !Array.isArray(p.series)) { const s = p.series; return { many: 1, title: s.name || '', rows: () => seriesRows(p.libraryId || s.libraryId || NH3.libId(), s.id) }; }
      if (p.collection && p.collection.id) { const c = p.collection; return { many: 1, title: c.name || '', rows: () => NH3.json('/api/collections/' + c.id).then((j) => unheard((j.books || []).map(bookRow).filter(Boolean))) }; }
      if (p.playlist && p.playlist.id) { const c = p.playlist; return { many: 1, title: c.name || '', rows: () => NH3.json('/api/playlists/' + c.id).then((j) => unheard((j.items || []).map((x) => (x.episode ? epRow(x.libraryItem, x.episode) : bookRow(x.libraryItem))).filter(Boolean))) }; }
    }
    return null;
  }
  // a series' own page: its menu sits in the toolbar and knows nothing of the series
  function onSeries(el) {
    const r = NH3.route();
    if (r.name !== 'series-page' || !el.closest('[cy-id="library-toolbar"]')) return null;
    return { many: 1, title: '', rows: () => seriesRows(r.libId, decodeURIComponent(r.id)) };
  }
  const one = (r, li, ep) => (r ? { row: r, key: K(r), title: r.t, li, ep, rows: () => Promise.resolve([r]) } : null);
  function addSubject(s, next) {
    s.rows().then((rows) => { if (rows.length) addSay(rows, next); else say(T('qNoAudio')); }).catch(() => say(T('qFail')));
  }

  // rows other files add: (subject) => [{ icon, txt, fn }]
  const extra = [];
  const more = (s) => (s ? extra.reduce((l, fn) => { try { return l.concat(fn(s) || []); } catch (e) { return l; } }, []) : []);
  // ABS's three dots menu: our rows first, ABS's own queue rows out
  function menus() {
    const list = $$('[role="menu"][cy-id="menu"]');
    list.forEach((m) => {
      if (!m.__p3) {
        m.__p3 = 1;
        const by = m.id && $$('[aria-controls]').find((x) => x.getAttribute('aria-controls') === m.id);
        // not in the tables of single files (tracks, e-books, library files): those menus are about the file
        const s = by && !by.closest('header,tr') && (subject(by) || onSeries(by));
        if (!s) return;
        m.__p3s = s;
        const like = $('button[cy-id="action-item"]:not(:disabled)', m) || $('button', m);
        const item = (txt, fn) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'menuitem');
          b.className = 'p3-mi ' + (like ? like.className.replace(/\bbg-foreground\/\d+\b/g, '') : '');
          b.innerHTML = '<p class="text-left whitespace-nowrap"></p>';
          b.firstChild.textContent = txt;
          b.tabIndex = -1;
          b.addEventListener('mousedown', (e) => e.preventDefault());
          b.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); fn(); });
          return b;
        };
        const box = document.createDocumentFragment();
        if (s.many) { box.appendChild(item(T('qAll'), () => addSubject(s))); }
        else if (s.key !== S.cur) {
          box.appendChild(item(T('qPlayNext'), () => addSubject(s, true)));
          if (inQueue(s.key)) box.appendChild(item(T('qRemove'), () => removeKey(s.key)));
          else box.appendChild(item(T('qAdd'), () => addSubject(s)));
        }
        more(s).forEach((x) => box.appendChild(item(x.txt, x.fn)));
        m.insertBefore(box, m.firstChild);
      }
      if (!m.__p3s) return;
      if (NH3.mine) { // ABS's own "Your bookmarks": our row above opens the better window
        const px = NH3.propsUp(m, (p) => Array.isArray(p.items) && p.items.some((x) => x && x.action === 'bookmarks'), 6), own = px && Array.from(m.children).filter((x) => !x.classList.contains('p3-mi'))[px.items.findIndex((x) => x.action === 'bookmarks')];
        if (own && own.style.display !== 'none') own.style.display = 'none';
      }
      const p = NH3.propsUp(m, (x) => Array.isArray(x.items) && x.menuId === m.id, 8);
      if (p) p.items.forEach((it, i) => {
        if (it.action !== 'addToQueue' && it.action !== 'removeFromQueue') return;
        const b = document.getElementById(m.id + '-item-' + i);
        if (b && b.style.display !== 'none') b.style.display = 'none';
      });
      // ABS places a submenu by counting rows, ours push it down
      $$('[role="menu"]', m).forEach((sub) => {
        const row = sub.previousElementSibling, want = row ? Math.round(row.offsetTop - parseFloat(sub.style.top || 0) - 4) + 'px' : '';
        if (row && sub.style.marginTop !== want) sub.style.marginTop = want;
      });
    });
  }
  function closeMenu() { // ABS closes a menu on a click outside of it
    ['mousedown', 'click'].forEach((t) => document.body.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true })));
  }

  // The button in the row under a book's title, in a podcast's episode rows and in the
  // bar of selected books. ABS shows its own only while the same library plays.
  const Q_ICON = { off: 'queue_music', on: 'playlist_add_check' };
  function toggleBtn(cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'p3-tog ' + cls;
    b.innerHTML = ico(Q_ICON.off);
    return b;
  }
  function paintTog(b, key) {
    const on = inQueue(key), ic = on ? Q_ICON.on : Q_ICON.off, txt = on ? T('qRemove') : T('qAdd'), s = b.firstChild;
    if (s.textContent !== ic) s.textContent = ic;
    if (b.title !== txt) { b.title = txt; b.setAttribute('aria-label', txt); }
    if (b.classList.contains('p3-in') !== on) b.classList.toggle('p3-in', on);
    const off = key === S.cur && !on;
    if (b.hidden !== off) b.hidden = off;
  }
  function buttons() {
    // a book's page
    const bar = $('.page-bg-gradient div.flex.flex-wrap.items-center.justify-start.gap-1.pt-4');
    if (bar && NH3.fiber(bar)) {
      $$(':scope > * button > .material-symbols', bar).forEach((s) => { // ABS's own
        if (/^(playlist_play|playlist_add_check)$/.test(s.textContent) && !s.closest('.p3-tog')) { const w = s.closest('button'); let x = w; while (x.parentNode !== bar) x = x.parentNode; if (!x.classList.contains('p3-no')) x.classList.add('p3-no'); }
      });
      let b = $('.p3-tog', bar);
      const s = subject(bar);
      if (!s || s.many) { if (b) b.remove(); } else {
        if (!b) {
          b = toggleBtn('btn btn-sm w-9 text-lg mx-0.5');
          const after = $$(':scope > button:is(.bg-success, .bg-info)', bar).pop();
          if (after) after.insertAdjacentElement('afterend', b); else bar.insertBefore(b, bar.firstChild);
          b.addEventListener('click', () => { const x = subject(bar); if (!x) return; if (inQueue(x.key)) removeKey(x.key); else addSubject(x); });
        }
        paintTog(b, s.key);
      }
    }
    // episodes and playlist rows: next to "add to playlist"
    $$('.page-bg-gradient button > .material-symbols').forEach((ic) => {
      const t = ic.textContent;
      if (t !== 'playlist_add' && t !== 'playlist_play' && t !== 'playlist_add_check') return;
      const btn = ic.parentNode;
      if (btn.classList.contains('p3-tog') || btn.closest('.p3-no') || (bar && bar.contains(btn)) || btn.closest('[cy-id="MediaCard"]')) return;
      const s = subject(btn);
      if (!s || !s.ep) return;
      if (t !== 'playlist_add') { btn.classList.add('p3-no'); return; }
      let b = btn.previousElementSibling;
      if (!b || !b.classList.contains('p3-tog')) {
        b = toggleBtn(btn.className);
        btn.parentNode.insertBefore(b, btn);
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const x = subject(btn); if (!x) return; if (inQueue(x.key)) removeKey(x.key); else addSubject(x); });
      }
      paintTog(b, s.key);
    });
    // the bar of selected books
    const sel = $('div[role="toolbar"].absolute.inset-0');
    if (sel && !$('.p3-tog', sel)) {
      const like = $$('button', sel).pop();
      const c = like && NH3.ctx('sel', (v) => Array.isArray(v.selectedItems) && typeof v.clearSelection === 'function', like);
      if (c) {
        const b = toggleBtn(like.className);
        b.title = T('qAdd'); b.setAttribute('aria-label', T('qAdd'));
        const host = $$('button', sel).find((x) => /^(playlist_add|library_add|collections_bookmark)$/.test((x.textContent || '').trim())) || like;
        let at = host; while (at.parentNode && at.parentNode.children.length === 1) at = at.parentNode;
        at.parentNode.insertBefore(b, at);
        b.addEventListener('click', () => addSelected(like));
      }
    }
  }
  function addSelected(near) {
    const c = NH3.ctx('sel', (v) => Array.isArray(v.selectedItems) && typeof v.clearSelection === 'function', near);
    if (!c || !c.selectedItems.length) return;
    const sel = c.selectedItems.slice(), ids = Array.from(new Set(sel.map((x) => x.libraryItemId)));
    NH3.json('/api/items/batch/get', { method: 'POST', body: JSON.stringify({ libraryItemIds: ids }) }).then((j) => {
      const by = {};
      ((j && j.libraryItems) || []).forEach((li) => { by[li.id] = li; });
      const rows = sel.map((x) => { const li = by[x.libraryItemId]; if (!li) return null; return x.episodeId ? epRow(li, ((li.media && li.media.episodes) || []).find((e) => e.id === x.episodeId)) : bookRow(li); }).filter(Boolean);
      c.clearSelection();
      if (rows.length) addSay(rows); else say(T('qNoAudio'));
    }).catch(() => say(T('qFail')));
  }

  // The queue in the top bar. On phones the bar is full, there it only shows up when the
  // queue has something in it and no player is there to open it from.
  function topButton() {
    const bar = $('header.box-shadow-appbar > div.ms-auto');
    if (!bar) return;
    let b = document.getElementById('p3-top');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.id = 'p3-top';
      b.className = 'btn btn-borderless w-10 text-xl';
      b.innerHTML = ico('queue_music');
      b.addEventListener('click', () => (panel.on ? panel.shut() : panel.open()));
      bar.insertBefore(b, bar.firstChild);
    }
    const n = ahead().own.length, t = T('qTitle');
    if (b.getAttribute('aria-label') !== t) b.setAttribute('aria-label', t);
    if (NH3.tip) NH3.tip(b);
    count(b, n);
    const off = window.innerWidth < 768 && (!n || !!S.cur);
    if (b.hidden !== off) b.hidden = off;
    if (b.classList.contains('p3-act') !== panel.on) b.classList.toggle('p3-act', panel.on);
  }
  function count(el, n) {
    const v = n ? (n > 99 ? '99+' : String(n)) : '';
    if ((el.getAttribute('data-n') || '') === v) return;
    if (v) el.setAttribute('data-n', v); else el.removeAttribute('data-n');
  }

  // ================================================================== a cover's menu on touch screens
  // ABS draws the buttons on a cover only for a mouse. Here a small three dots button opens
  // a sheet with the same actions. A long press still selects, like in ABS.
  const sheet = {
    on: false, el: null,
    dots() {
      if (!touch()) return;
      $$('[cy-id="MediaCard"], [cy-id="seriesCard"]').forEach((c) => {
        if ((c.__p3d && c.__p3d.isConnected) || !NH3.fiber(c)) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'p3-dots';
        b.innerHTML = ico('more_vert');
        b.setAttribute('aria-label', T('qMenu'));
        ['pointerdown', 'mousedown', 'touchstart'].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
        b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); sheet.open(c); });
        // next to the title; on a cover without one, in its corner
        const under = $('[cy-id="detailBottom"], [cy-id="detailBottomText"]', c);
        if (under) b.classList.add('p3-d2');
        (under || c).appendChild(b);
        c.__p3d = b;
      });
    },
    open(card) {
      const s = subject(card), p = NH3.propsUp(card, (x) => x.overlay && x.cover, 8), o = p && p.overlay && p.overlay.props;
      const acts = [], push = (icon, txt, fn, sub) => acts.push({ icon, txt, fn, sub });
      const li = s && s.li, ov = o && o.onMoreAction ? o : null;
      if (ov && ov.showPlayButton) push(ov.isItemPlaying ? 'pause' : 'play_arrow', T(ov.isItemPlaying ? 'plPause' : 'h_heroPlay'), () => ov.onPlay());
      if (ov && li && li.media && (li.media.ebookFormat || li.media.ebookFile)) push('auto_stories', T('abs_ButtonRead'), () => (ov.showReadButton ? ov.onRead() : NH3.read(li.id)));
      if (s && s.many) push('queue_music', T('qAll'), () => addSubject(s));
      else if (s && s.key !== S.cur) {
        push('playlist_play', T('qPlayNext'), () => addSubject(s, true));
        if (inQueue(s.key)) push('playlist_add_check', T('qRemove'), () => removeKey(s.key));
        else push('queue_music', T('qAdd'), () => addSubject(s));
      }
      more(s).forEach((x) => push(x.icon, x.txt, x.fn));
      if (ov) (ov.moreMenuItems || []).forEach((m) => {
        if (/^(addToQueue|removeFromQueue)$/.test(m.func || '')) return;
        push(ACT[m.func] || 'chevron_right', m.text, () => ov.onMoreAction(m.func, m.data), m.subitems && m.subitems.map((x) => ({ txt: x.text, fn: () => ov.onMoreAction(x.func, x.data) })));
      });
      const row = s && s.row, name = (s && s.title) || '';
      if (!acts.length) return;
      if (!sheet.el) {
        sheet.el = NH3.el('<div id="p3-m" class="nh3-our p3-sheet" hidden><div class="p3-veil"></div><section class="p3-box" role="dialog" aria-modal="true" tabindex="-1"><div class="p3-mhead"><i class="p3-bar"></i><img alt=""><div><b></b><small></small></div></div><div class="p3-mlist"></div></section></div>');
        document.body.appendChild(sheet.el);
        $('.p3-veil', sheet.el).addEventListener('click', () => sheet.shut());
        swipeDown($('.p3-box', sheet.el), $('.p3-mhead', sheet.el), () => sheet.shut());
        sheet.el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
      }
      const im = $('img', sheet.el);
      im.hidden = !(row && row.c);
      if (row && row.c) im.src = NH3.cover(row.i, 160);
      $('b', sheet.el).textContent = name;
      $('small', sheet.el).textContent = (row && row.s) || '';
      $('.p3-box', sheet.el).setAttribute('aria-label', name);
      const list = $('.p3-mlist', sheet.el);
      list.innerHTML = '';
      const line = (a, cls) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = cls || '';
        b.innerHTML = (a.icon ? ico(a.icon, a.icon === 'play_arrow' || a.icon === 'pause' ? 'fill' : '') : '') + '<span></span>' + (a.sub ? ico('expand_more', 'p3-chev') : '');
        $('span:not(.material-symbols)', b).textContent = a.txt;
        list.appendChild(b);
        if (a.sub) {
          const box = document.createElement('div');
          box.className = 'p3-msub';
          box.hidden = true;
          list.appendChild(box);
          a.sub.forEach((x) => { const y = line(x, 'p3-in2'); box.appendChild(y); });
          b.addEventListener('click', () => { box.hidden = !box.hidden; b.classList.toggle('p3-open', !box.hidden); });
        } else b.addEventListener('click', () => sheet.shut().then(a.fn));
        return b;
      };
      acts.forEach((a) => line(a));
      list.scrollTop = 0;
      hush();
      sheet.on = true;
      sheet.el.hidden = false;
      layerOpen(sheet.shut);
      void sheet.el.offsetWidth;
      sheet.el.classList.add('p3-on');
      $('.p3-box', sheet.el).focus({ preventScroll: true });
    },
    shut(fromBack) {
      if (!sheet.on) return Promise.resolve();
      sheet.on = false;
      sheet.el.classList.remove('p3-on');
      setTimeout(() => { if (!sheet.on) sheet.el.hidden = true; }, 260);
      return fromBack === true ? Promise.resolve() : layerGone(sheet.shut);
    },
  };
  // ABS's action codes -> an icon for the sheet
  const ACT = { toggleFinished: 'check_circle', openCollections: 'collections_bookmark', openPlaylists: 'playlist_add', showEditModalMatch: 'search', openMatch: 'search', openRSSFeedModal: 'rss_feed', openRssFeed: 'rss_feed', openShare: 'share', openShareModal: 'share', download: 'download', rescan: 'sync', deleteLibraryItem: 'delete', deleteEpisode: 'delete', removeSeriesFromContinueListening: 'visibility_off', removeFromContinueListening: 'visibility_off', removeFromContinueReading: 'visibility_off', sendToDevice: 'send', openSchedule: 'schedule', checkNewEpisodes: 'refresh', moreInfo: 'info', showMoreInfo: 'info' };

  // ================================================================== the player's buttons
  const TOOLS = { volume_up: 'vol', volume_down: 'vol', volume_mute: 'vol', volume_off: 'vol', snooze: 'sleep', bookmark_border: 'marks', bookmarks: 'marks', format_list_bulleted: 'chap', playlist_play: 'queue', settings_slow_motion: 'set' };
  const LABEL = { vol: 'plVolume', rate: 'plSpeed', sleep: 'plTimer', marks: 'rdMarks', chap: 'abs_LabelChapters', queue: 'qTitle', set: 'plSettings' };
  function tools() {
    const bar = $('.player-shell .player-secondary-toolbar');
    if (!bar) return;
    marksBtn(bar);
    Array.from(bar.children).forEach((c) => {
      const s = $('.material-symbols', c), k = (s && TOOLS[s.textContent.trim()]) || (/x$/.test(c.textContent.trim()) ? 'rate' : c.getAttribute('data-p3'));
      if (!k) return;
      if (c.getAttribute('data-p3') !== k) c.setAttribute('data-p3', k);
      const l = T(LABEL[k]), b = c.tagName === 'BUTTON' ? c : $('button', c);
      if (b && b.getAttribute('data-p3l') !== l) b.setAttribute('data-p3l', l);
      if (s && s.__p3 !== k) { s.__p3 = k; s.classList.remove('nhi-x'); s.__nhi = s.textContent.trim(); } // drawn by us, from the chosen icon set
      if (k === 'queue') count(c, ahead().own.length);
    });
    jumps();
    cover();
    nextLine();
  }
  // ABS shows its bookmark button for books only: episodes get one that looks the same
  function marksBtn(bar) {
    let b = $(':scope > .p3-mk', bar);
    const own = Array.from(bar.children).some((c) => c !== b && /^bookmark(s|_border)$/.test((($('.material-symbols', c) || {}).textContent || '').trim()));
    if (own || !S.cur || !NH3.mine) { if (b) b.remove(); return; }
    const like = $(':scope > * > button', bar);
    if (!b && like) {
      b = document.createElement('div');
      b.className = 'p3-mk ' + like.parentNode.className;
      b.setAttribute('data-p3', 'marks');
      b.innerHTML = '<button type="button">' + ico('bookmark_border') + '</button>';
      bar.appendChild(b);
    }
    if (!b) return;
    const x = b.firstChild, t = T('rdMarks'), want = NH3.mine.marksOf(S.cur).length ? 'bookmarks' : 'bookmark_border';
    if (like && x.className !== like.className) x.className = like.className;
    if (x.title !== t) { x.title = t; x.setAttribute('aria-label', t); }
    if (x.firstChild.textContent !== want) { x.firstChild.textContent = want; x.firstChild.__nhi = want; }
  }
  // how far the two jump buttons go, written into their arrows
  function jumps() {
    const b = $('.player-shell .player-transport-jump-back'), f = $('.player-shell .player-transport-jump-forward');
    if (!b || !f) return;
    const s = LS.get('absPlayerSettings') || {}, n = (v) => { v = Number(v) || 10; return v < 100 ? String(v) : Math.round(v / 60) + 'm'; };
    [[b, n(s.jumpBackwardAmount)], [f, n(s.jumpForwardAmount)]].forEach((x) => { const i = x[0].firstElementChild; if (i && i.getAttribute('data-p3n') !== x[1]) i.setAttribute('data-p3n', x[1]); });
  }
  function cover() {
    const sh = $('.player-shell');
    if (!sh || !S.row) return;
    const v = S.row.c ? 'url("' + NH3.cover(S.row.i, 120) + '")' : 'none';
    if (sh.style.getPropertyValue('--p3-cover') !== v) sh.style.setProperty('--p3-cover', v);
    const big = S.row.c && sh.classList.contains('fullscreen') ? 'url("' + NH3.cover(S.row.i, 1000) + '")' : '';
    if (big && sh.style.getPropertyValue('--p3-big') !== big) sh.style.setProperty('--p3-big', big);
    else if (!S.row.c && sh.style.getPropertyValue('--p3-big')) sh.style.removeProperty('--p3-big');
  }
  // full screen: what comes after this one
  function nextLine() {
    const col = $('.player-shell.fullscreen .player-right-column');
    if (!col) return;
    const a = ahead(), r = a.own[0] || a.from[0] || a.tail;
    let b = $('.p3-next', col);
    if (!r) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'p3-next';
      b.innerHTML = '<img alt=""><span><small></small><b></b></span>' + ico('chevron_right');
      b.addEventListener('click', () => panel.open());
      col.appendChild(b);
    }
    const lab = a.own[0] ? T('qNext') : a.from[0] ? (S.from.n ? T('qFrom', { n: S.from.n }) : T('unTitle')) : T('apNext'), im = b.firstChild, src = r.c ? NH3.cover(r.i, 120) : '';
    if (im.getAttribute('src') !== src) { if (src) im.setAttribute('src', src); else im.removeAttribute('src'); }
    if ($('small', b).textContent !== lab) $('small', b).textContent = lab;
    if ($('b', b).textContent !== r.t) $('b', b).textContent = r.t;
  }
  // ABS's queue button opens ours, and so does its bookmark button
  window.addEventListener('click', (e) => {
    const m = e.target && e.target.closest && e.target.closest('[data-p3="marks"] button, button[data-p3="marks"]');
    if (m && NH3.mine && !noBridge) { e.preventDefault(); e.stopImmediatePropagation(); if (panel.on) panel.shut(); NH3.mine.openMarks(); return; }
    const b = e.target && e.target.closest && e.target.closest('[data-p3="queue"] button');
    if (!b || noBridge) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (panel.on) panel.shut(); else panel.open();
  }, true);

  // ================================================================== how it all looks
  // The colours come from the theme's own variables, so palettes, light, dark and black
  // need no rules of their own. The sheet's id does not start with "nh": app.js would
  // build a second, light copy of it otherwise.
  const svg = (inner, sw) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>') + '")';
  const DRAW = {
    back: '<path d="M12 5a8 8 0 1 1-8 8"/><path d="M14.6 2 11.6 5l3 3"/>',
    fwd: '<path d="M12 5a8 8 0 1 0 8 8"/><path d="M9.4 2l3 3-3 3"/>',
    prev: '<path d="M6 6v12"/><path fill="#000" d="M18.5 6.6v10.8L10 12z"/>',
    next: '<path d="M18 6v12"/><path fill="#000" d="M5.5 6.6v10.8L14 12z"/>',
  };
  const drawn = (sw) => Object.keys(DRAW).map((k) => '--p3-i-' + k + ':' + svg(DRAW[k], sw) + ';').join('');
  const MINI = '.player-shell:not(.fullscreen)', FULL = 'html .player-shell.fullscreen';
  const SL = '.player-shell .player-track-slider-block', BAR = SL + ' > [role="slider"]', TICKS = SL + ' > .overflow-hidden:not([role="slider"])';
  const PLAYED = BAR + ' > .bg-track-progress:not(.w-0\\.5)';
  const TALL = '@media not all and (orientation:landscape) and (max-height:600px)'; // everything but a phone lying on its side
  const css = [
    'html:root{--player-mini-h:88px;--p3-hov:rgba(255,255,255,.08);--p3-track:rgba(255,255,255,.18);--p3-buf:rgba(255,255,255,.14);--p3-gap:var(--nh-canvas);--p3-acc:var(--nh-amber);--p3-acc-t:var(--nh-amber-text,var(--nh-amber));--p3-line:var(--nh-hairline-lit);--p3-sans:"Source Sans Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;--p3-veil:rgba(8,6,4,.62);' + drawn(1.9) + '}',
    'html:root[data-p3-ic="line"]{' + drawn(1.7) + '}html:root[data-p3-ic="light"]{' + drawn(1.25) + '}html:root[data-p3-ic="solid"]{' + drawn(2.3) + '}',
    'html:root.theme-light{--p3-hov:rgba(0,0,0,.06);--p3-track:rgba(0,0,0,.15);--p3-buf:rgba(0,0,0,.1);--p3-veil:rgba(40,32,22,.45);}',
    '@media (max-width:1023.98px){html:root{--player-mini-h:66px;}}',

    /* pages scroll under the bar; the reader and the cover size buttons stop above it */
    'html:has(' + MINI + '){--media-player-height:calc(var(--player-mini-h) + 30px);}',
    'html:has(' + MINI + ') .page-wrapper{height:calc(100dvh - 4rem) !important;}',
    'html:has(' + MINI + ') .page-wrapper .page-bg-gradient > :is(.overflow-y-auto,.overflow-y-scroll){padding-bottom:calc(var(--player-mini-h) + 52px) !important;}',
    '@media (max-width:1023.98px){html:has(' + MINI + '){--media-player-height:calc(var(--player-mini-h) + 16px + var(--safe-bottom,0px));}html:has(' + MINI + ') .page-wrapper .page-bg-gradient > :is(.overflow-y-auto,.overflow-y-scroll){padding-bottom:calc(var(--player-mini-h) + 34px + var(--safe-bottom,0px)) !important;}}',

    /* ---- the bar ---- */
    MINI + '{left:0 !important;right:0 !important;margin-inline:auto !important;width:min(calc(100% - 40px),1240px) !important;height:var(--player-mini-h) !important;bottom:18px !important;padding:0 14px !important;border-radius:22px !important;border:1px solid var(--p3-line) !important;overflow:visible !important;grid-template-columns:minmax(0,1fr) minmax(104px,max-content) auto minmax(104px,max-content) minmax(0,1fr) !important;grid-template-rows:100% !important;align-content:center !important;gap:0 14px !important;box-shadow:0 18px 50px rgba(0,0,0,.5) !important;background-color:rgba(var(--nh-bg-rgb),.62) !important;-webkit-backdrop-filter:blur(30px) saturate(160%);backdrop-filter:blur(30px) saturate(160%);}',
    ':root.theme-light ' + MINI + '{background-color:rgba(var(--nh-bg-rgb),.82) !important;box-shadow:0 14px 40px rgba(60,48,32,.22) !important;}',
    '.player-shell .player-cover-accent-backdrop{border-radius:inherit;background:radial-gradient(ellipse 46% 190% at 0% 50%,rgb(var(--tc-player-accent-rgb)/.34) 0%,rgb(var(--tc-player-accent-rgb)/.12) 55%,transparent 100%) !important;}',
    ':root.theme-light .player-shell .player-cover-accent-backdrop{background:radial-gradient(ellipse 46% 190% at 0% 50%,rgb(var(--tc-player-accent-rgb)/.13) 0%,rgb(var(--tc-player-accent-rgb)/.05) 55%,transparent 100%) !important;}',
    MINI + ' :is(.player-track-stack,.player-track,.player-track-bar,.player-track-core){display:contents !important;}',
    MINI + ' > div > .col-start-1.row-start-1{grid-row:1 !important;grid-column:1 !important;align-self:center;gap:14px !important;z-index:2;}',
    MINI + ' .player-cover{height:60px !important;width:calc(60px / var(--cover-aspect)) !important;border-radius:10px !important;box-shadow:0 6px 18px rgba(0,0,0,.38);transition:transform .2s;}',
    MINI + ' :is(.player-cover-inner,.player-cover-inner img){border-radius:10px !important;}',
    '@media (hover:hover){' + MINI + ' .player-cover:hover{transform:scale(1.04);}}',

    /* title, author, length */
    '.player-shell .player-title-author{display:grid !important;grid-template-columns:minmax(0,auto) auto minmax(0,1fr) !important;grid-template-rows:auto auto !important;column-gap:0 !important;row-gap:3px !important;align-content:center !important;justify-items:start !important;text-align:start !important;}',
    '.player-shell .player-title-author > div:first-child{grid-column:1/-1 !important;grid-row:1 !important;font-family:var(--nh-serif) !important;font-weight:500 !important;font-size:1.12rem !important;line-height:1.35 !important;max-width:100% !important;}',
    '.player-shell .player-title-author > :is(.player-author,.player-duration) > .material-symbols{display:none !important;}',
    '.player-shell :is(.player-author,.player-duration){grid-row:2 !important;font-size:.85rem !important;line-height:1.3 !important;color:var(--nh-muted) !important;max-width:100% !important;}',
    '.player-shell .player-author{grid-column:1 !important;}',
    '.player-shell .player-author > div,.player-shell .player-duration > span:last-child{padding:0 !important;}',
    '.player-shell .player-duration{grid-column:2 !important;gap:0 !important;white-space:nowrap;}',
    '.player-shell .player-duration::before{content:"\\00B7";margin:0 .45em;}',
    '.player-shell .player-duration > span:last-child{font-family:var(--p3-sans) !important;font-variant-numeric:tabular-nums;}',
    '.player-shell a.link-underline{text-decoration-line:none !important;}',
    '@media (hover:hover){.player-shell a.link-underline:hover{color:var(--p3-acc-t) !important;}}',

    /* the times and the chapter */
    '.player-shell .player-track-timestamps{font-family:var(--p3-sans);font-size:.78rem !important;line-height:1.2 !important;color:var(--nh-muted) !important;gap:14px !important;}',
    '.player-shell .player-track-timestamps > p{font-family:inherit !important;color:inherit !important;font-variant-numeric:tabular-nums;}',
    '.player-shell .player-track-chapter-label{color:var(--nh-text-2) !important;}',
    '.player-shell .player-track-chapter-label > span{color:var(--nh-muted) !important;font-variant-numeric:tabular-nums;}',
    MINI + ' .player-track-timestamps{min-width:0;z-index:2;}',
    // desktop: everything on the middle line of the bar. The times stand left and right of the buttons,
    // the chapter is the third line next to the cover
    '@media (min-width:1024px){' + MINI + ' .player-track-timestamps{display:contents !important;}' +
      MINI + ' .player-track-timestamps > *{grid-row:1 !important;align-self:center !important;z-index:2;}' +
      MINI + ' .player-track-timestamps > p{font-size:.82rem;line-height:1.2;color:var(--nh-muted) !important;font-family:var(--p3-sans) !important;white-space:nowrap;}' +
      MINI + ' .player-track-timestamps > p:first-child{grid-column:2 !important;justify-self:end;}' +
      MINI + ' .player-track-timestamps > p:last-child{grid-column:4 !important;justify-self:start;}' +
      MINI + ' .player-track-timestamps > div{grid-column:1 !important;justify-content:flex-start !important;height:17px;margin-inline-start:calc(60px / var(--cover-aspect) + 14px);transform:translateY(22px);font-size:.8rem;line-height:17px;}' +
      MINI + ' .player-track-timestamps > span{display:none;}' +
      MINI + ':has(.player-track-chapter-label) .player-title-author{padding-bottom:18px !important;row-gap:1px !important;}}',

    /* the line: on the top edge of the bar, chapters are gaps in it */
    SL + ' > [role="slider"]{overflow:visible !important;background:transparent !important;transform:none !important;clip-path:inset(-14px -9px);box-shadow:none !important;outline:none !important;border-radius:0 !important;}',
    BAR + '::before{content:"";position:absolute;inset-inline:0;top:var(--p3-t);height:var(--p3-h);border-radius:99px;background:var(--p3-track);transition:height .12s,top .12s;}',
    BAR + ' > div{top:var(--p3-t) !important;height:var(--p3-h) !important;border-radius:99px;transition:height .12s,top .12s,opacity .1s;}',
    BAR + ' > .bg-track-progress\\/50{background:var(--p3-buf) !important;}',
    PLAYED + '{background:var(--p3-acc) !important;}',
    ':root.theme-light ' + PLAYED + '{background:var(--nh-amber-star,var(--p3-acc)) !important;}',
    PLAYED + '::after{content:"";position:absolute;right:-7px;top:50%;width:14px;height:14px;margin-top:-7px;border-radius:50%;background:inherit;box-shadow:0 1px 6px rgba(0,0,0,.45);transform:scale(0);transition:transform .14s;}',
    BAR + ':is(:hover,:active,:focus-visible) ' + '> .bg-track-progress:not(.w-0\\.5)::after{transform:scale(1);}',
    BAR + ':focus-visible > .bg-track-progress:not(.w-0\\.5)::after{box-shadow:0 0 0 4px var(--nh-amber-tint),0 1px 6px rgba(0,0,0,.45);}',
    TICKS + '{position:absolute !important;inset-inline:0;top:var(--p3-t);height:var(--p3-h) !important;pointer-events:none;transition:height .12s,top .12s;}',
    TICKS + ' > div{width:2px !important;height:100% !important;margin-left:-1px;background:var(--p3-gap) !important;}',
    TICKS + ' > :first-child{display:none;}',
    TICKS + ':has(> :nth-child(70)) > div{width:1px !important;opacity:.7;}',
    SL + ' > .rounded-full{top:-26px !important;background:var(--nh-text-1) !important;color:var(--nh-canvas) !important;border-radius:9px !important;}',
    SL + ' > .rounded-full p{font-family:var(--p3-sans) !important;font-weight:600;font-variant-numeric:tabular-nums;padding:3px 8px !important;}',
    SL + ' > .border-t-foreground{top:-6px !important;border-top-color:var(--nh-text-1) !important;}',
    MINI + ' .player-track-slider-block{--p3-t:9px;--p3-h:3px;position:absolute !important;top:-11px;inset-inline:22px;height:21px;z-index:4;}',
    MINI + ' .player-track-slider-block:has(> [role="slider"]:is(:hover,:active,:focus-visible)){--p3-t:8px;--p3-h:6px;}',
    MINI + ' .player-track-slider-block > [role="slider"]{height:21px !important;}',

    /* the buttons in the middle */
    '.player-shell .player-transport{direction:ltr;}',
    MINI + ' .player-transport-slot{grid-row:1 !important;grid-column:3 !important;justify-self:center !important;align-self:center;z-index:3;}',
    MINI + ' .player-transport{gap:4px !important;}',
    '.player-shell .player-jump-btn{border-radius:50% !important;color:var(--nh-text-2) !important;transition:color .15s,background-color .15s,transform .15s !important;}',
    '@media (hover:hover){.player-shell :is(.player-jump-btn,.player-secondary-toolbar .btn,.player-header-close .btn,.player-header-collapse .btn):hover:not(:disabled){color:var(--nh-text-1) !important;background-color:var(--p3-hov) !important;}}',
    '.player-shell :is(.player-jump-btn,.player-play-btn):active:not(:disabled){transform:scale(.93);}',
    '.player-shell .player-jump-btn:disabled{opacity:.35;background:none !important;}',
    '.player-shell .player-jump-btn > .material-symbols{position:relative;display:block;font-size:0 !important;width:var(--p3-j,26px);height:var(--p3-j,26px);}',
    '.player-shell .player-jump-btn > .material-symbols::before{content:"";position:absolute;inset:0;background:currentColor;-webkit-mask:var(--p3-m) center/contain no-repeat;mask:var(--p3-m) center/contain no-repeat;}',
    '.player-shell .player-transport-jump-back > .material-symbols{--p3-m:var(--p3-i-back);}.player-shell .player-transport-jump-forward > .material-symbols{--p3-m:var(--p3-i-fwd);}',
    '.player-shell .player-chapter-slot:first-child .material-symbols{--p3-m:var(--p3-i-prev);--p3-j:22px;}.player-shell .player-chapter-slot:last-child .material-symbols{--p3-m:var(--p3-i-next);--p3-j:22px;}',
    '.player-shell .player-jump-btn > [data-p3n]::after{content:attr(data-p3n);position:absolute;inset:0;padding-top:8.33%;display:flex;align-items:center;justify-content:center;font:700 calc(var(--p3-j,26px) * .32)/1 var(--p3-sans);letter-spacing:-.02em;}',
    '.player-shell .player-play-btn{background-color:var(--p3-acc) !important;color:var(--nh-amber-ink) !important;border-radius:50% !important;box-shadow:0 6px 18px var(--nh-amber-shadow) !important;transition:transform .15s,background-color .15s !important;}',
    '@media (hover:hover){.player-shell .player-play-btn:hover{background-color:var(--nh-amber-hover,var(--p3-acc)) !important;transform:scale(1.05);}}',
    MINI + ' .player-play-btn{width:46px !important;height:46px !important;min-width:46px !important;min-height:46px !important;font-size:28px !important;margin-inline:6px;}',

    /* the tools on the right */
    '@media (min-width:1024px){' + MINI + ' > div > .player-right-column > .col-start-3{grid-row:1 !important;grid-column:5 !important;align-self:center !important;display:flex !important;align-items:center;justify-content:flex-end;gap:2px;z-index:3;}}',
    MINI + ' .player-toolbar-slot{padding:0 !important;}',
    '.player-shell .player-secondary-toolbar{gap:2px !important;}',
    '.player-shell .player-secondary-toolbar > [data-p3]{position:relative;}',
    '[data-p3="rate"]{order:1}[data-p3="sleep"]{order:2}[data-p3="marks"]{order:3}[data-p3="chap"]{order:4}[data-p3="queue"]{order:5}[data-p3="vol"]{order:6}[data-p3="set"]{order:7}',
    '.player-shell :is(.player-secondary-toolbar,.player-header-close,.player-header-collapse) .btn{color:var(--nh-text-2) !important;border-radius:12px !important;transition:color .15s,background-color .15s;}',
    MINI + ' :is(.player-secondary-toolbar,.player-header-close) .btn{width:36px !important;min-width:36px !important;height:36px !important;padding:0 !important;font-size:21px !important;}',
    MINI + ' .player-header-close{align-self:center !important;}',
    MINI + ' .player-secondary-toolbar .btn:has(.player-sleep-timer-remaining){width:auto !important;padding-inline:7px !important;}',
    '.player-shell .player-sleep-timer-remaining{color:var(--p3-acc-t) !important;font:600 .82rem/1 var(--p3-sans) !important;min-width:0 !important;font-variant-numeric:tabular-nums;}',
    MINI + ' [data-p3="rate"].btn{width:auto !important;min-width:44px !important;height:28px !important;margin-inline-end:5px;padding:0 9px !important;border:1px solid var(--p3-line) !important;border-radius:99px !important;font:600 .8rem/1 var(--p3-sans) !important;}',
    // the same icon set as everywhere, but clearer pictures: a moon, a list of contents, a music queue, sliders
    '[data-p3]:is([data-p3="sleep"],[data-p3="chap"],[data-p3="queue"],[data-p3="set"]) .material-symbols{font-size:0 !important;line-height:0 !important;}',
    '[data-p3]:is([data-p3="sleep"],[data-p3="chap"],[data-p3="queue"],[data-p3="set"]) .material-symbols::before{display:block;font-size:var(--p3-ti,21px);line-height:var(--p3-tl,1);}',
    '[data-p3="sleep"] .material-symbols::before{content:"bedtime"}[data-p3="chap"] .material-symbols::before{content:"toc"}[data-p3="queue"] .material-symbols::before{content:"queue_music"}[data-p3="set"] .material-symbols::before{content:"tune"}',
    '[data-p3="sleep"] .text-warning{color:var(--p3-acc-t) !important;}',
    '[data-p3="queue"][data-n]::after,#p3-top[data-n]::after{content:attr(data-n);position:absolute;top:0;inset-inline-end:-1px;min-width:17px;height:17px;box-sizing:border-box;border-radius:9px;padding:0 4px;background:var(--p3-acc);color:var(--nh-amber-ink);font:700 10px/17px var(--p3-sans);text-align:center;pointer-events:none;}',
    '@media (max-width:1239.98px) and (min-width:1024px){' + MINI + '{grid-template-columns:minmax(0,1fr) minmax(86px,max-content) auto minmax(56px,max-content) auto !important;column-gap:12px !important;}}',
    // a narrow window has no room for the times next to the buttons: there they stand under them
    '@media (max-width:1139.98px) and (min-width:1024px){' + MINI + '{grid-template-columns:minmax(0,1fr) auto auto !important;column-gap:16px !important;}' +
      MINI + ' .player-transport-slot{grid-column:2 !important;}' +
      MINI + ' > div > .player-right-column > .col-start-3{grid-column:3 !important;}' +
      MINI + ' .player-track-timestamps > p{align-self:end !important;margin-bottom:5px !important;font-size:.76rem;}' +
      MINI + ' .player-track-timestamps > p:first-child{grid-column:2 !important;justify-self:start;}' + MINI + ' .player-track-timestamps > p:last-child{grid-column:2 !important;justify-self:end;}}',

    /* phones and small tablets: cover, two lines, three buttons */
    '@media (max-width:1023.98px){' + MINI + '{width:min(calc(100% - 16px),720px) !important;bottom:calc(8px + var(--safe-bottom,0px)) !important;padding:0 8px 0 9px !important;border-radius:20px !important;grid-template-columns:minmax(0,1fr) auto !important;grid-template-rows:100% !important;gap:0 8px !important;}' +
      MINI + ' > div > .col-start-1.row-start-1{grid-row:1 !important;align-self:stretch;gap:11px !important;}' +
      MINI + ' .player-cover{height:48px !important;width:calc(48px / var(--cover-aspect)) !important;border-radius:9px !important;}' +
      MINI + ' .player-title-author{align-self:stretch !important;align-content:center !important;row-gap:2px !important;}' +
      MINI + ' .player-title-author > div:first-child{font-size:1rem !important;}' +
      MINI + ' .player-duration{display:none !important;}' +
      MINI + ' .player-author{font-size:.78rem !important;line-height:17px !important;min-height:17px;max-width:calc(100% - 62px) !important;}' +
      MINI + ':has(.player-track-chapter-label) .player-author{visibility:hidden;}' +
      MINI + ' .player-track-timestamps{grid-row:1 !important;grid-column:1 !important;align-self:center;margin-inline-start:calc(48px / var(--cover-aspect) + 11px);transform:translateY(12.5px);height:17px;gap:8px !important;pointer-events:none;}' +
      MINI + ' .player-track-timestamps > p:first-child{display:none;}' +
      MINI + ' .player-track-timestamps > div{justify-content:flex-start !important;}' +
      MINI + ' .player-track-chapter-label > span{display:none;}' +
      MINI + ' .player-transport-slot{grid-row:1 !important;grid-column:2 !important;}' +
      MINI + ' .player-transport{gap:0 !important;}' +
      MINI + ' .player-chapter-slot{display:none !important;}' +
      MINI + ' .player-jump-btn{width:42px !important;height:44px !important;min-width:42px !important;}' +
      MINI + ' .player-play-btn{width:44px !important;height:44px !important;min-width:44px !important;min-height:44px !important;margin-inline:2px;}' +
      MINI + ' .player-track-slider-block{inset-inline:20px;}}',

    /* ---- full screen ---- */
    FULL + '{background-color:var(--nh-canvas) !important;--fs-slider:20px;--fs-ticks:0px;}',
    FULL + '::before{content:"";position:absolute;inset:-60px;z-index:-1;background:var(--p3-cover,none) center/cover no-repeat;filter:blur(48px) saturate(1.5);opacity:.55;pointer-events:none;}',
    FULL + '::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(var(--nh-bg-rgb),.42) 0%,rgba(var(--nh-bg-rgb),.72) 46%,rgba(var(--nh-bg-rgb),.94) 100%);pointer-events:none;}',
    ':root.theme-light .player-shell.fullscreen::before{opacity:.4;filter:blur(48px) saturate(1.3) brightness(1.15);}',
    FULL + ' .player-cover-accent-backdrop{display:none !important;}',
    FULL + ' .player-cover{border-radius:18px !important;box-shadow:0 26px 70px rgba(0,0,0,.5),0 4px 14px rgba(0,0,0,.3);}',
    ':root.theme-light .player-shell.fullscreen .player-cover{box-shadow:0 22px 60px rgba(60,48,32,.32),0 4px 14px rgba(60,48,32,.18);}',
    FULL + ' .player-title-marquee .marquee-track{margin-inline:0 auto !important;}',
    FULL + ' .player-title-author > div:first-child{font-size:1.5rem !important;}',
    FULL + ' :is(.player-author,.player-duration){font-size:1rem !important;line-height:1.45 !important;}',
    FULL + ' .player-track-chapter-header{margin-bottom:4px !important;text-align:start !important;}',
    FULL + ' .player-track-chapter-label{font-size:.92rem;font-family:var(--p3-sans);}',
    FULL + ' .player-track-chapter-label > .flex-1{color:var(--nh-text-1);font-weight:500;}',
    FULL + ' .player-track-timestamps{font-size:.82rem !important;}',
    FULL + ' .player-track-slider-block{--p3-t:7px;--p3-h:6px;height:20px;}',
    FULL + ' .player-track-slider-block .bg-track-progress:not(.w-0\\.5)::after{transform:scale(1);}',
    FULL + ' .player-track-slider-block:has(> [role="slider"]:active){--p3-t:6px;--p3-h:8px;}',
    FULL + ' .player-track-core{min-height:0 !important;}',
    FULL + ' .player-track-timestamps{min-height:0 !important;margin-top:2px;}',
    FULL + ' .player-header-close .btn,' + FULL + ' .player-header-collapse .btn{border-radius:50% !important;}',
    FULL + ' :is(.player-header-collapse,.player-header-close) .btn:focus-visible{outline:none !important;background-color:var(--p3-hov) !important;}',
    FULL + ' .player-play-btn .material-symbols{font-size:1.15em;}',
    FULL + ' .player-jump-btn{--p3-j:32px;}',
    FULL + ' .player-secondary-toolbar .btn{--p3-ti:25px;font-size:25px !important;}',
    FULL + ' .player-secondary-toolbar [data-p3="rate"].btn,' + FULL + ' .player-secondary-toolbar > [data-p3="rate"]{font:600 1.12rem/26px var(--p3-sans) !important;}',
    FULL + ' .player-title-author > div:first-child{padding:0 !important;}',
    // the cover in full size on top of ABS's 400 px one
    FULL + ' .player-cover-inner::after{content:"";position:absolute;inset:0;background:var(--p3-big,none) center/contain no-repeat;}',
    // a window of the player is open: its title and X lie where ours are
    'html:has(.modal.modal-bg) .player-shell.fullscreen :is(.player-header-collapse,.player-header-close,[data-p3="vol"],[data-p3="set"]){visibility:hidden;}',
    '.p3-next{display:none;}',
    '@media (min-width:768px) and (min-height:600.02px){html:has(.page-wrapper .box-shadow-side) ' + MINI + '{inset-inline-start:80px !important;width:min(calc(100% - 112px),1240px) !important;}}',

    TALL + '{' +
      FULL + '{--fs-transport:4.5rem;--fs-gap:.7rem;--fs-ps:calc(1.5rem + var(--safe-start));--fs-pe:calc(1.5rem + var(--safe-end));--fs-header-outset:.9rem;}' +
      FULL + ' .player-title-author{padding-top:.5rem;}' +
      FULL + ' .player-transport{width:100%;max-width:400px;justify-content:space-between !important;gap:0 !important;margin-inline:auto;padding-block:4px;}' +
      // five tools with their names under them, all of the same width unless a name needs more
      FULL + ' .player-secondary-toolbar{width:100% !important;justify-content:space-between !important;align-items:stretch !important;gap:2px !important;}' +
      FULL + ' .player-secondary-toolbar > [data-p3]{flex:1 1 0;min-width:min-content;display:flex !important;}' +
      FULL + ' .player-secondary-toolbar .btn{flex:1 1 0 !important;width:100% !important;min-width:min-content !important;height:58px !important;min-height:58px !important;flex-direction:column !important;gap:5px;padding:4px 2px !important;border-radius:14px !important;}' +
      FULL + ' .player-secondary-toolbar .btn[data-p3l]::after{content:attr(data-p3l);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 11.5px/1.25 var(--p3-sans);letter-spacing:.01em;color:var(--nh-muted);}' +
      FULL + ' .player-secondary-toolbar{--p3-tl:26px;}' + FULL + ' :is([data-p3="marks"],[data-p3="vol"]) .material-symbols{line-height:26px !important;}' +
      FULL + ' .player-secondary-toolbar .btn:has(.player-sleep-timer-remaining)::after{display:none;}' +
      FULL + ' .player-secondary-toolbar .btn > div:has(.player-sleep-timer-remaining){flex-direction:column;gap:5px;}' +
      FULL + ' .player-sleep-timer-remaining{display:block !important;font-size:12px !important;line-height:1.25 !important;padding:0 !important;}' +
      FULL + ' [data-p3="queue"][data-n]::after{top:1px;inset-inline-end:calc(50% - 22px);}' +
      // what comes next
      FULL + ' .p3-next{display:flex;align-items:center;gap:12px;width:100%;padding:8px 10px 8px 8px;border-radius:16px;border:1px solid var(--nh-hairline);background:var(--p3-hov);color:var(--nh-muted);text-align:start;}' +
      '.p3-next img{width:38px;height:38px;object-fit:cover;border-radius:8px;flex:none;}.p3-next img:not([src]){visibility:hidden;}' +
      '.p3-next > span:not(.material-symbols){flex:1;min-width:0;display:block;}' +
      '.p3-next :is(small,b){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
      '.p3-next small{font:500 .74rem/1.4 var(--p3-sans);}.p3-next b{font:500 .92rem/1.35 var(--p3-sans);color:var(--nh-text-1);}' +
    '}',
    '@media (max-width:339px){' + FULL + ' .player-secondary-toolbar :is([data-p3],.btn){min-width:0 !important;}}',
    '@media (max-height:690px){' + FULL + ' .p3-next{display:none;}' + FULL + '{--fs-gap:.45rem;--fs-transport:4rem;}}',

    // phones: volume and settings live next to the X, that leaves room for the names
    '@media (max-width:1023.98px) and (orientation:portrait),(max-width:1023.98px) and (min-height:600.02px){' +
      FULL + ' .player-secondary-toolbar > :is([data-p3="vol"],[data-p3="set"]):is(button,div){position:absolute !important;z-index:7;top:var(--fs-pt);inset-inline-end:calc(var(--fs-pe) - var(--fs-header-outset) + 46px);width:44px !important;height:44px !important;flex:none !important;}' +
      FULL + ' .player-secondary-toolbar > [data-p3="vol"]:is(button){inset-inline-end:calc(var(--fs-pe) - var(--fs-header-outset) + 92px) !important;}' +
      FULL + ' .player-secondary-toolbar :is([data-p3="vol"].btn,[data-p3="set"] .btn){height:44px !important;min-height:44px !important;border-radius:50% !important;padding:0 !important;justify-content:center !important;}' +
      FULL + ' .player-secondary-toolbar :is([data-p3="vol"].btn,[data-p3="set"] .btn)[data-p3l]::after{display:none !important;}' +
      FULL + ' :is(.player-right-column,.player-cover-slot){max-width:620px;margin-inline:auto;}' +
      FULL + ' .player-cover{width:min(100cqw,calc((100cqh - .5rem) * var(--cover-w-over-h)),560px) !important;}' +
    '}',

    // desktop: cover on the left, everything else on the right
    '@media (min-width:1024px) and (min-height:600.02px){' + FULL + '::before{filter:blur(90px) saturate(1.5) !important;inset:-120px;}' +
      FULL + ' > .grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;grid-template-rows:minmax(0,1fr) !important;column-gap:clamp(40px,6vw,110px) !important;width:min(100%,1240px) !important;margin-inline:auto;align-items:center;}' +
      FULL + ' .player-cover-slot{grid-column:1;grid-row:1 !important;width:100% !important;max-width:none !important;justify-content:flex-end !important;}' +
      FULL + ' .player-cover{width:min(100cqw,calc((100cqh - 4rem) * var(--cover-w-over-h)),500px) !important;}' +
      FULL + ' .player-right-column{grid-column:2;grid-row:1 !important;align-self:center !important;align-items:stretch !important;max-width:540px;gap:1.15rem !important;}' +
      FULL + ' :is(.player-title-author,.player-track-stack){width:100% !important;max-width:none !important;}' +
      FULL + ' .player-title-author > div:first-child{font-size:2.1rem !important;line-height:1.25 !important;}' +
      FULL + ' :is(.player-author,.player-duration){font-size:1.08rem !important;}' +
      FULL + ' .player-transport{margin-inline:0;max-width:none;justify-content:center !important;gap:20px !important;}' +
    '}',

    /* ---- the player's windows: chapters, bookmarks, sleep timer ---- */
    '.modal.z-100 .font-mono{font-family:var(--p3-sans) !important;font-variant-numeric:tabular-nums;}',
    '.modal.z-100 button[data-current] > .bg-success{background-color:var(--p3-acc) !important;}.modal.z-100 button[data-current] > .bg-success\\/40{background-color:var(--p3-acc) !important;opacity:.4;}',
    '.modal.z-100 button[data-current="true"] p{color:var(--p3-acc-t) !important;}',
    '.modal.z-100 .flex.flex-col.gap-1.px-3.py-2:has(> .btn.text-lg){display:grid !important;grid-template-columns:1fr 1fr;gap:8px !important;padding:16px 14px 6px !important;}',
    '.modal.z-100 .flex.flex-col.gap-1.px-3.py-2 > .btn.text-lg{font-family:var(--p3-sans) !important;font-size:1rem !important;font-weight:500 !important;height:46px !important;}',
    '.modal.z-100 .flex.flex-col.gap-1.px-3.py-2 > .btn.text-lg:last-child:nth-child(odd){grid-column:1/-1;}',

    /* ---- speed and volume popovers ---- */
    'body > .bg-background.rounded-lg.p-2.shadow-lg.z-100,body > .z-100 > .bg-background.rounded-lg.shadow-lg{background-color:var(--nh-raised) !important;border:1px solid var(--p3-line);border-radius:16px !important;box-shadow:0 18px 50px rgba(0,0,0,.45) !important;}',

    /* ---- small message with a button ---- */
    '#p3-say{position:fixed;z-index:2100;left:0;right:0;margin-inline:auto;width:max-content;max-width:calc(100% - 32px);bottom:calc(var(--media-player-height,0px) + 22px);display:flex;align-items:center;gap:6px;padding:6px 8px 6px 18px;min-height:46px;box-sizing:border-box;border-radius:16px;background:var(--nh-raised);color:var(--nh-text-1);border:1px solid var(--p3-line);box-shadow:0 14px 40px rgba(0,0,0,.45);font:500 .92rem/1.35 var(--p3-sans);opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .2s,transform .2s,visibility .2s;}',
    '#p3-say.p3-on{opacity:1;visibility:visible;transform:none;}',
    '#p3-say > span{padding-inline-end:10px;}',
    '#p3-say button{min-height:34px;padding:0 13px;border-radius:11px;color:var(--p3-acc-t);font-weight:700;white-space:nowrap;}',
    '#p3-say button:hover{background:var(--p3-hov);}',
    'html.p3-q-open:has(#p3-q.p3-sheet) #p3-say{bottom:calc(78px + var(--safe-bottom,0px));}',
    '#nh3-toasts{bottom:calc(var(--media-player-height,0px) + 24px) !important;}',

    /* ---- the queue panel, and the cover menu ---- */
    '#p3-q,#p3-m{position:fixed;inset:0;z-index:95;pointer-events:none;font-family:var(--p3-sans);color:var(--nh-text-1);}',
    '#p3-m{z-index:120;}',
    ':is(#p3-q,#p3-m)[hidden],#p3-q.p3-hide,:is(#p3-q,#p3-m) [hidden]{display:none !important;}',
    '.p3-veil{display:none;}',
    '#p3-q .p3-box{pointer-events:auto;position:absolute;inset-inline-end:max(20px,calc((100% - 1240px)/2));top:74px;width:410px;max-height:min(720px,calc(100dvh - 96px));display:flex;flex-direction:column;overflow:hidden;border-radius:22px;border:1px solid var(--p3-line);background:var(--nh-raised);box-shadow:0 24px 70px rgba(0,0,0,.5);outline:none;opacity:0;transform:translateY(-10px);transition:opacity .18s,transform .22s cubic-bezier(.2,.8,.2,1);}',
    'html:has(' + MINI + ') #p3-q:not(.p3-sheet) .p3-box{top:auto;bottom:calc(var(--player-mini-h) + 32px);max-height:min(720px,calc(100dvh - var(--player-mini-h) - 112px));transform:translateY(12px);}',
    'html:has(.player-shell.fullscreen) #p3-q:not(.p3-sheet) .p3-box{top:auto;bottom:24px;inset-inline-end:24px;}',
    '#p3-q.p3-on:not(.p3-sheet) .p3-box{opacity:1;transform:none !important;}',
    '.p3-sheet.p3-on{pointer-events:auto;}',
    '.p3-sheet .p3-veil{display:block;position:absolute;inset:0;background:var(--p3-veil);opacity:0;transition:opacity .24s;}',
    '.p3-sheet.p3-on .p3-veil{opacity:1;}',
    ':is(#p3-q,#p3-m).p3-sheet .p3-box{pointer-events:auto;position:absolute;top:auto;bottom:0;inset-inline:0;width:auto;max-width:640px;margin-inline:auto;max-height:88dvh;display:flex;flex-direction:column;overflow:hidden;border-radius:24px 24px 0 0;border:1px solid var(--p3-line);border-bottom:0;background:var(--nh-raised);box-shadow:0 -10px 50px rgba(0,0,0,.4);padding-bottom:var(--safe-bottom,0px);opacity:1;outline:none;transform:translateY(102%);transition:transform .28s cubic-bezier(.2,.85,.25,1);}',
    ':is(#p3-q,#p3-m).p3-sheet.p3-on .p3-box{transform:none;}',
    '#p3-q.p3-sheet .p3-box{height:88dvh;}',
    '.p3-bar{display:none;}',
    '.p3-sheet .p3-bar{display:block;position:absolute;top:8px;left:50%;width:38px;height:4px;margin-left:-19px;border-radius:2px;background:var(--p3-track);}',
    '.p3-qhead{position:relative;display:flex;align-items:baseline;gap:10px;padding:16px 10px 8px 20px;flex:none;touch-action:none;}',
    '.p3-sheet .p3-qhead{padding-top:22px;}',
    '.p3-qhead h2{margin:0;font-family:var(--nh-serif) !important;font-size:1.3rem !important;font-weight:500 !important;line-height:1.3;}',
    '.p3-sum{flex:1;min-width:0;color:var(--nh-muted);font-size:.84rem;font-variant-numeric:tabular-nums;}',
    '.p3-ic{display:inline-flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;border-radius:11px;color:var(--nh-muted);font-size:20px;}',
    '.p3-ic .material-symbols{font-size:inherit;}',
    '.p3-qhead .p3-ic{align-self:center;}',
    '@media (hover:hover){.p3-ic:hover{background:var(--p3-hov);color:var(--nh-text-1);}}',
    '.p3-qbody{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 8px 12px;}',
    '.p3-qbody h3{display:flex;align-items:center;justify-content:space-between;margin:14px 12px 4px !important;font:600 .8rem/1.4 var(--p3-sans) !important;color:var(--nh-muted) !important;letter-spacing:0 !important;}',
    '.p3-qbody h3:first-of-type{margin-top:6px !important;}',
    '.p3-qbody h3 button{padding:4px 8px;margin:-4px -4px -4px 0;border-radius:8px;color:var(--p3-acc-t);font-weight:600;}',
    '@media (hover:hover){.p3-qbody h3 button:hover{background:var(--p3-hov);}}',
    '.p3-qbody ul{list-style:none;margin:0;padding:0;}',
    '.p3-qbody li{position:relative;display:flex;align-items:center;gap:12px;padding:6px 4px 6px 10px;border-radius:14px;}',
    '@media (hover:hover){.p3-qbody li:hover{background:var(--p3-hov);}}',
    '.p3-cov{position:relative;flex:none;width:48px;height:48px;border-radius:9px;overflow:hidden;background:var(--p3-hov);}',
    '.p3-cov::before{content:attr(data-l);position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:500 22px/1 var(--nh-serif);color:var(--nh-muted);}',
    '.p3-cov img{position:relative;width:100%;height:100%;object-fit:cover;display:block;}.p3-cov img:not([src]){visibility:hidden;}',
    '.p3-cov i{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45);color:#fff;font-size:26px;opacity:0;transition:opacity .15s;}',
    '.p3-cov .material-symbols{font-size:inherit;}',
    ':is(li:hover,li:focus-within) > .p3-cov i,ul[data-l="now"] .p3-cov i{opacity:1;}',
    '@media (hover:none){.p3-cov i{opacity:1;background:rgba(0,0,0,.32);}}',
    '.p3-wait .p3-cov i{opacity:1;animation:p3-wait 1s ease-in-out infinite alternate;}@keyframes p3-wait{to{opacity:.35;}}',
    '.p3-txt{flex:1;min-width:0;}',
    '.p3-txt :is(a,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.p3-txt a{font-size:.94rem;font-weight:500;line-height:1.35;color:var(--nh-text-1);text-decoration:none;}',
    '@media (hover:hover){.p3-txt a:hover{color:var(--p3-acc-t);}}',
    '.p3-txt small{font-size:.8rem;line-height:1.4;color:var(--nh-muted);font-variant-numeric:tabular-nums;}',
    '.p3-line{height:3px;border-radius:2px;margin:6px 8px 1px 0;background:var(--p3-track);overflow:hidden;}.p3-line i{display:block;height:100%;background:var(--p3-acc);border-radius:inherit;}',
    '.p3-grab{cursor:grab;touch-action:none;}',
    '@media (hover:hover){.p3-del{opacity:0;}:is(li:hover,li:focus-within) > .p3-del{opacity:1;}}',
    '@media (hover:none){.p3-qbody .p3-ic{width:42px;height:46px;}.p3-qbody .p3-del{margin-inline-end:-8px;}}',
    '.p3-drag li{transition:transform .18s;}.p3-drag h3[data-h="from"]{transition:transform .18s;}',
    '.p3-drag .p3-lift{z-index:3;transition:none;background:var(--nh-raised-hover,var(--nh-raised)) !important;box-shadow:0 10px 30px rgba(0,0,0,.4);cursor:grabbing;}.p3-lift .p3-grab{cursor:grabbing;color:var(--nh-text-1);}',
    '.p3-start,.p3-all{display:flex;align-items:center;justify-content:center;gap:8px;width:calc(100% - 16px);margin:8px;height:44px;border-radius:14px;font-weight:600;font-size:.95rem;}',
    '.p3-start{background:var(--p3-acc);color:var(--nh-amber-ink);}.p3-start .material-symbols{font-size:24px;}',
    '.p3-all{border:1px solid var(--p3-line);color:var(--nh-text-2);height:38px;}',
    '.p3-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:34px 26px 30px;text-align:center;color:var(--nh-muted);}',
    '.p3-empty .material-symbols{font-size:42px;opacity:.6;margin-bottom:4px;}.p3-empty b{color:var(--nh-text-1);font-weight:600;}.p3-empty p{margin:0;font-size:.87rem;line-height:1.5;max-width:300px;}',
    '.p3-qfoot{flex:none;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 20px 14px;border-top:1px solid var(--nh-hairline);font-size:.88rem;color:var(--nh-text-2);cursor:pointer;}',
    '.p3-sw{flex:none;width:42px;height:25px;padding:3px;border-radius:13px;background:var(--p3-track);transition:background-color .16s;}',
    '.p3-sw i{display:block;width:19px;height:19px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .16s;}',
    '.p3-sw[aria-checked="true"]{background:var(--p3-acc);}.p3-sw[aria-checked="true"] i{transform:translateX(17px);}[dir="rtl"] .p3-sw[aria-checked="true"] i{transform:translateX(-17px);}',
    ':is(#p3-q,#p3-m,#p3-say,.p3-next) :is(button,a):focus-visible,.p3-next:focus-visible{outline:2px solid var(--p3-acc);outline-offset:-2px;}',

    '.p3-mhead{position:relative;display:flex;align-items:center;gap:14px;padding:24px 20px 14px;border-bottom:1px solid var(--nh-hairline);touch-action:none;}',
    '.p3-mhead img{width:50px;height:50px;object-fit:cover;border-radius:9px;}.p3-mhead > div{min-width:0;}',
    '.p3-mhead :is(b,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.p3-mhead b{font-family:var(--nh-serif);font-weight:500;font-size:1.08rem;line-height:1.35;}.p3-mhead small{font-size:.84rem;color:var(--nh-muted);}',
    '.p3-mlist{overflow-y:auto;overscroll-behavior:contain;padding:8px 8px 12px;}',
    '.p3-mlist button{display:flex;align-items:center;gap:16px;width:100%;min-height:50px;padding:0 14px;border-radius:14px;font-size:1rem;text-align:start;color:var(--nh-text-1);}',
    '.p3-mlist button > .material-symbols:first-child{font-size:23px;color:var(--nh-muted);}',
    '.p3-mlist button > span:not(.material-symbols){flex:1;min-width:0;}',
    '.p3-mlist button:active{background:var(--p3-hov);}',
    '.p3-chev{font-size:22px;color:var(--nh-muted);transition:transform .18s;}.p3-open .p3-chev{transform:rotate(180deg);}',
    '.p3-mlist .p3-in2{padding-inline-start:53px;min-height:44px;font-size:.95rem;color:var(--nh-text-2);}',

    /* ---- our buttons on ABS's pages ---- */
    '.p3-no{display:none !important;}',
    '#p3-top{position:relative;overflow:visible !important;}#p3-top[data-n]::after{top:0;inset-inline-end:-2px;}',
    '.p3-tog.p3-in{color:var(--p3-acc-t) !important;}',
    '.p3-tog[hidden],#p3-top[hidden]{display:none !important;}',
    ':is(span,div):has(> .p3-tog + button){display:inline-flex;align-items:center;gap:4px;}',
    '.p3-dots{position:absolute;z-index:40;bottom:6px;inset-inline-end:6px;width:34px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(12,9,6,.58);color:#fff;font-size:21px;}',
    '.p3-dots::before{content:"";position:absolute;inset:-7px;}',
    '.p3-dots .material-symbols{font-size:inherit;}',
    '.p3-dots.p3-d2{top:-1px;bottom:auto;inset-inline-end:-7px;width:26px;height:26px;background:none;color:var(--nh-muted);font-size:20px;}.p3-dots.p3-d2::before{inset:-9px -4px -9px -9px;}',
    '[cy-id="detailBottom"]:has(> .p3-d2) > :first-child{padding-inline-end:20px !important;}',
    '[cy-id="detailBottomText"]:has(> .p3-d2) > :first-child{margin-inline-end:20px !important;}',
    'html:not([dir="rtl"]) [cy-id="detailBottomText"]:has(> .p3-d2) .nh-cr{right:22px !important;}',

    '@media (prefers-reduced-motion:reduce){:is(#p3-q,#p3-m,#p3-say),:is(#p3-q,#p3-m,#p3-say) *{transition-duration:.01ms !important;animation-duration:.01ms !important;}}',
  ].join('\n').replace(/#p3-q(?![\w-])/g, ':is(#p3-q,#p3-b)'); // the bookmarks window (mine.js) looks the same
  const st = document.createElement('style');
  st.id = 'p3-css';
  st.textContent = css;
  document.head.appendChild(st);

  // ================================================================== keeping it all current
  let painting = false;
  function paint() {
    if (painting) return;
    painting = true;
    requestAnimationFrame(() => { painting = false; tick(); panel.draw(); });
  }
  function user() {
    const uid = NH3.uid || '';
    if (uid === S.uid) return;
    clearTimeout(S.timer);
    S = fresh(uid);
    absObjs = {};
    if (panel.on) panel.shut();
    if (!uid) return;
    const c = LS.get('nh3-queue:' + uid);
    if (c && Array.isArray(c.items)) { S.items = c.items; S.ops = c.ops || []; S.rev = c.ops && c.ops.length ? 0 : c.rev || 0; if (S.ops.length) S.items = c.items; }
    load();
  }
  function tick() {
    user();
    if (!S.uid) { const b = document.getElementById('p3-top'); if (b) b.remove(); return; }
    bridge();
    const set = NH3.settings.iconSet || 'classic';
    if (root.getAttribute('data-p3-ic') !== set) root.setAttribute('data-p3-ic', set);
    if (noBridge) return tools();
    sync();
    menus();
    buttons();
    topButton();
    sheet.dots();
    tools();
    if (panel.on) { // one of ABS's windows is open: ours waits behind it
      const m = !!$('[data-abs-modal]'), el = panel.el;
      if (el.classList.contains('p3-hide') !== m) el.classList.toggle('p3-hide', m);
      if (panel.sheet !== small()) panel.shut();
    }
  }
  NH3.player = {
    live, abs, playRow, jump, say, hush, subject, more: extra, on: ears, bookRow, epRow, paint, layerOpen, layerGone, swipeDown, closeMenu, small, ico,
    prog: (r) => { progress(); return prog(r); },
    now: () => ({ key: S.cur, row: S.row, dur: S.dur }),
    settings: () => { const b = bridge(); return (b && b.set && b.set.lastRenderedState) || null; },
    fullscreen: () => { const b = bridge(); return !!(b && b.full.lastRenderedState); }
  };
  NH3.onChange(tick);
  NH3.repaintHooks.push(() => paint());
  ['play', 'playing', 'pause', 'ended', 'loadedmetadata', 'emptied'].forEach((t) => document.addEventListener(t, (e) => { if (e.target && e.target.id === 'audio-player' && NH3.ready) { sync(); if (panel.on && !document.hidden) panel.time(); } }, true));
  const back = () => {
    if (document.hidden || !S.uid) return;
    painting = false; paint(); // nothing was drawn while the page was hidden
    if (Date.now() - S.at > 5000) load();
  };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('focus', back);
  window.addEventListener('pagehide', () => { if (S.ops.length && !S.sending) push(); });
  setInterval(() => { if (panel.on && !S.cur && !document.hidden && Date.now() - S.at > 20000) load(); }, 5000);
})();
