import { computed, ref } from 'vue'
import {
  clearProviderSettings,
  getAllProviders,
  getProvider,
  removeCustomModel,
  saveCustomModel,
  saveProviderSettings,
  type CustomSettings,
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

export function setProviderId(id: string) {
  if (!getAllProviders().some((item) => item.id === id)) return
  currentProviderId.value = id
  localStorage.setItem(STORAGE_KEY, id)
}

/** 配置弹窗状态：任意页面都能打开，可指定要配置的模型 */
export const configDialogVisible = ref(false)
export const configProviderId = ref<string>('deepseek')

export function openProviderConfig(id: string) {
  configProviderId.value = id
  configDialogVisible.value = true
}

/** 内置模型：覆盖式保存到本地缓存 */
export function saveProviderConfig(id: string, settings: CustomSettings) {
  saveProviderSettings(id, settings)
  configVersion.value += 1
}

/** 自定义模型：模板项保存后新增一条，已有项则更新，并自动选中 */
export function addCustomModel(id: string, settings: CustomSettings): string {
  const finalId = saveCustomModel(id, settings)
  configVersion.value += 1
  setProviderId(finalId)
  return finalId
}

export function deleteCustomModel(id: string) {
  removeCustomModel(id)
  configVersion.value += 1
  if (currentProviderId.value === id) setProviderId('deepseek')
}

export function resetProviderConfig(id: string) {
  clearProviderSettings(id)
  configVersion.value += 1
}
