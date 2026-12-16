"""Custom smolagents tools.

Modeled after smolagents' built-in ``WebSearchTool`` (default_tools.py):
subclass ``Tool``, declare the class attributes, and implement ``forward``.
"""

import csv
from pathlib import Path

from smolagents import Tool


class ReadCSVTool(Tool):
    name = "read_csv"
    description = (
        "Reads a CSV file and returns its content as a markdown table "
        "(header row plus data rows). Use this to inspect the contents of a CSV file."
    )
    inputs = {
        "path": {
            "type": "string",
            "description": "Path to the CSV file to read (absolute or relative to the working directory).",
        }
    }
    output_type = "string"

    def __init__(self, max_rows: int = 100, encoding: str = "utf-8"):
        super().__init__()
        self.max_rows = max_rows
        self.encoding = encoding

    def forward(self, path: str) -> str:
        csv_path = Path(path)
        if not csv_path.is_file():
            raise FileNotFoundError(f"CSV file not found: {path}")

        with csv_path.open(newline="", encoding=self.encoding) as f:
            rows = list(csv.reader(f))

        if not rows:
            return "The CSV file is empty."

        header = rows[0]
        data_rows = rows[1:]
        truncated = len(data_rows) > self.max_rows
        if truncated:
            data_rows = data_rows[: self.max_rows]

        lines = [
            "| " + " | ".join(header) + " |",
            "| " + " | ".join("---" for _ in header) + " |",
        ]
        lines.extend("| " + " | ".join(row) + " |" for row in data_rows)

        result = "\n".join(lines)
        if truncated:
            result += f"\n\n(Showing first {self.max_rows} of {len(data_rows) + (len(rows) - 1 - self.max_rows)} data rows; truncated.)"
        return result


class WriteMDTool(Tool):
    name = "write_md"
    description = (
        "Writes the given Markdown content to a file at the given path. "
        "Parent directories are created if needed. Returns a confirmation message."
    )
    inputs = {
        "path": {
            "type": "string",
            "description": "Path of the Markdown file to write (absolute or relative to the working directory).",
        },
        "content": {
            "type": "string",
            "description": "The Markdown content to write into the file.",
        },
    }
    output_type = "string"

    def __init__(self, encoding: str = "utf-8"):
        super().__init__()
        self.encoding = encoding

    def forward(self, path: str, content: str) -> str:
        md_path = Path(path)
        md_path.parent.mkdir(parents=True, exist_ok=True)
        md_path.write_text(content, encoding=self.encoding)
        return f"Markdown content written to {md_path} ({len(content)} characters)."
