<script setup>
import { ref, computed } from 'vue'
import { useSettingsStore } from '../stores/settings'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'

const settings = useSettingsStore()
const db = useDbStore()
const ui = useUiStore()

const input = ref('')
const messages = ref([{ role: 'ai', text: 'AI 顾问（Vue3 版）。当前为框架阶段：配置好模型后即可接入真实对话。' }])

const disabled = computed(() => !settings.aiReady)

function send() {
  if (!input.value.trim()) return
  messages.value.push({ role: 'user', text: input.value })
  const q = input.value
  input.value = ''
  if (disabled.value) {
    messages.value.push({ role: 'ai', text: '尚未配置 API Key，请点击右上角「🤖 AI识图」中的配置项填写后再试。' })
    return
  }
  messages.value.push({ role: 'ai', text: `[框架占位] 待迁移 callGai/sendChat 调用逻辑。问题已记录：${q}` })
  ui.say('对话调用逻辑待迁移')
}
</script>

<template>
  <div class="ws">
    <div class="page" style="flex:1;display:flex;flex-direction:column">
      <h2>💬 AI 顾问</h2>
      <p class="sub">
        当前工艺单：{{ db.active?.title || '未选择' }} ·
        模型：{{ settings.ai.model }} ·
        {{ settings.aiReady ? '已配置 Key' : '未配置 Key' }}
      </p>
      <div style="flex:1;overflow:auto;margin:10px 0">
        <div v-for="(m, i) in messages" :key="i" class="cmsg" style="margin-bottom:8px">
          <div class="cmsg-meta">{{ m.role === 'user' ? '我' : 'AI' }}</div>
          <div>{{ m.text }}</div>
        </div>
      </div>
      <div class="chat-composer" style="display:flex;gap:8px">
        <input v-model="input" class="si" style="flex:1" placeholder="问工艺、问偏差、问转产风险..." @keyup.enter="send" />
        <button class="btn a" @click="send">发送</button>
        <button class="btn" @click="ui.openModal('ai')">模型配置</button>
      </div>
    </div>
  </div>
</template>
