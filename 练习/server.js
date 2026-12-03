import fs from 'node:fs'
import path from 'node:path'
import * as dotenv from 'dotenv'
import express from 'express'

dotenv.config({
  path: ['.env.local', '.env'],
})

const app = express()
const port = process.env.PORT || 3000

app.use(express.json())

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

/** 文生图模型：智谱 CogView-3-Flash，独立于聊天模型清单，Key 从 .env.local 实时读取 */
const IMAGE_MODEL = {
  name: '智谱 CogView-3-Flash',
  model: 'cogview-3-flash',
  endpoint: 'https://open.bigmodel.cn/api/paas/v4/images/generations',
  envKey: 'VITE_COGVIEW_API_KEY',
}

/**
 * 文生图代理：POST /api/image
 * body: { prompt, size? }，返回 { url, model }（图片地址由智谱托管，直接回给前端展示）
 */
app.post('/api/image', async (req, res) => {
  try {
    const { prompt, size = '1024x1024' } = req.body || {}
    if (!prompt?.trim()) {
      return res.status(400).json({ error: '提示词不能为空' })
    }

    const apiKey = process.env[IMAGE_MODEL.envKey]
    if (!apiKey) {
      return res
        .status(500)
        .json({ error: `文生图未配置 API Key，请在服务端 .env.local 中设置 ${IMAGE_MODEL.envKey}` })
    }

    const upstream = await fetch(IMAGE_MODEL.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: IMAGE_MODEL.model, prompt: prompt.trim(), size }),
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
    res.json({ url, model: IMAGE_MODEL.model })
  } catch (error) {
    console.error('图像生成失败:', error)
    res.status(500).json({ error: error?.message || '图像生成失败' })
  }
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
  // 文生图模型：type=image，前端展示但不作为对话模型
  const imageModel = {
    id: 'cogview',
    name: '智谱 CogView',
    model: IMAGE_MODEL.model,
    endpoint: IMAGE_MODEL.endpoint,
    desc: '文生图 · CogView-3-Flash',
    type: 'image',
    configured: Boolean(process.env[IMAGE_MODEL.envKey]),
  }
  res.json({ models: [...builtIn, ...custom, imageModel] })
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
