---
name: study-research
description: >-
  学一样新东西（开源项目 / 产品 / 技术原理 / 论文 / 一个领域的选型），用 Claude 快速调研并产出一篇
  顶级阅读体验的 HTML 讲解页，收进本机「学习库」：亮暗双主题、左目录树 + 右本页导航（可拖宽、可收起）、
  ⌘K 全文搜索、思维导图、Mermaid、可交互架构图、代码导读、分步图解、KaTeX 公式、生成图配图。
  三类模板（项目拆解 / 原理精讲 / 领域地图）× 三档深度（速览 / 吃透 / 深挖），子智能体并行调查、
  主会话核对出处、Codex 后台出图。Use when the user says 学一下 X / 调研一下 X / 帮我调研 X / 速览一下 X / 深挖 X / 研究一下这个项目 /
  拆解这个产品 / 讲透这个原理 / 帮我做选型地图 / 把 X 整理成讲解页 / study X / research X / research this repo,
  or wants to add to or maintain their study library (学习库) and its reading template.
---

# study-research · 学一样东西，产出一篇好读的讲解页

一句话：**Claude 负责查、读、核对、画、写；人负责读。每条说法能追到出处，图负责一眼看懂，正文负责精确。**

## 1 学习库在哪

所有讲解页都收在一个「学习库」目录里。学习库的首页是一个**文档门户**（卡片 / 列表、搜索、按库 / 类型 / 标签筛选），**只管索引，不管文档怎么写**——任何目录里放一个 `doc.json` 就会被登记进来，不论那篇是用本 skill 的阅读器写的、手写 HTML，还是别的框架导出的站点。用阅读器写的文章还有左边目录树、⌘K 跨文章全文搜。
门户有两种用法：没登记门户时，库根自带一个只含本库的 `index.html`；用 `study.py hub <门户目录>` 登记后，库根不再生成首页，由门户目录汇总多个库（见第 5 节）。
先查重并复用同领域合集：AI 技术概念统一在一个 Bench，增加技术 topic 或文章，不按技术/单篇另建 Bench。新系列才按用户工作区约定放进独立 Bench（例如 `Bench/YYMMDD-ai-tech-concepts`），用合集入口管理，不要每篇都新建门户卡。已有 `_study` 单篇库继续兼容，不擅自改默认库或迁移其他内容。

```
_study/
├── portal/registry.js · json           ← 本库登记表（生成物；门户读它）
├── index.html                          ← 单库首页（生成物；登记到门户后不生成）
├── site.json                           ← 库名 / 简介 / id / owner（手改；id、owner 用于登记到门户）
├── library.json                        ← 技术主题 topics + 写作模板 kinds（手改）
├── library.js · reader/                ← 阅读器的全库目录数据与样式脚本（生成物）
└── docs/
    ├── 261129-study-harnessrouter/       ← 一次学习一个目录：日期-study-主题（领域选型用 research）
    │   ├── doc.json                      ← 登记信息（唯一来源：标题、摘要、类型、标签、结论、日期、封面、路由）
    │   ├── index.html · content.js       ← 讲解页（content.js 是正文，index.html 是生成的外壳）
    │   ├── img/ · figures/jobs/          ← 生成图与出图提示词
    │   ├── raw/                          ← 子智能体原始报告
    │   └── lab/                          ← 要动手验证时的代码（可选）
    ├── _gallery/                         ← 渲染样张（--samples 装上，hidden 不上首页）
    └── _free/                            ← 自由格式示例：手写 HTML + doc.json，演示别人的文档怎么接入
```
学完要真动手做事（写原型、落方案），按用户的工作区习惯另开项目目录，再链接回这篇讲解页。

```bash
S=<本 skill 目录>/scripts/study.py        # 下文都用 $S 指它；python3 标准库即可
python3 $S where                           # 看本机学习库在哪
python3 $S init <目录> --samples   # 本机第一次用：建库 + 装「渲染样张」，并记住位置
python3 $S hub <门户目录> --id <库id> --owner <名字>   # 可选：登记到门户（之后每次 build 自动更新登记）
```

位置查找顺序：`--lib` > 环境变量 `STUDY_RESEARCH_LIBRARY` > `$XDG_CONFIG_HOME/study-research/config.json`（未设时为 `~/.config`）。
`where` 报「还没有学习库」时，问用户放哪再 `init`，不要自己挑目录。

### 合集：一个门户入口，主题内多篇文章

```json
// site.json
{"id":"ai-tech", "title":"AI 技术概念", "description":"合集摘要", "collection":true,
 "entry":"docs/261130-research-agent-stack/index.html"}
// library.json（kinds 保留原有写作模板配置）
{"topics":[{"id":"overview","title":"总览","icon":"map"},{"id":"a2a","title":"A2A"}], "kinds":[...]}
// 每篇 doc.json 增加
{"title":"A2A 怎样跟踪任务？", "topic":"a2a", "order":2}
```

