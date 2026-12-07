import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import * as dotenv from 'dotenv'
import express from 'express'
import sharp from 'sharp'

dotenv.config({
  path: ['.env.local', '.env'],
})

const app = express()
const port = process.env.PORT || 3000

// 图片以 base64 data URL 随请求体提交，放宽到 20MB（默认 100kb 会 413）
app.use(express.json({ limit: '20mb' }))

// 允许 Vite 开发服务器跨域调用
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

/** 自定义模型持久化：模型信息写 models.config.json，API Key 写 .env.local（不落明文到 json） */
const CONFIG_FILE = path.resolve(process.cwd(), 'models.config.json')
const ENV_FILE = path.resolve(process.cwd(), '.env.local')

/** .env.local 变更时热重载环境变量（新增/修改 Key 立即生效，无需重启服务） */
fs.watchFile(ENV_FILE, { interval: 1000 }, () => {
  try {
    const parsed = dotenv.parse(fs.readFileSync(ENV_FILE))
    for (const [key, value] of Object.entries(parsed)) {
      process.env[key] = value
    }
    console.log('[server] .env.local 已重新加载')
  } catch {
    // 编辑器保存瞬间文件可能为空，等待下一次轮询恢复
  }
})

function readModelConfig() {
  try {
    const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
    return Array.isArray(parsed?.models) ? parsed : { models: [] }
  } catch {
    return { models: [] }
  }
}

function writeModelConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2))
}

/** 把 API Key 写入 .env.local（已存在则覆盖），并让当前进程立即可用 */
function upsertEnvKey(envName, value) {
  let content = ''
  try {
    content = fs.readFileSync(ENV_FILE, 'utf8')
  } catch {
    content = ''
  }

  const line = `${envName}=${value}`
  const pattern = new RegExp(`^${envName}=.*$`, 'm')
  if (pattern.test(content)) {
    content = content.replace(pattern, line)
  } else {
    content = `${content.trimEnd()}\n${line}\n`
  }
  fs.writeFileSync(ENV_FILE, content)
  process.env[envName] = value
}

/** 内置模型清单：页面展示与代理转发共用；API Key 从服务端环境变量实时读取 */
const PROVIDERS = {
  deepseek: {
    name: 'DeepSeek',
    model: 'deepseek-chat',
    endpoint: 'https://api.deepseek.com/chat/completions',
    desc: '深度求索',
    envKey: 'VITE_DEEPSEEK_API_KEY',
  },
  qwen: {
    name: '通义千问',
    model: 'qwen-plus',
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    desc: '阿里云百炼',
    envKey: 'VITE_QWEN_API_KEY',
  },
  zhipu: {
    name: '智谱 GLM',
    model: 'glm-4-flash',
    endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    desc: '智谱 AI',
    envKey: 'VITE_ZHIPU_API_KEY',
  },
  moonshot: {
    name: 'Kimi',
    model: 'moonshot-v1-8k',
    endpoint: 'https://api.moonshot.cn/v1/chat/completions',
    desc: '月之暗面',
    envKey: 'VITE_MOONSHOT_API_KEY',
  },
  openai: {
    name: 'OpenAI',
    model: 'gpt-4o-mini',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    desc: 'OpenAI 官方',
    envKey: 'VITE_OPENAI_API_KEY',
  },
  cogview: {
    name: '智谱 CogView',
    model: 'cogview-3-flash',
    endpoint: 'https://open.bigmodel.cn/api/paas/v4/images/generations',
    desc: '文生图 · CogView-3-Flash',
    type: 'image',
    envKey: 'VITE_COGVIEW_API_KEY',
  },
}

