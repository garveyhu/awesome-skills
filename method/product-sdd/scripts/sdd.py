#!/usr/bin/env python3
"""Optional local helper for Product SDD. Python 3.9+, standard library only."""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import uuid
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from datetime import datetime
from hashlib import sha256
from pathlib import Path
from typing import Any

VERSION = "0.3.1"
ASSETS = Path(__file__).resolve().parents[1] / "assets"
BUNDLED = {}
START, END = "<!-- sdd:start -->", "<!-- sdd:end -->"
CHANGE = re.compile(r"\d{6}-[\w][\w-]{0,70}")
AC = re.compile(r"AC-\d{2,}")
RULE = re.compile(r"[A-Z][A-Z0-9-]*-\d+")
IGNORED = {".git", ".DS_Store", "__pycache__", "node_modules", ".venv", ".pytest_cache"}
STATES = ("draft", "blocked", "ready", "doing", "review")
LABEL = {
    "draft": "提案",
    "blocked": "受阻",
    "ready": "可开始",
    "doing": "进行中",
    "review": "待复核",
}
EMPTY = {
    "",
    "pending",
    "todo",
    "待定",
    "待确认",
    "待补",
    "待填写",
    "待验证",
    "待决",
    "tbd",
}


def require(ok: object, msg: str) -> None:
    if not ok:
        raise ValueError(msg)


def now() -> str:
    return datetime.now().astimezone().isoformat(timespec="microseconds")


def read(p: Path) -> str:
    require(not p.is_symlink() and p.is_file(), f"需要常规文件 {p.name}")
    return p.read_text(encoding="utf-8")


def write(p: Path, data: str | bytes, *, replace: bool = False) -> None:
    require(not p.is_symlink(), f"拒绝写入软链接 {p.name}")
    require(replace or not p.exists(), f"拒绝覆盖 {p.name}")
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name(".sdd-" + uuid.uuid4().hex)
    try:
        tmp.write_bytes(data if isinstance(data, bytes) else data.encode("utf-8"))
        tmp.replace(p)
    finally:
        tmp.unlink(missing_ok=True)


def template(name: str, **values: str) -> str:
    data = BUNDLED[name] if BUNDLED else read(ASSETS / (name + ".md"))
    for key, value in values.items():
        data = data.replace("{{" + key + "}}", value)
    return data


def portable(root: Path) -> None:
    """Export one self-contained script without installing a skill or changing project policy."""
    dest = inside(root, "tools/sdd.py")
    body = read(Path(__file__).resolve())
    if not BUNDLED:
        names = ("agent", "index", "product", "spec", "tasks", "design", "docs")
        templates = {k: read(ASSETS / (k + ".md")) for k in names}
        body = body.replace(
            "\nBUNDLED = {}\n",
            "\nBUNDLED = "
            + json.dumps(templates, ensure_ascii=True, sort_keys=True, indent=2)
            + "\n",
            1,
        )
    if dest.exists():
        require(read(dest) == body, "tools/sdd.py 已存在且内容不同，未覆盖。先比较版本")
        print("项目已有同版 tools/sdd.py")
        return
    write(dest, body)
    print("已导出 tools/sdd.py，可连同项目交接，无需另装技能")


def canonical(obj: object) -> str:
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=2) + "\n"


def digest(obj: object) -> str:
    return sha256(canonical(obj).encode()).hexdigest()


def inside(root: Path, rel: str) -> Path:
    require(
        rel
        and not rel.startswith("/")
        and "\\" not in rel
        and ":" not in rel
        and all(x not in ("", ".", "..") for x in rel.split("/")),
        "只允许项目内相对路径 " + rel,
    )
    p = root
    for piece in rel.split("/"):
        p = p / piece
        require(not p.is_symlink(), "不跟随软链接 " + rel)
    return p


