<script setup>
import { ref } from 'vue'
import { Delete, MagicStick } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { currentProvider, currentProviderId } from '../stores/model'
import { generateImage } from '../api/llm'

const prompt = ref('')
const size = ref('1024x1024')
const loading = ref(false)
const images = ref([])
let nextId = 1

/** 调用代理接口生成图片，结果追加到网格（智谱 CogView-3-Flash） */
async function generate() {
  const text = prompt.value.trim()
  if (!text || loading.value) return

  loading.value = true
  try {
    const { url } = await generateImage(currentProviderId.value, text, size.value)
    images.value.unshift({ id: nextId++, url, prompt: text, size: size.value })
    ElMessage.success('图片生成成功')
  } catch (err) {
    ElMessage.error(err?.message || '图像生成失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

function clearResult() {
  images.value = []
}
</script>

<template>
  <div class="image-gen-page">
    <!-- 当前模型与生成参数 -->
    <el-card shadow="never" class="model-card">
      <template #header>
        <div class="model-head">
          <el-button size="small" text :icon="Delete" :disabled="loading" @click="clearResult">
            清空结果
          </el-button>
        </div>
      </template>

      <el-descriptions :column="1" size="small" border class="model-meta">
        <el-descriptions-item label="名称">{{ currentProvider.name || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="模型">{{ currentProvider.model || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="接口">{{ currentProvider.endpoint || '未设置' }}</el-descriptions-item>
      </el-descriptions>

      <div class="gen-options">
        <div class="option-item">
          <span class="option-label">图片尺寸</span>
          <el-select v-model="size" class="option-select" :disabled="loading">
            <el-option label="1024 × 1024（方形）" value="1024x1024" />
            <el-option label="1152 × 864（横版）" value="1152x864" />
            <el-option label="864 × 1152（竖版）" value="864x1152" />
          </el-select>
        </div>
      </div>
    </el-card>

    <!-- 生成结果 -->
    <section v-loading="loading" class="result">
      <div v-if="!images.length && !loading" class="empty">
        <el-empty description="输入提示词并点击生成，结果将展示在这里" :image-size="60" />
      </div>

      <div v-for="item in images" :key="item.id" class="result-item">
        <el-image
          class="result-img"
          :src="item.url"
          fit="cover"
          :preview-src-list="[item.url]"
          preview-teleported
          hide-on-click-modal
        />
        <p class="result-prompt" :title="item.prompt">{{ item.prompt }}</p>
      </div>
    </section>

    <!-- 提示词输入 -->
    <section class="composer">
      <el-input
        v-model="prompt"
        class="input"
        type="textarea"
        :rows="2"
        resize="none"
        placeholder="描述你想生成的图片内容（Enter 生成，Shift + Enter 换行）"
        :disabled="loading"
        @keydown.enter.exact.prevent="generate"
      />
      <el-button
        type="primary"
        class="send-btn"
        :icon="MagicStick"
        :loading="loading"
        :disabled="!prompt.trim()"
        @click="generate"
      >
        {{ loading ? '生成中' : '生成图片' }}
      </el-button>
    </section>
  </div>
</template>

<style scoped>
.image-gen-page {
  width: 100%;
}

.model-card {
  border-radius: 12px;
}

.model-head {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.model-meta {
  margin-bottom: 4px;
}

.model-meta :deep(.el-descriptions__label) {
  width: 70px;
}

.gen-options {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 16px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.option-label {
  font-size: 13px;
  color: var(--color-muted);
}

.option-select {
  width: 180px;
}

/* 与对话页 conversation 同款结果容器 */
.result {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
  min-height: 280px;
  max-height: 46vh;
  overflow-y: auto;
  margin: 20px 0;
  padding: 20px;
  background: var(--color-surface-soft);
  border-radius: 12px;
  align-content: start;
}

.empty {
  grid-column: 1 / -1;
  display: grid;
  place-items: center;
}

.result-item {
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.result-img {
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
  cursor: zoom-in;
}

.result-prompt {
  padding: 8px 10px;
  font-size: 12px;
  color: var(--color-muted);
  line-height: 1.5;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 与对话页 composer 同款输入区 */
.composer {
  display: flex;
  gap: 12px;
  align-items: flex-end;
}

.input {
  flex: 1;
}

.send-btn {
  height: 52px;
}
</style>
