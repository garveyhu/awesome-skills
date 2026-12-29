"""把 icons.json 里的线条图标做成内嵌字体，输出可粘贴到 Tabby 自定义 CSS 的片段。

只有重画图标时才需要运行：
  uv run --no-project --with shapely --with svgelements --with 'fonttools[woff]' python icon_font.py
终端已设了别的内嵌备用字体时，把它的名字作为参数传入，两套图标会合用一个字体名。
图标线条来自 Lucide，许可见 LICENSE-lucide.txt。每个图标占一个字符，画满两格，后面要跟一个空格。
"""
from base64 import b64encode
from io import BytesIO
import json
from pathlib import Path
import sys

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely import LineString, Point, unary_union
from svgelements import Path as SvgPath

FIRST = 0xEFC0        # 私用区，与插件 register.tsx 里的字符对应
CELL, SCALE, MIDDLE = 1126, 82, 644  # Consolas 的格宽、每个 SVG 单位的大小、文字中线
FAMILY = sys.argv[1] if len(sys.argv) > 1 else "PiDelegateIcons"


def outline(paths, width=2.1):
    shapes = []
    for d in paths:
        for sub in SvgPath(d).as_subpaths():
            sub = SvgPath(sub)
            points = [sub.point(i / 160) for i in range(161)] if sub.length() > .05 else [sub.first_point] * 2
            xy = [(p.x, p.y) for p in points]
            line = Point(xy[0]) if xy[0] == xy[-1] and sub.length() <= .05 else LineString(xy)
            shapes.append(line.buffer(width / 2, quad_segs=6))
    return unary_union(shapes).simplify(.03)


def glyph(paths):
    pen = TTGlyphPen(None)
    shape = outline(paths)
    for poly in getattr(shape, "geoms", [shape]):
        for ring, clockwise in [(poly.exterior, True), *((r, False) for r in poly.interiors)]:
            pts = [(round(CELL + (x - 12) * SCALE), round(MIDDLE - (y - 12) * SCALE)) for x, y in ring.coords[:-1]]
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
            if (area < 0) != clockwise:
                pts.reverse()
            pen.moveTo(pts[0])
            for p in pts[1:]:
                pen.lineTo(p)
            pen.closePath()
    return pen.glyph()


def build(icons):
    fb = FontBuilder(2048, isTTF=True)
    glyphs = {".notdef": TTGlyphPen(None).glyph(), **{f"i{n}": glyph(p) for n, p in enumerate(icons.values())}}
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap({FIRST + n: f"i{n}" for n in range(len(icons))})
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({name: (CELL, getattr(g, "xMin", 0) or 0) for name, g in fb.font["glyf"].glyphs.items()})
    fb.setupHorizontalHeader(ascent=1580, descent=-468)
    fb.setupNameTable(dict(familyName="PiDelegateIcons", styleName="Regular"))
    fb.setupOS2(sTypoAscender=1580, sTypoDescender=-468, usWinAscent=1580, usWinDescent=468)
    fb.setupPost(keepGlyphNames=False, isFixedPitch=1)
    fb.font["head"].created = fb.font["head"].modified = 3818534400
    fb.font.recalcTimestamp = False
    fb.font.flavor = "woff2"
    out = BytesIO()
    fb.save(out)
    return out.getvalue()


def css(icons):
    last = FIRST + len(icons) - 1
    data = b64encode(build(icons)).decode()
    # 预先用一次字体，免得终端先缓存了缺字方框
    return (f'/* PiDelegateIcons */@font-face{{font-family:{FAMILY};src:url(data:font/woff2;base64,{data}) format("woff2");'
            f'unicode-range:U+{FIRST:X}-{last:X}}}:root::before{{content:"\\{FIRST:X}";font:14px {FAMILY};position:fixed;top:-32px;'
            'left:0;pointer-events:none;opacity:0}/* /PiDelegateIcons */')


if __name__ == "__main__":
    here = Path(__file__).parent
    icons = json.loads((here / "icons.json").read_text(encoding="utf-8"))
    (here / "tabby-icons.css").write_text(css(icons) + "\n", encoding="utf-8")
    for n, name in enumerate(icons):
        print(f"U+{FIRST + n:X} {name}")
