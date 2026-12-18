---
name: abacus-approval-query
description: Query Abacus approval counts with a user-provided refreshToken and show results as a Markdown table. Use for 查询审批数量、政策数量、我的审批、我的政策、政策审批统计，或点名 myAppproval / approvalCountListApp。
---

# Abacus 审批数量查询

## 何时使用

用户查询 Abacus 审批数量、政策数量、我的审批、我的政策、政策审批统计，或点名 `myAppproval`、`approvalCountListApp`。

## 关键规则

- `refreshToken` 由用户提供（常见格式 `@账号`），脚本不内置；未提供先询问。
- 鉴权响应用 `data.access_token` 拼 `blade-auth: bearer <token>`；用响应里的 `refresh_token` 会返回“无权限访问”。
- 脚本自动完成鉴权 + 审批接口调用，无需额外操作。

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

## 常用参数

- `--pdf`：额外生成 PDF。
- `--no-image`：不生成图片，也没有导出链接。
- `--all-columns`：显示全部字段。
- `--json`：输出原始数据，不生成图片。
- `--color-mode both|emoji|html|none`：只影响表格数字标记，默认 `both`。

## 排错

- 缺少 refreshToken：向用户索取，不要猜。
- 无权限访问：确认用的是鉴权响应的 `access_token`，不是响应里的 `refresh_token`。
- 网络错误：检查 `sit-abacus.jxnq.net:30683` 是否可达。
- 生成文件失败：确认系统有 Edge/Chrome，或设置 `ABACUS_BROWSER`。
- 详细接口说明见 `references/api_reference.md`。