def files(p: Path) -> Iterator[Path]:
    require(not p.is_symlink(), f"不跟随软链接 {p.name}")
    if p.is_file():
        yield p
    else:
        require(p.is_dir(), f"找不到 {p.name}")
        for child in sorted(p.iterdir()):
            if child.name not in IGNORED and child.suffix != ".pyc":
                yield from files(child)


def fingerprint(base: Path, paths: Iterable[Path]) -> str:
    stamps = {}
    for p in paths:
        for f in files(p):
            stamps[f.relative_to(base).as_posix()] = sha256(f.read_bytes()).hexdigest()
    return digest(stamps)


def tree(p: Path) -> str:
    return fingerprint(p, [p])


def meta(d: Path) -> dict[str, str]:
    data = read(d / "tasks.md")
    fields = {}
    for key in ("Status", "Next", "Decision", "Watch", "Limits", "Base"):
        matches = re.findall("^" + key + r":[ \t]*(.*)$", data, re.MULTILINE)
        require(len(matches) == 1, f"{d.name}/tasks.md 需要一行 {key}:")
        fields[key] = matches[0].strip()
    require(fields["Status"] in STATES, "状态无效 " + d.name)
    require(fields["Next"].lower() not in EMPTY, "请写具体 Next")
    # Next 会被写进入口，不能让用户粘贴的示例改变索引边界。
    require("<!--" not in fields["Next"], "Next 中不能包含索引标记")
    return fields


def cases(d: Path, strict: bool = True) -> dict[str, list[str]]:
    rows = {}
    for line in read(d / "spec.md").splitlines():
        if not re.match(r"^\s*\|\s*AC-", line):
            continue
        values = [x.strip() for x in line.strip().strip("|").split("|")]
        key = values[0]
        require(AC.fullmatch(key) and key not in rows, "AC 编号错误或重复 " + key)
        require(
            len(values) == 4 and all(values),
            key + " 需要编号、规则号、前提动作、预期结果四列",
        )
        ids = [x.strip() for x in re.split("[,、，]", values[1])]
        require(
            all(RULE.fullmatch(x) for x in ids), key + " 请使用类似 EXPORT-01 的规则号"
        )
        if strict:
            require(
                values[2] != "具体起点与动作" and values[3] != "具体结果",
                "请补全验收 " + key,
            )
        rows[key] = ids
    require(rows or not strict, "没有验收行，格式见 spec.md 模板")
    return rows


def inconclusive(output: str, requested: list[str]) -> bool:
    """识别不能证明验收通过的命令输出，兼顾旧版留下的活动记录。"""
    # pytest 的跳过数可能排在通过数之后，unittest 则在括号里给出。
    summary = re.sub(r"\x1b\[[0-9;]*m", "", output)
    if re.search(
        r"(?im)^\s*(?:ran 0 tests?\b|no tests? (?:found|ran|collected)|"
        r"AC-\d{2,}\s+(?:FAIL|SKIP)\b)|\bskipped=[1-9]\d*|"
        r"\b[1-9]\d*\s+(?:skipped|failed|xfailed)\b",
        summary,
    ):
        return True
    # 通用测试可以只输出框架摘要。若同时给出 AC 行，两种映射必须一一相符。
    if requested:
        labels = re.findall(r"(?im)^\s*(AC-\d{2,})\s+PASS\b", summary)
        if labels and sorted(labels) != sorted(requested):
            return True
    return False


@contextmanager
def lock(s: Path) -> Iterator[None]:
    path = s / ".sdd-lock"
    try:
        path.mkdir()
    except FileExistsError:
        raise ValueError("项目正被另一操作使用，请核实 .sdd-lock")
    try:
        yield
    finally:
        path.rmdir()


