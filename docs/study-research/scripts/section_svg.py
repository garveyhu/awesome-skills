"""剖面架构图画法（svg.dpx）。样式在 assets/reader/reader.css，规矩和示例见 references/section-diagram.md。

用法：from section_svg import *；拼好各图元后用 figure(w, h, label, parts, key=[...], caption=...) 得到整段 <figure>。
坐标都是 SVG 像素；画布宽统一 1080，字号才和正文协调。
"""

def T(x, y, s, c="s", a="start"):
    """文字。c：s 灰色说明 · c 正文色 · t 名称 · zt 区域名 · big 关键数字 · m 等宽（协议、路径）· "m g" 绿色等宽"""
    return f'<text class="{c}" x="{x}" y="{y}" text-anchor="{a}">{s}</text>'
def R(x, y, w, h, c, r=8):
    """底框。c：clu 大范围（带点阵用 dots）· nod 主体机器 · win 窗口 · st1/st2/st3 地层 · gap 给压线的标题垫底"""
    return f'<rect class="{c}" x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}"/>'
def dots(x, y, w, h, r=18): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#dp-dot)"/>'
def N(x, y, n):
    """步骤圆点"""
    return f'<circle class="no" cx="{x}" cy="{y}" r="9.5"/><text class="not" x="{x}" y="{y+4}" text-anchor="middle">{n}</text>'
def L(d, c=""):
    """连线，d 是 path。c：空 = 主流程（黑）· g = 数据 / 文件（绿）· b = 底层动作（蓝）。自带箭头和流动光点"""
    return f'<path class="w {c}" d="{d}" marker-end="url(#dp-{c or "k"})"/><path class="fl {c}" d="{d}"/>'
def svc(x, y, w, h, t, s, n=None, segs=()):
    """自己做的服务：实心黑块；segs 是内部模块"""
    o = R(x, y, w, h, "own", 10) + T(x+16, y+27, t, "ot") + (N(x+w-20, y+22, n) if n else "")
    if s: o += T(x+16, y+47, s, "os")
    if segs:
        k = (w-32-6*(len(segs)-1))/len(segs)
        for i, g in enumerate(segs): o += R(round(x+16+i*(k+6), 1), y+42, round(k, 1), 28, "seg", 6) + T(round(x+16+i*(k+6)+k/2, 1), y+61, g, "sgt", "middle")
    return o
def osb(x, y, w, h, t, s, n=None, c="oss"):
    """别人的组件：浅蓝描边块。c="opt" 虚线 = 可选；c="add" 橙色斜纹 = 多出来的部分"""
    return R(x, y, w, h, c, 10) + T(x+14, y+27, t, "t") + T(x+14, y+47, s) + (N(x+w-18, y+22, n) if n else "")
def tw(s, size=13):
    """估算文字宽度：中文按 1 个字宽，其余按 0.58"""
    return round(sum(size if ord(c) > 0x2E80 else size*.58 for c in s))
def chips(x, y, items, gap=6):
    """一排小标签；items 可写文字（自动定宽）或 (文字, 宽)"""
    o = ""
    for it in items:
        s, w = it if isinstance(it, tuple) else (it, tw(it)+24)
        o += R(x, y, w, 26, "chip", 6) + T(x+w/2, y+18, s, "c", "middle"); x += w+gap
    return o
def box3d(x, y, w, h, foot, on=True, d=10, fh=32):
    """立体盒子（虚拟机、容器、设备）：正面 + 顶面 + 侧面 + 底部色带。on=False 是虚线的停用态。内容自己往上叠，最后补 </g>"""
    return (f'<g class="vm{"" if on else " off"}"><path class="top" d="M{x} {y}l{d} -{d}h{w}l-{d} {d}z"/><path class="side" d="M{x+w} {y}l{d} -{d}v{h}l-{d} {d}z"/>'
            f'<rect class="face" x="{x}" y="{y}" width="{w}" height="{h}"/><rect class="ker" x="{x}" y="{y+h-fh}" width="{w}" height="{fh}"/>' + T(x+14, y+h-round(fh*.34), foot, "kt"))
def window(x, y, w, h, t):
    """员工电脑、浏览器一类的窗口轮廓"""
    return R(x, y, w, h, "win", 12) + f'<path class="bar" d="M{x} {y+28}h{w}"/>' + "".join(f'<circle class="wd" cx="{x+16+i*13}" cy="{y+14}" r="3.6"/>' for i in range(3)) + T(x+62, y+19, t, "t")
def folder(x, y, w, t): return f'<path class="fd" d="M{x} {y+8}q0 -6 6 -6h26l7 7h{w-45}q6 0 6 6v23q0 6 -6 6h-{w-12}q-6 0 -6 -6z"/>' + T(x+14, y+31, t, "m")

DEFS = "<defs>" + "".join(f'<marker id="dp-{i}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="mk {i}" d="M1 1L9 5L1 9z"/></marker>' for i in "kgb") + '<pattern id="dp-dot" width="16" height="16" patternUnits="userSpaceOnUse"><circle class="dot" cx="1.2" cy="1.2" r="1"/></pattern><pattern id="dp-hat" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="hat" d="M0 0V7"/></pattern></defs>'
SWATCH = {"own": "background:var(--hi)", "oss": "background:color-mix(in srgb,var(--slate) 22%,var(--bg));box-shadow:inset 0 0 0 1.3px var(--slate)",
          "data": "background:color-mix(in srgb,var(--sage) 24%,var(--bg));box-shadow:inset 0 0 0 1.2px var(--sage)", "step": "background:var(--acc);border-radius:50%"}

def svg(w, h, label, parts): return f'<svg class="dpx" viewBox="0 0 {w} {h}" role="img" aria-label="{label}">{DEFS}{"".join(parts)}</svg>'
def figure(w, h, label, parts, key=(), caption=""):
    """key：[("own", "我们自己做"), ("oss", "开源组件"), ("data", "文件"), ("step", "第几步")] 里用到的几项"""
    k = '<div class="dpk">' + "".join(f'<span><s style="{SWATCH[c]}"></s>{s}</span>' for c, s in key) + "</div>" if key else ""
    return f'<figure class="fig"><div style="overflow-x:auto">{svg(w, h, label, parts)}</div>{k}<figcaption>{caption}</figcaption></figure>'
