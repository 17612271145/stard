<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getProvider,
  getProviderSettings,
  isCustomModelId,
} from '../api/llm'
import {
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
  return Boolean(getProvider(configProviderId.value)?.overridden)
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

  // 内置模型保存覆盖配置、自定义模型新增/更新，全部持久化到服务端
  try {
    const saved = await saveProviderConfig(configProviderId.value, settings)
    if (!saved.synced) {
      ElMessage.error('代理未启动，配置未能保存到服务端，请先执行 npm run dev')
      return
    }

    visible.value = false
    if (isCustomTarget.value) {
      ElMessage.success(isSavedCustom.value ? '自定义模型已更新' : '已添加到模型列表')
    } else {
      ElMessage.success(`${providerName.value} 配置已保存到服务端`)
    }
  } catch (err) {
    ElMessage.error(err?.message || '保存模型配置失败')
  }
}

async function reset() {
  try {
    const result = await resetProviderConfig(configProviderId.value)
    if (!result.synced) {
      ElMessage.error('代理未启动，恢复默认失败')
      return
    }
    fillForm(configProviderId.value)
    formRef.value?.clearValidate()
    ElMessage.success('已恢复默认配置')
  } catch (err) {
    ElMessage.error(err?.message || '恢复默认配置失败')
  }
}

async function removeCustom() {
  try {
    const removed = await deleteCustomModel(configProviderId.value)
    if (!removed.synced) {
      ElMessage.error('代理未启动，删除失败')
      return
    }
    visible.value = false
    ElMessage.success('已删除该自定义模型')
  } catch (err) {
    ElMessage.error(err?.message || '删除模型失败')
  }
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
