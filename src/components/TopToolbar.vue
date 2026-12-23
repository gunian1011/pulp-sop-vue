<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { useCloudStore } from '../stores/cloud'
import { exportOneJson } from '../services/exchange'
import { CURRENT_VERSION } from '../utils/versionLogs'

const db = useDbStore()
const ui = useUiStore()
const cloud = useCloudStore()
const router = useRouter()

const title = computed(() => db.active?.title || '纯框架模式')
const cloudLabel = computed(() => (cloud.busy ? '☁️ 同步中…' : '☁️ 云同步'))
const hasOrig = computed(() => !!db.active?.imageData)

function doPrint() {
  window.print()
}

function doExportOne() {
  if (!db.active) return ui.say('请先选中一份工艺单', 3000)
  exportOneJson(db.active)
  ui.say('已导出当前工艺单 JSON', 3000)
  ui.toggleMore()
}

function openOrig() {
  if (!db.active) return ui.say('请先选中一份工艺单', 2500)
  if (!db.active.imageData) return ui.say('本单未上传原图', 2500)
  ui.openModal('origImage')
}

function openPm() {
  if (!db.active) return ui.say('请先选中一份工艺单', 2500)
  ui.openModal('paperMachine')
}

// 原版 openProd(null)：跳到生产页并直接弹出空白班次表单
function openProd() {
  if (!db.active) return ui.say('请先选中一份工艺单', 2500)
  ui.toggleMore()
  router.push('/production')
  ui.requestNewProduction()
}

async function delCur() {
  ui.toggleMore()
  if (!db.active) return ui.say('请先选中一份工艺单', 2500)
  if (!confirm(`确定删除工艺单《${db.active.title}》？删除后不可恢复（云端仍保留副本，可重新拉取）。`)) return
  await db.remove(db.activeId)
  ui.say('已删除当前工艺单', 3000)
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
      <button class="btn p" @click="doPrint()">🖨️ 打印</button>
      <button class="btn" @click.stop="ui.toggleMore()">⚙️ 更多 ▾</button>
      <div class="more-menu" :class="{ hidden: !ui.moreOpen }" @click.stop>
        <button @click="ui.openModal('version')">📜 版本更新日志 ({{ CURRENT_VERSION }})</button>
        <button @click="ui.openModal('wetChem')">🧪 湿部化工百科</button>
        <button @click="ui.openModal('plugin')">🧩 插件扩展管理</button>
        <button @click="ui.openModal('editor')">✏️ 编辑制浆标准</button>
        <button @click="openPm">✏️ 编辑抄纸标准</button>
        <button @click="openProd">🏭 + 新增生产班次</button>
        <button @click="ui.openModal('role')">👷 AI岗位分析</button>
        <button :disabled="!hasOrig" :style="{ opacity: hasOrig ? 1 : 0.45 }" @click="openOrig">📷 查看原图对照</button>
        <button @click="doExportOne">📤 导出当前(.json)</button>
        <button @click="ui.openModal('data')">🗂️ 数据导入导出</button>
        <button class="d" @click="delCur">🗑️ 删除当前工艺单</button>
      </div>
    </div>
  </div>
</template>
