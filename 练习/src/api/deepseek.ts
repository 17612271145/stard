import axios from 'axios'

const endpoint = 'https://api.deepseek.com/chat/completions'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export async function chatWithDeepseek(messages: ChatMessage[]): Promise<string> {
  const { data } = await axios.post(
    endpoint,
    {
      model: 'deepseek-chat',
      messages,
      stream: false,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_DEEPSEEK_API_KEY}`,
      },
      timeout: 60_000,
    },
  )
  return data.choices[0].message.content as string
}
