#!/usr/bin/env python3
"""扫描投研 LLM-Wiki，输出健康检查报告。

检查项：断链、孤立页、frontmatter 必填字段缺失、状态异常。
不修改任何文件，只打印报告；修复由 Agent 按 references/schema.md 执行。
"""

import argparse
import re
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
SKILL_DIR = SCRIPT_DIR.parent
WORKSPACE = SKILL_DIR.parent.parent.parent
DEFAULT_ROOT = WORKSPACE / "wiki"

WIKILINK_RE = re.compile(r"\[\[([^\]|]+)(?:\|[^\]]+)?\]\]")
FM_RE = re.compile(r"\A---\s*\n(.*?)\n---\s*\n", re.DOTALL)
REQUIRED_FIELDS = ("title", "type", "created", "updated", "sources", "status", "tags")


def wiki_id(page: Path, root: Path) -> str:
    """把页面文件路径映射为 [[类型/标题]] 形式的 wiki 身份。"""
    rel = page.relative_to(root / "pages").with_suffix("")
    parts = rel.parts
    if parts[0] == "entities":
        # entities/companies/贵州茅台 -> companies/贵州茅台
        return "/".join(parts[1:])
    return "/".join(parts)


def parse_frontmatter(text: str) -> dict:
    m = FM_RE.match(text)
    if not m:
        return {}
    fields = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            key, _, value = line.partition(":")
            fields[key.strip()] = value.strip()
    return fields


def collect(root: Path):
    pages_dir = root / "pages"
    pages = {}
    if pages_dir.exists():
        for page in pages_dir.rglob("*.md"):
            pages[wiki_id(page, root)] = page
    return pages


def main() -> None:
    parser = argparse.ArgumentParser(description="检查投研 LLM-Wiki 健康状态")
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT, help="知识库根目录")
    args = parser.parse_args()
    root = args.root.resolve()

    pages = collect(root)
    print(f"知识库根目录：{root}")
    print(f"已发现 wiki 页面：{len(pages)} 个")

    incoming = {pid: 0 for pid in pages}
    broken = []
    missing_fields = []
    status_flags = []

    for pid, page in pages.items():
        text = page.read_text(encoding="utf-8", errors="replace")
        fm = parse_frontmatter(text)

        absent = [f for f in REQUIRED_FIELDS if f not in fm]
        if absent:
            missing_fields.append((pid, absent))
        status = fm.get("status", "")
        if status in ("contradicted", "outdated", "archived"):
            status_flags.append((pid, status))

        for target in WIKILINK_RE.findall(text):
            target = target.strip()
            if target in pages:
                incoming[target] += 1
            else:
                broken.append((pid, target))

    orphans = [pid for pid, n in incoming.items() if n == 0]

    print("\n=== 断链 ===")
    if broken:
        for src, tgt in broken:
            print(f"  [断链] {src} -> [[{tgt}]]")
    else:
        print("  无")

    print("\n=== 孤立页（无任何入链）===")
    if orphans:
        for pid in orphans:
            print(f"  [孤立] {pid}")
    else:
        print("  无")

    print("\n=== frontmatter 字段缺失 ===")
    if missing_fields:
        for pid, fields in missing_fields:
            print(f"  [缺字段] {pid}: {', '.join(fields)}")
    else:
        print("  无")

    print("\n=== 状态异常（需复核）===")
    if status_flags:
        for pid, status in status_flags:
            print(f"  [{status}] {pid}")
    else:
        print("  无")

    print("\n提示：本脚本只报告不修改；按 references/schema.md 逐项修复。")


if __name__ == "__main__":
    main()
