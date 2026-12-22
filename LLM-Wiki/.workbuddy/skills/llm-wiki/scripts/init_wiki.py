#!/usr/bin/env python3
"""初始化投研 LLM-Wiki 知识库目录骨架。

默认根目录由技能位置推导为工作区内的 wiki/（规则1），
可用 --root 指定其他根目录。操作幂等，绝不覆盖已有文件。
"""

import argparse
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
SKILL_DIR = SCRIPT_DIR.parent
WORKSPACE = SKILL_DIR.parent.parent.parent
DEFAULT_ROOT = WORKSPACE / "wiki"

DIRS = [
    "raw/reports",
    "raw/news",
    "raw/filings",
    "raw/notes",
    "pages/sources",
    "pages/entities/companies",
    "pages/entities/industries",
    "pages/entities/people",
    "pages/concepts",
    "pages/theses",
]

INDEX_CONTENT = """# 知识库索引

> 按页面类型分组，每条格式：`- [[类型/标题]] — 一句话摘要`。
> 新增或修改页面后同步更新本文件。

## 来源（sources）

<!-- 暂无 -->

## 公司（companies）

<!-- 暂无 -->

## 行业（industries）

<!-- 暂无 -->

## 人物（people）

<!-- 暂无 -->

## 概念（concepts）

<!-- 暂无 -->

## 投资逻辑（theses）

<!-- 暂无 -->
"""

LOG_CONTENT = """# 操作日志

> 只追加，不改写历史。每条记录格式见下。

## YYYY-MM-DD <Ingest|Query沉淀|Lint>

- 来源：
- 改动页面：
"""


def init(root: Path) -> None:
    root.mkdir(parents=True, exist_ok=True)
    for rel in DIRS:
        (root / rel).mkdir(parents=True, exist_ok=True)

    created = []
    for name, content in (("index.md", INDEX_CONTENT), ("log.md", LOG_CONTENT)):
        target = root / name
        if not target.exists():
            target.write_text(content, encoding="utf-8")
            created.append(name)

    print(f"知识库根目录：{root}")
    print(f"已确保目录存在：{len(DIRS)} 个")
    if created:
        print("已创建文件：" + ", ".join(created))
    else:
        print("index.md / log.md 已存在，未覆盖")


def main() -> None:
    parser = argparse.ArgumentParser(description="初始化投研 LLM-Wiki 目录骨架")
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT, help="知识库根目录")
    args = parser.parse_args()
    init(args.root.resolve())


if __name__ == "__main__":
    main()
