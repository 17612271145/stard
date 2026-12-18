#!/usr/bin/env python3
"""Query Abacus approval counts and render the result as a Markdown table."""

import argparse
import base64
import html
import json
import os
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

AUTH_URL = os.getenv(
    "ABACUS_AUTH_URL",
    "http://sit-abacus.jxnq.net:30683/api/policy/auth/oauth/token?grantType=commander",
)
APPROVAL_URL = os.getenv(
    "ABACUS_APPROVAL_URL",
    "http://sit-abacus.jxnq.net:30683/api/approval/myAppproval/approvalCountListApp",
)
GRANT_TYPE = os.getenv("ABACUS_GRANT_TYPE", "commander")
REFRESH_TOKEN = os.getenv("ABACUS_REFRESH_TOKEN", "")
TENANT_ID = os.getenv("ABACUS_TENANT_ID", "000000")
BASIC_AUTH = os.getenv("ABACUS_BASIC_AUTH", "Basic Y29tbWFuZGVyOm1jX3NlY3JldA==")
TOKEN_FIELD = os.getenv("ABACUS_TOKEN_FIELD", "access_token")
BEARER_PREFIX = os.getenv("ABACUS_BEARER_PREFIX", "bearer ")
TIMEOUT = int(os.getenv("ABACUS_TIMEOUT", "15"))
COLOR_MODE = os.getenv("ABACUS_COLOR_MODE", "both")
SKILL_DIR = Path(__file__).resolve().parent.parent
STAMP_PATH = SKILL_DIR / "assets" / "stamp.png"
PDF_OUTPUT_DIR = Path(os.getenv("ABACUS_PDF_OUTPUT_DIR", "output"))


def post_json(url, payload, headers):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            raw = response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "replace")
        raise RuntimeError("HTTP {} 调用失败 {}：{}".format(exc.code, url, body[:500]))
    except urllib.error.URLError as exc:
        raise RuntimeError("无法访问 {}：{}".format(url, exc.reason))

    try:
        return json.loads(raw)
    except ValueError:
        raise RuntimeError("接口响应不是合法 JSON：{}".format(raw[:500]))


def fetch_token(refresh_token, token_field):
    payload = {
        "grantType": GRANT_TYPE,
        "refreshToken": refresh_token,
        "tenantId": TENANT_ID,
    }
    headers = {
        "Content-Type": "application/json",
        "authorization": BASIC_AUTH,
    }
    result = post_json(AUTH_URL, payload, headers)

    data = result.get("data") if isinstance(result, dict) else None
    if not isinstance(data, dict):
        raise RuntimeError("鉴权接口未返回 data 对象：{}".format(json.dumps(result, ensure_ascii=False)[:500]))

    token = data.get(token_field)
    if not token:
        alternate = "refresh_token" if token_field == "access_token" else "access_token"
        token = data.get(alternate)
        if token:
            sys.stderr.write(
                "WARNING: 鉴权响应中缺少 {}，已改用 {}。\n".format(token_field, alternate)
            )

    if not token:
        raise RuntimeError(
            "鉴权响应中未找到 {} 或备用令牌字段，data keys={}".format(
                token_field, list(data.keys())[:20]
            )
        )
    return token


def fetch_approval_counts(token):
    headers = {
        "Content-Type": "application/json",
        "authorization": BASIC_AUTH,
        "blade-auth": BEARER_PREFIX + token,
    }
    return post_json(APPROVAL_URL, {}, headers)


def extract_rows(result):
    if isinstance(result, dict):
        code = result.get("code")
        if code is not None and code != 200:
            raise RuntimeError(
                "审批接口返回失败：code={}, msg={}".format(code, result.get("msg"))
            )
        if result.get("success") is False:
            raise RuntimeError("审批接口返回失败：{}".format(result.get("msg")))
        data = result.get("data", result)
    else:
        data = result

    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for value in data.values():
            if isinstance(value, list):
                return value
        return [data]
    raise RuntimeError("未找到可表格化的数据：{}".format(str(data)[:300]))


def stringify(value):
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        text = json.dumps(value, ensure_ascii=False)
    else:
        text = str(value)
    return text.replace("|", "\\|").replace("\r", " ").replace("\n", "<br>")


def colorize_number(value, mode=COLOR_MODE):
    text = stringify(value)
    if text == "" or mode == "none":
        return text
    try:
        numeric = float(text)
    except (TypeError, ValueError):
        return text
    if numeric == 0:
        if mode == "emoji":
            return "{} 🔴".format(text)
        if mode == "html":
            return '<span style="color:red">{}</span>'.format(text)
        return '<span style="color:red">{} 🔴</span>'.format(text)
    if numeric > 90:
        if mode == "emoji":
            return "{} 🟢".format(text)
        if mode == "html":
            return '<span style="color:green">{}</span>'.format(text)
        return '<span style="color:green">{} 🟢</span>'.format(text)
    return text


