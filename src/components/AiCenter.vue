<script setup>
import { reactive } from 'vue'
import BaseModal from './BaseModal.vue'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'

const settings = useSettingsStore()
const ui = useUiStore()
const emit = defineEmits(['close'])

const form = reactive({ ...settings.ai })

const presets = [
  { prov: 'gemini', model: 'gemini-3.8-flash', label: '✨ Google Gemini' },
  { prov: 'chatgpt', model: 'gpt-4o', label: '🤖 OpenAI 官方' },
  { prov: 'openai', model: 'Qwen/Qwen2.5-VL-72B-Instruct', label: '🇨🇳 国内兼容接口' }
]

function pick(p) {
  form.prov = p.prov
  form.model = p.model
}

function save() {
  settings.saveAi(form)
  ui.say('API 配置已保存（仅存本机）')
  emit('close')
}
</script>

<template>
  <BaseModal title="🤖 AI 配置与识图中心" width="720px" head-style="background:linear-gradient(90deg,#1e3a5f,#0284c7)" @close="$emit('close')">
    <div class="cbx">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
        <button v-for="p in presets" :key="p.prov" class="btn p" @click="pick(p)">{{ p.label }}</button>
      </div>
      <div class="fg">
        <div class="fgr"><label>当前平台</label><input v-model="form.prov" /></div>
        <div class="fgr"><label>模型 ID</label><input v-model="form.model" /></div>
        <div class="fgr"><label>API Key（仅存本机）</label><input v-model="form.key" type="password" placeholder="AIza... 或 sk-..." /></div>
        <div class="fgr full"><label>兼容/中转接口 Base URL</label><input v-model="form.baseUrl" placeholder="https://api.siliconflow.cn/v1" /></div>
      </div>
      <button class="btn p" style="margin-top:6px" @click="save">💾 保存 API 配置</button>
      <button class="btn ai" style="margin-top:6px;margin-left:6px" @click="ui.openModal('gai')">🚀 打开 AI 识图</button>
    </div>

    <div class="uz" style="margin-top:10px">
      <div><strong>识图已可用</strong></div>
      <p class="sub" style="margin-top:6px">
        工艺单识别、生产记录识别、多图合并、进度条与结果自动入库（runGai / callGai / smartMatchSheet）已迁移到本版本：
        顶部【🤖 AI识图】打开识图面板，先在这里配好 API Key 即可使用。
      </p>
    </div>
  </BaseModal>
</template>
