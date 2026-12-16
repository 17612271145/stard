<script setup>
import { computed, ref } from 'vue'
import { Camera, Cpu, Delete, Headset } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { analyzeImage, generateSpeech, hasApiKey } from '../api/llm'
import { allProviders } from '../stores/model'

/** 识别提示词：要求模型只输出结构化 JSON，便于直接渲染 */
const VISION_PROMPT = `你是英语学习助手。请查看图片中的英文内容，从中挑选 6-10 个最值得学习的单词或短语，为每个词给出：
1. word：单词或短语
2. phonetic：音标（用 / 包裹）
3. meaning：中文释义
4. example：一个简洁的英文例句
5. translation：例句的中文翻译

只输出 JSON，不要任何解释、前后缀或 markdown 代码块，格式严格如下：
{"words":[{"word":"apple","phonetic":"/ˈæpl/","meaning":"苹果","example":"I ate an apple after lunch.","translation":"午饭后我吃了一个苹果。"}]}`

const MAX_FILE_MB = 10

const imageDataUrl = ref('')
const fileName = ref('')
const words = ref([])
const loading = ref(false)
const error = ref('')
const speakingKey = ref('')

/** 自动匹配系统中配置好的视觉对话模型（排除向量化模型） */
const visionModel = computed(() =>
  allProviders.value.find(
    (item) =>
      item.id !== 'custom' &&
      hasApiKey(item) &&
      /chat\/completions/i.test(item.endpoint || '') &&
      !/embedding/i.test(`${item.model} ${item.name}`) &&
      (item.type === 'vision' || /vision|vl|多模|图文/i.test(`${item.name} ${item.model}`)),
  ),
)

/** 自动匹配语音合成模型（排除背景音乐类模型） */
const speechModel = computed(() =>
  allProviders.value.find(
    (item) =>
      item.id !== 'custom' &&
      hasApiKey(item) &&
      !/音乐|music/i.test(item.name || '') &&
      (/seed-audio|tts|speech/i.test(item.model || '') || /语音|朗读/i.test(item.name || '')),
  ),
)

/** 压缩图片：最长边限制 1280，JPEG 质量 0.85，避免请求体过大 */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('图片解析失败，请换一张图片'))
      img.onload = () => {
        const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

async function handleFile(uploadFile) {
  const raw = uploadFile?.raw
  if (!raw) return
  if (!raw.type.startsWith('image/')) {
    ElMessage.warning('请选择图片文件')
    return
  }
  if (raw.size / 1024 / 1024 > MAX_FILE_MB) {
    ElMessage.warning(`图片不能超过 ${MAX_FILE_MB}MB`)
    return
  }

  try {
    imageDataUrl.value = await compressImage(raw)
    fileName.value = raw.name
    words.value = []
    error.value = ''
  } catch (err) {
    ElMessage.error(err?.message || '图片读取失败')
  }
}

function resetImage() {
  imageDataUrl.value = ''
  fileName.value = ''
  words.value = []
  error.value = ''
}

/** 从模型输出中提取 JSON（兼容前后多余文字与 markdown 代码块） */
function parseWords(raw) {
  const text = String(raw || '').trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) throw new Error('模型返回的内容不是有效 JSON')

  let data
  try {
    data = JSON.parse(text.slice(start, end + 1))
  } catch {
    throw new Error('模型返回的 JSON 解析失败，请重试')
  }

  return (Array.isArray(data?.words) ? data.words : [])
    .filter((item) => item && item.word)
    .map((item) => ({
      word: String(item.word).trim(),
      phonetic: String(item.phonetic || '').trim(),
      meaning: String(item.meaning || '').trim(),
      example: String(item.example || '').trim(),
      translation: String(item.translation || '').trim(),
    }))
}

function describeError(err) {
  const message = err?.message || '图片识别失败，请稍后重试'
  if (/does not exist|not have access|ModelNotOpen|not open/i.test(message)) {
    return `${message}（该视觉模型未开通或无权限，请在火山方舟控制台开通后，到配置弹窗把「图文模型」的模型 ID 改成已开通的版本）`
  }
  return message
}