/** 解析本次代理使用的模型配置：config 直传 → 配置文件自定义模型 → 内置清单（含覆盖配置） */
function resolveProvider(providerId, config) {
  if (config?.endpoint && config?.model && config?.apiKey) {
    return { name: providerId, ...config }
  }

  // 配置文件里的自定义模型：Key 从 .env.local 对应的环境变量读取
  const fromFile = readModelConfig().models.find((item) => item.id === providerId)
  if (fromFile) {
    const apiKey = process.env[fromFile.apiKeyEnv]
    if (!apiKey) {
      throw new Error(`模型 ${fromFile.name} 的 API Key 未写入服务端环境变量（${fromFile.apiKeyEnv}）`)
    }
    return { name: fromFile.name, endpoint: fromFile.endpoint, model: fromFile.model, apiKey }
  }

  if ((readModelConfig().removed || []).includes(providerId)) {
    throw new Error(`模型 ${providerId} 已被删除，请在 models.config.json 的 removed 中恢复`)
  }

  const provider = PROVIDERS[providerId]
  if (provider) {
    // 内置模型的覆盖配置优先，其次默认清单
    const o = readModelConfig().overrides?.[providerId]
    const apiKey = process.env[o?.apiKeyEnv || provider.envKey]
    if (!apiKey) {
      throw new Error(
        `模型 ${o?.name || provider.name} 未在服务端 .env.local 中配置 API Key（${o?.apiKeyEnv || provider.envKey}）`,
      )
    }
    return {
      name: o?.name || provider.name,
      endpoint: o?.endpoint || provider.endpoint,
      model: o?.model || provider.model,
      apiKey,
    }
  }

  throw new Error(`不支持的模型：${providerId}，可用：${Object.keys(PROVIDERS).join('、')}`)
}

function forward(provider, messages, stream) {
  return fetch(provider.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({ model: provider.model, messages, stream }),
  })
}

/**
 * 非流式代理：POST /api/chat
 * body: { provider: 'deepseek', messages: [...], config?: { endpoint, model, apiKey } }
 */
app.post('/api/chat', async (req, res) => {
  try {
    const { provider: providerId = 'deepseek', messages = [], config } = req.body || {}
    const provider = resolveProvider(providerId, config)

    const upstream = await forward(provider, messages, false)
    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '')
      return res
        .status(upstream.status)
        .json({ error: `上游请求失败（HTTP ${upstream.status}）${text.slice(0, 200)}` })
    }

    const data = await upstream.json()
    res.json({ content: data.choices?.[0]?.message?.content ?? '' })
  } catch (error) {
    res.status(500).json({ error: error?.message || '代理请求失败' })
  }
})

/**
 * 流式代理：POST /api/stream，SSE 返回
 * body: { provider: 'deepseek', messages: [...], config?: { endpoint, model, apiKey } }
 * 事件格式：data: {"delta":"..."} … data: [DONE]
 */
app.post('/api/stream', async (req, res) => {
  const { provider: providerId = 'deepseek', messages = [], config } = req.body || {}

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders()

  try {
    const provider = resolveProvider(providerId, config)
    const upstream = await forward(provider, messages, true)

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '')
      res.write(`data: ${JSON.stringify({ error: `上游请求失败（HTTP ${upstream.status}）${text.slice(0, 200)}` })}\n\n`)
      return res.end()
    }

    // 读取上游 SSE 流并转发增量给前端
    const reader = upstream.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const incoming = line.trim()
        if (!incoming.startsWith('data:')) continue

        const payload = incoming.slice(5).trim()
        if (payload === '[DONE]') {
          res.write('data: [DONE]\n\n')
          return res.end()
        }

        let delta
        try {
          delta = JSON.parse(payload).choices?.[0]?.delta?.content
        } catch {
          continue // 分片不完整时跳过，等待下一个分片
        }
        if (delta) res.write(`data: ${JSON.stringify({ delta })}\n\n`)
      }
    }

    res.write('data: [DONE]\n\n')
    res.end()
  } catch (error) {
    console.error('代理请求失败:', error)
    res.write(`data: ${JSON.stringify({ error: error?.message || '代理请求失败' })}\n\n`)
    res.end()
  }
})

/** 上游要求宽高均 ≥512px，图标尺寸需先按合法尺寸生成再缩放 */
const IMAGE_MIN_SIZE = 512