- `site.entry` 必须准确匹配一篇可见文章的入口；缺失或指向 hidden 草稿会报错，不泄漏草稿标题。
- 点击顶部主题名称直达该主题按 `order` 排在首位的可见文章，点击旁边的箭头才展开文章列表；左树只列当前 topic 的文章，右侧是当前文章内目录。`kind` 只表示写法，不代替技术分类。
- 同一主题文章多（约 6 篇以上）时，在 `doc.json` 加可选的 `section`（如 `"section":"怎么用"`）：左树和顶部菜单按 `order` 排序，相邻且同名的归成一类（左树是可折叠分类，顶部菜单是小标题）；不写就平铺。
- 桌面本页目录默认宽 256–288px。拖它靠正文的一侧调宽，方向键可微调，双击恢复默认；宽度与正文设置分别保存。适中窗口会限制最大宽度以留出正文空间，窄屏继续使用原响应式布局。
- `portal.py build` 返回完整扫描结果供阅读器收录所有可见文章与全文搜索，但 `portal/registry.*` 对合集只登记一张入口卡。封面继承入口文章，SVG 无需 PIL 转换。
- 新文必须先选择/指定 library.json 中的 topic：`new ... --topic a2a`；篇序自动接在该主题末尾（包括草稿），也可 `--order 2`。无 topics 的旧单篇库仍可不填。
- `library.js` 传递 `topics`、`collection`、`landingId` 及每篇的 `topic/order`；hidden 不进入目录与搜索。
- 拆篇先按完整章节分组，保留出处、图、raw 与评审记录，修正跨文档锚点；不要注入 series-nav、本地强制横滚 CSS 或 reader monkey patch。
- 正文图片与受支持的 SVG 图共用深色灯箱：全图居中，图注跟随，支持放大、点遮罩或按 Esc 关闭。文章壳由生成器从门户的 `assets/portal/favicon.svg` 内嵌书本图标，页眉和浏览器标签页共用这份来源，离线也生效。
- 仅本地构建、不登记门户：`python3 $S --lib <合集目录> build --no-hub`。这不会读取/改写全局 hub 或默认库；它不复制 reader，首次需在该库受控复制 `assets/reader`。注册、网关和旧 URL 迁移另行授权，不用全库 upgrade 代替。

## 2 先判类型和档

| 学的是 | 类型（`--kind`） | 六节 |
|---|---|---|
| 一个仓库 / 产品 / 具体对象 | 项目拆解 | 它是什么 · 边界 · 核心概念 · 一次请求怎么走 · 取舍 · 对我有什么用 |
| 一个原理 / 算法 / 协议 / 概念 | 原理精讲 | 直觉 · 定义与公式 · 一步步看机制 · 算一笔账 · 误解与边界 · 对我有什么用 |
| 一个方向上的几种做法 | 领域地图 | 在解决什么问题 · 全景 · 逐个看 · 横向对比 · 怎么选 · 对我有什么用 |

分类名可在库的 `library.json` 的 `kinds` 里改（非技术主题换一套名字），模板按 `template` 字段对应。

| 档 | 用户说 | 产出 |
|---|---|---|
| 速览 | 「速览一下 X」 | 页头 + 速览卡 + 一张总图，正文六节可只留结论句 |
| 吃透（默认） | 「学一下 X」「调研一下 X」 | 完整六节，3–5 张生成图 |
| 深挖 | 「深挖 X 的某某」 | 在已有文章下再开一篇（常是原理精讲），要动手就在文章目录开 `lab/` |

方法论、六问为什么这么定、研究依据 → `references/method.md`。

## 3 一次怎么跑（吃透档）

**0 · 起头。** 用户给出学什么 + 为什么看（一句，可省；省了就推测，写成「我猜你是为了……」放页顶）。
```bash
python3 $S new <英文主题> --kind 项目拆解 --title "标题" --topic <技术主题ID>   # 合集必须选 topic；旧无 topics 单篇库可省略
```
GitHub 仓库先 clone 到用户惯用目录，记下 commit；文章里的代码出处都指这个 commit。

**1 · 并行调查**（派子智能体，任务书在 `references/prompts/`，填好占位符直接派）：

| 类型 | 派哪几路 |
|---|---|
| 项目拆解 | `1-外围`（作者 / 健康度 / 口碑 / 替代品）+ `2-地图`（部件 / 概念 / 扩展点）+ `3-链路`（一条请求追到底） |
| 原理精讲 | `4-资料`；有参考实现再加 `2-地图` |
| 领域地图 | `5-选项`；要细看某个选项就对它派 `1-外围` |

原始报告存进文章目录的 `raw/`。速览档只派一路。

