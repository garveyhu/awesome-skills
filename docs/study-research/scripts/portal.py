#!/usr/bin/env python3
"""文档门户：两层登记，纯静态文件，不需要任何服务。

  库   ：一个目录树，每篇文档在自己的目录放一个 doc.json。build 扫描后写 <库>/portal/registry.json + registry.js。
  门户 ：一个目录，libraries.json 列出要汇总的库（人读人改）。hub build 生成首页 index.html
         和 hub/libraries.js（libraries.json 的 .js 副本：本地双击打开时浏览器不让读 json）。
  门户怎么发现库：不扫描，库自己登记——hub add（study.py 配了 hub 后每次 build 自动做）把库写进 libraries.json。

门户只管「索引和入口」，不管文档怎么写——每篇文档用什么框架、什么样式都行。

doc.json（只有 title 必填）：
  {
    "title": "标题",                     必填
    "summary": "一句话",                 卡片上的摘要
    "kind": "项目拆解",                   类型（首页按它筛选）
    "tags": ["agent", "选型"],           标签
    "author": "名字",
    "date": "2026-11-29", "updated": "2026-12-01",
    "cover": "img/cover.png",            封面（自动生成缩略图）
    "entry": "index.html",               入口文件，默认 index.html
    "url": "/handbook/",                文档在别处托管时直接写地址（以 / 开头或 http(s)），首页链到这里，不检查入口文件
    "route": "/harnessrouter",           部署到服务器时的短路由（portal.py nginx 会生成配置）
    "verdict": "观望",                    可选的结论标签
    "hidden": false,                     true 不在首页/阅读器目录/全文搜索显示
    "topic": "a2a", "order": 1           合集主题与主题内篇序（kind 仍是写作类型）
    "contents": [{"name": "分组名", "items": [{"title": "篇名", "href": "/site/page", "no": "01"}]}]
                                         可选：本文档（站点）的分组目录，门户里可就地展开；href 写绝对网址
  }

库根目录的 site.json（可选）：{"title": "学习库", "description": "……", "id": "me", "owner": "名字"}
  id / owner 用于登记到门户；不写时 id 取目录名。
  collection:true + entry:"docs/<id>/index.html"：门户只登记一个合集入口，scan/build 返回全部文章。
    合集入口卡自动带 contents：按 topic 分组（组名与顺序取 site.json 或 library.json 的 topics，组内按 order），
    门户里展开就是合集的全部文章；updated 取合集内最新一篇的 updated/date，门户按它排序。

门户的 libraries.json：
  {"site": {"title": "文档门户", "description": "……",
            "url": "http://docs.example.com", "preview_url": "https://docs-me.example.com"},   可选：团队网址 / 本人预览网址，study.py 据此给出文章链接
   "preview_hosts": ["docs.example.com"],     可选：草稿（hidden）只有这些域名能打开预览，其余一律 404
   "libraries": [{"id": "me", "name": "学习库", "owner": "名字", "base": "../_study/", "added": "2026-11-30"}]}
  base 是库根相对门户目录的路径，也可以是 http(s) 网址；"hidden": true 暂时不显示

用法：
  portal.py build <根目录>      扫描 → portal/registry.json + registry.js + thumbs/；
                               加 --standalone 再在库根写一个只含本库的首页 index.html
  portal.py hub build <门户>    libraries.json → index.html + hub/（库内文档变动不需要重跑）
  portal.py hub add <门户> <库> [--id --name --owner]   登记或更新一个库，并重建门户
  portal.py hub rm <门户> <id>  去掉一个库
  portal.py check <根目录>      检查登记：缺标题、入口文件不存在、路由重复、日期格式
  portal.py nginx <根目录> --server-name docs.example.com [--web-root /srv/docs]
                               生成 nginx 配置（站点 + 每篇文档的短路由），打印到标准输出
服务器上让同事「登记即上线」：文档目录推上来后跑一次 build（git hook / CI / 定时任务都行）。
"""
import argparse, json, os, re, shutil, sys
from datetime import datetime
from pathlib import Path

ASSETS = Path(__file__).resolve().parent.parent / "assets" / "portal"
SKIP = {"portal", "reader", "node_modules", ".git", ".check", "__pycache__"}
MAX_DEPTH = 5


