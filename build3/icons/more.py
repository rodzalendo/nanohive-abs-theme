"""Builds theme3/icons/{duo,pixel,sketch,stamp}.woff2, the four sets that are drawn differently
rather than taken from a font. Same code points, names and box as build.py's.

  duo     Phosphor duotone (MIT): a soft area under the line. A colour font (COLRv1) whose only
          colour is the text's own. A browser without COLRv1 draws the line alone.
  pixel   Pixelarticons (MIT), and Lucide (ISC) put on the same 2-unit grid for the rest.
  sketch  Lucide (ISC), redrawn with a shaky pen of changing width.
  stamp   Lucide (ISC), every closed shape filled up to a thin gap inside its line.

  python more.py <material.json> <lucide package> <phosphor src> <pixelarticons svg> <out> [set]"""
import json, math, os, random, re, sys
import xml.etree.ElementTree as ET
from fontTools.fontBuilder import FontBuilder
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
from fontTools.svgLib.path import SVGPath
from fontTools.ttLib.tables import otTables as ot
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapes import BOOK_OFF, SLASH, UPM, cross, cut, font_shape, glyph_of, lines, stroke

mat = json.load(open(sys.argv[1]))
luc, pho, pix, out = sys.argv[2:6]
only = sys.argv[6] if len(sys.argv) > 6 else ''
rows = [l.strip().split('|') for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'map.txt')) if l.strip() and l[0] != '#']
EMPTY = TTGlyphPen(None).glyph()

def base():
    glyphs, metrics, cm = {'.notdef': EMPTY}, {'.notdef': (UPM, 0)}, {}
    for ch in 'abcdefghijklmnopqrstuvwxyz0123456789_BH':
        glyphs['l_' + ch], metrics['l_' + ch], cm[ord(ch)] = EMPTY, (0, 0), 'l_' + ch
    return glyphs, metrics, cm, []

def add(f, name, glyph):
    glyphs, metrics, cm, liga = f
    g = 'i_' + name
    glyphs[g], metrics[g] = glyph, (UPM, 0)
    cm.setdefault(mat[name], g)
    for w in [name] + (['BeenHere'] if name == 'beenhere' else []):
        liga.append('  sub ' + ' '.join('l_' + c for c in w) + ' by ' + g + ';')

def add_off(f, glyph):
    f[0]['i_book_off'], f[1]['i_book_off'], f[2][BOOK_OFF] = glyph, (UPM, 0), 'i_book_off'

# The names app.js wants filled (a rated star, a pressed bookmark). pixel and sketch bring their own.
FILLED = ['play_arrow', 'pause', 'star', 'stop', 'bookmark', 'favorite', 'folder']
def filled(shape):
    s = shape.buffer(.06, join_style=2)  # pixels that only touch at a corner count as joined
    return unary_union([Polygon(g.exterior) for g in getattr(s, 'geoms', [s])]).buffer(-.06, join_style=2)
def save(f, name, licence, colr=None):
    glyphs, metrics, cm, liga = f
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cm); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({g: (metrics[g][0], getattr(fb.font['glyf'][g], 'xMin', 0) or 0) for g in glyphs})
    fb.setupHorizontalHeader(ascent=1056, descent=-96)
    fb.setupOS2(sTypoAscender=1056, sTypoDescender=-96, usWinAscent=1056, usWinDescent=96)
    fb.setupNameTable({'familyName': 'NanoHive ' + name, 'styleName': 'Regular', 'licenseDescription': licence})
    fb.setupPost()
    if colr:
        fb.setupCPAL([[(0, 0, 0, 1)]])
        fb.setupCOLR(colr, version=1)
    fb.addOpenTypeFeatures('languagesystem DFLT dflt;\nlanguagesystem latn dflt;\nfeature liga {\n' + '\n'.join(liga) + '\n} liga;')
    fb.font.flavor = 'woff2'
    p = os.path.join(out, name + '.woff2'); fb.save(p)
    print(name, len(liga), 'icons', os.path.getsize(p), 'bytes')

lucide = lambda n: lines(os.path.join(luc, 'icons', n + '.svg'))

def even(pts, step):
    """The same line with a point every `step` units."""
    r, left = [pts[0]], step
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        d = math.hypot(x1 - x0, y1 - y0)
        at = left
        while at <= d and d > 0:
            r.append((x0 + (x1 - x0) * at / d, y0 + (y1 - y0) * at / d)); at += step
        left = at - d
    if len(r) == 1 or math.dist(r[-1], pts[-1]) > step * .2: r.append(pts[-1])
    return r

