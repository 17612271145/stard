<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getProvider,
  getProviderSettings,
  hasProviderSettings,
  isCustomModelId,
} from '../api/llm'
import {
  addCustomModel,
  configDialogVisible,
  configProviderId,
  configVersion,
  deleteCustomModel,
  resetProviderConfig,
  saveProviderConfig,
} from '../stores/model'

// 用 computed 包装，避免 v-model 直接绑定外部导入的 ref
const visible = computed({
  get: () => configDialogVisible.value,
  set: (value) => (configDialogVisible.value = value),
})

const formRef = ref(null)
const title = ref('')
const endpoint = ref('')
const model = ref('')
const apiKey = ref('')
const form = computed(() => ({
  name: title.value,
  endpoint: endpoint.value,
  model: model.value,
  apiKey: apiKey.value,
}))

function fillForm(id) {
  const settings = getProviderSettings(id)
  title.value = settings.name ?? ''
  endpoint.value = settings.endpoint
  model.value = settings.model
  apiKey.value = settings.apiKey
}

const providerName = computed(() => {
  void configVersion.value
  return getProvider(configProviderId.value).name
})

/** 「自定义」模板用于新增，custom-xxx 为已保存的自定义项 */
const isCustomTarget = computed(
  () => configProviderId.value === 'custom' || isCustomModelId(configProviderId.value),
)
const isSavedCustom = computed(() => isCustomModelId(configProviderId.value))

const overridden = computed(() => {
  void configVersion.value
  return hasProviderSettings(configProviderId.value)
})

const rules = {
  endpoint: [
    { required: true, message: '请输入接口地址', trigger: 'blur' },
    { type: 'url', message: '请输入完整的 http(s) 地址', trigger: 'blur' },
  ],
  model: [{ required: true, message: '请输入模型名称', trigger: 'blur' }],
}

// 每次打开都读取当前生效配置
watch(visible, (open) => {
  if (!open) return
  fillForm(configProviderId.value)
  formRef.value?.clearValidate()
})

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const settings = {
    name: title.value.trim(),
    endpoint: endpoint.value.trim(),
    model: model.value.trim(),
    apiKey: apiKey.value.trim(),
  }

  if (isCustomTarget.value) {
    // 模板项保存后在列表累加一条；已有自定义项则原地更新
    const saved = await addCustomModel(configProviderId.value, settings)
    visible.value = false
    ElMessage.success(
      saved.synced
        ? isSavedCustom.value
          ? '自定义模型已更新，并写入服务端配置文件'
          : '已添加到模型列表，并写入服务端配置文件'
        : '代理未启动，已暂存到浏览器本地',
    )
    return
  }

  saveProviderConfig(configProviderId.value, settings)
  visible.value = false
  ElMessage.success(`${providerName.value} 配置已保存到本地浏览器`)
}

function reset() {
  resetProviderConfig(configProviderId.value)
  fillForm(configProviderId.value)
  formRef.value?.clearValidate()
  ElMessage.success('已恢复默认配置')
}

async function removeCustom() {
  const removed = await deleteCustomModel(configProviderId.value)
  visible.value = false
  ElMessage.success(removed.synced ? '已删除该自定义模型' : '已从浏览器移除（服务端暂不可达）')
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="`模型配置 · ${providerName}`"
    width="520px"
    :close-on-click-modal="false"
    class="model-config-dialog"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="模型标题" prop="name">
        <el-input v-model="title" placeholder="展示在模型列表与下拉中的名称" clearable />
        <span class="field-hint">留空则使用模型名称作为标题</span>
      </el-form-item>
      <el-form-item label="接口地址" prop="endpoint">
        <el-input v-model="endpoint" placeholder="https://.../chat/completions" clearable />
      </el-form-item>
      <el-form-item label="模型名称" prop="model">
        <el-input v-model="model" placeholder="例如 qwen-plus" clearable />
      </el-form-item>
      <el-form-item label="API Key" prop="apiKey">
        <el-input
          v-model="apiKey"
          type="password"
          show-password
          placeholder="sk-..."
          clearable
        />
        <span class="field-hint">留空则使用 .env.local 中配置的默认 Key</span>
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-button v-if="overridden && !isCustomTarget" type="danger" plain @click="reset">
          恢复默认
        </el-button>
        <el-button v-if="isSavedCustom" type="danger" plain @click="removeCustom">
          删除模型
        </el-button>
        <span class="footer-spacer" />
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" @click="submit">
          {{ isCustomTarget && !isSavedCustom ? '添加模型' : '保存配置' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.field-hint {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--color-muted);
}

.dialog-footer {
  display: flex;
  align-items: center;
  gap: 12px;
}

.footer-spacer {
  flex: 1;
}
</style>
