# Abacus 政策列表接口参考

## 1. 鉴权接口

- URL：`http://sit-abacus.jxnq.net:30683/api/policy/auth/oauth/token?grantType=commander`
- Method：`POST`，Content-Type：`application/json`
- 请求头：`authorization: Basic Y29tbWFuZGVyOm1jX3NlY3JldA==`
- 请求体：

```json
{"grantType": "commander", "refreshToken": "<用户输入>", "tenantId": "000000"}
```

- 响应 `data` 含 `access_token`、`refresh_token`。**拼 `blade-auth` 必须用 `access_token`**；用 `refresh_token` 返回 `{"msg":"无权限访问！！","code":-9999}`。
- 缺少 Basic 头时返回 `{"error_code":401,"error_description":"No client information in request header"}`。

## 2. 审批统计接口（用于解析状态映射）

- URL：`http://sit-abacus.jxnq.net:30683/api/approval/myAppproval/approvalCountListApp`
- Method：`POST`，请求体 `{}`，请求头同政策列表接口。
- 响应 `data` 为数组，每项含 `statusCd`、`statusNm`、`number`。实测映射：

| statusNm | statusCd |
| --- | --- |
| 全部审批 | 0 |
| 待审批 | 1 |
| 一客一价 | 8 |
| 收入管控 | 9 |
| 审批通过 | 2 |
| 告知 | 6 |
| 审批完成 | 4 |
| 驳回 | 3 |
| 即将到期 | 5 |
| 有条件通过 | 10 |
| 待预审 | -30 |
| 价格政策 | 11 |
| 专项政策 | 12 |
| 已终止 | 7 |

## 3. 政策列表接口

- URL：`http://sit-abacus.jxnq.net:30683/api/approval/myAppproval/approvalWholeList`
- Method：`POST`
- 请求头：`authorization: Basic ...`、`blade-auth: bearer <access_token>`、`Content-Type: application/json`
- 请求体（默认，全部审批）：

```json
{
  "current": 1, "order": "", "sort": "", "batchType": "", "feeType": "",
  "startDt": "2026-09-18", "endDt": "2026-12-18", "searchKey": "",
  "size": 10, "status": 0, "userCd": "90000720", "rejectType": 0,
  "approvalType": "", "profitType": "", "auditDesc": "", "levelCode": "", "recordType": ""
}
```

### 状态参数规则

- 价格政策：`approvalType="11"`、`status=2`
- 专项政策：`approvalType="12"`、`status=2`
- 其他状态：`approvalType=""`、`status=<该状态 statusCd>`

### 响应

`data.records` 为列表，`data.total` 为总数。明细字段：`policyCd`、`policyNm`、`statusNm`、`siteNm`、`applyTime`、`auditNmNow`。

## 4. 脚本用法

```bash
# 查待审批政策列表（默认近 3 个月、10 条）
python .workbuddy/skills/abacus-policy-list/scripts/query_policy_list.py --refresh-token "@90000720" --status "待审批"

# 查价格政策
python .workbuddy/skills/abacus-policy-list/scripts/query_policy_list.py --refresh-token "@90000720" --status "价格政策"

# 指定日期、条数、关键字
python .workbuddy/skills/abacus-policy-list/scripts/query_policy_list.py --refresh-token "@90000720" --status "审批通过" --start 2026-10-01 --end 2026-12-18 --size 20 --search-key "费用"

# 原始 JSON
python .workbuddy/skills/abacus-policy-list/scripts/query_policy_list.py --refresh-token "@90000720" --status "驳回" --json
```

- 默认状态 `全部审批`（status=0）；默认日期近 3 个月，默认 `size=10`。
- 输出明细表用 **Markdown 表格**（`| 表头 |` + `| --- |`），六列表头用中文——政策编码(policyCd)、政策名称(policyNm)、状态(statusNm)、公司(siteNm)、申请时间(applyTime)、当前审核人(auditNmNow)；取数用括号里的英文字段名。
- 严禁输出 HTML `<table>`/`<div>`/`<th>`：WorkBuddy 会剥离这些标签，使内容连成一坨没有格式。Markdown 表格由渲染器正常显示并提供横向滚动；单元格里的 `|` 需转义、换行替换为空格。
- **禁止** `[文字](#锚点)` 或打开本地 HTML 文件链接：WorkBuddy 会当成文件路径打开，弹“Windows 找不到文件 index.html”。

## 5. 常见错误

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 缺少 refreshToken | 未提供鉴权入参 | 向用户索取后通过 `--refresh-token` 传入 |
| 无权限访问 code=-9999 | `blade-auth` 用了响应 `refresh_token` | 用默认 `access_token`，不要传 `--token-field refresh_token` |
| 状态无法识别 | 状态名不在映射表 | 用状态名对照表里的名字，或传 statusCd 数字 |
| 无法访问 | SIT 不可达 | 检查网络/VPN 与 `sit-abacus.jxnq.net:30683` |
| 接口响应不是合法 JSON | 服务端返回错误页 | 用 `--json` 看原始响应，联系接口维护方 |
