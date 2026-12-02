/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** DeepSeek API Key，配置在 .env.local 中 */
  readonly VITE_DEEPSEEK_API_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