**2 · 核对**（主会话，不可省）：代码说法至少抽 3 条打开源码对行号；公式和数字追到出处；几路矛盾以源码 / 原始论文为准；README 和代码对不上的写进「勘误」。

**3 · 规划图位，后台出图**（细则 `references/figures.md`）：写 `figures/jobs/*.txt`，然后
```bash
python3 $S figures <id>        # 放后台跑，别等；需要 codex-image-gen skill
```

**4 · 写正文**（和出图同时）：编辑文章目录的 `content.js`，按模板六节填。每种内容块怎么写 → `references/blocks.md`；**动笔前先读 `references/reading.md`**（图文节奏、怎么说人话、交付自查）。
- 画方案图先按受众和信息密度选画法（用法切换图 / 剖面架构图 / 分层职责图 / 全景海报）；讲系统组成、部署层级时用剖面架构图 → `references/section-diagram.md`，不要用卡片堆叠或整页表格代替。
- 每节第一句 `.lead` 是结论；每条事实标出处（代码带行号）；精确信息用 Mermaid / SVG / 表格 / KaTeX，不交给生成图。
- 每节一个「先猜一下」折叠块（问题露出、答案折叠）。
- 正文不放干扰阅读的说明文字：图片不标「谁生成的」，按钮能用图标就不用文字。

**5 · 核图、加热点、浏览器验收：**
- 逐张打开生成图：对题、无错字、没串图（不对就改提示词 `figures <id> --only 名字 --force`）。
- 总图加热点：按图里部件的位置填 `--x/--y` 百分比（相对图片本身）。
- `python3 $S check <id>`：亮 / 暗两种主题截图 + 报脚本错误、坏图、公式错误、Mermaid 未渲染。**看截图**，不只看通过。

**6 · 收尾：**
```bash
python3 $S set <id> verdict=观望 summary="一句话结论" tags=a,b   # 写进 doc.json；结论：采用 / 试用 / 观望 / 不采用
```
**发布要用户点头**：`new` 建的文章是草稿（`doc.json` 带 `hidden: true`），不写进登记表和目录数据，门户首页、阅读器目录树、翻页和全文搜索里都看不到；门户经 nginx 托管时草稿对外 404，只有门户 `libraries.json` 的 `preview_hosts` 里的域名能直接打开文章网址预览。把网址给用户看（`new` 会打印预览网址；`where` 列出门户的团队网址和本人预览网址，来自门户 `libraries.json` 的 `site.url` / `site.preview_url`）；用户明确说可以分享后再发布：
```bash
python3 $S publish <id>          # 去掉 hidden、status=done，门户上出现；撤回用 --undo
```
结论改变了用户别处的方案文档，去那边改；值得长期记住的决定按用户的记忆约定记下。

## 4 规矩

- **以源码 / 原始出处为准**；拿不准写「推测」；不编数字、不编论文。
- **写版本**：页头写 commit 或查阅日期。
- **不复述 README**：讲内部怎么跑、为什么这么设计。
- **图只画两层**：总图看整体，细节进时序图 / 分步图。
- **说人话**：术语保留，第一次出现用 `.term` 或顺带一句白话；图文结合、不堆字，细则见 `references/reading.md`。
- **生成图出在文章自己的 `img/`**，不要出到会自动推送的公开仓库。
- 学习库里的 `index.html`、`portal/`、`library.js`，门户里的 `index.html`、`hub/`、每篇的 `index.html`、`reader/` 都是生成物，**别手改**：改正文改 `content.js`，改标题 / 结论 / 标签改 `doc.json`（或 `study.py set`），改样式改 skill。

## 5 分享与部署

**单篇分享 → 单个 HTML：**
```bash
python3 $S export <id> [--out 文件]   # 样式 / 脚本 / 字体 / 图片全内嵌，双击离线打开，可直接发给别人
```
有 playwright 时 Mermaid 会预先画成亮 / 暗两套 SVG（不带 5.7 MB 的库）；有公式才内嵌 KaTeX；图片会压成 JPEG。导出版保留亮暗切换、本页导航、导图、代码导读等交互，只少了全库目录树。

**多个库 → 文档门户：** 门户是纯静态文件，没有后端，双击 `index.html` 就能看（file://），放到任何静态托管上也一样。门户和阅读器解耦：`scripts/portal.py` 只扫 `doc.json`、生成登记表和首页，可以单独拿去给任何文档目录用。

