<template>
  <div class="console">
    <div class="console__scan" aria-hidden="true"></div>

    <header class="topbar">
      <div class="brand">
        <span class="brand__mark">
          <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <path d="M20 3 35 11.5v17L20 37 5 28.5v-17L20 3Z" stroke="currentColor" stroke-width="1.4" />
            <path d="M20 10 28 14.5v9L20 28l-8-4.5v-9L20 10Z" stroke="currentColor" stroke-width="1.1" opacity=".7" />
            <path d="M20 3v7m15 1.5-7 3.5m7 13.5-7-4.5M20 37v-9M5 28.5l7-4.5M5 11.5l7 3.5" stroke="currentColor" stroke-width="1" />
          </svg>
        </span>
        <div class="brand__text">
          <div class="brand__name">LIANG <span>/</span> 十万个为什么</div>
          <div class="brand__sub">SCIENCE BRIEF GENERATOR · v1.0</div>
        </div>
      </div>

      <div class="topbar__meta">
        <span :class="['status', { 'status--active': isStreaming, 'status--error': hasError }]">
          <i class="status__dot"></i>
          {{ statusText }}
        </span>
        <span class="clock">{{ now }}</span>
      </div>
    </header>

    <main class="workspace">
      <aside class="panel panel--control">
        <div class="panel__bar">
          <span>CONTROL_PANEL</span>
          <span class="panel__dots"><i></i><i></i><i></i></span>
        </div>

        <div class="panel__body">
          <div class="field">
            <label class="field__label" for="question">QUERY / 输入问题</label>
            <div class="field__wrap">
              <span class="field__prompt">&gt;</span>
              <input
                id="question"
                v-model="question"
                class="field__input"
                type="text"
                placeholder="输入你想了解的科学问题…"
                :disabled="isStreaming"
                @keyup.enter="update"
              />
              <button
                class="mic-btn"
                type="button"
                :class="{ active: isRecording }"
                :disabled="isStreaming"
                :title="isRecording ? '停止语音输入' : '语音输入'"
                @click="toggleRecording"
              >
                <svg v-if="!isRecording" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" stroke-width="1.7" />
                  <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21m-3.5 0h7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
                </svg>
              </button>
            </div>
            <div v-if="asrStatus || asrError" class="asr-hint" :class="{ error: asrError }">
              {{ asrError || asrStatus }}
            </div>
          </div>

          <div class="presets">
            <span class="presets__label">快速指令</span>
            <button
              v-for="item in presets"
              :key="item"
              class="chip"
              type="button"
              :disabled="isStreaming"
              @click="usePreset(item)"
            >
              {{ item }}
            </button>
          </div>

          <button class="launch" type="button" :disabled="isStreaming || !question.trim()" @click="update">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" fill="currentColor" />
            </svg>
            <span>{{ isStreaming ? '正在生成…' : '启动生成' }}</span>
          </button>

          <div class="telemetry">
            <div class="telemetry__row">
              <span>STREAM</span>
              <b :class="{ on: isStreaming }">{{ isStreaming ? 'ACTIVE' : 'IDLE' }}</b>
            </div>
            <div class="telemetry__row">
              <span>OUTLINE</span>
              <b>{{ sectionCount }} / 4</b>
            </div>
            <div class="telemetry__row">
              <span>SECTIONS</span>
              <b>{{ contentCount }} / 4</b>
            </div>
          </div>

          <div class="progress">
            <div class="progress__label">
              <span>生成进度</span>
              <span>{{ progress }}%</span>
            </div>
            <div class="progress__track">
              <div class="progress__fill" :style="{ width: progress + '%' }"></div>
            </div>
          </div>

          <p class="hint">点击「启动生成」后，科普简报将实时流式写入右侧文档。</p>
        </div>
      </aside>

      <section class="panel panel--output">
        <div class="panel__bar">
          <span>OUTPUT_STREAM // DOCUMENT</span>
          <button
            class="audio-btn"
            type="button"
            :class="{ 'is-loading': audioLoading, 'is-playing': audioPlaying }"
            :disabled="!content.title || isStreaming || audioLoading"
            :title="audioButtonTitle"
            @click="toggleAudio"
          >
            <svg v-if="!audioLoading" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 14v-2a8 8 0 0 1 16 0v2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              <rect x="3" y="13" width="4" height="7" rx="2" stroke="currentColor" stroke-width="1.7" />
              <rect x="17" y="13" width="4" height="7" rx="2" stroke="currentColor" stroke-width="1.7" />
            </svg>
            <span v-else class="audio-btn__spinner"></span>
            <span class="audio-btn__label">{{ audioButtonText }}</span>
          </button>
        </div>

        <div v-if="audioUrl || audioLoading || audioError" class="audio-bar">
          <span class="audio-bar__tag">TTS</span>
          <div class="audio-bar__info">
            <div class="audio-bar__title">AI 语音播报 · {{ audioLabel }}</div>
            <div class="audio-bar__sub">{{ audioLoading ? '正在合成音频…' : audioError || 'Doubao-Seed-Audio-1.5' }}</div>
          </div>
          <div :class="['audio-bar__wave', { active: audioPlaying }]" aria-hidden="true">
            <i v-for="n in 9" :key="n" :style="{ animationDelay: `${n * 60}ms` }"></i>
          </div>
          <span class="audio-bar__time">{{ formatTime(audioCurrent) }} / {{ formatTime(audioDuration) }}</span>
          <div class="audio-bar__track">
            <div class="audio-bar__fill" :style="{ width: audioProgress + '%' }"></div>
          </div>
          <button v-if="audioUrl" class="audio-bar__stop" type="button" title="停止播放" @click="stopAudio">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
            </svg>
          </button>
        </div>

        <div class="panel__body output">
          <div v-if="!content.title" class="empty">
            <div class="empty__radar" aria-hidden="true">
              <span></span><span></span><span></span><i></i>
            </div>
            <p class="empty__title">等待指令输入</p>
            <p class="empty__desc">在左侧输入问题并启动生成，科普简报将在此实时呈现。</p>
          </div>

          <template v-else>
            <div class="doc__head">
              <span class="doc__tag">SCIENCE BRIEF</span>
              <h1 class="doc__title">
                {{ content.title }}<span v-if="isStreaming" class="cursor" aria-hidden="true"></span>
              </h1>
            </div>

            <div class="doc__body">
              <nav class="toc">
                <div class="toc__title">目录 / OUTLINE</div>
                <button v-for="(item, i) in outline" :key="i" class="toc__item" type="button" @click="scrollTo(i)">
                  <span class="toc__num">{{ String(i + 1).padStart(2, '0') }}</span>
                  <span class="toc__text">{{ item.title || '章节生成中…' }}</span>
                </button>
              </nav>

              <div class="doc__sections">
                <article v-for="(item, i) in outline" :id="`section-${i}`" :key="i" class="section">
                  <div class="section__meta">
                    <span>SECTION {{ String(i + 1).padStart(2, '0') }}</span>
                    <span class="section__line"></span>
                    <button
                      class="section__play"
                      type="button"
                      :disabled="isStreaming || audioLoading"
                      :title="`朗读第 ${i + 1} 节`"
                      @click="playSection(i)"
                    >
                      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M8 5.5v13l11-6.5L8 5.5Z" fill="currentColor" />
                      </svg>
                    </button>
                  </div>
                  <h2>{{ item.title || '章节生成中' }}</h2>
                  <p v-if="item.overview" class="section__overview">{{ item.overview }}</p>
                  <p v-if="item.subtopics" class="section__topics">{{ item.subtopics }}</p>
                  <p class="section__content">
                    {{ content.content[i] || (isStreaming ? '正文生成中…' : '暂无内容') }}
                    <span v-if="isStreaming && content.content[i]" class="cursor" aria-hidden="true"></span>
                  </p>
                </article>
              </div>
            </div>
          </template>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { set, get } from 'jsonuri'