# ---- duo
def duo():
    css = open(os.path.join(pho, 'duotone', 'style.css'), encoding='utf8').read()
    src = TTFont(os.path.join(pho, 'duotone', 'Phosphor-Duotone.ttf'))
    gs, cmap, hmtx = src.getGlyphSet(), src.getBestCmap(), src['hmtx']
    cps = {}
    for m in re.finditer(r'\.ph-duotone\.ph-([a-z0-9-]+?):(before|after)\s*\{\s*content:\s*"\\([0-9a-f]+)"', css): cps.setdefault(m[1], {})[m[2]] = int(m[3], 16)
    bcss = open(os.path.join(pho, 'bold', 'style.css'), encoding='utf8').read()
    bold = TTFont(os.path.join(pho, 'bold', 'Phosphor-Bold.ttf'))
    bcp = {m[1]: int(m[2], 16) for m in re.finditer(r'\.ph-([a-z0-9-]+?):before\s*\{\s*content:\s*"\\([0-9a-f]+)"', bcss)}
    f, colr, k = base(), {}, UPM / (src['hhea'].ascent - src['hhea'].descent)
    def take(font, cp):
        g2, cm2, bot = font.getGlyphSet(), font.getBestCmap(), font['hhea'].descent
        g = cm2[cp]; adv = font['hmtx'][g][0]
        pen, rec = TTGlyphPen(None), DecomposingRecordingPen(g2)
        g2[g].draw(rec)
        # the two halves of an icon follow each other: the second one starts where the first ends
        x0 = (UPM - UPM) / 2 if adv else 0
        rec.replay(TransformPen(pen, (k, 0, 0, k, (UPM - (adv or UPM / k) * k) / 2, -bot * k)))
        return pen.glyph()
    for r in rows:
        want = r[2].split('/')[0]
        two = cps.get(want)
        if '/bold:' in r[2] or not two or 'after' not in two:  # a plain line icon: nothing to fill
            add(f, r[0], take(bold, bcp[r[2].split('bold:')[1] if 'bold:' in r[2] else want])); continue
        line, soft = take(src, two['after']), take(src, two['before'])
        add(f, r[0], line)
        n = 'i_' + r[0]
        f[0][n + '.l'], f[1][n + '.l'] = line, (UPM, 0)
        f[0][n + '.s'], f[1][n + '.s'] = soft, (UPM, 0)
        solid = lambda g, a: {'Format': ot.PaintFormat.PaintGlyph, 'Glyph': g, 'Paint': {'Format': ot.PaintFormat.PaintSolid, 'PaletteIndex': 0xFFFF, 'Alpha': a}}
        colr[n] = {'Format': ot.PaintFormat.PaintColrLayers, 'Layers': [solid(n + '.s', 0.3), solid(n + '.l', 1.0)]}
    two = cps['book-open']
    line, soft = cross(font_shape(src, two['after']), .75, .8), cut(font_shape(src, two['before']), .75, .8)
    add_off(f, glyph_of(line)); n = 'i_book_off'
    f[0][n + '.l'], f[1][n + '.l'], f[0][n + '.s'], f[1][n + '.s'] = glyph_of(line), (UPM, 0), glyph_of(soft), (UPM, 0)
    colr[n] = {'Format': ot.PaintFormat.PaintColrLayers, 'Layers': [solid(n + '.s', 0.3), solid(n + '.l', 1.0)]}
    save(f, 'duo', 'Phosphor Icons, MIT', colr)

# ---- pixel
def grid(icon):
    """Lucide's line on a grid of 2 units, one cell wide, without doubled corners."""
    cells = set()
    for pts, closed in lucide(icon):
        seq = []
        for x, y in even(pts, .25) if len(pts) > 1 else pts:
            c = (math.floor((x + 1) / 2 + 1e-6), math.floor((y + 1) / 2 + 1e-6))
            if not seq or seq[-1] != c: seq.append(c)
        i = 1
        while i < len(seq) - 1:
            a, b, c = seq[i - 1], seq[i], seq[i + 1]
            if abs(a[0] - c[0]) == 1 and abs(a[1] - c[1]) == 1 and (b[0] == a[0] or b[1] == a[1]): del seq[i]
            else: i += 1
        cells |= set(seq)
    return unary_union([box(2 * x - 1, 2 * y - 1, 2 * x + 1, 2 * y + 1) for x, y in cells])
