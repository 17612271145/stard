"""测试客户端：通过 streamable-http 调用 mcp_tools.py 暴露的两个工具。

运行：
    python example_mcp.py

脚本会检测 MCP Server 是否已启动：
- 若 38000 端口已有服务，直接复用；
- 否则自动拉起 mcp_tools.py，测试结束后关闭它。

测试流程：
    1. 列出服务端所有工具
    2. 调用 read_csv 读取 test_scores.csv
    3. 调用 write_md 将统计结果写入 mcp_test_report.md
"""

import asyncio
import socket
import subprocess
import sys
from pathlib import Path

from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

SERVER_URL = "http://127.0.0.1:38000/mcp"
BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "test_scores.csv"
REPORT_PATH = BASE_DIR / "mcp_test_report.md"


def is_port_open(host: str, port: int, timeout: float = 0.5) -> bool:
    """检测目标端口是否可连接。"""
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


async def wait_for_server(host: str, port: int, retries: int = 30, delay: float = 0.5) -> bool:
    """等待服务端口就绪。"""
    for _ in range(retries):
        if is_port_open(host, port):
            return True
        await asyncio.sleep(delay)
    return False


async def run_tests(session: ClientSession) -> None:
    """执行工具调用测试。"""
    # 1. 列出工具
    tools_result = await session.list_tools()
    print("===== 服务端工具列表 =====")
    for tool in tools_result.tools:
        print(f"- {tool.name}: {tool.description.splitlines()[0] if tool.description else ''}")

    # 2. 调用 read_csv
    print("\n===== 调用 read_csv =====")
    csv_result = await session.call_tool("read_csv", {"path": str(CSV_PATH), "max_rows": 10})
    csv_text = csv_result.content[0].text if csv_result.content else ""
    print(csv_text)
    assert "ZhangSan" in csv_text, "read_csv 未返回预期数据"

    # 3. 调用 write_md（把 CSV 表格包装成一份简单报告写回）
    report = "# MCP write_md 测试报告\n\n数据来源：`test_scores.csv`\n\n" + csv_text
    print("\n===== 调用 write_md =====")
    write_result = await session.call_tool(
        "write_md", {"path": str(REPORT_PATH), "content": report}
    )
    write_text = write_result.content[0].text if write_result.content else ""
    print(write_text)
    assert REPORT_PATH.exists(), "write_md 未生成目标文件"
    assert REPORT_PATH.read_text(encoding="utf-8") == report, "写入内容与预期不一致"

    print("\n===== 测试通过 =====")
    print(f"报告文件：{REPORT_PATH}")


async def main() -> None:
    server_proc = None

    # 端口未开则自动启动 MCP Server
    if not is_port_open("127.0.0.1", 38000):
        print("MCP Server 未运行，正在启动 mcp_tools.py ...")
        server_proc = subprocess.Popen(
            [sys.executable, str(BASE_DIR / "mcp_tools.py")],
            cwd=str(BASE_DIR),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        if not await wait_for_server("127.0.0.1", 38000):
            if server_proc:
                server_proc.terminate()
            raise RuntimeError("MCP Server 启动超时（端口 38000 未就绪）")
        print("MCP Server 已就绪。")
    else:
        print("检测到已有 MCP Server，直接复用。")

    try:
        async with streamablehttp_client(SERVER_URL) as (read, write, _):
            async with ClientSession(read, write) as session:
                await session.initialize()
                await run_tests(session)
    finally:
        if server_proc is not None:
            server_proc.terminate()
            try:
                server_proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server_proc.kill()
            print("已关闭自动启动的 MCP Server。")


if __name__ == "__main__":
    asyncio.run(main())
