<script setup>
import { useRoute, useRouter } from 'vue-router'
import { useSettingsStore } from '../stores/settings'

const route = useRoute()
const router = useRouter()
const settings = useSettingsStore()

const tabs = [
  { name: 'process', label: '📋 标准工艺单', cls: '' },
  { name: 'production', label: '🏭 实际生产', cls: 'on-pr' },
  { name: 'analysis', label: '🔍 预测分析', cls: 'on-pm' },
  { name: 'chat', label: '💬 AI顾问', cls: 'on-ai' }
]

function go(name) {
  router.push({ name })
}
</script>

<template>
  <div class="vt">
    <div class="vtg">
      <button
        v-for="t in tabs"
        :key="t.name"
        class="vtb"
        :class="{ [t.cls || 'on']: route.name === t.name }"
        @click="go(t.name)"
      >{{ t.label }}</button>
    </div>
    <div class="fc">
      <span>字体：</span>
      <button class="fb" @click="settings.setFontSize(settings.fontSize - 1)">A-</button>
      <strong style="min-width:32px;text-align:center">{{ settings.fontSize }}px</strong>
      <button class="fb" @click="settings.setFontSize(settings.fontSize + 1)">A+</button>
      <button class="fb" @click="settings.setFontSize(13)">重置</button>
    </div>
  </div>
</template>
