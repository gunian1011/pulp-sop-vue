<script setup>
import { computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { useAiStore, AUTO } from '../stores/ai'
import { useDbStore } from '../stores/db'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'

const ai = useAiStore()
const db = useDbStore()
const settings = useSettingsStore()
const ui = useUiStore()
const emit = defineEmits(['close'])

const dragging = ref(false)
const fileInput = ref(null)

const modelText = computed(() => `${settings.ai.prov} / ${settings.ai.model || '未设置'}`)
const targets = computed(() => [{ id: AUTO, title: '🤖 自动匹配工艺单' }, ...db.sheets.map((s) => ({ id: s.id, title: `${s.title}（${s.date}）` }))])

function pick() {
  fileInput.value?.click()
}
function onFiles(e) {
  const files = e.target?.files
  if (files?.length) ai.addFiles(files)
  if (e.target) e.target.value = ''
}
function onDrop(e) {
  dragging.value = false
  const files = e.dataTransfer?.files
  if (files?.length) ai.addFiles(files)
}
function onDragOver(e) {
  e.preventDefault()
  dragging.value = true
}
function onDragLeave() {
  dragging.value = false
}
async function run() {
  await ai.run()
}
function goSheet() {
  if (!ai.lastSheetId) return
  db.select(ai.lastSheetId)
  ui.say('已打开识图生成的工艺单')
  emit('close')
}
</script>

<template>
  <BaseModal title="🤖 AI 识图（工艺单 / 生产记录入库）" width="900px" head-style="background:linear-gradient(90deg,#1e3a5f,#0284c7)" @close="$emit('close')">
    <!-- 模式与模型 -->
    <div class="fg" style="background:#f0f9ff;padding:9px;border-radius:6px;border:1px solid #bae6fd">
      <div class="fgr">
        <label>识别模式</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn" :class="{ p: ai.mode === 'sop' }" @click="ai.mode = 'sop'">📋 工艺单识别</button>
          <button class="btn" :class="{ p: ai.mode === 'prod' }" @click="ai.mode = 'prod'">🏭 生产记录识别</button>
        </div>
      </div>
      <div class="fgr">
        <label>当前模型</label>
        <span style="font-family:Consolas,monospace">{{ modelText }}</span>
        <button class="btn" style="margin-left:8px" @click="ui.openModal('ai')">⚙️ 换模型/Key</button>
      </div>
      <div v-if="ai.mode === 'prod'" class="fgr">
        <label>入库目标</label>
        <select v-model="ai.targetId" class="chat-sheet-sel" style="max-width:none;flex:1">
          <option v-for="t in targets" :key="t.id" :value="t.id">{{ t.title }}</option>
        </select>
      </div>
    </div>

    <!-- 上传区 -->
    <div
      class=""
      style="margin-top:10px;border:2px dashed #93c5fd;border-radius:8px;padding:14px;text-align:center;background:#f8fbff;cursor:pointer"
      :class="{ 'drag-on': dragging }"
      @click="pick"
      @dragover="onDragOver"
      @dragenter.prevent="dragging = true"
      @dragleave="onDragLeave"
      @drop.prevent="onDrop"
    >
      <div style="font-size:13px;font-weight:700;color:#0369a1">
        {{ ai.imgs.length ? `已加载 ${ai.imgs.length} 张图片，可继续点击或拖入追加` : '点击选择图片，或把图片拖到这里' }}
      </div>
      <div style="font-size:11.5px;color:#64748b;margin-top:3px">支持多张合并识别同一份单；单张建议 ≤ 3MB（会按原图上传，避免细节丢失）</div>
      <input ref="fileInput" type="file" accept="image/*" multiple hidden @change="onFiles" />
    </div>

    <div v-if="ai.imgs.length" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
      <div v-for="(u, i) in ai.imgs" :key="i" style="position:relative">
        <img :src="u" style="max-height:92px;border:1px solid #cbd5e1;border-radius:4px;display:block" />
        <button
          style="position:absolute;top:2px;right:2px;background:#dc2626;color:#fff;border:none;border-radius:3px;padding:0 5px;cursor:pointer;line-height:16px"
          @click.stop="ai.removeAt(i)"
        >✕</button>
      </div>
      <button class="btn" style="align-self:flex-end" @click="ai.clearImgs()">🗑 清空图片</button>
    </div>

    <!-- 补充文字 -->
    <div class="fgr full" style="margin-top:10px">
      <label>补充文字信息（可选，优先级高于图片）</label>
      <textarea
        v-model="ai.extra"
        rows="2"
        placeholder="例如：这是 3 号线 12 月 20 日夜班的记录，其中网速 760 是手写补记"
      ></textarea>
    </div>

    <!-- 进度 -->
    <div v-if="ai.busy || ai.pct > 0" class="prog-wrap" style="margin-top:10px">
      <div class="prog-bar" :class="{ run: ai.busy }" :style="{ width: ai.pct + '%' }"></div>
      <span>{{ ai.pct }}% {{ ai.stage }}</span>
    </div>

    <div v-if="ai.logs.length" class="ai-log" style="margin-top:8px;height:104px">
      <div v-for="(l, i) in ai.logs" :key="i">{{ l }}</div>
    </div>

    <div v-if="ai.lastSummary" class="ac engine" style="margin-top:10px">
      <div class="ai-sec-t">✅ 入库回执</div>
      <pre style="white-space:pre-wrap;font-size:12.5px;line-height:1.7;margin:0">{{ ai.lastSummary }}</pre>
    </div>
    <div v-if="ai.lastErr" class="ac risk" style="margin-top:10px">
      <span class="warn-chip">识别失败</span>
      <div style="margin-top:4px">{{ ai.lastErr }}</div>
    </div>

    <template #footer>
      <button class="btn ai" :disabled="!ai.canRun" @click="run">{{ ai.busy ? '识别中…' : '🚀 开始识别并入档' }}</button>
      <button v-if="ai.lastSheetId" class="btn p" @click="goSheet">📂 查看结果工艺单</button>
      <button class="btn" @click="ai.resetAll()">重置</button>
      <button class="btn" @click="$emit('close')">关闭</button>
    </template>
  </BaseModal>
</template>