两层登记，门户**不扫描任何目录**：
1. 库：`portal.py build <库>` 扫描库内各目录的 `doc.json` → `<库>/portal/registry.json` + `registry.js`。
2. 门户：门户目录的 `libraries.json` 列出各库（`id`、`name`、`owner`、`base`、`url`）。`base` 是库根相对门户的路径（本地双击打开用），或一个 http(s) 网址；`url` 是经网址打开时的路径 `/<id>/`，登记时自动生成，`hub build` 同时生成门户目录下的 `.nginx.conf`（`/<id>/` → 库目录），由托管门户的 nginx include，网址里不出现磁盘路径。文章网址是 `/<id>/<文章>/`（不带 `docs/`），为此登记了门户的库每篇会多一个生成的 `web.html` 外壳，nginx 优先返回它。门户打开时按清单逐个读各库的登记表。库内文档增删改只需重建那个库，门户不用动。
3. 库怎么进清单：库自己登记。`study.py hub <门户>` 记下门户位置，之后每次 `study.py build` 都会更新本库在 `libraries.json` 里的条目；别的文档目录用 `portal.py hub add <门户> <库>`。也可以直接手改 `libraries.json`，改完跑 `portal.py hub build <门户>`。

`libraries.json` 是唯一手改的文件；`hub/libraries.js` 是它的副本，因为本地双击打开时浏览器不让页面读 json。经 http 打开时门户直接读 json。地址栏 `#lib=<id>&kind=<类型>&tag=<标签>` 可分享筛选结果，旧单篇库的阅读器顶栏「总览」和类型链接会带着本库的 `#lib=` 跳回门户；合集顶栏使用本库总览入口与技术主题下拉。

同事接入一篇文档 = 在自己的文档目录（任意框架、任意样式）放一个 `doc.json`：
```json
{ "title": "标题", "summary": "一句话", "kind": "类型", "tags": ["标签"], "author": "名字",
  "date": "2026-11-29", "cover": "img/cover.png", "entry": "index.html", "route": "/my-doc" }
```
只有 `title` 必填；`entry` 默认 `index.html`；原生 HTML 需要保留自己的布局时可以加 `"standalone": true`，即使另有 `content.js` 供合集搜索，`build` 也不覆盖原生页面；`route` 是部署后的短路由；`hidden: true` 不上首页（阅读器目录树、翻页、全文搜索也不收）；文档在别处托管（如 Docusaurus 站点挂在门户的 `/handbook/` 下）时写 `"url": "/handbook/"`，首页直接链过去。

```bash
P=<本 skill 目录>/scripts/portal.py
python3 $P check <库>            # 查登记：缺标题、入口不存在、路由重复、日期格式
python3 $P build <库> [--standalone]   # 扫描 → portal/registry.json + 封面缩略图；--standalone 再写单库首页（study.py build 会自动调它）
python3 $P hub add <门户> <库> [--id --name --owner]   # 登记 / 更新一个库并重建门户
python3 $P hub rm <门户> <id>    # 去掉一个库
python3 $P hub build <门户>      # 手改 libraries.json 之后重建门户
python3 $P nginx <网关根目录> --server-name docs.example.com --web-root /srv/docs > docs.conf
                                 # 生成 nginx 配置：网关首页 + 每篇按 route 的短路由；注释里有加登录的写法
```
服务器上「登记即上线」：文档目录推上来后跑一次 `portal.py build`（git hook / CI / 定时任务都行）。首页在服务器上优先读 json，本地双击打开读 `.js`。短路由 `route` 只在单库站点部署时生效，门户汇总多个库时走相对路径。首页搜索只查登记信息；阅读器文章之间的全文搜索在浏览器里完成，几百篇以内够用。

## 6 维护阅读模板（持续迭代就改这里）

| 想改 | 改哪 | 然后 |
|---|---|---|
| 配色 / 字号 / 正文组件样式 | `assets/reader/reader.css` | |
| 顶栏 / 目录树 / 本页导航 / 搜索 / 滚动条 | `assets/reader/chrome.css`、`layout.css` | |
| 交互（导图、搜索、收起、代码高亮…） | `assets/reader/engine.js` | |
| 剖面架构图 | 样式 `reader.css` 的 `.dpx`，画法 `scripts/section_svg.py` | |
| 页面外壳 | `assets/shell.html` | |
| 新文章的起始内容 | `assets/templates/{project,principle,landscape}.js` | |
| 样张 | `assets/samples/gallery/` | |

改完先在受控测试库验证生成器与阅读器，再按授权对指定库同步 reader/build；不要默认对全局库执行 upgrade 或自动登记门户。原 `python3 $S upgrade` 会覆盖所选库 reader 并重建/更新 hub，仅在用户允许时使用。自动回归：`python3 -m unittest discover -s <skill>/tests -v`；视觉变更还要亮暗与移动/桌面真实文章验收。
经网址打开时，点文章只换正文（`engine.js` 第 17 节）：`initBody()` 每换一篇执行一次，里面新增的全局监听要带 `on`（AbortSignal），加到正文以外的元素要用 `mount()`，否则切换后会重复或残留。
本地依赖都在 `assets/reader/vendor/`（Geist 字体、KaTeX、Mermaid、Prism），离线可用。
