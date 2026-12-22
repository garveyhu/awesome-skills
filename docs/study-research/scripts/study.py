#!/usr/bin/env python3
"""study-research 学习库工具（只用标准库；check / export 预渲染需要 playwright，可选）。

学习库 = 一个目录（建议 ~/Bench/_study 这类下划线开头的特殊目录）：
  portal/registry.js · json     本库登记表（portal.py 扫描各目录的 doc.json 生成，别手改）
  index.html · portal/          单库首页（只在没登记到门户时生成）
  site.json                     库名 / 简介 / id / owner（登记到门户时用）
  library.json                  学习库设置：技术主题（topics）与写作类型（kinds）
  library.js                    阅读器用的全库目录数据（build 生成，别手改）
  reader/                       study-research 阅读器（由 init / upgrade 从 skill 复制）
  docs/<YYMMDD-study|research-主题>/   一次学习一个目录：
      doc.json                  ← 这篇的登记信息（唯一来源：标题、摘要、类型、结论、日期…）
      content.js · index.html   ← 正文 / 外壳（外壳由 build 生成）
      img/ · figures/jobs/ · raw/ · lab/
网关不限定文档格式：别人用任何框架写的文档，只要目录里有 doc.json，就会出现在首页。
门户（hub）：一个汇总多个学习库的目录，库清单是它的 libraries.json。study.py hub <门户目录> 登记后，
  每次 build 本库都会更新自己在 libraries.json 里的条目，门户不扫描任何目录。门户位置：环境变量 STUDY_RESEARCH_HUB > 本机配置。

学习库位置的查找顺序：--lib 参数 > 环境变量 STUDY_RESEARCH_LIBRARY > $XDG_CONFIG_HOME（缺省 ~/.config）/study-research/config.json

用法：
  study.py init <目录> [--title 学习库] [--samples] [--hub 门户目录]
  study.py hub [<门户目录>] [--id me --owner 名字] | --off     登记到门户 / 退回单库首页
  study.py where | list
  study.py new <主题> --kind 项目拆解 --title "标题" [--topic 技术ID --order 1] [--date YYMMDD] [--prefix study|research]
  study.py publish <id> [--undo]   用户确认可以分享后发布到门户（新文章默认是隐藏的草稿）
  study.py set <id> verdict=观望 summary="一句话结论" [title=… kind=… tags=a,b author=… status=done]
  study.py build [--no-hub]      重建库首页/合集单卡、全篇目录及外壳；--no-hub 不接触全局门户
  study.py upgrade               用 skill 里最新的阅读器覆盖学习库的 reader/，再 build
  study.py figures <id> [--only a,b] [--force] [--concurrency 3]
  study.py check <id> [--width 1440]   浏览器打开亮 / 暗两种主题截图，报脚本错误
  study.py export <id> [--out 文件]     导出成单个自包含 HTML（样式 / 脚本 / 字体 / 图片全内嵌，可离线分享）
"""
import argparse, json, os, re, shutil, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import portal  # noqa: E402  网关：扫描 doc.json、生成首页

SKILL = Path(__file__).resolve().parent.parent
ASSETS = SKILL / "assets"
CONFIG = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "study-research" / "config.json"
DEFAULT_KINDS = [
    {"name": "项目拆解", "icon": "box", "template": "project", "prefix": "study"},
    {"name": "原理精讲", "icon": "atom", "template": "principle", "prefix": "study"},
    {"name": "领域地图", "icon": "map", "template": "landscape", "prefix": "research"},
    {"name": "方法", "icon": "book", "template": "project", "prefix": "study"},
]


def die(msg):
    print(f"✗ {msg}", file=sys.stderr); sys.exit(1)


# ---------- 定位学习库 ----------
def lib_path(arg=None) -> Path:
    p = arg or os.environ.get("STUDY_RESEARCH_LIBRARY") or cfg().get("library")
    if not p:
        die("还没有学习库：先跑 study.py init <目录>，或设 STUDY_RESEARCH_LIBRARY")
    lib = Path(p).expanduser().resolve()
    if not (lib / "library.json").exists():
        die(f"{lib} 不是学习库（缺 library.json）")
    return lib


