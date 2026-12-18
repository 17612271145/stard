import { promises as fs } from 'node:fs';
import type { ToolDefinition } from '../agent/types';
import { resolveWithinWorkspace } from '../sandbox/command-policy';

export const readFileTool: ToolDefinition = {
  name: 'read_file',
  description: 'Read the UTF-8 contents of a file inside the workspace.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Path relative to the workspace root.' },
    },
    required: ['path'],
  },
};

export async function readFile(args: Record<string, unknown>, workspaceRoot: string): Promise<string> {
  const filePath = String(args.path ?? '');
  if (!filePath) throw new Error('path is required.');
  return await fs.readFile(resolveWithinWorkspace(workspaceRoot, filePath), 'utf-8');
}
