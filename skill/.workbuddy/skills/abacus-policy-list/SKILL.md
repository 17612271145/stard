---
name: abacus-policy-list
description: 必须使用本技能查询 Abacus 内部「政策列表/政策明细」。当用户想看某个状态下具体有哪些政策（列出政策编号、名称、公司、时间等明细），例如“90000720 待审批的政策列表”“查一下审批通过的政策明细”“价格政策有哪些”“查政策列表/看政策明细/政策清单”，或账号数字 + 状态 + 政策/列表时，立即调用本技能脚本。这是内部接口查询，禁止联网搜索，禁止把账号数字当作政策文号。只要涉及“某状态的政策列表/明细”，就用本技能，而不是 abacus-approval-query（那个只统计数量）。**重要排除：用户消息里出现政策编码（形如 JG25-0102-014、JG26-1103-007，模式 JG两位数字-四位数字-三位数字）时，属于“查单个政策的费用项映射”，不要用本技能，改用 abacus-fee-map**；“查询 JG26-1103-007 的政策”“JG26-1103-007 的政策信息”等句式一律归 abacus-fee-map，不是政策列表。
---

# Abacus 政策列表查询

> **强制规则**：用户要看「某个状态下具体有哪些政策」时，必须调用本技能脚本查询内部 Abacus `approvalWholeList` 接口。禁止联网搜索，禁止把账号数字当政策文号。只统计数量（政策数量/审批统计）请用 `abacus-approval-query`；列出明细用本技能。**排除：用户消息里带政策编码（形如 `JG26-1103-007`）时是查单个政策的费用项映射，用 `abacus-fee-map`，不要用本技能；`查询 JG26-1103-007 的政策` 归 `abacus-fee-map`。**

## 何时使用

- `90000720 待审批的政策列表`、`查一下审批通过的政策明细`、`价格政策有哪些`
- `查政策列表`、`看政策明细`、`政策清单`、`某状态的政策`
- 账号数字 + 状态名 + 政策/列表/明细

## 关键规则

- `refreshToken` 由用户提供（常见格式 `@账号`），脚本不内置；未提供先询问。账号从 token 里的数字提取。
- 鉴权用响应 `data.access_token` 拼 `blade-auth: bearer <token>`；用响应里的 `refresh_token` 会返回“无权限访问”。
- `--status` 支持状态名（见下表）或 statusCd 数字；价格政策/专项政策按 `approvalType=11/12`、`status=2` 查询，其余状态用该状态的 statusCd、`approvalType` 传空。
- 默认近 3 个月、`size=10`、`status=全部审批`；用户可指定日期、条数、关键字。
- **不要输出任何 `[文字](#锚点)` 或打开本地 HTML 文件的链接**：WorkBuddy 会当成文件路径打开而弹“Windows 找不到文件”。
- **明细表必须用 Markdown 表格语法（`| ... |`）**：WorkBuddy 会剥离原始 HTML 标签（`<table>`、`<div>`、`<th>` 等），用 HTML 输出会只剩文本挤成一坨。Markdown 表格由渲染器正常显示，宽表自带横向滚动。

## 状态名对照

| 状态名 | statusCd | 查询参数 |
| --- | --- | --- |
| 全部审批 | 0 | status=0 |
| 待审批 | 1 | status=1 |
| 一客一价 | 8 | status=8 |
| 收入管控 | 9 | status=9 |
| 审批通过 | 2 | status=2 |
| 告知 | 6 | status=6 |
| 审批完成 | 4 | status=4 |
| 驳回 | 3 | status=3 |
| 即将到期 | 5 | status=5 |
| 有条件通过 | 10 | status=10 |
| 待预审 | -30 | status=-30 |
| 价格政策 | 11 | approvalType=11, status=2 |
| 专项政策 | 12 | approvalType=12, status=2 |
| 已终止 | 7 | status=7 |

用户说“价格政策/专项政策”时传对应状态名即可，脚本会自动选 approvalType；接口若新增状态，脚本会用审批统计接口动态解析。

## 运行

在项目根目录执行（从用户消息提取账号并补 `@` 前缀）：

```bash
python .workbuddy/skills/abacus-policy-list/scripts/query_policy_list.py --refresh-token "@用户账号" --status "待审批"
```

指定条数、日期、关键字：

```bash
python .workbuddy/skills/abacus-policy-list/scripts/query_policy_list.py --refresh-token "@90000720" --status "审批通过" --start 2026-10-01 --end 2026-12-18 --size 20 --search-key "费用"
```

## 输出（原样展示）

- 第一行：`共 N 条　状态：<状态名>　日期：<起> 至 <止>`
- 下面是政策明细 **Markdown 表格**（`| 表头 |` + `| --- |` 分隔行），六列表头用中文：政策编码、政策名称、状态、公司、申请时间、当前审核人。取数用对应英文字段名（policyCd、policyNm、statusNm、siteNm、applyTime、auditNmNow）。
- 必须用 Markdown 表格，不要用 HTML `<table>`：WorkBuddy 会剥离 HTML 标签导致内容挤成一坨。Markdown 表格能正常渲染，宽表由渲染器提供横向滚动。
- 不要额外加可点击链接，单元格内容里的 `|` 要转义、`\n` 要替换成空格。

## 常用参数

- `--status/-s`：状态名或 statusCd 数字，默认 `全部审批`。
- `--start` / `--end`：日期，默认近 3 个月。`--size`：条数，默认 10。`--search-key`：关键字。
- `--json`：输出原始 JSON，不渲染表格。
- `--token-field access_token|refresh_token`：默认 access_token，一般不用改。

## 排错

- 缺少 refreshToken：向用户索取，不要猜。
- 无权限访问：确认用的是鉴权响应的 `access_token`，不是 `refresh_token`。
- 状态无法识别：用上表状态名，或直接传 statusCd 数字。
- 网络错误：检查 `sit-abacus.jxnq.net:30683` 是否可达。
- 接口细节见 `references/api_reference.md`。
