<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { chatWithDeepseek, type ChatMessage } from '../api/deepseek'

const router = useRouter()

const input = ref('')
const reply = ref('')
const loading = ref(false)
const error = ref('')

async function send() {
  const content = input.value.trim()
  if (!content || loading.value) return

  loading.value = true
  reply.value = ''
  error.value = ''

  const messages: ChatMessage[] = [
    { role: 'system', content: 'You are a helpful assistant.' },
    { role: 'user', content },
  ]

  try {
    reply.value = await chatWithDeepseek(messages)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '请求失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="chat">
    <div class="page-head">
      <button class="back" @click="router.push('/')">← 返回首页</button>
      <h1>文本传输</h1>
    </div>

    <div class="input-row">
      <input
        v-model="input"
        class="input"
        placeholder="输入你想问的问题"
        :disabled="loading"
        @keyup.enter="send"
      />
      <button class="btn" :disabled="loading || !input.trim()" @click="send">
        {{ loading ? '请求中…' : '发送' }}
      </button>
    </div>

    <div v-if="error" class="error">{{ error }}</div>

    <div id="reply" class="reply">
      <template v-if="loading">thinking...</template>
      <template v-else>{{ reply }}</template>
    </div>
  </main>
</template>

<style scoped>
.chat {
  max-width: 760px;
  margin: 0;
  padding: 0;
}

.page-head {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.back {
  padding: 6px 12px;
  font-size: 14px;
  color: #4f6ef7;
  background: transparent;
  border: 1px solid #c6d0f9;
  border-radius: 8px;
  cursor: pointer;
}

h1 {
  font-size: 22px;
}

.input-row {
  display: flex;
  gap: 12px;
}

.input {
  flex: 1;
  padding: 10px 14px;
  font-size: 15px;
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  outline: none;
}

.input:focus {
  border-color: #4f6ef7;
}

.btn {
  padding: 10px 20px;
  font-size: 15px;
  color: #fff;
  background: #4f6ef7;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.error {
  margin-top: 12px;
  color: #e5484d;
  font-size: 14px;
}

.reply {
  margin-top: 20px;
  padding: 16px;
  min-height: 60px;
  background: #f5f7fa;
  border-radius: 8px;
  white-space: pre-wrap;
  color: #2c3e50;
}
</style>
