import axios from 'axios'

/** 本地模型代理服务地址（node server.js 启动），API Key 由服务端持有，浏览器只传模型选择 */
const PROXY_BASE = import.meta.env.VITE_PROXY_BASE || 'http://localhost:3000'

/** 前端临时配置缓存（按模型 id 存放），不写入 .env.local、不入库 */
const SETTINGS_STORAGE_KEY = 'agent-provider-settings'
/** 兼容旧版本单独保存的自定义配置 */
const LEGACY_CUSTOM_KEY = 'agent-custom-provider'
/** 累加保存的自定义模型列表 */
const CUSTOM_MODELS_KEY = 'agent-custom-models'

const envKeys = {
  deepseek: import.meta.env.VITE_DEEPSEEK_API_KEY,
  moonshot: import.meta.env.VITE_MOONSHOT_API_KEY,
  zhipu: import.meta.env.VITE_ZHIPU_API_KEY,
  qwen: import.meta.env.VITE_QWEN_API_KEY,
  openai: import.meta.env.VITE_OPENAI_API_KEY,
}

/** 内置的大模型 API（最后一项 custom 是「新增自定义」的模板入口） */
export const builtInProviders = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    model: 'deepseek-chat',
    endpoint: 'https://api.deepseek.com/chat/completions',
    apiKey: envKeys.deepseek ?? '',
    desc: '深度求索',
  },
  {
    id: 'qwen',
    name: '通义千问',
    model: 'qwen-plus',
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    apiKey: envKeys.qwen ?? '',
    desc: '阿里云百炼',
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    model: 'glm-4-flash',
    endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    apiKey: envKeys.zhipu ?? '',
    desc: '智谱 AI',
  },
  {
    id: 'moonshot',
    name: 'Kimi',
    model: 'moonshot-v1-8k',
    endpoint: 'https://api.moonshot.cn/v1/chat/completions',
    apiKey: envKeys.moonshot ?? '',
    desc: '月之暗面',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    model: 'gpt-4o-mini',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKey: envKeys.openai ?? '',
    desc: 'OpenAI 官方',
  },
  {
    id: 'custom',
    name: '自定义',
    model: '',
    endpoint: '',
    apiKey: '',
    desc: '任意 OpenAI 兼容接口',
  },
]

/** 由配置弹窗累加出来的自定义模型 id */
export function isCustomModelId(id) {
  return id.startsWith('custom-')
}

function loadCustomModels() {
  try {
    const list = JSON.parse(localStorage.getItem(CUSTOM_MODELS_KEY) || '[]')
    if (!Array.isArray(list)) return []
    return list
      .filter((item) => item && isCustomModelId(item.id))
      .map((item) => ({
        id: item.id,
        name: item.name || item.model || '自定义模型',
        endpoint: item.endpoint || '',
        model: item.model || '',
        apiKey: item.apiKey || '',
        apiKeyEnv: item.apiKeyEnv || '',
        desc: '自定义接口',
      }))
  } catch {
    return []
  }
}

/** 全部可选模型：内置 → 累加的自定义模型 → 「自定义」新增入口 */
export function getAllProviders() {
  const template = builtInProviders.find((item) => item.id === 'custom')
  const builtIns = builtInProviders.filter((item) => item.id !== 'custom')
  // 统一走 getProvider，让标题等前端覆盖项在列表里生效
  return [...builtIns, ...loadCustomModels(), template].map((item) => getProvider(item.id))
}

/**
 * 新增或更新一条自定义模型，返回 { id, synced }：
 * 优先调服务端接口持久化（模型写 models.config.json、Key 写 .env.local），
 * 代理未启动时降级为仅保存浏览器本地。
 */