def init(a: argparse.Namespace) -> None:
    root = Path(a.root).resolve()
    name = a.name or root.name
    require(name.strip() and "\n" not in name and "<!--" not in name, "需要项目名")
    require(root.is_dir(), "请先创建或指定已有的项目根目录")
    s = inside(root, "specs")
    require(
        not s.exists() or (s.is_dir() and not any(s.iterdir())),
        "已有 specs 内容，保留原状。先读现有入口并按实际结构接入",
    )
    uid = uuid.uuid4().hex
    index = template("index", project=name, uid=uid)
    product = template("product", project=name)
    # Only create a knowledge index on explicit request and when no material would be displaced.
    docs_index = source_index = None
    if a.docs:
        directory = inside(root, "docs")
        require(
            not directory.exists() or directory.is_dir(), "docs 已被文件占用，未改动"
        )
        docs_index = inside(directory, "README.md")
        if not directory.exists() or not any(directory.iterdir()):
            source_index = template("docs", project=name)
        else:
            print("保留已有 docs/ 内容，按原目录和入口引用")
        if source_index is not None or docs_index.is_file():
            heading = "## 资料与规格如何配合"
            index = index.replace(
                heading,
                heading + "\n\n先查[资料索引](../docs/README.md)，按需读取相关来源。",
            )
    write(s / "README.md", index)
    write(s / "current/product.md", product)
    Project(root).sync()
    if docs_index is not None and source_index is not None:
        write(docs_index, source_index)
        print("已建立 docs/README.md")
    if a.agent:
        p = root / "AGENTS.md"
        if p.exists() or p.is_symlink():
            print("已保留原 AGENTS.md。按权限补充 specs/README.md 引用")
        else:
            write(p, template("agent", project=name))
    print("已建立 specs/README.md 与 specs/current/product.md")