interface OutlineItem {
  section?: number
  title?: string
  subtopics?: string
  overview?: string
}

interface Doc {
  title: string
  outline: OutlineItem[]
  content: string[]
}

interface AudioPayload {
  text?: string
  title?: string
  outline?: OutlineItem[]
  content?: string[]
}

const question = ref('天空为什么是蓝色的？')
const content = ref<Doc>({ title: '', outline: [], content: [] })
const isStreaming = ref(false)
const hasError = ref(false)
const now = ref('')

const audio = ref<HTMLAudioElement | null>(null)
const audioUrl = ref('')
const audioLoading = ref(false)
const audioPlaying = ref(false)
const audioError = ref('')
const audioCurrent = ref(0)
const audioDuration = ref(0)
const audioLabel = ref('全文播报')

const isRecording = ref(false)
const asrStatus = ref('')
const asrError = ref('')

let source: EventSource | null = null
let clock: ReturnType<typeof setInterval> | null = null
let asrSocket: WebSocket | null = null
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let micSource: MediaStreamAudioSourceNode | null = null
let recorderNode: ScriptProcessorNode | null = null
let silentGain: GainNode | null = null
let pcmQueue: number[] = []
let asrBaseText = ''

const presets = ['天空为什么是蓝色的？', '月亮为什么会有阴晴圆缺？', '彩虹是怎么形成的？']

