import type { Ling } from '@bearbobo/ling'

const FINISHED_EVENT = 'data: {"event":"finished"}'

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface CreateChannelResult {
  message: string
  code: number
  channel: string
}

export interface StreamResult {
  stream: ReadableStream<string>
  controller: ReadableStreamDefaultController<string> | null
  close: () => void
}

class EventChannel {
  private frequency = 100 // 100 ms 异步刷新
  private eventBuffer: string[] = []
  private activeController: ReadableStreamDefaultController<string> | null = null
  public id = ''

  init(ling: Ling): CreateChannelResult {
    this.id = Math.random().toString(36).substring(2, 10)

    // 读取 Ling 输出的 SSE 字符串并暂存到内存。生产环境应换成 Redis 等持久化存储。
    const reader = ling.stream.getReader() as ReadableStreamDefaultReader<string>
    const events = this.eventBuffer

    const pump = ({ done, value }: Awaited<ReturnType<typeof reader.read>>): Promise<void> | void => {
      if (done) return

      const event = value ?? ''
      events.push(event)

      // Ling 在 finished 事件之后不会再输出内容，释放 reader
      if (event.startsWith(FINISHED_EVENT)) {
        void reader.cancel().catch(() => {})
        return
      }

      return reader.read().then(pump)
    }

    void reader.read().then(pump).catch((error: unknown) => {
      console.error('[EventChannel] 读取 Ling 流失败:', error)
    })

    return {
      message: 'success',
      code: 201,
      channel: this.id,
    }
  }

  getStream(lastEventId?: string): StreamResult {
    let controller: ReadableStreamDefaultController<string> | null = null

    const stream = new ReadableStream<string>({
      start(streamController) {
        controller = streamController
      },
    })

    const currentController = controller

    // 同一通道重连时，关闭旧的推送连接，避免重复发送
    if (this.activeController && this.activeController !== currentController) {
      try {
        this.activeController.close()
      } catch {
        /* 已关闭 */
      }
    }
    this.activeController = currentController

    const events = this.eventBuffer
    let index = 0
    let isFinished = false
    let sawFinishedEvent = false

    const enqueue = (event: string) => {
      if (!controller) return
      try {
        controller.enqueue(event)
      } catch {
        /* 客户端已断开 */
      }
    }

    const closeController = () => {
      if (!controller) return
      try {
        controller.close()
      } catch {
        /* 已关闭 */
      }
      controller = null
      if (this.activeController === currentController) {
        this.activeController = null
      }
    }

    const close = () => {
      isFinished = true
      closeController()
    }

    // 浏览器重连时会带上 Last-Event-ID，从这里之后继续推送
    if (lastEventId) {
      for (let j = 0; j < events.length; j++) {
        const event = events[j]
        if (event.startsWith(FINISHED_EVENT)) {
          isFinished = true
          sawFinishedEvent = true
          break
        }
        if (event.includes(`id: ${lastEventId}`)) {
          index = j + 1
          break
        }
      }
    }

    // 先补发已经缓存的存量事件
    for (; index < events.length; index++) {
      const event = events[index]
      enqueue(event)
      if (event.startsWith(FINISHED_EVENT)) {
        isFinished = true
        sawFinishedEvent = true
        break
      }
    }

    // 再轮询等待增量事件
    void (async () => {
      while (!isFinished) {
        await sleep(this.frequency)

        for (; index < events.length; index++) {
          const event = events[index]
          enqueue(event)
          if (event.startsWith(FINISHED_EVENT)) {
            isFinished = true
            sawFinishedEvent = true
            break
          }
        }
      }

      if (sawFinishedEvent) {
        this.eventBuffer = []
        if (EventChannelMap[this.id] === this) {
          delete EventChannelMap[this.id]
        }
      }
      closeController()
    })()

    return { stream, controller: currentController, close }
  }
}

const EventChannelMap: Record<string, EventChannel> = {}

export function getEventChannel(id: string): EventChannel | undefined {
  return EventChannelMap[id]
}

export function createEventChannel(ling: Ling): CreateChannelResult {
  const channel = new EventChannel()
  const result = channel.init(ling)
  EventChannelMap[result.channel] = channel
  return result
}