/** 解析目标尺寸：scaled=true 表示小于上游下限，需要服务端后处理缩放 */
function resolveImageSize(value) {
  const match = /^(\d+)x(\d+)$/.exec(String(value || ''))
  if (!match) return null
  const w = Number(match[1])
  const h = Number(match[2])
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 16 || h < 16) return null

  const scaled = w < IMAGE_MIN_SIZE || h < IMAGE_MIN_SIZE
  // 按目标宽高比选一个上游合法尺寸（512–2880px、16 的整数倍、总像素 ≤ 2^21）
  const ratio = w / h
  const upstreamSize = scaled
    ? ratio > 1.05
      ? '1152x864'
      : ratio < 0.95
        ? '864x1152'
        : '1024x1024'
    : `${w}x${h}`
  return { w, h, upstreamSize, scaled }
}

/**
 * 文生图代理：POST /api/image
 * body: { provider, prompt, size? } —— 与对话一样由服务端按 provider 解析模型配置
 * 返回 { url, model, size, scaled }；图标尺寸返回本地缩放后的 data URL
 */
app.post('/api/image', async (req, res) => {
  try {
    const { prompt, size = '1024x1024', provider: providerId = 'cogview' } = req.body || {}
    if (!prompt?.trim()) {
      return res.status(400).json({ error: '提示词不能为空' })
    }

    const sizeInfo = resolveImageSize(size)
    if (!sizeInfo) {
      return res.status(400).json({ error: '图片尺寸格式不正确（应为 宽x高）' })
    }

    const provider = resolveProvider(providerId)
    const upstream = await fetch(provider.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        prompt: prompt.trim(),
        size: sizeInfo.upstreamSize,
      }),
    })

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '')
      return res
        .status(upstream.status)
        .json({ error: `图像生成失败（HTTP ${upstream.status}）${text.slice(0, 200)}` })
    }

    const data = await upstream.json()
    const url = data.data?.[0]?.url
    if (!url) {
      return res.status(500).json({ error: '图像生成成功但未返回图片地址' })
    }

    let outputUrl = url
    if (sizeInfo.scaled) {
      const imageResp = await fetch(url)
      if (!imageResp.ok) {
        throw new Error(`下载生成图片失败（HTTP ${imageResp.status}）`)
      }
      const buffer = Buffer.from(await imageResp.arrayBuffer())
      const resized = await sharp(buffer)
        .resize(sizeInfo.w, sizeInfo.h, { fit: 'cover' })
        .png()
        .toBuffer()
      outputUrl = `data:image/png;base64,${resized.toString('base64')}`
    }

    res.json({
      url: outputUrl,
      model: provider.model,
      size: `${sizeInfo.w}x${sizeInfo.h}`,
      scaled: sizeInfo.scaled,
    })
  } catch (error) {
    console.error('图像生成失败:', error)
    res.status(500).json({ error: error?.message || '图像生成失败' })
  }
})

/**
 * 音频生成代理：POST /api/tts
 * 调用火山方舟 Seed Audio 1.5「音频生成 API」（POST /api/v3/contents/generations，同步返回）。
 * body: { provider, text, voice?, voiceDescriptor?, speed?, volume?, rawPrompt? }
 * 返回 { audioUrl, model, outputFormat, durationMs }；audioUrl 为上游 24 小时有效的音频下载地址。
 */

/** 语速/音量倍数换算为官方 audio_config 的整数档位（-50≈0.5 倍，0=默认，100≈2 倍） */
function toAudioRate(multiplier) {
  const value = Number(multiplier)
  if (!Number.isFinite(value)) return 0
  return Math.max(-50, Math.min(100, Math.round((value - 1) * 100)))
}

