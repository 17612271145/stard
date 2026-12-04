<script setup>
import { ref } from 'vue'
import { Download, MagicStick } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { currentProvider, currentProviderId } from '../stores/model'
import { generateSpeech } from '../api/llm'

/** 常见豆包音色；音色 ID 可在火山引擎控制台「语音技术-音色管理」查询，也支持手动输入 */
const voiceOptions = [
  { label: '灿灿 · 女声（默认）', value: 'zh_female_cancan_mars_bigtts' },
  { label: '北京小爷 · 男声', value: 'zh_male_beijingxiaoye_mars_bigtts' },
]

const speedOptions = [
  { label: '0.8x（慢速）', value: 0.8 },
  { label: '1.0x（正常）', value: 1.0 },
  { label: '1.2x（快速）', value: 1.2 },
  { label: '1.5x（更快）', value: 1.5 },
]

const volumeOptions = [
  { label: '0.8（偏低）', value: 0.8 },
  { label: '1.0（标准）', value: 1.0 },
  { label: '1.2（偏高）', value: 1.2 },
]

const text = ref('')
const voice = ref(voiceOptions[0].value)
const speed = ref(1.0)
const volume = ref(1.0)
const loading = ref(false)
const results = ref([])
let nextId = 1

/** 调用代理接口合成语音，结果追加到列表（经服务端转发火山方舟 audio/speech） */
async function synthesize() {
  const content = text.value.trim()
  if (!content || loading.value) return

  loading.value = true
  try {
    const { audioUrl, model } = await generateSpeech(currentProviderId.value, content, {
      voice: voice.value,
      speed: speed.value,
      volume: volume.value,
    })
    results.value.unshift({ id: nextId++, audioUrl, text: content, model })
    ElMessage.success('语音合成成功')
  } catch (err) {
    ElMessage.error(err?.message || '语音合成失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

function clearResult() {
  results.value = []
}
</script>

<template>
  <div class="tts-page">
    <!-- 当前模型与合成参数 -->
    <el-card shadow="never" class="model-card">
      <template #header>
        <div class="model-head">
          <span class="page-title">文本转语音</span>
          <el-button size="small" text :icon="Download" :disabled="loading" @click="clearResult">
            清空结果
          </el-button>
        </div>
      </template>

      <el-descriptions :column="1" size="small" border class="model-meta">
        <el-descriptions-item label="名称">{{ currentProvider.name || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="模型">{{ currentProvider.model || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="接口">{{ currentProvider.endpoint || '未设置' }}</el-descriptions-item>
      </el-descriptions>

      <div class="tts-options">
        <div class="option-item">
          <span class="option-label">音色</span>
          <el-tooltip
            content="音色 ID 可在火山引擎控制台「语音技术-音色管理」查询，支持下拉选择或手动输入"
            placement="top"
          >
            <el-select
              v-model="voice"
              class="option-select"
              filterable
              allow-create
              default-first-option
              :disabled="loading"
            >
              <el-option
                v-for="item in voiceOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-tooltip>
        </div>
        <div class="option-item">
          <span class="option-label">语速</span>
          <el-select v-model="speed" class="option-narrow" :disabled="loading">
            <el-option
              v-for="item in speedOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="option-item">
          <span class="option-label">音量</span>
          <el-select v-model="volume" class="option-narrow" :disabled="loading">
            <el-option
              v-for="item in volumeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
      </div>
    </el-card>

    <!-- 合成结果 -->
    <section v-loading="loading" class="result">
      <div v-if="!results.length && !loading" class="empty">
        <el-empty description="输入文本并点击开始合成，结果将展示在这里" :image-size="60" />
      </div>

      <div v-for="item in results" :key="item.id" class="result-item">
        <audio class="audio-player" :src="item.audioUrl" controls preload="metadata" />
        <p class="result-text" :title="item.text">{{ item.text }}</p>
        <div class="result-meta">
          <span class="meta-info">{{ item.model }}</span>
          <a class="download-link" :href="item.audioUrl" :download="`speech-${item.id}.mp3`">
            <el-icon><Download /></el-icon>
            下载 MP3
          </a>
        </div>
      </div>
    </section>

    <!-- 文本输入 -->
    <section class="composer">
      <el-input
        v-model="text"
        class="input"
        type="textarea"
        :rows="2"
        resize="none"
        maxlength="2000"
        show-word-limit
        placeholder="输入要转换为语音的文本（Enter 合成，Shift + Enter 换行，单次最多 2000 字）"
        :disabled="loading"
        @keydown.enter.exact.prevent="synthesize"
      />
      <el-button
        type="primary"
        class="send-btn"
        :icon="MagicStick"
        :loading="loading"
        :disabled="!text.trim()"
        @click="synthesize"
      >
        {{ loading ? '合成中' : '开始合成' }}
      </el-button>
    </section>
  </div>
</template>

<style scoped>
.tts-page {
  width: 100%;
}

.model-card {
  border-radius: 12px;
}

.model-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.page-title {
  margin-right: auto;
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.model-meta {
  margin-bottom: 4px;
}

.model-meta :deep(.el-descriptions__label) {
  width: 70px;
}

.tts-options {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 16px;
  flex-wrap: wrap;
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
  width: 220px;
}

.option-narrow {
  width: 140px;
}

/* 结果容器：单列卡片列表 */
.result {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  min-height: 240px;
  max-height: 46vh;
  overflow-y: auto;
  margin: 20px 0;
  padding: 20px;
  background: var(--color-surface-soft);
  border-radius: 12px;
  align-content: start;
}

.empty {
  display: grid;
  place-items: center;
}

.result-item {
  padding: 14px 16px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.audio-player {
  display: block;
  width: 100%;
  height: 40px;
}

.result-text {
  margin: 10px 0 8px;
  font-size: 13px;
  color: #5c6b7a;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.result-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.meta-info {
  margin-right: auto;
  font-size: 12px;
  color: #9aa3af;
}

.download-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--color-primary, #ff6a00);
  text-decoration: none;
}

.download-link:hover {
  text-decoration: underline;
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
