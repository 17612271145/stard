# Abacus 审批数量接口参考

## 1. 鉴权接口

- URL：`http://sit-abacus.jxnq.net:30683/api/policy/auth/oauth/token?grantType=commander`
- Method：`POST`
- Content-Type：`application/json`
- 请求头：

| Header | Value |
| --- | --- |
| `authorization` | `Basic Y29tbWFuZGVyOm1jX3NlY3JldA==` |

- 请求体（`refreshToken` 由用户输入，脚本不内置）：

```json
{
  "grantType": "commander",
  "refreshToken": "<用户输入的 refreshToken>",
  "tenantId": "000000"
}
```

传入方式：

```bash
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>"
```

或设置环境变量 `ABACUS_REFRESH_TOKEN`。未提供时脚本会以退出码 2 报错并提示用户补充。

- 成功响应结构（实测）：

```json
{
  "code": 200,
  "success": true,
  "msg": "操作成功",
  "data": {
    "tenant_id": "000000",
    "account": "90000720",
    "access_token": "eyJ0eXAiOiJKc29uV2ViVG9rZW4iLCJhbGciOiJIUzI1NiJ9...",
    "refresh_token": "eyJ0eXAiOiJKc29uV2ViVG9rZW4iLCJhbGciOiJIUzI1NiJ9...",
    "token_type": "bearer",
    "expires_in": 72000
  }
}
```

若缺少 `authorization: Basic ...`，`data` 会变成：

```json
{"error_code": 401, "error_description": "No client information in request header"}
```

## 2. 审批数量接口

- URL：`http://sit-abacus.jxnq.net:30683/api/approval/myAppproval/approvalCountListApp`
- Method：`POST`
- Content-Type：`application/json`
- 请求体：`{}`

请求头：

| Header | Value |
| --- | --- |
| `authorization` | `Basic Y29tbWFuZGVyOm1jX3NlY3JldA==` |
| `blade-auth` | `bearer <鉴权响应 data 中的令牌>` |

`blade-auth` 的值由固定前缀 `bearer `（注意小写和末尾空格）拼接令牌组成。

### token 字段说明

- 请求体里的 `refreshToken` 是鉴权入参；`blade-auth` 用的是鉴权响应里的令牌，两者不是同一个东西。
- 用户原始说明写的是响应里的 `refresh_token`，但实测使用它拼 `blade-auth` 会返回：

```json
{"msg": "无权限访问！！", "code": -9999}
```

- 使用响应里的 `access_token` 时返回正常：

```json
{
  "code": 200,
  "success": true,
  "msg": "操作成功",
  "data": [
    {
      "statusCd": "0",
      "statusNm": "全部审批",
      "number": 4516,
      "autoNumber": 0,
      "autoNumberToday": 0
    },
    {
      "statusCd": "1",
      "statusNm": "待审批",
      "number": 812,
      "autoNumber": 0,
      "autoNumberToday": 0
    }
  ]
}
```

用户提供的示例 `bearer eyJ0eXAi...` 解码后 `token_type` 也是 `access_token`，因此脚本默认使用响应里的 `access_token`。

如需强制使用响应里的 `refresh_token`：

```bash
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>" --token-field refresh_token
```

或设置环境变量：

```powershell
$env:ABACUS_TOKEN_FIELD = "refresh_token"
```

## 2.1 政策列表接口

- URL：`http://sit-abacus.jxnq.net:30683/api/approval/myAppproval/approvalWholeList`
- Method：`POST`
- 请求头与审批统计接口相同：`authorization: Basic ...`、`blade-auth: bearer <access_token>`、`Content-Type: application/json`
- 请求体（默认值）：

```json
{
  "current": 1,
  "order": "",
  "sort": "",
  "batchType": "",
  "feeType": "",
  "startDt": "2026-09-18",
  "endDt": "2026-12-18",
  "searchKey": "",
  "size": 10,
  "status": 2,
  "userCd": "90000720",
  "rejectType": 0,
  "approvalType": "11",
  "profitType": "",
  "auditDesc": "",
  "levelCode": "",
  "recordType": ""
}
```

- 日期默认近 3 个月（脚本自动计算），用户可通过描述指定起止日期。
- `size` 默认 10，用户可指定条数。
- 响应：`data.records` 为政策列表，`data.total` 为总数。列表字段包括 `policyCd`、`policyNm`、`statusNm`、`siteNm`、`applyTime`、`auditNmNow`。