def scan(root: Path) -> list[dict]:
    """找出根目录下所有 doc.json（跳过隐藏目录与生成物目录），整理成登记表条目。"""
    docs = []
    for dirpath, dirnames, filenames in os.walk(root):
        rel = Path(dirpath).relative_to(root)
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP and not d.startswith("."))
        if len(rel.parts) > MAX_DEPTH:
            dirnames[:] = []; continue
        if "doc.json" not in filenames or rel == Path("."):
            continue
        try:
            meta = json.loads((Path(dirpath) / "doc.json").read_text(encoding="utf-8"))
        except Exception as e:
            print(f"✗ {rel}/doc.json 解析失败：{e}", file=sys.stderr); continue
        entry = meta.get("entry") or "index.html"
        rp = rel.as_posix()
        d = {k: meta[k] for k in ("title", "summary", "kind", "tags", "author", "date", "updated", "verdict", "route", "hidden", "status", "topic", "section", "order", "standalone", "contents") if k in meta}
        d.update(id=rel.name if len(rel.parts) and rel.parts[0] == "docs" else rp, path=rp, href=meta.get("url") or f"{rp}/{entry}", entry=entry)
        if meta.get("url"):
            d["external"] = True
        if (Path(dirpath) / "content.js").exists():
            d["src"] = f"{rp}/content.js"          # study-research 阅读器的文章：可被跨文章全文搜索
        if meta.get("cover") and (Path(dirpath) / meta["cover"]).exists():
            d["cover"] = f"{rp}/{meta['cover']}"
        docs.append(d)
    return docs


def thumbs(root: Path, docs: list[dict]):
    """封面缩成 640px 的 JPEG，首页加载快；没有 PIL 就直接用原图。"""
    out = root / "portal" / "thumbs"; out.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image
    except ImportError:
        Image = None
    for d in docs:
        if "cover" not in d:
            continue
        src = root / d["cover"]
        name = re.sub(r"[^\w.-]+", "_", d["path"]) + ".jpg"
        dst = out / name
        if Image is None or src.suffix.lower() == ".svg":
            d["thumb"] = d["cover"]; continue
        try:
            if not dst.exists() or dst.stat().st_mtime < src.stat().st_mtime:
                with Image.open(src) as source:
                    im = source.convert("RGB")
                    im.thumbnail((640, 640)); im.save(dst, "JPEG", quality=82, optimize=True)
            d["thumb"] = f"portal/thumbs/{name}"
        except (OSError, ValueError):
            # Unsupported image formats must not prevent the library from building.
            d["thumb"] = d["cover"]


def site_of(root: Path) -> dict:
    f = root / "site.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"title": root.name}


def landing_of(site: dict, docs: list[dict]) -> dict | None:
    """A collection must point to a visible scanned article, never a hidden draft."""
    if not site.get("collection"):
        return None
    entry = site.get("entry")
    landing = next((d for d in docs if d["href"] == entry and not d.get("hidden")), None)
    if not landing:
        raise ValueError("collection 的 site.entry 必须指向可见文章的入口文件")
    return landing


def topics_of(root: Path, site: dict) -> list[dict]:
    """合集的主题清单：site.json 的 topics 优先，其次 study-research 库的 library.json。"""
    if site.get("topics"):
        return site["topics"]
    f = root / "library.json"
    try:
        return json.loads(f.read_text(encoding="utf-8")).get("topics", []) if f.exists() else []
    except Exception:
        return []


def contents_of(root: Path, site: dict, docs: list[dict]) -> list[dict]:
    """合集入口卡的分组目录：可见文章按 topic 分组；href 保持库内相对路径，由门户按库网址补全。"""
    names = {t["id"]: t.get("title") or t["id"] for t in topics_of(root, site) if t.get("id")}
    order = list(names)
    groups: dict[str, list[dict]] = {}
    for d in docs:
        groups.setdefault(d.get("topic") or "", []).append(d)
    keys = sorted(groups, key=lambda k: (order.index(k) if k in order else len(order), k))
    out = []
    for k in keys:
        items = sorted(groups[k], key=lambda d: (d.get("order") if isinstance(d.get("order"), (int, float)) else 1e9, d.get("date") or "", d["title"]))
        out.append({"name": names.get(k) or k or "其他", "items": [{"title": d["title"], "href": d["href"]} for d in items]})
    return out


