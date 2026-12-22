# 内容块写法手册

正文写在文章目录的 `content.js` 里：`READER.docs["<id>"] = { title, kind, codeBase?, mindmaps?, html: String.raw\`…\` }`。
`html` 里就是下面这些块的 HTML。活样张：学习库里的「渲染样张」（`study.py init --samples` 装上），每种块都在。

写之前记住三条：
- **不要出现 `${`**（`String.raw` 模板会把它当插值）；反引号写成 `&#96;`。
- 正文默认约 960px，桌面可从左右边缘对称拖动调宽，移动端自适应；图、表、代码、图解遵循版心。图与导图默认完整呈现，细节用共享阅读器全屏放大，不写固定 1200px/min-width 或默认横滚的文章补丁。
- 用不上的块整块删，不留空壳；不给图片加「谁生成的」之类的说明文字。

---

## 页头与开篇

```html
<header class="doc-head">
  <div class="crumbs"><span>项目拆解</span><span>标题</span></div>
  <h1>标题</h1>
  <p class="deck">一句话定位。</p>
  <div class="meta-row"><span class="verdict">观望</span><span>吃透档</span><span>读于 2026-11-29</span><a href="…">github.com/org/repo</a><span class="mono">e120bb7</span></div>
</header>
<aside class="why"><b>为什么看</b>……</aside>
<section class="brief"><p class="brief-one">一句话结论。</p>
  <dl><div><dt>结论</dt><dd>…</dd></div><div><dt>边界</dt><dd>…</dd></div><div><dt>怎么跑</dt><dd>…</dd></div><div><dt>取舍</dt><dd>…</dd></div></dl></section>
<div class="stats"><div class="stat"><b>31</b><span>说明</span></div>…（4 个）</div>
<!-- 数字需要解释时，把 .stat 换成可点开的写法，外层加 tips：<div class="stats tips"><details class="stat"><summary><b>31</b><span>说明</span></summary><div class="stat-tip">怎么来的</div></details>… -->
```
结论标签：`verdict`（观望）· `verdict use`（采用）· `verdict try`（试用）· `verdict no`（不采用）；悬停自动出解释。

## 章节

```html
<section class="sec" id="q1"><h2><span class="no">1</span>它是什么</h2>
<p class="lead">这一节的结论句。</p>
<h3 id="q1-run">小标题（有 id 才进右侧导航）</h3>
…
</section>
```

## 文字

`<b>` 加粗 · `<em>` 荧光重点 · `<code>` · `<kbd>⌘</kbd>` · `<mark>` ·
术语悬停：`<span class="term" tabindex="0" data-def="白话解释">术语</span>` ·
代码出处：`<span class="src"><a data-f="path/file.py#L123"></a></span>`（需要文章的 `codeBase`）·
脚注：`<sup class="fn"><a href="#fn1">1</a></sup>` + 文末 `<div class="footnotes"><ol><li id="fn1">…</li></ol></div>`（悬停预览）·
任务清单：`<ul class="tasks"><li class="done">…</li><li>…</li></ul>` ·
引用：`<blockquote>…<cite>— 出处</cite></blockquote>` · 结论引言：`<blockquote class="pull">…</blockquote>` · 分隔：`<hr>`。

## 提示框与折叠

```html
<div class="callout"><p class="callout-title">说明</p>…</div>      <!-- 另有 tip / warn / danger / me -->
<details class="guess"><summary>一个检验理解的问题？</summary><div>答案</div></details>
<details class="fold"><summary>长细节</summary><div>…</div></details>
```

## 图片

```html
<figure class="fig hero">                       <!-- 总图；普通图去掉 hero -->
  <div class="plate"><img src="img/01-hero.png" alt="…">
    <a class="spot" href="#q2" style="--x:56%;--y:44%" data-label="部件：一句话">1</a></div>
  <figcaption><b>图 1</b>图注：图里每样东西对应什么。</figcaption>
</figure>
<figure class="fig row"><div class="plate"><img …></div><div class="plate"><img …></div><figcaption>…</figcaption></figure>   <!-- 两图并排 -->
```
热点坐标相对图片本身（百分比）。图片默认完整显示，点击由共享阅读器放大；不要在图注插入“左右滑动才能看全”等替代布局修复的说明。拆篇后热点若指向别篇章节，要同步改成可达的跨页链接。

## 分步图解（原理精讲的主力）

```html
<figure class="fig stepper">
  <div class="stepper-bar"><div class="stepper-tabs">
    <button data-n="1" data-img="img/02-step-a.png" data-note="<b>小标题</b>这一步的说明。">短名</button>
    <button data-n="2" data-img="img/03-step-b.png" data-note="…">短名</button>
  </div><span class="stepper-count"></span></div>
  <div class="plate"><img src="img/02-step-a.png" alt="分步示意"></div>
  <p class="stepper-note"></p>
  <figcaption><b>图 2</b>点步骤或按 ← → 切换。</figcaption>
</figure>
```

