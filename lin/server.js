import * as dotenv from 'dotenv'
import express from 'express';
import { Ling } from "@bearbobo/ling";
import { pipeline } from 'node:stream/promises';
import { randomUUID } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { WebSocket, WebSocketServer } from 'ws';
dotenv.config({
    path: ['.env.local', '.env']
})
const apiKey = process.env.VITE_API_KEY;
const endpoint = process.env.VITE_END_POINT;
const asrApiKey = process.env.VOLC_ASR_API_KEY || apiKey;
const asrResourceId = process.env.VOLC_ASR_RESOURCE_ID || 'volc.seedasr.sauc.duration';
const asrEndpoint = process.env.VOLC_ASR_ENDPOINT || 'wss://openspeech.bytedance.com/api/v3/sauc/bigmodel_async';
const app = express();
const port = 3000;
const AUDIO_MODEL = 'doubao-seed-audio-1-5-261128';
app.use(express.json());
const outlinePrompt = `
根据用户要求，生成科普文章大纲。
输出以下JSON格式内容：
{
    "title": "文章标题",
    "outline": [
        {
            "section": 1,
            "title": "章节标题",
            "subtopics": "子主题1\n子主题2\n子主题3",
            "overview": "章节概述"
        },
        {
            "section": 2,
            "title": "章节标题",
            "subtopics": "子主题1\n子主题2\n子主题3",
            "overview": "章节概述"
        },
        {
            "section": 3,
            "title": "章节标题",
            "subtopics": "子主题1\n子主题2\n子主题3",
            "overview": "章节概述"
        },
        {
            "section": 4,
            "title": "总结",
            "subtopics": "子主题1\n子主题2",
            "overview": "章节概述"
        },
    ]
}
`;

const contentPrompt = `
根据用户发送的文章标题和概述，撰写详细文章内容。
要求： 
文章的读者是6-8岁的儿童。
文章的风格要符合儿童的阅读习惯，避免使用过于复杂的句子结构和词汇。
文章的内容要围绕用户发送的文章标题和概述进行，不要偏离主题。
限制篇幅，不要超过3个自然段落，纯文本输出，不要加任何Markdown标签。
`;

// SSE 端点
app.get('/stream', async (req, res) => {
    const question = req.query.question;
    const config = {
        model_name: 'kimi-k3-1-pro-261024',
        api_key: apiKey,
        endpoint: endpoint,
        sse: true,
    };
    // ------- The work flow start --------
    const ling = new Ling(config, { temperature: 1, top_p: 0.95 });
    let failed = false;
    const fail = (error) => {
        if (failed || res.writableEnded) return;
        failed = true;
        const message = error?.message || String(error);
        console.error('生成失败:', message);
        if (!res.headersSent) {
            res.writeHead(200, {
                'Content-Type': "text/event-stream",
                'Cache-Control': "no-cache",
                'Connection': "keep-alive"
            });
        }
        res.write(`event: error\ndata: ${JSON.stringify({ message })}\n\n`);
        res.end();
    };
    ling.on('error', fail);

    const outlineBot = ling.createBot();
    outlineBot.addPrompt(outlinePrompt);
    outlineBot.chat(question).catch(fail);
    outlineBot.on('object-response', ({ uri, delta }) => {
        const matches = uri.match(/outline\/(\d+)/);
        if (matches) {
            const section = matches[1];
            console.log(uri, delta);
            const contentBot = ling.createBot(`content/${section}`, {}, {
                response_format: { type: "text" },
            });
            contentBot.addPrompt(contentPrompt);
            contentBot.chat(`
# 主题
${delta.title}
## 子主题
${delta.subtopics}
## 摘要
${delta.overview}
            `).catch(fail);
        }
    });
    ling.close();
    // setting below headers for Streaming the data
    if (!res.headersSent) {
        res.writeHead(200, {
            'Content-Type': "text/event-stream",
            'Cache-Control': "no-cache",
            'Connection': "keep-alive"
        });
    }
    pipeline(ling.stream, res).catch(fail);
});
const buildAudioText = ({ text, title, outline = [], content = [] }) => {
    const intro = '请用清晰自然的普通话女声，以亲切的科普播音员风格朗读下面的文章。语速适中，不要添加背景音乐，不要改变原文内容。';
    if (typeof text === 'string' && text.trim()) {
        return `${intro}\n${text}`.slice(0, 9500);
    }
    const parts = [
        intro,
        `文章标题：${title || ''}`,
    ];
    outline.forEach((item, i) => {
        if (!item) return;
        if (item.title) parts.push(`第${i + 1}节：${item.title}`);
        if (item.overview) parts.push(`概述：${item.overview}`);
        if (item.subtopics) parts.push(`要点：${String(item.subtopics).replace(/\n/g, '、')}`);
        if (content[i]) parts.push(`正文：${content[i]}`);
    });
    return parts.join('\n').slice(0, 9500);
};

