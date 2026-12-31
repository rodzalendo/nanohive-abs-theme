"""Builds theme3/icons/{line,light,solid,extra}.woff2 and names.txt.

extra holds the one icon Material does not have (shapes.py), for ABS's own set.

Each font is a drop-in for the icons ABS 3 draws with Material Symbols: same code
points, same ligature names, same box. ABS keeps its own markup, only the font under
it changes. Icons a set does not have fall back to Material.

  line   Lucide (ISC licence)      light / solid   Phosphor (MIT licence)

  python build.py <material.json> <lucide font dir> <phosphor src dir> <out dir>
  material.json: { ligature name: code point } read out of ABS's own icon font."""
import json, os, re, sys
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapes import BOOK_OFF, BOOK_OFF_FULL, UPM, cross, font_shape, glyph_of, lines, stroke

mat = json.load(open(sys.argv[1]))
luc, pho, out = sys.argv[2:5]
rows = [l.strip().split('|') for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'map.txt')) if l.strip() and l[0] != '#']

def phos(folder, ttf):
    css = open(os.path.join(pho, folder, 'style.css'), encoding='utf8').read()
    cps = {m[1]: int(m[2], 16) for m in re.finditer(r'\.ph-([a-z0-9-]+?):before\s*\{\s*content:\s*"\\([0-9a-f]+)"', css)}
    return cps, TTFont(os.path.join(pho, folder, ttf))

lcp = json.load(open(os.path.join(luc, 'codepoints.json')))
SETS = {
    'line': (lcp, TTFont(os.path.join(luc, 'lucide.ttf')), 1),
    'light': phos('light', 'Phosphor-Light.ttf') + (2,),
    'solid': phos('fill', 'Phosphor-Fill.ttf') + (2,),
}
BOLD = phos('bold', 'Phosphor-Bold.ttf')
# the crossed-out book, as thick as the rest of its set
open_book = stroke(lines(os.path.join(luc, '..', 'icons', 'book-open.svg')), 1)
OFF = {'line': cross(open_book, 1, .9), 'light': cross(font_shape(SETS['light'][1], SETS['light'][0]['book-open']), .56, .8), 'solid': cross(font_shape(SETS['solid'][1], SETS['solid'][0]['book-open']), .95, .9)}
missing = []
for name, (cps, src, col) in SETS.items():
    gs, cmap, hmtx = src.getGlyphSet(), src.getBestCmap(), src['hmtx']
    top, bot = src['hhea'].ascent, src['hhea'].descent
    k = UPM / (top - bot)
    glyphs, metrics, cm, liga = {}, {}, {}, []
    empty = TTGlyphPen(None).glyph()
    glyphs['.notdef'], metrics['.notdef'] = empty, (UPM, 0)
    letters = 'abcdefghijklmnopqrstuvwxyz0123456789_BH'  # B and H: ABS writes one name as BeenHere
    for ch in letters:
        g = 'l_' + ch
        glyphs[g], metrics[g], cm[ord(ch)] = empty, (0, 0), g
    done = {}
    for r in rows:
        if r[0] not in mat: missing.append('material:' + r[0]); continue
        # third column: light[/solid], and "bold:name" takes the drawing from Phosphor's bold font
        want, scps, sfont = r[col], cps, src
        if '/' in want: want = want.split('/')[1 if name == 'solid' else 0]
        if want.startswith('bold:'): want, (scps, sfont) = want[5:], BOLD
        if want not in scps: missing.append(name + ':' + want); continue
        cp = scps[want]
        gs, cmap, hmtx = sfont.getGlyphSet(), sfont.getBestCmap(), sfont['hmtx']
        g = 'i_' + r[0]
        srcg = cmap[cp]
        adv = hmtx[srcg][0]
        pen = TTGlyphPen(None)
        rec = DecomposingRecordingPen(gs); gs[srcg].draw(rec)
        rec.replay(TransformPen(pen, (k, 0, 0, k, (UPM - adv * k) / 2, -bot * k)))
        glyphs[g] = pen.glyph(); metrics[g] = (UPM, 0)
        cm.setdefault(mat[r[0]], g)
        liga.append('  sub ' + ' '.join('l_' + c for c in r[0]) + ' by ' + g + ';')
        if r[0] == 'beenhere': liga.append('  sub ' + ' '.join('l_' + c for c in 'BeenHere') + ' by ' + g + ';')
    glyphs['i_book_off'], metrics['i_book_off'], cm[BOOK_OFF] = glyph_of(OFF[name]), (UPM, 0), 'i_book_off'
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cm)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({g: (metrics[g][0], getattr(fb.font['glyf'][g], 'xMin', 0) or 0) for g in glyphs})
    fb.setupHorizontalHeader(ascent=1056, descent=-96)
    fb.setupOS2(sTypoAscender=1056, sTypoDescender=-96, usWinAscent=1056, usWinDescent=96)
    fb.setupNameTable({'familyName': 'NanoHive ' + name, 'styleName': 'Regular', 'licenseDescription': 'Lucide, ISC' if col == 1 else 'Phosphor Icons, MIT'})
    fb.setupPost()
    fb.addOpenTypeFeatures('languagesystem DFLT dflt;\nlanguagesystem latn dflt;\nfeature liga {\n' + '\n'.join(liga) + '\n} liga;')
    fb.font.flavor = 'woff2'
    p = os.path.join(out, name + '.woff2'); fb.save(p)
    print(name, len(liga), 'icons', os.path.getsize(p), 'bytes')
fb = FontBuilder(UPM, isTTF=True)
fb.setupGlyphOrder(['.notdef', 'i_book_off', 'i_book_off_full']); fb.setupCharacterMap({BOOK_OFF: 'i_book_off', BOOK_OFF_FULL: 'i_book_off_full'})
g = {'.notdef': TTGlyphPen(None).glyph(), 'i_book_off': glyph_of(OFF['line']), 'i_book_off_full': glyph_of(OFF['solid'])}
fb.setupGlyf(g); fb.setupHorizontalMetrics({n: (UPM, getattr(x, 'xMin', 0) or 0) for n, x in g.items()})
fb.setupHorizontalHeader(ascent=1056, descent=-96)
fb.setupOS2(sTypoAscender=1056, sTypoDescender=-96, usWinAscent=1056, usWinDescent=96)
fb.setupNameTable({'familyName': 'NanoHive extra', 'styleName': 'Regular', 'licenseDescription': 'Lucide, ISC'})
fb.setupPost(); fb.font.flavor = 'woff2'; fb.save(os.path.join(out, 'extra.woff2'))
if missing: print('MISSING', missing); sys.exit(1)
open(os.path.join(out, 'names.txt'), 'w').write(' '.join(r[0] for r in rows))