def build(root: Path, standalone: bool = False) -> list[dict]:
    """生成门户卡（合集仅入口卡），始终返回完整 scan 结果供 reader/search；standalone 可写首页。"""
    root = root.resolve()
    docs = scan(root)
    pd = root / "portal"; pd.mkdir(exist_ok=True)
    shown = [d for d in docs if not d.get("hidden")]   # 隐藏的（草稿、样张）不进登记表：对外连标题都不露
    site = site_of(root)
    landing = landing_of(site, docs)
    cards = shown
    if landing is not None:
        # Only the portal collapses the collection; return all docs for the reader/search.
        card = {**landing, "title": site.get("title") or landing["title"],
                "summary": site.get("description", landing.get("summary", "")),
                "href": site["entry"], "collection": True,
                "contents": contents_of(root, site, shown)}
        # 合集的更新日期取其中最新的一篇，门户按它排序
        latest = max((d.get("updated") or d.get("date") or "" for d in shown), default="")
        if latest:
            card["updated"] = latest
        card.pop("route", None)  # site.entry, not the landing article's legacy short route, owns this link.
        cards = [card]
    thumbs(root, cards)
    reg = {"site": site, "generated": datetime.now().isoformat(timespec="seconds"), "docs": cards}
    (pd / "registry.json").write_text(json.dumps(reg, ensure_ascii=False, indent=1), encoding="utf-8")
    (pd / "registry.js").write_text("/* 由 portal.py build 生成，别手改 */\nwindow.PORTAL = " + json.dumps(reg, ensure_ascii=False) + ";\n", encoding="utf-8")
    if standalone:
        write_page(root, "portal/", {"site": {}, "libraries": [{"id": site.get("id") or root.name, "base": ""}]})
        print(f"✓ 库：{len(shown)} 篇可见、{len(cards)} 张门户卡（另有 {len(docs) - len(shown)} 篇隐藏）→ {root / 'index.html'}")
    else:
        drop_page(root, "portal/")
        print(f"✓ 库：{len(shown)} 篇可见、{len(cards)} 张门户卡（另有 {len(docs) - len(shown)} 篇隐藏）→ {pd / 'registry.js'}")
    return docs


