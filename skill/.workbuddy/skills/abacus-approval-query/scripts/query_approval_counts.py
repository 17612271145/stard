#!/usr/bin/env python3
"""Query Abacus approval counts and render the result as a Markdown table."""

import argparse
import base64
import calendar
import calendar
import html
import json
import os
import subprocess
import sys
import tempfile
from datetime import date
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
POLICY_LIST_URL = os.getenv(
    "ABACUS_POLICY_LIST_URL",
    "http://sit-abacus.jxnq.net:30683/api/approval/myAppproval/approvalWholeList",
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


def default_date_range():
    end = date.today()
    year = end.year
    month = end.month - 3
    while month <= 0:
        month += 12
        year -= 1
    start = date(year, month, min(end.day, calendar.monthrange(year, month)[1]))
    return start.isoformat(), end.isoformat()


def fetch_policy_list(token, user_cd, status=2, approval_type="11", start_dt=None,
                      end_dt=None, size=10, search_key=""):
    if not start_dt or not end_dt:
        default_start, default_end = default_date_range()
        start_dt = start_dt or default_start
        end_dt = end_dt or default_end
    body = {
        "current": 1,
        "order": "",
        "sort": "",
        "batchType": "",
        "feeType": "",
        "startDt": start_dt,
        "endDt": end_dt,
        "searchKey": search_key,
        "size": int(size),
        "status": int(status),
        "userCd": user_cd,
        "rejectType": 0,
        "approvalType": str(approval_type),
        "profitType": "",
        "auditDesc": "",
        "levelCode": "",
        "recordType": "",
    }
    headers = {
        "Content-Type": "application/json",
        "authorization": BASIC_AUTH,
        "blade-auth": BEARER_PREFIX + token,
    }
    return post_json(POLICY_LIST_URL, body, headers)


def render_policy_table(records):
    """渲染政策清单表格：表头不换行，宽表支持横向滚动。"""
    if not records:
        return "_未查询到政策记录_"
    columns = ["policyCd", "policyNm", "statusNm", "siteNm", "applyTime", "auditNmNow"]
    head = "".join(
        '<th style="white-space:nowrap;padding:6px 10px;border:1px solid #888;'
        'text-align:left;">{}</th>'.format(html.escape(col))
        for col in columns
    )
    body_rows = []
    for record in records:
        cells = []
        for key in columns:
            value = record.get(key)
            if value is None:
                text = ""
            elif isinstance(value, (dict, list)):
                text = json.dumps(value, ensure_ascii=False)
            else:
                text = str(value)
            cells.append(
                '<td style="white-space:nowrap;padding:6px 10px;border:1px solid #888;">{}</td>'.format(
                    html.escape(text)
                )
            )
        body_rows.append("<tr>{}</tr>".format("".join(cells)))
    return (
        '<div style="overflow-x:auto;max-width:100%;margin:6px 0;">'
        '<table style="border-collapse:collapse;white-space:nowrap;font-size:13px;">'
        '<thead><tr>{}</tr></thead><tbody>{}</tbody></table></div>'
    ).format(head, "".join(body_rows))


def export_policy_html(records, out, user_cd, approval_type, start_dt, end_dt, total):
    columns = ("policyCd", "policyNm", "statusNm", "siteNm", "applyTime", "auditNmNow")
    rows = []
    for record in records:
        cells = []
        for key in columns:
            text = stringify(record.get(key))
            cells.append(
                '<td title="{0}">{1}</td>'.format(
                    html.escape(text, quote=True), html.escape(text)
                )
            )
        rows.append("<tr>" + "".join(cells) + "</tr>")
    document = """<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
body{{font-family:"Microsoft YaHei",sans-serif;color:#1a1a1a;background:#fff;margin:0;padding:24px 28px;}}
h1{{font-size:22px;margin:0 0 8px;}}.meta{{font-size:13px;color:#555;margin-bottom:16px;}}
table{{table-layout:fixed;border-collapse:collapse;width:100%;font-size:13px;}}
th,td{{border:1px solid #ccc;padding:7px 9px;text-align:left;vertical-align:middle;
white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}}
th{{background:#f4f6f9;font-weight:600;}}
tbody tr:nth-child(even) td{{background:#fafbfc;}}
</style></head><body>
<h1>政策列表</h1>
<div class="meta">账号：__USER__　类型：__TYPE__　日期：__START__ 至 __END__　共 __TOTAL__ 条</div>
<table>
<colgroup><col style="width:120px"><col style="width:230px"><col style="width:95px"><col><col style="width:150px"><col style="width:90px"></colgroup>
<thead><tr><th>政策编号</th><th>政策名称</th><th>状态</th><th>公司</th><th>申请时间</th><th>当前审核人</th></tr></thead>
<tbody>__ROWS__</tbody></table></body></html>"""
    document = document.replace("{{", "{").replace("}}", "}")
    document = (
        document.replace("__USER__", html.escape(str(user_cd)))
        .replace("__TYPE__", html.escape(str(approval_type)))
        .replace("__START__", html.escape(str(start_dt)))
        .replace("__END__", html.escape(str(end_dt)))
        .replace("__TOTAL__", html.escape(str(total)))
        .replace("__ROWS__", "".join(rows))
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(document, encoding="utf-8")
    return out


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
    parser.add_argument("--policy-list", action="store_true", help="查询政策列表 approvalWholeList，而非审批统计")
    parser.add_argument("--status", default="2", help="政策列表状态，默认 2")
    parser.add_argument("--approval-type", default="11", help="政策类型，默认 11")
    parser.add_argument("--start", default=None, help="开始日期 YYYY-MM-DD，默认近 3 个月")
    parser.add_argument("--end", default=None, help="结束日期 YYYY-MM-DD，默认今天")
    parser.add_argument("--size", default="10", help="列表条数，默认 10")
    parser.add_argument("--search-key", default="", help="政策列表搜索关键字")
    parser.add_argument("--no-policy-link", action="store_true", help="政策数字不生成可点击列表链接")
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
        account = "".join(ch for ch in refresh_token if ch.isdigit()) or "user"
        default_start, default_end = default_date_range()
        start_dt = args.start or default_start
        end_dt = args.end or default_end
        token = fetch_token(refresh_token, args.token_field)

        if args.policy_list:
            data = fetch_policy_list(
                token, account, args.status, args.approval_type,
                start_dt, end_dt, args.size, args.search_key,
            )
            if args.json:
                print(json.dumps(data, ensure_ascii=False, indent=2))
                return
            payload = data.get("data") if isinstance(data, dict) else None
            records = payload.get("records", []) if isinstance(payload, dict) else []
            total = payload.get("total", len(records)) if isinstance(payload, dict) else len(records)
            print("共 {} 条".format(total))
            print()
            print(render_policy_table(records))
            return

        result = fetch_approval_counts(token)
        if args.json:
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return
        rows = extract_rows(result)
        if not args.all_columns:
            rows = [
                {key: row.get(key) for key in ("statusCd", "statusNm", "number")}
                if isinstance(row, dict) else row
                for row in rows
            ]
        export_rows = (
            rows if args.all_columns else [
                {key: row.get(key) for key in ("statusNm", "number")}
                if isinstance(row, dict) else row
                for row in rows
            ]
        )
        stem = "{}_{}".format(account, policy_total(rows))
        image_path = None
        pdf_path = None
        if not args.no_image:
            image_out = args.image_path or str(PDF_OUTPUT_DIR / (stem + ".png"))
            image_path = export_image(export_rows, account, args.stamp, image_out)
        if args.pdf:
            pdf_out = args.pdf_path or str(PDF_OUTPUT_DIR / (stem + ".pdf"))
            pdf_path = export_pdf(export_rows, account, args.stamp, pdf_out)

        links = []
        if image_path:
            links.append("[导出图片]({})".format(Path(image_path).as_posix()))
        if pdf_path:
            links.append("[下载 PDF]({})".format(Path(pdf_path).as_posix()))
        if links:
            print("导出：" + " ".join(links))
            print()

        display_rows = []
        policy_sections = []
        for row in rows:
            display_row = (
                {key: value for key, value in row.items() if key != "statusCd"}
                if isinstance(row, dict) else {"value": row}
            )
            if not args.no_policy_link and isinstance(row, dict):
                status_cd = stringify(row.get("statusCd"))
                is_policy = row.get("statusNm") in ("价格政策", "专项政策")
                approval_type = status_cd if is_policy else ""
                list_status = args.status if is_policy else status_cd
                data = fetch_policy_list(
                    token, account, list_status, approval_type,
                    start_dt, end_dt, args.size, args.search_key,
                )
                payload = data.get("data") if isinstance(data, dict) else None
                records = payload.get("records", []) if isinstance(payload, dict) else []
                total = payload.get("total", len(records)) if isinstance(payload, dict) else len(records)
                suffix = approval_type or "all"
                html_out = PDF_OUTPUT_DIR / "policy_list_{}_{}_{}.html".format(
                    account, list_status, suffix
                )
                export_policy_html(records, html_out, account, approval_type, start_dt, end_dt, total)
                status_name = stringify(row.get("statusNm"))
                section = [
                    '<details style="margin:8px 0;">',
                    '<summary style="cursor:pointer;font-weight:600;padding:4px 0;">{}（共 {} 条）</summary>'.format(
                        html.escape(status_name), total
                    ),
                    render_policy_table(records),
                    "</details>",
                    "",
                ]
                policy_sections.append("\n".join(section))
                # 汇总表格状态名保持纯文本：WorkBuddy 会把 #锚点 链接当文件路径打开而报错。
            display_rows.append(display_row)

        print(render_markdown_table(display_rows, args.color_mode))
        if policy_sections:
            print()
            print("\n".join(policy_sections))
        if image_path:
            print("IMAGE: {}".format(image_path))
        if pdf_path:
            print("PDF: {}".format(pdf_path))
    except Exception as exc:
        sys.stderr.write("ERROR: {}\n".format(exc))
        sys.exit(1)


if __name__ == "__main__":
    main()
