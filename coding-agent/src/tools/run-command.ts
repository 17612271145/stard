import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { ToolDefinition } from '../agent/types';
import { checkCommand, type CommandPolicy } from '../sandbox/command-policy';

const execAsync = promisify(exec);

export const runCommandTool: ToolDefinition = {
  name: 'run_command',
  description: 'Run a shell command with the workspace as the working directory.',
  parameters: {
    type: 'object',
    properties: {
      command: { type: 'string', description: 'The shell command to execute.' },
    },
    required: ['command'],
  },
};

export async function runCommand(args: Record<string, unknown>, policy: CommandPolicy): Promise<string> {
  const command = String(args.command ?? '').trim();
  if (!command) throw new Error('command is required.');
  checkCommand(command, policy);

  const { stdout, stderr } = await execAsync(command, {
    cwd: policy.workspaceRoot,
    timeout: 30_000,
    maxBuffer: 1024 * 1024,
    env: { ...process.env, CI: '1', npm_config_yes: 'true' },
  });
  return [stdout, stderr].filter(Boolean).join('\n').trim() || '(no output)';
}
