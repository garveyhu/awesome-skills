"""在独立项目检查 CLI 行为，防止验证脚本和便携版产生不同结果。"""

import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/sdd.py"
CHANGE = "261213-导出"


def cli(
    root: Path, action: str, *args: str, code: int = 0, script: Path = SCRIPT
) -> str:
    """每次重新启动脚本，模拟跨会话接手。"""
    result = subprocess.run(
        [sys.executable, str(script), action, str(root), *args],
        capture_output=True,
        text=True,
        check=False,
        timeout=20,
    )
    message = result.stdout + result.stderr
    assert result.returncode == code, message
    return message


def prepare(root: Path, name: str = CHANGE) -> Path:
    """只构造待验收资料，校验、基线和归档均由 CLI 生成。"""
    day, slug = name.split("-", 1)
    cli(root, "new", slug, "--date", day)
    d = root / "specs" / name
    (d / "spec.md").write_text(
        "| AC-01 | SIZE-01 | 输入 2 个字符 | 输出长度 2 |\n", encoding="utf-8"
    )
    task = d / "tasks.md"
    task.write_text(
        task.read_text(encoding="utf-8")
        .replace("Status: draft", "Status: review")
        .replace("Decision: pending", "Decision: 测试委托，仅核实长度")
        .replace("Watch: pending", "Watch: sample.txt")
        .replace("Limits: pending", "Limits: 本地中文样本，未发布")
        .replace("- [ ]", "- [x]"),
        encoding="utf-8",
    )
    (d / "next").mkdir()
    (d / "next/product.md").write_text(
        f"# 示例 {name}\n\n- SIZE-01 按字符统计长度\n", encoding="utf-8"
    )
    cli(root, "sync")
    return d


@pytest.fixture
def project(tmp_path: Path) -> Path:
    cli(tmp_path, "init", "--docs", "--agent")
    (tmp_path / "sample.txt").write_text("中文", encoding="utf-8")
    prepare(tmp_path)
    return tmp_path


def verify(root: Path, name: str = CHANGE, code: int = 0) -> None:
    cli(
        root,
        "verify",
        name,
        "--",
        sys.executable,
        "-c",
        "from pathlib import Path\n"
        "assert len(Path('sample.txt').read_text(encoding='utf-8')) == 2\n"
        "print('AC-01 PASS 长度为 2')",
        code=code,
    )


def test_adopt_and_portable(tmp_path: Path) -> None:
    docs = tmp_path / "docs"
    docs.mkdir()
    for p in (docs / "README.md", tmp_path / "AGENTS.md"):
        p.write_bytes(b"keep")
    cli(tmp_path, "init", "--docs", "--agent")
    cli(tmp_path, "init", code=2)
    for p in (docs / "README.md", tmp_path / "AGENTS.md"):
        assert p.read_bytes() == b"keep"
    cli(tmp_path, "portable")
    portable = tmp_path / "tools/sdd.py"
    # 新项目没有 assets/，能建档才说明导出脚本真正自包含。
    other = tmp_path / "other"
    other.mkdir()
    cli(other, "init", "--docs", script=portable)
    cli(other, "new", "导出", "--date", "261213", "--design", script=portable)
    assert (other / "specs" / CHANGE / "design.md").is_file()
    cli(other, "check", script=portable)


@pytest.mark.parametrize(
    "output", ["1 passed, 1 skipped in 0.01s", "AC-02 PASS unrelated", "Ran 0 tests"]
)
def test_inconclusive_rerun_blocks_archive(project: Path, output: str) -> None:
    verify(project)
    cli(
        project,
        "verify",
        CHANGE,
        "--ac",
        "AC-01",
        "--",
        sys.executable,
        "-c",
        f"print({output!r})",
        code=1,
    )
    cli(project, "archive", CHANGE, "--apply", code=2)
    assert (project / "specs" / CHANGE / "tasks.md").is_file()


def test_stale_work_and_tampered_history(project: Path) -> None:
    verify(project)
    (project / "sample.txt").write_text("已变更", encoding="utf-8")
    cli(project, "check", code=1)
    cli(project, "archive", CHANGE, "--apply", code=2)
    verify(project, code=1)
    (project / "sample.txt").write_text("复验", encoding="utf-8")
    verify(project)
    cli(project, "archive", CHANGE, "--apply")
    cli(project, "check")
    archived = project / "specs/archive" / CHANGE
    (archived / "spec.md").write_bytes(b"edited")
    cli(project, "check", code=1)