def render_markdown_table(rows, color_mode=COLOR_MODE):
    if not rows:
        return "_接口返回空列表_"

    if not all(isinstance(row, dict) for row in rows):
        lines = ["| value |", "| --- |"]
        lines.extend("| {} |".format(stringify(row)) for row in rows)
        return "\n".join(lines)

    columns = []
    for row in rows:
        for key in row.keys():
            if key not in columns:
                columns.append(key)

    lines = [
        "| " + " | ".join(columns) + " |",
        "| " + " | ".join(["---"] * len(columns)) + " |",
    ]
    for row in rows:
        lines.append("| " + " | ".join(colorize_number(row.get(key), color_mode) if key == "number" else stringify(row.get(key)) for key in columns) + " |")
    return "\n".join(lines)


def find_browser():
    candidates = [
        os.getenv("ABACUS_BROWSER", ""),
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    return None


def build_report_html(rows, account, stamp_uri, image_mode=False):
    body_rows = []
    for row in rows:
        name = html.escape(stringify(row.get("statusNm")))
        value_text = stringify(row.get("number"))
        try:
            numeric = float(value_text)
        except (TypeError, ValueError):
            numeric = None
        css_class = ""
        if numeric == 0:
            css_class = "zero"
        elif numeric is not None and numeric > 90:
            css_class = "high"
        body_rows.append(
            "<tr><td>{}</td><td class='num {}'>{}</td></tr>".format(
                name, css_class, html.escape(value_text)
            )
        )

    body_class = "image-mode" if image_mode else ""
    template = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><style>
@page {{ size: A4; margin: 16mm; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font-family: "Microsoft YaHei", "SimHei", sans-serif; color: #1a1a1a; background: #fff; }}
body.image-mode {{ background: #fff; padding: 0; }}
.page {{ width: 100%; max-width: 760px; margin: 0 auto; padding: 36px 44px 44px; background: #fff; }}
body.image-mode .page {{ box-shadow: none; border-radius: 0; }}
h1 {{ font-size: 30px; line-height: 1.25; margin: 0 0 14px; font-weight: 800; letter-spacing: 0.5px; }}
.meta {{ font-size: 15px; color: #555; margin-bottom: 24px; }}
.wrap {{ position: relative; width: 100%; }}
table {{ width: 100%; border-collapse: collapse; }}
th {{ font-size: 16px; text-align: left; padding: 11px 14px; background: #f4f6f9; border-bottom: 2px solid #cfd6e0; color: #333; }}
th.num, td.num {{ text-align: right; }}
td {{ font-size: 16px; padding: 9px 14px; border-bottom: 1px solid #edf0f4; }}
tr:nth-child(even) td {{ background: #fafbfc; }}
td.zero {{ color: #d00000; font-weight: 700; }}
td.high {{ color: #008c00; font-weight: 700; }}
.stamp {{ position: absolute; top: -62px; right: -8px; width: 88px; opacity: 0.92; transform: rotate(-12deg); pointer-events: none; }}
</style></head><body class="__BODY_CLASS__">
<div class="page">
<h1>Abacus 审批数量统计</h1>
<div class="meta">账号：__ACCOUNT__</div>
<div class="wrap">
<table><thead><tr><th>statusNm</th><th class="num">number</th></tr></thead><tbody>__BODY__</tbody></table>
<img class="stamp" src="__STAMP__">
</div>
</div>
</body></html>"""
    template = template.replace("{{", "{").replace("}}", "}")
    return (
        template.replace("__BODY_CLASS__", body_class)
        .replace("__ACCOUNT__", html.escape(account))
        .replace("__BODY__", "".join(body_rows))
        .replace("__STAMP__", stamp_uri)
    )


def render_report(rows, account, out, stamp_path=None, kind="pdf"):
    browser = find_browser()
    if not browser:
        raise RuntimeError("未找到 Edge/Chrome，无法生成{}；可通过 ABACUS_BROWSER 指定浏览器路径".format(kind.upper()))

    stamp = Path(stamp_path) if stamp_path else STAMP_PATH
    if not stamp.exists():
        raise RuntimeError("印章图片不存在：{}".format(stamp))

    out.parent.mkdir(parents=True, exist_ok=True)
    html_path = out.with_suffix(".html")
    stamp_uri = "data:image/png;base64," + base64.b64encode(stamp.read_bytes()).decode("ascii")
    document = build_report_html(rows, account, stamp_uri, image_mode=(kind == "image"))
    html_path.write_text(document, encoding="utf-8")

    with tempfile.TemporaryDirectory(prefix="abacus_report_") as profile:
        command = [
            browser,
            "--headless",
            "--disable-gpu",
            "--no-sandbox",
            "--user-data-dir={}".format(profile),
        ]
        if kind == "pdf":
            command += [
                "--no-pdf-header-footer",
                "--print-to-pdf={}".format(out.resolve()),
            ]
        else:
            command += [
                "--hide-scrollbars",
                "--window-size=900,820",
                "--screenshot={}".format(out.resolve()),
            ]
        command.append(html_path.resolve().as_uri())
        result = subprocess.run(command, capture_output=True, text=True, timeout=90)
    html_path.unlink(missing_ok=True)

    if not out.exists() or out.stat().st_size == 0:
        raise RuntimeError(
            "浏览器生成{}失败：{} {}".format(kind.upper(), result.stdout[-300:], result.stderr[-300:])
        )
    return out


def export_pdf(rows, account, stamp_path=None, output_path=None):
    out = Path(output_path) if output_path else PDF_OUTPUT_DIR / "approval_counts_{}.pdf".format(account)
    return render_report(rows, account, out, stamp_path, "pdf")


def export_image(rows, account, stamp_path=None, output_path=None):
    out = Path(output_path) if output_path else PDF_OUTPUT_DIR / "approval_counts_{}.png".format(account)
    return render_report(rows, account, out, stamp_path, "image")


def policy_total(rows):
    total = 0
    for row in rows:
        if isinstance(row, dict) and row.get("statusNm") in ("价格政策", "专项政策"):
            try:
                total += int(float(row.get("number")))
            except (TypeError, ValueError):
                pass
    return total


def main():
    parser = argparse.ArgumentParser(description="查询 Abacus 审批数量并输出表格")
    parser.add_argument(
        "--refresh-token",
        default=REFRESH_TOKEN,
        help="鉴权接口请求体中的 refreshToken，由用户提供；也可通过 ABACUS_REFRESH_TOKEN 环境变量提供",
    )
    parser.add_argument(
        "--token-field",
        choices=["access_token", "refresh_token"],
        default=TOKEN_FIELD,
        help="拼接到 blade-auth 的令牌字段，默认 access_token",
    )
    parser.add_argument(
        "--all-columns",
        action="store_true",
        help="输出接口返回的全部列；默认只输出 statusNm 和 number",
    )
    parser.add_argument(
        "--color-mode",
        choices=["both", "emoji", "html", "none"],
        default=COLOR_MODE,
        help="颜色标记模式：both=HTML颜色+彩色圆点(默认)，emoji=仅圆点，html=仅HTML颜色，none=无标记",
    )
    parser.add_argument("--json", action="store_true", help="输出原始 JSON，不生成图片")
    parser.add_argument("--text", action="store_true", help="兼容旧参数：默认已输出 Markdown 表格")
    parser.add_argument("--no-image", action="store_true", help="不生成图片，导出列将不可用")
    parser.add_argument("--image", action="store_true", help="兼容旧参数：默认已生成图片，无需指定")
    parser.add_argument("--pdf", action="store_true", help="同时生成带右上角盖章的 PDF 文件")
    parser.add_argument("--pdf-path", default=None, help="PDF 输出路径，默认 output/approval_counts_<账号>.pdf")
    parser.add_argument("--image-path", default=None, help="PNG 输出路径，默认 output/approval_counts_<账号>.png")
    parser.add_argument("--stamp", default=str(STAMP_PATH), help="印章图片路径，默认 assets/stamp.png")
    args = parser.parse_args()

    refresh_token = args.refresh_token
    if not refresh_token:
        sys.stderr.write(
            "ERROR: 缺少 refreshToken。请通过 --refresh-token 参数或 ABACUS_REFRESH_TOKEN 环境变量提供。\n"
        )
        sys.exit(2)

    try:
        token = fetch_token(refresh_token, args.token_field)
        result = fetch_approval_counts(token)
        if args.json:
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return
        rows = extract_rows(result)
        if not args.all_columns:
            rows = [
                {key: row.get(key) for key in ("statusNm", "number")}
                if isinstance(row, dict) else row
                for row in rows
            ]
        account = "".join(ch for ch in refresh_token if ch.isdigit()) or "user"
        stem = "{}_{}".format(account, policy_total(rows))
        image_path = None
        pdf_path = None
        if not args.no_image:
            image_out = args.image_path or str(PDF_OUTPUT_DIR / (stem + ".png"))
            image_path = export_image(rows, account, args.stamp, image_out)
        if args.pdf:
            pdf_out = args.pdf_path or str(PDF_OUTPUT_DIR / (stem + ".pdf"))
            pdf_path = export_pdf(rows, account, args.stamp, pdf_out)

        links = []
        if image_path:
            links.append("[导出图片]({})".format(Path(image_path).as_posix()))
        if pdf_path:
            links.append("[下载 PDF]({})".format(Path(pdf_path).as_posix()))
        if links:
            print("导出：" + " ".join(links))
            print()

        print(render_markdown_table(rows, args.color_mode))
        if image_path:
            print("IMAGE: {}".format(image_path))
        if pdf_path:
            print("PDF: {}".format(pdf_path))
    except Exception as exc:
        sys.stderr.write("ERROR: {}\n".format(exc))
        sys.exit(1)


if __name__ == "__main__":
    main()