const outline = computed(() => content.value.outline.filter((item) => item && (item.title || isStreaming.value)))
const sectionCount = computed(() => content.value.outline.filter((item) => item?.title).length)
const contentCount = computed(() => content.value.content.filter(Boolean).length)

const progress = computed(() => {
  if (isStreaming.value) return Math.min(96, 8 + sectionCount.value * 12 + contentCount.value * 14)
  return content.value.title ? 100 : 0
})

const statusText = computed(() => {
  if (audioLoading.value) return '语音合成中'
  if (hasError.value) return '连接异常'
  if (isStreaming.value) {
    if (!content.value.title) return '建立连接'
    if (sectionCount.value < 4 && contentCount.value === 0) return '解析大纲'
    return '撰写正文'
  }
  return content.value.title ? '生成完成' : '系统待命'
})

const formatTime = (value: number) => {
  if (!Number.isFinite(value) || value < 0) return '00:00'
  const total = Math.floor(value)
  const minutes = Math.floor(total / 60).toString().padStart(2, '0')
  const seconds = (total % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
}

const audioProgress = computed(() => {
  if (!audioDuration.value) return 0
  return Math.min(100, (audioCurrent.value / audioDuration.value) * 100)
})

const audioButtonText = computed(() => {
  if (audioLoading.value) return '合成中'
  return audioPlaying.value ? '停止' : '朗读'
})

const audioButtonTitle = computed(() => {
  if (audioLoading.value) return '正在合成语音'
  return audioPlaying.value ? '停止播放' : '朗读全文'
})

let audioRequest = 0

const closeStream = () => {
  if (source) {
    source.close()
    source = null
  }
}

const stopAudio = () => {
  if (audio.value) {
    audio.value.pause()
    audio.value.currentTime = 0
  }
  audioPlaying.value = false
  audioCurrent.value = 0
}

const clearAudio = () => {
  audioRequest += 1
  stopAudio()
  audio.value = null
  audioUrl.value = ''
  audioError.value = ''
  audioDuration.value = 0
  audioLabel.value = '全文播报'
}

const startAudio = async (payload: AudioPayload, label: string) => {
  if (isStreaming.value || audioLoading.value) return
  const token = ++audioRequest
  audioError.value = ''
  audioLoading.value = true
  stopAudio()

  try {
    const response = await fetch('/api/audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await response.json().catch(() => ({}))
    if (token !== audioRequest) return
    if (!response.ok) throw new Error(data.error || `语音合成失败 (${response.status})`)
    if (!data.url) throw new Error('语音合成结果为空')

    stopAudio()
    const element = new Audio(data.url)
    audio.value = element
    audioUrl.value = data.url
    audioLabel.value = label
    audioDuration.value = data.durationMs ? data.durationMs / 1000 : 0
    audioCurrent.value = 0

    element.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(element.duration) && element.duration > 0) audioDuration.value = element.duration
    })
    element.addEventListener('timeupdate', () => {
      audioCurrent.value = element.currentTime
    })
    element.addEventListener('ended', () => {
      audioPlaying.value = false
      audioCurrent.value = 0
    })
    element.addEventListener('error', () => {
      audioPlaying.value = false
      audioError.value = '音频加载失败'
    })

    await element.play()
    if (token === audioRequest) audioPlaying.value = true
  } catch (error) {
    if (token === audioRequest) {
      audioError.value = error instanceof Error ? error.message : '语音合成失败'
      audioPlaying.value = false
    }
  } finally {
    if (token === audioRequest) audioLoading.value = false
  }
}

const playFullAudio = () => {
  startAudio(
    { title: content.value.title, outline: content.value.outline, content: content.value.content },
    '全文播报',
  )
}

