# 方法：为什么这样学

## 心智模型 = 能答出六问

学完一个东西，能不看材料答出它那一类的六问，就算有了心智模型。六问是程序理解研究里「理解代码时会问的问题」（Sillito 等，FSE 2006）的压缩版；第 6 问「对我有什么用」是结论，前 5 问是证据。

| 类型 | 六问 |
|---|---|
| 项目拆解 | 它是什么 · 边界 · 核心概念 · 一次请求怎么走 · 取舍 · 对我有什么用 |
| 原理精讲 | 直觉 · 定义与公式 · 一步步看机制 · 算一笔账 · 误解与边界 · 对我有什么用 |
| 领域地图 | 在解决什么问题 · 全景 · 逐个看 · 横向对比 · 怎么选 · 对我有什么用 |

## 结论四档（借 ThoughtWorks 技术雷达 Adopt / Trial / Assess / Hold，改成「对我」）

| 结论 | 意思 |
|---|---|
| 采用 | 现在就值得用在手上的事里 |
| 试用 | 找个小场景跑一次再定 |
| 观望 | 方向对，现在不碰，过段时间再看 |
| 不采用 | 看过了，不适合，写清为什么 |

## 两个几乎零成本的「防假懂」环节

研究证据一致：光读 AI 的总结最省力、学到最少；用 AI 问「为什么」的人不掉分。所以只保留两个读者几乎不费力的环节：
1. 起头说一句「为什么看」——你问过的问题决定你记住什么；没说就由 Claude 推测写在页顶，给读者改。
2. 每节一个「先猜一下」折叠块：问题露在外面，答案点开才看，可跳过。
读者想更扎实时，深挖档可开 Claude Code 的 Learning output style。

---

## 1. 用 AI 读陌生仓库，现在都怎么做

