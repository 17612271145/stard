<script setup>
import { computed, nextTick, ref } from 'vue'
import { Delete, Loading, Promotion, Setting } from '@element-plus/icons-vue'
import { chatWithModelStream, hasApiKey } from '../api/llm'
import {
  currentProvider,
  currentProviderId,
  openProviderConfig,
} from '../stores/model'

const input = ref('')
const messages = ref([])
const loading = ref(false)
const error = ref('')
let nextId = 1

const configured = computed(() => hasApiKey(currentProvider.value))

function clearChat() {
  messages.value = []
  error.value = ''
}

function scrollToEnd() {
  nextTick(() => {
    const box = document.querySelector('.stream-page .conversation')
    if (box) box.scrollTop = box.scrollHeight
  })
}

/** 流式对话：请求细节在 api 层，这里只负责气泡展示与滚动 */
async function send() {
  const content = input.value.trim()
  if (!content || loading.value) return

  error.value = ''
  messages.value.push({ id: nextId++, role: 'user', content })
  const replyId = nextId++
  messages.value.push({ id: replyId, role: 'assistant', content: '' })
  input.value = ''
  loading.value = true
  scrollToEnd()

  const payload = [
    { role: 'system', content: 'You are a helpful assistant.' },
    ...messages.value
      .filter((item) => item.role === 'user' || item.content)
      .map((item) => ({ role: item.role, content: item.content })),
  ]

  try {
    await chatWithModelStream(currentProviderId.value, payload, (delta) => {
      const target = messages.value.find((item) => item.id === replyId)
      if (target) target.content += delta
      scrollToEnd()
    })

    const target = messages.value.find((item) => item.id === replyId)
    if (target && !target.content) {
      target.content = '（模型没有返回内容）'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '请求失败，请稍后重试'
  } finally {
    loading.value = false
    scrollToEnd()
  }
}
</script>

<template>
  <div class="stream-page">
    <!-- 当前模型信息 -->
    <el-card shadow="never" class="model-card">
      <template #header>
        <div class="model-head">
          <el-button size="small" text :icon="Delete" @click="clearChat">清空对话</el-button>
        </div>
      </template>

      <el-descriptions :column="1" size="small" border class="model-meta">
        <el-descriptions-item label="名称">{{ currentProvider.name || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="模型">{{ currentProvider.model || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="接口">{{ currentProvider.endpoint || '未设置' }}</el-descriptions-item>
      </el-descriptions>

      <el-alert v-if="!configured" type="warning" :closable="false" show-icon class="config-hint">
        <div class="config-hint-body">
          <span>当前模型尚未配置接口地址、模型名与 API Key，配置会临时保存在浏览器本地。</span>
          <el-button
            size="small"
            type="primary"
            plain
            :icon="Setting"
            @click="openProviderConfig(currentProviderId)"
          >
            去配置
          </el-button>
        </div>
      </el-alert>
    </el-card>

    <!-- 对话消息 -->
    <section class="conversation">
      <div v-if="messages.length === 0 && !loading" class="empty">
        <el-empty description="输入问题，回复将逐字流式输出" :image-size="60" />
      </div>

      <div v-for="item in messages" :key="item.id" class="bubble-row" :class="item.role">
        <el-avatar
          :size="30"
          class="avatar"
          :style="{ background: item.role === 'user' ? 'var(--color-primary)' : '#b0b7c3' }"
        >
          {{ item.role === 'user' ? '我' : 'AI' }}
        </el-avatar>
        <div v-if="item.content" class="bubble">{{ item.content }}</div>
        <div v-else-if="item.role === 'assistant'" class="bubble thinking">
          <el-icon class="is-loading"><Loading /></el-icon> 生成中…
        </div>
      </div>
    </section>

    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="error" />

    <!-- 输入区 -->
    <section class="composer">
      <el-input
        v-model="input"
        class="input"
        type="textarea"
        :rows="2"
        resize="none"
        placeholder="输入你想问的问题（Enter 发送，Shift + Enter 换行）"
        :disabled="loading"
        @keydown.enter.exact.prevent="send"
      />
      <el-button
        type="primary"
        class="send-btn"
        :icon="Promotion"
        :loading="loading"
        :disabled="!input.trim()"
        @click="send"
      >
        {{ loading ? '生成中' : '发送' }}
      </el-button>
    </section>
  </div>
</template>

<style scoped>
.stream-page {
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

.config-hint {
  margin-top: 16px;
}

.config-hint-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
  line-height: 1.6;
}

.conversation {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 280px;
  max-height: 46vh;
  overflow-y: auto;
  margin: 20px 0;
  padding: 20px;
  background: var(--color-surface-soft);
  border-radius: 12px;
}

.empty {
  margin: auto;
}

.bubble-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.bubble-row.user {
  flex-direction: row-reverse;
}

.avatar {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
}

.bubble {
  max-width: 76%;
  padding: 10px 14px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--color-text);
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 4px 12px 12px 12px;
  white-space: pre-wrap;
  word-break: break-word;
}

.bubble-row.user .bubble {
  background: var(--color-primary-soft);
  border-color: #ffd7ba;
  border-radius: 12px 4px 12px 12px;
}

.thinking {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--color-muted);
}

.error {
  margin-bottom: 12px;
}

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

@media (max-width: 640px) {
  .config-hint-body {
    flex-direction: column;
    align-items: flex-start;
  }

  .bubble {
    max-width: 88%;
  }
}
</style>