const playSection = (index: number) => {
  const item = content.value.outline[index]
  if (!item) return
  const text = [
    `章节标题：${item.title || ''}`,
    item.overview ? `概述：${item.overview}` : '',
    item.subtopics ? `要点：${String(item.subtopics).replace(/\n/g, '、')}` : '',
    content.value.content[index] ? `正文：${content.value.content[index]}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  startAudio({ text }, `第 ${String(index + 1).padStart(2, '0')} 节`)
}

const toggleAudio = () => {
  if (audioPlaying.value) {
    stopAudio()
    return
  }
  playFullAudio()
}

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'string' && error) return error
  return ''
}

const describeMicError = (error: unknown) => {
  const name = error instanceof DOMException ? error.name : ''
  const message = getErrorMessage(error)
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return '麦克风权限被拒绝，请允许麦克风后重试（需使用 localhost 或 HTTPS）'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return '未检测到可用的麦克风设备，请检查设备连接或系统输入设置'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '麦克风被其他应用占用，请关闭其他录音程序后重试'
  }
  if (name === 'AbortError') return '麦克风启动被中断，请重试'
  return message ? `无法访问麦克风：${message}` : '无法访问麦克风，请检查浏览器权限'
}

const resampleTo16k = (input: Float32Array, sampleRate: number) => {
  if (sampleRate === 16000) return input
  const ratio = sampleRate / 16000
  const length = Math.floor(input.length / ratio)
  const output = new Float32Array(length)
  for (let i = 0; i < length; i += 1) {
    const position = i * ratio
    const left = Math.floor(position)
    const right = Math.min(left + 1, input.length - 1)
    const weight = position - left
    output[i] = input[left] * (1 - weight) + input[right] * weight
  }
  return output
}

const toPcm16 = (samples: Float32Array) => {
  const buffer = new ArrayBuffer(samples.length * 2)
  const view = new DataView(buffer)
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
  }
  return buffer
}

const closeAsr = () => {
  if (asrSocket) {
    asrSocket.close()
    asrSocket = null
  }
  isRecording.value = false
  asrStatus.value = ''
}

const stopMic = () => {
  if (recorderNode) {
    recorderNode.onaudioprocess = null
    recorderNode.disconnect()
    recorderNode = null
  }
  if (micSource) {
    micSource.disconnect()
    micSource = null
  }
  if (silentGain) {
    silentGain.disconnect()
    silentGain = null
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop())
    mediaStream = null
  }
  if (audioContext) {
    void audioContext.close().catch(() => {})
    audioContext = null
  }
  pcmQueue = []
}

const cancelRecording = () => {
  if (!isRecording.value && !asrSocket) return
  if (asrSocket && asrSocket.readyState === WebSocket.OPEN) {
    asrSocket.send(JSON.stringify({ type: 'cancel' }))
  }
  stopMic()
  closeAsr()
}

const startRecording = async () => {
  if (isRecording.value || isStreaming.value) return
  asrError.value = ''
  asrBaseText = question.value.trim()
  let stage: 'microphone' | 'audio' | 'connection' = 'microphone'

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前浏览器不支持麦克风采集，或页面不是 localhost/HTTPS 安全上下文')
    }
    isRecording.value = true
    asrStatus.value = '正在请求麦克风权限…'
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    })

    stage = 'audio'
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioContextClass) throw new Error('当前浏览器不支持 Web Audio')
    audioContext = new AudioContextClass()
    if (audioContext.state === 'suspended') await audioContext.resume()
    micSource = audioContext.createMediaStreamSource(mediaStream)
    recorderNode = audioContext.createScriptProcessor(4096, 1, 1)
    silentGain = audioContext.createGain()
    silentGain.gain.value = 0

    recorderNode.onaudioprocess = (event) => {
      if (!asrSocket || asrSocket.readyState !== WebSocket.OPEN) return
      const samples = resampleTo16k(event.inputBuffer.getChannelData(0), audioContext?.sampleRate || 16000)
      for (let i = 0; i < samples.length; i += 1) pcmQueue.push(samples[i])
      while (pcmQueue.length >= 3200 && asrSocket.readyState === WebSocket.OPEN) {
        const chunk = new Float32Array(3200)
        for (let i = 0; i < 3200; i += 1) chunk[i] = pcmQueue[i]
        pcmQueue = pcmQueue.slice(3200)
        asrSocket.send(toPcm16(chunk))
      }
    }

    micSource.connect(recorderNode)
    recorderNode.connect(silentGain)
    silentGain.connect(audioContext.destination)

    stage = 'connection'
    asrStatus.value = '正在连接语音识别…'
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(`${protocol}//${location.host}/api/asr`)
    socket.binaryType = 'arraybuffer'
    asrSocket = socket

    socket.onopen = () => {
      asrStatus.value = '正在聆听，请说出你的问题…'
    }

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data)
        if (message.type === 'partial' || message.type === 'completed') {
          const text = message.text || ''
          question.value = asrBaseText ? `${asrBaseText}${text}` : text
          if (message.type === 'completed') {
            stopMic()
            closeAsr()
          }
        } else if (message.type === 'error') {
          asrError.value = message.message || '语音识别失败'
          stopMic()
          closeAsr()
        }
      } catch (error) {
        console.error('解析语音识别消息失败:', error)
      }
    }

    socket.onerror = (event) => {
      console.error('语音识别连接错误:', event)
      asrError.value = '语音识别连接失败，请检查服务配置'
      stopMic()
      closeAsr()
    }

    socket.onclose = () => {
      if (asrSocket === socket) asrSocket = null
    }
  } catch (error) {
    const detail = getErrorMessage(error)
    console.error(`语音输入初始化失败（${stage}）:`, error)
    if (stage === 'microphone') {
      asrError.value = describeMicError(error)
    } else if (stage === 'audio') {
      asrError.value = detail ? `音频处理初始化失败：${detail}` : '音频处理初始化失败，请检查浏览器音频设置'
    } else {
      asrError.value = detail ? `语音识别连接失败：${detail}` : '语音识别连接失败，请检查服务配置'
    }
    stopMic()
    closeAsr()
  }
}