def test_mixed_pytest_summary(project: Path) -> None:
    # 用真实 pytest 验证框架返回 0、仅部分断言执行的情况。
    source = project / "test_lengths.py"
    source.write_text(
        "from pathlib import Path\nimport pytest\n"
        "def test_length() -> None:\n"
        "    assert len(Path('sample.txt').read_text(encoding='utf-8')) == 2\n"
        "def test_missing() -> None:\n"
        "    pytest.skip('missing fixture')\n",
        encoding="utf-8",
    )
    task = project / "specs" / CHANGE / "tasks.md"
    task.write_text(
        task.read_text(encoding="utf-8").replace(
            "Watch: sample.txt", "Watch: sample.txt | test_lengths.py"
        ),
        encoding="utf-8",
    )
    run = (
        CHANGE,
        "--ac",
        "AC-01",
        "--",
        sys.executable,
        "-m",
        "pytest",
        "-q",
        "-p",
        "no:cacheprovider",
    )
    assert "1 skipped" in cli(project, "verify", *run, code=1)
    cli(project, "archive", CHANGE, "--apply", code=2)
    source.write_text(
        source.read_text(encoding="utf-8").replace(
            "pytest.skip('missing fixture')",
            "assert Path('sample.txt').read_text(encoding='utf-8') == '中文'",
        ),
        encoding="utf-8",
    )
    assert "2 passed" in cli(project, "verify", *run)
    cli(project, "archive", CHANGE, "--apply")
    cli(project, "check")


def test_keep_baseline_and_legacy_line_breaks(project: Path) -> None:
    verify(project)
    cli(project, "archive", CHANGE, "--apply")
    name = "261215-复测"
    d = prepare(project, name)
    (d / "next/product.md").unlink()
    (d / "next").rmdir()
    task = d / "tasks.md"
    # 旧项目使用双空格换行，切换新脚本后仍可读。
    task.write_text(
        task.read_text(encoding="utf-8").replace("\n\n", "  \n"),
        encoding="utf-8",
    )
    current = project / "specs/current/product.md"
    before = current.read_bytes()
    verify(project, name)
    cli(project, "archive", name, "--keep", "仅复测已验行为")
    assert current.read_bytes() == before
    archived = project / "specs/archive" / name / "tasks.md"
    assert "Status: done  \nNext: 本轮结束，见项目入口  \n" in archived.read_text(
        encoding="utf-8"
    )
    cli(project, "check")


def test_untracked_baseline_cannot_be_adopted(project: Path) -> None:
    verify(project)
    cli(project, "archive", CHANGE, "--apply")
    current = project / "specs/current/product.md"
    # 即使后续需求在手改之后才创建，基线也不能被新回执悄悄认可。
    current.write_text("- SIZE-01 口径被手改\n", encoding="utf-8")
    second = "261214-统计"
    prepare(project, second)
    verify(project, second)
    cli(project, "check", code=1)
    cli(project, "archive", second, "--apply", code=2)
    assert "手改" in current.read_text(encoding="utf-8")


def test_concurrent_changes_must_recheck(project: Path) -> None:
    second = "261214-统计"
    d = prepare(project, second)
    task = d / "tasks.md"
    task.write_text(
        task.read_text(encoding="utf-8").replace("Base: ", "Base:   "),
        encoding="utf-8",
    )
    verify(project, second)
    verify(project)
    cli(project, "archive", CHANGE, "--apply")
    cli(project, "archive", second, "--apply", code=2)
    cli(project, "rebase", second, "--reason", "核对统计方式，保持字符口径")
    cli(project, "archive", second, "--apply", code=2)
    verify(project, second)
    cli(project, "archive", second, "--apply")
    cli(project, "check")


def test_proof_integrity_and_withdraw(project: Path) -> None:
    d = project / "specs" / CHANGE
    (d / "evidence").mkdir()
    proof = d / "evidence/length.txt"
    proof.write_text("观察到 2 个字符", encoding="utf-8")
    cli(
        project,
        "record",
        CHANGE,
        "--ac",
        "AC-01",
        "--result",
        "pass",
        "--proof",
        "evidence/length.txt",
        "--note",
        "测试用人工记录",
    )
    cli(project, "check")
    proof.write_bytes(b"changed")
    cli(project, "archive", CHANGE, "--apply", code=2)
    current = project / "specs/current/product.md"
    before = current.read_bytes()
    cli(project, "archive", CHANGE, "--withdraw", "样本作废")
    assert current.read_bytes() == before
    cli(project, "check")
