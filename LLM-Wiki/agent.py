"""交互式投研知识库检索（混合模式）。

本地先筛选相关页面并截取片段，再把少量片段一次性交给大模型总结。
全程只有一次模型调用，不再启动 deepagents 的多轮 Agent 循环。

运行：
  python agent.py
"""

import os
import re
from pathlib import Path

from dotenv import load_dotenv
from langchain_openai import ChatOpenAI

PROJECT_ROOT = Path(__file__).resolve().parent
load_dotenv(PROJECT_ROOT / ".env")
WIKI_ROOT = PROJECT_ROOT / "wiki"

MAX_PAGES = 4
MAX_SNIPPETS = 2
SNIPPET_CHARS = 500


def tokenize(text: str) -> set[str]:
    """拆出英文/数字词、中文整词与中文二元组，用于轻量匹配。"""
    text = text.lower()
    tokens = set()
    for word in re.findall(r"[a-z0-9]+", text):
        if len(word) >= 2:
            tokens.add(word)
    for run in re.findall(r"[\u4e00-\u9fff]+", text):
        if len(run) >= 2:
            tokens.add(run)
            for i in range(len(run) - 1):
                tokens.add(run[i : i + 2])
    return tokens


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""


def retrieve(query: str) -> list[tuple[Path, str, int]]:
    """本地检索：返回 (页面路径, 摘要片段, 相关度) 列表。"""
    tokens = tokenize(query)
    if not tokens:
        return []

    candidates = [WIKI_ROOT / "index.md"]
    candidates.extend(sorted((WIKI_ROOT / "pages").rglob("*.md")))

    hits = []
    for path in candidates:
        text = read_text(path)
        if not text:
            continue
        score = sum(min(text.count(t), 5) for t in tokens)
        if score == 0:
            continue
        paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
        ranked = sorted(
            paragraphs,
            key=lambda p: sum(p.count(t) for t in tokens),
            reverse=True,
        )
        snippet = "\n".join(p[:SNIPPET_CHARS] for p in ranked[:MAX_SNIPPETS])
        hits.append((path, snippet, score))

    hits.sort(key=lambda h: h[2], reverse=True)
    return hits[:MAX_PAGES]


def main() -> None:
    query = input("请输入需要检索的信息：").strip()
    if not query:
        print("输入为空，已退出。")
        return

    hits = retrieve(query)
    if not hits:
        print("本地知识库未命中相关内容，未调用模型（不消耗 token）。")
        return

    print("\n[本地命中页面]")
    for path, _, _ in hits:
        print(f"  - {path.relative_to(WIKI_ROOT)}")

    context = "\n\n".join(
        f"【{path.relative_to(WIKI_ROOT)}】\n{snippet}" for path, snippet, _ in hits
    )

    model = ChatOpenAI(
        model="deepseek-chat",
        base_url="https://api.deepseek.com",
        api_key=os.getenv("DEEPSEEK_API_KEY"),
        temperature=0,
    )
    answer = model.invoke(
        [
            {
                "role": "system",
                "content": (
                    "你是投研知识库助手。只依据给定的本地 wiki 片段回答问题，不要编造。"
                    "每个结论标注来源页面路径。若片段不足以回答，明确说明"
                    "“本地知识库资料不足”。"
                ),
            },
            {
                "role": "user",
                "content": f"问题：{query}\n\n本地 wiki 片段：\n{context}",
            },
        ]
    )
    print("\n===== 回答 =====")
    print(answer.content)


if __name__ == "__main__":
    main()
