import * as dotenv from 'dotenv'
import express from 'express';
import { pipeline } from 'node:stream/promises';
import { type ChatConfig, Ling } from '@bearbobo/ling';
import makeQuestionPrompt from '../prompts/make-question.tpl';
import quickAnswerPrompt from '../prompts/quick-answer.tpl';
import outlinePrompt from '../prompts/outline.tpl';
import { search } from './qianfan.search';
import { generateImage } from './generate-image';
import bodyParser from 'body-parser';
dotenv.config({
    path: ['.env.local', '.env']
})
const apiKey = process.env.VITE_DEEPSEEK_API_KEY as string;
const endpoint = process.env.VITE_DEEPSEEK_END_POINT as string;
const modelName = process.env.VITE_DEEPSEEK_MODEL_NAME as string;
const app = express();
const port = 3000;
app.use(express.json({ limit: '50mb' }));
app.use(bodyParser.json());
const config: ChatConfig = {
    model_name: modelName,
    api_key: apiKey,
    endpoint,
    sse: true,
};
app.get('/make-question', async (req: { query:any }, res:any) => {
    const question = req.query.question as string;
    // ------- The work flow start --------
    const ling = new Ling(config);
    const bot = ling.createBot();
    bot.addPrompt(makeQuestionPrompt);
    void bot.chat(question).catch((error: unknown) => {
        console.error('[make-question] chat failed:', error);
        if (!res.writableEnded) res.end();
    });
    void ling.close().catch((error: unknown) => {
        console.error('[make-question] close failed:', error);
    });
    // setting below headers for Streaming the data
    res.writeHead(200, {
        'Content-Type': "text/event-stream",
        'Cache-Control': "no-cache",
        'Connection': "keep-alive"
    });
    void pipeline((ling.stream as any), res).catch((error: unknown) => {
        if (!res.writableEnded) {
            console.error('[make-question] pipeline failed:', error);
            res.end();
        }
    });
});
app.get('/generate', async (req, res) => {
    const userConfig = {
        gender: 'female',
        age: '6',
    };
    const question = req.query.question as string;
    const query = req.query.query as string;
    let searchResults = '';
    if (query) {
        const queries = query.split(';');
        const promises = queries.map((query) => search(query));
        searchResults = JSON.stringify(await Promise.all(promises));
    }
    // ------- The work flow start --------
    const ling = new Ling(config);
    const quickAnswerBot = ling.createBot('quick-answer', {}, {
        response_format: { type: 'text' }
    });
    quickAnswerBot.addPrompt(quickAnswerPrompt, userConfig);
    const outlineBot = ling.createBot('outline');
    outlineBot.addPrompt(outlinePrompt, userConfig);
    outlineBot.addFilter('image_prompt');
    let coverImageStarted = false;
    outlineBot.addListener('string-response', ({ uri, delta }: { uri: string; delta: string }) => {
        if (coverImageStarted || uri !== 'outline/image_prompt') return;
        coverImageStarted = true;
        void ling.handleTask(async () => {
            const { error, url } = await generateImage(`A full-size picture suitable as a cover for children's picture books that depicts ${delta}. DO NOT use any text or symbols.`);
            if (error) {
                console.error('[generate] cover image failed:', error);
            }
            ling.sendEvent({ uri: 'cover_image', delta: url });
        }).catch((error: unknown) => {
            console.error('[generate] cover image task failed:', error);
        });
    });
    if (searchResults) {
        quickAnswerBot.addPrompt(`参考资料:\n${searchResults}`);
        outlineBot.addPrompt(`参考资料:\n${searchResults}`);
    }
    void quickAnswerBot.chat(question).catch((error: unknown) => {
        console.error('[generate] quick-answer chat failed:', error);
    });
    void outlineBot.chat(question).catch((error: unknown) => {
        console.error('[generate] outline chat failed:', error);
    });
    void ling.close().catch((error: unknown) => {
        console.error('[generate] close failed:', error);
    });
    // setting below headers for Streaming the data
    res.writeHead(200, {
        'Content-Type': "text/event-stream",
        'Cache-Control': "no-cache",
        'Connection': "keep-alive"
    });
    void pipeline((ling.stream as any), res).catch((error: unknown) => {
        if (!res.writableEnded) {
            console.error('[generate] pipeline failed:', error);
            res.end();
        }
    });
});
app.post('/gen-image', async (req, res) => {
    const { prompt } = req.body;
    const { url } = await generateImage(prompt);
    res.json({
        url
    });
});

// 启动服务器
app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});