const toggleRecording = () => {
  if (isRecording.value) {
    if (asrSocket && asrSocket.readyState === WebSocket.OPEN) {
      if (asrStatus.value.includes('聆听')) {
        asrSocket.send(JSON.stringify({ type: 'end' }))
        stopMic()
        asrStatus.value = '识别中…'
      } else {
        cancelRecording()
      }
    } else {
      cancelRecording()
    }
    return
  }
  startRecording()
}

const update = () => {
  const text = question.value.trim()
  if (!text || isStreaming.value) return

  closeStream()
  clearAudio()
  cancelRecording()
  hasError.value = false
  isStreaming.value = true
  content.value = { title: '', outline: [], content: [] }

  const eventSource = new EventSource(`/api/stream?question=${encodeURIComponent(text)}`)
  source = eventSource

  eventSource.addEventListener('message', (event: MessageEvent) => {
    try {
      const { uri, delta } = JSON.parse(event.data)
      if (!uri || delta === undefined) return
      const current = get(content.value, uri)
      set(content.value, uri, (current || '') + delta)
    } catch (error) {
      console.error('解析流式数据失败:', error)
    }
  })

  eventSource.addEventListener('finished', () => {
    isStreaming.value = false
    closeStream()
  })

  eventSource.addEventListener('error', () => {
    isStreaming.value = false
    hasError.value = true
    closeStream()
  })
}

const usePreset = (value: string) => {
  question.value = value
}

