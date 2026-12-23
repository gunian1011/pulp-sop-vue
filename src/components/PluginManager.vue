<script setup>
import { ref, onMounted } from 'vue'
import BaseModal from './BaseModal.vue'
import { useUiStore } from '../stores/ui'

const ui = useUiStore()
const emit = defineEmits(['close'])
const plugins = ref([])
const raw = ref('')

function load() {
  try {
    plugins.value = JSON.parse(localStorage.getItem('sop_plugins') || '[]')
  } catch {
    plugins.value = []
  }
}

function add() {
  if (!raw.value.trim()) return ui.say('请粘贴插件 JSON')
  try {
    const p = JSON.parse(raw.value)
    plugins.value.push(p)
    localStorage.setItem('sop_plugins', JSON.stringify(plugins.value))
    raw.value = ''
    ui.say('插件已保存到本机')
  } catch (e) {
    ui.say('JSON 解析失败：' + e.message)
  }
}

function remove(i) {
  plugins.value.splice(i, 1)
  localStorage.setItem('sop_plugins', JSON.stringify(plugins.value))
}

onMounted(load)
</script>

<template>
  <BaseModal title="🧩 插件扩展" width="620px" head-style="background:#0369a1" @close="$emit('close')">
    <textarea v-model="raw" rows="4" class="si" placeholder="粘贴插件 JSON..."></textarea>
    <button class="btn pm" style="margin-top:6px" @click="add">粘贴安装</button>
    <div style="margin-top:10px">
      <div v-for="(p, i) in plugins" :key="i" class="cbx" style="margin-bottom:6px;display:flex;justify-content:space-between;align-items:center">
        <span>{{ p.name || p.title || '未命名插件' }} <span class="chip">{{ p.version || '—' }}</span></span>
        <button class="btn d" @click="remove(i)">移除</button>
      </div>
      <div v-if="!plugins.length" class="empty">暂无插件</div>
    </div>
    <p class="sub" style="margin-top:8px">原 runAllPlgs() 的运行时插件执行逻辑需在迁移第二阶段做安全沙箱评估后再接入。</p>
  </BaseModal>
</template>
