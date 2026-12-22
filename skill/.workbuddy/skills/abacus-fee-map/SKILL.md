---
name: abacus-fee-map
description: 必须使用本技能查询 Abacus 单个政策编码的费用项映射。只要消息里出现政策编码（形如 JG25-0102-014、JG26-1103-007，模式 JG两位数字-四位数字-三位数字）并带查询/查看意图（如“查询 JG26-1103-007 的政策”“JG26-1103-007 的政策信息/费用项/费用映射/费用配置”“查一下 JG26-1215-032”“查询 90000720 工号的 JG26-1103-007 政策”），就必须调用本技能脚本查询 getFeeMapByPolicyCd 接口，结果按 Markdown 表格只展示 display=1 的费用项。注意：“查询／查／看 + 政策编码 + （的）政策/费用项”就是本技能的触发句式，不等于“政策列表/政策明细”，绝不要用 abacus-policy-list 或 abacus-approval-query 处理带政策编码的单个政策查询。消息里带的工号直接作为鉴权 refreshToken（纯数字自动补 @），无需再向用户索取；没带工号时脚本会在窗口提示输入。只有用户只发一个裸编码、且完全没有“查/查询/政策/费用/是什么”等任何意图词时才不触发。这是内部接口查询，禁止联网搜索，禁止把政策编码当作电话号码或政策文号去搜网页。鉴权方式参照 abacus-approval-query。
---

# Abacus 政策费用项映射查询

> **强制规则**：只要消息里出现政策编码（形如 `JG26-1103-007`）并带查询/查看意图（“查询…的政策”“…的政策信息/费用项/费用映射/费用配置”“查一下…”“XX工号的XX政策”），就触发本技能；只有用户只发裸编码且无任何意图词时才不触发。带政策编码的单个政策查询**绝不用** `abacus-policy-list`（那是按状态列一批政策）或 `abacus-approval-query`（只统计数量）。消息里带工号时直接提取作鉴权，不再索取。禁止联网搜索，禁止把编码当政策文号/电话号码。

## 何时使用

- 「查询 JG25-0102-014 的政策信息」「查一下 JG26-1215-032 的政策费用项」
- 「查这个政策编码的费用映射/费用配置」「查 JG25-0102-014 这个编码能加收哪些费用」
- 「查询 JG26-1103-007 的政策」「JG26-1103-007 的政策信息」「查一下 JG26-1215-032」：只给政策编码 + 查询意图也要触发，不要误当成“政策列表/政策明细”交给 `abacus-policy-list`。
- 「查询 90000720 工号的 JG26-1103-007 政策」「查一下 90000720 工号 JG26-1103-007 的费用项」：同一句里给出工号与政策编码，工号作鉴权、编码作查询目标，一次调用完成。
- **反例（不触发）**：用户只发一个裸编码 `JG25-0102-014`，且不带“查/查询/政策/费用/是什么/信息”等任何意图词。

## 关键规则

