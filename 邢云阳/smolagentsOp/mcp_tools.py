"""MCP Server exposing read_csv and write_md as tools over streamable-http.

Run:
    python mcp_tools.py

The server listens on 0.0.0.0:38000 with streamable-http transport.
"""

import csv
from pathlib import Path

from mcp.server.fastmcp import FastMCP


def read_csv(path: str, max_rows: int = 100, encoding: str = "utf-8-sig") -> str:
    """读取指定 CSV 文件的内容，返回格式化为 Markdown 表格的字符串。

    Args:
        path: CSV 文件路径（绝对路径或相对路径）。
        max_rows: 最多返回的数据行数（不含表头），超出部分会被截断。
        encoding: 文件编码，默认 utf-8-sig（兼容带 BOM 的 UTF-8 文件）。

    Returns:
        Markdown 表格字符串；文件为空时返回提示信息。

    Raises:
        FileNotFoundError: 文件不存在时抛出。
    """
    csv_path = Path(path)
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV 文件不存在: {path}")

    with csv_path.open(newline="", encoding=encoding) as f:
        rows = list(csv.reader(f))

    if not rows:
        return "CSV 文件为空。"

    header = rows[0]
    data_rows = rows[1:]
    truncated = len(data_rows) > max_rows
    if truncated:
        data_rows = data_rows[:max_rows]

    lines = [
        "| " + " | ".join(cell.strip() for cell in header) + " |",
        "| " + " | ".join("---" for _ in header) + " |",
    ]
    lines += ["| " + " | ".join(cell.strip() for cell in row) + " |" for row in data_rows]

    result = "\n".join(lines)
    if truncated:
        result += f"\n\n（仅显示前 {max_rows} 行数据，共 {len(rows) - 1} 行，已截断。）"
    return result


def write_md(path: str, content: str, encoding: str = "utf-8") -> str:
    """将 Markdown 内容写入指定的 md 文件，必要时自动创建父目录。

    Args:
        path: 目标 md 文件路径（绝对路径或相对路径）。
        content: 要写入的 Markdown 内容。
        encoding: 写入编码，默认 utf-8。

    Returns:
        写入结果的确认信息。
    """
    md_path = Path(path)
    md_path.parent.mkdir(parents=True, exist_ok=True)
    md_path.write_text(content, encoding=encoding)
    return f"Markdown 内容已写入 {md_path}（{len(content)} 个字符）。"


mcp = FastMCP("csv-md-tools", host="0.0.0.0", port=38000)

mcp.tool()(read_csv)
mcp.tool()(write_md)


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
