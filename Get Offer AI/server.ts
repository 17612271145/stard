import * as dotenv from 'dotenv'
import express from 'express'
import { type ChatConfig, Ling } from '@bearbobo/ling'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createEventChannel, getEventChannel } from './lib/service/eventChannel'
import { getContext } from './lib/config/context.config'
import {
  getInterviewMemory,
  updateInterviewMemory,
  type InterviewMemory,
} from './lib/service/memory'
import memoryPrompt from './lib/prompt/memory.prompt'

// 兼容仓库中已有的 .local.env，同时支持 .env.local / .env
dotenv.config({ path: ['.local.env', '.env.local', '.env'] })

const apiKey = process.env.VITE_DEEPSEEK_API_KEY
const endpoint =
  process.env.VITE_DEEPSEEK_ENDPOINT ?? 'https://api.deepseek.com/chat/completions'
const modelName =
  process.env.VITE_DEEPSEEK_MODEL_NAME ?? process.env.VITE_DEEPSEEK_MODEL ?? 'deepseek-chat'

const app = express()
const port = 3000

const historyMap: Record<string, Array<{ role: 'user' | 'assistant'; content: string }>> = {}

app.use(express.json())

app.get('/', (_req, res) => {
  res.send('Hello, World!')
})

app.get('/voice-token', async (_req, res) => {
  const region = process.env.VITE_AZURE_SPEECH_REGION
  const key = process.env.VITE_AZURE_SPEECH_KEY

  if (!region || !key) {
    res.status(500).json({ message: '服务端未配置 Azure Speech', code: 500 })
    return
  }

  try {
    const response = await fetch(
      `https://${region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
      {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      },
    )
    if (!response.ok) {
      throw new Error(`Azure token 请求失败：${response.status}`)
    }

    const token = await response.text()
    res.send({ data: { token, region } })
  } catch (error) {
    console.error('[voice-token]', error instanceof Error ? error.message : String(error))
    res.status(502).json({ message: '获取语音令牌失败', code: 502 })
  }
})

function parseMemoryContent(content: unknown): Partial<InterviewMemory> | null {
  if (typeof content !== 'string' || content.trim().length === 0) return null

  const trimmed = content.trim()
  const jsonText = trimmed.startsWith('```')
    ? trimmed.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '')
    : trimmed

  try {
    const parsed = JSON.parse(jsonText) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Partial<InterviewMemory>
    }
  } catch {
    console.error('[memory parse] 记忆解析失败，已保留原记忆')
  }
  return null
}

app.post('/chat', async (req, res) => {
  const { message, sessionId, timeline } = req.body as {
    message?: string
    sessionId?: string
    timeline?: number | string
  }

  if (!message || typeof message !== 'string') {
    res.status(400).json({ message: 'message 不能为空', code: 400 })
    return
  }
  if (!apiKey) {
    res.status(500).json({ message: '服务端未配置 DEEPSEEK API KEY', code: 500 })
    return
  }

  const sessionKey = sessionId || 'default'
  const timelineValue = typeof timeline === 'number' ? timeline : Number(timeline)

  historyMap[sessionKey] = historyMap[sessionKey] ?? []
  const histories = historyMap[sessionKey]
  histories.push({ role: 'user', content: message })

  const context = getContext(timelineValue)
  const memory = getInterviewMemory(sessionKey)
  const memoryStr = `# memory
${JSON.stringify(memory)}
`

  const config: ChatConfig = {
    model_name: modelName,
    api_key: apiKey,
    endpoint,
    sse: true,
    ...(sessionId ? { session_id: sessionId } : {}),
  }

  const ling = new Ling(config, { max_tokens: 8192 })
  ling.on('error', (error: unknown) => {
    console.error('[ling error]', error)
  })

  // 面试官：只输出面向候选人的口语化内容，并作为 SSE 推送给前端
  const bot = ling.createBot('reply', {}, { response_format: { type: 'text' } })
  bot.addPrompt(context)
  bot.addPrompt(memoryStr)
  // 记忆异步更新可能滞后，补最近三轮历史避免丢失即时上下文
  bot.addHistory(histories.slice(-3))
  bot.addListener('inference-done', (content) => {
    if (typeof content === 'string') {
      histories.push({ role: 'assistant', content })
    }
  })
  // 回复完成即可恢复前端按钮；此时 memoryBot 可能仍在处理
  bot.addListener('response', () => {
    ling.sendEvent({ event: 'response-finished' })
  })

  // 记忆 bot：quiet 表示不向 SSE 输出，推理完成后异步更新 memory
  const memoryBot = ling.createBot('memory', {}, { quiet: true })
  memoryBot.addListener('inference-done', (content) => {
    const parsed = parseMemoryContent(content)
    if (!parsed) return

    const currentMemory = getInterviewMemory(sessionKey)
    updateInterviewMemory(sessionKey, {
      ...currentMemory,
      ...parsed,
      sessionId: sessionKey,
      conversationIndex: histories.length - 1,
      lastUpdateTime: Date.now(),
    })
  })
  memoryBot.addPrompt(memoryPrompt, { memory: memoryStr })

  const previousQuestion = histories[histories.length - 2]?.content ?? ''
  const currentAnswer = histories[histories.length - 1]?.content ?? ''

  void memoryBot.chat(`# 历史对话内容
## 提问
${previousQuestion}
## 回答
${currentAnswer}
请更新记忆`).catch((error: unknown) => {
    console.error('[memory chat error]', error)
  })

  void bot.chat(message).catch((error: unknown) => {
    console.error('[chat error]', error)
  })
  void ling.close().catch((error: unknown) => {
    console.error('[ling close]', error)
  })

  res.send(createEventChannel(ling))
})

app.get('/event', (req, res) => {
  const channelId = typeof req.query.channel === 'string' ? req.query.channel : ''
  const eventChannel = getEventChannel(channelId)

  if (!eventChannel) {
    res.status(404).json({ message: '通道不存在或已结束', code: 404 })
    return
  }

  const lastEventIdHeader = req.headers['last-event-id']
  const lastEventId = Array.isArray(lastEventIdHeader)
    ? lastEventIdHeader[0]
    : lastEventIdHeader

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.flushHeaders()

  const { stream, controller, close } = eventChannel.getStream(lastEventId)

  req.on('close', close)

  void pipeline(Readable.fromWeb(stream as never), res).catch((error: unknown) => {
    console.error('[event pipeline]', error)
    close()
    try {
      controller?.close()
    } catch {
      /* 已关闭 */
    }
  })
})

app.listen(port, () => {
  console.log(`Get Offer AI server listening on http://localhost:${port}`)
})
