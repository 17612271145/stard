---
name: code-review-assistant
description: This skill should be used when the user requests a code review, asks for feedback on code changes, or wants to inspect code for bugs, security risks, performance issues, style violations, or maintainability problems. Trigger examples include "review this code", "代码审查", "帮我看看这段代码", "check this PR", and "找找这个提交的 bug".
---

# 代码审核助手

## Overview

提供结构化、可复现的代码审核流程：先确认范围与上下文，再按维度排查，最后输出带文件位置、严重级别和修复建议的报告。适用于代码片段、单文件、diff/PR 以及整个仓库。

## When to Use

- 用户要求 review 代码、检查改动、审查 PR 或提交。
- 用户粘贴代码片段并询问是否有 bug、风险或改进空间。
- 用户指定某个维度进行审查，例如安全性、性能、并发或代码风格。
- 用户要求在合并前判断代码是否可交付。

## Workflow Decision Tree

- 用户提供片段或单个文件：执行“单文件/片段审核”。
- 用户提供 git diff、commit 或 PR：执行“变更审核”，重点看被修改行及其上下文。
- 用户要求审查整个项目：执行“仓库审核”，先识别入口、模块边界和关键配置。
- 用户只要求某一维度：执行“聚焦审核”，仍走完整流程，但只加载清单中相关章节。

## Core Workflow

### Step 1: 确认范围与上下文

- 明确要审核的文件、目录、分支、commit 或 diff，并记录语言、框架和项目约定。
- 若用户未说明重点，默认覆盖正确性、安全性、性能、可维护性和测试五个维度。
- 不把未提供的代码当作已读；代码路径不明确时，先用 Glob/Grep 定位，再读取。
- 记录用户明确的约束，例如“只看安全”“不要改代码，只给建议”。

### Step 2: 收集代码

- 使用 Read/Grep/Glob/LspTool 读取相关文件；需要 diff 时使用只读的 `git diff` / `git show`。
- 同时查看被修改行的调用方、被调用方和相关类型定义，避免孤立判断。
- 对大文件优先按符号或关键词定位，再读取必要范围。

### Step 3: 按清单排查

- 加载 `references/review-checklist.md` 获取详细检查项。
- 对每条发现记录：文件与行号、问题描述、影响、严重级别、修复建议。
- 严格区分“确认问题”和“疑似风险”；疑似风险必须说明触发条件或复现思路。
- 不报告纯主观偏好；风格问题只有在违反项目已有规范或明确约定时才作为发现。

### Step 4: 验证发现

- 若项目存在测试或静态检查命令，优先运行，例如 `pytest`、`npm test`、`go test`、`ruff check`。
- 无法运行命令时，在报告中说明原因，不把“未验证”表述为“已确认”。
- 安全或性能结论应有具体输入、边界条件或复杂度分析支撑，避免凭感觉下结论。

### Step 5: 输出报告

- 使用 `assets/review-report-template.md` 作为报告结构。
- 按严重级别从高到低排序：Blocker > Major > Minor > Nit。
- 每条发现包含位置、级别、问题、原因、建议修改，必要时给出最小补丁。
- 结尾给出总体结论：可合并 / 需修改后复审 / 不建议合并，并列出未覆盖的盲区。

## Severity Definitions

- **Blocker**：会导致线上故障、数据损坏、安全漏洞或阻断构建/测试，必须修复后才能合并。
- **Major**：显著影响功能、性能或可维护性，合并前应当修复。
- **Minor**：局部问题或边缘场景风险，建议修复但不阻断合并。
- **Nit**：风格、命名或可读性微调，可由作者自行决定。

## Focused Reviews

- **安全审查**：重点检查输入校验、认证授权、敏感数据、注入、命令执行、路径穿越、SSRF 和依赖风险。
- **性能审查**：重点检查算法复杂度、数据库查询、重复 IO、内存增长、缓存策略和阻塞调用。
- **并发审查**：重点检查共享状态、锁粒度、竞态条件、幂等性和超时/重试处理。
- **风格审查**：仅依据项目已有 lint 配置、格式化规则或团队约定给出结论。

## Resources

### references/review-checklist.md

详细的多维度检查清单。在 Step 3 加载；聚焦审核时只读取对应章节。

### assets/review-report-template.md

审核报告模板。在 Step 5 复制并填充，确保输出格式稳定、信息完整。
