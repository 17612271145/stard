import type { Message, ToolDefinition } from '../agent/types';

export interface ModelConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export function loadModelConfig(): ModelConfig {
  const baseUrl = process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com';
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL ?? 'deepseek-flash';

  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY is not set. Copy .env.example to .env and fill it in.');
  }

  return { baseUrl: baseUrl.replace(/\/$/, ''), apiKey, model };
}

interface ApiResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: { name: string; arguments: string };
      }>;
    };
    finish_reason?: string;
  }>;
  error?: { message?: string };
}

export async function chat(
  messages: Message[],
  tools: ToolDefinition[],
  config: ModelConfig,
): Promise<Message> {
  const apiMessages = messages.map((message) =>
    message.tool_calls?.length
      ? {
          ...message,
          tool_calls: message.tool_calls.map((call) => ({
            id: call.id,
            type: 'function' as const,
            function: {
              name: call.name,
              arguments: JSON.stringify(call.arguments),
            },
          })),
        }
      : message,
  );

  const body = {
    model: config.model,
    messages: apiMessages,
    ...(tools.length
      ? {
          tools: tools.map((tool) => ({ type: 'function', function: tool })),
          tool_choice: 'auto',
        }
      : {}),
  };

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  const data = (await response.json()) as ApiResponse;
  if (!response.ok) {
    throw new Error(`Model API error (${response.status}): ${data.error?.message ?? 'unknown error'}`);
  }

  const raw = data.choices?.[0]?.message;
  if (!raw) {
    throw new Error('Model API returned no message.');
  }

  const toolCalls = raw.tool_calls?.map((call) => {
    let args: Record<string, unknown>;
    try {
      args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
    } catch {
      throw new Error(`Model returned invalid arguments for tool "${call.function.name}".`);
    }
    return {
      id: call.id,
      type: 'function' as const,
      name: call.function.name,
      arguments: args,
    };
  });

  return {
    role: 'assistant',
    content: raw.content ?? '',
    ...(toolCalls?.length ? { tool_calls: toolCalls } : {}),
  };
}
