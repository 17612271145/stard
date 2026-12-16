import { ref } from 'vue'
import axios from 'axios'

/** 本地模型代理服务地址（node server.js 启动），模型信息与 API Key 全部由服务端持有 */
const PROXY_BASE = import.meta.env.VITE_PROXY_BASE || 'http://localhost:3000'

/** 服务端查询接口返回的模型列表（页面展示的唯一来源），代理未启动时为空 */
export const serverModels = ref([])
export const modelsLoading = ref(false)

/** 「新增自定义」的模板入口，仅存在于前端 */
const customTemplate = {
  id: 'custom',
  name: '自定义',
  model: '',
  endpoint: '',
  desc: '任意 OpenAI 兼容接口',
}

// 历史版本曾把模型信息存在浏览器本地，这里做一次性清理
const LEGACY_KEYS = ['agent-provider-settings', 'agent-custom-models', 'agent-custom-provider']
LEGACY_KEYS.forEach((key) => localStorage.removeItem(key))

let fetchSeq = 0

/** 查询模型列表：内置（含覆盖配置）+ 配置文件自定义模型，均由服务端下发 */
export async function fetchModels() {
  const seq = ++fetchSeq
  modelsLoading.value = true
  try {
    const { data } = await axios.get(`${PROXY_BASE}/api/models`)
    if (seq !== fetchSeq) return // 已有更新的请求在途，丢弃过期响应
    serverModels.value = Array.isArray(data?.models) ? data.models : []
  } catch {
    if (seq !== fetchSeq) return
    serverModels.value = [] // 代理未启动或网络异常时置空
  } finally {
    if (seq === fetchSeq) modelsLoading.value = false
  }
}

function findServerModel(id) {
  return serverModels.value.find((item) => item.id === id)
}

/** 由配置弹窗累加出来的自定义模型 id */
export function isCustomModelId(id) {
  return id.startsWith('custom-')
}

/** 全部可选模型：服务端查询列表 + 「自定义」新增入口 */
export function getAllProviders() {
  return [...serverModels.value, { ...customTemplate }]
}

/** 配置弹窗回填用：返回服务端下发的当前生效信息（明文 Key 不回传，留空即沿用） */
export function getProviderSettings(id) {
  const base = findServerModel(id)
  return {
    name: id === 'custom' ? '' : (base?.name || ''),
    endpoint: base?.endpoint || '',
    model: base?.model || '',
    apiKey: '',
  }
}

/** 根据 id 取模型信息（全部来自服务端接口） */
export function getProvider(id) {
  if (id === 'custom') return { ...customTemplate }

  const base = findServerModel(id)
  if (!base) {
    // 列表尚未加载或 id 未知时的兜底
    return { id, name: id, model: '', endpoint: '', desc: '' }
  }
  return { ...base }
}

/** 服务端告知已配置（Key 在服务端）且接口与模型名齐全即视为可用 */
export function hasApiKey(provider) {
  if (!provider?.configured) return false
  return Boolean(provider.endpoint?.trim() && provider.model?.trim())
}

/**
 * 保存模型配置（内置模型为覆盖配置、自定义模型为新增/更新），全部写入服务端：
 * 模型信息写 models.config.json，API Key 写 .env.local。返回 { id, synced }。
 */
export async function saveModelConfig(id, settings) {
  const targetId = isCustomModelId(id) ? id : id === 'custom' ? null : id
  try {
    const { data } = await axios.post(`${PROXY_BASE}/api/models`, {
      id: targetId,
      name: settings.name?.trim() || '',
      endpoint: settings.endpoint,
      model: settings.model,
      apiKey: settings.apiKey,
    })
    return { id: data.model?.id || id, synced: true }
  } catch (err) {
    if (isProxyDown(err)) return { id, synced: false }
    throw new Error(err?.response?.data?.error || err?.message || '保存模型配置失败')
  }
}

