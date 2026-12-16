"""燕京啤酒行情与基本面分析 —— 多 Agent 协作脚本。

架构：
- 主 Agent（CodeAgent）：协调全局，用 pandas 读取并分析本地日K数据，
  综合子 Agent 的联网资讯，交叉验证后生成 Markdown 报告并写入 report.md。
- 子 Agent（ToolCallingAgent）：作为 Sub-Agent 被主 Agent 调用，
  使用 BoChaWebSearch 工具完成联网搜索（财经新闻/公告/研报）。

数据源说明：
  本地 CSV 为演示用模拟数据（非真实行情），报告会明确标注。
"""

import os
from pathlib import Path

from smolagents import CodeAgent, ToolCallingAgent, OpenAIModel

from example_more import BoChaWebSearch
from tools import ReadCSVTool, WriteMDTool

BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "yanjing_beer_daily_k_20250518_20260518.csv"
REPORT_PATH = BASE_DIR / "report.md"

model = OpenAIModel(
    model_id=os.environ.get("MODEL_ID", "deepseek-v4-1-flash-economy-261017"),
    api_key=os.environ.get("ARK_API_KEY", ""),
    api_base=os.environ.get("ARK_BASE_URL", "https://ark.cn-beijing.volces.com/api/v3"),
    # 单次调用超时 60s、不重试，避免某个请求挂起拖垮整轮分析
    client_kwargs={"timeout": 60, "max_retries": 0},
)

# 子 Agent：专职联网搜索
web_search_agent = ToolCallingAgent(
    name="web_search_agent",
    description=(
        "联网搜索子 Agent。当需要查询燕京啤酒的最新财经新闻、公司公告、研报评级、"
        "业绩、市场竞争、资金流向、原材料成本等联网信息时调用它，并把详细搜索需求作为 task 传入。"
    ),
    tools=[BoChaWebSearch()],
    model=model,
)

# 主 Agent：数据分析与报告生成；允许 pandas/numpy 做本地数据分析
main_agent = CodeAgent(
    tools=[ReadCSVTool(max_rows=300), WriteMDTool()],
    managed_agents=[web_search_agent],
    model=model,
    additional_authorized_imports=["pandas", "numpy", "datetime"],
    stream_outputs=False,
)

PROMPT = f"""# 角色设定
你是一位专业的金融数据分析师。

# 任务目标
请结合本地数据与最新网络资讯，对"燕京啤酒"进行全面的行情与基本面分析，并生成一份 Markdown 格式的投资分析报告。

# 具体执行步骤
1. 本地数据走势分析：
   - 读取并分析文件 {CSV_PATH}（可使用 read_csv 工具，或用 pandas 直接读取该 CSV 路径）。
   - 提取关键指标（如开盘价、收盘价、最高/最低价、成交量等），分析近一年的股价整体走势、波动特征及关键时间节点（可用 pandas 计算区间涨跌幅、均值、波动率、最大回撤、放量日等）。
2. 联网搜索与资讯挖掘：
   - 调用 web_search_agent 搜索燕京啤酒近期的财经新闻、公司公告及研报。
   - 【重要约束】为控制耗时，请最多调用 web_search_agent 2 次：第 1 次聚焦"燕京啤酒 业绩 财报 机构评级 新品"，第 2 次聚焦"燕京啤酒 市场竞争 资金流向 原材料成本 风险"。每次子任务用 task 参数描述清楚，不要传 additional_args 参数。
   - 若某次调用失败或无结果，不要反复重试，直接基于已有信息继续分析。
   - 重点梳理近期的利好因素（如业绩预增、新品发布、机构评级等）与潜在风险（如市场竞争、资金流向、原材料成本等）。
3. 综合分析与总结：
   - 将本地技术面数据与网络基本面消息相结合，进行交叉验证与统一分析。
   - 给出客观的总结性观点（含风险提示）。
4. 输出报告：
   - 整合以上所有分析内容，形成一份结构清晰、排版美观的 Markdown 报告。报告需包含：标题、摘要、一、本地数据走势分析、二、联网资讯与基本面分析（利好/风险）、三、综合分析与结论、风险提示与免责声明。
   - 在报告开头显著位置注明：本地 CSV 为演示用模拟数据，非真实行情，联网资讯为公开信息整理，报告不构成投资建议。
   - 使用 write_md 工具将报告内容完整写入 {REPORT_PATH}。
"""

if __name__ == "__main__":
    result = main_agent.run(PROMPT)
    print("\n===== agent 最终回复 =====")
    print(result)
    print(f"\n===== 报告文件：{REPORT_PATH} =====")
    print(f"存在：{REPORT_PATH.exists()}，大小：{REPORT_PATH.stat().st_size if REPORT_PATH.exists() else 0} 字节")