const scrollTo = (index: number) => {
  document.getElementById(`section-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

onMounted(() => {
  const tick = () => {
    now.value = new Date().toLocaleTimeString('zh-CN', { hour12: false })
  }
  tick()
  clock = setInterval(tick, 1000)
})

onBeforeUnmount(() => {
  if (clock) clearInterval(clock)
  closeStream()
  clearAudio()
  cancelRecording()
})
</script>

<style scoped>
.console {
  --cyan: #5eead4;
  --cyan-dim: rgba(94, 234, 212, 0.16);
  --ink: #e6f1ff;
  --muted: #8496b5;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 22px clamp(16px, 3vw, 40px) 40px;
  color: var(--ink);
}

.console__scan {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 9;
  width: 100%;
  height: 1px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(94, 234, 212, 0.55), transparent);
  box-shadow: 0 0 18px rgba(94, 234, 212, 0.5);
  animation: scan 9s linear infinite;
}

.topbar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 18px;
  border: 1px solid var(--cyan-dim);
  border-radius: 14px;
  background: rgba(9, 15, 28, 0.72);
  box-shadow: 0 14px 40px rgba(2, 6, 23, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(18px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand__mark {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  color: var(--cyan);
  background: linear-gradient(140deg, rgba(94, 234, 212, 0.16), rgba(56, 110, 255, 0.12));
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  filter: drop-shadow(0 0 10px rgba(94, 234, 212, 0.35));
}

.brand__mark svg {
  width: 30px;
  height: 30px;
}

.brand__name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.brand__name span {
  margin: 0 4px;
  color: rgba(94, 234, 212, 0.5);
}

.brand__sub {
  margin-top: 3px;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.12em;
  color: #63759a;
}

.topbar__meta {
  display: flex;
  align-items: center;
  gap: 18px;
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 999px;
  font-size: 12px;
  color: #9fb2d0;
  background: rgba(148, 163, 184, 0.05);
}

.status__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #64748b;
  box-shadow: 0 0 0 3px rgba(100, 116, 139, 0.12);
}

.status--active {
  border-color: rgba(94, 234, 212, 0.35);
  color: var(--cyan);
  background: rgba(94, 234, 212, 0.07);
}

.status--active .status__dot {
  background: var(--cyan);
  box-shadow: 0 0 0 3px rgba(94, 234, 212, 0.16), 0 0 12px var(--cyan);
  animation: pulse 1.2s ease-in-out infinite;
}

.status--error {
  border-color: rgba(248, 113, 113, 0.35);
  color: #fca5a5;
  background: rgba(248, 113, 113, 0.07);
}

.status--error .status__dot {
  background: #f87171;
  box-shadow: 0 0 0 3px rgba(248, 113, 113, 0.16);
}

.clock {
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: #7588aa;
}

.workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  gap: 20px;
  margin-top: 20px;
}

.panel {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid rgba(94, 234, 212, 0.14);
  border-radius: 18px;
  background: rgba(10, 16, 30, 0.76);
  box-shadow: 0 24px 60px rgba(2, 6, 23, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.025);
  backdrop-filter: blur(20px);
  overflow: hidden;
}

.panel::before,
.panel::after {
  content: "";
  position: absolute;
  width: 18px;
  height: 18px;
  pointer-events: none;
}

.panel::before {
  top: 0;
  left: 0;
  border-top: 2px solid var(--cyan);
  border-left: 2px solid var(--cyan);
  border-top-left-radius: 18px;
}

.panel::after {
  right: 0;
  bottom: 0;
  border-right: 2px solid rgba(94, 234, 212, 0.6);
  border-bottom: 2px solid rgba(94, 234, 212, 0.6);
  border-bottom-right-radius: 18px;
}

.panel__bar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 42px;
  padding: 0 16px;
  border-bottom: 1px solid rgba(94, 234, 212, 0.12);
  background: linear-gradient(90deg, rgba(94, 234, 212, 0.08), transparent);
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--cyan);
}

.panel__dots {
  display: flex;
  gap: 5px;
}

.panel__dots i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: rgba(94, 234, 212, 0.4);
}

.audio-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid rgba(94, 234, 212, 0.28);
  border-radius: 999px;
  background: rgba(94, 234, 212, 0.07);
  color: var(--cyan);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.audio-btn svg {
  width: 15px;
  height: 15px;
}

.audio-btn:hover:not(:disabled) {
  border-color: var(--cyan);
  background: rgba(94, 234, 212, 0.14);
  box-shadow: 0 0 14px rgba(94, 234, 212, 0.18);
}

.audio-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.audio-btn.is-playing {
  border-color: var(--cyan);
  background: var(--cyan);
  color: #03121a;
}

.audio-btn__spinner {
  width: 13px;
  height: 13px;
  border: 2px solid rgba(94, 234, 212, 0.25);
  border-top-color: var(--cyan);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.audio-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid rgba(94, 234, 212, 0.12);
  background: linear-gradient(90deg, rgba(94, 234, 212, 0.07), rgba(56, 110, 255, 0.04));
}

.audio-bar__tag {
  padding: 3px 7px;
  border: 1px solid rgba(94, 234, 212, 0.32);
  border-radius: 5px;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 9px;
  letter-spacing: 0.1em;
  color: var(--cyan);
}

.audio-bar__info {
  min-width: 0;
}

.audio-bar__title {
  font-size: 12px;
  color: #cbe9e5;
  white-space: nowrap;
}

.audio-bar__sub {
  margin-top: 2px;
  font-size: 10px;
  color: #6d80a2;
}

.audio-bar__wave {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 18px;
  margin-left: auto;
}

.audio-bar__wave i {
  width: 2px;
  height: 5px;
  border-radius: 2px;
  background: rgba(94, 234, 212, 0.4);
}

.audio-bar__wave.active i {
  background: var(--cyan);
  animation: wave 0.9s ease-in-out infinite;
}

.audio-bar__time {
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  color: #8fa3c2;
  white-space: nowrap;
}

.audio-bar__track {
  width: 90px;
  height: 4px;
  overflow: hidden;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.16);
}

.audio-bar__fill {
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #14b8a6, #22d3ee);
  transition: width 0.2s linear;
}

.audio-bar__stop {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.06);
  color: #9fb2d0;
  cursor: pointer;
  transition: all 0.2s ease;
}

.audio-bar__stop svg {
  width: 12px;
  height: 12px;
}

.audio-bar__stop:hover {
  border-color: rgba(94, 234, 212, 0.45);
  color: var(--cyan);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes wave {
  0%, 100% { height: 4px; opacity: 0.5; }
  50% { height: 16px; opacity: 1; }
}

.panel__body {
  flex: 1;
  min-height: 0;
  padding: 22px;
}

.panel--control .panel__body {
  display: grid;
  align-content: start;
  gap: 20px;
}

.field__label {
  display: block;
  margin-bottom: 9px;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #7c8fb0;
}

.field__wrap {
  display: flex;
  align-items: center;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 10px;
  background: rgba(4, 9, 20, 0.75);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.field__wrap:focus-within {
  border-color: rgba(94, 234, 212, 0.65);
  box-shadow: 0 0 0 3px rgba(94, 234, 212, 0.09), 0 0 22px rgba(94, 234, 212, 0.12);
}

.field__prompt {
  padding-left: 13px;
  font-family: "SFMono-Regular", Consolas, monospace;
  color: var(--cyan);
}

.field__input {
  flex: 1;
  min-width: 0;
  padding: 12px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink);
  font-size: 14px;
}

.field__input::placeholder {
  color: #52627f;
}

.field__input:disabled {
  opacity: 0.6;
}

.mic-btn {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  margin-right: 8px;
  border: 1px solid rgba(94, 234, 212, 0.18);
  border-radius: 8px;
  background: rgba(94, 234, 212, 0.05);
  color: var(--cyan);
  cursor: pointer;
  transition: all 0.2s ease;
}

.mic-btn svg {
  width: 16px;
  height: 16px;
}

.mic-btn:hover:not(:disabled) {
  border-color: rgba(94, 234, 212, 0.5);
  background: rgba(94, 234, 212, 0.12);
}

.mic-btn.active {
  border-color: #f87171;
  background: rgba(248, 113, 113, 0.12);
  color: #fca5a5;
  animation: micPulse 1.2s ease-in-out infinite;
}

.mic-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.asr-hint {
  margin-top: 8px;
  font-size: 11px;
  color: var(--cyan);
}

.asr-hint.error {
  color: #fca5a5;
}

@keyframes micPulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(248, 113, 113, 0.28); }
  50% { box-shadow: 0 0 0 6px rgba(248, 113, 113, 0); }
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.presets__label {
  width: 100%;
  font-size: 11px;
  color: #6d80a2;
}

.chip {
  padding: 6px 10px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.05);
  color: #9fb2d0;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.chip:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: rgba(94, 234, 212, 0.45);
  color: var(--cyan);
  background: rgba(94, 234, 212, 0.07);
}

.chip:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.launch {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  height: 48px;
  overflow: hidden;
  border: 0;
  clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
  background: linear-gradient(100deg, #14b8a6, #22d3ee 55%, #60a5fa);
  color: #03121a;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.08em;
  cursor: pointer;
  box-shadow: 0 10px 28px rgba(34, 211, 238, 0.22);
  transition: filter 0.2s ease, transform 0.2s ease;
}

.launch svg {
  width: 17px;
  height: 17px;
}

.launch:hover:not(:disabled) {
  filter: brightness(1.12);
  transform: translateY(-2px);
}

.launch::after {
  content: "";
  position: absolute;
  top: 0;
  left: -60%;
  width: 35%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.55), transparent);
  transform: skewX(-22deg);
  transition: left 0.5s ease;
}

.launch:hover:not(:disabled)::after {
  left: 130%;
}

.launch:disabled {
  cursor: not-allowed;
  filter: grayscale(0.5);
  opacity: 0.6;
}

.telemetry {
  display: grid;
  gap: 9px;
  padding-top: 18px;
  border-top: 1px dashed rgba(148, 163, 184, 0.16);
}

.telemetry__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #7185a6;
}

.telemetry__row b {
  color: #cbd5e1;
  font-weight: 600;
}

.telemetry__row b.on {
  color: var(--cyan);
  text-shadow: 0 0 12px rgba(94, 234, 212, 0.5);
}

.progress__label {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 11px;
  color: #7c8fb0;
}

.progress__track {
  height: 6px;
  overflow: hidden;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.12);
}

.progress__fill {
  position: relative;
  height: 100%;
  border-radius: 6px;
  background: linear-gradient(90deg, #14b8a6, #22d3ee, #60a5fa);
  box-shadow: 0 0 14px rgba(34, 211, 238, 0.55);
  transition: width 0.4s ease;
}

.progress__fill::after {
  content: "";
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(90deg, transparent 0 8px, rgba(255, 255, 255, 0.22) 8px 10px);
  animation: flow 1s linear infinite;
}

.hint {
  margin: 0;
  font-size: 11px;
  line-height: 1.7;
  color: #617393;
}

.output {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  text-align: center;
}

.empty__radar {
  position: relative;
  width: 132px;
  height: 132px;
  margin-bottom: 26px;
}

.empty__radar span,
.empty__radar i {
  position: absolute;
  top: 50%;
  left: 50%;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.empty__radar span {
  border: 1px solid rgba(94, 234, 212, 0.24);
}

.empty__radar span:nth-child(1) {
  width: 132px;
  height: 132px;
  animation: radar 3.6s ease-out infinite;
}

.empty__radar span:nth-child(2) {
  width: 88px;
  height: 88px;
  animation: radar 3.6s ease-out 1.2s infinite;
}

.empty__radar span:nth-child(3) {
  width: 44px;
  height: 44px;
  border-color: rgba(94, 234, 212, 0.5);
  box-shadow: 0 0 24px rgba(94, 234, 212, 0.2);
}

.empty__radar i {
  width: 8px;
  height: 8px;
  background: var(--cyan);
  box-shadow: 0 0 16px var(--cyan);
}

.empty__title {
  margin: 0 0 8px;
  font-size: 16px;
  letter-spacing: 0.04em;
  color: #b9c9e4;
}

.empty__desc {
  margin: 0;
  font-size: 12px;
  color: #63759a;
}

.doc__head {
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(94, 234, 212, 0.14);
}

.doc__tag {
  display: inline-block;
  margin-bottom: 10px;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--cyan);
}

.doc__title {
  margin: 0;
  font-size: clamp(24px, 3vw, 36px);
  line-height: 1.35;
  letter-spacing: -0.02em;
  background: linear-gradient(100deg, #ecfeff, #a5f3fc 55%, #93c5fd);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.cursor {
  display: inline-block;
  width: 2px;
  height: 1em;
  margin-left: 4px;
  vertical-align: -2px;
  background: var(--cyan);
  box-shadow: 0 0 10px var(--cyan);
  animation: blink 0.9s steps(2, start) infinite;
}

.doc__body {
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
  gap: 24px;
  margin-top: 22px;
}

.toc {
  position: sticky;
  top: 18px;
  align-self: start;
  padding-right: 14px;
  border-right: 1px solid rgba(94, 234, 212, 0.14);
}

.toc__title {
  margin-bottom: 12px;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #6d80a2;
}

.toc__item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 9px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  color: #9fb2d0;
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
  transition: all 0.2s ease;
}

.toc__item:hover {
  background: rgba(94, 234, 212, 0.07);
  color: var(--cyan);
}

.toc__num {
  flex: none;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  color: var(--cyan);
  opacity: 0.75;
}

.toc__text {
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.doc__sections {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.section {
  padding: 18px 20px;
  border-left: 2px solid rgba(94, 234, 212, 0.55);
  border-radius: 0 12px 12px 0;
  background: linear-gradient(90deg, rgba(14, 165, 164, 0.07), rgba(10, 16, 30, 0));
  animation: fadeUp 0.4s ease both;
}

.section__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--cyan);
  opacity: 0.8;
}

.section__line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, rgba(94, 234, 212, 0.35), transparent);
}

.section__play {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 1px solid rgba(94, 234, 212, 0.22);
  border-radius: 6px;
  background: rgba(94, 234, 212, 0.06);
  color: var(--cyan);
  cursor: pointer;
  transition: all 0.2s ease;
}

.section__play svg {
  width: 11px;
  height: 11px;
}

.section__play:hover:not(:disabled) {
  border-color: var(--cyan);
  background: rgba(94, 234, 212, 0.14);
  box-shadow: 0 0 12px rgba(94, 234, 212, 0.18);
}

.section__play:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.section h2 {
  margin: 0 0 10px;
  font-size: 18px;
  color: #e6f1ff;
}

.section__overview {
  margin: 0 0 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(94, 234, 212, 0.05);
  font-size: 12px;
  line-height: 1.7;
  color: #86d9cd;
  white-space: pre-line;
}

.section__topics {
  margin: 0 0 12px;
  font-size: 11px;
  line-height: 1.7;
  color: #7c8fb0;
  white-space: pre-line;
}

.section__content {
  margin: 0;
  font-size: 14px;
  line-height: 1.95;
  color: #c3d0e6;
  white-space: pre-wrap;
}

@keyframes scan {
  0% { transform: translateY(0); opacity: 0; }
  8% { opacity: 0.7; }
  92% { opacity: 0.7; }
  100% { transform: translateY(100vh); opacity: 0; }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}

@keyframes blink {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}

@keyframes flow {
  to { transform: translateX(10px); }
}

@keyframes radar {
  0% { transform: translate(-50%, -50%) scale(0.65); opacity: 0.9; }
  100% { transform: translate(-50%, -50%) scale(1.25); opacity: 0; }
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 900px) {
  .console {
    height: auto;
    min-height: 100dvh;
    overflow: visible;
  }

  .workspace {
    flex: none;
    grid-template-columns: 1fr;
  }

  .doc__body {
    grid-template-columns: 1fr;
  }

  .toc {
    position: static;
    padding: 0 0 14px;
    border-right: 0;
    border-bottom: 1px solid rgba(94, 234, 212, 0.14);
  }

  .output {
    overflow: visible;
  }
}

@media (max-width: 600px) {
  .console {
    padding: 14px 12px 32px;
  }

  .topbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .brand__sub {
    display: none;
  }

  .panel__body {
    padding: 16px;
  }

  .audio-bar {
    gap: 8px;
    padding: 10px 12px;
  }

  .audio-bar__wave,
  .audio-bar__tag {
    display: none;
  }

  .audio-bar__track {
    width: 56px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .console__scan,
  .status__dot,
  .progress__fill::after,
  .empty__radar span,
  .section,
  .audio-btn__spinner,
  .audio-bar__wave.active i,
  .mic-btn.active {
    animation: none;
  }
}
</style>