class Project:
    def __init__(self, root: str | Path) -> None:
        self.root = Path(root).resolve()
        self.s = inside(self.root, "specs")
        self.index = self.s / "README.md"
        self.current = inside(self.s, "current")
        self.archive = inside(self.s, "archive")
        page = read(self.index)
        uid = re.findall(r"<!-- product-sdd:([0-9a-f]{32}) -->", page)
        require(
            len(uid) == 1
            and page.count(START) == page.count(END) == 1
            and page.index(START) < page.index(END),
            "入口不属于本工具或标记已变，请按原结构手工接入",
        )
        self.uid = uid[0]
        read(self.current / "product.md")

    def change(self, key: str) -> Path:
        require(
            CHANGE.fullmatch(key), "需要 YYMMDD-短名，仅用文字、数字、短横线、下划线"
        )
        datetime.strptime(key[:6], "%y%m%d")
        return inside(self.s, key)

    def active(self) -> list[Path]:
        return [
            self.change(p.name)
            for p in sorted(self.s.iterdir())
            if CHANGE.fullmatch(p.name)
        ]

    def history(self) -> list[tuple[dict[str, Any], Path]]:
        entries = []
        if self.archive.exists():
            for p in sorted(self.archive.iterdir()):
                if CHANGE.fullmatch(p.name):
                    q = inside(self.archive, p.name + "/receipt.json")
                    r = json.loads(read(q))
                    require(
                        r["project"] == self.uid and r["change"] == p.name,
                        "归档标识不符 " + p.name,
                    )
                    entries.append((r, p))
        return sorted(entries, key=lambda x: x[0]["order"], reverse=True)

    def baseline(self) -> str:
        return tree(self.current)

    @staticmethod
    def last_accepted(
        history: list[tuple[dict[str, Any], Path]],
    ) -> dict[str, Any] | None:
        """撤回不产生新基线，检查和写入都要追溯到最近的有效归档。"""
        return next((r for r, _ in history if r["action"] != "withdraw"), None)

    def page(self) -> str:
        old = read(self.index)
        lines = ["## 本轮与下一步", ""]
        base = self.baseline()
        for d in self.active():
            m = meta(d)
            warning = "" if base == m["Base"] else " · 基线已变，先复核"
            lines.append(
                f"- [{d.name}]({d.name}/spec.md) · {LABEL[m['Status']]}{warning} · "
                f"[任务]({d.name}/tasks.md) · {m['Next']}"
            )
        if len(lines) == 2:
            lines.append("当前没有活动项。新需求先确认业务例子与范围。")
        lines += ["", "## 最近记录", ""]
        h = self.history()
        for r, d in h[:5]:
            label = "撤回" if r["action"] == "withdraw" else "已验收"
            lines.append(
                f"- [{d.name}](archive/{d.name}/tasks.md) · {label} · {r['at'][:10]}"
            )
        if not h:
            lines.append("暂无归档。")
        elif len(h) > 5:
            lines.append("- [更早的决定](archive/)")
        return (
            old.split(START)[0]
            + START
            + "\n"
            + "\n".join(lines)
            + "\n"
            + END
            + old.split(END)[1]
        )

    def sync(self) -> None:
        page = self.page()
        if page != read(self.index):
            write(self.index, page, replace=True)

    def new(self, a: argparse.Namespace) -> None:
        date = a.date or datetime.now().strftime("%y%m%d")
        d = self.change(date + "-" + a.slug)
        require(
            not d.exists() and not (self.archive / d.name).exists(),
            "已有同名活动项或归档，另取短名",
        )
        self.page()
        data = {
            k: template(k, change=d.name, base=self.baseline())
            for k in (["spec", "tasks", "design"] if a.design else ["spec", "tasks"])
        }
        d.mkdir()
        for k, text in data.items():
            write(d / (k + ".md"), text)
        self.sync()
        print("specs/" + d.name)

    def watched(self, m: dict[str, str]) -> str:
        require(
            m["Watch"].strip().lower() not in EMPTY,
            "请先将 Watch 改为本项目实际交付、测试或关键依据的相对路径",
        )
        rels = [s.strip() for s in m["Watch"].split("|")]
        require(len(set(rels)) == len(rels), "Watch 有重复项")
        result = []
        for rel in rels:
            p = inside(self.root, rel)
            require(
                rel.split("/")[0].casefold() not in ("specs", ".git", ".agents"),
                "Watch 需指向实现、测试或依据",
            )
            require(p.is_file() or p.is_dir(), "Watch 路径不存在 " + rel)
            result.append(p)
        return fingerprint(self.root, result)

    def snapshot(self, d: Path) -> dict[str, str]:
        m = meta(d)
        require(m["Status"] in ("ready", "doing", "review"), "此项尚处于提案或受阻状态")
        require(m["Decision"].lower() not in EMPTY, "请先写 Decision 依据")
        require(m["Base"] == self.baseline(), "现行规格已变，请核对差异后 rebase")
        docs = [d / "spec.md"]
        for name in ("design.md", "next"):
            p = inside(d, name)
            if p.exists():
                docs.append(p)
        return {
            "project": self.uid,
            "change": d.name,
            "base": m["Base"],
            "decision": m["Decision"],
            "spec": fingerprint(d, docs),
            "paths": m["Watch"],
            "work": self.watched(m),
        }

    def verify(self, d: Path, a: argparse.Namespace, command: list[str]) -> int:
        acs, snap = cases(d), self.snapshot(d)
        at = now()
        rec = {"at": at, "snapshot": snap, "kind": a.action}
        requested = [k.strip() for k in a.ac.split(",")] if a.ac else []
        require(
            len(set(requested)) == len(requested) and set(requested) <= set(acs),
            "指定的 AC 重复或不属于本轮",
        )
        if a.action == "record":
            require(
                requested and a.note.strip(), "人工核验需要指定 AC、观察结果和证据文件"
            )
            proof = inside(d, a.proof)
            require(
                proof.is_file()
                and proof.stat().st_size
                and a.proof.startswith("evidence/"),
                "请在本次目录的 evidence/ 中保留非空人工证据",
            )
            ok = a.result == "pass"
            rec.update(
                proof=a.proof,
                sha256=sha256(proof.read_bytes()).hexdigest(),
                note=a.note,
            )
            results = {k: ok for k in requested}
        else:
            require(command, "请在 -- 之后传入已检查的测试命令")
            require(a.timeout > 0, "超时应为正秒数")
            env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
            try:
                r = subprocess.run(
                    command,
                    cwd=self.root,
                    env=env,
                    check=False,
                    capture_output=True,
                    timeout=a.timeout,
                )
            except (OSError, subprocess.TimeoutExpired) as exc:
                # A failed rerun must invalidate a previous success even before any case prints.
                reason = (
                    "测试命令超时"
                    if isinstance(exc, subprocess.TimeoutExpired)
                    else str(exc)
                )
                r = subprocess.CompletedProcess(
                    command, 124, b"", reason.encode("utf-8")
                )
            output = (r.stdout + b"\n" + r.stderr).decode("utf-8", "replace").strip()
            print(output)

            def redact(text: str) -> str:
                return text.replace(str(self.root), ".").replace(str(Path.home()), "~")

            rec.update(
                command=[redact(t) for t in command],
                exit=r.returncode,
                output=redact(output),
            )
            ok = r.returncode == 0 and bool(output)
            if inconclusive(output, requested):
                print("存在失败、未执行、跳过项或 AC 编号不符，请核查本次输出")
                ok = False
            if requested:
                results = {k: ok for k in requested}
                rec["mapping"] = "explicit"
            else:
                results = {}
                invalid_output = False
                for line in r.stdout.decode("utf-8", "replace").splitlines():
                    match = re.match(
                        r"^(AC-\d{2,})\s+(PASS|FAIL)\s+(\S.*)$", line.strip()
                    )
                    if match:
                        k, state, _ = match.groups()
                        if k in results or k not in acs:
                            invalid_output = True
                            print("输出编号未知或重复", k)
                            continue
                        results[k] = state == "PASS"
                if invalid_output or not results:
                    print("需要唯一的 AC-01 PASS 观察结果，或通过 --ac 显式关联测试")
                    results = {k: False for k in acs}
                if not ok:
                    # A partial or aborted suite leaves the remaining cases unproven.
                    results = {key: results.get(key, False) for key in acs}
                ok = ok and all(results.values())
                rec["mapping"] = "lines"
        require(self.snapshot(d) == snap, "检查过程中受测内容变化，请复跑")
        rec.update(results=results, ok=ok)
        rec["digest"] = digest(rec)
        q = inside(d, "checks/" + re.sub(r"\D", "", at) + ".json")
        write(q, canonical(rec))
        self.sync()
        print(("PASS" if ok else "FAIL"), q.relative_to(self.root))
        return 0 if ok else 1

    def coverage(self, d: Path) -> tuple[list[str], int, bool | None]:
        acs, snap = cases(d), self.snapshot(d)
        results, latest, stale = {}, None, 0
        checks = inside(d, "checks")
        for path in sorted(checks.glob("*.json")):
            rec = json.loads(read(path))
            code = rec.pop("digest")
            require(digest(rec) == code, "校验记录被改动 " + path.name)
            require(
                rec["snapshot"]["project"] == self.uid
                and rec["snapshot"]["change"] == d.name,
                "校验记录属于其他项目或需求",
            )
            if rec["snapshot"] != snap:
                stale += 1
                continue
            if rec["kind"] == "record":
                p = inside(d, rec["proof"])
                require(
                    p.is_file() and sha256(p.read_bytes()).hexdigest() == rec["sha256"],
                    "人工证据已改变 " + rec["proof"],
                )
            # 升级前的活动项目也须重验有歧义的记录，历史文件始终只读。
            valid = rec["ok"] is True
            if valid and rec["kind"] == "verify":
                requested = list(rec["results"]) if rec["mapping"] == "explicit" else []
                valid = not inconclusive(rec["output"], requested)
            for key, passed in rec["results"].items():
                require(key in acs, "证据编号不属于本轮 " + key)
                results[key] = passed is True and valid
            latest = valid
        missing = [k for k in acs if not results.get(k)]
        return missing, stale, latest

    def rebase(self, d: Path, a: argparse.Namespace) -> None:
        m = meta(d)
        base = self.baseline()
        require(m["Base"] != base, "当前基线没有变化")
        last = self.last_accepted(self.history())
        require(
            not last or last["after"] == base, "现行规格与最近归档不一致，先核对来源"
        )
        require(a.reason.strip().lower() not in EMPTY, "需要填写重核结论")
        # 只改 meta 读取的字段，避免误改任务正文引用的旧摘要。
        txt = re.sub(r"(?m)^Base:.*$", "Base: " + base, read(d / "tasks.md"))
        txt += f"\n- {now()[:10]} · 重核 {m['Base'][:12]} → {base[:12]} · {a.reason}\n"
        write(d / "tasks.md", txt, replace=True)
        self.sync()
        print("已更新基线，旧证据不能用于本次归档")

    def closing(self, d: Path, keep: str | None) -> dict[Path, bytes]:
        m = meta(d)
        require(m["Status"] == "review", "需要先进入 review 并核对实际结果")
        missing, stale, ok = self.coverage(d)
        require(
            ok and not missing,
            f"缺少有效通过记录 {', '.join(missing)}，过期记录 {stale} 份",
        )
        require(m["Limits"].lower() not in EMPTY, "请写实测边界 Limits")
        todo = read(d / "tasks.md")
        require(
            re.search(r"(?im)^\s*[-*] \[x\]", todo)
            and not re.search(r"(?m)^\s*[-*] \[ \]", todo),
            "需完成范围内的任务并逐项核对",
        )
        stage = inside(d, "next")
        edits = {}
        if keep:
            require(
                keep.strip() and not stage.exists(),
                "现行规则不变时写理由，不能留 next/",
            )
        else:
            require(stage.is_dir(), "请准备 next/，仅修复偏差可用 --keep 理由")
            for f in files(stage):
                rel = f.relative_to(stage).as_posix()
                dest = inside(self.current, rel)
                require(
                    f.suffix == ".md" and read(f).strip(), "next/ 仅接受非空 Markdown"
                )
                require(dest not in edits, "重复路径 " + rel)
                edits[dest] = f.read_bytes()
            require(
                any(not p.exists() or p.read_bytes() != b for p, b in edits.items()),
                "没有待合入的现行文档变化",
            )
        merged = {p: read(p) for p in files(self.current) if p.suffix == ".md"}
        merged.update({p: data.decode("utf-8") for p, data in edits.items()})
        require(
            "尚未建立已验基线" not in merged[self.current / "product.md"],
            "首轮需写明现行产品和依据",
        )
        ids = {rule for group in cases(d).values() for rule in group}
        seen = set(
            re.findall(
                r"(?<![A-Za-z0-9-])[A-Z][A-Z0-9-]*-\d+(?![A-Za-z0-9-])",
                "\n".join(merged.values()),
            )
        )
        old = "\n".join(read(p) for p in files(self.current) if p.suffix == ".md")
        previous = set(
            re.findall(r"(?m)^[ \t]*(?:\||[-*])\s*([A-Z][A-Z0-9-]*-\d+)(?=[ \t|])", old)
        )
        required = ids | {x for x in previous if not AC.fullmatch(x)}
        require(
            required <= seen,
            "现行规格缺少规则或退役说明 " + ", ".join(sorted(required - seen)),
        )
        return edits

    def close(self, d: Path, a: argparse.Namespace) -> None:
        self.page()
        h = self.history()
        target = inside(self.archive, d.name)
        require(not target.exists(), "归档重名，未操作")
        require(
            not inside(d, "receipt.json").exists(), "工作目录中已有归档凭据，先复核"
        )
        m = meta(d)
        if a.withdraw is not None or a.keep is not None:
            reason = a.withdraw if a.withdraw is not None else a.keep
            require(
                reason.strip().lower() not in EMPTY and "\n" not in reason,
                "请给出单行、具体的归档理由",
            )
        action = "withdraw" if a.withdraw else ("keep" if a.keep else "apply")
        if action == "withdraw":
            require(a.withdraw.strip(), "需要说明撤回原因")
            edits, work = {}, ""
        else:
            edits, work = self.closing(d, a.keep), self.watched(m)
        record = {
            "project": self.uid,
            "change": d.name,
            "action": action,
            "at": now(),
            "reason": a.withdraw or a.keep or "",
            "work": work,
            "paths": m["Watch"],
            "order": 1 + (h[0][0]["order"] if h else 0),
            "before": self.baseline(),
        }
        if action != "withdraw":
            require(record["before"] == m["Base"], "基线已经变化")
            # 新任务也可能在手改 current/ 后创建，不能只与本轮 Base 对比。
            last = self.last_accepted(h)
            require(
                not last or record["before"] == last["after"],
                "现行规格与最近归档不一致，先核对来源",
            )
        original = {p: p.read_bytes() if p.exists() else None for p in edits}
        prior = read(d / "tasks.md")
        state = "withdrawn" if a.withdraw else "done"
        note = a.withdraw or a.keep or "已回写本轮现行规格"
        # 兼容旧模板用尾部空格分行的 Markdown，避免归档后字段连在一起。
        done = re.sub(r"(?m)^Status:.*?([ \t]*)$", "Status: " + state + r"\1", prior)
        done = re.sub(r"(?m)^Next:.*?([ \t]*)$", r"Next: 本轮结束，见项目入口\1", done)
        done += "\n- " + record["at"][:10] + " · " + note + "\n"
        done += "- 归档前的下一步（历史备注） · " + m["Next"] + "\n"
        self.archive.mkdir(exist_ok=True)
        moved = False
        try:
            for p, data in edits.items():
                write(p, data, replace=True)
            write(d / "tasks.md", done, replace=True)
            record.update(after=self.baseline(), content=tree(d))
            write(d / "receipt.json", canonical(record))
            d.rename(target)
            moved = True
            self.sync()
        except BaseException:
            if moved:
                target.rename(d)
            (d / "receipt.json").unlink(missing_ok=True)
            write(d / "tasks.md", prior, replace=True)
            for p, old in original.items():
                if old is None:
                    p.unlink(missing_ok=True)
                else:
                    write(p, old, replace=True)
            raise
        print("specs/archive/" + d.name, action)

    def audit(self, strict: bool) -> int:
        bad = []
        if read(self.index) != self.page():
            bad.append("索引未同步，检查后运行 sync")
        base = self.baseline()
        candidates = {}
        active = self.active()
        if not active:
            print("当前没有活动项。可从 specs/README.md 查现状和最近记录。")
        for d in active:
            m = meta(d)
            print(d.name, m["Status"], "→", m["Next"])
            if m["Base"] != base:
                bad.append(d.name + " 基线变化，重核后再 rebase")
                continue
            ready = m["Status"] not in ("draft", "blocked")
            rules = cases(d, ready)
            if ready:
                for rid in {x for group in rules.values() for x in group}:
                    candidates.setdefault(rid, []).append(d.name)
                require(m["Decision"].lower() not in EMPTY, "请先写 Decision 依据")
                if m["Status"] != "review" and not inside(d, "checks").exists():
                    print("  尚无校验记录。实现后再验证 Watch 范围")
                    continue
                missing, stale, _ = self.coverage(d)
                print(
                    "  有效覆盖",
                    len(rules) - len(missing),
                    "/",
                    len(rules),
                    "· 过期记录",
                    stale,
                )
                if m["Status"] == "review" and missing:
                    bad.append(d.name + " 缺少有效通过记录 " + ", ".join(missing))
        for rule, changes in candidates.items():
            if len(changes) > 1:
                print("注意 · 并行项同涉", rule, "、".join(changes))
        h = self.history()
        if strict:
            for r, d in h:
                content = [
                    p
                    for p in d.iterdir()
                    if p.name != "receipt.json" and p.name not in IGNORED
                ]
                if r["content"] != fingerprint(d, content):
                    bad.append("归档资料改变 " + d.name)
        last = self.last_accepted(h)
        if last:
            print(
                "最近已验",
                last["change"],
                "· 现行指纹",
                base[:12],
                "· 仅复查该轮 Watch",
            )
            if last["after"] != base:
                bad.append("现行规格与最近归档不一致，先核对来源")
            if last["work"] != self.watched({"Watch": last["paths"]}):
                issue = "最近已验范围的文件有变化，旧证据不能证明当前实现"
                if any(meta(d)["Status"] in ("doing", "review") for d in active):
                    print("提示 ·", issue)
                else:
                    bad.append(issue)
        else:
            print("尚无已验归档")
        for msg in bad:
            print("需处理 ·", msg)
        if not bad:
            print("记录一致。仍需核对交付约定与测试内容。")
        return 1 if bad and strict else 0


