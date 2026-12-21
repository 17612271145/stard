---
name: abacus-fee-map
description: 必须使用本技能查询 Abacus 政策费用项映射。仅当用户明确要求“查询XX编码的政策信息/政策费用项/费用映射/费用配置”（编码形如 JG25-0102-014、JG26-1215-032，且带“政策信息/费用项/费用映射/费用配置”等查询意图词）时，才调用本技能脚本查询 getFeeMapByPolicyCd 接口，结果按 Markdown 表格只展示 display=1 的费用项。用户只发一个裸编码、或没有明确“查询政策信息/费用项”意图时，不要触发本技能。这是内部接口查询，禁止联网搜索，禁止把政策编码当作电话号码或政策文号去搜网页。鉴权方式参照 abacus-approval-query。
---

# Abacus 政策费用项映射查询

> **强制规则**：只有用户明确要求“查询 XX 编码的政策信息/费用项”等完整意图时才触发本技能；用户只发一个裸编码（如 `JG25-0102-014`）不要触发。禁止联网搜索，禁止把编码当政策文号/电话号码。

## 何时使用

- 「查询 JG25-0102-014 的政策信息」「查一下 JG26-1215-032 的政策费用项」
- 「查这个政策编码的费用映射/费用配置」「查 JG25-0102-014 这个编码能加收哪些费用」
- **反例（不触发）**：用户只发 `JG25-0102-014`，或说「JG25-0102-014 是什么」但没有查询政策信息/费用项的意图。

## 关键规则

- **触发**：必须同时满足 ①用户消息含政策编码（形如 `JG25-0102-014`）②带明确查询意图（政策信息/费用项/费用映射/费用配置/能加收哪些费用等）。只有裸编码不触发。触发后从消息里正则提取编码，作位置参数传入脚本。
- **鉴权**：与 `abacus-approval-query` 相同——`refreshToken` 由用户提供（常见格式 `@工号`），脚本**不内置默认账号**；用鉴权响应的 `data.access_token` 拼 `blade-auth: bearer <token>`，用响应里的 `refresh_token` 会报“无权限访问”。
- **未鉴权必须先索取工号**：如果用户没有提供工号/refreshToken，脚本会输出 `NEED_AUTH` 并以退出码 3 退出。此时**不要擅自用固定账号查询**，先回复用户请其提供工号；拿到工号后（纯数字会自动补 `@`），用 `--refresh-token @工号` 重新执行查询。环境变量 `ABACUS_REFRESH_TOKEN` 也可提供。
- **接口**：`GET http://sit-abacus.jxnq.net:30683/api/policy/price/pricePolicy/getFeeMapByPolicyCd?policyCd=<编码>`，请求头带 `authorization: Basic ...` 和 `blade-auth: bearer <access_token>`。
- **展示**：按 Markdown 表格输出，**只列出 `display=1` 的费用项**，其余不展示。6 列列头用中文：费用项编码、费用项名称、数据接口、是否展示、费用编码、费用备注；字段取接口实际返回的 `feeMapCd`、`feeMapNm`、`feeDataUrl`、`display`、`feeCd`、`feeRemark`。**不要显示批次（batch）列**。空值显示“—”。此前截图里的「基本信息」卡片 UI 已作废。

## 运行

```bash
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --refresh-token "@工号"
```

用户只给工号数字也可以（脚本自动补 `@`）：

```bash
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --refresh-token 90000720
```

未提供 `--refresh-token` 时脚本输出 `NEED_AUTH`（退出码 3），需先向用户索取工号再带 `--refresh-token` 重跑。

原始 JSON：

```bash
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --json
```

## 输出（原样展示）

- 首行：`政策编码：<编码>　展示中的费用项（display=1）：<N> 条`
- 随后一张 Markdown 表格：6 列（费用项编码、费用项名称、数据接口、是否展示、费用编码、费用备注），只含 `display=1` 的项，不含批次列。对齐：除「数据接口」列用左对齐（`:---`，长 URL）外，其余列居中（`:---:`）——Markdown 单列对齐标记同时作用于表头和单元格。
- 表头用 `<nobr>` 包裹防换行（行内语义标签）；宽表超出容器时的横向滚动由渲染器提供。不要用完整 HTML `<table>`（WorkBuddy 会剥离标签导致内容挤成一坨）。

## 常用参数

- 位置参数 `policy_cd`：政策编码，脚本自动从输入里正则提取标准格式。
- `--refresh-token`：鉴权入参 `@工号`（或纯工号数字），由用户提供，无默认值；也可用 `ABACUS_REFRESH_TOKEN` 环境变量。未提供时脚本输出 `NEED_AUTH`（退出码 3）。
- `--json`：输出原始 JSON，不渲染表格。

## 排错

- `NEED_AUTH` / 退出码 3：用户未提供工号，先向用户索取工号，再用 `--refresh-token @工号` 重跑。
- 未识别到政策编码：确认编码形如 `JG25-0102-014`。
- 无权限访问：确认用响应的 `access_token`，不是 `refresh_token`。
- 网络错误：检查 `sit-abacus.jxnq.net:30683` 是否可达。
- 接口细节见 `references/api_reference.md`。
