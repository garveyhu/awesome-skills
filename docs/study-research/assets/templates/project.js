/* 项目拆解：一个仓库 / 一个产品。六问：它是什么 · 边界 · 核心概念 · 一次请求怎么走 · 取舍 · 对我有什么用
   写法手册：skill 的 references/blocks.md（每种块怎么写）· 完整样板：assets/samples/gallery
   规矩：每节第一句 .lead 是结论；每条事实标出处（.src a[data-f] 指到代码行）；用不上的块整块删，别留空壳 */
READER.docs["__ID__"] = {
  title: "__TITLE__", kind: "__KIND__",
  codeBase: "",   // 仓库某个 commit 的 blob 前缀，例 https://github.com/org/repo/blob/<完整 commit>/ ；a[data-f="path#L12"] 会自动拼链接
  mindmaps: { concepts: { t: "__TITLE__", c: [
    { t: "对外是什么", c: [{ t: "……" }] },
    { t: "由哪几块组成", c: [{ t: "……" }] },
    { t: "核心概念", c: [{ t: "……" }] },
    { t: "关键取舍", c: [{ t: "……" }] },
    { t: "对我", c: [{ t: "……" }] },
  ]}},
  html: String.raw`
<header class="doc-head">
  <div class="crumbs"><span>__KIND__</span><span>__TITLE__</span></div>
  <h1>__TITLE__</h1>
  <p class="deck">一句话定位：它是「X 版的 Y」。</p>
  <div class="meta-row"><span class="verdict">观望</span><span>吃透档</span><span>读于 __DATE__</span><a href="https://github.com/org/repo">github.com/org/repo</a><span class="mono">commit</span></div>
</header>

<aside class="why"><b>为什么看</b>这次看它是为了……（用户没说就写「我猜你是为了……」）</aside>

<section class="brief">
  <p class="brief-one">一句话：它是什么，替谁省了什么麻烦。</p>
  <dl>
    <div><dt>结论</dt><dd>采用 / 试用 / 观望 / 不采用 + 一句理由</dd></div>
    <div><dt>边界</dt><dd>管什么；不管什么</dd></div>
    <div><dt>怎么跑</dt><dd>输入 → 经过谁 → 输出</dd></div>
    <div><dt>取舍</dt><dd>换来了什么，代价是什么</dd></div>
  </dl>
</section>

<div class="stats"><div class="stat"><b>31</b><span>能一眼说明规模的数</span></div><div class="stat"><b>4.6k</b><span>star</span></div><div class="stat"><b>2.7 万</b><span>行</span></div><div class="stat"><b>17</b><span>……</span></div></div>

<figure class="fig hero">
  <div class="plate"><img src="img/01-hero.png" alt="架构总图">
    <a class="spot" href="#q2" style="--x:50%;--y:40%" data-label="部件：一句话干什么">1</a></div>
  <figcaption><b>图 1</b>整体结构。悬停圆点看每块是什么，点击跳到正文。</figcaption>
</figure>

<section class="sec" id="q1"><h2><span class="no">1</span>它是什么</h2>
<p class="lead">结论句。</p>
<p>没有它的时候大家怎么做、麻烦在哪；它怎么解决。</p>
<figure class="fig"><div class="plate"><img src="img/02-metaphor.png" alt="类比"></div><figcaption><b>图 2</b>类比：……，图里每样东西对应什么。</figcaption></figure>
</section>

<section class="sec" id="q2"><h2><span class="no">2</span>边界</h2>
<p class="lead">结论句。</p>
<!-- 精确的上下文图：Mermaid（亮暗自动重绘）或手写 SVG（figure.arch，节点可悬停跳转，写法见 blocks.md） -->
<figure class="fig"><div class="diagram"><pre class="mermaid">
flowchart LR
    classDef core fill:#E8950F,stroke:#B25A06,stroke-width:2px,color:#1B1205
    classDef base fill:#F4F4F5,stroke:#CFD1D6,stroke-width:1px,color:#0E1014
    U(["调用方"]):::base ==> X["它"]:::core --> D["下游"]:::base
</pre></div><figcaption><b>图 3</b>它和外面谁打交道。</figcaption></figure>
<div class="split"><div><h4>它管</h4><ul><li>……</li></ul></div><div><h4>它不管</h4><ul><li>……</li></ul></div></div>
<h3 id="q2-tree">仓库里有什么</h3>
<pre class="filetree">
repo/
  *core/  # 重点目录（* 标重点）
    main.py  # 一句话说明
  docs/
</pre>
</section>

<section class="sec" id="q3"><h2><span class="no">3</span>核心概念</h2>
<p class="lead">记住一条线：A → B → C。</p>
<figure class="fig mm-fig"><div class="mindmap" data-mm="concepts"></div><figcaption><b>图 4</b>概念导图。点分支收起、展开。</figcaption></figure>
<dl class="glossary"><div><dt>概念</dt><dd>白话解释。<span class="src"><a data-f="path/file.py#L1"></a></span></dd></div></dl>
<details class="guess"><summary>一个能检验理解的问题？</summary><div>答案 + 出处。</div></details>
</section>

<section class="sec" id="q4"><h2><span class="no">4</span>一次请求怎么走</h2>
<p class="lead">结论句。</p>
<!-- 时序：Mermaid sequenceDiagram 或手写 SVG（figure.seq）；分步：ol.steps；关键代码：.walk 代码导读 -->
<ol class="steps"><li><b>第一步</b>做了什么。<span class="src"><a data-f="path/file.py#L1"></a></span></li></ol>
<h3 id="walk">代码导读：……</h3>
<div class="walk" data-start="1" data-file="path/file.py" data-lang="python">
  <div class="walk-chips"><button data-lines="1-2" data-note="这几行在干什么、为什么这么写。">第一段</button></div>
<pre><code>原代码（命令取出的原文，HTML 转义，第一行紧跟 code 标签）</code></pre>
  <p class="walk-note"></p>
</div>
</section>

<section class="sec" id="q5"><h2><span class="no">5</span>取舍</h2>
<p class="lead">结论句。</p>
<div class="table-wrap"><table><thead><tr><th>它的决定</th><th>换来了什么</th><th>代价</th></tr></thead><tbody><tr><td>……</td><td>……</td><td>……</td></tr></tbody></table></div>
<h3 id="q5-alt">和替代品比</h3>
<div class="table-wrap"><table><thead><tr><th></th><th>维度</th><th class="num">star</th><th>许可</th></tr></thead><tbody><tr class="me"><td>它</td><td>……</td><td class="num">—</td><td>—</td></tr></tbody></table></div>
</section>

<section class="sec" id="q6"><h2><span class="no">6</span>对我有什么用</h2>
<blockquote class="pull">一句最想让人记住的结论。</blockquote>
<div class="callout me"><p class="callout-title">落到我手上的事</p><ul class="tasks"><li>可以直接照做的一条</li></ul></div>
</section>

<section class="sec" id="refs"><h2><span class="no">·</span>出处与勘误</h2>
<ul class="refs"><li>源码 @ commit（日期）</li></ul>
<div class="callout"><p class="callout-title">勘误</p>README 说 X，代码里其实是 Y。</div>
</section>
`};
READER.current = READER.current || "__ID__";