app.post('/api/tts', async (req, res) => {
  try {
    const {
      provider: providerId,
      text,
      voice,
      voiceDescriptor,
      speed,
      volume,
      rawPrompt = false,
    } = req.body || {}
    if (!text?.trim()) {
      return res.status(400).json({ error: '合成文本不能为空' })
    }
    if (text.length > 10000) {
      return res.status(400).json({ error: '提示词过长，单次最多 10000 字符' })
    }

    const provider = resolveProvider(providerId)

    // 指令式音色：把前端勾选的性别 / 年龄 / 风格 / 情绪 / 语种维度拼成自然语言要求
    const descriptor =
      typeof voiceDescriptor === 'string' ? voiceDescriptor.trim().slice(0, 200) : ''
    const instruction = descriptor
      ? `声音特征要求：${descriptor}。请用自然、清晰的声音朗读以下文字`
      : '请用自然、清晰的普通话朗读以下文字'

    // 默认把纯文本包装成朗读指令；高级模式原样发送完整声音提示词
    const prompt = rawPrompt
      ? text.trim()
      : `${instruction}，语速平稳、吐字清楚，不要添加背景音乐、音效或额外台词：\n${text.trim()}`

    const content = [{ type: 'text', text: prompt }]
    // 可选参考音色：官方格式为 speaker://<SPEAKER_ID>，作为参考音频传入
    if (voice?.trim()) {
      content.push({
        type: 'audio_url',
        audio_url: { url: `speaker://${voice.trim().replace(/^speaker:\/\//, '')}` },
        role: 'reference_audio',
      })
    }

    // 音频生成为同步长任务，放宽超时到 5 分钟
    const upstream = await fetch(provider.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        content,
        output_format: 'mp3',
        audio_config: {
          sample_rate: 44100,
          speech_rate: toAudioRate(speed),
          loudness_rate: toAudioRate(volume),
          pitch_rate: 0,
        },
        watermark: false,
      }),
      signal: AbortSignal.timeout(300_000),
    })

    const data = await upstream.json().catch(() => ({}))
    if (!upstream.ok) {
      const detail = data?.error?.message || JSON.stringify(data).slice(0, 200)
      return res
        .status(upstream.status)
        .json({ error: `音频生成失败（HTTP ${upstream.status}）${detail}` })
    }

    const audioUrl = data?.content?.audios?.[0]?.url
    if (!audioUrl) {
      return res
        .status(500)
        .json({ error: data?.error?.message || '音频生成成功但未返回音频地址' })
    }

    res.json({
      audioUrl,
      model: data?.model || provider.model,
      outputFormat: data?.output_format || 'mp3',
      durationMs: data?.usage?.duration_ms || 0,
    })
  } catch (error) {
    console.error('音频生成失败:', error)
    res.status(500).json({ error: error?.message || '音频生成失败' })
  }
})

/* ============ 用户认证：注册按 .env 风格写入 users.local，登录按该文件校验 ============ */

/**
 * 注册用户文件（users.local，已被 .gitignore 的 *.local 规则忽略）：
 * 一行一个用户，格式 username=salt|passwordHash|createdAt
 * 密码以 scrypt 加盐哈希存储不落明文；行式结构与数据库表行一一对应，后续可平滑迁移。
 */
const USERS_FILE = path.resolve(process.cwd(), 'users.local')
const USERS_HEADER =
  '# 用户注册列表：username=salt|passwordHash|createdAt（scrypt 加盐哈希，不存明文密码）\n'

function readUsers() {
  let content = ''
  try {
    content = fs.readFileSync(USERS_FILE, 'utf8')
  } catch {
    return []
  }
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const [username, rest] = line.split('=')
      const [salt, passwordHash, createdAt] = (rest || '').split('|')
      return username && salt && passwordHash
        ? { username, salt, passwordHash, createdAt: createdAt || '' }
        : null
    })
    .filter(Boolean)
}

/** 写入（或覆盖）一个用户行：与 upsertEnvKey 同款「已存在则覆盖，否则追加」策略 */
function writeUser(user) {
  let lines = []
  try {
    lines = fs.readFileSync(USERS_FILE, 'utf8').split('\n')
  } catch {
    lines = []
  }

  const line = `${user.username}=${user.salt}|${user.passwordHash}|${user.createdAt}`
  const idx = lines.findIndex((item) => item.startsWith(`${user.username}=`))
  if (idx >= 0) {
    lines[idx] = line
  } else {
    lines.push(line)
  }

  const body = lines.filter((item) => item.trim() && !item.trim().startsWith('#'))
  fs.writeFileSync(USERS_FILE, USERS_HEADER + body.join('\n') + '\n')
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString('hex')
}