## 图解

**Mermaid**（流程图 / 时序图 / ER，亮暗自动重绘）：
```html
<figure class="fig"><div class="diagram"><pre class="mermaid">
flowchart TB
    classDef core fill:#E8950F,stroke:#B25A06,stroke-width:2px,color:#1B1205
    classDef svc fill:#2B2F36,stroke:#16181D,stroke-width:1px,color:#FFFFFF
    classDef base fill:#F4F4F5,stroke:#CFD1D6,stroke-width:1px,color:#0E1014
    A(["起点"]):::base --> B["处理"]:::svc ==> C(["结果"]):::core
</pre></div><figcaption><b>图 3</b>…</figcaption></figure>
```
Mermaid 规矩：样式只用 `classDef` + `:::`（属性只用 fill / stroke / stroke-width / color / stroke-dasharray），不用 `%%{init}%%`；中文标签加双引号；节点不放 emoji；flowchart 里不用 note（时序图里可以 `Note over`）；源码里不要出现 `<`。

**剖面架构图**（系统组成、部署层级的首选）：见 `section-diagram.md`。

**手写 SVG 架构图**（节点可悬停聚焦、点击跳段落）：
```html
<figure class="fig arch"><svg viewBox="0 0 720 200" role="img" aria-label="架构图">
  <defs><marker id="ah1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ah"/></marker></defs>
  <text class="a-col" x="20" y="28">分组标题</text>
  <rect class="a-group" x="…" y="…" width="…" height="…" rx="16"/>
  <g class="an core" data-tip="悬停说明" data-go="#q4"><rect x="280" y="70" width="160" height="58" rx="10"/><text x="360" y="95" class="a-t">名字</text><text x="360" y="114" class="a-s">副标题</text></g>
  <path class="ae hot" d="M180,99 L278,99" marker-end="url(#ah1)"/>   <!-- hot = 主路径 -->
</svg><figcaption>…</figcaption></figure>
```
节点：`an`（普通）· `an core`（核心）· `an soft`（虚线）；同页多张 SVG 的 marker id 不要重名。时序图用 `figure.seq`，类名 `sq-actors / sq-life / sq-call / sq-ret / sq-note`（照样张抄）。

**思维导图**（分支可折叠，悬停高亮一支）：在 `content.js` 写数据，正文放容器：
```js
mindmaps: { concepts: { t: "根", c: [ { t: "分支", c: [ { t: "叶子" } ] } ] } },
```
```html
<figure class="fig mm-fig"><div class="mindmap" data-mm="concepts"></div><figcaption><b>图 4</b>…</figcaption></figure>
```

**公式**（KaTeX 本地渲染）：块级 `<div class="math">$$…$$</div>`，行内 `\(…\)`。

## 代码

```html
<pre data-lang="python" data-file="path/file.py" data-ln data-hl="3-4" data-start="120">
原代码（HTML 里的 &lt; &amp; 要转义）
</pre>
```
语言：python / typescript / javascript / tsx / jsx / bash / json / yaml / toml / sql / go / java / diff。`data-ln` 开行号，`data-hl` 高亮行（按 `data-start` 起的真实行号）。
diff：行首 `+` / `-` 自动标绿 / 红。

终端：`<pre data-term="标题">` 里 `$ ` 开头是命令、`# ` 开头是注释、其余是输出（复制按钮只复制命令）。

目录结构：
```html
<pre class="filetree">
repo/
  *core/  # 两格缩进一层；* 标重点；# 后面是注释
    main.py  # 说明
</pre>
```

代码导读（左右不分栏，按钮切换高亮段 + 下方讲解）：
```html
<h3 id="walk">代码导读：……</h3>
<div class="walk" data-start="3268" data-file="runner/server.py" data-lang="python">
  <div class="walk-chips"><button data-lines="3268" data-note="这一行在干什么、为什么。">短名</button>…</div>
<pre><code>原代码，第一行紧跟 code 标签</code></pre>
  <p class="walk-note"></p>
</div>
```

接口说明：
```html
<div class="api"><div class="api-head"><span class="api-m">POST</span><span class="api-p">/v1/x</span><span class="api-d">做什么</span></div>
  <table><thead><tr><th>参数</th><th>说明</th></tr></thead><tbody><tr><td>input<span class="req">必填</span></td><td>…</td></tr></tbody></table></div>
```
方法色：默认绿（POST）· `api-m get` · `api-m del`。

## 结构化

