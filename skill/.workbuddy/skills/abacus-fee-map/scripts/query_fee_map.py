#!/usr/bin/env python3
"""按政策编码查询 Abacus 政策费用项映射，按 HTML 表格输出（内容不换行、宽表横向滚动）。"""

import argparse
import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

AUTH_URL = os.getenv(
    "ABACUS_AUTH_URL",
    "http://sit-abacus.jxnq.net:30683/api/policy/auth/oauth/token?grantType=commander",
)
FEE_MAP_URL = os.getenv(
    "ABACUS_FEE_MAP_URL",
    "http://sit-abacus.jxnq.net:30683/api/policy/price/pricePolicy/getFeeMapByPolicyCd",
)
GRANT_TYPE = os.getenv("ABACUS_GRANT_TYPE", "commander")
REFRESH_TOKEN = os.getenv("ABACUS_REFRESH_TOKEN", "")
TENANT_ID = os.getenv("ABACUS_TENANT_ID", "000000")
BASIC_AUTH = os.getenv("ABACUS_BASIC_AUTH", "Basic Y29tbWFuZGVyOm1jX3NlY3JldA==")
TOKEN_FIELD = os.getenv("ABACUS_TOKEN_FIELD", "access_token")
BEARER_PREFIX = os.getenv("ABACUS_BEARER_PREFIX", "bearer ")
TIMEOUT = int(os.getenv("ABACUS_TIMEOUT", "15"))

# 政策编码形如 JG25-0102-014 / JG26-1215-032
POLICY_CD_RE = re.compile(r"[A-Z]{2}\d{2}-\d{4}-\d{3}", re.IGNORECASE)


def post_json(url, payload, headers):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            raw = response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "replace")
        raise RuntimeError("HTTP {} 调用失败：{}".format(exc.code, body[:300]))
    except urllib.error.URLError as exc:
        raise RuntimeError("无法访问 {}：{}".format(url, exc.reason))
    try:
        return json.loads(raw)
    except ValueError:
        raise RuntimeError("接口响应不是合法 JSON：{}".format(raw[:300]))


def auth_headers():
    return {"Content-Type": "application/json", "authorization": BASIC_AUTH}


def fetch_token(refresh_token):
    """鉴权入参 refreshToken；拼 blade-auth 必须用响应的 access_token。"""
    result = post_json(
        AUTH_URL,
        {"grantType": GRANT_TYPE, "refreshToken": refresh_token, "tenantId": TENANT_ID},
        auth_headers(),
    )
    data = result.get("data") if isinstance(result, dict) else None
    if not isinstance(data, dict):
        raise RuntimeError("鉴权接口未返回 data：{}".format(json.dumps(result, ensure_ascii=False)[:300]))
    token = data.get(TOKEN_FIELD)
    if not token:
        alternate = "refresh_token" if TOKEN_FIELD == "access_token" else "access_token"
        token = data.get(alternate)
        if token:
            sys.stderr.write("WARNING: 响应缺少 {}，改用 {}（refresh_token 可能无权限）。\n".format(TOKEN_FIELD, alternate))
    if not token:
        raise RuntimeError("鉴权响应未找到令牌字段，data keys={}".format(list(data.keys())[:20]))
    return token


def fetch_fee_map(token, policy_cd):
    from urllib.parse import quote

    url = "{}?policyCd={}".format(FEE_MAP_URL, quote(policy_cd, safe="-"))
    request = urllib.request.Request(
        url,
        headers={"authorization": BASIC_AUTH, "blade-auth": BEARER_PREFIX + token},
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
            raw = response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "replace")
        raise RuntimeError("HTTP {} 调用失败：{}".format(exc.code, body[:300]))
    except urllib.error.URLError as exc:
        raise RuntimeError("无法访问 {}：{}".format(url, exc.reason))
    try:
        result = json.loads(raw)
    except ValueError:
        raise RuntimeError("接口响应不是合法 JSON：{}".format(raw[:300]))
    if isinstance(result, dict) and result.get("code") not in (None, 200):
        raise RuntimeError("接口返回失败：code={}, msg={}".format(result.get("code"), result.get("msg")))
    data = result.get("data", result) if isinstance(result, dict) else result
    return data if isinstance(data, list) else []


def fmt(value):
    if value is None:
        return ""
    if isinstance(value, bool):
        return "是" if value else "否"
    return str(value)


def display_label(value):
    return "显示" if value == 1 else ("不显示" if value == 0 else fmt(value))