/** 用户名允许的字符集：中英文、数字、下划线、连字符（保证行式文件格式安全） */
const USERNAME_PATTERN = /^[\u4e00-\u9fa5a-zA-Z0-9_-]+$/

/** 注册：POST /api/auth/register，body: { username, password } */
app.post('/api/auth/register', (req, res) => {
  const username = req.body?.username?.trim() || ''
  const { password } = req.body || {}

  if (username.length < 3 || username.length > 20) {
    return res.status(400).json({ error: '用户名需为 3-20 个字符' })
  }
  if (!USERNAME_PATTERN.test(username)) {
    return res.status(400).json({ error: '用户名仅支持中英文、数字、下划线与连字符' })
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: '密码至少 6 位' })
  }

  if (readUsers().some((item) => item.username === username)) {
    return res.status(409).json({ error: '用户名已被注册' })
  }

  const salt = crypto.randomBytes(16).toString('hex')
  const user = {
    username,
    salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
  }
  writeUser(user)
  console.log(`[auth] 新用户注册：${username}（当前共 ${readUsers().length} 个用户）`)
  res.json({ ok: true, username })
})

/** 登录：POST /api/auth/login，body: { username, password }，通过 users.json 文件列表校验 */
app.post('/api/auth/login', (req, res) => {
  const username = req.body?.username?.trim() || ''
  const { password } = req.body || {}

  const user = readUsers().find((item) => item.username === username)
  if (!user || typeof password !== 'string') {
    return res.status(401).json({ error: '用户名或密码错误' })
  }

  // timingSafeEqual 防时序攻击；哈希格式异常时按校验失败处理
  let ok = false
  try {
    ok = crypto.timingSafeEqual(
      Buffer.from(hashPassword(password, user.salt)),
      Buffer.from(user.passwordHash),
    )
  } catch {
    ok = false
  }
  if (!ok) {
    return res.status(401).json({ error: '用户名或密码错误' })
  }
  res.json({ ok: true, username: user.username })
})

/** 查询模型列表：内置（含覆盖配置、排除已删除项）+ 配置文件自定义模型，前端页面展示的唯一来源（不返回明文 Key） */
app.get('/api/models', (req, res) => {
  const config = readModelConfig()
  const removed = config.removed || []
  const builtIn = Object.entries(PROVIDERS)
    .filter(([id]) => !removed.includes(id))
    .map(([id, p]) => {
    const o = config.overrides?.[id]
    return {
      id,
      name: o?.name || p.name,
      model: o?.model || p.model,
      endpoint: o?.endpoint || p.endpoint,
      desc: p.desc,
      type: p.type || 'chat',
      configured: Boolean(process.env[o?.apiKeyEnv || p.envKey]),
      overridden: Boolean(o),
    }
  })
  const custom = config.models.map((item) => ({
    id: item.id,
    name: item.name,
    model: item.model,
    endpoint: item.endpoint,
    desc: '自定义接口',
    configured: Boolean(process.env[item.apiKeyEnv]),
    apiKeyEnv: item.apiKeyEnv,
  }))
  res.json({ models: [...builtIn, ...custom] })
})

/**
 * 保存模型配置（全部持久化到服务端）：
 * - 内置模型：写 overrides 覆盖配置（恢复默认即可回退），Key 写独立环境变量
 * - 自定义模型：写 models 列表，Key 写 .env.local，json 中只记录环境变量名
 * body: { id, name, endpoint, model, apiKey }
 */
