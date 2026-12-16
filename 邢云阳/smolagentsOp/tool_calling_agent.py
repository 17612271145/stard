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

from smolagents import ToolCallingAgent, OpenAIModel

model = OpenAIModel(
    model_id=os.environ["MODEL_ID"],
    api_key=os.environ["ARK_API_KEY"],
    api_base=os.environ["ARK_BASE_URL"],
)
agent = ToolCallingAgent(tools=[], model=model)

agent.run("计算1+2+3...+100的和")
