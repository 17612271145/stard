<script setup lang="ts">
import { ref } from 'vue'
import { chatWithDeepseek, type ChatMessage } from './api/deepseek'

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
    <h1>Hello Deepseek!</h1>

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
  max-width: 640px;
  margin: 0 auto;
  padding: 40px 24px;
}

h1 {
  font-size: 22px;
  margin-bottom: 20px;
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
