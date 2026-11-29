/* 原理精讲：一个理论 / 算法 / 机制 / 协议。六节：直觉 · 定义与公式 · 一步步看机制 · 算一笔账 · 误解与边界 · 对我有什么用
   写法手册：skill 的 references/blocks.md。公式写 LaTeX：块级 $$…$$、行内 \(…\)（KaTeX 本地渲染）
   分步图解（.stepper）配一组画风一致的生成图：figures/jobs 里第一张定画风，其余 @ref 它 */
READER.docs["__ID__"] = {
  title: "__TITLE__", kind: "__KIND__",
  mindmaps: { idea: { t: "__TITLE__", c: [
    { t: "在解决什么", c: [{ t: "……" }] }, { t: "核心思路", c: [{ t: "……" }] }, { t: "代价", c: [{ t: "……" }] }, { t: "怎么用", c: [{ t: "……" }] },
  ]}},
  html: String.raw`
<header class="doc-head">
  <div class="crumbs"><span>__KIND__</span><span>__TITLE__</span></div>
  <h1>__TITLE__</h1>
  <p class="deck">两句话：它在解决什么，核心思路是什么。</p>
  <div class="meta-row"><span class="verdict use">采用</span><span>吃透档</span><span>读于 __DATE__</span></div>
</header>
<aside class="why"><b>为什么看</b>……</aside>
<section class="brief">
  <p class="brief-one">一句口诀式的结论。</p>
  <dl><div><dt>直觉</dt><dd>一个生活里的类比</dd></div><div><dt>核心公式</dt><dd>公式说的是什么</dd></div><div><dt>常见误解</dt><dd>最容易错的一条</dd></div><div><dt>对我</dt><dd>工程上怎么用</dd></div></dl>
</section>
<figure class="fig hero"><div class="plate"><img src="img/01-hero.png" alt="概念总图"></div><figcaption><b>图 1</b>一图看懂：图里每样东西对应什么。</figcaption></figure>

<section class="sec" id="s1"><h2><span class="no">1</span>直觉</h2>
<p class="lead">结论句。</p>
<p>从读者已经知道的东西讲起；术语第一次出现：<span class="term" tabindex="0" data-def="白话定义">术语</span>。</p>
<div class="callout tip"><p class="callout-title">类比</p>类比本身，以及它在哪里不成立。</div>
</section>

<section class="sec" id="s2"><h2><span class="no">2</span>定义与公式</h2>
<p class="lead">公式里最关键的那一项说明了什么。</p>
<div class="math">$$y = f(x)$$</div>
<p>逐项解释，行内公式写 \(x_i\)。</p>
<details class="guess"><summary>一个能检验理解的问题？</summary><div>答案。</div></details>
</section>

<section class="sec" id="s3"><h2><span class="no">3</span>一步步看机制</h2>
<p class="lead">几张图分别讲什么。</p>
<figure class="fig stepper">
  <div class="stepper-bar">
    <div class="stepper-tabs">
      <button data-n="1" data-img="img/02-step-a.png" data-note="<b>第一步标题</b>这一步的解释。">第一步</button>
      <button data-n="2" data-img="img/03-step-b.png" data-note="<b>第二步标题</b>这一步的解释。">第二步</button>
    </div>
    <span class="stepper-count"></span>
  </div>
  <div class="plate"><img src="img/02-step-a.png" alt="分步示意"></div>
  <p class="stepper-note"></p>
</figure>
</section>

<section class="sec" id="s4"><h2><span class="no">4</span>算一笔账</h2>
<p class="lead">代入真实数字后的结论。</p>
<div class="math">$$2 \times 32 = 64$$</div>
<div class="table-wrap"><table><thead><tr><th>情况</th><th class="num">指标</th></tr></thead><tbody><tr><td>……</td><td class="num">0</td></tr></tbody></table></div>
<div class="callout warn"><p class="callout-title">注意</p>这笔账在工程上意味着什么。</div>
</section>

<section class="sec" id="s5"><h2><span class="no">5</span>误解与边界</h2>
<p class="lead">结论句。</p>
<div class="callout danger"><p class="callout-title">误解：错误说法</p>为什么错，正确的是什么。</div>
</section>

<section class="sec" id="s6"><h2><span class="no">6</span>对我有什么用</h2>
<p class="lead">结论句。</p>
<div class="callout me"><p class="callout-title">清单</p><ul class="tasks"><li>可以直接照做的一条</li></ul></div>
</section>

<section class="sec" id="refs"><h2><span class="no">·</span>出处</h2><ul class="refs"><li>论文 / 官方文档（年份或查阅日期）</li></ul></section>
`};
READER.current = READER.current || "__ID__";
