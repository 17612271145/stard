---
name: abacus-approval-query
description: 必须使用本技能查询 Abacus 内部审批数量统计。当用户消息中出现账号数字加“政策”或“审批”（例如“查询90095366的政策”“90095366的审批”），或提到审批数量、政策数量、各状态数量统计、我的政策数量、myAppproval、approvalCountListApp 时，立即调用本技能脚本统计各状态数量并导出图片/PDF。这是内部接口查询，禁止联网搜索，禁止把账号数字当作政策文号。注意：若要查看“某个状态下具体有哪些政策/政策明细/政策列表/清单”，改用 abacus-policy-list 技能，本技能只统计数量。
---

# Abacus 审批数量查询

> **强制规则**：用户消息里出现账号数字（如 `90095366`）加“政策”或“审批”时，必须调用本技能脚本查询内部 Abacus 系统。禁止联网搜索，禁止把数字当作政策文号或电话号码。

## 何时使用

用户查询 Abacus 审批数量、各状态政策数量统计时使用，例如：`查询90095366的政策`、`90095366的审批`、`查询政策数量`、`我的政策数量`、`政策审批统计`，或点名 `myAppproval`、`approvalCountListApp`。只要消息里出现账号数字 + “政策/审批”且是问数量，就触发本技能，绝不能去网上搜索政策文件或把数字当电话号码。

**边界**：用户要看“某状态下具体有哪些政策 / 政策明细 / 政策列表 / 政策清单”时，不要在本技能里做，改用 `abacus-policy-list` 技能。本技能只统计数量并导出图片/PDF。

## 关键规则

- `refreshToken` 由用户提供（常见格式 `@账号`），脚本不内置；未提供先询问。
- 鉴权响应用 `data.access_token` 拼 `blade-auth: bearer <token>`；用响应里的 `refresh_token` 会返回“无权限访问”。
- 脚本自动完成鉴权 + 审批数量接口 (`approvalCountListApp`) 调用，无需额外操作。
- 汇总表格的 `statusNm` 和 `number` 都是纯文本，不输出任何可点击链接：WorkBuddy 会把 `#锚点`/本地 HTML 当文件路径打开，点击弹「Windows 找不到文件」错误。
- 本技能不请求 `approvalWholeList`、不输出政策清单明细；需要时用 `abacus-policy-list` 技能。

## 运行

在项目根目录执行（从用户消息提取账号并补 `@` 前缀）：

```bash
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "@用户账号"
```

## 输出（原样展示）

- 表格上方是 `导出： [导出图片](...) [下载 PDF](...)`；只有加 `--pdf` 时才有 PDF 链接。
- 导出文件默认命名为 `账号_政策数量合计.png` / `.pdf`，其中合计 = 价格政策 + 专项政策，例如 `90095366_1344.png`。可用 `--image-path` / `--pdf-path` 覆盖。
- 表格只有 `statusNm`、`number` 两列，不要额外加列；两列都是纯文本，不输出任何可点击链接。
- `0` 显示 `0 🔴`，`>90` 显示 `95 🟢`（圆点在数字后）；导出图片/PDF 中数字是真实红/绿色，带右上角盖章。
- 汇总表格下方不再输出政策清单明细（已拆分到 `abacus-policy-list` 技能）。

## 常用参数

- `--pdf`：额外生成 PDF。
- `--no-image`：不生成图片，也没有导出链接。
- `--all-columns`：显示全部字段。
- `--json`：输出原始数据，不生成图片。
- `--color-mode both|emoji|html|none`：只影响表格数字标记，默认 `both`。
- `--no-policy-link`、`--policy-list`、`--status`、`--approval-type`、`--start`、`--end`、`--size`、`--search-key`：政策列表相关参数已迁移到 `abacus-policy-list` 技能，本技能忽略。

用户说“查政策列表 / 看政策明细 / 某状态的政策 / 近一个月政策 / 前20条”时，改用 `abacus-policy-list` 技能，把状态、日期、条数转成该技能的 `--status`、`--start`、`--end`、`--size` 参数。

## 排错

- 缺少 refreshToken：向用户索取，不要猜。
- 无权限访问：确认用的是鉴权响应的 `access_token`，不是响应里的 `refresh_token`。
- 网络错误：检查 `sit-abacus.jxnq.net:30683` 是否可达。
- 生成文件失败：确认系统有 Edge/Chrome，或设置 `ABACUS_BROWSER`。
- 详细接口说明见 `references/api_reference.md`。
