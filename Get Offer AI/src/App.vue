<script setup lang="ts">
import { computed, onBeforeUnmount, ref, type Ref } from 'vue'
import ChatDisplay from './components/ChatDisplay.vue'
import MessageInput from './components/MessageInput.vue'
import Timeline from './components/Timeline.vue'

interface Message {
  id: number
  sender: 'ai' | 'user'
  content: string
  timestamp: Date
}

const totalDuration = 32
const sessionId = Math.random().toString(36).slice(2, 9)

const currentTime = ref(0)
const started = ref(false)
const isBusy = ref(false)
const messages = ref<Message[]>([])

let nextId = 1
let eventSource: EventSource | null = null
let activeAiMessageId: number | null = null

const statusText = computed(() => {
  if (isBusy.value) return '回答中'
  return started.value ? '面试中' : '未开始'
})

const formattedTime = computed(() => `${currentTime.value.toFixed(1)} 分钟`)

const createMessageId = () => nextId++

const appendDelta = (delta: unknown) => {
  if (typeof delta !== 'string' || delta.length === 0) return

  if (activeAiMessageId === null) {
    activeAiMessageId = createMessageId()
    messages.value.push({
      id: activeAiMessageId,
      sender: 'ai',
      content: '',
      timestamp: new Date(),
    })
  }

  const message = messages.value.find((item) => item.id === activeAiMessageId)
  if (message) {
    message.content += delta
  }
}

const closeEventSource = () => {
  eventSource?.close()
  eventSource = null
}

const openEventSource = (channel: string, buttonDisabled: Ref<boolean>) => {
  closeEventSource()

  const source = new EventSource(`/api/event?channel=${encodeURIComponent(channel)}`)
  eventSource = source

  source.addEventListener('message', (event) => {
    try {
      const data = JSON.parse((event as MessageEvent<string>).data) as { delta?: unknown }
      appendDelta(data.delta)
    } catch (error) {
      console.error('解析 SSE 消息失败:', error)
    }
  })

  // reply bot 输出完成时立即恢复按钮，无需等待 memory bot 结束
  source.addEventListener('response-finished', () => {
    buttonDisabled.value = false
    isBusy.value = false
  })

  source.addEventListener('finished', () => {
    source.close()
    if (eventSource === source) {
      eventSource = null
      buttonDisabled.value = false
      isBusy.value = false
    }
  })

  source.onerror = () => {
    // EventSource 会自动携带 Last-Event-ID 重连，这里不主动关闭
    console.warn('SSE 连接中断，等待自动重连')
  }
}

const sendMessage = async (content: string, buttonDisabled: Ref<boolean>) => {
  const text = content.trim()
  if (!text || isBusy.value) return

  isBusy.value = true
  buttonDisabled.value = true
  started.value = true
  activeAiMessageId = null

  messages.value.push({
    id: createMessageId(),
    sender: 'user',
    content: text,
    timestamp: new Date(),
  })

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: text,
        sessionId,
        timeline: currentTime.value,
      }),
    })

    if (!response.ok) {
      throw new Error(`请求失败：${response.status}`)
    }

    const result = (await response.json()) as { channel?: string; message?: string }
    if (!result.channel) {
      throw new Error(result.message ?? '未获取到事件通道')
    }

    openEventSource(result.channel, buttonDisabled)
  } catch (error) {
    isBusy.value = false
    buttonDisabled.value = false
    messages.value.push({
      id: createMessageId(),
      sender: 'ai',
      content: `连接失败：${error instanceof Error ? error.message : String(error)}`,
      timestamp: new Date(),
    })
  }
}

const toggleTimer = () => {
  started.value = !started.value
}

onBeforeUnmount(closeEventSource)
</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <div class="brand">
        <p class="eyebrow">AI MOCK INTERVIEW</p>
        <h1>Get Offer AI</h1>
      </div>
      <div class="status-bar">
        <span class="status" :class="{ active: started }">
          <span class="status-dot"></span>
          {{ statusText }}
        </span>
        <span class="divider"></span>
        <span class="clock">{{ formattedTime }} / {{ totalDuration }} 分钟</span>
        <button type="button" class="timer-button" @click="toggleTimer">
          {{ started ? '暂停' : '开始' }}
        </button>
      </div>
    </header>

    <section class="workspace">
      <aside class="timeline-panel">
        <div class="panel-label">面试时间线</div>
        <Timeline
          :current-time="currentTime"
          :total-duration="totalDuration"
          :started="started"
          @update-time="currentTime = $event"
        />
      </aside>

      <section class="chat-panel">
        <ChatDisplay :messages="messages" />
        <MessageInput @send-message="sendMessage" />
      </section>
    </section>
  </main>
</template>

<style scoped>
.app-shell {
  display: flex;
  height: 100vh;
  flex-direction: column;
  padding: 20px;
  gap: 16px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 18px 24px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 18px;
  background: rgba(15, 23, 42, 0.65);
}

.brand .eyebrow {
  margin: 0 0 6px;
  color: #38bdf8;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
}

.brand h1 {
  margin: 0;
  color: #f8fafc;
  font-size: 24px;
  letter-spacing: -0.02em;
}

.status-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  color: #cbd5e1;
  font-size: 13px;
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #64748b;
}

.status.active .status-dot {
  background: #4ade80;
  box-shadow: 0 0 0 4px rgba(74, 222, 128, 0.15);
}

.divider {
  width: 1px;
  height: 18px;
  background: rgba(148, 163, 184, 0.25);
}

.clock {
  font-variant-numeric: tabular-nums;
}

.timer-button {
  padding: 7px 16px;
  border: 1px solid rgba(56, 189, 248, 0.4);
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.12);
  color: #7dd3fc;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s;
}

.timer-button:hover {
  background: rgba(56, 189, 248, 0.22);
}

.workspace {
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 16px;
}

.timeline-panel,
.chat-panel {
  min-height: 0;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 18px;
  background: rgba(15, 23, 42, 0.55);
}

.timeline-panel {
  display: flex;
  flex-direction: column;
  background: rgba(248, 250, 252, 0.94);
}

.panel-label {
  padding: 16px 20px 4px;
  color: #475569;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.chat-panel {
  display: flex;
  flex-direction: column;
}

@media (max-width: 760px) {
  .app-shell {
    height: auto;
    min-height: 100vh;
    padding: 12px;
  }

  .topbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .workspace {
    grid-template-columns: 1fr;
  }

  .timeline-panel {
    height: 240px;
  }

  .chat-panel {
    min-height: 520px;
  }
}
</style>
