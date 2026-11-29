#!/usr/bin/env python3
"""文档网关：扫描目录树里每个文档自己放的 doc.json，生成一个好看的索引首页。

网关只管「索引和入口」，不管文档怎么写——每篇文档用什么框架、什么样式都行，
只要在它的目录里放一个 doc.json（登记信息），就会出现在网关首页，并可以有自己的路由。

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
    "route": "/harnessrouter",           部署到服务器时的短路由（portal.py nginx 会生成配置）
    "verdict": "观望",                    可选的结论标签
    "hidden": false                      true 则不在首页显示（目录树里仍可见）
  }

网关根目录的 site.json（可选）：{"title": "学习库", "description": "……"}

用法：
  portal.py build <根目录>      扫描 → portal/registry.json + registry.js + thumbs/，并写首页 index.html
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
        d = {k: meta[k] for k in ("title", "summary", "kind", "tags", "author", "date", "updated", "verdict", "route", "hidden", "status") if k in meta}
        d.update(id=rel.name if len(rel.parts) and rel.parts[0] == "docs" else rp, path=rp, href=f"{rp}/{entry}", entry=entry)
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
        if Image is None:
            d["thumb"] = d["cover"]; continue
        if not dst.exists() or dst.stat().st_mtime < src.stat().st_mtime:
            im = Image.open(src).convert("RGB"); im.thumbnail((640, 640)); im.save(dst, "JPEG", quality=82, optimize=True)
        d["thumb"] = f"portal/thumbs/{name}"


def site_of(root: Path) -> dict:
    f = root / "site.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"title": root.name}


def build(root: Path) -> list[dict]:
    root = root.resolve()
    docs = scan(root)
    pd = root / "portal"; pd.mkdir(exist_ok=True)
    for f in ("portal.css", "portal.js"):
        shutil.copy(ASSETS / f, pd / f)
    shutil.copytree(ASSETS / "fonts", pd / "fonts", dirs_exist_ok=True)
    thumbs(root, docs)
    site = site_of(root)
    reg = {"site": site, "generated": datetime.now().isoformat(timespec="seconds"), "docs": docs}
    (pd / "registry.json").write_text(json.dumps(reg, ensure_ascii=False, indent=1), encoding="utf-8")
    (pd / "registry.js").write_text("/* 由 portal.py build 生成，别手改 */\nwindow.PORTAL = " + json.dumps(reg, ensure_ascii=False) + ";\n", encoding="utf-8")
    title = site.get("title", "文档")
    (root / "index.html").write_text((ASSETS / "index.html").read_text(encoding="utf-8").replace("{{TITLE}}", title), encoding="utf-8")
    print(f"✓ 网关：{len(docs)} 篇已登记 → {root / 'index.html'}")
    return docs


def check(root: Path) -> int:
    docs, bad, routes = scan(root.resolve()), 0, {}
    for d in docs:
        p = root / d["path"]
        problems = []
        if not d.get("title"): problems.append("缺 title")
        if not (p / d["entry"]).exists(): problems.append(f"入口 {d['entry']} 不存在")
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
    ap = argparse.ArgumentParser(description="文档网关：扫描 doc.json 生成索引首页")
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("build"); p.add_argument("root")
    p = sp.add_parser("check"); p.add_argument("root")
    p = sp.add_parser("nginx"); p.add_argument("root"); p.add_argument("--server-name", required=True); p.add_argument("--web-root")
    a = ap.parse_args()
    root = Path(a.root).expanduser()
    if a.cmd == "build": build(root)
    elif a.cmd == "check": sys.exit(1 if check(root) else 0)
    else: sys.stdout.write(nginx(root, a.server_name, a.web_root))


if __name__ == "__main__":
    main()
