/* 渲染样张：每种内容块各演示一遍。改了阅读器样式后，study.py init --samples 装进学习库打开验收（亮 / 暗都看） */
READER.docs["_gallery"] = {
  title: "渲染样张", kind: "方法",
  codeBase: "https://github.com/HarnessRouter/harnessrouter/blob/e120bb7bc51734e77ecad5f52185bb2e0f76035d/",
  mindmaps: { kinds: { t: "讲解页", c: [
      { t: "项目拆解", c: [ { t: "六问" }, { t: "架构总图 + 热点" }, { t: "代码导读" } ] },
      { t: "原理精讲", c: [ { t: "直觉 → 公式" }, { t: "分步图解" }, { t: "算一笔账" } ] },
      { t: "领域地图", c: [ { t: "全景象限" }, { t: "对比矩阵" }, { t: "问答选型" } ] },
    ]}},
  html: String.raw`
<header class="doc-head">
  <div class="crumbs"><span>方法</span><span>渲染样张</span></div>
  <h1>渲染样张</h1>
  <p class="deck">讲解页能用到的每一种内容块都在这里演示一遍。改样式后先翻这一页，确认没有哪种块被改坏。</p>
  <div class="meta-row"><span class="verdict use">验收用</span><span>共 40 余种块</span><span>亮 / 暗两种主题都要看</span></div>
</header>

<section class="sec" id="g1">
<h2><span class="no">1</span>文字</h2>
<p class="lead">每节第一句是结论，用加粗的大一号字，读不完也能拿走要点。</p>
<p>正文 16px、行高 1.85，一行约 40 个汉字。可以有 <b>加粗</b>、<em>重点荧光</em>、<code>inline_code()</code>、按键 <kbd>⌘</kbd> <kbd>K</kbd>、<a href="#g1">链接</a>、悬停解释的 <span class="term" tabindex="0" data-def="术语悬停出白话解释，键盘聚焦也能看。">术语</span>，以及脚注<sup class="fn"><a href="#gfn1">1</a></sup>。</p>
<ul>
  <li>无序列表第一项</li>
  <li>第二项，带嵌套
    <ul><li>嵌套一层</li><li>嵌套第二条</li></ul>
  </li>
</ul>
<ol><li>有序列表</li><li>数字跟随主题色</li></ol>
<ul class="tasks"><li class="done">已经做完的事</li><li class="done">也做完了</li><li>还没做的事</li></ul>
<blockquote>普通引用：别人说的话，或需要和正文区分开的材料。<cite>—— 出处，2026</cite></blockquote>
<blockquote class="pull">结论式引言：一页里最想让人记住的一句话。</blockquote>
</section>

<section class="sec" id="g2">
<h2><span class="no">2</span>提示框与折叠</h2>
<p class="lead">五种提示框，颜色只在小圆点上，不抢正文。</p>
<div class="callout"><p class="callout-title">说明</p>中性的补充信息。</div>
<div class="callout tip"><p class="callout-title">技巧</p>可以直接照做的建议。</div>
<div class="callout warn"><p class="callout-title">注意</p>容易踩的坑。</div>
<div class="callout danger"><p class="callout-title">别这么做</p>会出事的做法。</div>
<div class="callout me"><p class="callout-title">对我</p>落到我手上哪件事。</div>
<details class="guess"><summary>先猜一下：问题露在外面</summary><div>答案点开才看到。</div></details>
<details class="fold"><summary>普通折叠：长细节收起来</summary><div>不影响主线阅读的细节放这里。</div></details>
</section>

<section class="sec" id="g3">
<h2><span class="no">3</span>代码</h2>
<p class="lead">代码块带语言、文件名、复制按钮；可以开行号、高亮几行；终端命令单独一种样式。</p>
<pre data-lang="typescript" data-file="src/router.ts" data-ln data-hl="4-6">
import { Harness } from "./harness";

export async function route(input: string, id = "claude-code") {
  const h = await Harness.load(id);          // 读配置
  const session = await h.resume(input);     // 续上一轮
  return session.stream({ partial: false }); // 一段一段推
}
</pre>
<pre data-lang="diff" data-file="runner/server.py">
-    cmd += ["--disallowedTools", ",".join(off)]
+    perms["deny"] = names   # 跳过权限时 flag 会失效，改写 settings.json
</pre>
<pre data-lang="yaml" data-file="harness.yaml">
base: claude-code
model: claude-sonnet
skills: [docs-reader, sql]
budget: { usd_per_turn: 0.5 }
</pre>
<pre data-term="终端">
$ curl -sS localhost:3000/api/harness/v1/responses -d @body.json
{"id":"resp_01HZX…","status":"completed"}
</pre>
</section>

<section class="sec" id="g4">
<h2><span class="no">4</span>图</h2>
<p class="lead">图片和正文同宽、限高、点开放大；精确的关系用 Mermaid 或手写 SVG。</p>
<figure class="fig row">
  <div class="plate"><img src="img/step-1.jpg" alt="不缓存"></div>
  <div class="plate"><img src="img/step-2.jpg" alt="有缓存"></div>
  <figcaption><b>图 1</b>两图并排：左边不缓存，右边有 KV Cache。</figcaption>
</figure>
<figure class="fig">
<div class="diagram"><pre class="mermaid">
sequenceDiagram
    participant U as 调用方
    participant G as Gateway
    participant R as Runner
    U->>+G: POST /v1/responses
    G->>+R: /turn
    alt 需要问人
        R-->>G: input_required
        G-->>U: input_request
    else 正常完成
        R-->>-G: 事件流
        G-->>-U: response.completed
    end
    Note over G,R: 断线不取消，结果照样存下
</pre></div>
<figcaption><b>图 2</b>Mermaid 时序图：备注框已改成中性色，切暗色会重新绘制。</figcaption>
</figure>
<figure class="fig mm-fig">
  <div class="mindmap" data-mm="kinds"></div>
  <figcaption><b>图 3</b>思维导图：三类讲解页。</figcaption>
</figure>
<p>公式用 KaTeX 本地渲染，行内 \(O(n^2)\) 和块级都支持：</p>
<div class="math">$$\mathrm{Attention}(Q,K,V)=\mathrm{softmax}\!\left(\frac{QK^{\top}}{\sqrt{d_k}}\right)V$$</div>
</section>

<section class="sec" id="g5">
<h2><span class="no">5</span>结构化</h2>
<p class="lead">表格、卡片、时间线、步骤、标签页、目录树、接口说明，覆盖选型和拆解里的常见结构。</p>
<div class="stats"><div class="stat"><b>12.2</b><span>GB · 10 万 token 的缓存</span></div><div class="stat"><b>128</b><span>KB · 每个 token</span></div><div class="stat"><b>×4</b><span>GQA 省下的</span></div><div class="stat"><b>0.1×</b><span>缓存命中价（示意）</span></div></div>
<div class="table-wrap"><table>
  <thead><tr><th>模型</th><th class="num">层数</th><th class="num">KV 头</th><th class="num">每 token</th><th>评价</th></tr></thead>
  <tbody>
  <tr><td>Llama 3 8B</td><td class="num">32</td><td class="num">8</td><td class="num">128 KB</td><td><span class="dots5">●●●●<span class="off">●</span></span></td></tr>
  <tr class="me"><td>我的本地选择</td><td class="num">32</td><td class="num">8</td><td class="num">128 KB</td><td><span class="dots5">●●●<span class="off">●●</span></span></td></tr>
  </tbody>
</table></div>
<div class="cards">
  <a href="#g1"><b>项目拆解</b>一个仓库或产品：六问 + 代码导读。</a>
  <a href="#g4"><b>原理精讲</b>一个机制：直觉 → 公式 → 分步图。</a>
  <a href="#g6"><b>领域地图</b>一个方向的几种做法：怎么选。</a>
</div>
<ol class="timeline"><li><time>第 1 天</time>建好学习库</li><li class="key"><time>第 2 天</time>跑通第一篇</li><li><time>第 7 天</time>复盘改 SOP</li></ol>
<ol class="steps"><li><b>第一步</b>说明这一步做什么。</li><li><b>第二步</b>步骤之间有竖线串起来。</li></ol>
<div class="tabs"><div class="tab-list" role="tablist"><button role="tab">方案 A</button><button role="tab">方案 B</button></div>
  <div class="tab-panel" role="tabpanel"><dl class="kv"><div><dt>做法</dt><dd>方案 A 的内容</dd></div><div><dt>代价</dt><dd>代价说明</dd></div></dl></div>
  <div class="tab-panel" role="tabpanel" hidden><dl class="kv"><div><dt>做法</dt><dd>方案 B 的内容</dd></div></dl></div></div>
<pre class="filetree">
261129-tech-learning/
  *index.html  # 入口：我的技术雷达
  sop/  # 怎么做
    README.md
    kit/templates/  # 模板
  work/runs/  # 每学一个一份
</pre>
<div class="api"><div class="api-head"><span class="api-m get">GET</span><span class="api-p">/v1/responses/{id}</span><span class="api-d">查一轮的结果</span></div>
  <table><thead><tr><th>参数</th><th>说明</th></tr></thead><tbody><tr><td>id<span class="req">必填</span></td><td>上一轮返回的 <code>resp_…</code></td></tr></tbody></table></div>
<div class="footnotes"><ol><li id="gfn1">脚注：悬停上标能直接预览这里的内容。</li></ol></div>
</section>

<section class="sec" id="g6">
<h2><span class="no">6</span>图解与选型</h2>
<p class="lead">分步图解、带热点的总图、可悬停的架构图、象限图、选项卡片、问答选型器。</p>
<figure class="fig hero">
  <div class="plate"><img src="img/hero.jpg" alt="总图">
    <a class="spot" href="#g6" style="--x:43%;--y:31%" data-label="热点：悬停出说明，点击跳正文">1</a>
    <a class="spot" href="#g6" style="--x:73%;--y:50%" data-label="热点可以放很多个">2</a></div>
  <figcaption><b>图 4</b>带热点的总图。</figcaption>
</figure>
<figure class="fig stepper">
  <div class="stepper-bar">
    <div class="stepper-tabs">
      <button data-n="1" data-img="img/step-1.jpg" data-note="<b>不缓存</b>每一步都把前面的字重算一遍。">不缓存</button>
      <button data-n="2" data-img="img/step-2.jpg" data-note="<b>有 KV Cache</b>旧字从缓存读，每步只算新字。">有缓存</button>
      <button data-n="3" data-img="img/step-3.jpg" data-note="<b>跨请求复用</b>开头一模一样的部分只算一次。">跨请求</button>
      <button data-n="4" data-img="img/step-4.jpg" data-note="<b>改一个字</b>改动点之后全部重算。">改一个字</button>
    </div>
    <span class="stepper-count"></span>
  </div>
  <div class="plate"><img src="img/step-1.jpg" alt="分步示意"></div>
  <p class="stepper-note"></p>
  <figcaption><b>图 5</b>分步图解：点步骤或按 ← → 切换。</figcaption>
</figure>
<figure class="fig arch">
<svg viewBox="0 0 720 200" role="img" aria-label="架构图">
  <defs><marker id="gah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="ah"/></marker></defs>
  <g class="an" data-tip="调用方：悬停出说明" data-go="#g6"><rect x="20" y="70" width="160" height="58" rx="10"/><text x="100" y="95" class="a-t">调用方</text><text x="100" y="114" class="a-s">产品后端</text></g>
  <g class="an core" data-tip="核心部件：点击跳到相关段落" data-go="#g6"><rect x="280" y="70" width="160" height="58" rx="10"/><text x="360" y="95" class="a-t">网关</text><text x="360" y="114" class="a-s">会话 · 翻译</text></g>
  <g class="an" data-tip="下游" data-go="#g6"><rect x="540" y="70" width="160" height="58" rx="10"/><text x="620" y="95" class="a-t">执行端</text><text x="620" y="114" class="a-s">起 agent</text></g>
  <path class="ae hot" d="M180,99 L278,99" marker-end="url(#gah)"/><path class="ae" d="M440,99 L538,99" marker-end="url(#gah)"/>
</svg>
<figcaption><b>图 6</b>手写 SVG 架构图：节点悬停聚焦、点击跳转。</figcaption>
</figure>
<div class="quad-wrap"><div class="quad">
  <span class="ql" style="left:8px;top:6px">开箱即用 · 单机</span><span class="ql" style="right:8px;top:6px">开箱即用 · 多机</span>
  <a class="pt" href="#opt-g1" style="--x:22%;--y:24%">SDK 直连</a>
  <a class="pt" href="#opt-g1" style="--x:26%;--y:80%">统一网关</a>
  <a class="pt left" href="#opt-g1" style="--x:84%;--y:78%">每机常驻程序</a>
  <a class="pt me left" href="#g6" style="--x:80%;--y:42%">我的方案</a>
  <div class="ax-x"><span>单机</span><span>多台机器</span></div><div class="ax-y"><span>开箱即用</span><span>自己拼</span></div>
</div></div>
<article class="option" id="opt-g1"><h3>1 · 选项卡片</h3><p class="tagline">代表项目 + 一句话做法；被链接跳到时自动描边。</p>
  <div class="pc"><div><h4>好在哪</h4><ul><li>官方维护</li><li>功能最全</li></ul></div><div><h4>坑在哪</h4><ul><li>每家各写一套</li></ul></div></div></article>
<div class="picker" data-tree="gtree"></div>
<script type="application/json" id="gtree">{"q": "agent 跑在几台机器上？", "opts": [
  {"a": "一台", "next": {"q": "要支持几家 agent？", "opts": [{"a": "只要两家", "go": "#opt-g1", "title": "SDK 直连", "say": "官方接口功能最全。"}, {"a": "很多家", "go": "#opt-g1", "title": "统一网关", "say": "一个接口换 agent 只改 id。"}]}},
  {"a": "很多台", "go": "#opt-g1", "title": "每机常驻程序", "say": "执行端只往外连，中心不用进内网。"}]}</script>
</section>
`};
READER.current = READER.current || "_gallery";