// Doubao-Seed-Audio-1.5 文生音频
app.post('/audio', async (req, res) => {
    try {
        const text = buildAudioText(req.body || {});
        if (!text.trim()) {
            return res.status(400).json({ error: '没有可朗读的内容' });
        }
        const response = await fetch(`${endpoint.replace(/\/$/, '')}/contents/generations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: AUDIO_MODEL,
                content: [{ type: 'text', text }],
                output_format: 'mp3',
                audio_config: {
                    sample_rate: 24000,
                    speech_rate: 0,
                    loudness_rate: 0,
                    pitch_rate: 0,
                },
                watermark: false,
            }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const message = data.error?.message || data.message || `音频生成失败 (${response.status})`;
            console.error('音频生成失败:', message);
            return res.status(response.status).json({ error: message });
        }
        const url = data.content?.audios?.[0]?.url;
        if (!url) {
            return res.status(502).json({ error: '音频生成结果中没有音频地址' });
        }
        res.json({
            url,
            durationMs: data.usage?.final_duration_ms || data.usage?.duration_ms || 0,
        });
    } catch (error) {
        console.error('音频生成异常:', error);
        res.status(500).json({ error: error?.message || '音频生成异常' });
    }
});

const buildFrame = ({ type, flags = 0, serialization = 0, compression = 0, sequence = 0, payload = Buffer.alloc(0) }) => {
    const header = Buffer.from([
        0x11,
        ((type & 0x0f) << 4) | (flags & 0x0f),
        ((serialization & 0x0f) << 4) | (compression & 0x0f),
        0x00,
    ]);
    const parts = [header];
    if (flags & 0x01) {
        const seq = Buffer.alloc(4);
        seq.writeInt32BE(sequence, 0);
        parts.push(seq);
    }
    const body = compression ? gzipSync(payload) : payload;
    const size = Buffer.alloc(4);
    size.writeUInt32BE(body.length, 0);
    parts.push(size, body);
    return Buffer.concat(parts);
};

const parseFrame = (data) => {
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
    if (buffer.length < 8) return null;
    const type = buffer[1] >> 4;
    const flags = buffer[1] & 0x0f;
    const serialization = buffer[2] >> 4;
    const compression = buffer[2] & 0x0f;
    let offset = 4;
    if (flags & 0x01) offset += 4;
    if (flags & 0x04) offset += 4;
    if (buffer.length < offset + 4) return null;
    if (type === 15) {
        if (buffer.length < offset + 8) return null;
        const code = buffer.readUInt32BE(offset);
        offset += 4;
        const size = buffer.readUInt32BE(offset);
        offset += 4;
        return {
            type,
            flags,
            serialization,
            compression,
            code,
            payload: buffer.subarray(offset, offset + size),
        };
    }
    const size = buffer.readUInt32BE(offset);
    offset += 4;
    return {
        type,
        flags,
        serialization,
        compression,
        payload: buffer.subarray(offset, offset + size),
    };
};

const decodeFramePayload = (frame) => {
    let payload = frame.payload;
    if (frame.compression === 1) payload = gunzipSync(payload);
    if (frame.type === 15) {
        const text = payload.toString('utf8');
        try {
            return JSON.parse(text);
        } catch {
            return { message: text };
        }
    }
    if (frame.serialization === 1) return JSON.parse(payload.toString('utf8'));
    return payload;
};

const wss = new WebSocketServer({ noServer: true });

wss.on('connection', (client) => {
    const sendJson = (message) => {
        if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(message));
    };

    if (!asrApiKey) {
        sendJson({ type: 'error', message: '未配置火山语音识别 API Key' });
        client.close();
        return;
    }

    const requestId = randomUUID();
    const upstream = new WebSocket(asrEndpoint, {
        headers: {
            'X-Api-Key': asrApiKey,
            'X-Api-Resource-Id': asrResourceId,
            'X-Api-Request-Id': requestId,
            'X-Api-Sequence': '-1',
        },
    });

    let sequence = 0;
    let pending = null;
    let closed = false;
    let finished = false;
    let finalText = '';

    const closeAll = () => {
        if (closed) return;
        closed = true;
        if (upstream.readyState === WebSocket.OPEN) upstream.close();
        if (client.readyState === WebSocket.OPEN) client.close();
    };

    upstream.on('open', () => {
        sequence = 1;
        const config = {
            user: { uid: requestId },
            audio: {
                format: 'pcm',
                codec: 'raw',
                rate: 16000,
                bits: 16,
                channel: 1,
            },
            request: {
                model_name: 'bigmodel',
                enable_itn: true,
                enable_punc: true,
                enable_ddc: false,
                show_utterances: true,
                enable_nonstream: false,
                result_type: 'full',
            },
        };
        upstream.send(buildFrame({
            type: 1,
            flags: 1,
            serialization: 1,
            compression: 1,
            sequence,
            payload: Buffer.from(JSON.stringify(config)),
        }));
        sendJson({ type: 'started' });
    });

    upstream.on('message', (data, isBinary) => {
        if (!isBinary || closed) return;
        const frame = parseFrame(data);
        if (!frame) return;
        try {
            if (frame.type === 15) {
                const decoded = decodeFramePayload(frame);
                const message = decoded?.message || JSON.stringify(decoded);
                console.error('ASR 错误:', frame.code, message);
                sendJson({ type: 'error', code: frame.code, message });
                closeAll();
                return;
            }
            if (frame.type === 9) {
                const decoded = decodeFramePayload(frame);
                const text = decoded?.result?.text || '';
                if (text && text !== finalText) {
                    finalText = text;
                    sendJson({ type: 'partial', text });
                }
                if (frame.flags & 0x02) {
                    sendJson({ type: 'completed', text: finalText });
                    closeAll();
                }
            }
        } catch (error) {
            console.error('ASR 响应解析失败:', error);
            sendJson({ type: 'error', message: '语音识别结果解析失败' });
            closeAll();
        }
    });

    upstream.on('error', (error) => {
        if (closed) return;
        sendJson({ type: 'error', message: error.message || '语音识别连接失败' });
        closeAll();
    });

    upstream.on('close', () => {
        if (closed) return;
        sendJson({ type: 'error', message: '语音识别连接已关闭' });
        closeAll();
    });

    client.on('message', (data, isBinary) => {
        if (closed) return;
        if (!isBinary) {
            try {
                const message = JSON.parse(data.toString());
                if (message.type === 'cancel') closeAll();
            } catch {}
            return;
        }
        if (upstream.readyState !== WebSocket.OPEN) return;
        const chunk = Buffer.from(data);
        if (pending) {
            sequence += 1;
            upstream.send(buildFrame({
                type: 2,
                flags: 1,
                serialization: 1,
                compression: 1,
                sequence,
                payload: pending,
            }));
        }
        pending = chunk;
    });

    const finish = () => {
        if (closed || finished) return;
        finished = true;
        if (upstream.readyState !== WebSocket.OPEN) return;
        if (!pending || !pending.length) {
            sendJson({ type: 'error', message: '没有收到音频数据' });
            closeAll();
            return;
        }
        sequence += 1;
        upstream.send(buildFrame({
            type: 2,
            flags: 3,
            serialization: 1,
            compression: 1,
            sequence: -sequence,
            payload: pending,
        }));
    };

    client.on('message', (data, isBinary) => {
        if (!isBinary) {
            try {
                const message = JSON.parse(data.toString());
                if (message.type === 'end') finish();
            } catch {}
        }
    });

    client.on('close', closeAll);
    client.on('error', closeAll);
});

// 启动服务器
const server = app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});

server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url, `http://localhost:${port}`).pathname;
    if (pathname === '/asr') {
        wss.handleUpgrade(request, socket, head, (ws) => wss.emit('connection', ws, request));
    } else {
        socket.destroy();
    }
});

