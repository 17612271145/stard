import axios from 'axios'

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

/** 新增或更新一条自定义模型，返回最终的模型 id */
export function saveCustomModel(id, settings) {
  const list = loadCustomModels()
  const name = settings.name?.trim() || settings.model.trim() || '自定义模型'

  if (id === 'custom' || !list.some((item) => item.id === id)) {
    const newId = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    list.push({ id: newId, ...settings, name, desc: '自定义接口' })
    localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(list))
    // 模板项保持为「新增入口」，不再残留上一次填写的配置
    clearProviderSettings('custom')
    return newId
  }

  const next = list.map((item) => (item.id === id ? { ...item, ...settings, name } : item))
  localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(next))
  return id
}

export function removeCustomModel(id) {
  const list = loadCustomModels().filter((item) => item.id !== id)
  localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(list))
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

export function hasApiKey(provider) {
  return Boolean(provider.apiKey?.trim() && provider.endpoint?.trim() && provider.model?.trim())
}

/** 统一发起对话请求，返回助手回复文本 */
export async function chatWithModel(providerId, messages) {
  const provider = getProvider(providerId)
  if (!hasApiKey(provider)) {
    throw new Error(`请先在配置弹窗中设置 ${provider.name} 的接口地址、模型名和 API Key`)
  }

  const { data } = await axios.post(
    provider.endpoint,
    { model: provider.model, messages, stream: false },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.apiKey}`,
      },
      timeout: 60_000,
    },
  )

  return data.choices[0].message.content
}

/**
 * 流式对话：逐段回调增量文本，返回完整回复。
 * 浏览器端只能用 fetch（axios 基于 XHR，读不到响应流），无法换成 axios。
 */
export async function chatWithModelStream(providerId, messages, onDelta) {
  const provider = getProvider(providerId)
  if (!hasApiKey(provider)) {
    throw new Error(`请先在配置弹窗中设置 ${provider.name} 的接口地址、模型名和 API Key`)
  }

  const response = await fetch(provider.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({ model: provider.model, messages, stream: true }),
  })

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw new Error(`请求失败（HTTP ${response.status}）${text ? `：${text.slice(0, 120)}` : ''}`)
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

      try {
        const delta = JSON.parse(data).choices?.[0]?.delta?.content
        if (delta) {
          full += delta
          onDelta?.(delta)
        }
      } catch {
        // 单个分片解析失败时跳过，等待下一个分片
      }
    }
  }

  return full
}