def write_page(root: Path, asset_dir: str, hub: dict):
    """写门户首页：index.html + <asset_dir>/portal.css、portal.js、favicon.svg、fonts、libraries.js"""
    ad = root / asset_dir; ad.mkdir(parents=True, exist_ok=True)
    for f in ("portal.css", "portal.js", "favicon.svg"):
        shutil.copy(ASSETS / f, ad / f)
    shutil.copytree(ASSETS / "fonts", ad / "fonts", dirs_exist_ok=True)
    (ad / "libraries.js").write_text("/* 由 portal.py 生成，别手改：改库清单改 libraries.json，再 portal.py hub build */\nwindow.HUB = "
                                     + json.dumps(hub, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    title = (hub.get("site") or {}).get("title") or site_of(root).get("title", "文档")
    (root / "index.html").write_text((ASSETS / "index.html").read_text(encoding="utf-8").replace("{{TITLE}}", esc_html(title)).replace("{{A}}", asset_dir), encoding="utf-8")


def drop_page(root: Path, asset_dir: str):
    """库登记到门户后，去掉以前生成的单库首页（只删 portal.py 生成的文件）"""
    idx = root / "index.html"
    head = idx.read_text(encoding="utf-8")[:2000] if idx.exists() else ""
    if "portal.py" in head and "生成" in head and "别手改" in head:
        idx.unlink()
    ad = root / asset_dir
    for f in ("portal.css", "portal.js", "favicon.svg", "libraries.js"):
        (ad / f).unlink(missing_ok=True)
    shutil.rmtree(ad / "fonts", ignore_errors=True)


def esc_html(s: str) -> str:
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# ---------- 门户（hub）：libraries.json 是唯一手改的文件 ----------
def hub_read(hub: Path) -> dict:
    f = hub / "libraries.json"
    if not f.exists():
        return {"site": {"title": "文档门户", "description": "各人的学习库汇总在这里。每个库自己登记，门户只读登记表。"}, "libraries": []}
    return json.loads(f.read_text(encoding="utf-8"))


def hub_write(hub: Path, data: dict):
    hub.mkdir(parents=True, exist_ok=True)
    (hub / "libraries.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def hub_build(hub: Path) -> dict:
    hub = hub.resolve()
    data = hub_read(hub)
    if not (hub / "libraries.json").exists():
        hub_write(hub, data)
    changed = False
    for l in data.get("libraries", []):                # 手加的本机库没写 url 时补上 /<id>/
        if not l.get("url") and not re.match(r"https?://", l.get("base", "")):
            l["url"] = f"/{l.get('id')}/"; changed = True
    if changed:
        hub_write(hub, data)
    ids = [l.get("id") for l in data.get("libraries", [])]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        print(f"✗ libraries.json 里 id 重复：{'、'.join(dup)}", file=sys.stderr); sys.exit(1)
    write_page(hub, "hub/", {**data, "source": "libraries.json"})
    write_nginx(hub, data)
    for l in data.get("libraries", []):
        b = l.get("base", "")
        if not re.match(r"https?://", b) and not (hub / b / "portal" / "registry.js").exists():
            print(f"  ⚠ {l.get('id')}：{b}portal/registry.js 不存在（路径不对，或该库还没 build）")
    print(f"✓ 门户：{len(data.get('libraries', []))} 个库 → {hub / 'index.html'}")
    return data


RESERVED_IDS = {"hub", "portal", "reader", "libraries.json", "index.html"}


def write_nginx(hub: Path, data: dict):
    """门户网址到本机库目录的映射：/<库 id>/ → 库根。写到门户目录的 .nginx.conf（点开头，不会被网页读到），
    网关站点配置 include 它；库清单变了要让 nginx 重载（17 上是 gw apply）。"""
    lines = ["# 由 portal.py hub build 按 libraries.json 生成，别手改", "# 门户在 /；每个本机库在 /<id>/（经网址打开时用，网址里不出现磁盘路径）"]
    # 草稿（doc.json 的 hidden）对外一律 404，只有 libraries.json 的 preview_hosts 里的域名能打开预览。
    # 正则 location 按出现顺序匹配，这些要写在通用映射前面；用命名捕获，if 里的正则匹配会清掉 $1 $2。
    hosts = data.get("preview_hosts") or []
    guard = f'if ($host !~* "^(?:{"|".join(re.escape(h) for h in hosts)})$") {{ return 404; }}' if hosts else "return 404;"
    for l in data.get("libraries", []):
        b = l.get("base", "")
        if re.match(r"https?://", b) or not l.get("url"):
            continue
        d = (hub / b).resolve()
        drafts = [x for x in scan(d) if x.get("hidden") and x["path"].startswith("docs/")]
        if drafts:
            names = "|".join(re.escape(x["path"][5:]) for x in drafts)
            lines.append(f"location ~ ^{re.escape(l['url'])}(?:docs/)?(?<draft>{names})(?<rest>/.*)?$ {{ {guard} alias {d}/docs/$draft$rest; index web.html index.html; add_header Cache-Control \"no-cache\"; }}")
    for l in data.get("libraries", []):
        b = l.get("base", "")
        if re.match(r"https?://", b) or not l.get("url"):
            continue
        d = (hub / b).resolve()
        lines.append(f"location {l['url']} {{ alias {d}/; index index.html; add_header Cache-Control \"no-cache\"; }}")
        if (d / "docs").is_dir():
            # /<id>/<文章>/ → 库的 docs/<文章>/（网址不带 docs/）；库根的其他条目（reader/、portal/、library.js…）照旧
            top = sorted(re.escape(x.name) for x in d.iterdir() if x.name != "docs" and not x.name.startswith("."))
            skip = "|".join(top + ["docs"])
            lines.append(f"location ~ ^{re.escape(l['url'])}(?!(?:{skip})(?:/|$))(.+)$ {{ alias {d}/docs/$1; index web.html index.html; add_header Cache-Control \"no-cache\"; }}")
    lines.append(f"location = /libraries.json {{ root {hub}; add_header Cache-Control \"no-store\"; }}")
    # 门户根 location / 由站点配置自己写（root 指向门户目录），这里不生成，免得与网关的默认 location / 冲突
    (hub / ".nginx.conf").write_text("\n".join(lines) + "\n", encoding="utf-8")


def hub_add(hub: Path, lib: Path, lid: str | None = None, name: str | None = None, owner: str | None = None) -> dict:
    hub, lib = hub.resolve(), lib.resolve()
    if not (lib / "portal" / "registry.js").exists():
        print(f"✗ {lib} 还不是已构建的库（缺 portal/registry.js）：先在库里跑 portal.py build 或 study.py build", file=sys.stderr); sys.exit(1)
    site = site_of(lib)
    data = hub_read(hub)
    base = os.path.relpath(lib, hub).replace(os.sep, "/").rstrip("/") + "/"
    libs = data.setdefault("libraries", [])
    cur = next((l for l in libs if l.get("base") == base), None) or next((l for l in libs if lid and l.get("id") == lid), None)
    entry = {"id": lid or (cur or {}).get("id") or site.get("id") or lib.name.strip("_") or lib.name,
             "name": name or site.get("title") or lib.name, "owner": owner or site.get("owner") or (cur or {}).get("owner", ""),
             "base": base, "added": (cur or {}).get("added") or datetime.now().strftime("%Y-%m-%d")}
    if entry["id"] in RESERVED_IDS:
        print(f"✗ id「{entry['id']}」是门户保留名，用 --id 换一个", file=sys.stderr); sys.exit(1)
    entry["url"] = f"/{entry['id']}/"
    if cur:
        cur.update({k: v for k, v in entry.items() if v})
    else:
        if any(l.get("id") == entry["id"] for l in libs):
            print(f"✗ 门户里已有 id「{entry['id']}」的另一个库，用 --id 换一个", file=sys.stderr); sys.exit(1)
        libs.append(entry)
    hub_write(hub, data)
    hub_build(hub)
    return entry


def hub_rm(hub: Path, lid: str):
    data = hub_read(hub.resolve())
    n = len(data.get("libraries", []))
    data["libraries"] = [l for l in data.get("libraries", []) if l.get("id") != lid]
    if len(data["libraries"]) == n:
        print(f"✗ 没有 id 为「{lid}」的库", file=sys.stderr); sys.exit(1)
    hub_write(hub.resolve(), data); hub_build(hub)


def check(root: Path) -> int:
    docs, bad, routes = scan(root.resolve()), 0, {}
    for d in docs:
        p = root / d["path"]
        problems = []
        if not d.get("title"): problems.append("缺 title")
        if not d.get("external") and not (p / d["entry"]).exists(): problems.append(f"入口 {d['entry']} 不存在")
        for k in ("date", "updated"):
            if d.get(k) and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(d[k])): problems.append(f"{k} 应为 YYYY-MM-DD")
        if d.get("route"):
            if not str(d["route"]).startswith("/"): problems.append("route 要以 / 开头")
            if d["route"] in routes: problems.append(f"route 与 {routes[d['route']]} 重复")
            routes[d["route"]] = d["path"]
        bad += bool(problems)
        print(f"{'✗' if problems else '✓'} {d['path']}  {d.get('title', '')}" + (f"  ← {'；'.join(problems)}" if problems else ""))
    print(f"共 {len(docs)} 篇，{bad} 篇有问题")
    return bad


def nginx(root: Path, server_name: str, web_root: str | None) -> str:
    """生成站点配置：根目录是网关首页，每个 doc.json 里的 route 映射到它自己的目录。"""
    base = (web_root or str(root.resolve())).rstrip("/")
    lines = [
        "# 由 portal.py nginx 生成：网关首页 + 每篇文档的短路由",
        "server {",
        "    listen 80;",
        f"    server_name {server_name};",
        f"    root {base};",
        "    index index.html;",
        "    charset utf-8;",
        "    absolute_redirect off;          # 跳转用相对地址，挂在反向代理或非 80 端口后也不丢端口",
        "    location = /portal/registry.json { add_header Cache-Control \"no-store\"; }",
        "    location / { try_files $uri $uri/ =404; }",
        "    # 团队内部用：加一层登录（basic auth 或公司 SSO 网关）",
        "    # auth_basic \"docs\"; auth_basic_user_file /etc/nginx/.htpasswd;",
    ]
    for d in scan(root.resolve()):
        r = str(d.get("route") or "").rstrip("/")
        if not r.startswith("/"):
            continue
        lines += [f"    # {d.get('title', '')}",
                  f"    location = {r} {{ return 301 {r}/; }}",
                  f"    location {r}/ {{ alias {base}/{d['path']}/; index {d['entry']}; }}"]   # alias 不和 try_files 混用（nginx 的老坑）
    lines.append("}")
    return "\n".join(lines) + "\n"


def main():
    ap = argparse.ArgumentParser(description="文档门户：库扫描 doc.json 生成登记表，门户按 libraries.json 汇总多个库")
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("build"); p.add_argument("root"); p.add_argument("--standalone", action="store_true", help="库根再写一个单库首页")
    p = sp.add_parser("check"); p.add_argument("root")
    p = sp.add_parser("nginx"); p.add_argument("root"); p.add_argument("--server-name", required=True); p.add_argument("--web-root")
    p = sp.add_parser("hub"); hp = p.add_subparsers(dest="op", required=True)
    q = hp.add_parser("build"); q.add_argument("hub")
    q = hp.add_parser("add"); q.add_argument("hub"); q.add_argument("lib"); q.add_argument("--id"); q.add_argument("--name"); q.add_argument("--owner")
    q = hp.add_parser("rm"); q.add_argument("hub"); q.add_argument("id")
    a = ap.parse_args()
    if a.cmd == "hub":
        hub = Path(a.hub).expanduser()
        if a.op == "build": hub_build(hub)
        elif a.op == "add": hub_add(hub, Path(a.lib).expanduser(), a.id, a.name, a.owner)
        else: hub_rm(hub, a.id)
        return
    root = Path(a.root).expanduser()
    if a.cmd == "build": build(root, a.standalone)
    elif a.cmd == "check": sys.exit(1 if check(root) else 0)
    else: sys.stdout.write(nginx(root, a.server_name, a.web_root))


if __name__ == "__main__":
    main()