async function recognize() {
  if (loading.value) return
  if (!imageDataUrl.value) {
    ElMessage.warning('请先上传或拍摄一张图片')
    return
  }
  if (!visionModel.value) {
    ElMessage.warning('未找到可用的图文模型，请先配置视觉对话模型（接口为 /chat/completions）')
    return
  }

  loading.value = true
  error.value = ''
  words.value = []
  try {
    const raw = await analyzeImage(visionModel.value.id, imageDataUrl.value, VISION_PROMPT)
    words.value = parseWords(raw)
    if (!words.value.length) {
      throw new Error('图片中没有识别到可学习的英文单词，请换一张更清晰的图片')
    }
    ElMessage.success(`识别到 ${words.value.length} 个单词`)
  } catch (err) {
    error.value = describeError(err)
  } finally {
    loading.value = false
  }
}

/** 朗读：调用语音模型生成音频后直接播放 */
async function speak(text, key) {
  const content = String(text || '').trim()
  if (!content) return
  if (!speechModel.value) {
    ElMessage.warning('未找到可用的语音模型，请先在配置弹窗配置语音合成模型')
    return
  }

  speakingKey.value = key
  try {
    const { audioUrl } = await generateSpeech(speechModel.value.id, content)
    await new Audio(audioUrl).play()
  } catch (err) {
    ElMessage.error(err?.message || '朗读失败，请稍后重试')
  } finally {
    speakingKey.value = ''
  }
}
</script>

<template>
  <div class="photo-words-page">
    <!-- 本页实际使用的模型（只读） -->
    <el-card shadow="never" class="model-card">
      <div class="model-bar">
        <el-icon class="model-icon"><Cpu /></el-icon>
        <span class="model-label">图文理解</span>
        <template v-if="visionModel">
          <span class="model-name">{{ visionModel.name }}</span>
          <span class="model-sep">·</span>
          <span class="model-id">{{ visionModel.model }}</span>
        </template>
        <span v-else class="model-missing">未找到视觉对话模型</span>

        <span class="model-divider" />

        <el-icon class="model-icon"><Headset /></el-icon>
        <span class="model-label">语音朗读</span>
        <template v-if="speechModel">
          <span class="model-name">{{ speechModel.name }}</span>
          <span class="model-sep">·</span>
          <span class="model-id">{{ speechModel.model }}</span>
        </template>
        <span v-else class="model-missing">未找到语音模型</span>
      </div>
    </el-card>

    <el-card shadow="never" class="upload-card">
      <template #header>
        <div class="card-head">
          <span class="page-title">拍照记单词</span>
          <el-tag v-if="words.length" size="small" type="success" effect="plain">
            识别到 {{ words.length }} 个单词
          </el-tag>
        </div>
      </template>

      <p class="intro">
        拍摄或上传一张包含英文的图片，视觉模型会识别其中的单词并生成音标、释义与例句，点击喇叭即可朗读。
      </p>

      <el-upload
        v-if="!imageDataUrl"
        class="uploader"
        action="#"
        drag
        accept="image/*"
        :auto-upload="false"
        :show-file-list="false"
        :on-change="handleFile"
      >
        <el-icon class="upload-icon"><Camera /></el-icon>
        <div class="upload-text">将图片拖到此处，或<em>点击拍照 / 选择图片</em></div>
        <template #tip>
          <div class="upload-tip">支持 JPG、PNG、HEIC，单张不超过 10MB</div>
        </template>
      </el-upload>

      <div v-else class="preview-row">
        <el-image
          :src="imageDataUrl"
          fit="contain"
          class="preview"
          :preview-src-list="[imageDataUrl]"
          preview-teleported
        />
        <div class="preview-info">
          <span class="preview-name">{{ fileName }}</span>
          <div class="preview-actions">
            <el-button size="small" :icon="Delete" :disabled="loading" @click="resetImage">
              重新选择
            </el-button>
            <el-button
              type="primary"
              size="small"
              :icon="Camera"
              :loading="loading"
              @click="recognize"
            >
              {{ loading ? '识别中…' : '开始识别' }}
            </el-button>
          </div>
          <span class="actions-tip">识别约需 5-20 秒</span>
        </div>
      </div>

      <el-alert v-if="error" class="error" :title="error" type="error" show-icon :closable="false" />
    </el-card>

    <section v-loading="loading" class="result">
      <div v-if="!words.length && !loading" class="empty">
        <el-empty description="识别出的单词、释义与例句将展示在这里" :image-size="60" />
      </div>

      <div v-else class="word-list">
        <article v-for="(item, index) in words" :key="`${item.word}-${index}`" class="word-card">
          <div class="word-head">
            <span class="word-text">{{ item.word }}</span>
            <span v-if="item.phonetic" class="word-phonetic">{{ item.phonetic }}</span>
            <el-button
              class="word-speak"
              size="small"
              text
              :icon="Headset"
              :loading="speakingKey === `word-${index}`"
              @click="speak(item.word, `word-${index}`)"
            >
              读单词
            </el-button>
          </div>
          <p v-if="item.meaning" class="word-meaning">{{ item.meaning }}</p>
          <template v-if="item.example">
            <p class="word-example">{{ item.example }}</p>
            <p v-if="item.translation" class="word-translation">{{ item.translation }}</p>
            <el-button
              size="small"
              text
              :icon="Headset"
              :loading="speakingKey === `example-${index}`"
              @click="speak(item.example, `example-${index}`)"
            >
              读例句
            </el-button>
          </template>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.photo-words-page {
  width: 100%;
}

