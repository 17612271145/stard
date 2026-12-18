import type { AgentEvent, Message, ToolResult } from './types';
import type { Session } from '../state/session';
import type { ToolRegistry } from '../tools';
import { chat, type ModelConfig } from '../model/client';

export interface LoopOptions {
  session: Session;
  tools: ToolRegistry;
  config: ModelConfig;
  maxIterations?: number;
  onEvent?: (event: AgentEvent) => void;
}

export async function runAgentLoop({
  session,
  tools,
  config,
  maxIterations = 30,
  onEvent,
}: LoopOptions): Promise<string> {
  let lastCallSignature = '';
  let repeatCount = 0;

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const assistantMessage: Message = await chat(session.messages, tools.definitions, config);
    session.add(assistantMessage);

    if (!assistantMessage.tool_calls?.length) {
      return assistantMessage.content;
    }

    for (const call of assistantMessage.tool_calls) {
      const signature = `${call.name}:${JSON.stringify(call.arguments)}`;
      repeatCount = signature === lastCallSignature ? repeatCount + 1 : 1;
      lastCallSignature = signature;
      if (repeatCount >= 3) {
        return `检测到同一工具调用连续重复 ${repeatCount} 次（${call.name}），已停止以避免死循环。工作区改动已保留，请告诉我下一步或换一种做法。`;
      }

      onEvent?.({ type: 'tool_call', id: call.id, name: call.name, args: call.arguments });
      let result: ToolResult;
      try {
        result = { tool_call_id: call.id, content: await tools.execute(call) };
      } catch (error) {
        result = {
          tool_call_id: call.id,
          content: `Error: ${error instanceof Error ? error.message : String(error)}`,
          isError: true,
        };
      }
      onEvent?.({
        type: 'tool_result',
        id: call.id,
        name: call.name,
        content: result.content,
        isError: result.isError ?? false,
      });
      session.add({ role: 'tool', content: result.content, tool_call_id: result.tool_call_id });
    }
  }

  return `已连续执行 ${maxIterations} 轮工具调用，为避免无休止循环先停在这里。工作区的改动已保留，你可以继续发指令，我会从当前状态接着做。`;
}
