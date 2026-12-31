/* NanoHive ABS 3 - Page look  v0.9.6  (injected build) */

/* The look NanoHive 2 gives ABS's OWN pages, rebuilt on ABS 3's markup. Runs in <head>
   right after core.js, so the layout is there before the first paint.

   Every rule here is a v2 rule (theme/core.js, theme/book-details.js) pointed at the
   ABS 3 element that took over its job; the values are v2's. Where v2 moved ABS's own
   nodes around, ABS 3 (React) would fight us, so features.js shows our own copy and
   these rules hide the original (book page details: #nh-meta).

   Pages are recognised by their own structure (:has), not a class set later from
   script, so there is no flash of the stock layout. The light theme pass in app.js
   remaps the colours here like every other sheet of ours (style id nh3-pages).
   Plain strings on purpose: no template literal, see core.js. */

(function () {
  'use strict';
  if (!window.__NH_V3 || document.getElementById('nh3-pages')) return;

  var P = '.page-bg-gradient';
  // the book page: the cover column (mediaCard) and the column beside it
  var ROW = P + ' div.max-w-6xl > div.md\\:flex-row:has(> div > [cy-id="mediaCard"])';
  var COVER = ROW + ' > div:first-child';
  var RIGHT = ROW + ' > div.flex-1';
  var CARD = COVER + ' > [cy-id="mediaCard"]';
  // the description (ExpandableHtml) and the tables block under it
  var DESC = RIGHT + ' > div.mt-6:has(> .default-style)';
  var SECT = RIGHT + ' > div.mt-6.flex.flex-col.gap-4 > div.w-full';
  var HEAD = SECT + ' > div[id$="-header"]';
  var TABLE = SECT + ' div[role="region"] table';
  // the icon buttons of the top bar
  var BARBTN = 'header.box-shadow-appbar :is(#nh3-bar #nh3-bar, .btn.btn-borderless.w-10)';
  var BTNS = RIGHT + ' > div.flex.flex-wrap.pt-4';
  var MAIN = ':is(.nh-hero-banner .nh-hero-play, .nh-hero-banner .nh-hero-read, ' + BTNS + ' > button:is(.bg-success, .bg-info))';
  var SIDE = ':is(.nh-hero-banner .nh-hero-play ~ .nh-hero-read, ' + BTNS + ' > button.bg-success ~ button.bg-info)';
  var POPUP = 'html:has(.modal.modal-bg, #nh-settings-modal, .nh3-modal-back, #nh-imp-modal, .nh-rt-modal-bg)';
  var STRIP = '.no-scroll.overflow-x-auto.overflow-y-hidden';
  // a page column whose own child is what scrolls, and a grid scrolling inside that
  var UP = P + ':has(> .overflow-y-auto)';
  var INNER = P + ' > .overflow-y-auto > div.h-full:has(> .overflow-y-auto)';
  var TEXTBTN = ':is(.btn.bg-primary.text-button-foreground:not(.w-9), .btn.bg-success, .btn.bg-error, .nh3-btn, #nh-settings-panel .nh-upload-btn)';

  // shelf cards. ABS 3 keeps its test ids: a book on a shelf is [cy-id="MediaCard"]
  // (capital M; the book page cover is "mediaCard"), each card's first child is the
  // cover box and that box's only child holds the cover, the progress bar and overlays.
  var TB = '[cy-id="library-toolbar"]';
  // the home page: ABS's shelves sit in div.w-full > div.pb-20 (other library pages differ)
  // home: the row list under a toolbar with no text (Search has the same layout, plus its 'Search results' line)
  var HOME = P + ':has(> div > div.w-full > div.pb-20):not(:has(> [cy-id="library-toolbar"] > div > p))';
  // Your Stats (/account/stats): the column with the Year in Review card and the heatmap
  var YS = P + ' div.mx-auto.max-w-4xl:has(> div.mb-8 > section):has(.listening-heatmap-cell)';
  // the year heatmap: its box (caption + panel) and the drawing in the panel
  var HEAT = YS + ' > div.mt-6 > div.flex-col > div.w-full > div.mx-auto', HEATIN = HEAT + ' > div.bg-heatmap-bg > div.absolute';
  var YS_ROW = YS + ' > div.mt-6 > div.flex-col > div[class*="md:flex-row"]';
  // the author page: picture column + name column, then the books row
  var AUTH = P + ' div.w-full.p-8 > div.w-full:has(> div.flex > div.w-48e)';
  var AUTH_PIC = AUTH + ' > div.flex > div.w-48e';
  // settings: ABS's side menu and the card each settings page sits in
  var SNAV = '.page-wrapper > div.w-44:has(> nav)';
  var SCARD = '.page-wrapper > ' + P + ' div.max-w-4xl > div.bg-bg.rounded-md.border';
  // a collection: the header row (cover + title column)
  var COLHEAD_BARE = 'div.mx-auto.flex.max-w-6xl';
  // the e-reader overlay (EpubReader): header + main; bg-primary is its dark page preset
  var COLHEAD = P + ' ' + COLHEAD_BARE;
  var NOTHOME = P + ':is(:not(:has(> div > div.w-full > div.pb-20)), :has(> [cy-id="library-toolbar"] > div > p))';
  var BOOK = '[cy-id="MediaCard"]';
  var BOOK_BOX = BOOK + ' > .box-shadow-book';
  var NS = 'html:not(.nh-stock-series) ';
  var SC = '[cy-id="seriesCard"]', SK = '[cy-id="seriesCardSkeleton"]';
  var SC_BOX = SC + ' > .box-shadow-book', SC_IN = SC_BOX + ' > div';
  var SC_COV = SC_IN + ' > .box-shadow-book > div';
  var SK_COV = SK + ' > .box-shadow-book > div > div';
  var AU = '[cy-id="authorCard"]', AU_BOX = AU + ' > .box-shadow-book';
  var AU_NOPIC = AU_BOX + ' > div > div.bg-primary:has(> svg)';
  var PERSON = 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\'><path d=\'M12 12.5a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5Zm0 1.9c-5.1 0-9.2 2.6-9.2 5.7V22h18.4v-1.9c0-3.1-4.1-5.7-9.2-5.7Z\'/></svg>") center/contain no-repeat';

  var FOUND = 'div.max-w-full.flex-wrap.justify-center.gap-1.md\\:max-h-80';
  var LOCAL = 'div.border-t.border-b > div.flex-wrap.items-center.justify-center.gap-1.px-2.pb-2';
  var PICK = ':is(' + FOUND + ', ' + LOCAL + ') > div';
  // a card in ABS's big grids, and the hidden one ABS measures to work out the columns
  var GRID = ':is(div.bleed-inset-x.absolute.flex > div, ' + P + ' div.w-max) > ';
  // the page areas ABS 3 sets the zoom's font size on
  var ZOOM = ':where(' + P + ' :is(.pb-20, .overflow-y-auto, .w-full, a > .box-shadow-book)[style*="font-size"][style*="rem"])';
  var LOGIN = P + ' > .h-dvh > div.min-h-full > div.max-w-md';
  var css = [
    /* ===== v2's side gutter for every main page (core.js ONE SIDE GUTTER) ===== */
    ':root { --nh-gutter: 44px; }',
    '@media (max-width: 1023.98px) { :root { --nh-gutter: 28px; } }',
    '@media (max-width: 640px) { :root { --nh-gutter: 18px; } }',
    '@media (max-width: 400px) { :root { --nh-gutter: 14px; } }',
    '@media (min-width: 1600px) { :root { --nh-gutter: 64px; } }',

    /* ===== type everywhere (v2 core.js: headings and big text in the serif) ===== */
    P + ' :is(h1, h2, h3, h4), ' + P + ' :is(.text-xl, .text-2xl, .text-3xl, .text-4xl, .text-5xl):not(.material-symbols) { font-family: var(--nh-serif) !important; font-weight: 500 !important; }',
    P + ' :is(input, textarea, select) { font-family: var(--nh-sans, system-ui, sans-serif) !important; }',

    /* ===== cinematic background (v2 core.js): the page lets #nh-home-bg show ===== */
    'body.nh-cinematic ' + P + ' { background-image: none !important; background-color: transparent !important; }',
    // on light pages the backdrop is a pale wash of the cover, not a dimmed one
    ':root.theme-light #nh-home-bg .nh-bg-layer { filter: blur(60px) brightness(1.12) saturate(1.5) !important; }',
    ':root.theme-light #nh-home-bg .nh-bg-layer.nh-baked { filter: none !important; }',
    ':root.theme-light #nh-home-bg::after { background: linear-gradient(180deg, rgba(var(--nh-bg-rgb), 0.74) 0%, rgba(var(--nh-bg-rgb), 0.9) 55%, rgb(var(--nh-bg-rgb)) 100%) !important; }',
    ':root.theme-light #nh-home-bg::before { background: linear-gradient(180deg, rgba(var(--nh-bg-rgb), 0.62) 0%, rgba(var(--nh-bg-rgb), 0.84) 55%, rgb(var(--nh-bg-rgb)) 100%) !important; }',
    // the side rail too, like v2 (the phone drawer is .fixed and keeps its own surface)
    ':root body.nh-cinematic .box-shadow-side:not(.fixed) { background-color: transparent !important; background-image: none !important; }',
    // ABS 3 paints its own cover-colour wash behind a book; ours replaces it
    'body.nh-cinematic .library-item-cover-accent-backdrop { display: none !important; }',

    /* ===== toolbar under the bar (v2 core.js TOOLBAR MANAGER): frosted, small muted count ===== */
    ':root:is(.theme-dark,.theme-black) ' + TB + ' { background-color: rgba(var(--nh-bg-rgb), 0.45) !important; backdrop-filter: blur(28px) saturate(150%) !important; -webkit-backdrop-filter: blur(28px) saturate(150%) !important; box-shadow: none !important; border-bottom: 1px solid var(--nh-hairline-lit) !important; }',
    TB + ' > div { padding-inline: 32px !important; }',
    // v2's toolbar was 50px tall (ABS 3: 40), the page below gives up the difference
    P + ' > ' + TB + ' { height: 50px !important; }',
    P + ' > ' + TB + ' + div { height: calc(100% - 50px) !important; }',
    // v2's toolbar controls were 28px pills (--nh-ctl-h)
    NOTHOME + ' > ' + TB + ' div.relative.h-9:has([cy-id="control-wrapper"]) { height: var(--nh-ctl-h, 28px) !important; }',
    NOTHOME + ' > ' + TB + ' [cy-id="wrapper"] > button.btn { height: var(--nh-ctl-h, 28px) !important; width: var(--nh-ctl-h, 28px) !important; min-height: 0 !important; }',
    TB + ' > div > p, ' + TB + ' > div > div > p { font-family: var(--nh-sans, system-ui) !important; font-size: 0.8rem !important; letter-spacing: 0.02em; color: var(--nh-muted-2, #9a9085) !important; }',
    TB + ' > div p span { color: inherit !important; font-size: inherit !important; }',
    NOTHOME + ' > ' + TB + ' :is([cy-id="control-wrapper"], [cy-id="wrapper"] > button.btn) { background-color: rgba(255,255,255,0.05) !important; border: 1px solid var(--nh-hairline-lit) !important; border-radius: 11px !important; color: var(--nh-text-2) !important; transition: background-color .15s, border-color .15s, color .15s !important; }',
    NOTHOME + ' > ' + TB + ' :is([cy-id="control-wrapper"], [cy-id="wrapper"] > button.btn):hover { background-color: rgba(255,255,255,0.10) !important; border-color: var(--nh-amber) !important; color: var(--nh-text-1) !important; }',
    // home: no strip at all, just the menu button floating at the top right (v2 body.nh-home #toolbar)
    HOME + ' > ' + TB + ' { background: transparent !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; border: none !important; box-shadow: none !important; height: 0 !important; overflow: visible !important; }',
    HOME + ' > ' + TB + ' > div { height: 40px !important; }',
    HOME + ' > ' + TB + ' + div { height: 100% !important; }',
    // v2's side gutter (ONE SIDE GUTTER): ABS's rows already sit 40px in
    HOME + ' > ' + TB + ' + div > div.w-full > div.pb-20 { padding-inline: max(0px, calc(var(--nh-gutter) - 40px)) !important; }',

    /* ===== the size control (- 120 +) grows the covers, everything else keeps its size =====
       ABS 3 hands the zoom to a whole page as one font size (1.83rem at 220) and
       draws titles, badges, buttons and headings in em of it; only covers are px.
       Everything inside goes back to the normal size (a touch smaller under small
       covers). --nh-z is the zoomed em, a real length thanks to @property, for the
       few pictures that are drawn in em. :where() so any rule of ours still wins. */
    '@property --nh-z { syntax: "<length>"; inherits: true; initial-value: 16px; }',
    ZOOM + ' { --nh-z: 1em; }',
    ZOOM.replace(/\)$/, ' > *)') + ' { font-size: clamp(0.8rem, 1em, 1rem); }',
    BOOK + ' :is([cy-id="playButton"], [cy-id="readButton"]) > button { font-size: 3em !important; }',
    // pictures drawn in em: the author's portrait, the symbol on a tag or genre tile
    AUTH_PIC + ' { width: calc(12 * var(--nh-z)) !important; max-width: calc(12 * var(--nh-z)) !important; }',
    AUTH_PIC + ' > div.h-60e { height: calc(15 * var(--nh-z)); }',
    P + ' .pb-20 a > .box-shadow-book > div > .material-symbols { font-size: calc(8 * var(--nh-z)); }',
    // the wooden shelf (ABS's standard view) grows with the covers, its label sits in the middle of it
    '.bookshelfRow > .bookshelfDivider { height: calc(1.5 * var(--nh-z)); }',
    '.bookshelfRow [cy-id="standardBottomText"] { bottom: calc(-1 * max(1.5em, 0.75 * var(--nh-z) + 0.75em)); max-width: 100%; }',

    /* ===== shelf book cards (v2 core.js: rounded covers, serif titles) ===== */
    BOOK_BOX + ' { border-radius: 14px !important; box-shadow: 0 10px 26px rgba(0,0,0,0.40) !important; }',
    BOOK_BOX + ' > div, ' + BOOK_BOX + ' img { border-radius: 14px !important; }',
    BOOK + ' [cy-id="detailBottom"] > div:first-child p, ' + BOOK + ' [cy-id="standardBottomDisplayTitle"] { font-family: var(--nh-serif) !important; font-weight: 500; color: var(--nh-text-2) !important; }',
    BOOK + ' :is([cy-id="line2"], [cy-id="line3"]) { color: var(--nh-muted-2) !important; }',
    BOOK + ' [cy-id="progressBar"] { box-shadow: none !important; }',
    // finished: the full bar says nothing, a check badge says it (v2 nhTagFinished,
    // here straight from ABS's own green bar so there is no script and no flash)
    BOOK + ' [cy-id="progressBar"].bg-success { display: none !important; }',
    BOOK_BOX + ' > div:has(> [cy-id="progressBar"].bg-success)::after {' +
      ' content: "\\2714\\FE0E"; font-variant-emoji: text;' +
      ' position: absolute; bottom: 0.4em; left: 0.4em; z-index: 30;' +
      ' width: 1.75em; height: 1.75em; display: flex; align-items: center; justify-content: center;' +
      ' border-radius: 50%; background: var(--nh-finished-bg, #4c9a5e); color: var(--nh-finished-fg, #0d1a11);' +
      ' border: 1.5px solid rgba(0,0,0,0.38); font-weight: 800; font-size: 0.92em; line-height: 1;' +
      ' box-shadow: 0 2px 10px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.16) inset; }',
    // the series badge on a "collapse series" card hangs top right
    BOOK_BOX + ' > .nh-sp { top: 6px !important; left: auto !important; right: 6px !important; transform: none !important; z-index: 31 !important; }',

    /* ===== series cards: v2's stacked deck, front cover plus two peeking behind =====
       v2 sized the deck from the size slider (196/168/12/24 px at the baseline, x1.2).
       ABS 3 sets the slider as the shelf's font size (--nh-z) and draws a 192px book at 12
       of it, so the same deck is 14.7 / 12.6 / 0.9 / 1.8. ABS 3 measures a hidden
       skeleton card to lay out the grid, so sizing the skeleton too keeps the slots right. */
    NS + ':is(' + SC + ', ' + SK + ') { --nh-series-w: calc(14.7 * var(--nh-z)); --nh-series-cover: calc(12.6 * var(--nh-z)); --nh-series-off1: calc(0.9 * var(--nh-z)); --nh-series-off2: calc(1.8 * var(--nh-z)); width: var(--nh-series-w) !important; min-width: var(--nh-series-w) !important; max-width: var(--nh-series-w) !important; }',
    'html.nh-covers-std:not(.nh-stock-series) :is(' + SC + ', ' + SK + ') { --nh-series-w: calc(10.41 * var(--nh-z)); --nh-series-cover: calc(8.925 * var(--nh-z)); --nh-series-off1: calc(0.64 * var(--nh-z)); --nh-series-off2: calc(1.275 * var(--nh-z)); }',
    NS + ':is(' + SC + ', ' + SK + ') > .box-shadow-book { height: var(--nh-series-w) !important; background: transparent !important; box-shadow: none !important; overflow: visible !important; border-radius: 0 !important; }',
    'html.nh-covers-std:not(.nh-stock-series) :is(' + SC + ', ' + SK + ') > .box-shadow-book { height: calc(var(--nh-series-w) * 1.6) !important; }',
    // one stacking context for the deck, the count badge, our cover and our badge (v2 order)
    NS + SC_IN + ' { overflow: visible !important; z-index: auto !important; border-radius: 0 !important; }',
    NS + SC_IN + ' > .box-shadow-book { box-shadow: none !important; overflow: visible !important; }',
    NS + ':is(' + SC_COV + ', ' + SK_COV + ') { left: 0 !important; top: 0 !important; width: var(--nh-series-cover) !important; height: var(--nh-series-cover) !important; border-radius: 12px !important; overflow: hidden !important; box-shadow: 0 10px 24px rgba(0,0,0,0.42) !important; transition: filter .2s ease, box-shadow .2s ease !important; }',
    'html.nh-covers-std:not(.nh-stock-series) :is(' + SC_COV + ', ' + SK_COV + ') { height: calc(var(--nh-series-cover) * 1.6) !important; }',
    NS + SC_COV + ' :is(img, div) { border-radius: 12px !important; }',
    NS + ':is(' + SC_COV + ', ' + SK_COV + '):nth-child(1) { transform: translate(0,0) !important; z-index: 3 !important; }',
    NS + ':is(' + SC_COV + ', ' + SK_COV + '):nth-child(2) { transform: translate(var(--nh-series-off1),var(--nh-series-off1)) !important; z-index: 2 !important; filter: brightness(0.78) !important; }',
    NS + ':is(' + SC_COV + ', ' + SK_COV + '):nth-child(3) { transform: translate(var(--nh-series-off2),var(--nh-series-off2)) !important; z-index: 1 !important; filter: brightness(0.60) !important; }',
    NS + ':is(' + SC_COV + ', ' + SK_COV + '):nth-child(n+4) { display: none !important; }',
    NS + SC + ':hover ' + SC_COV + ':nth-child(1) { filter: brightness(0.7) !important; }',
    // a series with no covers at all: ABS's name tile, cut to the front cover's size
    NS + SC_IN + ' > .box-shadow-book.flex { width: var(--nh-series-cover) !important; height: var(--nh-series-cover) !important; border-radius: 12px !important; background: var(--nh-raised) !important; box-shadow: 0 10px 24px rgba(0,0,0,0.42) !important; }',
    // our uploaded series cover is the front of the deck, under the count badge
    NS + SC_BOX + ' > .nh-sc-tile { z-index: 4 !important; }',
    NS + SC + '.nh-has-custom:hover .nh-sc-tile { filter: brightness(0.7); }',
    // the count badge moves to the left on frosted glass; the bar gives way to our badge
    NS + SC + ' [cy-id="seriesLengthMarker"] { left: 0.375em !important; right: auto !important; background-color: rgba(255,255,255,0.55) !important; backdrop-filter: blur(10px) brightness(1.2) saturate(1.05) !important; -webkit-backdrop-filter: blur(10px) brightness(1.2) saturate(1.05) !important; border: 1px solid rgba(255,255,255,0.35) !important; box-shadow: 0 2px 8px rgba(0,0,0,0.4) !important; z-index: 5 !important; }',
    NS + SC + ' [cy-id="seriesLengthMarker"] p { color: #000000 !important; font-weight: 700 !important; font-family: var(--nh-sans) !important; }',
    // the series rating (v2): right end of the title line, the title keeps clear of it (features.js reserves the room)
    SC + ' [cy-id="detailBottomText"] { position: relative; }',
    SC + ' [cy-id="detailBottomText"] .nh-cr { position: absolute; right: 0; top: 0; bottom: 0; z-index: 5; display: flex; align-items: center; pointer-events: none; }',
    SC + ' [cy-id="detailBottomText"] .nh-cr .nh-cr-stars { font-size: 0.74em; letter-spacing: 0.05em; }',
    SC + ' [cy-id="detailBottomText"] .nh-cr .nh-cr-num { font-size: 0.72em; font-weight: 600; color: var(--nh-text-2, #d8cfc2); text-shadow: none; }',
    NS + SC + ' [cy-id="seriesProgressBar"] { display: none !important; }',
    // v2 had no hover veil or hover title; the select button inside it stays
    NS + SC + ' [cy-id="hoveringDisplayTitle"] { background: transparent !important; }',
    NS + SC + ' [cy-id="hoveringDisplayTitle"] > div:first-child { display: none !important; }',
    'html.nh-stock-series ' + SC + ' [cy-id="hoveringDisplayTitle"] { background: rgba(0,0,0,0.3) !important; }',
    'html.nh-stock-series ' + SC + ' [cy-id="hoveringDisplayTitle"] > div:first-child { visibility: hidden !important; }',
    ':is(' + SC + ', [cy-id="collectionCard"], [cy-id="playlistCard"]) :is([cy-id="detailBottomDisplayTitle"], [cy-id="detailBottomSortLine"]) { font-family: var(--nh-serif) !important; font-weight: 500 !important; color: var(--nh-text-2) !important; }',
    // collection and playlist cards: rounded art like the book covers
    ':is([cy-id="collectionCard"], [cy-id="playlistCard"]) > .box-shadow-book { border-radius: 14px !important; overflow: hidden !important; box-shadow: 0 10px 26px rgba(0,0,0,0.40) !important; }',
    ':is([cy-id="collectionCard"], [cy-id="playlistCard"]) > .box-shadow-book > div { border-radius: 14px !important; }',

    /* ===== series page (v2 core.js): the header column says it all, the toolbar keeps only its menu ===== */
    P + ':has(> .nh-series-cols) > [cy-id="library-toolbar"]:not(#nh3-x) { background: transparent !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; box-shadow: none !important; border: none !important; }',
    P + ':has(> .nh-series-cols) > [cy-id="library-toolbar"] > div > :is(div.hidden.flex-1, div.rounded-full) { display: none !important; }',
    // the books start right after the header, as on v2 (ABS 3 centres its grid). ABS
    // counts its columns with a gap of 1.5 zoomed em on both sides, so 74px is only
    // free when a row leaves that much over: mod() is what it leaves over, and the
    // space beside the header shrinks instead of the last cover going past the edge
    '@media (min-width: 1024px) { @supports (width: mod(10px, 3px)) {',
    P + ' .nh-with-series-header div.bleed-inset-x.absolute.flex { --nh3-sp-col: calc(12 * var(--nh-z)); padding-inline-start: calc(var(--safe-start, 0px) + min(74px, 1.5 * var(--nh-z) + mod(100% - 1.5 * var(--nh-z) + 0.5px, var(--nh3-sp-col) + 1.5 * var(--nh-z)))) !important; }',
    'html.nh-covers-std ' + P + ' .nh-with-series-header div.bleed-inset-x.absolute.flex { --nh3-sp-col: calc(7.5 * var(--nh-z)); }',
    '} }',
    P + ' .nh-with-series-header > div > .overflow-y-auto, ' + P + ' .nh-with-series-header > .overflow-y-auto { overflow-x: hidden !important; }',

    /* ===== Your Stats (v2 core.js "Your Stats" reskin) =====
       v2 showed one raised card: the title, the three figures as tiles, our 7-day chart
       beside Recent Sessions, "Your listening", then the year heatmap. ABS 3 renders the
       title, the figures and the charts block as three siblings, so the card is drawn
       across the three of them (top, middle, bottom), with the Year in Review card above. */
    YS + ' { max-width: min(96%, 1600px) !important; }',
    YS + ' > div.mb-8 > section { background: var(--nh-raised, #221e1a) !important; border: 1px solid rgba(255,255,255,0.06) !important; border-radius: 16px !important; box-shadow: 0 8px 24px rgba(0,0,0,0.3) !important; }',
    YS + ' > div.mb-8 > section > div { padding: 18px 20px !important; }',
    YS + ' > div.mb-8 > section > div > span.material-symbols:first-child { display: none !important; }',
    YS + ' > div.mb-8 > section h2 { font-family: var(--nh-serif), "Spectral", Georgia, serif !important; color: var(--nh-text-1, #f4eee2) !important; font-size: 1.5rem !important; font-weight: 600 !important; letter-spacing: -0.01em; }',
    YS + ' :is(section button.btn, a.btn) { background: rgba(255,255,255,0.05) !important; border: 1px solid var(--nh-hairline-lit, rgba(255,255,255,0.12)) !important; border-radius: 11px !important; color: var(--nh-text-2, #d8cfc2) !important; box-shadow: none !important; transition: background .15s, border-color .15s, color .15s; }',
    YS + ' :is(section button.btn, a.btn):hover { background: rgba(255,255,255,0.10) !important; border-color: var(--nh-amber, #e0c27a) !important; color: var(--nh-text-1, #f4eee2) !important; }',
    // the card, top: the title
    YS + ' > h1 { margin: 0 !important; background: var(--nh-raised, #221e1a) !important; border: 1px solid rgba(255,255,255,0.06) !important; border-bottom: 0 !important; border-radius: 16px 16px 0 0 !important; padding: 18px 20px 8px !important; font-family: var(--nh-serif), "Spectral", Georgia, serif !important; color: var(--nh-text-1, #f4eee2) !important; font-size: 1.2rem !important; font-weight: 500 !important; letter-spacing: -0.01em; }',
    // middle: the three figures as tiles
    YS + ' > h1 + div.flex { margin: 0 !important; background: var(--nh-raised, #221e1a) !important; border-inline: 1px solid rgba(255,255,255,0.06) !important; padding: 6px 20px 4px !important; gap: 12px; flex-wrap: wrap; }',
    YS + ' > h1 + div.flex > div { align-items: center; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; padding: 10px 20px 10px 14px !important; }',
    YS + ' > h1 + div.flex span.material-symbols { color: var(--nh-amber, #e0c27a) !important; opacity: 0.88; font-size: 3rem !important; }',
    YS + ' > h1 + div.flex p[class*="text-4xl"] { font-family: var(--nh-serif), "Spectral", serif !important; font-weight: 600 !important; color: var(--nh-text-1, #f4eee2) !important; line-height: 1.05 !important; font-size: 2.25rem !important; }',
    YS + ' > h1 + div.flex p.text-foreground-muted { color: var(--nh-muted-2, #9a9085) !important; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.68rem !important; }',
    // bottom: the charts block
    YS + ' > div.mt-6 { margin-top: 0 !important; background: var(--nh-raised, #221e1a) !important; border: 1px solid rgba(255,255,255,0.06) !important; border-top: 0 !important; border-radius: 0 0 16px 16px !important; box-shadow: 0 16px 24px -12px rgba(0,0,0,0.35) !important; padding: 18px 20px 22px !important; overflow: hidden; }',
    YS + ' > div.mt-6 h2 { font-family: var(--nh-serif), "Spectral", Georgia, serif !important; color: var(--nh-text-1, #f4eee2) !important; font-size: 1.2rem !important; font-weight: 500 !important; letter-spacing: -0.01em; }',
    // ABS's own 7-day chart gives way to ours (#nh-wk, features.js), then the session list takes the slack
    YS_ROW + ' > div.w-96 { display: none !important; }',
    '@media (min-width: 768px) {',
    YS_ROW + ' { justify-content: flex-start; align-items: flex-start; gap: 40px; flex-wrap: wrap; overflow: visible !important; }',
    YS_ROW + ' > div { margin-left: 0 !important; margin-right: 0 !important; }',
    YS_ROW + ' > div[class*="md:w-80"] { flex: 1 1 320px; min-width: 260px; width: auto !important; max-width: 640px; }',
    YS_ROW + ' div.max-w-56 { max-width: none !important; flex: 1 1 auto; min-width: 0; }',
    '}',
    // Recent Sessions rows: title readable, the time ago muted, the amount in the accent
    YS_ROW + ' li p.text-foreground.truncate { color: var(--nh-text-2, #d8cfc2) !important; font-size: 0.9rem !important; }',
    YS_ROW + ' li p.text-foreground-subdued { color: var(--nh-muted-2, #9a9085) !important; }',
    YS_ROW + ' li p.font-semibold { color: var(--nh-amber, #e0c27a) !important; font-weight: 700 !important; }',
    YS_ROW + ' li span.text-foreground-muted { color: var(--nh-muted-2, #9a9085) !important; }',
    // the year heatmap panel
    YS + ' > div.mt-6 > div.flex-col > div.w-full > div.mx-auto { width: 100% !important; max-width: none !important; margin-left: 0 !important; margin-right: 0 !important; }',
    YS + ' > div.mt-6 > div.flex-col > div.w-full p.text-foreground-muted { font-family: var(--nh-sans, system-ui) !important; color: var(--nh-muted-2, #9a9085) !important; font-size: 0.8rem !important; }',
    YS + ' > div.mt-6 div.bg-heatmap-bg { border: 1px solid rgba(255,255,255,0.07) !important; border-radius: 14px !important; background: rgba(255,255,255,0.03) !important; padding: 14px 10px !important; }',

    // The heatmap across the whole panel. ABS draws 13px a day and 53 weeks at most, half a wide
    // panel. --nh3-hk (features.js, nh3Heat) is how many times bigger it fits; the drawing is
    // scaled as one piece, so ABS's own positions and its tooltip stay right, and everything
    // that should not grow (letters, the legend, the gaps round it) is divided by it again.
    HEAT + ' { height: auto !important; margin-bottom: 34px; }',
    HEAT + ' > div.bg-heatmap-bg { height: calc(94px + 91px * var(--nh3-hk, 1)) !important; }',
    HEATIN + ' { transform: scale(var(--nh3-hk, 1)); transform-origin: 0 0; margin: 28px 0 0 36px !important; }',
    HEATIN + ' > .listening-heatmap-cell { width: 11px; height: 11px; }',
    // the days (Mon, Wed, Fri) come first in it, then the months
    HEATIN + ' > div.absolute { font-size: calc(12px / var(--nh3-hk, 1)) !important; line-height: calc(12px / var(--nh3-hk, 1)) !important; white-space: nowrap; top: calc(15px - 21px / var(--nh3-hk, 1)); }',
    HEATIN + ' > div.absolute:nth-child(-n+3) { top: 0; line-height: 11px !important; left: calc(25px - 34px / var(--nh3-hk, 1)); }',
    HEATIN + ' > div.flex { padding: calc(12px / var(--nh3-hk, 1)) 2px 0 0 !important; align-items: center; }',
    HEATIN + ' > div.flex > p { font-size: calc(12px / var(--nh3-hk, 1)) !important; line-height: 1 !important; padding: 0 calc(5px / var(--nh3-hk, 1)) !important; }',
    HEATIN + ' > div.flex > .listening-heatmap-swatch { width: calc(12px / var(--nh3-hk, 1)); height: calc(12px / var(--nh3-hk, 1)); margin: 0 calc(2px / var(--nh3-hk, 1)); }',

    // the look of the library stats page: no panels, even tiles right on the page
    YS + ' > div.mb-8 { margin-bottom: 26px !important; }',
    YS + ' > div.mb-8 > section, ' + YS + ' > h1, ' + YS + ' > h1 + div.flex, ' + YS + ' > div.mt-6 { background: none !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; }',
    YS + ' > div.mb-8 > section > div { padding: 0 !important; }',
    YS + ' > h1 { padding: 0 0 14px !important; font-size: 1.5rem !important; font-weight: 600 !important; }',
    YS + ' > h1 + div.flex { display: grid !important; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 0 !important; }',
    YS + ' > h1 + div.flex > div { justify-content: center; text-align: center; padding: 14px 10px !important; }',
    YS + ' > h1 + div.flex > div > div:has(> span.material-symbols) { display: none !important; }',
    YS + ' > h1 + div.flex > div > div { padding: 0 !important; min-width: 0; }',
    YS + ' > h1 + div.flex p[class*="text-4xl"] { font-size: 1.7rem !important; line-height: 1 !important; }',
    YS + ' > h1 + div.flex p.text-foreground-muted { font-size: 0.72rem !important; letter-spacing: 0.04em; margin-top: 6px; }',
    YS + ' > div.mt-6 { padding: 28px 0 0 !important; overflow: visible; }',
    YS + ' > div.mt-6 > div.flex-col { gap: 28px !important; }',
    // ABS 3 stacks the parts: "Your listening" must not claim its 720px width as a height
    YS + ' #nh-ys { flex: none !important; margin: 0 !important; }',
    YS_ROW + ' ul, ' + YS + ' .nh-wk-bars { box-sizing: border-box; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; padding: 14px 16px; }',
    YS + ' .nh-wk-bars { height: 236px; }',
    '@media (min-width: 768px) {',
    YS_ROW + ' { gap: 28px !important; }',
    YS_ROW + ' > #nh-wk, ' + YS_ROW + ' > div[class*="md:w-80"] { flex: 1 1 340px !important; max-width: none !important; }',
    '}',

    /* ===== a toolbar with nothing in it (author page): v2 had none ===== */
    P + ' > ' + TB + ':not(:has(button, a, input, p, [role])) { display: none !important; }',
    P + ' > ' + TB + ':not(:has(button, a, input, p, [role])) + div { height: 100% !important; }',

    /* ===== author page (v2 core.js body.nh-author-page) ===== */
    AUTH_PIC + ' div.bg-primary.overflow-hidden { border-radius: 14px !important; background-color: var(--nh-raised, #221e1a) !important; border: 1px solid var(--nh-hairline, rgba(255,255,255,0.08)); }',
    AUTH_PIC + ' div.bg-primary.overflow-hidden > svg { width: 100% !important; height: 100% !important; margin: 0 !important; opacity: 0.15 !important; }',
    AUTH_PIC + ' img { border-radius: 14px !important; }',
    AUTH + ' > div.flex > div.flex-1 { max-width: 100ch; }',
    '@media (min-width: 768px) {',
    AUTH_PIC + ' { margin-inline: 0 !important; }',
    AUTH + ' > div.flex { justify-content: flex-start !important; }',
    AUTH + ' > div.flex > div.flex-1 > div.flex.items-center { justify-content: flex-start !important; }',
    '}',
    '@media (min-width: 1600px) {',
    AUTH_PIC + ' { width: 14rem !important; min-width: 14rem !important; max-width: 14rem !important; }',
    AUTH_PIC + ' > div { height: 17.5rem !important; }',
    AUTH + ' > div.flex h1 { font-size: 2.3rem !important; }',
    '}',

    /* ===== settings (v2 core.js: config nav pills, raised card, amber serif section titles) ===== */
    ':root:is(.theme-dark,.theme-black) ' + SNAV + ' { background-color: var(--nh-rail) !important; border-right: 1px solid var(--nh-hairline) !important; box-shadow: none !important; }',
    SNAV + ' nav a { color: var(--nh-muted-2) !important; border-bottom: none !important; background-color: transparent; margin: 2px 6px; width: calc(100% - 12px) !important; height: 2.6rem !important; border-radius: 10px !important; transition: background-color .15s, color .15s; }',
    SNAV + ' nav a:hover { background-color: var(--nh-ctl-bg-hi, rgba(255,255,255,0.06)) !important; color: var(--nh-text-1) !important; }',
    ':root:is(.theme-dark,.theme-black):not(.nh3-on-panel) ' + SNAV + ' nav a.bg-nav-item-selected, :root:is(.theme-dark,.theme-black) ' + SNAV + ' nav a.nh3-set-on { background-color: var(--nh-amber-tint) !important; color: var(--nh-amber) !important; }',
    SNAV + ' nav a > div.absolute.bg-yellow-400 { display: none !important; }',
    SCARD + ' { background-color: var(--nh-raised) !important; border: 1px solid var(--nh-hairline) !important; border-radius: 16px !important; box-shadow: 0 8px 24px rgba(0,0,0,0.30) !important; }',
    SCARD + ' h1 { font-size: 1.6rem !important; }',
    SCARD + ' h2.font-semibold { font-family: var(--nh-serif) !important; color: var(--nh-amber) !important; font-size: 1.1rem !important; font-weight: 600 !important; letter-spacing: 0.01em !important; }',
    // Users (v2): our cards stand in for the table, and the card gets the width they need
    SCARD + ' :has(> #nh-ug-grid) > table, ' + SCARD + ':has(> #nh-ug-grid) > table { display: none !important; }',
    '.page-wrapper ' + P + ' div.max-w-4xl:has(#nh-ug-grid) { max-width: min(96%, 2200px) !important; }',

    /* ===== collections landing (v2 A10): our emblem tiles stand in for ABS's two-cover cards ===== */
    P + ' > ' + TB + ' + div:has(> #nh-cols-grid) > :not(#nh-cols-grid) { display: none !important; }',
    TB + ' > div:has(> .nh-cl-count-top) > :is(p:not(.nh-cl-count-top), div.rounded-full) { display: none !important; }',
    TB + ' > div > .nh-cl-count-top { margin: 0 auto 0 0 !important; }',
    TB + ' > div > button.nh-cl-newbtn { margin-left: 8px; flex: none; }',

    /* ===== a collection (v2 A10): emblem, wide two-column header, our cover grid ===== */
    // v2 had no toolbar here
    P + ':has(#nh-col-grid) > ' + TB + ' { display: none !important; }',
    P + ':has(#nh-col-grid) > ' + TB + ' + div { height: 100% !important; }',
    COLHEAD + ' { max-width: min(96%, 2100px) !important; align-items: flex-start; }',
    '@media (min-width: 1600px) { ' + COLHEAD + ' { max-width: calc(100% - 128px) !important; } }',
    COLHEAD + ' > .nh-col-emblem { width: 240px; flex: none; }',
    COLHEAD + ' > .nh-col-emblem ~ div.relative.overflow-hidden { display: none !important; }',
    COLHEAD + ' > div.flex-1 > p { max-width: 70ch; font-size: 0.95rem; line-height: 1.6; color: var(--nh-text-2, #cfc6b8) !important; white-space: pre-line; }',
    // ours replaces ABS's list (both its views) and the view switch
    P + ' div:has(> ' + COLHEAD_BARE + '):has(#nh-col-grid) > div.mt-10 { display: none !important; }',
    COLHEAD + ' > div.flex-1:has(> #nh-col-grid) > :not(:first-child):not(p):not(#nh-col-editrow):not(#nh-col-grid) { display: none !important; }',
    COLHEAD + ':has(#nh-col-grid) > div.flex-1 > div:first-child > div.shrink-0 > div:first-of-type { display: none !important; }',
    '@media (max-width: 767px) { ' + COLHEAD + ' > .nh-col-emblem { width: min(240px, 70vw); } }',
    // v2's pencil and kebab were bare icons
    COLHEAD + ' > div.flex-1 > div:first-child > div.shrink-0 :is(div[cy-id="tooltip-reference"], div[cy-id="wrapper"]) button.btn { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }',

    /* ===== authors page (v2 A9 companion): our count, filter and Tidy; a filtered grid of ABS-style tiles ===== */
    TB + ' > div:has(> .nh-au-count) > :is(p:not(.nh-au-count), div.rounded-full) { display: none !important; }',
    TB + ' > div > p.nh-au-count { margin: 0 auto 0 0; }',
    // ABS can draw its sort menu after our filter: always the filter, then the sort
    TB + ' > div > #nh-au-bar { order: 1; }',
    TB + ' > div:has(> #nh-au-bar) > :is(div.relative, div.justify-end) { order: 2; }',
    TB + ' > div:has(> #nh-au-bar) > div.justify-end { flex: none; }',
    P + ' > ' + TB + ' + div:has(> #nh3-au-grid) > :not(#nh3-au-grid) { display: none !important; }',
    '#nh3-au-grid { display: flex; flex-wrap: wrap; align-content: flex-start; row-gap: 1em; padding-top: 32px; padding-bottom: 64px; box-sizing: border-box; }',
    '#nh3-au-grid > div > ' + AU_NOPIC + '::after { width: 26%; height: 26%; }',
    '.nh3-au-none { color: var(--nh-muted-2); font-family: var(--nh-sans); font-size: 0.9rem; padding: 24px 0; }',

    /* ===== home carousel, phones and tablets: v2 core.js 1264-1323 =====
       v2 picked the text column and cover by position (children 3 and 4); the hide button added
       later shifted both, so those rules matched nothing and the Continue button ran off the card.
       Same rules, picked by what the columns hold. */
    '@media (max-width: 1023.98px) {',
    '#nh-hero-container .nh-hero-banner > div:has(> .nh-hero-title)' + ' { order: 2 !important; width: 100% !important; height: auto !important; margin: 0 !important; padding-right: 0 !important; min-width: 0 !important; flex: none !important; display: flex !important; flex-direction: column !important; align-items: center !important; }',
    '#nh-hero-container .nh-hero-banner > div:has(> .nh-hero-title)' + ' > div:first-child { margin-bottom: 10px !important; }',
    '.nh-hero-banner .nh-hero-author { font-size: clamp(0.85rem, 2vw, 1.15rem) !important; margin-bottom: 14px !important; text-align: center !important; }',
    '.nh-hero-banner .nh-hero-tags { justify-content: center !important; margin-bottom: 16px !important; gap: 8px !important; }',
    '#nh-hero-container .nh-hero-banner > div:has(> .nh-hero-title)' + ' > div:last-child { justify-content: center !important; flex-wrap: wrap !important; gap: 16px !important; width: 100% !important; }',
    '#nh-hero-container .nh-hero-banner > div:has(> img.nh-hero-cover)' + ' { order: 1 !important; width: auto !important; height: auto !important; max-width: 100% !important; margin: 0 auto clamp(14px, 2.5vw, 22px) !important; flex-shrink: 0 !important; }',
    '.nh-hero-banner img.nh-hero-cover { width: auto !important; height: var(--nh-hero-cover-h, clamp(150px, 26vw, 250px)) !important; max-width: min(62vw, 100%) !important; object-fit: contain !important; border-radius: 12px !important; }',
    '}',
    '@media (max-width: 640px) {',
    '#nh-hero-container .nh-hero-banner > div:has(> .nh-hero-title)' + ' > div:first-child { display: none !important; }',
    '.nh-hero-banner img.nh-hero-cover { height: var(--nh-hero-cover-h, clamp(220px, 60vw, 330px)) !important; max-width: min(84vw, 100%) !important; }',
    '#nh-hero-container .nh-hero-banner > div:has(> .nh-hero-title)' + ' > div:last-child { flex-direction: column !important; align-items: stretch !important; gap: 12px !important; }',
    '#nh-hero-container .nh-hero-banner > div:has(> .nh-hero-title)' + ' > div:last-child > div[style*="max-width: 320px"] { order: -1 !important; flex: none !important; width: 100% !important; max-width: none !important; }',
    '.nh-hero-banner .nh-hero-play, .nh-hero-banner .nh-hero-read { width: 100% !important; justify-content: center !important; padding: 11px 18px !important; font-size: 0.95rem !important; }',
    '}',

    /* ===== book page on phones: ABS 2 centred the title block and the buttons below md ===== */
    '@media (max-width: 767.98px) {',
    RIGHT + ' > div.flex.flex-col.gap-1:first-child { text-align: center; }',
    RIGHT + ' > div.flex.flex-col.gap-1:first-child > h1 { justify-content: center !important; }',
    BTNS + ' { justify-content: center !important; }',
    '}',

    /* ===== phones (v2 core.js MOBILE): a smaller welcome line and row titles on the home page ===== */
    '@media (max-width: 640px) {',
    HOME + ' #nh-hero-container h1, ' + HOME + ' :is(.text-3xl, .text-4xl, .text-5xl):not(.material-symbols) { font-size: 1.3rem !important; line-height: 1.15 !important; }',
    HOME + ' div.mt-6e h2, .nh-rs-heading { font-size: 1.05rem !important; }',
    // the item count pill: v2 showed no count on phones
    TB + ' > div > div.rounded-full[class*="md:hidden"] { display: none !important; }',
    '}',

    /* ===== narrators page: our card grid (features.js) stands in for ABS's table ===== */
    P + ' > ' + TB + ' + div:has(> #nh-narrators) > div.w-full { display: none !important; }',
    TB + ' > div:has(> .nh-nr-count) > :is(p:not(.nh-nr-count), div.rounded-full) { display: none !important; }',
    TB + ' > div > p.nh-nr-count { margin: 0 auto 0 0; }',
    P + ' #nh-narrators { padding-top: 14px !important; }',

    /* ===== author tiles (v2 core.js): a raised tile, a medallion when there is no photo ===== */
    AU_BOX + ' { background-color: var(--nh-raised, #221e1a) !important; border: 1px solid var(--nh-ctl-bd, rgba(255,255,255,0.14)) !important; border-radius: var(--nh-tile-r, 14px) !important; box-shadow: var(--nh-tile-sh, 0 10px 24px rgba(0,0,0,0.40)) !important; transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease, filter .18s ease !important; }',
    AU + ':hover > .box-shadow-book { border-color: var(--nh-tile-bd-hi, rgba(255,255,255,0.26)) !important; filter: brightness(0.7) !important; }',
    AU_BOX + ' > div { border-radius: inherit !important; }',
    AU_BOX + ' img { width: 100% !important; height: 100% !important; object-fit: cover !important; }',
    AU_NOPIC + ' { position: relative !important; background: linear-gradient(160deg, rgba(255,255,255,0.055) 0%, rgba(255,255,255,0.015) 70%) !important; border-radius: inherit !important; }',
    AU_NOPIC + ' > svg { display: none !important; }',
    AU_NOPIC + '::before { content: ""; position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%); width: 46%; height: 46%; border-radius: 50%; background: rgba(255,255,255,0.06); border: 1px solid var(--nh-hairline, rgba(255,255,255,0.06)); }',
    AU_NOPIC + '::after { content: ""; position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%); width: 24%; height: 24%; background-color: var(--nh-amber, #e0c27a); opacity: 0.7; -webkit-mask: ' + PERSON + '; mask: ' + PERSON + '; }',
    // the Authors page grid has room for a bigger figure (v2 body.nh-authors-list)
    'div.bleed-inset-x.absolute.flex > div > ' + AU_NOPIC + '::after { width: 26%; height: 26%; }',
    AU + ' [cy-id="textInline"] { background: linear-gradient(to top, rgba(12,10,8,0.94) 0%, rgba(12,10,8,0.75) 58%, rgba(12,10,8,0) 100%) !important; padding: 24px 10px 11px !important; }',
    AU + ' [cy-id="textInline"] p:first-child { font-family: var(--nh-serif), "Spectral", serif !important; font-weight: 500 !important; font-size: 0.88rem !important; color: #efe9dd !important; }',
    AU + ' [cy-id="textInline"] p + p { font-family: var(--nh-sans, system-ui) !important; font-size: 0.7rem !important; color: var(--nh-muted-2, #8a8075) !important; margin-top: 2px !important; }',
    AU + ' [cy-id="spinner"] { border-radius: inherit !important; }',
    AU + ' :is([cy-id="quickMatch"], [cy-id="editButton"]) { border-radius: 10px !important; background: rgba(12,10,8,0.55) !important; -webkit-backdrop-filter: blur(6px) !important; backdrop-filter: blur(6px) !important; }',
    '@media (max-width: 640px) {',
    AU + ' [cy-id="textInline"] p:first-child { white-space: normal !important; font-size: 0.8rem !important; line-height: 1.25 !important; display: -webkit-box !important; -webkit-line-clamp: 2 !important; -webkit-box-orient: vertical !important; overflow: hidden !important; }',
    AU + ' [cy-id="textInline"] { padding: 20px 8px 9px !important; }',
    AU + ' [cy-id="textInline"] p + p { font-size: 0.66rem !important; }',
    '}',

    /* ===== scrollbars (v2 core.js SCROLLBAR STYLING): thin, in the accent ===== */
    ':is(.overflow-y-auto, .overflow-y-scroll, .overflow-x-auto, .overflow-x-scroll) { scrollbar-color: var(--nh-amber) transparent !important; }',
    ':is(.overflow-y-auto, .overflow-y-scroll) { scrollbar-width: thin !important; }',
    '.no-scroll, :is(.overflow-x-auto, .overflow-x-scroll):not(.overflow-y-auto):not(.overflow-y-scroll) { scrollbar-width: none !important; }',
    '::-webkit-scrollbar-thumb { background: var(--nh-amber) !important; border-radius: 4px; }',
    '::-webkit-scrollbar-thumb:hover { background: var(--nh-amber-hover) !important; }',

    /* ===== menus (v2 core.js DROPDOWN / CONTEXT MENUS): one frosted surface ===== */
    ':root:is(.theme-dark,.theme-black) :is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) { background-color: rgba(var(--nh-bg-rgb), 0.98) !important; backdrop-filter: blur(22px) saturate(150%) !important; -webkit-backdrop-filter: blur(22px) saturate(150%) !important; border: 1px solid var(--nh-hairline-lit) !important; box-shadow: 0 16px 40px rgba(0,0,0,0.6) !important; }',
    ':is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) { border-radius: 14px !important; padding: 4px !important; font-family: var(--nh-sans) !important; }',
    ':is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) :is([role="menuitem"], li[role="option"]) { color: var(--nh-text-2) !important; font-family: var(--nh-sans) !important; border-radius: 9px !important; transition: background-color .12s, color .12s !important; }',
    ':is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) [role="menuitem"] { font-size: 0.78rem !important; padding: 7px 11px !important; }',
    ':is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) :is([role="menuitem"], li[role="option"]) * { color: inherit !important; }',
    // submenus (#46): level with their row and touching the menu. Our padding left a gap the mouse fell into
    '[role="menu"].border-black-200.shadow-lg div:has(> [role="menuitem"] + [role="menu"]) { position: relative !important; }',
    '[role="menu"].border-black-200.shadow-lg div > [role="menu"].border-black-200.shadow-lg { top: -5px !important; left: calc(100% + 4px) !important; right: auto !important; margin: 0 !important; }',
    '[role="menu"].border-black-200.shadow-lg div > [role="menu"].border-black-200.shadow-lg.rounded-s-md { left: auto !important; right: calc(100% + 4px) !important; }',
    '[role="menu"].border-black-200.shadow-lg div > [role="menu"].border-black-200.shadow-lg::before { content: ""; position: absolute; top: 0; bottom: 0; left: -7px; width: 7px; }',
    '[role="menu"].border-black-200.shadow-lg div > [role="menu"].border-black-200.shadow-lg.rounded-s-md::before { left: auto; right: -7px; }',
    '[role="menu"].border-black-200.shadow-lg div > [role="menu"].border-black-200.shadow-lg [role="menuitem"] p { text-align: start !important; }',
    // never on the icons: they are letters of ABS's own icon fonts
    ':is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) :is([role="menuitem"], li[role="option"]) :not(.abs-icons, .material-symbols) { font-family: inherit !important; }',
    ':is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) :is([role="menuitem"], li[role="option"]):is(:hover, .bg-dropdown-item-focused) { background-color: rgba(255,255,255,0.08) !important; color: var(--nh-text-1) !important; }',
    ':is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) li[role="option"].text-dropdown-item-selected { background-color: var(--nh-amber-tint) !important; color: var(--nh-amber) !important; }',

    /* ===== the cover size control (v2 ZOOM BUTTON FROSTED) ===== */
    ':root:is(.theme-dark,.theme-black) div.fixed.z-60 > div.rounded-full.border { background-color: rgba(var(--nh-bg-rgb), 0.4) !important; backdrop-filter: blur(24px) saturate(135%) !important; -webkit-backdrop-filter: blur(24px) saturate(135%) !important; border: 1px solid var(--nh-hairline-lit) !important; box-shadow: 0 10px 40px rgba(0,0,0,0.60) !important; color: var(--nh-text-1) !important; }',
    'div.fixed.z-60 > div.rounded-full.border :is(button, span.material-symbols) { color: var(--nh-text-2) !important; transition: color .2s; }',
    'div.fixed.z-60 > div.rounded-full.border :is(button, span.material-symbols):hover { color: var(--nh-amber) !important; }',

    /* ===== light: the same frosted surfaces, in the palette's light twin ===== */
    ':root.theme-light div.fixed.z-60 > div.rounded-full.border { background-color: rgba(var(--nh-bg-rgb), 0.78) !important; backdrop-filter: blur(20px) !important; -webkit-backdrop-filter: blur(20px) !important; border: 1px solid var(--nh-hairline-lit) !important; box-shadow: 0 6px 22px rgba(0,0,0,0.14) !important; }',
    ':root.theme-light :is(.border-black-200.shadow-lg, .border-dropdown-menu-border.shadow-lg) { background-color: var(--nh-raised) !important; border: 1px solid var(--nh-hairline-lit) !important; box-shadow: 0 14px 34px rgba(0,0,0,0.16) !important; }',
    ':root.theme-light .modal.modal-bg [cy-id="modal-panel"] { background-color: var(--nh-canvas) !important; }',
    ':root.theme-light ' + TB + ' { background-color: rgba(var(--nh-bg-rgb), 0.5) !important; backdrop-filter: blur(28px) saturate(150%) !important; -webkit-backdrop-filter: blur(28px) saturate(150%) !important; box-shadow: none !important; border-bottom: 1px solid var(--nh-hairline) !important; }',
    ':root.theme-light ' + SNAV + ' { background-color: var(--nh-rail) !important; border-right: 1px solid var(--nh-hairline) !important; box-shadow: none !important; }',
    ':root.theme-light header.box-shadow-appbar :is([cy-id="control-wrapper"], div.ms-auto > div:last-child > button) { background-color: rgba(255,255,255,0.6) !important; box-shadow: none !important; }',

    /* ===== popups (v2 MODALS): a darker veil, no grey band at the top, canvas panel ===== */
    ':root:is(.theme-dark,.theme-black) .modal.modal-bg { background-color: rgba(14,11,7,0.6) !important; }',
    '.modal.modal-bg > div.pointer-events-none[class*="bg-linear-to-t"] { display: none !important; }',
    // light mode: the title and the X are white in ABS, on a dark strip we don't draw
    ':root.theme-light .modal.modal-bg > .absolute.top-0 .text-white, :root.theme-light .modal.modal-bg > [cy-id="modal-close-button"] { color: var(--nh-text-1) !important; }',
    ':root:is(.theme-dark,.theme-black) .modal.modal-bg [cy-id="modal-panel"] { background-color: var(--nh-canvas) !important; }',
    'button[role="checkbox"] { border-color: var(--nh-hairline) !important; }',

    /* ===== tables on ABS's pages (v2 core.js #app-content table) ===== */
    P + ' table { width: 100% !important; border-collapse: collapse !important; }',
    P + ' table th { text-transform: uppercase !important; font-size: 0.72rem !important; letter-spacing: 0.08em !important; color: var(--nh-muted-2) !important; border-bottom: 1px solid var(--nh-hairline) !important; padding: 12px 10px !important; background: transparent !important; text-align: left !important; font-weight: 600 !important; }',
    P + ' table td { padding: 12px 10px !important; border-bottom: 1px solid rgba(255,255,255,0.04) !important; color: var(--nh-text-2) !important; background: transparent !important; }',
    P + ' table tr { background: transparent !important; }',
    P + ' table tr:hover td { background: rgba(255,255,255,0.04) !important; }',

    /* the player and the room it takes at the bottom: theme3/player.js */

    /* ===== book page (v2 book-details.js) ===== */
    // cinematic width
    P + ' div.max-w-6xl:has(> div.md\\:flex-row > div > [cy-id="mediaCard"]) { max-width: min(96%, 1600px) !important; }',
    // left column: cover, then the details (ours), dates and the report link
    COVER + ' { display: flex !important; flex-direction: column !important; align-self: flex-start !important; justify-content: flex-start !important; align-items: stretch !important; }',
    '@media (min-width: 1024px) {',
    ROW + ' { column-gap: calc(5vw + 40px) !important; }',
    COVER + ' { min-width: min(420px, 35vw) !important; width: min(420px, 35vw) !important; max-width: none !important; margin: 0 !important; }',
    COVER + ' .nh-metadata-container { width: 100% !important; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)) !important; margin-top: 24px !important; padding-top: 24px !important; row-gap: 16px !important; }',
    '}',
    // ABS 2 stacked the page below lg; ABS 3 already goes side by side from md
    '@media (max-width: 1023px) {',
    ROW + ' { flex-direction: column !important; }',
    COVER + ' { width: 100% !important; max-width: 320px !important; margin: 0 auto !important; }',
    '}',
    // the cover
    CARD + ' { width: 100% !important; max-width: 100% !important; height: auto !important; border-radius: 20px !important; box-shadow: 0 30px 60px rgba(0,0,0,0.6) !important; cursor: zoom-in !important; overflow: hidden !important; }',
    CARD + ' :is(.box-shadow-book, .rounded-sm, .rounded-xs) { border-radius: 20px !important; }',
    CARD + ' img { border-radius: 20px !important; object-fit: cover !important; height: 100% !important; width: 100% !important; }',
    // the 800px copy we lay over ABS's 400px one (features.js), same box
    CARD + ' img.nh-hd-cover { position: absolute !important; inset: 0 !important; z-index: 11 !important; }',
    // native overlays: the progress stub (the finished badge replaces it) and the hover layer
    CARD + ' [cy-id="progressBar"], ' + CARD + ' .bg-black\\/40 { display: none !important; }',
    // ABS's own details block: ours (#nh-meta) shows the same rows in v2's grid
    ROW + ':has(#nh-meta) > div.flex-1 > div.mt-6.flex-col:has(> div.flex > div.w-32) { display: none !important; }',
    // title block
    RIGHT + ' h1 { font-size: clamp(1.4rem, 6vw, 2.75rem) !important; font-weight: 500 !important; line-height: 1.1 !important; letter-spacing: -0.01em !important; margin-bottom: 6px !important; color: #ffffff !important; }',
    // v2's rhythm: title, 8px, series and author lines 28px high and 2px apart, then the buttons
    RIGHT + ' > div.flex-col.gap-1 { gap: 2px !important; }',
    RIGHT + ' > div.flex-col.gap-1 > div:is(:has(> a[href*="/series/"]), :has(a[href*="/authors/"])), ' + RIGHT + ' > div.flex-col.gap-1 > div :is(a, span) { line-height: 28px !important; }',
    RIGHT + ' > div.flex-col.gap-1 > h2 { font-size: 1.5rem !important; color: #d8cfc2 !important; margin-bottom: 12px !important; font-family: var(--nh-sans, system-ui, sans-serif) !important; }',
    RIGHT + ' > div.flex-col.gap-1 > div:has(> a[href*="/series/"]) :is(a, span) { font-size: 1.125rem !important; color: #d8cfc2 !important; }',
    RIGHT + ' > div.flex-col.gap-1 > div:has(a[href*="/authors/"]) :is(span) { font-size: 1.25rem !important; color: #9a9085 !important; }',
    RIGHT + ' > div.flex-col.gap-1 > div:has(a[href*="/authors/"]) a { color: #f4eee2 !important; }',
    // ABS's progress box: our thin line (#nh-custom-progress) stands in for it
    RIGHT + ' > div[role="region"].max-w-max { display: none !important; }',
    // its colours are v2's, written for dark pages (ABS 2 had no light theme)
    ":root.theme-light #nh-custom-progress > div:first-child { background: rgba(0,0,0,0.1) !important; }",
    ":root.theme-light #nh-custom-progress span[style*='d8cfc2'] { color: var(--tc-foreground) !important; }",
    ":root.theme-light #nh-custom-progress > div:nth-child(2) { color: var(--tc-foreground-muted) !important; }",
    // action buttons
    BTNS + ':has(+ #nh-ratings) { margin-bottom: 18px !important; }',
    '#nh-ratings + div.mt-6:has(> .default-style) { margin-top: 40px !important; }',
    BTNS + ' { gap: 12px !important; padding-top: 0 !important; margin-top: 26px !important; margin-bottom: 48px; display: flex !important; align-items: center !important; flex-wrap: wrap !important; }',
    BTNS + ' > *, ' + BTNS + ' > * > *, ' + BTNS + ' button, ' + BTNS + ' a { margin: 0 !important; }',
    BTNS + ' > .nh-bs-row { display: contents !important; }',
    BTNS + ' > [cy-id="wrapper"] { width: 48px !important; height: 48px !important; display: flex !important; align-items: center !important; justify-content: center !important; }',
    BTNS + ' :is(button.btn.w-9, a.btn.w-9, [cy-id="wrapper"] > button) { background-color: transparent !important; border: 1px solid rgba(255,255,255,0.15) !important; border-radius: 12px !important; width: 48px !important; height: 48px !important; display: flex !important; align-items: center !important; justify-content: center !important; }',
    BTNS + ' :is(button.btn.w-9, a.btn.w-9, [cy-id="wrapper"] > button):hover { background-color: rgba(255,255,255,0.06) !important; border-color: rgba(255,255,255,0.3) !important; }',
    BTNS + ' :is(button.btn.w-9, [cy-id="wrapper"] > button) :is(span, svg) { font-size: 1.4rem !important; color: #d8cfc2 !important; }',
    BTNS + ' > button:is(.bg-success, .bg-info) { background-color: var(--nh-amber) !important; color: var(--nh-amber-ink, #14110d) !important; border: none !important; border-radius: 12px !important; padding: 0 32px !important; height: 48px !important; font-size: 1.1rem !important; font-weight: 600 !important; box-shadow: 0 8px 20px var(--nh-amber-shadow) !important; transition: transform 0.2s, box-shadow 0.2s; }',
    BTNS + ' > button:is(.bg-success, .bg-info):hover { transform: translateY(-1px) !important; box-shadow: 0 10px 24px var(--nh-amber-shadow) !important; }',
    BTNS + ' > button:is(.bg-success, .bg-info) span { color: var(--nh-amber-ink, #14110d) !important; font-size: 1.6rem !important; margin-right: 8px !important; margin-left: -4px !important; padding: 0 !important; }',
    // description: the whole text, no "Read more"
    DESC + ' > .default-style { font-size: 1.15rem !important; line-height: 1.55 !important; color: #d8cfc2 !important; max-width: 95% !important; display: block !important; -webkit-line-clamp: unset !important; max-height: none !important; overflow: visible !important; }',
    DESC + ' > button { display: none !important; }',
    DESC + ' > .default-style :is(p, div) { margin: 0 0 0.62em !important; }',
    DESC + ' > .default-style > :is(p, div):last-child { margin-bottom: 0 !important; }',
    // Chapters / Audio Tracks / Ebook Files / Library Files
    RIGHT + ' > div.mt-6.flex.flex-col.gap-4 { gap: 8px !important; }',
    HEAD + ' { background-color: transparent !important; border-bottom: 1px solid rgba(255,255,255,0.08) !important; padding: 24px 0 !important; }',
    HEAD + ' p { font-family: var(--nh-serif), "Spectral", serif !important; font-size: 1.25rem !important; color: #f4eee2 !important; font-weight: 500 !important; }',
    HEAD + ' [role="status"] { background-color: rgba(255,255,255,0.08) !important; color: #d8cfc2 !important; border-radius: 20px !important; font-size: 0.9rem !important; padding: 4px 12px !important; height: auto !important; min-width: 0 !important; }',
    HEAD + ' [role="status"] span { font-family: system-ui, sans-serif !important; font-size: 0.9rem !important; }',
    // an open three dots menu lies over the ratings row and the sections below it
    BTNS + ':has([role="menu"]) { position: relative; z-index: 70 !important; }',
    // ABS keeps the first row marked for the keyboard: with the mouse in the menu only the row under it lights up
    '[role="menu"]:hover [role="menuitem"]:not(:hover, [aria-expanded="true"]) { background-color: transparent !important; }',
    HEAD + ' .btn.btn-sm { background-color: rgba(255,255,255,0.05) !important; border: 1px solid rgba(255,255,255,0.12) !important; color: #d8cfc2 !important; box-shadow: none !important; border-radius: 8px !important; transition: background-color 0.2s, color 0.2s !important; }',
    HEAD + ' .btn.btn-sm:hover { background-color: rgba(255,255,255,0.12) !important; color: #ffffff !important; }',
    // the tables: a softly recessed rounded panel
    SECT + ' div[role="region"] div.rounded-md.border:has(> table) { background: rgba(0,0,0,0.2) !important; border: none !important; border-radius: 18px !important; margin-top: 16px !important; }',
    TABLE + ' { border-collapse: separate !important; border-spacing: 0 !important; }',
    TABLE + ' :is(thead, tbody, tr) { background-color: transparent !important; }',
    TABLE + ' th { text-transform: uppercase !important; font-size: 0.75rem !important; letter-spacing: 0.1em !important; color: #8a8075 !important; border-bottom: 1px solid rgba(255,255,255,0.08) !important; padding: 16px 12px !important; background-color: transparent !important; font-weight: 600 !important; }',
    TABLE + ' td { padding: 16px 12px !important; border-bottom: 1px solid rgba(255,255,255,0.03) !important; color: #d8cfc2 !important; background-color: transparent !important; font-size: 0.95rem !important; }',
    TABLE + ' tr { border: 0 !important; }',
    TABLE + ' tr:last-child td { border-bottom: none !important; }',
    TABLE + ' tr:hover td { background-color: rgba(255,255,255,0.04) !important; }',
    TABLE + ' .font-mono { font-family: ui-monospace, "SFMono-Regular", Menlo, monospace !important; font-size: 0.9rem !important; color: #9a9085 !important; }',
    TABLE + ' > thead > tr:first-child > :first-child { border-top-left-radius: 18px !important; }',
    TABLE + ' > thead > tr:first-child > :last-child { border-top-right-radius: 18px !important; }',
    TABLE + ' > tbody > tr:last-child > :first-child { border-bottom-left-radius: 18px !important; }',
    TABLE + ' > tbody > tr:last-child > :last-child { border-bottom-right-radius: 18px !important; }',
    // phones (v2 book-details.js MOBILE)
    '@media (max-width: 640px) {',
    COVER + ' { width: 100% !important; max-width: 100% !important; margin: 0 0 16px !important; align-self: stretch !important; }',
    RIGHT + ' > div.flex-col.gap-1 > h2 { font-size: 0.95rem !important; margin-bottom: 6px !important; }',
    RIGHT + ' > div.flex-col.gap-1 > div:has(> a[href*="/series/"]) :is(a, span) { font-size: 0.95rem !important; line-height: 24px !important; }',
    RIGHT + ' > div.flex-col.gap-1 > div:has(a[href*="/authors/"]) :is(span) { font-size: 0.8rem !important; }',
    RIGHT + ' > div.flex-col.gap-1 > div:has(a[href*="/authors/"]), ' + RIGHT + ' > div.flex-col.gap-1 > div:has(a[href*="/authors/"]) :is(a, span) { line-height: 20px !important; }',
    DESC + ' > .default-style { font-size: 0.85rem !important; line-height: 1.5 !important; max-width: 100% !important; }',
    BTNS + ' > button:is(.bg-success, .bg-info) { padding: 0 18px !important; height: 40px !important; font-size: 0.9rem !important; }',
    BTNS + ' :is(button.btn.w-9, a.btn.w-9, [cy-id="wrapper"] > button), ' + BTNS + ' > [cy-id="wrapper"] { width: 40px !important; height: 40px !important; }',
    HEAD + ' p { font-size: 1.05rem !important; }',
    HEAD + ' [role="status"] { font-size: 0.78rem !important; padding: 3px 9px !important; }',
    TABLE + ' th { font-size: 0.65rem !important; padding: 10px 8px !important; }',
    TABLE + ' td { font-size: 0.82rem !important; padding: 10px 8px !important; }',
    '}',
    // cover picker in the edit window: ABS shows 80px thumbnails in a short strip of its
    // own. Ours use the whole width, and the window itself scrolls.
    FOUND + ', ' + LOCAL + ' { display: grid !important; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)) !important; gap: 14px !important; align-items: start !important; max-height: none !important; overflow: visible !important; }',
    LOCAL + ' { padding: 4px 0 14px !important; }',
    FOUND + ' > p { grid-column: 1 / -1; text-align: center; }',
    PICK + ' { min-width: 0; border-radius: 12px; padding: 3px; }',
    LOCAL + ' > div > .bg-primary { width: 100% !important; height: auto !important; background: none !important; }',
    PICK + ' .relative.rounded-xs { width: 100% !important; min-width: 0 !important; max-width: none !important; height: auto !important; }',
    PICK + ' .relative.rounded-xs > .overflow-hidden { height: auto !important; aspect-ratio: 1; border-radius: 8px; }',
    // libraries set to tall covers (1.6)
    FOUND + ' .relative.rounded-xs > .overflow-hidden[style*="128px"], ' + LOCAL + ' .relative.rounded-xs[style*="width: 60px"] > .overflow-hidden { aspect-ratio: 1 / 1.6; }',
    PICK + ' .relative.rounded-xs > p { position: static !important; margin-top: 6px !important; }',

    /* ===== buttons: one family, in the font of the name in the top bar ===== */
    // the main ones (Continue / Play): one flat colour, a hairline and a small shadow lift it
    MAIN + ' { font-family: var(--nh-serif) !important; font-weight: 500 !important; letter-spacing: -0.005em !important; line-height: 1 !important; gap: 10px !important; color: var(--nh3-btn-ink, var(--nh-amber-ink, #14110d)) !important; background-color: var(--nh3-btn, var(--nh-amber)) !important; background-image: none !important; border: 0 !important; border-radius: 999px !important; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12), 0 1px 2px rgba(0,0,0,0.16), 0 4px 12px -4px rgba(0,0,0,0.28) !important; transition: transform .18s ease, box-shadow .18s ease, filter .18s ease !important; }',
    MAIN + ':hover { transform: translateY(-1px) !important; filter: brightness(1.05); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.18), 0 2px 4px rgba(0,0,0,0.16), 0 8px 18px -6px rgba(0,0,0,0.32) !important; }',
    MAIN + ':active { transform: none !important; filter: brightness(0.97); }',
    MAIN + '::before { display: none !important; }',
    MAIN + ' .material-symbols { color: inherit !important; font-size: 1.35em !important; line-height: 1 !important; margin: 0 0 0 -4px !important; padding: 0 !important; }',
    // a second one next to it (Read) steps back: outline instead of a twin
    SIDE + ' { color: var(--nh-text-1, #f4eee2) !important; background-color: var(--nh-amber-tint) !important; background-image: none !important; box-shadow: inset 0 0 0 1px rgba(var(--nh-amber-rgb), 0.6) !important; }',
    SIDE + ':hover { filter: none; background-color: rgba(var(--nh-amber-rgb), 0.24) !important; box-shadow: inset 0 0 0 1px var(--nh-amber) !important; }',
    ':root.theme-light :is(' + SIDE + ') { background-color: rgba(255,255,255,0.45) !important; }',
    ':root.theme-light :is(' + SIDE + '):hover { background-color: rgba(255,255,255,0.75) !important; }',
    '.nh-hero-banner div:has(> .nh-hero-play, > .nh-hero-read) { gap: 14px !important; }',
    '.nh-hero-banner div:has(> .nh-hero-play, > .nh-hero-read) > div:last-child { margin-inline-start: 14px; }',
    '.nh-hero-banner :is(.nh-hero-play, .nh-hero-read) { height: 50px; padding: 0 28px !important; font-size: 1.1rem !important; white-space: nowrap; }',
    BTNS + ' > button:is(.bg-success, .bg-info) { padding: 0 26px !important; font-size: 1.05rem !important; }',
    // the square ones beside Play turn round with it
    BTNS + ' :is(button.btn.w-9, a.btn.w-9, [cy-id="wrapper"] > button) { border-radius: 50% !important; }',
    // who's reading it: one face makes a circle, more of them a pill as tall as the rest. The
    // row's "no margins" rule above also reached the faces, so their overlap needs !important.
    BTNS + ' button.nh-rd-btn { width: auto !important; min-width: 48px !important; height: 48px !important; padding: 0 9px !important; border-radius: 999px !important; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1); transition: border-color 0.15s, background-color 0.15s; }',
    BTNS + ' button.nh-rd-btn:hover { background-color: rgba(255,255,255,0.06) !important; border-color: rgba(255,255,255,0.3) !important; }',
    BTNS + ' .nh-rd-fp-av { box-sizing: border-box; width: 28px; height: 28px; font-size: 0.8rem; }',
    BTNS + ' .nh-rd-fp-av + .nh-rd-fp-av { margin-inline-start: -8px !important; }',
    BTNS + ' .nh-rd-fp-more { font-size: 0.74rem; z-index: 2; }',
    '@media (max-width: 640px) { ' + BTNS + ' button.nh-rd-btn { min-width: 44px !important; height: 44px !important; padding: 0 8px !important; } ' + BTNS + ' .nh-rd-fp-av { width: 26px; height: 26px; } }',
    // every other button with words on it (Save, Create Backup, ours)
    TEXTBTN + ' { font-family: var(--nh-serif) !important; font-weight: 500 !important; letter-spacing: -0.005em; border-radius: 999px !important; }',
    '.btn.bg-primary.text-button-foreground:not(.w-9) { border-color: var(--nh-hairline-lit) !important; box-shadow: 0 1px 2px rgba(0,0,0,0.12) !important; }',
    '.btn.bg-primary.text-button-foreground:not(.w-9)::before { border-radius: inherit !important; }',
    '.btn.bg-primary.text-button-foreground:not(.w-9):hover { border-color: var(--nh-amber) !important; }',
    '@media (max-width: 640px) {',
    '.nh-hero-banner :is(.nh-hero-play, .nh-hero-read) { height: 44px; padding: 0 18px !important; font-size: 0.98rem !important; }',
    '.nh-hero-banner div:has(> .nh-hero-play, > .nh-hero-read) { gap: 10px !important; }',
    '.nh-hero-banner div:has(> .nh-hero-play, > .nh-hero-read) > div:last-child { margin-inline-start: 0; }',
    BTNS + ' > button:is(.bg-success, .bg-info) { padding: 0 18px !important; font-size: 0.92rem !important; }',
    '}',

    /* ===== icons on a cover: always white, the mouse only makes them bigger ===== */
    '[class*="yellow-300"]:is(.box-shadow-book *, [cy-id$="ard"] *):hover { --color-yellow-300: #fff; }',

    /* ===== stats ===== */
    // the ranking sits on the page like the numbers above it, not on a coloured panel
    '#nh-libstats > #nh-scoreboard { background: transparent !important; border: 0 !important; box-shadow: none !important; padding: 0 !important; }',
    '.nh-ys-thumb { background-color: rgba(128,128,128,0.16) !important; }',
    'a.nh3-book-a { color: inherit; text-decoration: none; cursor: pointer; }',
    'a.nh-ys-name.nh3-book-a:hover { color: var(--nh-amber-text) !important; }',
    'a.nh-ys-row.nh3-book-a:hover .nh-ys-name { color: var(--nh-amber-text) !important; }',
    'a.nh3-book-a:focus-visible { outline: 2px solid var(--nh-amber); outline-offset: 2px; border-radius: 6px; }',

    /* ===== collection tiles: flat, one colour, no gloss, shadow or ghost icon ===== */
    '.nh-cl-emblem:not(.nh-cl-new *) { background-color: transparent !important; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.07) !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; transition: filter .15s ease; }',
    ':root.theme-light .nh-cl-emblem:not(.nh-cl-new *) { box-shadow: inset 0 0 0 1px rgba(0,0,0,0.06) !important; }',
    '.nh-cl-emblem .nh-cl-wm { display: none !important; }',
    '.nh-cl-emblem .nh-cl-ico { text-shadow: none !important; }',
    '.nh-cl-card:hover .nh-cl-emblem { filter: brightness(1.12) !important; }',
    ':root.theme-light .nh-cl-card:hover .nh-cl-emblem { filter: brightness(0.95) !important; }',

    // the labels on a slide: their blur pulled in a thin line of colour from the slide next door
    '.nh-hero-tags > span { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }',

    /* ===== a popup is open: its veil blurs the page, so nothing under it may blur too.
       Stacked backdrop blurs make the browser flicker between blurred and clear. ===== */
    POPUP + ' :is(#nh3-x, header.box-shadow-appbar, .page-bg-gradient > [cy-id="library-toolbar"], .player-shell:not(.fullscreen), div.fixed.z-60 > div.rounded-full.border, [cy-id="seriesLengthMarker"], .nh-rs-count) { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }',
    // and the drifting background holds still, it made the veil redraw all the time
    POPUP + ' .nh-bg-layer { animation-play-state: paused !important; }',
    // the popup's own full page blur redraws the whole page, bars included, every time something behind it moves
    '.modal.modal-bg, #nh-settings-modal, .nh3-modal-back, #nh-imp-modal, .nh-rt-modal-bg { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }',
    POPUP + ' .page-bg-gradient .animate-pulse:not([role="dialog"] *) { animation: none !important; }',
    POPUP + ' :is(#nh3-x, header.box-shadow-appbar, .player-shell:not(.fullscreen), div.fixed.z-60 > div.rounded-full.border) { background-color: rgba(var(--nh-bg-rgb), 0.96) !important; }',
    POPUP + ' ' + NOTHOME + ':not(:has(> .nh-series-cols)) > :is(#nh3-x, [cy-id="library-toolbar"]) { background-color: rgba(var(--nh-bg-rgb), 0.96) !important; }',

    // on a phone the window's title and its X lie across the whole bar
    ':root.theme-light ' + MAIN + ' { box-shadow: inset 0 0 0 1px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.12), 0 4px 10px -4px rgba(0,0,0,0.2) !important; }',
    '@media (max-width: 767.98px) { html:has(.modal.modal-bg) header.box-shadow-appbar > * { visibility: hidden !important; } }',

    /* ===== our own tiles follow the cover size buttons ===== */
    '@media (min-width: 640px) { #nh-cols-grid { grid-template-columns: repeat(auto-fill, calc(212px * var(--nh3-zoom, 1))) !important; justify-content: start; gap: calc(42px * min(1, var(--nh3-zoom, 1))) 32px !important; } #nh-cols-grid .nh-cl-emblem .nh-cl-ico { font-size: calc(3.1rem * var(--nh3-zoom, 1)) !important; } #nh-cols-grid .nh-cl-name { font-size: clamp(0.85rem, calc(1.06rem * var(--nh3-zoom, 1)), 1.06rem); }',
    // the books of one collection: our grid, so the size control has to be passed on
    P + ' #nh-col-grid { grid-template-columns: repeat(auto-fill, minmax(max(92px, calc(118px * var(--nh3-zoom, 1))), 1fr)); } }',
    '@media (min-width: 1600px) { ' + P + ' #nh-col-grid { grid-template-columns: repeat(auto-fill, minmax(max(92px, calc(148px * var(--nh3-zoom, 1))), 1fr)); } }',

    /* ===== search across libraries: our box in the place of ABS's ===== */
    '.nh-gs-host > :not(.nh-gs-box) { display: none !important; }',
    '.nh-gs-box { position: relative; width: 100%; }',
    '.nh-gs-x { position: absolute; top: 0; inset-inline-end: 0; height: 100%; display: flex; align-items: center; padding: 0 8px; background: none; border: 0; color: var(--nh-muted-2, #9a9085); pointer-events: none; }',
    '.nh-gs-x .material-symbols { font-size: 1.125rem; }',
    '.nh-gs-x .nh-gs-i2, .nh-gs-x.nh-on .nh-gs-i1 { display: none; }',
    '.nh-gs-x.nh-on { pointer-events: auto; cursor: pointer; }',
    '.nh-gs-x.nh-on .nh-gs-i2 { display: inline; }',
    '#nh-gs-panel { inset-inline-start: 0; }',
    'body > #nh-gs-panel { z-index: 60; inset-inline: 10px; }',

    /* ===== Match tab: search running, with a way out ===== */
    'div:has(> .nh3-mt-wait) > p { display: none !important; }',
    '.nh3-mt-wait { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 28px 12px; text-align: center; }',
    '.nh3-mt-spin { width: 38px; height: 38px; border-radius: 50%; border: 3px solid var(--nh-amber-tint); border-top-color: var(--nh-amber); animation: nh3-mt-turn 0.9s linear infinite; }',
    '@keyframes nh3-mt-turn { to { transform: rotate(360deg); } }',
    '.nh3-mt-txt { font-size: 16px; font-weight: 600; }',
    '.nh3-mt-sec { font-size: 13px; opacity: 0.7; font-variant-numeric: tabular-nums; }',
    '.nh3-mt-stop { margin-top: 8px; min-width: 110px; justify-content: center; }',
    // the window writes its title where the logo is
    'html:has(.modal.modal-bg) header.box-shadow-appbar a:is(:has(> img), :has(> h1), :has(> svg)) { visibility: hidden !important; }',
    '.nh3-mt-stopped > .flex-1.items-center.justify-center:not(:has(.nh3-mt-wait)) > p { font-size: 0; text-align: center; padding: 28px 12px; }',
    '.nh3-mt-stopped > .flex-1.items-center.justify-center:not(:has(.nh3-mt-wait)) > p::after { content: var(--nh3-mt-msg); font-size: 15px; }',

    /* ===== shadows: room to fade out instead of a sharp cut ===== */
    // sideways strips clip at their own box: make it bigger and pull the layout back by the same amount
    STRIP + ' { padding-bottom: calc(0.75em + 30px) !important; margin-bottom: -30px !important; }',
    AUTH + ' ' + STRIP + ' { padding-inline: 32px !important; margin-inline: -24px !important; scroll-padding-inline: 32px; }',
    // the carousel's window clips its slides, so the window itself carries the shadow
    '#nh-hero-viewport { box-shadow: 0 20px 50px rgba(0,0,0,0.5); }',
    ':root.theme-light #nh-hero-viewport { box-shadow: 0 14px 34px rgba(60,48,32,0.16); }',
    ':root:is(.theme-dark,.theme-black) .nh-hero-banner { box-shadow: none !important; }',
    // the little covers on a narrator card: the card's own edge cuts the fan, not a box inside it
    '.nh-nr-card { overflow: hidden; }',

    /* ===== the page scrolls under the top bar and the toolbar, like ABS 2 =====
       ABS 3 starts the scroller below them, so their blur had nothing to show. The page
       column now begins at the top of the window and the scroller has the bars' height as
       padding. --nh3-tb: toolbar height, --nh3-pull: how far the scroller moves up. */
    '.page-wrapper:has(> ' + P + ' > .overflow-y-auto) { overflow: visible !important; }', // not UP: a :has inside a :has is dropped
    UP + ' { --nh3-tb: 0px; --nh3-pull: 0px; }',
    '.page-wrapper > ' + UP + ' { margin-top: -4rem !important; }',
    '.page-wrapper' + UP + ' { margin-top: -4rem !important; height: calc(100dvh - var(--media-player-height, 0px)) !important; }',
    'html:has(.player-shell:not(.fullscreen)) .page-wrapper' + UP + ' { height: 100dvh !important; }',
    UP + ':has(> ' + TB + ' :is(button, a, input, p, [role])) { --nh3-tb: 50px; --nh3-pull: calc(4rem + 50px); }',
    HOME + ':has(> .overflow-y-auto) { --nh3-tb: 0px; --nh3-pull: 4rem; }',
    HOME + ':not(:has(> ' + TB + ' :is(button, a, input, p, [role]))) { --nh3-pull: 0px; }',
    UP + ':has(#nh-col-grid) { --nh3-tb: 0px; --nh3-pull: 0px; }',
    UP + ' > ' + TB + ' { margin-top: 4rem !important; }',
    ':is(#nh3-x, ' + UP + ') > .overflow-y-auto:not(.h-dvh) { height: 100% !important; margin-top: calc(-1 * var(--nh3-pull)) !important; padding-top: calc(4rem + var(--nh3-tb)) !important; scroll-padding-top: calc(4rem + var(--nh3-tb)); isolation: isolate; }',
    // the library grids scroll in a box of their own inside it
    '@media (min-width: 1024px) { ' + INNER + ' { margin-top: calc(-4rem - var(--nh3-tb)) !important; height: calc(100% + 4rem + var(--nh3-tb)) !important; } ' + INNER + ' > .overflow-y-auto { padding-top: calc(6rem + var(--nh3-tb)) !important; scroll-padding-top: calc(4rem + var(--nh3-tb)); } }',
    '@media (max-width: 1023.98px) { ' + INNER + ':not(.nh-series-cols > *) { margin-top: calc(-4rem - var(--nh3-tb)) !important; height: calc(100% + 4rem + var(--nh3-tb)) !important; } ' + INNER + ':not(.nh-series-cols > *) > .overflow-y-auto { padding-top: calc(6rem + var(--nh3-tb)) !important; scroll-padding-top: calc(4rem + var(--nh3-tb)); } }',

    /* ===== login: the card in the middle, one main button ===== */
    LOGIN + ' { border-radius: 20px !important; padding: 26px 24px 24px !important; border-color: var(--nh-hairline-lit) !important; box-shadow: 0 24px 60px rgba(0,0,0,0.38) !important; }',
    ':root.theme-light :is(' + LOGIN + ') { box-shadow: 0 18px 44px rgba(60,48,32,0.16) !important; }',
    LOGIN + ' form .flex.justify-end > .btn { width: 100% !important; height: 46px !important; justify-content: center !important; margin-top: 6px !important; background-color: var(--nh-amber) !important; border-color: transparent !important; color: var(--nh-amber-ink, #14110d) !important; font-size: 1.02rem !important; }',
    LOGIN + ' form [cy-id="control-wrapper"] { height: 46px !important; border-radius: 12px !important; }',
    LOGIN + ' form input { font-size: 1rem !important; }',
    P + ':has(> .h-dvh) > div.absolute.h-16 > p { font-family: var(--nh-serif) !important; }',
    '@media (max-width: 640px) {',
    P + ' > .h-dvh > div.min-h-full { padding-inline: 16px; }',
    '}',
    // on a phone the logo and the name stand above the card, where there is room for them
    '@media (max-width: 640px) and (min-height: 700px) {',
    P + ':has(> .h-dvh) > div.absolute.h-16 { height: auto !important; top: max(9dvh, env(safe-area-inset-top)) !important; flex-direction: column !important; justify-content: center !important; gap: 12px; pointer-events: none; }',
    P + ':has(> .h-dvh) > div.absolute.h-16 > img { width: 68px !important; height: 68px !important; margin: 0 !important; }',
    P + ':has(> .h-dvh) > div.absolute.h-16 > p { display: block !important; font-size: 1.5rem !important; }',
    P + ' > .h-dvh > div.min-h-full { padding-top: 9dvh; }',
    '}',

    /* ===== phones, second round: grids that use the width, one side gutter, thumb friendly buttons ===== */
    // the closed menu's shadow lay along the left edge of every page
    '.box-shadow-side.fixed.z-70.-translate-x-full:not(#_) { box-shadow: none !important; }',
    'header.box-shadow-appbar .material-symbols.text-xl { font-family: var(--nh-icons, "Material Symbols Rounded"), "Material Symbols Outlined" !important; }',
    '@media (max-width: 639.98px) {',
    // two covers side by side (three when they are tall), whatever the phone's width
    ':root { --nh-ph-2: calc((100vw - 2 * var(--nh-gutter) - 10px) / 2); --nh-ph-3: calc((100vw - 2 * var(--nh-gutter) - 20px) / 3); }',
    GRID + ':is([cy-id="MediaCard"], [cy-id="mediaCard"], [cy-id="playlistCard"], [cy-id="playlistCardSkeleton"]) { --nh-ph: var(--nh-ph-2); min-width: var(--nh-ph) !important; max-width: var(--nh-ph) !important; }',
    GRID + ':is([cy-id="MediaCard"], [cy-id="mediaCard"], [cy-id="playlistCard"], [cy-id="playlistCardSkeleton"]) > .box-shadow-book:first-child { height: auto !important; aspect-ratio: 1; }',
    'html.nh-covers-std ' + GRID + ':is([cy-id="MediaCard"], [cy-id="mediaCard"]) { --nh-ph: var(--nh-ph-3); }',
    'html.nh-covers-std ' + GRID + ':is([cy-id="MediaCard"], [cy-id="mediaCard"]) > .box-shadow-book:first-child { aspect-ratio: 1 / 1.6; }',
    GRID + ':is([cy-id="authorCard"], [cy-id="authorCardSkeleton"]) { min-width: var(--nh-ph-3) !important; max-width: var(--nh-ph-3) !important; }',
    GRID + ':is([cy-id="authorCard"], [cy-id="authorCardSkeleton"]) > .box-shadow-book:first-child { height: auto !important; aspect-ratio: 4 / 5; }',
    'html:not(.nh-stock-series) ' + GRID + ':is(' + SC + ', ' + SK + ') { --nh-series-w: var(--nh-ph-2) !important; --nh-series-cover: calc(var(--nh-series-w) * 0.857) !important; --nh-series-off1: calc(var(--nh-series-w) * 0.061) !important; --nh-series-off2: calc(var(--nh-series-w) * 0.122) !important; }',
    '}',
    '@media (min-width: 480px) and (max-width: 639.98px) {',
    ':root { --nh-gutter: 22px; --nh-ph-2: calc((100vw - 84px) / 3); --nh-ph-3: calc((100vw - 104px) / 4); }',
    '}',
    '@media (max-width: 640px) {',
    // home: rows start at the same gutter as every other page (ABS put them 33px in)
    HOME + ' .pb-20 .safe-ps-10e { padding-inline: calc(var(--safe-start, 0px) + var(--nh-gutter)) calc(var(--safe-end, 0px) + 8px) !important; }',
    HOME + ' .pb-20 .safe-ps-8e { padding-inline: calc(var(--safe-start, 0px) + var(--nh-gutter) - 0.5em) calc(var(--safe-end, 0px) + var(--nh-gutter) - 0.5em) !important; scroll-padding-inline: var(--nh-gutter); }',
    // the welcome line, the goal ring and ABS's menu button share one row
    HOME + ' #nh-hero-container > div:has(> #nh-goal) { padding-inline: 0 34px !important; align-items: center !important; }',
    HOME + ' #nh-goal { margin-inline-end: 0 !important; }',
    HOME + ' > ' + TB + ' > div { padding-inline: 16px 7px !important; transform: translateY(16px); }',
    HOME + ':has(#nh-hero-container #nh-goal) > ' + TB + ' > div { transform: translateY(26px); }',
    '}',
    // it scrolls away with the page instead of lying on the covers
    '@supports (animation-timeline: scroll()) { @media (max-width: 640px) {',
    '@keyframes nh3-dots-away { to { opacity: 0; top: -90px; visibility: hidden; } }',
    HOME + ' { timeline-scope: --nh3-home; }',
    HOME + ' > .overflow-y-auto { scroll-timeline: --nh3-home y; }',
    HOME + ' > ' + TB + ' > div { position: relative; top: 0; animation: nh3-dots-away linear both; animation-timeline: --nh3-home; animation-range: 0px 90px; }',
    '} }',
    // a finger swipes the rows, the little arrows only take room there
    '@media (max-width: 640px) and (pointer: coarse) {',
    HOME + ' .pb-20 .safe-ps-10e > div:has(> button[aria-label]), .nh-sa-btns { display: none !important; }',
    '}',
    // without the welcome line the menu button sits beside the first row's arrows, not on them
    HOME + ':has(> ' + TB + ' button) > div > div.w-full > div.pb-20 > div:first-child > div:first-child { padding-inline-end: 60px !important; }',

    // series page: a small cover beside the name instead of a screenful of cover
    '@media (max-width: 640px), (max-height: 600px) and (max-width: 1023.98px) {',
    P + ' #nh-series-header:has(> .nh-sh-cover.nh-on) { display: grid !important; grid-template-columns: min(36vw, 46dvh) minmax(0, 1fr); grid-template-rows: auto auto auto auto auto 1fr; column-gap: 18px; align-items: start; }',
    P + ' #nh-series-header:has(> .nh-sh-cover.nh-on) > :not(.nh-sh-cover) { grid-column: 2; }',
    P + ' #nh-series-header > .nh-sh-cover.nh-on { grid-column: 1; grid-row: 1 / 7; width: 100% !important; max-width: none !important; margin: 0 0 14px !important; }',
    P + ' #nh-series-header:has(> .nh-sh-cover.nh-on) > :is(.nh-sh-desc, .nh-sh-more) { grid-column: 1 / -1; justify-self: start; }',
    '}',
    // a phone on its side: cover left, everything else beside it
    '@media (max-height: 600px) and (min-width: 640.02px) and (max-width: 1100px) {',
    ROW + ' { flex-direction: row !important; gap: 28px !important; }',
    COVER + ' { flex: none !important; width: min(34vw, calc(100dvh - 130px)) !important; margin: 0 !important; }',
    CARD + ' { width: 100% !important; min-width: 0 !important; max-width: 100% !important; margin: 0 !important; }',
    RIGHT + ' { min-width: 0; }',
    '}',
    '@media (max-width: 640px) {',
    // book page: a smaller cover, so the title and the buttons are on the first screen
    P + ' div.relative.z-1.p-6:has(> div.max-w-6xl) { padding: 20px var(--nh-gutter) !important; }',
    CARD + ' { margin-inline: auto !important; width: min(74vw, 42dvh) !important; min-width: 0 !important; max-width: 100% !important; }',
    // Play and Read share the first row, the round ones the second
    BTNS + ' { gap: 12px 10px !important; margin-top: 22px !important; }',
    BTNS + '::before { content: ""; order: 1; flex: 0 0 100%; height: 0; margin-bottom: -10px; }',
    BTNS + ' > * { order: 2; margin: 0 !important; }',
    BTNS + ' .nh-bs-row > * { order: 2; margin: 0 !important; }',
    BTNS + ' > button:is(.bg-success, .bg-info, .bg-error) { order: 0; flex: 1 1 calc(50% - 10px) !important; height: 48px !important; justify-content: center !important; font-size: 1.02rem !important; }',
    BTNS + ' :is(button.btn.w-9, a.btn.w-9, [cy-id="wrapper"] > button), ' + BTNS + ' > [cy-id="wrapper"] { width: 44px !important; height: 44px !important; margin: 0 !important; }',
    BTNS + ' > [cy-id="wrapper"] { order: 3; }',
    // upload: the two buttons stay on one line each
    P + ' .border-dashed > div.flex.justify-center { flex-wrap: wrap; gap: 10px !important; }',
    P + ' .border-dashed > div.flex.justify-center > .btn { white-space: nowrap; padding-inline: 20px !important; }',
    P + ' .border-dashed.p-8 { padding: 18px !important; }',
    // an empty page's line of text keeps away from the edges
    P + ' div.flex-col.items-center.justify-center.py-10 { padding-inline: 24px; }',
    '}',

    // Hebrew, Arabic and Persian: ABS moves the closed menu to the right without turning the page
    // around, so it stood on top of it
    'html:not([dir="rtl"]) .box-shadow-side.fixed.z-70.-translate-x-full { --tw-translate-x: -100% !important; }',

    /* ===== the top bar: our buttons always in the same order, before ABS's own ===== */
    'header.box-shadow-appbar > div.ms-auto > #nh-gear-btn { order: -4; }',
    'header.box-shadow-appbar > div.ms-auto > #nh-mode-btn { order: -3; }',
    'header.box-shadow-appbar > div.ms-auto > #nh3-stats-btn { order: -2; }',
    'header.box-shadow-appbar > div.ms-auto > #p3-top { order: -1; }',

    /* ===== the top bar: every icon rests, lights up and stays lit the same way, ours and ABS's =====
       The unused ids in :is() only lift the rule over the old one-by-one ones (#nh-gear-btn). */
    BARBTN + ' { color: var(--nh-text-2) !important; background: transparent !important; border-radius: 11px !important; transition: color 0.15s, background-color 0.15s; }',
    '@media (hover: hover) { ' + BARBTN + ':hover { color: var(--nh-amber-text) !important; background: color-mix(in srgb, var(--nh-text-1) 8%, transparent) !important; } }',
    BARBTN + ':focus-visible { color: var(--nh-amber-text) !important; background: color-mix(in srgb, var(--nh-text-1) 8%, transparent) !important; }',
    // the page or the panel it opens is open now
    BARBTN + ':is(.nh-on, .p3-act) { color: var(--nh-amber-text) !important; }',
    // the name under it (features.js), ABS's own label for our buttons
    '#nh3-tip { position: fixed; top: 0; left: 0; }',

    /* ===== the top bar on phones: theme and light/dark live in the menu (phone.js) ===== */
    '@media (max-width: 767.98px) {',
    'header.box-shadow-appbar > button[class*="md:hidden"] ~ div.ms-auto > :is(#nh-gear-btn, #nh-mode-btn) { display: none !important; }',
    // the open search box gets the room
    'header.box-shadow-appbar:has(> div.min-w-0.flex-1:not(.hidden) input) > div.ms-auto > :not(:last-child) { display: none !important; }',
    '}'
  ].join('\n');

  var st = document.createElement('style');
  st.id = 'nh3-pages';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
