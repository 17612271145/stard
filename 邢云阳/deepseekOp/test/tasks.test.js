import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  STATUSES,
  filterTasksByStatus,
  loadTasks,
  summarizeTasks,
  validateTasks,
} from '../src/tasks.js';

const sampleTasks = [
  { title: '任务 A', status: 'todo' },
  { title: '任务 B', status: 'doing' },
  { title: '任务 C', status: 'todo' },
  { title: '任务 D', status: 'done' },
];

test('STATUSES 只包含 todo、doing、done', () => {
  assert.deepEqual(STATUSES, ['todo', 'doing', 'done']);
});

test('summarizeTasks 统计各状态数量和总数', () => {
  assert.deepEqual(summarizeTasks(sampleTasks), {
    todo: 2,
    doing: 1,
    done: 1,
    total: 4,
  });
});

test('summarizeTasks 在空数组时仍返回所有状态', () => {
  assert.deepEqual(summarizeTasks([]), {
    todo: 0,
    doing: 0,
    done: 0,
    total: 0,
  });
});

test('validateTasks 拒绝不在允许范围内的状态', () => {
  assert.throws(
    () => validateTasks([{ title: '任务', status: 'blocked' }]),
    /status 无效/,
  );
});

test('validateTasks 拒绝空标题、非数组数据和非对象任务', () => {
  assert.throws(
    () => validateTasks([{ title: '   ', status: 'todo' }]),
    /title 必须是非空字符串/,
  );
  assert.throws(() => validateTasks({}), /任务数据必须是数组/);
  assert.throws(() => validateTasks([null]), /任务必须是对象/);
});

test('filterTasksByStatus 只返回指定状态的任务', () => {
  assert.deepEqual(filterTasksByStatus(sampleTasks, 'todo'), [
    { title: '任务 A', status: 'todo' },
    { title: '任务 C', status: 'todo' },
  ]);
  assert.deepEqual(filterTasksByStatus(sampleTasks, 'doing'), [
    { title: '任务 B', status: 'doing' },
  ]);
  assert.equal(sampleTasks.length, 4);
});

test('filterTasksByStatus 在无匹配项时返回空数组', () => {
  assert.deepEqual(filterTasksByStatus([], 'done'), []);
});

test('filterTasksByStatus 拒绝无效的状态过滤值', () => {
  assert.throws(() => filterTasksByStatus(sampleTasks, 'blocked'), /无效的状态/);
});

test('loadTasks 读取并校验有效的 JSON 任务文件', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'task-lens-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const filePath = join(directory, 'tasks.json');
  await writeFile(filePath, JSON.stringify(sampleTasks), 'utf8');

  assert.deepEqual(await loadTasks(filePath), sampleTasks);
});

test('loadTasks 在文件不存在或 JSON 无效时给出明确错误', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'task-lens-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  await assert.rejects(
    loadTasks(join(directory, 'missing.json')),
    /无法读取任务文件/,
  );

  const invalidJsonPath = join(directory, 'invalid.json');
  await writeFile(invalidJsonPath, '{ invalid json', 'utf8');

  await assert.rejects(loadTasks(invalidJsonPath), /不是有效的 JSON/);
});
