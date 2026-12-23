// AI 调用层：逐行对齐原项目 ai_ext.js 的 callGai，改为接收配置对象、去掉 DOM 依赖
// 支持三类通道：Google Gemini 原生 / OpenAI 官方 / 一切 OpenAI 兼容中转

export const DEFAULT_BASE = 'https://api.siliconflow.cn/v1'

export const PRESETS = [
  { prov: 'gemini', model: 'gemini-3.8-flash', label: '✨ Google Gemini' },
  { prov: 'chatgpt', model: 'gpt-4o', label: '🤖 OpenAI 官方' },
  { prov: 'openai', model: 'Qwen/Qwen2.5-VL-72B-Instruct', label: '🇨🇳 国内兼容接口' }
]

const TIMEOUT_MS = 120000

/**
 * 统一 AI 调用入口
 * @param {{prov?:string, model?:string, key?:string, baseUrl?:string}} cfg
 * @param {string} prompt 提示词
 * @param {string[]} imgs dataURL 数组
 * @returns {Promise<string>} 模型原始返回文本
 */
export async function callGai(cfg, prompt, imgs = []) {
  const prov = String(cfg?.prov || 'gemini').trim()
  const mod = String(cfg?.model || 'gemini-3.8-flash').trim()
  const key = String(cfg?.key || '').trim()
  const url = String(cfg?.baseUrl || DEFAULT_BASE).trim().replace(/\/$/, '')
  if (!key) throw new Error('请先在【⚙️ AI 配置】里填入 API Key')

  const list = imgs || []
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  try {
    if (prov === 'gemini') {
      const parts = [{ text: prompt }]
      list.forEach((u) => {
        const m = String(u || '').match(/^data:([^;]+);base64,(.+)$/)
        if (m) parts.push({ inlineData: { mimeType: m[1], data: m[2] } })
      })
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${mod}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1 } })
        }
      )
      if (r.status === 429) {
        throw new Error(`模型 ${mod} 今日免费额度(20次)已用完！请切到 gemini-4-hydrogen / gemini-3.5-flash-lite 或改用 ChatGPT！`)
      }
      if (!r.ok) throw new Error('HTTP ' + r.status + ': ' + (await r.text()).slice(0, 300))
      const d = await r.json()
      return (d.candidates?.[0]?.content?.parts || []).filter((x) => !x.thought).map((x) => x.text || '').join('')
    }

    const ep = prov === 'chatgpt' ? 'https://api.openai.com/v1/chat/completions' : `${url}/chat/completions`
    const ct = [{ type: 'text', text: prompt }]
    list.forEach((u) => ct.push({ type: 'image_url', image_url: { url: u } }))
    const r = await fetch(ep, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      signal: ctrl.signal,
      body: JSON.stringify({ model: mod, temperature: 0.1, messages: [{ role: 'user', content: ct }] })
    })
    if (r.status === 429) throw new Error(`当前接口(${mod})请求超限或余额不足(429)！`)
    if (!r.ok) throw new Error('HTTP ' + r.status + ': ' + (await r.text()).slice(0, 300))
    const d = await r.json()
    return d.choices[0].message.content
  } catch (e) {
    if (e?.name === 'AbortError') throw new Error('请求超时（120 秒）：请检查网络，或换用响应更快的模型')
    if (e instanceof TypeError) throw new Error('网络请求失败：' + e.message + '（可能是 CORS 或网络不通）')
    throw e
  } finally {
    clearTimeout(timer)
  }
}
