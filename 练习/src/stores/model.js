import { computed, ref } from 'vue'
import {
  deleteModel,
  fetchModels,
  getAllProviders,
  getProvider,
  removeModelOverride,
  saveModelConfig,
} from '../api/llm'

const STORAGE_KEY = 'agent-provider'

/** 版本号：配置变化后触发所有视图刷新 */
export const configVersion = ref(0)

/** 全部可选模型（服务端接口下发 + 「自定义」新增入口），随配置变化刷新 */
export const allProviders = computed(() => {
  void configVersion.value
  return getAllProviders()
})

const saved = localStorage.getItem(STORAGE_KEY)

/** 全局选中的模型 id，写入 localStorage 持久化（列表加载完成后再校正有效性） */
export const currentProviderId = ref(saved && saved !== 'custom' ? saved : 'deepseek')

export const currentProvider = computed(() => {
  void configVersion.value
  return getProvider(currentProviderId.value)
})

export function setProviderId(id) {
  // 「自定义」是配置弹窗的新增入口，不是可选模型，禁止成为当前选中项
  if (id === 'custom' || !getAllProviders().some((item) => item.id === id)) return
  currentProviderId.value = id
  localStorage.setItem(STORAGE_KEY, id)
}

export const configDialogVisible = ref(false)
export const configProviderId = ref('deepseek')

export function openProviderConfig(id) {
  configProviderId.value = id
  configDialogVisible.value = true
}

/** 拉取最新模型列表并触发视图刷新 */
async function refreshModels() {
  await fetchModels()
  configVersion.value += 1
}

/** 保存模型配置（内置覆盖 / 自定义更新 / 新增自定义），全部持久化到服务端；返回 { id, synced } */
export async function saveProviderConfig(id, settings) {
  const saved = await saveModelConfig(id, settings)
  await refreshModels()
  return saved
}

/** 新增自定义模型并自动选中；返回 { id, synced } */
export async function addCustomModel(id, settings) {
  const saved = await saveProviderConfig(id, settings)
  setProviderId(saved.id)
  return saved
}

/** 删除自定义模型；返回 { synced } */
export async function deleteCustomModel(id) {
  const removed = await deleteModel(id)
  await refreshModels()
  if (currentProviderId.value === id) {
    const fallback = getAllProviders().find((item) => item.id !== 'custom')
    if (fallback) setProviderId(fallback.id)
  }
  return removed
}

/** 恢复内置模型默认配置（删除服务端覆盖配置）；返回 { synced } */
export async function resetProviderConfig(id) {
  const result = await removeModelOverride(id)
  await refreshModels()
  return result
}

// 启动时从服务端查询模型列表，页面展示的全部模型都来自该接口
refreshModels().then(() => {
  // 列表加载后校正选中项：缓存的模型已被删除时回退首个可用模型
  if (
    currentProviderId.value === 'custom' ||
    !getAllProviders().some((item) => item.id === currentProviderId.value)
  ) {
    const fallback = getAllProviders().find((item) => item.id !== 'custom')
    if (fallback) setProviderId(fallback.id)
  }
})
