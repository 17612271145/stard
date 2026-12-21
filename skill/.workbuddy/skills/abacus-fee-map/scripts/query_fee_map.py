#!/usr/bin/env python3
"""按政策编码查询 Abacus 政策费用项映射，按 Markdown 表格输出。"""

import argparse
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
    """按 Markdown 表格展示费用项映射，只列出 display=1 的项。"""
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

    def cell(key, value):
        text = display_label(value) if key == "display" else fmt(value)
        # Markdown 表格需转义竖线与换行
        return text.replace("|", "\\|").replace("\r", " ").replace("\n", " ") or "—"

    # Markdown 单列对齐标记同时作用于表头和单元格：数据接口列左对齐（长 URL），其余列居中。
    def align(key):
        return ":---" if key == "feeDataUrl" else ":---:"

    lines = [
        "| " + " | ".join("<nobr>{}</nobr>".format(label) for _key, label in columns) + " |",
        "| " + " | ".join(align(key) for key, _label in columns) + " |",
    ]
    for rec in shown:
        lines.append(
            "| " + " | ".join(cell(key, rec.get(key)) for key, _label in columns) + " |"
        )
    header = "政策编码：{}　展示中的费用项（display=1）：{} 条".format(policy_cd, len(shown))
    return header + "\n\n" + "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="查询政策费用项映射")
    parser.add_argument("policy_cd", nargs="?", default=None, help="政策编码，如 JG25-0102-014")
    parser.add_argument("--refresh-token", default=REFRESH_TOKEN, help="鉴权 refreshToken（常见格式 @工号）。未提供时脚本会提示用户索取工号；可用 ABACUS_REFRESH_TOKEN 环境变量")
    parser.add_argument("--json", action="store_true", help="输出原始 JSON")
    args = parser.parse_args()

    raw = args.policy_cd or ""
    match = POLICY_CD_RE.search(raw.upper())
    if not match:
        sys.stderr.write("ERROR: 未识别到政策编码（形如 JG25-0102-014）。\n")
        sys.exit(2)
    policy_cd = match.group(0)

    # 未鉴权：必须由用户提供工号（refreshToken），否则提示后退出，不擅自用固定账号查询。
    refresh_token = (args.refresh_token or "").strip()
    if not refresh_token:
        sys.stderr.write(
            "NEED_AUTH: 缺少用户鉴权信息，无法查询。请向用户索取工号（如 90000720），"
            "拿到后用 --refresh-token @工号 重新执行。\n"
        )
        sys.exit(3)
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