def main(argv: list[str]) -> int | None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", action="version", version=VERSION)
    subs = parser.add_subparsers(dest="action", required=True)
    actions = {
        "init": "建档，已有内容会保留",
        "new": "新建 YYMMDD-短名 目录",
        "status": "只读查看下一步",
        "sync": "同步入口的受管片段",
        "check": "核查记录、证据与基线",
        "verify": "记录命令结果，--ac AC-01,AC-02 -- 测试命令",
        "record": "登记已审阅的人工证据",
        "rebase": "解决冲突后更新基线并复验",
        "archive": "复核后归档，--apply 合入 next/，--keep 保持口径，--withdraw 撤回",
        "portable": "导出独立 tools/sdd.py，供未装 Skill 的协作者使用",
    }
    for action, help_text in actions.items():
        p = subs.add_parser(action, help=help_text, description=help_text)
        p.add_argument("root", help="项目根目录")
        if action == "init":
            p.add_argument("--name")
            p.add_argument(
                "--docs",
                action="store_true",
                help="为新项目或空资料库建立 docs/README.md",
            )
            p.add_argument("--agent", action="store_true", help="缺少时新增 AGENTS.md")
        if action == "new":
            p.add_argument("slug")
            p.add_argument("--date", help="YYMMDD")
            p.add_argument("--design", action="store_true")
        if action in ("verify", "record", "rebase", "archive"):
            p.add_argument("change")
        if action in ("verify", "record"):
            p.add_argument(
                "--ac", required=action == "record", help="用英文逗号分隔本次 AC"
            )
        if action == "verify":
            p.add_argument("--timeout", type=int, default=300)
        if action == "record":
            p.add_argument("--note", required=True)
            p.add_argument("--proof", required=True)
            p.add_argument("--result", required=True, choices=("pass", "fail"))
        if action == "rebase":
            p.add_argument("--reason", required=True)
        if action == "archive":
            g = p.add_mutually_exclusive_group(required=True)
            g.add_argument("--apply", action="store_true")
            g.add_argument("--keep", metavar="原规则不变的理由")
            g.add_argument("--withdraw", metavar="撤回理由")
    pos = argv.index("--") if "--" in argv else len(argv)
    a = parser.parse_args(argv[:pos])
    cmd = argv[pos + 1 :]
    require(not cmd or a.action == "verify", "只有 verify 支持传入命令")
    if a.action == "init":
        return init(a)
    proj = Project(a.root)
    if a.action in ("status", "check"):
        return proj.audit(a.action == "check")
    with lock(proj.s):
        if a.action == "portable":
            return portable(proj.root)
        if a.action == "sync":
            return proj.sync()
        if a.action == "new":
            return proj.new(a)
        d = proj.change(a.change)
        if a.action in ("verify", "record"):
            return proj.verify(d, a, cmd)
        if a.action == "rebase":
            return proj.rebase(d, a)
        return proj.close(d, a)


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (ValueError, OSError, KeyError, TypeError, subprocess.SubprocessError) as e:
        print("未完成 ·", e, file=sys.stderr)
        sys.exit(2)
