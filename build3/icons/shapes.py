"""Shared by build.py and more.py: outlines as shapely shapes (24 units, y down) and back to glyphs,
and the one icon Material does not have: a crossed-out book ("did not finish")."""
import math, os
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
from fontTools.svgLib.path import SVGPath
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

UPM = 960
BOOK_OFF = 0xF0001  # far away from Material's (E000 to F8FF), so no update of ABS can take it. A code point, not a name: every font answers to it, also extra.woff2
BOOK_OFF_FULL = 0xF0002  # filled, extra.woff2 only: goes with ABS's own icons where those are filled
SLASH = [(2.5, 2.5), (21.5, 21.5)]

def curve(p0, pts, n=14):
    for i in range(1, n + 1):
        t = i / n
        if len(pts) == 3: yield tuple((1-t)**3*p0[k] + 3*(1-t)**2*t*pts[0][k] + 3*(1-t)*t*t*pts[1][k] + t**3*pts[2][k] for k in (0, 1))
        else: yield tuple((1-t)**2*p0[k] + 2*(1-t)*t*pts[0][k] + t*t*pts[1][k] for k in (0, 1))

def lines(path):
    """Every shape of an svg as (points, closed)."""
    rec = RecordingPen()
    SVGPath(path).draw(rec)
    out_, cur = [], []
    for op, a in rec.value:
        if op == 'moveTo':
            if len(cur) > 0: out_.append((cur, False))
            cur = [a[0]]
        elif op == 'lineTo': cur.append(a[0])
        elif op in ('curveTo', 'qCurveTo'): cur.extend(curve(cur[-1], a))
        elif op == 'closePath':
            if cur and cur[0] != cur[-1]: cur.append(cur[0])
            out_.append((cur, True)); cur = []
        elif op == 'endPath':
            if cur: out_.append((cur, False)); cur = []
    if cur: out_.append((cur, False))
    return out_

def stroke(parts, r):
    return unary_union([LineString(p).buffer(r) if len(p) > 1 else Point(p[0]).buffer(r) for p, c in parts])

def glyph_of(shape, k=UPM / 24):
    pen = TTGlyphPen(None)
    geoms = getattr(shape, 'geoms', [shape])
    for g in geoms:
        if g.is_empty: continue
        for i, ring in enumerate([g.exterior] + list(g.interiors)):
            c = list(ring.coords)[:-1]
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1]))
            if (area < 0) != (i > 0): c.reverse()  # outside clockwise once y points up
            q = [(round(x * k), round(UPM - y * k)) for x, y in c]
            pen.moveTo(q[0]); [pen.lineTo(p) for p in q[1:]]; pen.closePath()
    return pen.glyph()

def font_shape(font, cp):
    """A glyph of a font, as big as build.py makes it."""
    gs, g = font.getGlyphSet(), font.getBestCmap()[cp]
    k, bot = 24 / (font['hhea'].ascent - font['hhea'].descent), font['hhea'].descent
    x0 = (24 - (font['hmtx'][g][0] or 24 / k) * k) / 2
    rec = DecomposingRecordingPen(gs); gs[g].draw(rec)
    out, cur = None, []
    for op, a in rec.value:
        if op == 'moveTo': cur = [a[0]]
        elif op == 'lineTo': cur.append(a[0])
        elif op == 'curveTo': cur.extend(curve(cur[-1], a))
        elif op == 'qCurveTo':
            for i, c in enumerate(a[:-1]):
                e = a[-1] if i == len(a) - 2 else ((c[0] + a[i + 1][0]) / 2, (c[1] + a[i + 1][1]) / 2)
                cur.extend(curve(cur[-1], (c, e), 8))
        elif op == 'closePath' and len(cur) > 2:
            p = Polygon([(x0 + x * k, 24 - (y - bot) * k) for x, y in cur]).buffer(0)
            out = p if out is None else out.symmetric_difference(p)
    return out

def cut(shape, r, gap):
    return shape.difference(LineString(SLASH).buffer(r + gap))
def cross(shape, r, gap):
    return unary_union([cut(shape, r, gap), LineString(SLASH).buffer(r)]).simplify(.01)