def cfg() -> dict:
    return json.loads(CONFIG.read_text(encoding="utf-8")) if CONFIG.exists() else {}


def cfg_set(**kv):
    c = cfg(); c.update(kv); c = {k: v for k, v in c.items() if v is not None}
    CONFIG.parent.mkdir(parents=True, exist_ok=True)
    write_json(CONFIG, c)


def hub_path():
    """门户目录：环境变量 STUDY_RESEARCH_HUB > 本机配置的 hub；没配就是单库模式（库根自带首页）"""
    p = os.environ.get("STUDY_RESEARCH_HUB") or cfg().get("hub")
    return Path(p).expanduser().resolve() if p else None


def kinds_of(lib: Path) -> list[dict]:
    return json.loads((lib / "library.json").read_text(encoding="utf-8")).get("kinds") or DEFAULT_KINDS


def topics_of(lib: Path) -> list[dict]:
    """Topics are subjects; kinds remain writing templates (legacy libraries may omit topics)."""
    return read_json(lib / "library.json").get("topics") or []


def read_json(f: Path) -> dict:
    return json.loads(f.read_text(encoding="utf-8"))


def write_json(f: Path, data: dict):
    f.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def esc(s) -> str:
    return str(s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def reader_shell(doc_title: str, collection_title: str) -> str:
    """Use the portal's canonical book for both offline and hosted article pages."""
    title = f"{doc_title} · {collection_title}" if doc_title != collection_title else doc_title
    return ((ASSETS / "shell.html").read_text(encoding="utf-8")
            .replace("{{BOOK_ICON}}", data_uri(ASSETS / "portal/favicon.svg"))
            .replace("{{TITLE}}", esc(title))
            .replace("{{LIBTITLE}}", esc(collection_title or "学习库")))


# ---------- build：网关首页 + 阅读器目录数据 + 每篇外壳 ----------
def build(lib: Path, offline: bool = False):
    hub = None if offline else hub_path()
    docs = portal.build(lib, standalone=hub is None)   # 扫描所有 doc.json → portal/registry.js（没配门户时库根再写单库首页）
    home = home_url = None
    if hub:                                            # 配了门户：库自己去门户登记，阅读器的「总览」指向门户并筛出本库
        entry = portal.hub_add(hub, lib, portal.site_of(lib).get("id"))
        home = os.path.relpath(hub / "index.html", lib).replace(os.sep, "/") + "#lib=" + entry["id"]
        home_url = "/#lib=" + entry["id"]
    site = portal.site_of(lib)
    docs = sorted(docs, key=lambda d: d.get("date", ""), reverse=True)
    entries = [{"id": d["id"], **({"hidden": True} if d.get("hidden") else {}), "title": d.get("title", d["id"]), "kind": d.get("kind", "其他"), "verdict": d.get("verdict", ""),
                "one": d.get("summary", ""), "date": d.get("date", ""), "href": d["href"], **{k: d[k] for k in ("src", "topic", "section", "order") if k in d}, **({"route": d["route"]} if d.get("route") and not hub else {})} for d in docs if not d.get("hidden")]
    kinds = kinds_of(lib)
    extra = [k for k in dict.fromkeys(e["kind"] for e in entries) if k not in [x["name"] for x in kinds]]
    landing = portal.landing_of(site, docs)
    meta = {"title": site.get("title", "学习库"), **({"home": home, "homeUrl": home_url} if home else {}),
            "collection": bool(site.get("collection")), "landingId": landing["id"] if landing else None,
            "topics": topics_of(lib), "kinds": kinds + [{"name": k, "icon": "book"} for k in extra], "library": entries}
    (lib / "library.js").write_text(
        "/* 由 study.py build 生成，别手改 */\nwindow.READER = window.READER || { docs: {} };\nObject.assign(window.READER, "
        + json.dumps(meta, ensure_ascii=False, indent=1) + ");\n", encoding="utf-8")
    n = 0
    for d in docs:                                 # 只给 study-research 阅读器写的文章（有 content.js）生成外壳
        dd = lib / d["path"]
        if not d.get("standalone") and (dd / "content.js").exists() and d["entry"] == "index.html":
            depth = len(Path(d["path"]).parts)
            shell = reader_shell(d["title"], meta["title"])
            (dd / "index.html").write_text(shell.replace("{{ROOT}}", "../" * depth).replace("{{CONTENT}}", "content.js"), encoding="utf-8"); n += 1
            # 登记了门户：网址是 /<库 id>/<文章>/（不带 docs/），比文件路径少一层，另写一个 web.html 外壳给 nginx 用
            web = dd / "web.html"
            if hub and d["path"].startswith("docs/"):
                web.write_text(shell.replace("{{ROOT}}", "../" * (depth - 1)).replace("{{CONTENT}}", "content.js"), encoding="utf-8")
            elif web.exists():
                web.unlink()
    print(f"✓ build：阅读器文章 {n} 篇，网关共 {len(docs)} 篇 → {lib}")


# ---------- 子命令 ----------
def cmd_init(a):
    lib = Path(a.dir).expanduser().resolve()
    lib.mkdir(parents=True, exist_ok=True)
    if not (lib / "library.json").exists():
        write_json(lib / "library.json", {"kinds": DEFAULT_KINDS})
    if not (lib / "site.json").exists():
        write_json(lib / "site.json", {"title": a.title, "description": "学过的东西都在这里：每篇一个结论，点进去是讲解。任何格式的文档放一个 doc.json 就能登记进来。"})
    copy_reader(lib)
    (lib / "docs").mkdir(exist_ok=True)
    if a.samples:
        for name in ("gallery", "free"):
            dst = lib / "docs" / ("_" + name)
            if not dst.exists():
                shutil.copytree(ASSETS / "samples" / name, dst)
    cfg_set(library=str(lib), **({"hub": str(Path(a.hub).expanduser().resolve())} if a.hub else {}))
    build(lib)
    print(f"✓ 学习库就绪：{lib}\n  本机已记住这个位置（{CONFIG}）")


def copy_reader(lib: Path):
    dst = lib / "reader"
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(ASSETS / "reader", dst)


def doc_dir(lib: Path, did: str) -> Path:
    dd = lib / "docs" / did
    if not (dd / "doc.json").exists():
        die(f"没有这篇：{did}（docs/{did}/doc.json 不存在）")
    return dd


def web_links(lib: Path, did: str | None = None) -> dict:
    """门户的网址：libraries.json 的 site.url（团队访问）与 site.preview_url（本人预览，草稿只有它能打开）。没配就是空。"""
    hub = hub_path()
    if not hub or not (hub / "libraries.json").exists():
        return {}
    data = portal.hub_read(hub)
    base = os.path.relpath(lib, hub).replace(os.sep, "/").rstrip("/") + "/"
    entry = next((l for l in data.get("libraries", []) if l.get("base") == base), None)
    site = data.get("site", {})
    out = {}
    for k in ("url", "preview_url"):
        root = (site.get(k) or "").rstrip("/")
        if root:
            out[k] = root + "/" + (f"{entry['url'].strip('/')}/{did}/" if did and entry and entry.get("url") else "")
    return out


def cmd_where(a):
    lib = lib_path(a.lib)
    print(lib)
    hub = hub_path()
    print(f"门户：{hub}" if hub else "门户：未登记（库根自带单库首页；study.py hub <门户目录> 登记）")
    w = web_links(lib)
    if w.get("url"): print(f"门户网址（给别人）：{w['url']}")
    if w.get("preview_url"): print(f"本人预览网址（草稿只有它能打开）：{w['preview_url']}")


def cmd_list(a):
    lib = lib_path(a.lib)
    for d in sorted(portal.scan(lib), key=lambda d: d.get("date", ""), reverse=True):
        print(f'{d.get("date",""):>10}  {d["path"]:<42} {d.get("kind",""):<6} {d.get("verdict",""):<4} {d.get("status","")}  {d.get("title","")}')


def cmd_new(a):
    lib = lib_path(a.lib)
    kinds = kinds_of(lib)
    kind = next((k for k in kinds if k["name"] == a.kind), None) or die(f"没有分类「{a.kind}」，可选：{'、'.join(k['name'] for k in kinds)}")
    topics = topics_of(lib)
    topic = getattr(a, "topic", None)
    order = getattr(a, "order", None)
    if topics or portal.site_of(lib).get("collection"):
        if not topic or topic not in {t["id"] for t in topics}:
            die("新文章必须指定有效 --topic，可选：" + "、".join(t["id"] for t in topics))
    elif topic:
        die("请先在 library.json 的 topics 中声明主题，再使用 --topic")
    if order is not None and (order < 1 or not topic):
        die("--order 必须为正整数，且需要 --topic")
    if topic and order is None:
        order = max((d.get("order", 0) for d in portal.scan(lib)
                     if d.get("topic") == topic and type(d.get("order")) is int), default=0) + 1
    day = a.date or date.today().strftime("%y%m%d")
    slug = re.sub(r"[^a-z0-9-]+", "-", a.slug.lower()).strip("-")
    prefix = a.prefix or kind.get("prefix") or "study"
    did = f"{day}-{prefix}-{slug}"
    dd = lib / "docs" / did
    if dd.exists():
        die(f"已存在：{did}")
    for sub in ("img", "figures/jobs", "raw"):
        (dd / sub).mkdir(parents=True, exist_ok=True)
    iso = "20" + day[:2] + "-" + day[2:4] + "-" + day[4:6]
    tpl = (ASSETS / "templates" / f"{kind.get('template', 'project')}.js").read_text(encoding="utf-8")
    for k, v in {"__ID__": did, "__TITLE__": a.title, "__KIND__": kind["name"], "__DATE__": iso}.items():
        tpl = tpl.replace(k, v)
    (dd / "content.js").write_text(tpl, encoding="utf-8")
    write_json(dd / "doc.json", {"title": a.title, "summary": "", "kind": kind["name"], "tags": [], "date": iso,
                                 "cover": "img/01-hero.png", "verdict": "", "status": "draft", "hidden": True,
                                 **({"topic": topic, "order": order} if topic else {})})
    build(lib)
    w = web_links(lib, did)
    if w.get("preview_url"):
        print(f"  预览：{w['preview_url']}")
    print(f"✓ 新文章：{dd}（草稿：门户和目录树里看不到，直接打开文章网址预览；用户确认后 study.py publish {did}）\n  正文写 content.js；登记信息在 doc.json；出图任务放 figures/jobs/；子智能体原始报告放 raw/")


def cmd_set(a):
    lib = lib_path(a.lib)
    f = doc_dir(lib, a.id) / "doc.json"
    meta = read_json(f)
    for kv in a.pairs:
        k, _, v = kv.partition("=")
        k = {"one": "summary"}.get(k.strip(), k.strip())
        meta[k] = [t.strip() for t in v.split(",") if t.strip()] if k == "tags" else (v.lower() == "true" if k == "hidden" else v)
    meta["updated"] = date.today().isoformat()
    write_json(f, meta)
    build(lib)


def cmd_publish(a):
    """用户确认可以分享后发布：doc.json 去掉 hidden、status=done，门户与目录树里出现。--undo 撤回成草稿。"""
    lib = lib_path(a.lib)
    f = doc_dir(lib, a.id) / "doc.json"
    meta = read_json(f)
    if a.undo:
        meta.update(hidden=True, status="draft")
    else:
        meta.pop("hidden", None); meta["status"] = "done"
    write_json(f, meta)
    build(lib)
    print(f"✓ {'已撤回为草稿' if a.undo else '已发布'}：{a.id}")
    w = web_links(lib, a.id)
    if w.get("url") and not a.undo:
        print(f"  网址：{w['url']}")


def cmd_hub(a):
    """把学习库登记到一个门户（或 --off 退回单库首页）。门户目录不存在会新建。"""
    lib = lib_path(a.lib)
    if a.off:
        cfg_set(hub=None); print("✓ 已退出门户，库根恢复单库首页（门户 libraries.json 里的条目请用 portal.py hub rm 去掉）")
    else:
        hub = Path(a.dir).expanduser().resolve() if a.dir else hub_path() or die("给出门户目录：study.py hub <目录>")
        site = portal.site_of(lib)
        if a.id or a.owner:
            sf = lib / "site.json"; site.update({k: v for k, v in (("id", a.id), ("owner", a.owner)) if v}); write_json(sf, site)
        cfg_set(hub=str(hub))
    build(lib)


def cmd_build(a):
    build(lib_path(a.lib), offline=a.no_hub)


def cmd_upgrade(a):
    lib = lib_path(a.lib)
    copy_reader(lib)
    print(f"✓ 阅读器已更新：{lib / 'reader'}")
    build(lib)


def find_gen_image() -> Path:
    cands = [os.environ.get("CODEX_IMAGE_GEN", ""),
             str(SKILL.parent / "codex-image-gen/scripts/gen-image.sh"),
             str(SKILL.parent.parent / "media/image/codex-image-gen/scripts/gen-image.sh"),
             str(Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude") / "skills/codex-image-gen/scripts/gen-image.sh"),
             str(Path.home() / ".agents/skills/codex-image-gen/scripts/gen-image.sh")]
    for c in cands:
        if c and Path(c).exists():
            return Path(c)
    die("找不到 codex-image-gen 的 gen-image.sh：装上 codex-image-gen skill，或设 CODEX_IMAGE_GEN 指向它")


def cmd_figures(a):
    """出图：figures/jobs/<名字>.txt → img/<名字>.png。文件开头可写 @size 16:9、@ref 另一张图的名字。"""
    lib = lib_path(a.lib)
    dd = lib / "docs" / a.id
    gen = find_gen_image()
    style = (ASSETS / "style-lock.txt").read_text(encoding="utf-8").strip()
    only = {x for x in (a.only or "").split(",") if x}
    jobs = {}
    for f in sorted((dd / "figures" / "jobs").glob("*.txt")):
        if only and f.stem not in only:
            continue
        if (dd / "img" / f"{f.stem}.png").exists() and not a.force:
            print(f"· 跳过 {f.stem}（已存在，--force 重出）"); continue
        size, refs, body = None, [], []
        for line in f.read_text(encoding="utf-8").splitlines():
            s = line.strip()
            if s.startswith("@size "): size = s[6:].strip()
            elif s.startswith("@ref "): refs.append(s[5:].strip())
            else: body.append(line)
        jobs[f.stem] = {"size": size, "refs": refs, "prompt": style + "\n\n" + "\n".join(body).strip()}
    print(f"[figures] {len(jobs)} 张，并发 {a.concurrency}")
    log = dd / "figures" / "gen.log"

    def run(name, job):
        out = dd / "img" / f"{name}.png"
        cmd = ["bash", str(gen), "--prompt", job["prompt"], "--out", str(out)]
        if job["size"]: cmd += ["--size", job["size"]]
        for r in job["refs"]: cmd += ["--ref", str(dd / "img" / f"{r}.png")]
        t = time.time(); p = subprocess.run(cmd, stdin=subprocess.DEVNULL, capture_output=True, text=True)
        with open(log, "a", encoding="utf-8") as fh:
            fh.write(f"\n===== {time.strftime('%F %T')} {name} rc={p.returncode}\n{p.stderr[-3000:]}\n")
        return name, p.returncode == 0 and out.exists(), time.time() - t

    failed = []
    with ThreadPoolExecutor(max_workers=a.concurrency) as pool:
        while jobs:
            ready = [n for n, j in jobs.items() if all(r not in jobs and (dd / "img" / f"{r}.png").exists() for r in j["refs"])]
            if not ready:
                failed += [f"{n}（参考图缺失）" for n in jobs]; break
            futs = [pool.submit(run, n, jobs.pop(n)) for n in ready]
            for fu in as_completed(futs):
                n, ok, sec = fu.result(); print(f"{'✓' if ok else '✗'} {n}  {sec:.0f}s", flush=True)
                if not ok: failed.append(n)
    if failed:
        die("失败：" + "，".join(failed) + f"（看 {log}，用 --only 重出）")
    print("✓ 出图完成：逐张打开核对内容、错字、有没有串图")


def cmd_check(a):
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        die("check 需要 playwright：pip install playwright && playwright install chromium")
    lib = lib_path(a.lib)
    page = ((hub_path() or lib) / "index.html") if a.id == "home" else lib / f"docs/{a.id}/index.html"
    out = (lib / "docs" / a.id / ".check") if a.id != "home" else (lib / ".check")
    out.mkdir(parents=True, exist_ok=True)
    bad = False
    with sync_playwright() as p:
        br = p.chromium.launch()
        for theme in ("light", "dark"):
            ctx = br.new_context(viewport={"width": a.width, "height": 900})
            ctx.add_init_script(f"localStorage.setItem('reader-theme','{theme}')")
            pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
            pg.goto(page.as_uri()); pg.wait_for_timeout(3000)
            pg.add_style_tag(content="html{scroll-behavior:auto!important}.rv{opacity:1!important;transform:none!important}")
            pg.screenshot(path=str(out / f"{theme}-0-top.png"))
            ids = pg.eval_on_selector_all(".sec[id]", "es=>es.map(e=>e.id)")
            for i, sid in enumerate(ids, 1):
                pg.evaluate("id=>{document.getElementById(id).scrollIntoView();scrollBy(0,-70)}", sid); pg.wait_for_timeout(350)
                pg.screenshot(path=str(out / f"{theme}-{i}-{sid}.png"))
            stat = pg.evaluate("""()=>({mermaid:document.querySelectorAll('.mermaid svg').length, mermaidSrc:document.querySelectorAll('pre.mermaid').length,
              katexErr:document.querySelectorAll('.katex-error').length, imgs:[...document.images].filter(i=>i.getAttribute('src')&&!i.naturalWidth).map(i=>i.getAttribute('src'))})""")
            broken = stat["imgs"]
            print(f"[{theme}] 小节 {len(ids)} · Mermaid {stat['mermaid']}/{stat['mermaidSrc']} · 公式错误 {stat['katexErr']} · 坏图 {len(broken)} · 脚本错误 {len(errs)}")
            for e in errs[:5]: print("   ✗", e)
            for b in broken[:5]: print("   ✗ 图片加载失败：", b)
            bad = bad or bool(errs or broken or stat["katexErr"] or stat["mermaid"] < stat["mermaidSrc"])
            ctx.close()
        br.close()
    print(f"{'✗ 有问题' if bad else '✓ 通过'}，截图在 {out}")
    if bad: sys.exit(1)


# ---------- export：单个自包含 HTML ----------
def data_uri(path: Path) -> str:
    """图片尽量压成 JPEG（有 PIL 就用），字体等原样 base64。"""
    import base64, io
    ext = path.suffix.lower().lstrip(".")
    raw = path.read_bytes()
    if ext in ("png", "jpg", "jpeg"):
        try:
            from PIL import Image
            im = Image.open(io.BytesIO(raw)).convert("RGB")
            if im.width > 1600:
                im = im.resize((1600, round(im.height * 1600 / im.width)))
            buf = io.BytesIO(); im.save(buf, "JPEG", quality=84, optimize=True)
            if buf.tell() < len(raw):
                return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
        except Exception:
            pass
    mime = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "svg": "image/svg+xml", "woff2": "font/woff2", "gif": "image/gif", "webp": "image/webp"}.get(ext, "application/octet-stream")
    return f"data:{mime};base64," + base64.b64encode(raw).decode()


def inline_css_urls(css: str, base: Path) -> str:
    def sub(m):
        u = m.group(1).strip("'\"")
        if u.startswith("data:") or not u.endswith(".woff2"):
            return m.group(0)
        f = (base / u).resolve()
        return f'url("{data_uri(f)}")' if f.exists() else m.group(0)
    return re.sub(r"url\(([^)]+)\)", sub, css)


def prerender_mermaid(page: Path):
    """用浏览器把 Mermaid 预先画成亮 / 暗两套 SVG，导出文件就不用带 5.7MB 的 Mermaid 库。"""
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return None
    out = {}
    with sync_playwright() as p:
        br = p.chromium.launch()
        for theme in ("light", "dark"):
            ctx = br.new_context(viewport={"width": 1280, "height": 900})
            ctx.add_init_script(f"localStorage.setItem('reader-theme','{theme}')")
            pg = ctx.new_page(); pg.goto(page.as_uri())
            pg.wait_for_function("[...document.querySelectorAll('.mermaid')].every(m => m.dataset.done)", timeout=20000)
            out[theme] = pg.eval_on_selector_all(".mermaid", "es => es.map(e => e.innerHTML)")
            ctx.close()
        br.close()
    return out


def cmd_export(a):
    lib = lib_path(a.lib)
    dd = lib / "docs" / a.id
    if not (dd / "content.js").exists():
        die(f"没有这篇：{a.id}")
    rd = lib / "reader"
    doc_js = (dd / "content.js").read_text(encoding="utf-8")
    # 图片 → 内嵌
    def img(m):
        f = dd / "img" / m.group(2)
        return m.group(1) + (data_uri(f) if f.exists() else "img/" + m.group(2))
    doc_js = re.sub(r'(["(])img/([^"\')\s]+)', img, doc_js)
    # Mermaid → 预渲染（没有 playwright 就内嵌整个 Mermaid 库）
    extra_js, extra_css = "", ""
    if 'class="mermaid"' in doc_js:
        svgs = prerender_mermaid(dd / "index.html")
        if svgs:
            blocks = iter(range(len(svgs["light"])))
            def mm(_):
                i = next(blocks)
                safe = lambda h, tag: re.sub(r"mmd(\d+)", f"mmd{tag}\\1", h).replace("`", "&#96;").replace("${", "$&#123;")
                return f'<div class="mermaid" data-done="1"><div class="mm-l">{safe(svgs["light"][i], "L")}</div><div class="mm-d">{safe(svgs["dark"][i], "D")}</div></div>'
            doc_js = re.sub(r'<pre class="mermaid">.*?</pre>', mm, doc_js, flags=re.S)
            extra_css += ".mermaid .mm-l,.mermaid .mm-d{width:100%;justify-content:center}.mm-l{display:flex}.mm-d{display:none}[data-theme=dark] .mm-l{display:none}[data-theme=dark] .mm-d{display:flex}"
        else:
            extra_js += (rd / "vendor/mermaid/mermaid.min.js").read_text(encoding="utf-8")
    # 公式 → 内嵌 KaTeX
    if "$$" in doc_js or "\\(" in doc_js:
        extra_css += inline_css_urls((rd / "vendor/katex/katex.min.css").read_text(encoding="utf-8"), rd / "vendor/katex")
        extra_js += (rd / "vendor/katex/katex.min.js").read_text(encoding="utf-8") + "\n" + (rd / "vendor/katex/auto-render.min.js").read_text(encoding="utf-8")
    # 正文里自带的 </script>（如选型问答的数据块）会提前截断外层 <script>：在 String.raw 模板里插一个空占位拆开它
    doc_js = doc_js.replace("</script", "</scr${''}ipt")
    css = inline_css_urls((rd / "vendor/fonts/fonts.css").read_text(encoding="utf-8"), rd / "vendor/fonts")
    css += "\n".join((rd / f).read_text(encoding="utf-8") for f in ("reader.css", "chrome.css", "layout.css"))
    css += "\n/* 单文件导出：没有全库目录树 */ .shell{--tw:0px!important}.tree,.edge,.tree-tog,.menu-btn,.seg{display:none!important}main{grid-column:2}\n" + extra_css
    title = portal.site_of(lib).get("title", "学习库")
    doc_title = read_json(dd / "doc.json").get("title", a.id) if (dd / "doc.json").exists() else a.id
    head, body = reader_shell(doc_title, title).split("</head>", 1)
    head = re.sub(r'<link rel="stylesheet"[^>]*>\n?', "", head) + f"<style>{css}</style>\n</head>"
    body = re.sub(r'<script src="[^"]*"></script>\n?', "", body)
    body = body.replace('href="{{ROOT}}index.html"', 'href="#"')
    body = body.replace('<script>window.READER_ROOT = "{{ROOT}}"; window.Prism = { manual: true };</script>',
        '<script>window.READER_ROOT = ""; window.Prism = { manual: true };\n'
        + f"window.READER = {{ title: {json.dumps(title, ensure_ascii=False)}, docs: {{}} }};</script>\n"
        + f"<script>{doc_js}</script>\n<script>{(rd / 'vendor/prism/prism.min.js').read_text(encoding='utf-8')}</script>\n"
        + (f"<script>{extra_js}</script>\n" if extra_js else "")
        + f"<script>{(rd / 'engine.js').read_text(encoding='utf-8')}</script>")
    html = head + body
    out = Path(a.out).expanduser() if a.out else dd / f"{a.id}.html"
    out.write_text(html, encoding="utf-8")
    print(f"✓ 单文件导出：{out}（{out.stat().st_size / 1e6:.1f} MB）· 离线可打开，可直接发给别人")


def main():
    ap = argparse.ArgumentParser(description="study-research 学习库工具")
    ap.add_argument("--lib", help="学习库目录（缺省看 STUDY_RESEARCH_LIBRARY 或本机配置）")
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("init"); p.add_argument("dir"); p.add_argument("--title", default="学习库"); p.add_argument("--samples", action="store_true"); p.add_argument("--hub", help="登记到这个门户目录"); p.set_defaults(f=cmd_init)
    p = sp.add_parser("hub", help="登记到门户：门户目录的 libraries.json 记下本库，门户首页汇总各库"); p.add_argument("dir", nargs="?"); p.add_argument("--id"); p.add_argument("--owner"); p.add_argument("--off", action="store_true"); p.set_defaults(f=cmd_hub)
    sp.add_parser("where").set_defaults(f=cmd_where)
    sp.add_parser("list").set_defaults(f=cmd_list)
    p = sp.add_parser("new"); p.add_argument("slug"); p.add_argument("--kind", required=True); p.add_argument("--title", required=True); p.add_argument("--date"); p.add_argument("--prefix", choices=["study", "research"]); p.add_argument("--topic", help="library.json topics 中的技术主题 ID（合集必填）"); p.add_argument("--order", type=int, help="主题内篇序，默认接在已有文章后"); p.set_defaults(f=cmd_new)
    p = sp.add_parser("set"); p.add_argument("id"); p.add_argument("pairs", nargs="+"); p.set_defaults(f=cmd_set)
    p = sp.add_parser("publish", help="用户确认后发布到门户（去掉 hidden）"); p.add_argument("id"); p.add_argument("--undo", action="store_true"); p.set_defaults(f=cmd_publish)
    p = sp.add_parser("build"); p.add_argument("--no-hub", action="store_true", help="仅构建指定库，不读取/更新门户或全局配置"); p.set_defaults(f=cmd_build)
    sp.add_parser("upgrade").set_defaults(f=cmd_upgrade)
    p = sp.add_parser("figures"); p.add_argument("id"); p.add_argument("--only"); p.add_argument("--force", action="store_true"); p.add_argument("--concurrency", type=int, default=3); p.set_defaults(f=cmd_figures)
    p = sp.add_parser("check"); p.add_argument("id"); p.add_argument("--width", type=int, default=1440); p.set_defaults(f=cmd_check)
    p = sp.add_parser("export"); p.add_argument("id"); p.add_argument("--out"); p.set_defaults(f=cmd_export)
    a = ap.parse_args(); a.f(a)


if __name__ == "__main__":
    main()
