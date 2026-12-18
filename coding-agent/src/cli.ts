import 'dotenv/config';
import { resolve } from 'node:path';
import { runAgentLoop } from './agent/loop';
import { SYSTEM_PROMPT } from './agent/prompt';
import { loadModelConfig } from './model/client';
import { Session } from './state/session';
import { createToolRegistry } from './tools';

async function main(): Promise<void> {
  const instruction = process.argv.slice(2).join(' ').trim();
  if (!instruction) {
    console.error('Usage: npm run dev -- "<your instruction>"');
    process.exit(1);
  }

  const workspaceRoot = resolve(process.env.AGENT_WORKSPACE ?? './workspace');
  const maxIterations = Number(process.env.MAX_ITERATIONS ?? 30);

  const session = new Session(workspaceRoot, SYSTEM_PROMPT);
  session.add({ role: 'user', content: instruction });

  const answer = await runAgentLoop({
    session,
    tools: createToolRegistry(workspaceRoot),
    config: loadModelConfig(),
    maxIterations,
  });

  console.log(answer);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