.model-card {
  margin-bottom: 20px;
  border-radius: 12px;
}

.model-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13px;
}

.model-icon {
  font-size: 16px;
  color: var(--color-primary);
}

.model-label {
  color: var(--color-muted);
}

.model-name {
  font-weight: 600;
  color: #2c3e50;
}

.model-sep {
  color: #c8ced6;
}

.model-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #6b7686;
}

.model-divider {
  width: 1px;
  height: 14px;
  margin: 0 6px;
  background: var(--color-border);
}

.model-missing {
  font-size: 12px;
  color: #e6a23c;
}

.upload-card {
  border-radius: 12px;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.page-title {
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.intro {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-muted);
}

.uploader :deep(.el-upload-dragger) {
  padding: 28px 20px;
  border-radius: 10px;
}

.upload-icon {
  font-size: 26px;
  color: var(--color-muted);
}

.upload-text {
  margin-top: 8px;
  font-size: 13px;
  color: #5c6b7a;
}

.upload-text em {
  font-style: normal;
  color: var(--color-primary);
}

.upload-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #9aa3af;
}

.preview-row {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.preview {
  flex-shrink: 0;
  width: 200px;
  height: 140px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.preview-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.preview-name {
  font-size: 13px;
  color: #4a5568;
  word-break: break-all;
}

.preview-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.actions-tip {
  font-size: 12px;
  color: var(--color-muted);
}

.error {
  margin-top: 14px;
}

.result {
  min-height: 240px;
  margin-top: 20px;
  padding: 20px;
  background: var(--color-surface-soft);
  border-radius: 12px;
}

.empty {
  display: grid;
  place-items: center;
  min-height: 200px;
}

.word-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.word-card {
  padding: 14px 16px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.word-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.word-text {
  font-size: 18px;
  font-weight: 700;
  color: #2c3e50;
}

.word-phonetic {
  font-size: 13px;
  color: #8a94a6;
}

.word-speak {
  margin-left: auto;
}

.word-meaning {
  margin: 6px 0 0;
  font-size: 14px;
  color: #2c3e50;
}

.word-example {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: #4a5568;
}

.word-translation {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--color-muted);
}

@media (max-width: 640px) {
  .preview-row {
    flex-direction: column;
  }

  .preview {
    width: 100%;
    height: 180px;
  }
}
</style>
