# awesome-skills

[English](./README.md) · **简体中文**

> 我自己打磨的 Agent Skill 与工作流合集 —— 把在真实项目里反复验证的**工程规约**与**创作流程**，固化成 [Claude Code](https://claude.com/claude-code) 等 agent 可直接调用的能力。

每个 skill 都不是泛泛的「通用助手」，而是带着明确立场：我的技术栈约定、我的审美底线、我的协作范式。描述需求即可，skill 负责架构决策、样板、规范与交付——少走弯路，也不糊弄。

---

## 技术栈脚手架

| skill | 做什么 |
|---|---|
| **react-best-practices** | React 工程规约与脚手架：yarn + Vite + TS + Tailwind + shadcn/ui，含分层 / 命名 / lint 全家桶，初始化、开发、评审一条龙 |
| **fastapi-best-practices** | FastAPI 后端规约：uv + SQLAlchemy + Alembic + loguru + ruff，MVC 分层、统一响应封装、GET+POST 约定 |
| **docker-best-practices** | 容器化标准件：三区布局（images / containers / scripts）、多镜像拆分、多架构 buildx、registry 与离线 tar 双投递 |
| **website-creator** | 从零起一个网站 / 应用：苏格拉底式追问到需求 95% 确定，再按前端 / 全栈自动落脚手架 |

## 文档与知识

| skill | 做什么 |
|---|---|
| **wiki-creator** | 深扫项目生成 DeepWiki 式多文件文档（中文 + Mermaid，配 Docsify 直接可读） |
| **docs-site-creator** | 文档站统一入口（双 provider 路由）：简单文档走 Docsify（零构建、可编译离线单文件），专业站走 Docusaurus 3（多模块导航 / 中文搜索 / 暗色 / 品牌级定制） |
| **study-research** | 学一样东西（开源项目 / 产品 / 原理 / 论文 / 一个方向的选型），并行调查 + 核对出处 + 生成图配图，产出一篇顶级阅读体验的 HTML 讲解页收进「学习库」：亮暗双主题、可收起的目录与本页导航、全文搜索、思维导图、Mermaid、代码导读、分步图解、公式 |
| **notion-chat-archiver** | 把一次 AI 对话总结归档进 Notion 对话录库（带主题 / 要点 / 标签等元数据） |
| **solution-vault** | 个人方案库：把验证过的技术方案（OAuth、文件上传、支付…）跨项目复刻 |
| **pdf-craft** | 走 HTML+CSS 把内容排成印刷级 PDF——四套版式（政务申报 / 商业提案 / 技术报告 / 简历）+ 中文排版自检 |

## 可视化

| skill | 做什么 |
|---|---|
| **html-diagram** | 从风格库选「脸」，把架构图 / 链路图 / 时间线渲染成自包含的单文件 HTML |

## 设计与风格

| skill | 做什么 |
|---|---|
| **style-vault** | 六层（产品 / 风格 / 页 / 块 / 组件 / token）个人风格库，按我的审美偏好生成前端 |
| **style-vault-sediment** | 配套写入器：把新风格沉淀进 style-vault，按作者版本化记录 |
| **slop-audit** | 交付前「AI 味」体检：用可数判定表 + 指纹反面词典逐条 sweep（装饰性眉标 / 假截图 / 地名时间条 / 滚动提示 / 黑名单配色与衬线 / AI 腔文案），每条都给具体替代方案 |

## 图像与视频

| skill | 做什么 |
|---|---|
| **comfyui** | 自然语言驱动本地 ComfyUI 出图 / 出视频，自动搭 workflow，模型无关、Apple Silicon 调优 |
| **codex-image-gen** | 用 Codex（gpt-image-2）出图 / 改图，支持参考图锁定角色与风格 |
| **gemini-gen** | 用 Gemini 会员号（Nano Banana）走浏览器 cookie 出图，多账号负载均衡、撞额度自动跳号 |
| **browser-gen** | 驱动已登录的 Gemini 网页免费生图 / 生视频（Veo 视频 · Nano Banana 出图） |
| **jimeng** | 即梦 / Dreamina 图像+视频(云 API 直连·AK/SK·**不需 vip**):文生图/图生图/P图改图/局部重绘/文生·图生视频/**动作模仿(角色图+模板视频→驱动角色动·IP 动画神器)**;CLI 备选 |
| **flow-gen** | 用 Google AI Pro/Ultra 会员点数在 Google Flow 生成视频和图片:Veo 3.1 Lite/Fast/Quality、Omni Flash 视频支持文生、**首尾帧**、**多张参考图(素材)**;Nano Banana 免费出图(文生图 / 参考图生图);走真实 Chrome 登录态(可插拔通道,默认 kimi-webbridge)、不弹浏览器、无需 API key,原片 mp4 带音轨;模型与点数从 Flow 清单实时读取 |
| **media-gen** | 统一生图入口：一个调用按配置/可用性路由到 gemini-gen/comfyui/codex 等后端 + 失败跳号降级链，自动注入 style-lock v1，返统一结果契约（学 Pixelle MediaService） |

## 音频

| skill | 做什么 |
|---|---|
| **voxcpm** | 本地文字转语音 / 配音（VoxCPM2 跑在 Apple MLX）——零样本、文字描述造音色、参考音克隆；离线、48kHz、Apple Silicon 上快过实时 |
| **sound-gen** | 本地文生 BGM（背景音乐）+ 文生音效（SFX）——一句描述出纯器乐底床（ACE-Step 1.5·MIT）或短音效（Stable Audio Open Small）；离线、可商用、Apple Silicon 上跑 |

## 方法论

| skill | 做什么 |
|---|---|
| **[product-sdd](./method/product-sdd/SKILL.md)** | 用规格驱动开发（SDD）管理产品迭代。每轮记录变更和保留项，关联验收条件与实测证据，通过后更新现行规格，留下下一次接手的入口。 |
| **skill-management** | 我管理 skill 的方法论本身：把大量 skill 按「来源 → 分类 → skill」三级组织、单一 `registry` 驱动，通过各 agent 独立白名单跨 Claude Code、Gemini、Pi 与 Codex 复用，自带工具。**别人的 AI 读完即可复刻同一套** |
| **self-improving-workflow** | 通用方法论：4 个评审子 agent 协同学习 + `/run` 单入口长任务自主执行 |
| **memory-palace** | 引导任何人搭建平台无关的个人记忆系统：一座 Obsidian vault（纯 Markdown）让 Claude / Codex / Gemini 共读共写「你是谁/项目/偏好/决策」，越用越懂你、记忆可见可改可带走。子命令 help/init/interview/extract/distill/review/analyze；确定性零依赖引擎 `mp.py`。吸收自 Karpathy / OpenClaw / Hermes / open-second-brain / mem0 |
| **loop-harness** | 搭建并跑「高质量长期自主迭代 loop 任务」的脚手架 + harness（优化/审计/迁移/深度打磨）。任务书+台账+日志文件即记忆，**外部客观验证门**（agent 报脚本结果·不报自评），**进度检测停止/升级**（非步数·停滞求人），记忆防漂移 + 多智能体。**从一个真跑 100 轮的 loop 提炼**，与 Ralph loop + BabyAGI + evaluator-optimizer 同构。建在 `/loop` 或 `/schedule` 之上 |
| **[pi-delegate](./method/pi-delegate/SKILL.md)** | 让当前会话当主控，把任务派给本机已打开的 Pi 窗口（经 pi-intercom），等答复后验收。自带只用标准库的命令，另附可选的 Claude Code 插件，把每次派活显示成一行：任务图标、状态颜色和结论。 |
| **codex-conductor** | 「Claude 当大脑、Codex 当手」的派活工作流：实现类任务经 `codex:codex-rescue` agent 派给本机 Codex CLI——Claude 拆任务、写任务书、**独立验收**（Codex 完工报告不作数）、亲自合并。**角色档位**（builder / coder / chore / detective / scout / reviewer——每个 = 模型档 + effort + 读写 + prompt 姿态的预设组合，一角色一 reference 文件）+ 任务书范式 + worktree 纪律 + 后台任务轮询。从一场 9 个工作包全由 Codex 实现的实战沉淀 |
| **rsi** | 评测驱动的 RSI（递归自我改进）闭环：一句话「开启 <项目> 的 RSI」，总指挥会话一轮轮跑分 → 新开子智能体当改进者（没见过考题）→ 冻结评测的门禁判定 → 合入、部署、通知，没说停就不停。方法通用，项目在自己仓库放一份接入说明（命令、受保护 / 冻结路径、节奏）即可接入 |

---

## 用法

这些 skill 遵循 [Claude Code Agent Skills](https://docs.claude.com/en/docs/claude-code/skills) 规范。

```bash
git clone https://github.com/garveyhu/awesome-skills.git

# 把需要的 skill 软链到 Claude Code 的 skill 目录（按需挑，不必全装）
ln -s "$PWD/awesome-skills/stack/react-best-practices" ~/.claude/skills/
ln -s "$PWD/awesome-skills/media/image/comfyui"        ~/.claude/skills/
```

装好后在对话里用自然语言触发，或 `/<skill-name>` 显式调用。

## 共同底色

- **单一职责 / 高可扩展 / 高可维护**：宁可多拆一层，不把多个职责塞进一个文件。
- **反「AI 味」**：审美产出先定一张「脸」、冻结 design token、只造一个记忆点，其余克制留白。
- **约定优先**：后端 GET + POST、统一响应封装；前端原子化样式、严格类型。
- **中文优先**：注释、文档、产出默认中文。

> 这是一份**精选、带个人立场**的合集——只收录我原创的 skill。欢迎取用、借鉴，也欢迎提 issue 交流。
