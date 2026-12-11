<script setup lang="ts">
import { onUnmounted, ref, type Ref } from 'vue'
import { Recognizer } from '../lib/voice'

const props = withDefaults(
  defineProps<{
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{
  (event: 'sendMessage', message: string, buttonDisabled: Ref<boolean>): void
}>()

const message = ref('')
const buttonDisabled = ref(false)
const isRecording = ref(false)
const recognizer = ref<Recognizer | null>(null)

const initRecognizer = () => {
  if (recognizer.value) return

  recognizer.value = new Recognizer()
  recognizer.value.onAudioTranscription = ({ text }) => {
    if (text) {
      message.value = text
    }
  }
}

const startRecording = async () => {
  if (props.disabled || buttonDisabled.value) return

  initRecognizer()
  try {
    await recognizer.value?.start()
    isRecording.value = true
  } catch (error) {
    console.error('[voice] 启动语音识别失败:', error)
  }
}

const stopRecording = async () => {
  if (!isRecording.value) return

  isRecording.value = false
  setTimeout(() => {
    void recognizer.value?.stop().catch((error: unknown) => {
      console.error('[voice] 停止语音识别失败:', error)
    })
  }, 1000)
}

const handleVoiceButtonDown = () => {
  void startRecording()
}

const handleVoiceButtonUp = () => {
  void stopRecording()
}

const handleSendMessage = () => {
  if (props.disabled || buttonDisabled.value) return

  const content = message.value.trim()
  if (!content) return

  buttonDisabled.value = true
  emit('sendMessage', content, buttonDisabled)
  message.value = ''
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault()
    handleSendMessage()
  }
}

onUnmounted(() => {
  void recognizer.value?.destroy()
})
</script>

<template>
  <div class="message-input-container">
    <textarea
      v-model="message"
      class="message-input"
      placeholder="请输入您的回答...（Ctrl + Enter 发送，长按麦克风语音输入）"
      :disabled="disabled"
      @keydown="handleKeydown"
    ></textarea>
    <div class="button-container">
      <button
        type="button"
        class="voice-button"
        :class="{ recording: isRecording }"
        title="长按进行语音输入"
        @mousedown="handleVoiceButtonDown"
        @mouseup="handleVoiceButtonUp"
        @mouseleave="handleVoiceButtonUp"
        @touchstart.prevent="handleVoiceButtonDown"
        @touchend.prevent="handleVoiceButtonUp"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
          <line x1="12" y1="19" x2="12" y2="23"></line>
          <line x1="8" y1="23" x2="16" y2="23"></line>
        </svg>
      </button>
      <button
        type="button"
        class="send-button"
        :disabled="disabled || buttonDisabled || !message.trim()"
        @click="handleSendMessage"
      >
        发送
      </button>
    </div>
  </div>
</template>

<style scoped>
.message-input-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.8);
}

.message-input {
  min-height: 76px;
  max-height: 140px;
  padding: 12px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.6);
  color: #e2e8f0;
  font: inherit;
  font-size: 14px;
  line-height: 1.5;
  outline: none;
  resize: vertical;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.message-input::placeholder {
  color: #64748b;
}

.message-input:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.15);
}

.message-input:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.button-container {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.voice-button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 11px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 8px;
  background: rgba(148, 163, 184, 0.1);
  color: #7dd3fc;
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s, color 0.2s;
}

.voice-button:hover {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.4);
}

.voice-button.recording {
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.5);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(239, 68, 68, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(239, 68, 68, 0);
  }
}

.send-button {
  padding: 9px 20px;
  border: 0;
  border-radius: 8px;
  background: #38bdf8;
  color: #082f49;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s, transform 0.2s, opacity 0.2s;
}

.send-button:hover:not(:disabled) {
  background: #7dd3fc;
  transform: translateY(-1px);
}

.send-button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
</style>
