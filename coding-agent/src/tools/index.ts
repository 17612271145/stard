import type { ToolCall, ToolDefinition } from '../agent/types';
import { defaultPolicy, type CommandPolicy } from '../sandbox/command-policy';
import { readFile, readFileTool } from './read-file';
import { writeFile, writeFileTool } from './write-file';
import { listFiles, listFilesTool } from './list-files';
import { runCommand, runCommandTool } from './run-command';

export interface ToolRegistry {
  definitions: ToolDefinition[];
  execute: (call: ToolCall) => Promise<string>;
}

export function createToolRegistry(
  workspaceRoot: string,
  policy: CommandPolicy = defaultPolicy(workspaceRoot),
): ToolRegistry {
  const handlers: Record<string, (args: Record<string, unknown>) => Promise<string>> = {
    [readFileTool.name]: (args) => readFile(args, workspaceRoot),
    [writeFileTool.name]: (args) => writeFile(args, workspaceRoot),
    [listFilesTool.name]: (args) => listFiles(args, workspaceRoot),
    [runCommandTool.name]: (args) => runCommand(args, policy),
  };

  return {
    definitions: [readFileTool, writeFileTool, listFilesTool, runCommandTool],
    async execute(call) {
      const handler = handlers[call.name];
      if (!handler) throw new Error(`Unknown tool: ${call.name}`);
      return await handler(call.arguments);
    },
  };
}
