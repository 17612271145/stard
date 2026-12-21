"""DeepSeek-backed Deep Agent 封装。

使用 langchain_openai.ChatOpenAI 连接 DeepSeek 的 OpenAI 兼容接口，
并交给 deepagents.create_deep_agent 构建可规划、可调用子智能体的 Deep Agent。
"""

import os
from pathlib import Path
from typing import Any

from deepagents import FilesystemPermission, create_deep_agent
from deepagents.backends import (
    CompositeBackend,
    FilesystemBackend,
    LocalShellBackend,
    StateBackend,
)
from langchain_openai import ChatOpenAI

DEEPSEEK_BASE_URL = "https://api.deepseek.com"
DEFAULT_MODEL = "deepseek-chat"
WORKSPACE = Path(__file__).parent / "workspace"


def _load_env() -> None:
    """从同目录 .env 加载环境变量（不引入额外依赖）。"""
    env_path = Path(__file__).parent / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


_load_env()


def get_model(model: str = DEFAULT_MODEL, **kwargs: Any) -> ChatOpenAI:
    """构造连接 DeepSeek 的 ChatOpenAI 实例。"""
    api_key = os.getenv("DEEPSEEK_API_KEY")
    if not api_key:
        raise RuntimeError("请设置环境变量 DEEPSEEK_API_KEY（或在 .env 中配置）")
    return ChatOpenAI(
        model=model,
        base_url=DEEPSEEK_BASE_URL,
        api_key=api_key,
        **kwargs,
    )


def create_agent(
    system_prompt: str = "You are a helpful assistant.",
    model: str = DEFAULT_MODEL,
    backend: Any | None = None,
    **kwargs: Any,
):
    """创建使用 DeepSeek 模型、带 CompositeBackend 的 Deep Agent。

    默认后端为 StateBackend（内存态）；/workspace/ 前缀路由到本地 Shell 后端，
    root_dir 指向工程下的 workspace 目录。FilesystemBackend 可用于纯文件读写路由。
    """
    if backend is None:
        backend = CompositeBackend(
            default=StateBackend(),
            routes={
                "/workspace/": LocalShellBackend(
                    root_dir=str(WORKSPACE),
                    virtual_mode=True,
                ),
            },
        )
    return create_deep_agent(
        model=get_model(model),
        backend=backend,
        system_prompt=system_prompt,
        permissions=[
            FilesystemPermission(
                operations=["write"],
                paths=["/.env", "/etc/**", "/C:/Windows/**"],
                mode="deny",
            ),
        ],
        **kwargs,
    )


if __name__ == "__main__":
    agent = create_agent()
    result = agent.invoke(
        {"messages": [{"role": "user", "content": "/workspace/ 目录下有哪些文件？"}]}
    )
    print(result["messages"][-1].content)
