import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cliPath = fileURLToPath(new URL('../src/cli.js', import.meta.url));

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    encoding: 'utf8',
  });
}

test('默认输出各状态数量和总数', () => {
  const result = runCli([]);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(
    result.stdout,
    '任务统计\ntodo: 2\ndoing: 1\ndone: 1\ntotal: 4\n',
  );
});

test('--status 只显示指定状态的任务', () => {
  const doing = runCli(['--status', 'doing']);

  assert.equal(doing.status, 0, doing.stderr);
  assert.equal(doing.stderr, '');
  assert.equal(doing.stdout, 'doing: 1\n- 搭建项目骨架\n');
  assert.doesNotMatch(doing.stdout, /整理需求清单|验证 CLI 输出/);

  const done = runCli(['--status=done']);

  assert.equal(done.status, 0, done.stderr);
  assert.equal(done.stderr, '');
  assert.equal(done.stdout, 'done: 1\n- 验证 CLI 输出\n');
});

test('--summary-only 只输出各状态数量和总数', () => {
  const result = runCli(['--summary-only']);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(
    result.stdout,
    'todo: 2\ndoing: 1\ndone: 1\ntotal: 4\n',
  );
  assert.doesNotMatch(
    result.stdout,
    /任务统计|整理需求清单|搭建项目骨架|编写项目文档|验证 CLI 输出/,
  );
});

test('--summary-only 与 --status 同时使用时以退出码 1 失败', () => {
  const statusFirst = runCli(['--status', 'doing', '--summary-only']);

  assert.equal(statusFirst.status, 1);
  assert.equal(statusFirst.stdout, '');
  assert.match(statusFirst.stderr, /--summary-only 不能与 --status 同时使用/);

  const summaryFirst = runCli(['--summary-only', '--status=done']);

  assert.equal(summaryFirst.status, 1);
  assert.equal(summaryFirst.stdout, '');
  assert.match(summaryFirst.stderr, /--summary-only 不能与 --status 同时使用/);
});

test('无效的 --status 以退出码 1 失败', () => {
  const result = runCli(['--status', 'blocked']);

  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /无效的状态 "blocked"/);
  assert.match(result.stderr, /todo、doing、done/);
});

test('缺少参数值或使用未知参数时以退出码 1 失败', () => {
  const missingValue = runCli(['--status']);

  assert.equal(missingValue.status, 1);
  assert.equal(missingValue.stdout, '');
  assert.match(missingValue.stderr, /缺少状态值/);

  const emptyValue = runCli(['--status=']);

  assert.equal(emptyValue.status, 1);
  assert.match(emptyValue.stderr, /缺少状态值/);

  const unknown = runCli(['--unknown']);

  assert.equal(unknown.status, 1);
  assert.equal(unknown.stdout, '');
  assert.match(unknown.stderr, /未知参数：--unknown/);
});

test('--help 输出用法并以退出码 0 结束', () => {
  const result = runCli(['--help']);

  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /用法：task-lens \[选项\]/);
  assert.match(result.stdout, /--status <状态>/);
  assert.match(result.stdout, /--summary-only/);
});
