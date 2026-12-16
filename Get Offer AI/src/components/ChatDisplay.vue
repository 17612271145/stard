<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

interface Message {
  id: number
  sender: 'ai' | 'user'
  content: string
  timestamp: Date
}

const props = defineProps<{
  messages: Message[]
}>()

const chatDisplayRef = ref<HTMLElement | null>(null)

watch(
  () => props.messages,
  async () => {
    await nextTick()
    const element = chatDisplayRef.value
    if (element) {
      element.scrollTop = element.scrollHeight
    }
  },
  { deep: true },
)
</script>

<template>
  <div ref="chatDisplayRef" class="chat-display">
    <div v-if="messages.length === 0" class="empty-state">
      <div class="empty-mark">AI</div>
      <p>面试即将开始，请准备好...</p>
      <span>在下方输入你的回答，开始模拟面试</span>
    </div>
    <div v-else class="message-list">
      <article
        v-for="message in messages"
        :key="message.id"
        class="message"
        :class="message.sender"
      >
        <header class="message-header">
          <span class="sender">
            {{ message.sender === 'ai' ? 'AI 面试官' : '候选人' }}
          </span>
          <time class="timestamp">
            {{
              new Date(message.timestamp).toLocaleTimeString('zh-CN', {
                hour: '2-digit',
                minute: '2-digit',
              })
            }}
          </time>
        </header>
        <div class="message-content">{{ message.content || '思考中...' }}</div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.chat-display {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 24px;
  background: rgba(15, 23, 42, 0.55);
}

.chat-display::-webkit-scrollbar {
  width: 6px;
}

.chat-display::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.35);
}

.empty-state {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  text-align: center;
}

.empty-mark {
  display: grid;
  width: 56px;
  height: 56px;
  margin-bottom: 16px;
  place-items: center;
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 18px;
  background: rgba(56, 189, 248, 0.1);
  color: #38bdf8;
  font-size: 18px;
  font-weight: 700;
}

.empty-state p {
  margin: 0 0 8px;
  color: #e2e8f0;
  font-size: 18px;
  font-weight: 600;
}

.empty-state span {
  font-size: 13px;
}

.message-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.message {
  max-width: 82%;
  padding: 14px 16px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 16px;
  background: rgba(30, 41, 59, 0.85);
}

.message.user {
  align-self: flex-end;
  border-color: rgba(56, 189, 248, 0.28);
  background: rgba(14, 116, 144, 0.35);
}

.message-header {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 8px;
  font-size: 12px;
}

.sender {
  color: #7dd3fc;
  font-weight: 600;
}

.message.user .sender {
  color: #a5f3fc;
}

.timestamp {
  color: #64748b;
}

.message-content {
  color: #e2e8f0;
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 640px) {
  .chat-display {
    padding: 16px;
  }

  .message {
    max-width: 92%;
  }
}
</style>
