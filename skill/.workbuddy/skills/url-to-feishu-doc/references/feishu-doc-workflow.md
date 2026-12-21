# 飞书文档创作流程参考（lark-doc）

本文件供 `url-to-feishu-doc` 技能在"建文档"阶段按需查阅。命令均需 `lark-cli`，身份用 `--as user`。

## CLI 路径与规范来源（重要）

- `lark-cli` 通常不在 Bash PATH；先定位再执行，下文命令里的 `lark-cli` 一律替换成 `"$LARK"`：
  ```bash
  LARK=$(command -v lark-cli 2>/dev/null || echo "/c/Users/admin/.workbuddy/binaries/node/cli-connector-packages/lark-cli.cmd")
  ```
- 权威规范以 CLI 内置版本为准（与 CLI 版本同步），用 `"$LARK" skills read ...` 读取，不要用插件缓存里的旧文件。**内置 CLI 没有 `genres/` 目录和 `lark-doc-create-workflow.md`**，可用文件用 `"$LARK" skills list lark-doc/references` 查看：
  ```bash
  "$LARK" skills read lark-doc
  "$LARK" skills read lark-doc/references/lark-doc-create.md
  "$LARK" skills read lark-doc/references/lark-doc-xml.md
  ```
- `genre_contract` 无内置 profile 可复核时直接省略或传 null，不要硬写 `router.knowledge`。
- 本文件只是速查；创作走 lark-doc 工作流（init-draft → 写 XML → parse → create → fetch），内置 CLI 的 `+create` 也可直接创建。

## presentation-decision JSON 模板

用于 `docs +script --command init-draft`。网址归纳默认走知识/资源指南：

```json
{
  "audience": "想快速了解该网站内容的中文读者",
  "reader_task": "通过中文归纳快速掌握网站结构、分类与信息入口，并可点击链接深入原文",
  "genre_contract": "router.knowledge",
  "adapter": null,
  "presentation_mode": "normal",
  "visual_plan": {
    "reason": "原页面为导航/信息清单，用标题分层、列表与表格标签即可忠实呈现，无需额外视觉组件",
    "blocks": []
  }
}
```

若用户要求更丰富的呈现（如加图、画板），可把 `presentation_mode` 改为 `rich` 并在 `visual_plan.blocks` 声明所需组件，同时按 `lark-doc` 规范补充对应资源。

## init-draft 返回

```json
{
  "ok": true,
  "data": {
    "cwd": "<工作目录>",
    "workspace": "draft_xxxx_folder",
    "draft_path": "draft_xxxx_folder\\draft.xml"
  }
}
```

- 草稿要写到 `data.cwd` 下的 `data.draft_path`（相对路径用 `@./`）。
- `workspace` 目录用于放草稿和新资源，CLI 保持在 `cwd` 执行。

## XML 常用标签速查

完整语法以 `lark-doc` 技能的 `references/lark-doc-xml.md` 为准。归纳网页最常用的：

- 文档标题：以唯一的 `<title>...</title>` 开头。
- 标题：`<h1 seq="auto">...</h1>`、`<h2>...</h2>`；层级连续不跳级。
- 段落：`<p>...</p>`。
- 链接（保留原文地址）：`<a type="url-preview" href="原始URL">中文显示文字</a>`。
- 列表：`<ol><li>...</li></ol>` / `<ul><li>...</li></ul>`，子列表放 `<li>` 内。
- 表格：`<table><thead><tr><th><p>表头</p></th></tr></thead><tbody><tr><td><p>内容</p></td></tr></tbody></table>`。
- 高亮块：`<callout emoji="📚" background-color="light-blue" border-color="blue"><p>说明</p></callout>`，子块仅支持 p/ol/ul/checkbox/行内标签。
- 加粗等行内：`<b>...</b>`、`<em>...</em>`。
- 转义：文本中 `<` → `&lt;`，`>` → `&gt;`，`&` → `&amp;`，换行 → `<br/>`；不要转义标签本身。

## parse 校验

```bash
"$LARK" docs +script --command parse --content "@./<draft_path>" --format json
```

- 顶层 `ok=true` 仅表示命令成功；是否通过看 `data.assessment.status == "passed"`。
- 失败时读 `data.diagnostics[]` 局部修复，只有草稿为空/截断/结构无效才全文重建。

## create 创建

```bash
"$LARK" docs +create --doc-format xml --content "@./<draft_path>" --parent-position my_library --as user --format json
```

- `--parent-position my_library`：存入当前用户个人云空间根（个人文档库）。
- 若用户指定文件夹，改用 `--parent-token <folder_token>`（与 `--parent-position` 互斥）。
- 返回：`data.document.url`、`data.document.document_id`、`data.warnings`。创建成功也要看 `warnings`，非空需评估是否降级。

## fetch 回查

```bash
"$LARK" docs +fetch --doc '<url或document_id>' --doc-format markdown --detail simple --as user
```

确认 `content` 中含 `<title>`、各板块标题、表格、链接均正确渲染。

## 常见错误处理

- token/身份/scope 报错：读取 `lark-shared` 技能（`lark-shared/SKILL.md`）修复后重试。
- 高风险写操作返回退出码 10：属确认门禁，向用户展示动作与关键参数并取显式同意后再加确认 flag 重试，不要静默绕过。
- 局部创建失败或 warning：用 `lark-doc` 的 `+update` 最小修复，不重复新建文档。
- 网页抓取失败：先确认 URL 可访问、是否需登录；必要时改用浏览器能力或请用户提供页面内容。
