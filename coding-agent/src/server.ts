import 'dotenv/config';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { AgentEvent } from './agent/types';
import { runAgentLoop } from './agent/loop';
import { SYSTEM_PROMPT } from './agent/prompt';
import { loadModelConfig } from './model/client';
import { resolveWithinWorkspace } from './sandbox/command-policy';
import { Session } from './state/session';
import { createToolRegistry } from './tools';
import { readFile } from './tools/read-file';

type TimelineEntry =
  | { type: 'user'; content: string; at: number }
  | { type: 'tools'; events: AgentEvent[]; at: number }
  | { type: 'assistant'; content: string; at: number }
  | { type: 'error'; content: string; at: number };

interface SessionRecord {
  id: string;
  session: Session;
  timeline: TimelineEntry[];
  busy: boolean;
  createdAt: number;
}

const config = loadModelConfig();
const workspaceRoot = path.resolve(process.env.AGENT_WORKSPACE ?? './workspace');
const maxIterations = Number(process.env.MAX_ITERATIONS ?? 30);
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
const publicDir = path.resolve(process.cwd(), 'public');

const sessions = new Map<string, SessionRecord>();
let sessionCounter = 0;

function createSession(): SessionRecord {
  const id = `s-${Date.now().toString(36)}-${(sessionCounter++).toString(36)}`;
  const record: SessionRecord = {
    id,
    session: new Session(workspaceRoot, SYSTEM_PROMPT),
    timeline: [],
    busy: false,
    createdAt: Date.now(),
  };
  sessions.set(id, record);
  return record;
}

createSession();

const staticFiles: Record<string, { file: string; type: string }> = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
};

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendError(res: ServerResponse, status: number, message: string): void {
  sendJson(res, status, { error: message });
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 1024 * 1024) throw new Error('请求体过大');
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf-8');
  const parsed: unknown = raw ? JSON.parse(raw) : {};
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('请求体必须是 JSON 对象');
  }
  return parsed as Record<string, unknown>;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);

  try {
    const staticFile = staticFiles[url.pathname];
    if (req.method === 'GET' && staticFile) {
      const content = await fs.readFile(path.join(publicDir, staticFile.file));
      res.writeHead(200, { 'Content-Type': staticFile.type });
      res.end(content);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/config') {
      sendJson(res, 200, {
        model: config.model,
        baseUrl: config.baseUrl,
        workspace: path.relative(process.cwd(), workspaceRoot) || '.',
        maxIterations,
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/sessions') {
      sendJson(
        res,
        200,
        Array.from(sessions.values()).map((record) => ({
          id: record.id,
          createdAt: record.createdAt,
          entries: record.timeline.length,
        })),
      );
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/sessions') {
      sendJson(res, 201, { id: createSession().id });
      return;
    }

    if (url.pathname.startsWith('/api/sessions/')) {
      const id = url.pathname.slice('/api/sessions/'.length);
      const record = sessions.get(id);
      if (!record) {
        sendError(res, 404, '会话不存在');
        return;
      }
      if (req.method === 'GET') {
        sendJson(res, 200, { id: record.id, timeline: record.timeline });
        return;
      }
      if (req.method === 'DELETE') {
        sessions.delete(id);
        if (sessions.size === 0) createSession();
        res.writeHead(204);
        res.end();
        return;
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/chat') {
      const body = await readJson(req);
      const message = String(body.message ?? '').trim();
      if (!message) {
        sendError(res, 400, '消息不能为空');
        return;
      }

      const requestedId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const fallback = sessions.values().next().value as SessionRecord | undefined;
      const record = sessions.get(requestedId) ?? fallback;
      if (!record) {
        sendError(res, 404, '会话不存在');
        return;
      }
      if (record.busy) {
        sendError(res, 409, '该会话正在处理上一条消息');
        return;
      }

      record.busy = true;
      record.timeline.push({ type: 'user', content: message, at: Date.now() });
      record.session.add({ role: 'user', content: message });
      const events: AgentEvent[] = [];

      try {
        const answer = await runAgentLoop({
          session: record.session,
          tools: createToolRegistry(workspaceRoot),
          config,
          maxIterations,
          onEvent: (event) => events.push(event),
        });
        if (events.length) {
          record.timeline.push({ type: 'tools', events, at: Date.now() });
        }
        record.timeline.push({ type: 'assistant', content: answer, at: Date.now() });
        sendJson(res, 200, { sessionId: record.id, answer, events });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (events.length) {
          record.timeline.push({ type: 'tools', events, at: Date.now() });
        }
        record.timeline.push({ type: 'error', content: `请求失败：${errorMessage}`, at: Date.now() });
        sendError(res, 500, errorMessage);
      } finally {
        record.busy = false;
      }
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/files') {
      const dir = url.searchParams.get('path') ?? '.';
      const entries = await fs.readdir(resolveWithinWorkspace(workspaceRoot, dir), {
        withFileTypes: true,
      });
      const items = entries
        .filter((entry) => !entry.name.startsWith('.'))
        .map((entry) => ({ name: entry.name, isDir: entry.isDirectory() }))
        .sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
      sendJson(res, 200, { path: dir, entries: items });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/file') {
      const filePath = url.searchParams.get('path') ?? '';
      if (!filePath) {
        sendError(res, 400, '缺少 path 参数');
        return;
      }
      const content = await readFile({ path: filePath }, workspaceRoot);
      sendJson(res, 200, { path: filePath, content });
      return;
    }

    sendError(res, 404, 'Not found');
  } catch (error) {
    if (!res.headersSent) {
      sendError(res, 500, error instanceof Error ? error.message : String(error));
    }
  }
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`端口 ${port} 已被占用。请关闭占用该端口的程序，或在 .env 中设置 PORT=3001 后重试。`);
  } else {
    console.error(`服务启动失败：${error.message}`);
  }
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`Coding Agent 控制台已启动: http://${host}:${port}`);
  console.log(`工作区: ${workspaceRoot}`);
});
