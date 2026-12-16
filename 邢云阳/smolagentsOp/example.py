import os
from pathlib import Path

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    # 轻量回退：手动读取 .env（不依赖 python-dotenv）
    env_path = Path(__file__).with_name(".env")
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))

from smolagents import CodeAgent, OpenAIModel

from tools import ReadCSVTool, WriteMDTool

model = OpenAIModel(
    model_id=os.environ["MODEL_ID"],
    api_key=os.environ["ARK_API_KEY"],
    api_base=os.environ["ARK_BASE_URL"],
)

base_dir = Path(__file__).resolve().parent
csv_path = base_dir / "sample_sales.csv"
report_path = base_dir / "sales_report.md"

agent = CodeAgent(
    tools=[ReadCSVTool(), WriteMDTool()],
    model=model,
    stream_outputs=False,
)

agent.run(
    f"请读取 CSV 文件 {csv_path}，按部门统计销售总额（sales 列求和），"
    f"然后生成一份 Markdown 报告，包含各部门销售额表格和总销售额，"
    f"并使用 write_md 工具将报告写入 {report_path}。"
)
print(f"\n报告已生成：{report_path}")
print(report_path.read_text(encoding="utf-8"))
