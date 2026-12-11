import { sttFromMic } from './helper'

interface SpeechSession {
  close: () => void
  startRecord?: boolean
}

export class Recognizer {
  private recorder: MediaRecorder | null = null
  private initialized = false
  private isRecording = false
  private azureSTT: SpeechSession | null = null

  onAudioRecording?: (event: MessageEvent) => void
  onAudioTranscription?: ((transcription: {
    text: string
    delta: string
    done: boolean
  }) => void) | null

  async init() {
    const stream: MediaStream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const audioContext = new AudioContext()
    const mediaStreamSource = audioContext.createMediaStreamSource(stream)

    await audioContext.audioWorklet.addModule('/worklet/vumeter.js')
    const node = new AudioWorkletNode(audioContext, 'vumeter')
    node.port.onmessage = (event: MessageEvent) => {
      if (event.data.volume && this.isRecording) {
        this.onAudioRecording?.(event)
      }
    }

    mediaStreamSource.connect(node).connect(audioContext.destination)
    this.initialized = true
  }

  async cancel() {
    await this.stop()
  }

  get state() {
    return this.recorder?.state
  }

  async start() {
    if (this.isRecording) return

    this.isRecording = true
    try {
      this.azureSTT = await sttFromMic((text, delta, done) => {
        this.onAudioTranscription?.({ text, delta, done })
      })
      if (!this.initialized) {
        await this.init()
      }
    } catch (error) {
      this.isRecording = false
      throw error
    }
  }

  async stop() {
    if (!this.isRecording) return

    this.isRecording = false
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        const session = this.azureSTT
        if (session) {
          session.close()
          if (!session.startRecord) {
            this.onAudioTranscription?.({ text: '', delta: '', done: true })
          }
        }
        this.azureSTT = null
        resolve()
      }, 500)
    })
  }

  async destroy() {
    this.onAudioTranscription = null
    await this.stop()
  }
}
