<script setup>
import { ref } from 'vue'
import { Delete, MagicStick } from '@element-plus/icons-vue'
import { currentProvider } from '../stores/model'

// TODO: 文生图逻辑待补充（接口调用、结果渲染、参数校验等）
const prompt = ref('')
const size = ref('1024x1024')
const loading = ref(false)
const images = ref([])

function generate() {
  // TODO: 调用文生图接口，将生成结果写入 images
}

function clearResult() {
  images.value = []
}
</script>

<template>
  <div class="image-gen-page">
    <!-- 生成参数 -->
    <el-card shadow="never" class="model-card">
      <template #header>
        <div class="model-head">
          <el-button size="small" text :icon="Delete" @click="clearResult">清空结果</el-button>
        </div>
      </template>

      <el-descriptions :column="1" size="small" border class="model-meta">
        <el-descriptions-item label="模型">{{ currentProvider.model || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="接口">{{ currentProvider.endpoint || '未设置' }}</el-descriptions-item>
      </el-descriptions>

      <div class="gen-options">
        <div class="option-item">
          <span class="option-label">图片尺寸</span>
          <el-select v-model="size" class="option-select">
            <el-option label="1024 × 1024" value="1024x1024" />
            <el-option label="768 × 512" value="768x512" />
            <el-option label="512 × 768" value="512x768" />
          </el-select>
        </div>
      </div>
    </el-card>

    <!-- 生成结果 -->
    <section class="result">
      <div v-if="!images.length && !loading" class="empty">
        <el-empty description="输入提示词并点击生成，结果将展示在这里" :image-size="60" />
      </div>
      <!-- TODO: 生成结果网格待补充，images 有数据后逐张渲染 -->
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
  width: 160px;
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
  place-items: center;
}

.empty {
  grid-column: 1 / -1;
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
