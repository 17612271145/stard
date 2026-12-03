import { computed, ref } from 'vue'
import {
  clearProviderSettings,
  getAllProviders,
  getProvider,
  removeCustomModel,
  saveCustomModel,
  saveProviderSettings,
  syncServerModels,
} from '../api/llm'

const STORAGE_KEY = 'agent-provider'

/** 版本号：配置变化后触发所有视图刷新 */
export const configVersion = ref(0)

/** 全部可选模型（内置 + 累加的自定义模型），随配置变化刷新 */
export const allProviders = computed(() => {
  void configVersion.value
  return getAllProviders()
})

const saved = localStorage.getItem(STORAGE_KEY)

/** 全局选中的模型 id，写入 localStorage 持久化 */
export const currentProviderId = ref(
  saved && getAllProviders().some((item) => item.id === saved) ? saved : 'deepseek',
)

export const currentProvider = computed(() => {
  void configVersion.value
  return getProvider(currentProviderId.value)
})

export function setProviderId(id) {
  if (!getAllProviders().some((item) => item.id === id)) return
  currentProviderId.value = id
  localStorage.setItem(STORAGE_KEY, id)
}

/** 配置弹窗状态：任意页面都能打开，可指定要配置的模型 */
export const configDialogVisible = ref(false)
export const configProviderId = ref('deepseek')

export function openProviderConfig(id) {
  configProviderId.value = id
  configDialogVisible.value = true
}

/** 内置模型：覆盖式保存到本地缓存 */
export function saveProviderConfig(id, settings) {
  saveProviderSettings(id, settings)
  configVersion.value += 1
}

/** 自定义模型：模板项保存后新增一条，已有项则更新，并自动选中；返回 { id, synced } */
export async function addCustomModel(id, settings) {
  const saved = await saveCustomModel(id, settings)
  configVersion.value += 1
  setProviderId(saved.id)
  return saved
}

export async function deleteCustomModel(id) {
  const removed = await removeCustomModel(id)
  configVersion.value += 1
  if (currentProviderId.value === id) setProviderId('deepseek')
  return removed
}

export function resetProviderConfig(id) {
  clearProviderSettings(id)
  configVersion.value += 1
}

// 启动时尝试从服务端 models.config.json 恢复自定义模型（代理可用时）
syncServerModels().then((changed) => {
  if (changed) configVersion.value += 1
})
