# Abacus 政策费用项映射接口参考

## 1. 鉴权接口

- URL：`http://sit-abacus.jxnq.net:30683/api/policy/auth/oauth/token?grantType=commander`
- Method：`POST`，Content-Type：`application/json`
- 请求头：`authorization: Basic Y29tbWFuZGVyOm1jX3NlY3JldA==`
- 请求体：`{"grantType":"commander","refreshToken":"<@账号>","tenantId":"000000"}`
- 响应 `data` 含 `access_token`、`refresh_token`；**拼 `blade-auth` 必须用 `access_token`**，用 `refresh_token` 返回 `{"msg":"无权限访问！！","code":-9999}`。

## 2. 费用项映射接口

- URL：`http://sit-abacus.jxnq.net:30683/api/policy/price/pricePolicy/getFeeMapByPolicyCd?policyCd=<政策编码>`
- Method：`GET`
- 请求头：`authorization: Basic Y29tbWFuZGVyOm1jX3NlY3JldA==`、`blade-auth: bearer <access_token>`
- 政策编码格式：`JG25-0102-014`（两字母+两位年份-四位数字-三位数字）

### 响应

```json
{
  "code": 200,
  "success": true,
  "data": [
    {
      "feeCd": null,
      "feeMapCd": "YWQT19",
      "feeMapNm": "条件政策-特殊加收",
      "feeDataUrl": "/policy/fee/specialAdd/getFeeByPolicyCd",
      "display": 1,
      "feeRemark": null,
      "batch": 0
    }
  ]
}
```

字段说明：

| 字段 | 含义 | 展示处理 |
| --- | --- | --- |
| `feeMapCd` | 费用项编码 | 直接显示 |
| `feeMapNm` | 费用项名称 | 直接显示 |
| `feeDataUrl` | 费用数据子接口路径 | 直接显示 |
| `display` | 是否展示 | 1→显示，0→不显示 |
| `feeCd` | 费用编码 | 空显示“—” |
| `feeRemark` | 费用备注 | 空显示“—” |
| `batch` | 批次 | 接口字段，但表格不展示此列 |

实测 `JG25-0102-014` 返回 128 条费用项，`display=1` 的 1 条（条件政策-特殊加收），其余 `display=0`。

## 3. 脚本用法

```bash
# 查询政策费用项映射（必须提供工号鉴权）
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --refresh-token "@工号"

# 用户只给工号数字也可以（自动补 @）
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --refresh-token 90000720

# 原始 JSON
python .workbuddy/skills/abacus-fee-map/scripts/query_fee_map.py JG25-0102-014 --refresh-token "@工号" --json
```

未提供 `--refresh-token` 时脚本输出 `NEED_AUTH` 并以退出码 3 退出，须先向用户索取工号再带 `--refresh-token @工号` 重跑，不得擅自用固定账号查询。

输出按 HTML 表格展示：6 列（费用项编码、费用项名称、数据接口、是否展示、费用编码、费用备注），**只列出 `display=1` 的费用项**（接口返回的 `display=0` 项不展示），**不显示批次（batch）列**。表格用 `<div style="overflow-x:auto;max-width:100%">` 包裹 `<table style="border-collapse:collapse;white-space:nowrap">`，表头与单元格均 `white-space:nowrap`：内容不换行，宽表超出容器时显示横向滚动条。此前的 Markdown + `<nobr>` 方案无效（WorkBuddy 渲染器剥离 `<nobr>`，导致编码/URL 折行且无滚动条），已弃用。脚本 `render()` 已按 HTML 方案实现，直接原样输出其 HTML。

触发条件：用户必须明确要求“查询 XX 编码的政策信息/费用项/费用映射/费用配置”，仅发一个裸编码不触发本技能。

## 4. 常见错误

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 未识别到政策编码 | 编码格式不符 | 确认为 `JG25-0102-014` 这类格式 |
| 无权限访问 code=-9999 | `blade-auth` 用了 `refresh_token` | 用默认 `access_token` |
| 无法访问 | SIT 不可达 | 检查网络/VPN 与 `sit-abacus.jxnq.net:30683` |
