from dotenv import load_dotenv
from langchain.agents import create_agent

load_dotenv()

# 1. 定义工具（一个普通的 Python 函数）
def get_weather(city: str) -> str:
    """获取指定城市的天气"""
    return f"{city} 今天天气晴朗，22°C，适合出门！"

# 2. 创建 Agent
agent = create_agent(
    model="deepseek:deepseek-v4-pro",          # 格式：provider:model
    tools=[get_weather],              # 绑定工具
    system_prompt="你是一个天气助手", # 设定角色
)

# 3. 运行 Agent
result = agent.invoke({
    "messages": [
        {"role": "user", "content": "北京今天天气怎么样？"}
    ]
})

# 4. 获取最终回复
print(result["messages"][-1].content)
