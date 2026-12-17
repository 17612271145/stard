# Task Lens

Task Lens 是一个零依赖的 Node.js 命令行工具，用于统计 `data/tasks.json` 中不同状态的任务数量，或按状态筛选并列出任务。

## 环境要求

- Node.js 18 或更高版本（项目使用 ES Modules 和 Node.js 内置的 `node:test`）。
- 不需要安装任何第三方依赖。

## 安装

Task Lens 没有第三方依赖，**不需要运行 `npm install`**。获取项目文件后，进入项目根目录即可（下面的示例假设项目目录名为 `task-lens`，请按实际路径替换）：

```bash
cd task-lens
node --version
```

如果希望通过 `task-lens` 命令直接运行，可以在项目根目录执行可选的 `npm link`；不执行这一步也可以正常使用下面的所有运行方式。

## 运行

### 默认统计

```bash
npm start
```

输出各状态的任务数量以及总数：

```text
任务统计
todo: 2
doing: 1
done: 1
total: 4
```

### 仅输出统计数量

使用 `--summary-only` 只输出 `todo`、`doing`、`done` 和 `total` 的数量，不显示标题行和任务明细：

```bash
npm start -- --summary-only
```

输出：

```text
todo: 2
doing: 1
done: 1
total: 4
```

`--summary-only` 不能与 `--status` 同时使用，否则会报错并以退出码 `1` 退出。

### 按状态筛选

使用 `--status` 只显示指定状态的任务。`npm start` 后面的 `--` 用于把参数传给脚本：

```bash
npm start -- --status doing
```

输出：

```text
doing: 1
- 搭建项目骨架
```

也可以直接调用 Node.js，或使用 `--status=状态` 的写法：

```bash
node src/cli.js --status todo
node src/cli.js --status=done
```

支持的选项：

| 选项 | 说明 |
| --- | --- |
| `--status <状态>` | 只显示指定状态的任务，状态只能是 `todo`、`doing`、`done`；也支持 `--status=<状态>` |
| `--summary-only` | 只输出 `todo`、`doing`、`done` 和 `total` 的数量，不显示任务明细；不能与 `--status` 同时使用 |
| `-h`, `--help` | 显示帮助信息 |

当没有匹配的任务时，会显示该状态的数量 `0` 和“没有匹配的任务”。参数错误、状态无效、`--summary-only` 与 `--status` 同时使用或任务数据格式错误时，错误信息会输出到标准错误，退出码为 `1`。

## 数据格式

任务数据保存在 [data/tasks.json](data/tasks.json)，文件内容必须是 JSON 数组。每个任务都需要包含：

- `title`：非空字符串；
- `status`：只能是 `todo`、`doing`、`done` 之一。

示例：

```json
[
  {
    "title": "整理需求清单",
    "status": "todo"
  },
  {
    "title": "搭建项目骨架",
    "status": "doing"
  },
  {
    "title": "验证 CLI 输出",
    "status": "done"
  }
]
```

程序在读取任务时会校验数据；如果状态不在允许范围内、标题为空或 JSON 格式有误，会立即报错并退出。

## 测试

使用 Node.js 内置测试运行器，无需安装测试依赖：

```bash
npm test
```

该命令实际执行 `node --test`，会自动发现并运行 `test/` 下的测试文件：

- `test/tasks.test.js`：测试任务校验、统计、筛选、读取数据文件及错误处理。
- `test/cli.test.js`：通过子进程测试命令行默认统计、`--status` 过滤、`--summary-only`、帮助信息和错误退出码。

## 项目结构

```text
task-lens/
├── data/
│   └── tasks.json
├── src/
│   ├── cli.js
│   └── tasks.js
├── test/
│   ├── cli.test.js
│   └── tasks.test.js
├── package.json
└── README.md
```

- `src/tasks.js`：读取、校验、统计和筛选任务的核心逻辑。
- `src/cli.js`：解析命令行参数并格式化输出。
- `test/`：使用 `node:test` 和 `node:assert/strict` 编写的测试。