```html
<div class="table-wrap"><table><thead><tr><th>…</th><th class="num">数字列</th></tr></thead><tbody><tr class="me"><td>…</td><td class="num">1</td></tr></tbody></table></div>
<span class="dots5">●●●<span class="off">●●</span></span>                 <!-- 主观打分 -->
<div class="split"><div><h4>它管</h4><ul>…</ul></div><div><h4>它不管</h4><ul>…</ul></div></div>
<div class="cards"><a href="…"><b>标题</b>一句话</a>…</div>
<dl class="glossary"><div><dt>术语</dt><dd>解释</dd></div></dl>
<dl class="kv"><div><dt>键</dt><dd>值</dd></div></dl>
<ol class="steps"><li><b>步骤名</b>说明</li></ol>
<ol class="timeline"><li><time>2026-08</time>事件</li><li class="key"><time>…</time>关键事件</li></ol>
<div class="tabs"><div class="tab-list" role="tablist"><button role="tab">A</button><button role="tab">B</button></div>
  <div class="tab-panel" role="tabpanel">…</div><div class="tab-panel" role="tabpanel" hidden>…</div></div>
```

## 演示卡片与条形对比图

两者外面都包一层 `<div class="mv">`。

**演示卡片**（给人试用的入口，2–6 个）。`wide` 横跨整行、左图右文，留给主推的；其余两张并排。截图用正在干活的画面。口令默认显示圆点，点一下才露出；这只防投屏时被看见，源码里仍是明文，只用于可随时更换的测试账号。
```html
<div class="mv-grid"><figure class="mv-card wide"><a class="shot" href="网址" target="_blank" rel="noopener"><img src="img/a.webp" alt="截图里在做什么" loading="lazy"><span class="open">打开 ↗</span></a>
<figcaption class="cap"><div><b>名称</b><span class="tag new">一个特点</span></div><span>两三句：是什么、能试什么。</span><span class="entry">入口<a class="go" href="网址" target="_blank" rel="noopener">网址</a></span></figcaption></figure>…</div>
<!-- 口令 -->
<label class="pw"><input type="checkbox" aria-label="显示口令"><code class="mask">••••••••</code><code class="real">测试口令</code><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="x" d="M3 3l18 18"/></svg></label>
```

**条形对比图**（耗时、大小、数量；3–6 项，1–3 个系列）。填数据生成，不手算坐标；图前一句话先说结论，副标题写测法。
```python
from bar_chart import bars, row      # scripts/bar_chart.py
html = row(bars("新建和唤醒（秒）", [("新建", 4.7), ("唤醒", 4.6)], sub="从发请求到能执行命令；3～6 次平均", unit="s"),
           bars("文件操作耗时（秒）", [("写 5000 小文件", 1.11, 0.1), ("删除", 0.5, 0.09)], keys=["共享文件夹", "普通容器"], unit="s"))
```

## 选型（领域地图）

```html
<div class="quad-wrap"><div class="quad">
  <span class="ql" style="left:8px;top:6px">左上角说明</span>
  <a class="pt" href="#opt-a" style="--x:22%;--y:24%">选项</a>          <!-- left：标签放左；me：我的方案（强调色） -->
  <div class="ax-x"><span>横轴左</span><span>横轴右</span></div><div class="ax-y"><span>纵轴上</span><span>纵轴下</span></div>
</div></div>
<article class="option" id="opt-a"><h3>1 · 名字</h3><p class="tagline">一句话做法</p>
  <div class="pc"><div><h4>好在哪</h4><ul>…</ul></div><div><h4>坑在哪</h4><ul>…</ul></div></div></article>
<div class="picker" data-tree="tree-唯一id"></div>
<script type="application/json" id="tree-唯一id">{"q": "问题？", "opts": [
  {"a": "答案", "next": {"q": "下一问？", "opts": [{"a": "答案", "go": "#opt-a", "title": "推荐", "say": "理由"}]}},
  {"a": "答案", "go": "#opt-a", "title": "推荐", "say": "理由"}]}</script>
```

## 文末

`<section class="sec" id="refs"><h2><span class="no">·</span>出处与勘误</h2>…</section>`。合集的文章列表与翻篇交给阅读器按 topic/order 管理，不写 SERIES_NAV、第二条导航或本地 TOC monkey patch。

## 合集与拆篇

技术主题由 `library.json.topics` 声明，写作类型仍用 kinds。每篇 `doc.json` 写 `topic` 与整数 `order`，CLI 用 `new ... --topic <id>`（自动排末尾）。`site.json` 设 `collection:true` 与入口 `entry`；schema 见 SKILL.md「合集」。

长篇六节可按 q1/q2（认识与边界）、q3/q4（机制与接入）、q5/q6（选型与验证）自然拆，不机械把六问套进每个小篇。原篇 ID 保留为第一篇；保留章节 ID、源码版本、证据、例子、图片与研究/评审记录。refs 可每篇复制；图片可相对引用第一篇资源。跨页用 `../<id>/index.html#<原章节ID>`，兼容离线与部署；原来的 `#q4` 若已不在本篇，要改到实际归属文章。

迁移先保存 dry-run 路径/文件哈希清单，再复制与校验，不删除历史。UI 统一修 skill reader，正文只装内容。
