import { defineStore } from 'pinia'

// 原项目散落在 localStorage 的 6 个 key，统一收口到 settings store
const K = {
  font: 'sop_font_size',
  ai: 'sop_gai_cfg',
  cloud: 'cl_m'
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    fontSize: parseInt(localStorage.getItem(K.font) || '13', 10),
    ai: readJSON(K.ai, {
      prov: 'gemini',
      model: 'gemini-3.8-flash',
      key: '',
      baseUrl: ''
    }),
    cloud: {
      mode: localStorage.getItem(K.cloud) || 'gist',
      token: localStorage.getItem('cl_t') || '',
      gistId: localStorage.getItem('cl_g') || '',
      url: localStorage.getItem('cl_u') || '',
      key: localStorage.getItem('cl_k') || '',
      auto: localStorage.getItem('cl_a') === '1'
    }
  }),
  getters: {
    // gist 模式需要 token + gistId；custom 模式只需要接口地址
    cloudReady: (s) =>
      s.cloud.mode === 'custom' ? !!s.cloud.url : !!(s.cloud.token && s.cloud.gistId),
    aiReady: (s) => !!s.ai.key
  },
  actions: {
    setFontSize(px) {
      const v = Math.min(20, Math.max(10, px))
      this.fontSize = v
      localStorage.setItem(K.font, String(v))
    },
    saveAi(cfg) {
      this.ai = { ...this.ai, ...cfg }
      localStorage.setItem(K.ai, JSON.stringify(this.ai))
    },
    saveCloud(cfg) {
      this.cloud = { ...this.cloud, ...cfg }
      localStorage.setItem(K.cloud, this.cloud.mode)
      localStorage.setItem('cl_t', this.cloud.token)
      localStorage.setItem('cl_g', this.cloud.gistId)
      localStorage.setItem('cl_u', this.cloud.url)
      localStorage.setItem('cl_k', this.cloud.key)
      localStorage.setItem('cl_a', this.cloud.auto ? '1' : '0')
    }
  }
})
