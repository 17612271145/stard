import * as dotenv from 'dotenv'
import express from 'express';
import { pipeline } from 'node:stream/promises';
import { type ChatConfig, Ling } from '@bearbobo/ling';
import makeQuestionPrompt from '../prompts/make-question.tpl';
import quickAnswerPrompt from '../prompts/quick-answer.tpl.ts';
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
    bot.chat(question);
    ling.close();
    // setting below headers for Streaming the data
    res.writeHead(200, {
        'Content-Type': "text/event-stream",
        'Cache-Control': "no-cache",
        'Connection': "keep-alive"
    });
    pipeline((ling.stream as any), res);
});
app.get('/quick-answer', async (req, res) => {
    const question = req.query.question as string;
    // ------- The work flow start --------
    const ling = new Ling(config);
    const bot = ling.createBot('quick-answer', {}, {
        response_format: { type: 'text' }
    });
    bot.addPrompt(quickAnswerPrompt, {
        gender:'female',
        age: '6',
    });
    bot.chat(question);
    ling.close();
    // setting below headers for Streaming the data
    res.writeHead(200, {
        'Content-Type': "text/event-stream",
        'Cache-Control': "no-cache",
        'Connection': "keep-alive"
    });
    pipeline((ling.stream as any), res);
});

// 启动服务器
app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});