汇总表格的 `statusNm` 一律是纯文本，number 列只显示数字和颜色圆点；两列都不能是链接。特别注意：WorkBuddy 会把 `[文字](#锚点)` 当成相对文件路径，点击时报「Windows 找不到文件 index.html」，因此严禁使用页内锚点链接。汇总表格下方依次输出各状态的政策清单：每个状态是一个原生 `<details>` 折叠块，`<summary>` 写「状态名（共 N 条）」，点击就地展开/收起，不产生跳转。政策明细表以原始 HTML 输出：外层 `div` 使用 `overflow-x:auto`，表头及数据单元格使用 `white-space:nowrap`，实现表头不换行、宽表可横向滚动。价格政策/专项政策使用 `approvalType=11/12` 且 `status=2`；其他状态使用该行 `statusCd`，`approvalType` 传空字符串。

## 3. 脚本用法

默认行为：**在窗口输出 Markdown 表格**（只有 `statusNm`、`number` 两列），表格上方输出 `导出：[导出图片](output/...png)` 行；PNG 图片是导出产物。

```bash
# 默认：窗口显示 Markdown 表格，表格内提供图片导出链接
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>"

# 额外生成 PDF，导出列同时提供下载 PDF 链接
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>" --pdf

# 不生成图片（不输出导出图片链接）
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>" --no-image

# 输出全部列（表格和导出文件都包含）
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>" --all-columns

# 直接查政策列表（默认近3个月、10条、status=2、approvalType=11）
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>" --policy-list

# 指定日期和条数
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>" --policy-list --start 2026-10-01 --end 2026-12-18 --size 20

# 输出原始 JSON（不生成图片、没有导出列）
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>" --json

# 使用项目虚拟环境
.\.venv\Scripts\python.exe .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "<用户输入的 refreshToken>"
```

> `--color-mode` 只影响窗口里的 Markdown 表格：`both`（默认，HTML 颜色+彩色圆点，WorkBuddy 只显示圆点）、`emoji`、`html`、`none`。圆点放在数字后面，例如 `0 🔴`、`95 🟢`。导出图片和 PDF 中数字本身就是真实红色/绿色，不依赖该参数。`--image`、`--text` 是兼容旧用法的空参数。

## 3.1 输出文件

默认输出到 `output/<账号>_<政策数量合计>.png`；加 `--pdf` 时额外生成 `output/<账号>_<政策数量合计>.pdf`。其中合计 = 价格政策 + 专项政策，例如账号 90095366 的政策合计为 1344，文件名为 `90095366_1344.png`。可用 `--image-path`、`--pdf-path`、`--stamp` 覆盖路径。

图片和 PDF 由系统自带的 Edge/Chrome 无头模式生成，无需第三方依赖。若自动检测不到浏览器，可通过 `ABACUS_BROWSER` 指定浏览器可执行文件路径。图片为纯白背景、无淡蓝外框/阴影/圆角，内容贴合截图；表头带底色、斑马纹行、右对齐数字，印章盖在表格右上角且不遮挡表头；`0` 为红色、`>90` 为绿色。

## 4. 常见错误

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `缺少 refreshToken` | 未提供鉴权入参 | 向用户索取后通过 `--refresh-token` 或 `ABACUS_REFRESH_TOKEN` 传入 |
| `No client information in request header` | 鉴权请求缺少 Basic 头 | 确认脚本未删除 `authorization` 头 |
| `无权限访问！！ code=-9999` | `blade-auth` 用了响应里的 `refresh_token` | 改用响应里的 `access_token`，即不传 `--token-field refresh_token` |
| `无法访问 ...` | SIT 环境不可达 | 检查网络/VPN 与 `sit-abacus.jxnq.net:30683` |
| `接口响应不是合法 JSON` | 服务端返回 HTML 错误页 | 用 `--json` 查看原始响应，联系接口维护方 |
| `未找到 Edge/Chrome，无法生成导出文件` | 系统未安装或路径未被检测到 | 安装 Edge/Chrome，或通过 `ABACUS_BROWSER` 指定浏览器路径 |
| `浏览器生成 PNG/PDF 失败` | 浏览器截图/打印出错或超时 | 检查浏览器版本，或用 `--image-path` / `--pdf-path` 指定可写路径重试 |