/** 删除自定义模型（服务端配置文件记录） */
export async function deleteModel(id) {
  try {
    await axios.delete(`${PROXY_BASE}/api/models/${encodeURIComponent(id)}`)
    return { synced: true }
  } catch (err) {
    if (isProxyDown(err)) return { synced: false }
    throw new Error(err?.response?.data?.error || err?.message || '删除模型失败')
  }
}

/** 恢复内置模型默认配置：删除服务端的覆盖配置 */
export async function removeModelOverride(id) {
  try {
    await axios.delete(`${PROXY_BASE}/api/models/${encodeURIComponent(id)}/override`)
    return { synced: true }
  } catch (err) {
    if (isProxyDown(err)) return { synced: false }
    throw new Error(err?.response?.data?.error || err?.message || '恢复默认配置失败')
  }
}

/** 代理请求参数：只传模型选择，接口地址、模型名、Key 全部由服务端解析 */
function buildProxyBody(providerId, messages) {
  const provider = getProvider(providerId)
  if (provider.type === 'image') {
    throw new Error('当前选择的是文生图模型，请在顶部下拉切换为对话模型后再发送消息')
  }
  if (!hasApiKey(provider)) {
    throw new Error(
      `模型 ${provider.name} 尚未配置完整：请在配置弹窗完善接口地址与模型名，API Key 由服务端 .env.local 提供`,
    )
  }
  return { provider: providerId, messages }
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

/** 文生图（经本地代理按当前选中模型转发），返回 { url, model } */
export async function generateImage(providerId, prompt, size = '1024x1024') {
  const provider = getProvider(providerId)
  if (!hasApiKey(provider)) {
    throw new Error(
      `模型 ${provider.name} 尚未配置完整：请在配置弹窗完善接口地址与模型名，API Key 由服务端 .env.local 提供`,
    )
  }

  try {
    const { data } = await axios.post(
      `${PROXY_BASE}/api/image`,
      { provider: providerId, prompt, size },
      { timeout: 120_000 },
    )
    return data
  } catch (err) {
    if (isProxyDown(err)) throw proxyDownError()
    throw new Error(err?.response?.data?.error || err?.message || '图像生成失败，请稍后重试')
  }
}

/**
 * 文本转语音（经本地代理按当前选中模型转发）：音频生成为同步长任务，超时放宽到 5 分钟
 * 返回 { audioUrl, model, outputFormat, durationMs }
 */
export async function generateSpeech(
  providerId,
  text,
  { voice, voiceDescriptor, speed, volume, rawPrompt } = {},
) {
  const provider = getProvider(providerId)
  if (!hasApiKey(provider)) {
    throw new Error(
      `模型 ${provider.name} 尚未配置完整：请在配置弹窗完善接口地址与模型名，API Key 由服务端 .env.local 提供`,
    )
  }

  try {
    const { data } = await axios.post(
      `${PROXY_BASE}/api/tts`,
      { provider: providerId, text, voice, voiceDescriptor, speed, volume, rawPrompt },
      { timeout: 300_000 },
    )
    return data
  } catch (err) {
    if (isProxyDown(err)) throw proxyDownError()
    throw new Error(err?.response?.data?.error || err?.message || '语音合成失败，请稍后重试')
  }
}

/**
 * 图片理解：把图片（data URL）随提示词交给视觉模型，返回模型输出的文本。
 * 走本地代理 /api/chat，消息体为 OpenAI 视觉格式（text + image_url）。
 */
export async function analyzeImage(providerId, imageDataUrl, prompt) {
  const provider = getProvider(providerId)
  if (!hasApiKey(provider)) {
    throw new Error(
      `模型 ${provider.name} 尚未配置完整：请在配置弹窗完善接口地址与模型名，API Key 由服务端 .env.local 提供`,
    )
  }

  try {
    const { data } = await axios.post(
      `${PROXY_BASE}/api/chat`,
      {
        provider: providerId,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageDataUrl } },
            ],
          },
        ],
      },
      { timeout: 180_000 },
    )
    return data.content || ''
  } catch (err) {
    if (isProxyDown(err)) throw proxyDownError()
    throw new Error(err?.response?.data?.error || err?.message || '图片识别失败，请稍后重试')
  }
}
