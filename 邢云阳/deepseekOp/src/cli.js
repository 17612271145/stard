#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { STATUSES, filterTasksByStatus, loadTasks, summarizeTasks } from './tasks.js';

const DEFAULT_TASKS_PATH = fileURLToPath(new URL('../data/tasks.json', import.meta.url));

const USAGE = `用法：task-lens [选项]

选项：
  --status <状态>   只显示指定状态的任务（todo、doing、done）
  -h, --help        显示此帮助信息

示例：
  npm start
  npm start -- --status doing
  node src/cli.js --status=done
`;

function parseArgs(argv) {
  let status = null;
  let help = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--status') {
      const value = argv[index + 1];

      if (value === undefined || value.startsWith('-')) {
        throw new Error(`--status 缺少状态值；可选值：${STATUSES.join('、')}。`);
      }

      status = value;
      index += 1;
    } else if (arg.startsWith('--status=')) {
      status = arg.slice('--status='.length);

      if (status === '') {
        throw new Error(`--status 缺少状态值；可选值：${STATUSES.join('、')}。`);
      }
    } else {
      throw new Error(`未知参数：${arg}。使用 --help 查看用法。`);
    }
  }

  if (help) {
    return { help: true, status: null };
  }

  if (status !== null && !STATUSES.includes(status)) {
    throw new Error(`无效的状态 "${status}"；可选值：${STATUSES.join('、')}。`);
  }

  return { help, status };
}

function formatSummary(summary) {
  return [
    '任务统计',
    ...STATUSES.map((status) => `${status}: ${summary[status]}`),
    `total: ${summary.total}`,
    '',
  ].join('\n');
}

function formatTaskList(tasks, status) {
  const lines = [`${status}: ${tasks.length}`];

  if (tasks.length === 0) {
    lines.push('（没有匹配的任务）');
  } else {
    lines.push(...tasks.map((task) => `- ${task.title}`));
  }

  lines.push('');
  return lines.join('\n');
}

async function main(argv) {
  const { help, status } = parseArgs(argv);

  if (help) {
    process.stdout.write(USAGE);
    return 0;
  }

  const tasks = await loadTasks(DEFAULT_TASKS_PATH);

  if (status !== null) {
    const filtered = filterTasksByStatus(tasks, status);
    process.stdout.write(formatTaskList(filtered, status));
  } else {
    process.stdout.write(formatSummary(summarizeTasks(tasks)));
  }

  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`错误：${error.message}\n`);
  process.exitCode = 1;
}
