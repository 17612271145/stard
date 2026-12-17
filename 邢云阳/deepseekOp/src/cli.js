#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { STATUSES, filterTasksByStatus, loadTasks, summarizeTasks } from './tasks.js';

const DEFAULT_TASKS_PATH = fileURLToPath(new URL('../data/tasks.json', import.meta.url));

const USAGE = `用法：task-lens [选项]

选项：
  --status <状态>   只显示指定状态的任务（todo、doing、done）
  --summary-only    只输出 todo、doing、done 和 total 的数量，不显示任务明细
  -h, --help        显示此帮助信息

示例：
  npm start
  npm start -- --status doing
  npm start -- --summary-only
  node src/cli.js --status=done
`;

function parseArgs(argv) {
  let status = null;
  let help = false;
  let summaryOnly = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--summary-only') {
      summaryOnly = true;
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
    return { help: true, status: null, summaryOnly: false };
  }

  if (summaryOnly && status !== null) {
    throw new Error('--summary-only 不能与 --status 同时使用；--summary-only 只输出各状态的任务数量。');
  }

  if (status !== null && !STATUSES.includes(status)) {
    throw new Error(`无效的状态 "${status}"；可选值：${STATUSES.join('、')}。`);
  }

  return { help, status, summaryOnly };
}

function formatCounts(summary) {
  return [
    ...STATUSES.map((status) => `${status}: ${summary[status]}`),
    `total: ${summary.total}`,
  ].join('\n');
}

function formatSummary(summary) {
  return `任务统计\n${formatCounts(summary)}\n`;
}

function formatSummaryOnly(summary) {
  return `${formatCounts(summary)}\n`;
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
  const { help, status, summaryOnly } = parseArgs(argv);

  if (help) {
    process.stdout.write(USAGE);
    return 0;
  }

  const tasks = await loadTasks(DEFAULT_TASKS_PATH);

  if (summaryOnly) {
    process.stdout.write(formatSummaryOnly(summarizeTasks(tasks)));
  } else if (status !== null) {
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
