"""多 Agent 协作示例。

架构：
- 主 Agent（CodeAgent）：协调全局，适合用代码完成的任务（如计算、数据处理）直接
  通过 Python 代码完成；需要联网搜索时，调用子 Agent。
- 子 Agent（ToolCallingAgent）：作为 Sub-Agent 被主 Agent 以工具方式调用，
  内部使用 BoChaWebSearch 工具完成联网搜索。

子 Agent 通过主 Agent 的 managed_agents 参数注册，调用时传入 task 字符串。
BoCha Web Search API：POST https://api.bocha.cn/v1/web-search，Bearer 鉴权。
密钥从 .env 的 BOCHA_API_KEY 读取，避免明文写入代码。
"""

import os
from pathlib import Path

import requests
from smolagents import CodeAgent, Tool, ToolCallingAgent, OpenAIModel

from tools import ReadCSVTool, WriteMDTool
try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    env_path = Path(__file__).with_name(".env")
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


BOCHA_API_URL = "https://api.bocha.cn/v1/web-search"


class BoChaWebSearch(Tool):
    name = "bocha_web_search"
    description = (
        "使用博查（BoCha）搜索引擎进行联网搜索，返回网页标题、链接、摘要和发布时间。"
        "适合查询实时信息、新闻、事实性资料等需要联网获取的内容。"
    )
    inputs = {
        "query": {"type": "string", "description": "搜索关键词。"},
        "count": {
            "type": "integer",
            "description": "返回的搜索结果数量。",
            "default": 5,
            "nullable": True,
        },
        "freshness": {
            "type": "string",
            "description": (
                "搜索时间范围，可选：noLimit（默认）、oneDay、oneWeek、oneMonth、oneYear，"
                "或日期范围如 2025-01-01..2025-04-06。"
            ),
            "default": "noLimit",
            "nullable": True,
        },
    }
    output_type = "string"

    def __init__(self, api_key: str | None = None):
        super().__init__()
        self.api_key = api_key or os.environ.get("BOCHA_API_KEY", "")
        self.timeout = 30

    def forward(self, query: str, count: int = 5, freshness: str = "noLimit") -> str:
        if not self.api_key or self.api_key.startswith("your-"):
            return (
                "联网搜索不可用：尚未配置有效的 BOCHA_API_KEY。"
                "请在项目根目录的 .env 中设置 BOCHA_API_KEY 后重新运行。"
            )

        payload = {
            "query": query,
            "freshness": freshness or "noLimit",
            "summary": True,
            "count": count or 5,
        }
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        response = requests.post(
            BOCHA_API_URL, headers=headers, json=payload, timeout=self.timeout
        )
        response.raise_for_status()
        data = response.json()

        if data.get("code") != 200 or not data.get("data"):
            raise RuntimeError(
                f"博查搜索失败：{data.get('msg') or data.get('code') or '未知错误'}"
            )

        webpages = (data["data"].get("webPages") or {}).get("value") or []
        if not webpages:
            return "未找到相关结果。"

        results = []
        for idx, page in enumerate(webpages, start=1):
            title = page.get("name", "")
            url = page.get("url", "")
            snippet = page.get("snippet") or page.get("summary") or ""
            site = page.get("siteName", "")
            date = page.get("datePublished", "")
            results.append(
                f"{idx}. [{title}]({url})\n   来源：{site} | 发布时间：{date}\n   {snippet}"
            )
        return "## 联网搜索结果\n\n" + "\n\n".join(results)


model = OpenAIModel(
    model_id=os.environ["MODEL_ID"],
    api_key=os.environ["ARK_API_KEY"],
    api_base=os.environ["ARK_BASE_URL"],
)

# 子 Agent：作为工具被主 Agent 调用，专职联网搜索
web_search_agent = ToolCallingAgent(
    name="web_search_agent",
    description=(
        "联网搜索子 Agent。当需要查询实时信息、新闻、天气、股价、事实性资料等"
        "本地无法确定的内容时，调用它并把详细搜索需求作为 task 传入。"
    ),
    tools=[BoChaWebSearch()],
    model=model,
)

# 主 Agent：协调全局，代码类任务自己用 Python 完成，联网搜索交给子 Agent
main_agent = CodeAgent(
    tools=[ReadCSVTool(), WriteMDTool()],
    managed_agents=[web_search_agent],
    model=model,
    stream_outputs=False,
)

if __name__ == "__main__":
    main_agent.run(
        "请完成以下任务：\n"
        "1. 用代码计算 1+2+3+...+100 的和。\n"
        "2. 调用 web_search_agent 联网搜索“今天的日期”，并把搜索到的相关信息简要说明。"
    )
