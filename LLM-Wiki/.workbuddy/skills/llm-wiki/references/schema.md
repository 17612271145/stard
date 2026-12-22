# 投研 LLM-Wiki 规范（Schema）

本文件是 `llm-wiki` 技能的强制规范。一切文件写入都必须符合此处约定。规范分为：根目录与目录结构、页面类型、命名规则、frontmatter 字段、正文结构、链接语法、状态与健康规则。

## 1. 根目录与目录结构

知识库根目录：`d:/ai/月影/LLM-Wiki/wiki`（由技能规则1固定）。根目录下结构如下：

```
wiki/
├── index.md                  # 全局索引：所有页面清单 + 一句话摘要，按类型分组
├── log.md                    # 操作日志：只追加，记录每次 Ingest/Query沉淀/Lint
├── raw/                      # 原始资料层：只读，永不修改
│   ├── reports/              # 研报
│   ├── news/                 # 新闻
│   ├── filings/              # 财报、公告
│   └── notes/                # 个人笔记、纪要
└── pages/                    # 编译产物层
    ├── sources/              # 来源摘要页：每份 raw 资料对应一页
    ├── entities/             # 实体页：公司/行业/人物
    │   ├── companies/
    │   ├── industries/
    │   └── people/
    ├── concepts/             # 概念页：投研方法、主题、术语
    └── theses/               # 投资逻辑页：观点、多空逻辑、目标价推演
```

- 页面按需创建（懒创建），不要一次性生成空目录/空页。
- 子目录不存在时在写入对应页面时创建。

## 2. 页面类型

| 类型 | 目录 | 说明 |
|------|------|------|
| `source` | `pages/sources/` | 一份原始资料的编译摘要，是其他页面结论的来源锚点 |
| `company` | `pages/entities/companies/` | 公司实体：主营、财务、 competitors、上下游、关键逻辑 |
| `industry` | `pages/entities/industries/` | 行业实体：格局、产业链、驱动因素、代表公司 |
| `person` | `pages/entities/people/` | 人物实体：管理层、分析师、关键观点持有者 |
| `concept` | `pages/concepts/` | 投研概念/方法论/主题 |
| `thesis` | `pages/theses/` | 投资逻辑：论点、证据、反方观点、验证条件 |

## 3. 命名规则

- 文件名使用简洁中文或英文，不含空格，用连字符 `-` 分隔；与页面 `title` 一致。
- 公司页：`公司名.md`（如 `贵州茅台.md`）；行业页：`行业名.md`；人物页：`人名.md`。
- 来源页：`YYYYMMDD-来源简称-主题.md`（如 `20260615-中信证券-白酒淡季批价.md`）。
- 逻辑页：`主题-观点摘要.md`（如 `茅台-提价周期逻辑.md`）。
- 页面路径即 wiki 身份，`[[wikilink]]` 使用相对根目录的"类型/标题"形式，如 `[[companies/贵州茅台]]`、`[[sources/20260615-中信证券-白酒淡季批价]]`。

## 4. Frontmatter 字段（必填）

每个页面顶部必须有 YAML frontmatter：

```yaml
---
title: 页面标题
type: source | company | industry | person | concept | thesis
created: YYYY-MM-DD
updated: YYYY-MM-DD
sources:                    # 来源页可为空列表；其余页面必填，指向 sources 页
  - sources/20260615-中信证券-白酒淡季批价
status: active | contradicted | outdated | archived
tags: [标签1, 标签2]
---
```

- `sources`：除 `source` 类型外必填，至少一项，指向 `pages/sources/` 下的页面（不含扩展名，用 `sources/xxx` 形式）。
- `status`：默认 `active`；出现矛盾用 `contradicted`，结论过期用 `outdated`，无价值归档用 `archived`。
- 日期使用 `YYYY-MM-DD`。

## 5. 正文结构

### 来源页（source）
```
## 一句话摘要
## 关键数据
## 涉及实体与逻辑      # 用 [[wikilink]] 链接
## 原文位置            # raw/ 下的相对路径
```

### 实体页（company / industry / person）
```
## 概况
## 关键事实与数据
## 相关逻辑            # 链接 thesis 页
## 矛盾与待验证        # 记录冲突结论及来源
## 相关实体            # 链接其他实体页
```

### 概念页（concept）
```
## 定义
## 应用场景
## 相关概念与实体
## 矛盾与待验证
```

### 逻辑页（thesis）
```
## 核心论点
## 支撑证据            # 链接 sources 页
## 反方观点 / 风险
## 验证条件与观察指标
## 相关实体与概念
## 矛盾与待验证
```

## 6. 链接语法

- 使用 Obsidian 风格双向链接：`[[目标]]` 或带别名 `[[目标|显示文本]]`。
- 目标为相对根目录的 `类型/标题`（不含 `.md` 扩展名），如 `[[companies/贵州茅台]]`。
- 每一个链接都应在被链接页面建立回链，保证双向可达（脚本 Lint 会检查孤立页）。
- 禁止使用裸 URL 作为实体引用；原始链接放在来源页的"原文位置"章节。

## 7. 状态与健康规则

### 矛盾处理（Ingest 或 Lint 中发现新旧结论冲突）
1. 不静默覆盖旧结论。
2. 在双方页面的"矛盾与待验证"章节互相记录对立结论，并各自标注来源。
3. 将相关页面 `status` 设为 `contradicted`。
4. 向用户列出冲突点，请其裁决；裁决后更新结论与来源，状态恢复 `active`。

### 过时处理
1. 有新来源证明旧结论失效时，将页面 `status` 设为 `outdated`。
2. 在"关键事实与数据"或"矛盾与待验证"中注明更新的来源与日期。
3. 保留旧结论供追溯，不直接删除。

### 健康检查项（由 lint_wiki.py 自动扫描 + 人工复核）
- **断链**：`[[wikilink]]` 指向不存在页面 → 修正目标或补页。
- **孤立页**：无任何入链的页面 → 补入链或归档。
- **字段缺失**：frontmatter 缺必填字段或 `sources` 为空（source 类型除外） → 补齐。
- **状态异常**：`contradicted` / `outdated` 页面 → 复核并处理。

## 8. 索引与日志格式

### index.md
按页面类型分组，每条为 `- [[类型/标题]] — 一句话摘要`。新增/修改页面后同步更新。

### log.md
每条格式：`## YYYY-MM-DD <操作类型：Ingest|Query沉淀|Lint>`，下一行写来源文件与改动页面列表。只追加，不改写历史。