# drawn by hand, 11 x 11 cells of 2 units from (1,1)
HAND = {
    'star': '.....#.....|.....#.....|....#.#....|....#.#....|####...####|#.........#|.##.....##.|..#.....#..|..#..#..#..|.#.##.##.#.|.##.....##.',
    'settings': '....###....|.##.#.#.##.|.#.##.##.#.|..#.....#..|###..#..###|#...#.#...#|###..#..###|..#.....#..|.#.##.##.#.|.##.#.#.##.|....###....',
    'settings_backup_restore': '',
    'verified': '....###....|.##.....##.|.#.......#.|.#.....#.#.|#.....#...#|#.#..#....#|#..##.....#|.#.......#.|.#.......#.|.##.....##.|....###....',
    'heart_broken': '...........|.###...###.|#...#.#...#|#....#....#|#...#.....#|.#...#...#.|..#...#.#..|...#.#.#...|....###....|.....#.....|...........',
    'thumb_down': '##.#######.|##.#......#|##........#|##........#|##........#|##........#|##.###...#.|...#.#...#.|....##..#..|.....#..#..|......##...',
    'public': '...#####...|..#..#..#..|.#..#.#..#.|#...#.#...#|###########|#..#...#..#|###########|#...#.#...#|.#..#.#..#.|..#..#..#..|...#####...',
    'help': '..#######..|.#.......#.|#...###...#|#..#...#..#|#......#..#|#.....#...#|#....#....#|#.........#|#....#....#|.#.......#.|..#######..',
    'mic': '....###....|...#...#...|...#...#...|...#...#...|...#...#...|.#.#...#.#.|.#..###..#.|..#.....#..|...#####...|.....#.....|...#####...',
}
HAND.update({
    'check_circle': '...#####...|.##.....##.|.#.......#.|#.......#.#|#......#..#|#.#...#...#|#..#.#....#|#...#.....#|.#.......#.|.##.....##.|...#####...',
    'filter_list': '...........|...........|###########|...........|...........|..#######..|...........|...........|....###....|...........|...........',
    'playlist_add_check': '########...|...........|...........|########...|...........|..........#|####.....#.|......#.#..|.......#...|...........|...........',
    'layers': '....###....|..##...##..|##.......##|..##...##..|#...###...#|.##.....##.|...##.##...|#....#....#|.##.....##.|...##.##...|.....#.....',
    'palette': '...#####...|..#.....#..|.#..#.#..#.|#.........#|#.#.....#.#|#.........#|#.#....###.|#.....#....|.#....#....|..#....#...|...####....',
    'play_arrow': '.##........|.####......|.######....|.########..|.#########.|.##########|.#########.|.########..|.######....|.####......|.##........',
    'link_off': '#..........|.#.........|..####.###.|.#..#.....#|#....#....#|#.....#...#|#......#..#|.###.##.#..|.........#.|..........#|...........',
    'graphic': '',
})
del HAND['graphic']
HAND['stacks'] = HAND['layers']
HAND['beenhere'] = HAND['verified']; HAND['help_outline'] = HAND['help']; HAND['travel_explore'] = HAND['public']; del HAND['settings_backup_restore']
cells = lambda rows_: unary_union([box(1 + 2 * x, 1 + 2 * y, 3 + 2 * x, 3 + 2 * y) for y, l in enumerate(rows_.split('|')) for x, c in enumerate(l) if c == '#'])
# a slash through a book this small is noise: a cross on its cover
OFF = '..#########|.#........#|.#.##..##.#|.#..####..#|.#...##...#|.#..####..#|.#.##..##.#|.#........#|.##########|.#........#|..#########'
def pixel():
    f, auto, fat = base(), [], base()
    for r in rows:
        if r[0] in HAND:
            sh = cells(HAND[r[0]])
            add(f, r[0], glyph_of(sh))
            if r[0] in FILLED: add(fat, r[0], glyph_of(filled(sh)))
            continue
        if r[3] == '-' and r[0] in FILLED: add(fat, r[0], glyph_of(filled(grid(r[1]))))
        if r[3] == '-': auto.append(r[0]); add(f, r[0], glyph_of(grid(r[1]))); continue
        pen = TTGlyphPen(None)
        k = UPM / 24
        SVGPath(os.path.join(pix, r[3] + '.svg'), transform=(k, 0, 0, -k, 0, UPM)).draw(pen)
        add(f, r[0], pen.glyph())
        if r[0] in FILLED: add(fat, r[0], glyph_of(filled(unary_union([Polygon(p) for p, c in lines(os.path.join(pix, r[3] + '.svg')) if len(p) > 3]))))
    print('put on the grid:', ' '.join(auto))
    add_off(f, glyph_of(cells(OFF)))
    save(f, 'pixel', 'Pixelarticons, MIT, and Lucide, ISC'); save(fat, 'pixel-solid', 'Pixelarticons, MIT, and Lucide, ISC')

