import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ToolDefinition } from '../agent/types';
import { resolveWithinWorkspace } from '../sandbox/command-policy';

export const writeFileTool: ToolDefinition = {
  name: 'write_file',
  description: 'Create or overwrite a file inside the workspace, creating parent directories.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Path relative to the workspace root.' },
      content: { type: 'string', description: 'Full UTF-8 content to write.' },
    },
    required: ['path', 'content'],
  },
};

export async function writeFile(args: Record<string, unknown>, workspaceRoot: string): Promise<string> {
  const filePath = String(args.path ?? '');
  const content = String(args.content ?? '');
  if (!filePath) throw new Error('path is required.');

  const target = resolveWithinWorkspace(workspaceRoot, filePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf-8');
  return `Wrote ${content.length} characters to ${filePath}.`;
}