export async function saveCustomModel(id, settings) {
  const list = loadCustomModels()
  const name = settings.name?.trim() || settings.model.trim() || '自定义模型'
  const isNew = id === 'custom' || !list.some((item) => item.id === id)
  let targetId = isNew
    ? `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    : id

  let synced = false
  let apiKeyEnv = ''
  try {
    const { data } = await axios.post(`${PROXY_BASE}/api/models`, {
      id: isNew ? null : targetId,
      name,
      endpoint: settings.endpoint,
      model: settings.model,
      apiKey: settings.apiKey,
    })
    synced = true
    apiKeyEnv = data.model?.apiKeyEnv || ''
    if (data.model?.id) targetId = data.model.id
  } catch {
    // 代理未启动：仅保存到浏览器本地，下次保存或启动时再与服务端同步
  }

  const record = {
    id: targetId,
    name,
    endpoint: settings.endpoint,
    model: settings.model,
    apiKey: settings.apiKey,
    apiKeyEnv,
    desc: '自定义接口',
  }
  const next = isNew
    ? [...list, record]
    : list.map((item) =>
        item.id === id ? { ...item, ...record, apiKeyEnv: apiKeyEnv || item.apiKeyEnv } : item,
      )
  localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(next))

  if (isNew) {
    // 模板项保持为「新增入口」，不再残留上一次填写的配置
    clearProviderSettings('custom')
  }

  return { id: targetId, synced }
}

/** 删除自定义模型：同步删除服务端配置文件记录，再清理浏览器本地 */
export async function removeCustomModel(id) {
  let synced = false
  try {
    await axios.delete(`${PROXY_BASE}/api/models/${encodeURIComponent(id)}`)
    synced = true
  } catch {
    // 代理未启动时仅清理浏览器本地
  }
  const list = loadCustomModels().filter((item) => item.id !== id)
  localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(list))
  return { synced }
}

/** 启动时从服务端 models.config.json 恢复自定义模型（本地没有的才补进来） */
export async function syncServerModels() {
  try {
    const { data } = await axios.get(`${PROXY_BASE}/api/models`)
    const serverModels = Array.isArray(data?.models) ? data.models : []
    const list = loadCustomModels()
    const known = new Set(list.map((item) => item.id))
    const merged = [...list]
    let changed = false

    for (const item of serverModels) {
      if (known.has(item.id)) continue
      merged.push({
        id: item.id,
        name: item.name || item.model || '自定义模型',
        endpoint: item.endpoint || '',
        model: item.model || '',
        apiKey: '',
        apiKeyEnv: item.apiKeyEnv || '',
        desc: '自定义接口',
      })
      changed = true
    }

    if (changed) {
      localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(merged))
    }
    return changed
  } catch {
    return false // 代理未启动时跳过
  }
}

const emptySettings = { endpoint: '', model: '', apiKey: '' }

function readSettingsMap() {
  let map = {}
  try {
    map = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}')
  } catch {
    map = {}
  }

  // 兼容旧版本：把单独保存的自定义配置迁移进统一的缓存
  if (!map.custom) {
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_CUSTOM_KEY) || '{}')
      if (legacy && typeof legacy === 'object') {
        map.custom = { ...emptySettings, ...legacy }
      }
    } catch {
      // 旧数据损坏时忽略
    }
  }
  return map
}

/** 该模型是否存在前端临时配置 */
export function hasProviderSettings(id) {
  return Boolean(readSettingsMap()[id])
}

/** 取实际生效的配置：优先自定义模型/前端缓存，其次内置默认值 */
export function getProviderSettings(id) {
  const custom = loadCustomModels().find((item) => item.id === id)
  if (custom) {
    return {
      endpoint: custom.endpoint,
      model: custom.model,
      apiKey: custom.apiKey,
      name: custom.name,
    }
  }

  const base = builtInProviders.find((item) => item.id === id)
  const saved = readSettingsMap()[id] ?? {}
  return {
    endpoint: saved.endpoint?.trim() || base?.endpoint || '',
    model: saved.model?.trim() || base?.model || '',
    apiKey: saved.apiKey?.trim() || base?.apiKey || '',
    name: saved.name?.trim() || base?.name || '',
  }
}

/** 临时缓存某个内置模型的配置到浏览器本地 */
export function saveProviderSettings(id, settings) {
  const map = readSettingsMap()
  map[id] = { ...settings }
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(map))
}

/** 清除临时配置，恢复到内置 / .env.local 默认值 */
export function clearProviderSettings(id) {
  const map = readSettingsMap()
  delete map[id]
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(map))
  localStorage.removeItem(LEGACY_CUSTOM_KEY)
}

// 兼容旧调用
export function getCustomSettings() {
  return getProviderSettings('custom')
}

export function saveCustomSettings(settings) {
  saveProviderSettings('custom', settings)
}

/** 根据 id 取完整配置（含自定义模型与前端覆盖） */
export function getProvider(id) {
  const custom = loadCustomModels().find((item) => item.id === id)
  if (custom) return custom

  const base =
    builtInProviders.find((item) => item.id === id) ??
    builtInProviders[builtInProviders.length - 1]
  return { ...base, ...getProviderSettings(id) }
}

/** Key 保存在服务端的模型（apiKeyEnv 存在）只要求接口与模型名齐全 */
export function hasApiKey(provider) {
  if (provider.apiKeyEnv) {
    return Boolean(provider.endpoint?.trim() && provider.model?.trim())
  }
  return Boolean(provider.apiKey?.trim() && provider.endpoint?.trim() && provider.model?.trim())
}

/** 代理请求参数：模型选择 + 当前生效配置（自定义模型配置由浏览器传入转发） */
function buildProxyBody(providerId, messages) {
  const provider = getProvider(providerId)
  if (!hasApiKey(provider)) {
    throw new Error(`请先在配置弹窗中设置 ${provider.name} 的接口地址、模型名和 API Key`)
  }
  return {
    provider: providerId,
    messages,
    // Key 在服务端的模型不传 config，由代理按 models.config.json 与 .env.local 解析
    config: provider.apiKey
      ? { endpoint: provider.endpoint, model: provider.model, apiKey: provider.apiKey }
      : undefined,
  }
}

function isProxyDown(err) {
  return (
    (err instanceof TypeError && /fetch/i.test(err.message || '')) ||
    err?.message === 'Network Error' ||
    err?.code === 'ECONNREFUSED'
  )
}

function proxyDownError() {
  return new Error(`无法连接本地代理服务（${PROXY_BASE}），请先在项目根目录执行 node server.js`)
}

/** 统一发起对话请求（经本地代理转发），返回助手回复文本 */
export async function chatWithModel(providerId, messages) {
  const body = buildProxyBody(providerId, messages)

  try {
    const { data } = await axios.post(`${PROXY_BASE}/api/chat`, body, { timeout: 60_000 })
    return data.content
  } catch (err) {
    if (isProxyDown(err)) throw proxyDownError()
    throw new Error(err?.response?.data?.error || err?.message || '请求失败，请稍后重试')
  }
}

/**
 * 流式对话（经本地代理转发）：逐段回调增量文本，返回完整回复。
 * 浏览器端只能用 fetch（axios 基于 XHR，读不到响应流）。
 */
export async function chatWithModelStream(providerId, messages, onDelta) {
  const body = buildProxyBody(providerId, messages)

  let response
  try {
    response = await fetch(`${PROXY_BASE}/api/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw proxyDownError()
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(`代理请求失败（HTTP ${response.status}）${text ? `：${text.slice(0, 120)}` : ''}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let full = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const incoming = line.trim()
      if (!incoming.startsWith('data:')) continue

      const data = incoming.slice(5).trim()
      if (data === '[DONE]') continue

      let chunk
      try {
        chunk = JSON.parse(data)
      } catch {
        continue // 单个分片解析失败时跳过，等待下一个分片
      }

      if (chunk.error) throw new Error(chunk.error)
      if (chunk.delta) {
        full += chunk.delta
        onDelta?.(chunk.delta)
      }
    }
  }

  return full
}
