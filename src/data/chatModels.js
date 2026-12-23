// AI 顾问可选模型清单（与原版聊天下拉一致，切换时同步 provider）
export const CHAT_MODEL_GROUPS = [
  {
    label: 'ChatGPT',
    prov: 'chatgpt',
    models: ['gpt-6.1-terra', 'gpt-6-luna', 'gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-4o']
  },
  {
    label: 'Gemini',
    prov: 'gemini',
    models: ['gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite']
  },
  {
    label: '国内',
    prov: 'openai',
    models: ['Qwen/Qwen2.5-VL-72B-Instruct', 'qwen-vl-max', 'glm-4v-plus']
  }
]

export const DEFAULT_CHAT_MODEL = 'gemini-3.8-flash'

export function provOfModel(model) {
  const m = String(model || '')
  if (m.startsWith('gpt-')) return 'chatgpt'
  if (m.startsWith('gemini-')) return 'gemini'
  return 'openai'
}