| 做法 | 要点 | 我们怎么用 | 出处 |
|---|---|---|---|
| 自动 wiki（DeepWiki / Google Code Wiki） | 把 github.com 换成 deepwiki.com 就有架构说明；维护者反馈「每一节都是错的」、主要是改写已有文档 | 只当 5 分钟的导游图，不当事实来源；本地 Claude Code 读源码更可靠 | [Cognition 2025-05](https://cognition.ai/blog/deepwiki) · [Google 2025-11](https://developers.googleblog.com/introducing-code-wiki-accelerating-your-code-understanding/) · [HN 2025-11](https://news.ycombinator.com/item?id=45884169) · [OpenWrt 论坛 2026-04](https://forum.openwrt.org/t/important-consideration-deepwiki-ai-generated-docs-may-contain-inaccuracies/249471) |
| Anthropic 官方配方 | 先问概览 → 再问核心数据模型 → 追一条流程（前端到数据库）；列术语表；大范围探索交给子智能体 | 就是 SOP 的「地图 + 链路」两路 | [Common workflows](https://code.claude.com/docs/en/common-workflows) · [Best practices](https://code.claude.com/docs/en/best-practices) |
| Output styles | Explanatory 边干边讲；Learning 会留 `TODO(human)` 让人自己写 | 默认不开；读者想练手时可开 | [Output styles](https://code.claude.com/docs/en/output-styles) |
| Simon Willison · Linear walkthroughs | agent 规划导览路线，用命令把真实代码片段贴进文档，不靠模型复述 | 链路任务书要求「贴命令取出的原文 + 行号」 | [Linear walkthroughs](https://simonwillison.net/guides/agentic-engineering-patterns/linear-walkthroughs/) |
| Simon Willison · Interactive explanations | 文字讲不明白的算法，让 agent 做一个动画 HTML | 深挖档：最难的那个机制做交互页 | [Interactive explanations](https://simonwillison.net/guides/agentic-engineering-patterns/interactive-explanations/) |
| Thoughtworks / Martin Fowler | AI 指方向有用、定位不精确；先用 AST/grep 确定性抽结构再交给 LLM 解释更靠谱；「用 GenAI 理解遗留代码」进了雷达 Adopt 环 | 地图任务书要求先 ls/grep 再读，不凭文件名猜 | [Böckeler 2024-08](https://martinfowler.com/articles/exploring-gen-ai/09-ai-help-onboarding-codebase.html) · [Legacy + GenAI 2024-09](https://martinfowler.com/articles/legacy-modernization-gen-ai.html) · [Radar 2025-11](https://www.thoughtworks.com/radar/techniques/using-genai-to-understand-legacy-codebases) |
| Karpathy · LLM Wiki | 原始资料不动，LLM 维护互相链接的 wiki，定期体检矛盾和过时 | 首页雷达 + 每个项目一页，月度 review 体检 | [gist 2026-04](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) ·「读三遍」推文未核实 |
| 先画地图再追一条请求 | 一条请求正好穿过每一层；把「代码证实」和「推测」分开写 | 讲解页每条说法标 `代码` / `文档` / `推测` | [VS Code 指南](https://code.visualstudio.com/docs/agents/guides/explore-a-codebase.md) · [Codex onboarding](https://developers.openai.com/codex/use-cases/codebase-onboarding) |

## 2. 心智模型到底是什么

- Naur 1985《Programming as Theory Building》：程序真正的产物是人脑子里的「理论」，代码只是影子。Storey 2026-02 的 [cognitive debt](https://margaretstorey.com/blog/2026/02/09/cognitive-debt/)：AI 让代码变多变快，人脑里的理论跟不上。→ 六问就是这份「理论」的固定格式。
- C4 模型（[c4model.com](https://c4model.com)）：上下文 → 容器 → 组件 → 代码四层。→ 规矩「图只画两层」。
- Sillito 等 [FSE 2006](https://dblp.org/rec/conf/sigsoft/SillitoMV06)：程序员理解代码时会问的 44 类问题，从「入口在哪」到「这几块怎么协作」。→ 六问是它的压缩版。

## 3. 「以为懂了」的反面证据

- **Anthropic 随机对照实验**（[2026-01-29](https://www.anthropic.com/research/AI-assistance-coding-skills)）：52 名工程师学新库 Trio，用 AI 组没显著变快，测验 50 分 vs 手写组 67 分；**问概念、问为什么的人保分，整个交给 AI 的人掉分。**
- **PNAS 2025 Bastani 等**（[链接](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)）：普通 ChatGPT 组练习好、考试低 17%；「不直接给答案」的 Tutor 组持平。
- 解释深度错觉（Rozenblit & Keil 2002）：人高估自己懂多少，逼自己写因果解释才发现卡在哪。
- 先尝试回答（哪怕答错）学得更牢，但只对问过的内容有效（[Pan & Carpenter 2023](https://link.springer.com/10.1007/s10648-023-09814-5)）。

→ 落到本 skill：只保留上面两个零成本环节。
1. 起头说一句「为什么看」——问题决定记住什么；省了就由 Claude 推测写在页顶。
2. 每问一个「先猜一下」折叠块，问题露在外面、答案点开才看到，可跳过。
想更扎实时，可以在深挖档开 Learning output style 或要几道预测题。

## 4. 选型和「值不值得」

- ThoughtWorks 雷达四环 Adopt / Trial / Assess / Hold（[FAQ](https://www.thoughtworks.com/radar/faq)），鼓励[自建雷达](https://www.thoughtworks.com/insights/blog/build-your-own-technology-radar)。→ 学习库首页的「雷达」，四档改叫 采用 / 试用 / 观望 / 不采用。
- Star 不可靠：[StarScout](https://arxiv.org/abs/2412.13459) 发现 2024 年刷星增长两个数量级。→ 只看增长形状，更看提交、issue 回复、贡献者集中度。

## 5. 产出形态

- 图的价值在于把相关信息放在一起、少来回找（Larkin & Simon 1987）；UML 对照实验（[Arisholm 2006](https://www.simula.no/research/impact-uml-documentation-software-maintenance-experimental-evaluation)）：复杂任务正确率明显更高，简单任务没帮助。
- 排序（判断，无直接对比研究）：一条请求的时序图（带文件路径）> 一页纸六问 > 替代品对比表 > 最难机制的交互图解 > 测验讲义。
- 可交互讲解（[Bret Victor 2011](https://worrydream.com/ExplorableExplanations/) · [Matuschak 2019](https://andymatuschak.org/books/)）以前成本高，现在 Claude 几分钟能生成。
