#!/usr/bin/env python3
"""按状态查询 Abacus 政策列表，输出可横向滚动的 HTML 明细表。"""

import argparse
import calendar
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import date

AUTH_URL = os.getenv(
    "ABACUS_AUTH_URL",
    "http://sit-abacus.jxnq.net:30683/api/policy/auth/oauth/token?grantType=commander",
)
COUNT_URL = os.getenv(
    "ABACUS_COUNT_URL",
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

# 状态名 -> (查询用 status, approvalType)。价格/专项政策走 approvalType=11/12、status=2。
STATUS_MAP = {
    "全部审批": (0, ""),
    "待审批": (1, ""),
    "一客一价": (8, ""),
    "收入管控": (9, ""),
    "审批通过": (2, ""),
    "告知": (6, ""),
    "审批完成": (4, ""),
    "驳回": (3, ""),
    "即将到期": (5, ""),
    "有条件通过": (10, ""),
    "待预审": (-30, ""),
    "价格政策": (2, "11"),
    "专项政策": (2, "12"),
    "已终止": (7, ""),
}
# statusCd -> 状态名（来自 approvalCountListApp 实测）
CD_TO_NAME = {
    "0": "全部审批", "1": "待审批", "8": "一客一价", "9": "收入管控",
    "2": "审批通过", "6": "告知", "4": "审批完成", "3": "驳回",
    "5": "即将到期", "10": "有条件通过", "-30": "待预审",
    "11": "价格政策", "12": "专项政策", "7": "已终止",
}
# (接口字段名, 中文表头)
COLUMNS = (
    ("policyCd", "政策编码"),
    ("policyNm", "政策名称"),
    ("statusNm", "状态"),
    ("siteNm", "公司"),
    ("applyTime", "申请时间"),
    ("auditNmNow", "当前审核人"),
)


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


def auth_headers():
    return {"Content-Type": "application/json", "authorization": BASIC_AUTH}


def api_headers(token):
    return {
        "Content-Type": "application/json",
        "authorization": BASIC_AUTH,
        "blade-auth": BEARER_PREFIX + token,
    }


def fetch_token(refresh_token, token_field=TOKEN_FIELD):
    """鉴权入参是 refreshToken；拼 blade-auth 必须用响应的 access_token。"""
    result = post_json(
        AUTH_URL,
        {"grantType": GRANT_TYPE, "refreshToken": refresh_token, "tenantId": TENANT_ID},
        auth_headers(),
    )
    data = result.get("data") if isinstance(result, dict) else None
    if not isinstance(data, dict):
        raise RuntimeError("鉴权接口未返回 data 对象：{}".format(json.dumps(result, ensure_ascii=False)[:500]))
    token = data.get(token_field)
    if not token:
        alternate = "refresh_token" if token_field == "access_token" else "access_token"
        token = data.get(alternate)
        if token:
            sys.stderr.write(
                "WARNING: 鉴权响应缺少 {}，改用 {}（用 refresh_token 可能返回无权限）。\n".format(
                    token_field, alternate
                )
            )
    if not token:
        raise RuntimeError("鉴权响应未找到令牌字段，data keys={}".format(list(data.keys())[:20]))
    return token


def fetch_count_rows(token):
    """取审批统计，用于动态解析状态名对应的 statusCd。"""
    result = post_json(COUNT_URL, {}, api_headers(token))
    data = result.get("data", result) if isinstance(result, dict) else result
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for value in data.values():
            if isinstance(value, list):
                return value
    return []


def resolve_status(status_input, count_rows=None):
    """把状态名或 statusCd 解析成 (query_status, approval_type, display_name)。"""
    raw = str(status_input).strip()
    if not raw:
        raw = "全部审批"

    # 1) 精确状态名（内置映射）
    if raw in STATUS_MAP:
        status, approval = STATUS_MAP[raw]
        return status, approval, raw

    # 2) 数字 statusCd：11/12 视为价格/专项政策，其余直接用该值作 status
    if raw.lstrip("-").isdigit():
        name = CD_TO_NAME.get(raw)
        if name and name in STATUS_MAP:
            status, approval = STATUS_MAP[name]
            return status, approval, name
        return int(raw), "", name or raw

    # 3) 动态映射：用审批统计里的 statusNm/statusCd 解析新增状态
    for row in count_rows or []:
        if not isinstance(row, dict):
            continue
        if str(row.get("statusNm", "")).strip() == raw:
            cd = str(row.get("statusCd", "")).strip()
            name = raw
            if cd in ("11", "12") or name in STATUS_MAP:
                status, approval = STATUS_MAP.get(name, (2, cd))
                return status, approval, name
            return (int(cd) if cd.lstrip("-").isdigit() else cd), "", name

    valid = "、".join(STATUS_MAP.keys())
    raise RuntimeError("无法识别状态“{}”。可用状态：{}；也可直接传 statusCd 数字。".format(raw, valid))


def default_date_range():
    end = date.today()
    year = end.year
    month = end.month - 3
    while month <= 0:
        month += 12
        year -= 1
    start = date(year, month, min(end.day, calendar.monthrange(year, month)[1]))
    return start.isoformat(), end.isoformat()


def fetch_policy_list(token, user_cd, status, approval_type, start_dt, end_dt, size, search_key):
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
    return post_json(POLICY_LIST_URL, body, api_headers(token))


def extract_records(result):
    if isinstance(result, dict):
        if result.get("code") not in (None, 200):
            raise RuntimeError("政策列表接口失败：code={}, msg={}".format(result.get("code"), result.get("msg")))
        payload = result.get("data", result)
    else:
        payload = result
    if isinstance(payload, dict):
        records = payload.get("records", [])
        total = payload.get("total", len(records))
        return records, total
    if isinstance(payload, list):
        return payload, len(payload)
    raise RuntimeError("未找到列表数据：{}".format(str(payload)[:300]))


def cell_text(value):
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def render_table(records):
    """渲染 Markdown 表格。

    WorkBuddy 会剥离原始 HTML 标签（<table>/<div> 等），把内容挤成一坨，
    因此必须用 Markdown 表格语法，渲染器才会正常显示成表格并自带横向滚动。
    """
    if not records:
        return "_未查询到政策记录_"

    def md_cell(value):
        return cell_text(value).replace("|", "\\|").replace("\r", " ").replace("\n", " ")

    lines = [
        "| " + " | ".join(label for _key, label in COLUMNS) + " |",
        "| " + " | ".join("---" for _key, _label in COLUMNS) + " |",
    ]
    for record in records:
        lines.append(
            "| " + " | ".join(md_cell(record.get(key)) for key, _label in COLUMNS) + " |"
        )
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="按状态查询 Abacus 政策列表")
    parser.add_argument(
        "--refresh-token", default=REFRESH_TOKEN,
        help="鉴权入参 refreshToken（常见格式 @账号），由用户提供；也可用 ABACUS_REFRESH_TOKEN",
    )
    parser.add_argument("--token-field", choices=["access_token", "refresh_token"], default=TOKEN_FIELD,
                        help="拼 blade-auth 的令牌字段，默认 access_token")
    parser.add_argument("--status", "-s", default="全部审批",
                        help="状态名（如 待审批/价格政策/审批通过）或 statusCd 数字，默认 全部审批")
    parser.add_argument("--start", default=None, help="开始日期 YYYY-MM-DD，默认近 3 个月")
    parser.add_argument("--end", default=None, help="结束日期 YYYY-MM-DD，默认今天")
    parser.add_argument("--size", default="10", help="返回条数，默认 10")
    parser.add_argument("--search-key", default="", help="搜索关键字")
    parser.add_argument("--json", action="store_true", help="输出原始 JSON，不渲染表格")
    args = parser.parse_args()

    if not args.refresh_token:
        sys.stderr.write("ERROR: 缺少 refreshToken，请用 --refresh-token 或 ABACUS_REFRESH_TOKEN 提供。\n")
        sys.exit(2)

    try:
        account = "".join(ch for ch in args.refresh_token if ch.isdigit()) or "user"
        default_start, default_end = default_date_range()
        start_dt = args.start or default_start
        end_dt = args.end or default_end

        token = fetch_token(args.refresh_token, args.token_field)
        count_rows = fetch_count_rows(token)
        query_status, approval_type, display_name = resolve_status(args.status, count_rows)
        result = fetch_policy_list(
            token, account, query_status, approval_type,
            start_dt, end_dt, args.size, args.search_key,
        )
        if args.json:
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return

        records, total = extract_records(result)
        print("共 {} 条　状态：{}　日期：{} 至 {}".format(total, display_name, start_dt, end_dt))
        print()
        print(render_table(records))
    except Exception as exc:
        sys.stderr.write("ERROR: {}\n".format(exc))
        sys.exit(1)


if __name__ == "__main__":
    main()
