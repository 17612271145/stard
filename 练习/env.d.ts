/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 各模型 API Key，配置在 .env.local 中 */
  readonly VITE_DEEPSEEK_API_KEY: string
  readonly VITE_QWEN_API_KEY: string
  readonly VITE_ZHIPU_API_KEY: string
  readonly VITE_MOONSHOT_API_KEY: string
  readonly VITE_OPENAI_API_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