app.post('/api/models', (req, res) => {
  try {
    const { id, name, endpoint, model, apiKey } = req.body || {}
    if (!endpoint || !model) {
      return res.status(400).json({ error: '接口地址与模型名称不能为空' })
    }

    const config = readModelConfig()
    config.overrides = config.overrides || {}
    config.removed = config.removed || []

    // 内置模型：保存为覆盖配置（若曾被删除则重新启用）
    if (PROVIDERS[id]) {
      config.removed = config.removed.filter((item) => item !== id)
      let apiKeyEnv = config.overrides[id]?.apiKeyEnv
      if (apiKey) {
        apiKeyEnv = `VITE_OVERRIDE_${id.replace(/[^A-Za-z0-9]/g, '_').toUpperCase()}_API_KEY`
        upsertEnvKey(apiKeyEnv, apiKey)
      }

      const override = {
        name: name || model,
        endpoint,
        model,
        ...(apiKeyEnv ? { apiKeyEnv } : {}),
      }
      config.overrides[id] = override
      writeModelConfig(config)

      return res.json({
        model: {
          id,
          name: override.name,
          model: override.model,
          endpoint: override.endpoint,
          desc: PROVIDERS[id].desc,
          configured: Boolean(process.env[override.apiKeyEnv || PROVIDERS[id].envKey]),
          overridden: true,
        },
      })
    }

    // 自定义模型：新增或更新 models 列表
    const existing = id ? config.models.find((item) => item.id === id) : null
    const finalId =
      existing?.id ||
      id ||
      `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const envName = `VITE_CUSTOM_${finalId
      .replace(/^custom-/, '')
      .replace(/[^A-Za-z0-9]/g, '_')
      .toUpperCase()}_API_KEY`

    if (apiKey) upsertEnvKey(envName, apiKey)

    const record = { id: finalId, name: name || model, endpoint, model, apiKeyEnv: envName }
    config.models = existing
      ? config.models.map((item) => (item.id === finalId ? record : item))
      : [...config.models, record]
    writeModelConfig(config)

    res.json({ model: record })
  } catch (error) {
    res.status(500).json({ error: error?.message || '保存模型配置失败' })
  }
})

/** 恢复内置模型默认配置：删除覆盖配置（.env.local 中的 Key 保留，避免误删） */
app.delete('/api/models/:id/override', (req, res) => {
  const config = readModelConfig()
  if (!config.overrides?.[req.params.id]) {
    return res.status(404).json({ error: '该模型没有覆盖配置' })
  }
  delete config.overrides[req.params.id]
  writeModelConfig(config)
  res.json({ ok: true })
})

/**
 * 统一删除接口：
 * - 内置模型：加入 removed 隐藏清单并清除覆盖配置（可在 models.config.json 中恢复）
 * - 自定义模型：从 models 列表移除（.env.local 中的 Key 保留，避免误删其他用途）
 * 写回时保留配置文件的其他字段（overrides / removed）。
 */
app.delete('/api/models/:id', (req, res) => {
  const config = readModelConfig()
  const { id } = req.params

  if (PROVIDERS[id]) {
    config.removed = config.removed || []
    if (!config.removed.includes(id)) config.removed.push(id)
    if (config.overrides) delete config.overrides[id]
    writeModelConfig(config)
    return res.json({ ok: true, type: 'built-in' })
  }

  const next = config.models.filter((item) => item.id !== id)
  if (next.length === config.models.length) {
    return res.status(404).json({ error: '模型不存在' })
  }
  config.models = next
  writeModelConfig(config)
  res.json({ ok: true, type: 'custom' })
})

app.listen(port, () => {
  const url = `http://localhost:${port}`
  // 终端环境：青色加粗下划线高亮 + OSC 8 可点击链接；重定向日志等场景保持纯文本
  const highlightedUrl = process.stdout.isTTY
    ? `\x1b]8;;${url}\x1b\\\x1b[1;4;36m${url}\x1b[0m\x1b]8;;\x1b\\`
    : url

  console.log(`\x1b[32m✔\x1b[0m 模型代理服务已启动：${highlightedUrl}`)
  console.log(`\x1b[90m可用模型：${Object.keys(PROVIDERS).join('、')}（传 provider 指定，浏览器自定义配置以 config 传入）\x1b[0m`)
})