def render(records, policy_cd):
    """按 HTML 表格展示费用项映射：内容不换行、宽表横向滚动；只列出 display=1 的项。"""
    shown = [rec for rec in records if isinstance(rec, dict) and rec.get("display") == 1]
    if not shown:
        return "_未查询到展示中的费用项（display=1）_"

    columns = (
        ("feeMapCd", "费用项编码"),
        ("feeMapNm", "费用项名称"),
        ("feeDataUrl", "数据接口"),
        ("display", "是否展示"),
        ("feeCd", "费用编码"),
        ("feeRemark", "费用备注"),
    )

    def cell_text(key, value):
        text = display_label(value) if key == "display" else fmt(value)
        return text.replace("\r", " ").replace("\n", " ") or "—"

    head = "".join(
        '<th style="white-space:nowrap;padding:6px 10px;border:1px solid #888;'
        'text-align:left;">{}</th>'.format(html.escape(label))
        for _key, label in columns
    )
    body_rows = []
    for rec in shown:
        cells = "".join(
            '<td style="white-space:nowrap;padding:6px 10px;border:1px solid #888;">{}</td>'.format(
                html.escape(cell_text(key, rec.get(key)))
            )
            for key, _label in columns
        )
        body_rows.append("<tr>{}</tr>".format(cells))
    table = (
        '<div style="overflow-x:auto;max-width:100%;margin:6px 0;">'
        '<table style="border-collapse:collapse;white-space:nowrap;font-size:13px;">'
        '<thead><tr>{}</tr></thead><tbody>{}</tbody></table></div>'
    ).format(head, "".join(body_rows))
    header = "政策编码：{}　展示中的费用项（display=1）：{} 条".format(policy_cd, len(shown))
    return header + "\n\n" + table


def _read_line(prompt_text, eof_message, eof_exit_code):
    """从终端读取一行；stdin 不可用（非交互/EOF）时按原逻辑报错退出，避免死循环。"""
    try:
        return input(prompt_text).strip()
    except EOFError:
        sys.stderr.write(eof_message)
        sys.exit(eof_exit_code)


def prompt_policy_cd():
    """未从参数拿到政策编码时，在窗口提示用户输入，直到拿到合法编码。"""
    eof_message = (
        "ERROR: 未提供政策编码且无法从终端读取输入，"
        "请在命令里给出编码（形如 JG26-1103-007）。\n"
    )
    while True:
        value = _read_line("请输入政策编码（形如 JG26-1103-007）：", eof_message, 2)
        match = POLICY_CD_RE.search(value.upper())
        if match:
            return match
        if value:
            sys.stderr.write("政策编码格式不正确，请形如 JG26-1103-007 重新输入。\n")


def prompt_refresh_token():
    """未提供工号时，在窗口提示用户输入，直到拿到非空工号。"""
    eof_message = (
        "NEED_AUTH: 未提供工号且无法从终端读取输入，"
        "请在命令里给出 --refresh-token @工号。\n"
    )
    while True:
        value = _read_line("请输入工号（如 90000720）：", eof_message, 3)
        if value:
            return value


def main():
    parser = argparse.ArgumentParser(description="查询政策费用项映射")
    parser.add_argument("policy_cd", nargs="?", default=None, help="政策编码，如 JG25-0102-014；未提供时在窗口提示输入")
    parser.add_argument("--refresh-token", default=REFRESH_TOKEN, help="鉴权 refreshToken（常见格式 @工号）。未提供时在窗口提示输入；可用 ABACUS_REFRESH_TOKEN 环境变量")
    parser.add_argument("--json", action="store_true", help="输出原始 JSON")
    args = parser.parse_args()

    raw = args.policy_cd or ""
    match = POLICY_CD_RE.search(raw.upper())
    if not match:
        # 未提供/未识别到政策编码：在窗口提示用户输入后继续。
        match = prompt_policy_cd()
    policy_cd = match.group(0)

    # 未提供工号：在窗口提示用户输入后继续，不擅自用固定账号查询。
    refresh_token = (args.refresh_token or "").strip()
    if not refresh_token:
        refresh_token = prompt_refresh_token()
    if refresh_token.isdigit():  # 用户只给了工号，自动补 @ 前缀
        refresh_token = "@" + refresh_token

    try:
        token = fetch_token(refresh_token)
        records = fetch_fee_map(token, policy_cd)
        if args.json:
            print(json.dumps({"policyCd": policy_cd, "data": records}, ensure_ascii=False, indent=2))
            return
        print(render(records, policy_cd))
    except Exception as exc:
        sys.stderr.write("ERROR: {}\n".format(exc))
        sys.exit(1)


if __name__ == "__main__":
    main()
