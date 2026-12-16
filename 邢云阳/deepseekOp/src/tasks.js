import { readFile } from 'node:fs/promises';

export const STATUSES = Object.freeze(['todo', 'doing', 'done']);

/**
 * 校验任务数组的结构和状态值，返回原数组。
 */
export function validateTasks(tasks) {
  if (!Array.isArray(tasks)) {
    throw new TypeError('任务数据必须是数组。');
  }

  for (const [index, task] of tasks.entries()) {
    const position = index + 1;
    const allowedStatuses = STATUSES.join('、');

    if (task === null || typeof task !== 'object' || Array.isArray(task)) {
      throw new TypeError(`第 ${position} 个任务必须是对象。`);
    }

    if (typeof task.title !== 'string' || task.title.trim() === '') {
      throw new TypeError(`第 ${position} 个任务的 title 必须是非空字符串。`);
    }

    if (!STATUSES.includes(task.status)) {
      throw new TypeError(
        `第 ${position} 个任务的 status 无效：${JSON.stringify(task.status)}；只允许 ${allowedStatuses}。`,
      );
    }
  }

  return tasks;
}

/**
 * 读取 JSON 任务文件，并校验其内容。
 */
export async function loadTasks(filePath) {
  let content;

  try {
    content = await readFile(filePath, 'utf8');
  } catch (error) {
    throw new Error(`无法读取任务文件：${filePath}`, { cause: error });
  }

  let data;

  try {
    data = JSON.parse(content);
  } catch (error) {
    throw new Error(`任务文件不是有效的 JSON：${filePath}`, { cause: error });
  }

  return validateTasks(data);
}

/**
 * 统计每种状态的任务数量以及任务总数。
 */
export function summarizeTasks(tasks) {
  validateTasks(tasks);

  const summary = {
    todo: 0,
    doing: 0,
    done: 0,
    total: tasks.length,
  };

  for (const task of tasks) {
    summary[task.status] += 1;
  }

  return summary;
}

/**
 * 返回指定状态的任务，不修改原数组。
 */
export function filterTasksByStatus(tasks, status) {
  validateTasks(tasks);

  if (!STATUSES.includes(status)) {
    throw new TypeError(
      `无效的状态：${JSON.stringify(status)}；只允许 ${STATUSES.join('、')}。`,
    );
  }

  return tasks.filter((task) => task.status === status);
}
