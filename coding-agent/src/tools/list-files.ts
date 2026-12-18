import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ToolDefinition } from '../agent/types';
import { resolveWithinWorkspace } from '../sandbox/command-policy';

export const listFilesTool: ToolDefinition = {
  name: 'list_files',
  description: 'List files and directories under a path inside the workspace.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Directory relative to the workspace root (default ".").' },
      recursive: { type: 'boolean', description: 'Whether to list subdirectories recursively.' },
    },
    required: [],
  },
};

async function walk(target: string, prefix: string, recursive: boolean): Promise<string[]> {
  const entries = await fs.readdir(target, { withFileTypes: true });
  const lines: string[] = [];

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    lines.push(entry.isDirectory() ? `${relative}/` : relative);
    if (recursive && entry.isDirectory()) {
      lines.push(...(await walk(path.join(target, entry.name), relative, true)));
    }
  }
  return lines;
}

export async function listFiles(args: Record<string, unknown>, workspaceRoot: string): Promise<string> {
  const dir = String(args.path ?? '.');
  const recursive = args.recursive === true;

  const target = resolveWithinWorkspace(workspaceRoot, dir);
  const lines = await walk(target, '', recursive).catch(() => {
    throw new Error(`Not a readable directory: ${dir}`);
  });
  return lines.length ? lines.join('\n') : '(empty directory)';
}
