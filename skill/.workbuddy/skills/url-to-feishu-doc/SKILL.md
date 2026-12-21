---
name: url-to-feishu-doc
description: 当用户提供一个网站 URL（或链接列表）并希望抓取网页内容、翻译成中文、归纳整理后保存到飞书个人云文档时使用本技能。触发词包括"把这个网站归纳到飞书文档""网页内容翻译成中文存飞书""抓取网址生成飞书文档""url 转飞书文档""整理到飞书"等。技能负责完整链路：抓取网页 → 中文翻译与结构化归纳 → 通过 lark-cli 创建飞书 docx → 回查验证并交付链接。
metadata:
  requires: '{"bins": ["lark-cli"], "skills": ["lark-doc", "lark-shared"]}'
---

# 网址内容归纳到飞书文档

## 概述

把任意网站地址变成一篇结构清晰、中文呈现、保留原始链接的飞书个人云文档。用户只需给出 URL（可选补充语言、篇幅、重点要求），本技能完成抓取、翻译、归纳、建文档、验证全流程。

## 适用场景

- 用户给出单个或多个网站 URL，要求"归纳/整理/翻译/保存"到飞书文档。
- 用户没明确说飞书，但说"帮我收藏这个网页内容到云文档""把这个页面整理成一篇中文文档"等，且环境已连接飞书，也可用本技能。
- 输入是网页链接而非本地文件、也不是飞书自身文档（飞书文档处理走 `lark-doc` 的 `+fetch`）。

## 前置条件

- 依赖飞书连接器（`lark-cli`），且以 `--as user` 身份操作，文档落到用户个人云空间。
- **CLI 路径**：`lark-cli` 通常不在 Bash 的 PATH 中，直接写 `lark-cli` 会报 `command not found`。执行前先定位可执行文件：
  ```bash
  LARK=$(command -v lark-cli 2>/dev/null || echo "/c/Users/admin/.workbuddy/binaries/node/cli-connector-packages/lark-cli.cmd")
  ```
  下文所有 `lark-cli ...` 命令都用 `"$LARK" ...` 替换。可用 `"$LARK" auth status` 确认 user 身份 `status: ready`；若未就绪，先按 `lark-shared` 修复鉴权。
- 依赖联网抓取工具（WebFetch）。若需登录/复杂渲染的站点，WebFetch 拿不到正文时，改用浏览器能力或提示用户。
- 网络受限时不要反复硬试；按环境可用的镜像/代理处理。
- **不要预先否定飞书能力**：只要 `"$LARK" auth status` 显示 user 已 ready，就能创建文档；不要因"没看到飞书工具"而改成交本地 Markdown 文件。

## 工作流程

严格按以下顺序执行，每步完成再进入下一步。

### 第 1 步：确认输入与偏好

- 从用户消息中提取 URL；若给的是裸域名或含分享参数，整理成可访问的完整链接。
- 默认行为（用户无特别说明时）：**抓取正文 → 全文译成简体中文 → 结构化归纳 → 存入飞书个人云文档根**。
- 若用户明确了目标语言、篇幅（只要摘要/全文）、是否保留链接、目标文件夹等，以用户要求为准。
- 多个 URL：逐个抓取，合并进同一篇文档，每个来源用一级标题分区并标注来源链接。

### 第 2 步：抓取网页内容

用 WebFetch 抓取，prompt 要求"完整提取页面全部内容，包括标题、章节、列表、链接、表格，不要遗漏"。若页面是导航/索引页，务必提取所有条目及其链接。抓取失败再考虑浏览器能力或请用户协助。

### 第 3 步：翻译并结构化归纳

- 全文译成目标语言（默认简体中文）。专有名词（产品名、框架名如 Pinecone、LangChain、RAG、CLIP 等）保留英文，首次出现可加中文注解。
- **保留所有原始链接**：用 `<a type="url-preview" href="原始URL">中文标题</a>`，链接地址不翻译。
- 按内容关系组织层级：并列的导航项用列表，带日期/分类/时长等字段的用表格，关键说明用 callout。
- 开头用 callout 标注来源 URL 和"由英文翻译整理"，便于溯源。
- 体裁按知识/资源指南处理：先让读者知道能找到什么，再按分类推进。具体 `genre_contract` 不要凭记忆硬写——按第 4 步读取 lark-doc 的 genre Profile 后再确定（本类内容通常是 `router.knowledge`，但必须先读 profile 复核）。

### 第 4 步：按飞书文档创作流程建文档

飞书 docx 的创建**必须完整执行 `lark-doc` 的创作工作流**，不能跳步、不能用一份简化 reference 代替。进入本步时先用 CLI 读取与 CLI 版本同步的内置规范（不要用插件缓存里的旧文件）。注意：内置 CLI 里**没有** `genres/` 目录和 `lark-doc-create-workflow.md`（那些只在插件缓存旧版里），可用文件用 `"$LARK" skills list lark-doc/references` 查看：

```bash
"$LARK" skills read lark-doc
"$LARK" skills read lark-doc/references/lark-doc-create.md
"$LARK" skills read lark-doc/references/lark-doc-xml.md
```

`genre_contract` 不要硬写(`router.knowledge` 无内置 profile 可复核时直接省略或传 null)。内置 CLI 的 `+create` 可直接创建文档；init-draft/parse 是可选的语义创作辅助。严格按 init-draft → 写 XML → parse 校验 → create → fetch 回查执行：

1. 初始化草稿（记录返回的 `cwd`、`workspace`、`draft_path`；后续命令都在 `data.cwd` 下执行）：
   ```bash
   "$LARK" docs +script --command init-draft --presentation-decision '<JSON>' --format json
   ```
   presentation-decision 用知识资源指南模板（见 `references/feishu-doc-workflow.md`），字段值按本次内容填写，不照抄示例。
2. 在 `data.cwd/data.draft_path` 写入完整 XML 草稿，以 `<title>...</title>` 开头；本步前先读 `lark-doc-xml.md`，只用其中的合法标签。
3. 校验草稿，确认 `data.assessment.status == "passed"`；失败按 `data.diagnostics[]` 局部修复：
   ```bash
   "$LARK" docs +script --command parse --content "@./<draft_path>" --format json
   ```
4. 创建文档，放入个人云空间根：
   ```bash
   "$LARK" docs +create --doc-format xml --content "@./<draft_path>" --parent-position my_library --as user --format json
   ```
   从返回 `data.document.url` / `document_id` 拿到链接。
5. 回查验证内容完整、链接与层级正确：
   ```bash
   "$LARK" docs +fetch --doc '<url 或 document_id>' --doc-format markdown --detail simple --as user
   ```
6. 若 `warnings` 非空或回查发现局部问题，读取 `lark-doc/references/lark-doc-update.md` 用 `+update` 做最小修复，不要重复新建文档。

### 第 5 步：交付

- 给出飞书文档链接，用一句话说明文档包含哪些板块、覆盖多少个来源。
- 若只翻译了导航/索引页，明确提示"如需深入某个具体页面，把链接发我可继续追加"。
- 在当日工作日志追加一条简要记录（文档链接、来源、主题）。

## 注意事项

- 不要编造网页上不存在的内容；抓取不足就说明缺口，不要脑补。
- 链接必须原样保留，翻译只改显示文字。
- 用户给的是飞书自身文档链接时，本技能不适用 —— 改用 `lark-doc` 的 `+fetch` 读取。
- 高风险写操作（权限修改、删除等）不在本技能范围。

## 资源

- `references/feishu-doc-workflow.md` — presentation-decision JSON 模板、XML 常用标签速查、lark-cli 命令参数与错误处理。
