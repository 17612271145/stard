import Cookie from 'universal-cookie'
import * as speechsdk from 'microsoft-cognitiveservices-speech-sdk'

interface TokenResult {
  authToken: string | null
  region?: string
  error?: unknown
}

async function getTokenOrRefresh(): Promise<TokenResult> {
  const cookie = new Cookie()
  const speechToken = cookie.get('speech-token') as string | undefined

  if (speechToken && speechToken !== 'undefined:undefined') {
    const idx = speechToken.indexOf(':')
    return {
      authToken: speechToken.slice(idx + 1),
      region: speechToken.slice(0, idx),
    }
  }

  try {
    const response = await fetch('/api/voice-token', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    })
    if (!response.ok) {
      throw new Error(`获取语音令牌失败：${response.status}`)
    }

    const { data } = (await response.json()) as {
      data?: { token?: string; region?: string }
    }
    if (!data?.token || !data.region) {
      throw new Error('语音令牌返回不完整')
    }

    cookie.set('speech-token', `${data.region}:${data.token}`, {
      maxAge: 540,
      path: '/',
    })

    return { authToken: data.token, region: data.region }
  } catch (error: unknown) {
    console.error('[voice] 获取令牌失败', error)
    return { authToken: null, error }
  }
}

export async function sttFromMic(
  onMessage: (text: string, delta: string, isClosed: boolean) => void,
) {
  const tokenObj = await getTokenOrRefresh()
  if (!tokenObj.authToken || !tokenObj.region) {
    throw new Error('未获取到 Azure 语音令牌，请检查服务端配置')
  }

  const speechConfig = speechsdk.SpeechConfig.fromAuthorizationToken(
    tokenObj.authToken,
    tokenObj.region,
  )
  speechConfig.speechRecognitionLanguage = 'zh-CN'

  const audioConfig = speechsdk.AudioConfig.fromDefaultMicrophoneInput()
  const recognizer = new speechsdk.SpeechRecognizer(speechConfig, audioConfig)

  let text = ''

  recognizer.recognizing = () => {
    ;(recognizer as unknown as { startRecord?: boolean }).startRecord = true
  }

  recognizer.recognized = (_sender, event) => {
    if (event.result.reason === speechsdk.ResultReason.RecognizedSpeech) {
      text += event.result.text
      onMessage(text, event.result.text, false)
    }
  }

  recognizer.canceled = (_sender, event) => {
    console.error(`[voice] 识别取消：${event.reason}`)
    if (event.reason === speechsdk.CancellationReason.Error) {
      console.error(`[voice] 错误码：${event.errorCode}`)
      console.error(`[voice] 错误详情：${event.errorDetails}`)
    }
    recognizer.stopContinuousRecognitionAsync()
  }

  recognizer.sessionStopped = () => {
    recognizer.stopContinuousRecognitionAsync()
    onMessage(text, '', true)
  }

  recognizer.startContinuousRecognitionAsync()

  return recognizer
}
