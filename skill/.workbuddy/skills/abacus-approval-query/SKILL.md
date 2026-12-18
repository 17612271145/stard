---
name: abacus-approval-query
description: 必须使用本技能查询 Abacus 内部审批系统。当用户消息中出现账号数字加“政策”或“审批”（例如“查询90095366的政策”“90095366的审批”），或提到审批数量、政策数量、政策列表、我的政策、我的审批、myAppproval、approvalCountListApp、approvalWholeList 时，立即调用本技能脚本。这是内部接口查询，禁止联网搜索，禁止把账号数字当作政策文号。
---

# Abacus 审批数量查询

> **强制规则**：用户消息里出现账号数字（如 `90095366`）加“政策”或“审批”时，必须调用本技能脚本查询内部 Abacus 系统。禁止联网搜索，禁止把数字当作政策文号或电话号码。

## 何时使用

用户查询 Abacus 审批、政策相关内容时使用，例如：`查询90095366的政策`、`90095366的政策`、`90095366的审批`、`查询政策数量`、`政策列表`、`我的政策`、`我的审批`、`政策审批统计`，或点名 `myAppproval`、`approvalCountListApp`、`approvalWholeList`。只要消息里出现账号数字 + “政策/审批”，就应触发本技能，绝不能去网上搜索政策文件或把数字当电话号码。

## 关键规则

- `refreshToken` 由用户提供（常见格式 `@账号`），脚本不内置；未提供先询问。
- 鉴权响应用 `data.access_token` 拼 `blade-auth: bearer <token>`；用响应里的 `refresh_token` 会返回“无权限访问”。
- 脚本自动完成鉴权 + 审批接口调用，无需额外操作。
- 汇总表格里的 `statusNm` 一律是**纯文本，不要写成 `[文字](#锚点)` 链接**：WorkBuddy 会把 `#锚点` 当成相对文件路径，点击弹「Windows 找不到文件 index.html」错误。清单改用原生 `<details>/<summary>` 折叠块就地展开，不产生任何跳转。清单由 `approvalWholeList` 查询得到；价格政策/专项政策按类型传 `approvalType=11/12`、状态用默认 2，其他状态按该行 `statusCd` 查询、`approvalType` 传空。
- 政策列表默认近 3 个月、`size=10`、`status=2`；用户可用描述指定日期和条数。

## 运行

在项目根目录执行（从用户消息提取账号并补 `@` 前缀）：

```bash
python .workbuddy/skills/abacus-approval-query/scripts/query_approval_counts.py --refresh-token "@用户账号"
```

## 输出（原样展示）

- 表格上方是 `导出： [导出图片](...) [下载 PDF](...)`；只有加 `--pdf` 时才有 PDF 链接。
- 导出文件默认命名为 `账号_政策数量合计.png` / `.pdf`，其中合计 = 价格政策 + 专项政策，例如 `90095366_1344.png`。可用 `--image-path` / `--pdf-path` 覆盖。
- 表格只有 `statusNm`、`number` 两列，不要额外加列。
- `0` 显示 `0 🔴`，`>90` 显示 `95 🟢`（圆点在数字后）；导出图片/PDF 中数字是真实红/绿色，带右上角盖章。
- 汇总表格的 `statusNm` 是纯文本，number 列只显示数字和颜色圆点；两列都不能是可点击的文件链接。
- 汇总表格下方依次输出各状态的政策清单：每个是一个 `<details>` 折叠块，`<summary>` 写「状态名（共 N 条）」，点击就地展开/收起。不要用 `###` 标题 + `#锚点` 链接的写法（WorkBuddy 点击会报文件找不到）。
- 政策清单明细表用原始 HTML 输出：外层 `div` 带 `overflow-x:auto`，表头和数据单元格带 `white-space:nowrap`，因此表头不换行、宽表可横向滚动。不要把这些明细表改回 Markdown 表格，否则会失去滚动和表头不换行效果。

## 常用参数

- `--pdf`：额外生成 PDF。
- `--no-image`：不生成图片，也没有导出链接。
- `--all-columns`：显示全部字段。
- `--json`：输出原始数据，不生成图片。
- `--color-mode both|emoji|html|none`：只影响表格数字标记，默认 `both`。
- `--no-policy-link`：去掉状态名链接和窗口下方的政策清单，不请求政策列表。
- `--policy-list`：直接查询政策列表（`approvalWholeList`），输出政策清单表格。
- `--start` / `--end`：政策列表日期，默认近 3 个月。`--size`：条数，默认 10。`--status`：默认 2。`--approval-type`：默认 11。`--search-key`：搜索关键字。

用户说“查政策列表 / 看政策明细 / 近一个月政策 / 前20条”时，用 `--policy-list` 并把描述里的日期、条数转成 `--start`、`--end`、`--size` 参数。

## 排错

- 缺少 refreshToken：向用户索取，不要猜。
- 无权限访问：确认用的是鉴权响应的 `access_token`，不是响应里的 `refresh_token`。
- 网络错误：检查 `sit-abacus.jxnq.net:30683` 是否可达。
- 生成文件失败：确认系统有 Edge/Chrome，或设置 `ABACUS_BROWSER`。
- 详细接口说明见 `references/api_reference.md`。
