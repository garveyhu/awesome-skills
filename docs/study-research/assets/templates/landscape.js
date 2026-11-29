/* 领域地图：一个方向上的几种做法 / 一次选型。六节：在解决什么问题 · 全景 · 逐个看 · 横向对比 · 怎么选 · 对我有什么用
   写法手册：skill 的 references/blocks.md。象限图位置是数据（--x/--y 百分比）；选型问答的树写在 script[type=application/json] */
READER.docs["__ID__"] = {
  title: "__TITLE__", kind: "__KIND__",
  html: String.raw`
<header class="doc-head">
  <div class="crumbs"><span>__KIND__</span><span>__TITLE__</span></div>
  <h1>__TITLE__</h1>
  <p class="deck">一句话列出几种做法。</p>
  <div class="meta-row"><span class="verdict use">采用</span><span>吃透档</span><span>读于 __DATE__</span></div>
</header>
<aside class="why"><b>为什么看</b>要为哪件事做选择。</aside>
<section class="brief">
  <p class="brief-one">选哪条路，先看哪一两件事。</p>
  <dl><div><dt>几种做法</dt><dd>A · B · C</dd></div><div><dt>最成熟</dt><dd>……</dd></div><div><dt>怎么选</dt><dd>一句规则</dd></div><div><dt>对我</dt><dd>结论</dd></div></dl>
</section>
<figure class="fig hero"><div class="plate"><img src="img/01-hero.png" alt="全景地图">
  <a class="spot" href="#opt-a" style="--x:50%;--y:30%" data-label="做法 A：一句话">1</a></div>
  <figcaption><b>图 1</b>几条路一张图，点圆点跳到对应选项。</figcaption></figure>

<section class="sec" id="s1"><h2><span class="no">1</span>在解决什么问题</h2>
<p class="lead">问题的一句话定义。</p>
<p>为什么最近冒出这么多做法；几种做法的区别在于「哪些事由谁来做」。</p>
</section>

<section class="sec" id="s2"><h2><span class="no">2</span>全景</h2>
<p class="lead">两根轴分别看什么；我落在哪。</p>
<div class="quad-wrap"><div class="quad">
  <span class="ql" style="left:8px;top:6px">左上</span><span class="ql" style="right:8px;top:6px">右上</span>
  <a class="pt" href="#opt-a" style="--x:25%;--y:70%">做法 A</a>
  <a class="pt me left" href="#s6" style="--x:80%;--y:40%">我的方案</a>
  <div class="ax-x"><span>横轴左</span><span>横轴右</span></div><div class="ax-y"><span>纵轴上</span><span>纵轴下</span></div>
</div></div>
</section>

<section class="sec" id="s3"><h2><span class="no">3</span>逐个看</h2>
<p class="lead">每张卡回答三件事：怎么做、好在哪、坑在哪。</p>
<article class="option" id="opt-a"><h3>1 · 做法 A</h3><p class="tagline">代表项目 + 一句话做法</p>
  <div class="pc"><div><h4>好在哪</h4><ul><li>……</li></ul></div><div><h4>坑在哪</h4><ul><li>……</li></ul></div></div></article>
</section>

<section class="sec" id="s4"><h2><span class="no">4</span>横向对比</h2>
<p class="lead">没有一条路全赢。</p>
<div class="table-wrap"><table><thead><tr><th></th><th>开箱即用</th><th>维度</th><th>许可</th></tr></thead><tbody>
  <tr><td>做法 A</td><td><span class="dots5">●●●<span class="off">●●</span></span></td><td>……</td><td>……</td></tr>
  <tr class="me"><td>我的方案</td><td><span class="dots5">●●<span class="off">●●●</span></span></td><td>……</td><td>—</td></tr></tbody></table></div>
</section>

<section class="sec" id="s5"><h2><span class="no">5</span>怎么选</h2>
<p class="lead">回答两三个问题就能落到一条路上。</p>
<div class="picker" data-tree="tree-__ID__"></div>
<script type="application/json" id="tree-__ID__">{"q": "第一个问题？", "opts": [
  {"a": "答案 1", "next": {"q": "第二个问题？", "opts": [{"a": "答案", "go": "#opt-a", "title": "推荐 A", "say": "理由"}]}},
  {"a": "答案 2", "go": "#opt-a", "title": "推荐 A", "say": "理由"}]}</script>
</section>

<section class="sec" id="s6"><h2><span class="no">6</span>对我有什么用</h2>
<p class="lead"><span class="verdict use">采用</span> 一句话。</p>
<div class="callout me"><p class="callout-title">落到我的事上</p><ul><li>……</li></ul></div>
</section>

<section class="sec" id="refs"><h2><span class="no">·</span>出处</h2><ul class="refs"><li>…（星数 / 日期注明查询日期）</li></ul></section>
`};
READER.current = READER.current || "__ID__";
