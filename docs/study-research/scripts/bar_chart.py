"""条形对比图：给数据，出一张带标题的小卡片（样式是 reader.css 的 .mc，外面要包 <div class="mv">）。

bars("文件操作耗时（秒）", [("写 5000 小文件", 1.11, 0.1), ("删除", 0.5, 0.09)], keys=["共享文件夹", "普通容器"], unit="s")
row(图1, 图2) 把两三张排成一行。第一个系列是主角（蓝），后面的是参照（灰、浅蓝）。
"""
import math
COLORS = ["var(--mc-blue)", "var(--mc-gray)", "var(--mc-b2)"]

def _step(top):
    p = 10 ** math.floor(math.log10(top / 4))
    return next(s * p for s in (1, 2, 2.5, 5, 10) if s * p * 4 >= top - 1e-9)

def bars(title, rows, sub="", keys=(), unit=""):
    n = len(rows[0]) - 1
    if n > 3: raise ValueError("一张图最多 3 个系列")
    step = _step(max(v for r in rows for v in r[1:])); x0, w = 104, 212
    pitch = 32 if n == 1 else 18 + 14 * n; h = 6 + pitch * len(rows)
    o = []
    for i in range(5):
        x = x0 + w * i / 4
        o.append(f'<line x1="{x}" y1="6" x2="{x}" y2="{h}" class="mc-grid"/><text x="{x}" y="{h+16}" class="mc-ax">{step*i:g}</text>')
    for k, (name, *vals) in enumerate(rows):
        y = 10 + pitch * k; o.append(f'<text x="{x0-8}" y="{y + 7*n + 3}" class="mc-lb">{name}</text>')
        for j, v in enumerate(vals):
            bw = max(1.5, w * v / (step * 4)); by = y + 14 * j
            o.append(f'<rect x="{x0}" y="{by}" width="{bw:.1f}" height="11" rx="3" style="fill:{COLORS[j]}"/><text x="{x0+bw+5:.1f}" y="{by+9.5}" class="mc-val">{v:g}{unit}</text>')
    head = f"<h4>{title}</h4>" + (f'<div class="sub">{sub}</div>' if sub else "")
    if keys: head += '<div class="keys">' + "".join(f'<span><i style="background:{COLORS[i]}"></i>{k}</span>' for i, k in enumerate(keys)) + "</div>"
    return f'<div class="mc">{head}<svg viewBox="-40 0 400 {h+22}" role="img" aria-label="{title}" class="mc-svg">{"".join(o)}</svg></div>'

def row(*charts): return f'<div class="mc-row{" two" if len(charts) == 2 else ""}">{"".join(charts)}</div>'
