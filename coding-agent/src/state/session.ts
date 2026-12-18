import { resolve } from 'node:path';
import type { Message } from '../agent/types';

export class Session {
  readonly workspaceRoot: string;
  readonly messages: Message[] = [];

  constructor(workspaceRoot: string, systemPrompt: string) {
    this.workspaceRoot = resolve(workspaceRoot);
    this.messages.push({ role: 'system', content: systemPrompt });
  }

  add(message: Message): void {
    this.messages.push(message);
  }
}
