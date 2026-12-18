import path from 'node:path';

export interface CommandPolicy {
  workspaceRoot: string;
  allowedCommands: string[];
  blockedCommands: string[];
}

export function defaultPolicy(workspaceRoot: string): CommandPolicy {
  return {
    workspaceRoot,
    allowedCommands: [],
    blockedCommands: [
      'rm', 'rmdir', 'del', 'format', 'mkfs', 'dd',
      'shutdown', 'reboot', 'sudo', 'su', 'chmod', 'chown',
    ],
  };
}

export function resolveWithinWorkspace(workspaceRoot: string, filePath: string): string {
  const root = path.resolve(workspaceRoot);
  const target = path.resolve(root, filePath);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw new Error(`Path "${filePath}" is outside the workspace.`);
  }
  return target;
}

export function checkCommand(command: string, policy: CommandPolicy): void {
  const base = command.trim().split(/\s+/)[0]?.split(/[\\/]/).pop() ?? '';
  if (policy.blockedCommands.includes(base)) {
    throw new Error(`Command "${base}" is blocked by the sandbox policy.`);
  }
  if (policy.allowedCommands.length && !policy.allowedCommands.includes(base)) {
    throw new Error(`Command "${base}" is not in the allowlist.`);
  }
}