- **触发**：满足任一即可 ①用户消息含政策编码（形如 `JG25-0102-014`）且带查询/查看意图（政策/政策信息/费用项/费用映射/费用配置/能加收哪些费用/查一下/是什么等，“查询 JG26-1103-007 的政策”即命中）②用户说“查询 XX 工号的 XX 政策”同时给出工号与政策编码。只有“裸编码且无任何意图词”才不触发。**带政策编码的单个政策查询一律归本技能，不要用 `abacus-policy-list` / `abacus-approval-query`。** 触发后从消息里正则提取政策编码作位置参数；若消息里带工号（`@工号` 或纯数字），一并提取作 `--refresh-token`。
- **政策编码与工号提取**：政策编码用形如 `JG\d{2}-\d{4}-\d{3}` 的模式提取；工号是消息里独立出现的数字串（如 `90000720`），不要把政策编码里的 `26`/`1103`/`007` 当成工号。工号作 `--refresh-token`，纯数字会自动补 `@`。
- **鉴权**：与 `abacus-approval-query` 相同——`refreshToken` 由用户提供（常见格式 `@工号`），脚本**不内置默认账号**；用鉴权响应的 `data.access_token` 拼 `blade-auth: bearer <token>`，用响应里的 `refresh_token` 会报“无权限访问”。
- **缺少工号/政策编码：脚本在窗口提示用户输入**：用户消息里没带工号或政策编码时，不要自己编造或擅自用固定账号，直接执行脚本——脚本会用 `input()` 在终端窗口提示用户输入，输入后继续查询；纯数字工号自动补 `@`。只有 stdin 不可用（非交互环境、EOF）时脚本才打印 `NEED_AUTH`/`ERROR` 并以退出码 3/2 退出，此时再在对话里请用户补上参数重跑。消息里已带的工号/编码直接用，不要再问一遍。环境变量 `ABACUS_REFRESH_TOKEN` 也可提供。
- **接口**：`GET http://sit-abacus.jxnq.net:30683/api/policy/price/pricePolicy/getFeeMapByPolicyCd?policyCd=<编码>`，请求头带 `authorization: Basic ...` 和 `blade-auth: bearer <access_token>`。
- **展示**：**只列出 `display=1` 的费用项**，其余不展示。6 列列头用中文：费用项编码、费用项名称、数据接口、是否展示、费用编码、费用备注；字段取接口实际返回的 `feeMapCd`、`feeMapNm`、`feeDataUrl`、`display`、`feeCd`、`feeRemark`。**不要显示批次（batch）列**。空值显示“—”。
- **表格必须用 HTML 表格（`<div style="overflow-x:auto">` + `<table style="white-space:nowrap">`，单元格 `<td style="white-space:nowrap">`）**：内容不换行，宽表超出容器时显示横向滚动条。脚本 `render()` 已按此实现，直接原样输出其 HTML 即可，不要改回 Markdown 表格。此前用 Markdown + `<nobr>` 的方案已被验证无效（WorkBuddy 渲染器剥离 `<nobr>`，导致编码/URL 折行且无滚动条）。此前截图里的「基本信息」卡片 UI 已作废。

## 运行

```bash
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --refresh-token "@工号"
```

用户只给工号数字也可以（脚本自动补 `@`）：

```bash
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --refresh-token 90000720
```

用户在同一句里给出工号与政策编码（“查询 90000720 工号的 JG26-1103-007 政策”）时，提取工号作 `--refresh-token`、编码作位置参数，一次调用完成：

```bash
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG26-1103-007 --refresh-token 90000720
```

政策编码或 `--refresh-token` 未提供时，脚本会在窗口提示用户依次输入（编码非法会重新提示），输入后继续查询；非交互环境（stdin 不可读）才会输出 `NEED_AUTH`（退出码 3）/ `ERROR`（退出码 2）并退出。

原始 JSON：

```bash
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --json
```

## 输出（原样展示）

- 首行：`政策编码：<编码>　展示中的费用项（display=1）：<N> 条`
- 随后一张 HTML 表格：6 列（费用项编码、费用项名称、数据接口、是否展示、费用编码、费用备注），只含 `display=1` 的项，不含批次列。脚本 `render()` 直接输出 HTML：`<div style="overflow-x:auto;max-width:100%">` 包裹 `<table style="border-collapse:collapse;white-space:nowrap">`，表头/单元格均 `white-space:nowrap`——内容不换行，宽表超出容器时显示横向滚动条。
- **把脚本输出的 HTML 原样展示**，不要改回 Markdown 表格，也不要额外包裹代码块。Markdown + `<nobr>` 方案已验证无效：WorkBuddy 渲染器剥离 `<nobr>`，导致编码和 URL 折行、且无滚动条。

## 常用参数

- 位置参数 `policy_cd`：政策编码，脚本自动从输入里正则提取标准格式。
- `--refresh-token`：鉴权入参 `@工号`（或纯工号数字），由用户提供（如“查询 XX 工号的 XX 政策”里的工号），无默认值；也可用 `ABACUS_REFRESH_TOKEN` 环境变量。未提供时脚本输出 `NEED_AUTH`（退出码 3）。
- `--json`：输出原始 JSON，不渲染表格。

## 排错

- `NEED_AUTH` / 退出码 3：非交互环境且未提供工号，在对话里请用户给出工号，再用 `--refresh-token @工号` 重跑；交互终端下脚本会直接提示输入。
- `ERROR` / 退出码 2：非交互环境且未提供（或无法识别）政策编码，请用户给出形如 `JG25-0102-014` 的编码重跑；交互终端下脚本会提示并校验输入。
- 无权限访问：确认用响应的 `access_token`，不是 `refresh_token`。
- 网络错误：检查 `sit-abacus.jxnq.net:30683` 是否可达。
- 接口细节见 `references/api_reference.md`。