# ---- sketch
def wobble(rnd, amp, wave):
    """A slow random curve: a few sines of about one wave per `wave` units."""
    s = [(rnd.uniform(.6, 1.5) / wave, rnd.uniform(0, 6.28), rnd.uniform(.4, 1)) for _ in range(3)]
    t = sum(a for _, _, a in s)
    return lambda d: amp * sum(a * math.sin(6.283 * f * d + p) for f, p, a in s) / t
def shaky(seed, parts_):
    parts, rnd = [], random.Random('nanohive-' + seed)
    tilt = math.radians(rnd.choice([-1, 1]) * rnd.uniform(3, 5.5)); ca, sa = math.cos(tilt), math.sin(tilt)  # no hand draws quite straight
    for pts, closed in parts_:
        if len(pts) < 2 or LineString(pts).length < .3:
            parts.append(Point(pts[0]).buffer(1.35, 6)); continue
        p, L = even(pts, .5), LineString(pts).length
        wx, wy, wr = wobble(rnd, .8, 22), wobble(rnd, .8, 22), wobble(rnd, .3, 14)
        q = [(x + wx(i * .5), y + wy(i * .5)) for i, (x, y) in enumerate(p)]
        q = [(12 + (x - 12) * ca - (y - 12) * sa, 12 + (x - 12) * sa + (y - 12) * ca) for x, y in q]
        if closed and L > 24:  # a round shape by hand: the ends miss each other and cross
            q = q + [(q[i][0] + .95 * i / 4, q[i][1] - .9 * i / 4) for i in range(1, min(8, len(q)))]
        elif closed: q[-1] = q[0]
        elif L > 7:  # a straight line by hand runs a little too far
            (a, b), (c, d) = q[-2], q[-1]
            q.append((c + (c - a) * 1.6, d + (d - b) * 1.6))
        n = len(q) - 1
        for i, (a, b) in enumerate(zip(q, q[1:])):
            t = min(1, (i + 1.2) / 3.5, (n - i + .4) / 3.5) if not closed else 1  # thin where the pen lands and leaves
            w = max(.38, (.8 + wr(i * .5)) * (.45 + .55 * t))
            parts.append(LineString([a, b]).buffer(w, 4) if a != b else Point(a).buffer(w, 4))
    return unary_union(parts).simplify(.055)
def sketch():
    f, fat = base(), base()
    for r in rows:
        sh = shaky(r[1], lucide(r[1]))
        add(f, r[0], glyph_of(sh))
        if r[0] in FILLED: add(fat, r[0], glyph_of(filled(sh)))
    slash = shaky('slash', [(SLASH, False)])
    add_off(f, glyph_of(unary_union([shaky('book-open', lucide('book-open')).difference(slash.buffer(.8)), slash])))
    save(f, 'sketch', 'Lucide, ISC'); save(fat, 'sketch-solid', 'Lucide, ISC')

# ---- stamp
def inset(name, w=.8, gap=1):
    st = stroke(lucide(name), w)
    core = filled(st).difference(st.buffer(gap)).buffer(-.3).buffer(.3)
    return unary_union([st] + [g for g in getattr(core, 'geoms', [core]) if g.area > 1.2]).simplify(.01)
def stamp():
    f, fat = base(), base()
    # a star nobody gave, a bookmark not set, an empty circle: only the line
    hollow = ['star', 'bookmark', 'favorite', 'bookmark_border', 'radio_button_unchecked']
    for r in rows:
        add(f, r[0], glyph_of(stroke(lucide(r[1]), .8) if r[0] in hollow else inset(r[1])))
        if r[0] in FILLED: add(fat, r[0], glyph_of(inset(r[1])))
    add_off(f, glyph_of(cross(inset('book-open'), .8, 1)))
    save(f, 'stamp', 'Lucide, ISC'); save(fat, 'stamp-solid', 'Lucide, ISC')

for name, fn in (('duo', duo), ('pixel', pixel), ('sketch', sketch), ('stamp', stamp)):
    if not only or only == name: fn()
