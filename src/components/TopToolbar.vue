<script setup>
import { computed } from 'vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { useCloudStore } from '../stores/cloud'
import { exportOneJson } from '../services/exchange'

const db = useDbStore()
const ui = useUiStore()
const cloud = useCloudStore()
const title = computed(() => db.active?.title || '纯框架模式')
const cloudLabel = computed(() => (cloud.busy ? '☁️ 同步中…' : '☁️ 云同步'))

function doExportOne() {
  if (!db.active) return ui.say('请先选中一份工艺单', 3000)
  exportOneJson(db.active)
  ui.say('已导出当前工艺单 JSON', 3000)
  ui.toggleMore()
}
</script>

<template>
  <div class="tb">
    <div class="tbl">
      <button class="btn" @click="ui.toggleSidebar()">☰ 目录</button>
      <strong>{{ title }}</strong>
    </div>
    <div class="tba">
      <button class="btn ai" @click="ui.openModal('gai')">🤖 AI识图</button>
      <button class="btn p" :disabled="cloud.busy" @click="ui.openModal('cloud')">{{ cloudLabel }}</button>
      <button class="btn a" @click="ui.openModal('data')">📥 导入</button>
      <button class="btn p" @click="() => window.print()">🖨️ 打印</button>
      <button class="btn" @click="ui.toggleMore()">⚙️ 更多 ▾</button>
      <div class="more-menu" :class="{ hidden: !ui.moreOpen }">
        <button @click="ui.openModal('editor')">✏️ 编辑制浆标准</button>
        <button @click="ui.openModal('role')">👷 AI岗位分析</button>
        <button @click="doExportOne">📤 导出当前(.json)</button>
        <button @click="ui.openModal('data')">🗂️ 数据导入导出（CSV/全库）</button>
        <button class="d" @click="db.remove(db.activeId)">🗑️ 删除当前工艺单</button>
      </div>
    </div>
  </div>
</template>
