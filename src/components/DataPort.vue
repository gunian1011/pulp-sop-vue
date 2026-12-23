<script setup>
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { useCloudStore } from '../stores/cloud'
import {
  exportAllJson, exportOneJson, exportSheetsCsv, exportRecordsCsv,
  parseSheetsJson, readFileText
} from '../services/exchange'

const db = useDbStore()
const ui = useUiStore()
const cloud = useCloudStore()
const emit = defineEmits(['close'])

const fileName = ref('')
const pending = ref([])
const parseErr = ref('')
const busy = ref(false)

const total = computed(() => db.sheets.length)
const dupCount = computed(() => {
  const ids = new Set(db.sheets.map((s) => s.id))
  return pending.value.filter((s) => ids.has(s.id)).length
})

function doExportAll() {
  if (!total.value) return ui.say('本机暂无数据，无可导出内容', 3000)
  const n = exportAllJson(db.sheets)
  ui.say(`已导出全库 ${n} 份工艺单（JSON）`, 3500)
}

function doExportOne() {
  if (!db.active) return ui.say('请先选中一份工艺单', 3000)
  exportOneJson(db.active)
  ui.say('已导出当前工艺单', 3000)
}

function doSheetsCsv() {
  if (!total.value) return ui.say('本机暂无数据', 3000)
  const n = exportSheetsCsv(db.sheets)
  ui.say(`已导出工艺单清单 CSV（${n} 行，Excel 可直接打开）`, 4000)
}

function doRecordsCsv() {
  const n = exportRecordsCsv(db.sheets)
  if (!n) return ui.say('没有生产记录可导出', 3000)
  ui.say(`已导出生产记录明细 CSV（${n} 条）`, 4000)
}

async function onFile(e) {
  const f = e.target.files?.[0]
  if (!f) return
  fileName.value = f.name
  parseErr.value = ''
  pending.value = []
  try {
    const text = await readFileText(f)
    const arr = parseSheetsJson(text)
    if (!arr.length) throw new Error('文件中未识别到工艺单')
    pending.value = arr
  } catch (err) {
    parseErr.value = err.message || '解析失败'
  } finally {
    e.target.value = ''
  }
}

async function doImport(mode) {
  if (!pending.value.length) return
  busy.value = true
  try {
    if (mode === 'replace' && !confirm(`覆盖导入会先清空本机现有 ${total.value} 份工艺单，再用文件中的 ${pending.value.length} 份替换。若已开启云同步自动上传，云端也会被同步为文件内容。确定继续？`)) {
      busy.value = false
      return
    }
    const n = await db.importSheets(pending.value, mode)
    ui.say(`导入完成：${mode === 'replace' ? '覆盖' : '合并'} ${n} 份工艺单`, 4000)
    pending.value = []
    fileName.value = ''
    emit('close')
  } catch (e) {
    ui.say('导入失败：' + e.message, 4000)
  } finally {
    busy.value = false
  }
}

function doPullCloud() {
  if (!cloud.ready) return ui.say('请先在云同步里填写 Token 与云库 ID', 3500)
  emit('close')
  ui.openModal('cloud')
}
</script>

<template>
  <BaseModal title="🗂️ 数据导入导出（框架本体不含业务数据）" width="560px" head-style="background:#0f766e" @close="$emit('close')">
    <div class="mb ok">
      本机 {{ total }} 份工艺单 · 框架内置 0 份
      <span v-if="cloud.lastSync" style="font-weight:600;opacity:.85"> · 云端最后同步：{{ cloud.lastSync }}</span>
    </div>

    <p class="sub" style="margin:6px 0 10px">
      框架只负责界面与逻辑，不含任何示例/模板业务数据。数据只有三个来源：你的云端库拉取、你导入的 JSON 备份、你手动新建。
    </p>

    <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;margin-bottom:10px">
      <div style="font-size:12.5px;font-weight:700;color:#0f766e;margin-bottom:7px">导出</div>
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        <button class="btn p" :disabled="!total" @click="doExportAll">📤 全库 JSON</button>
        <button class="btn" :disabled="!db.active" @click="doExportOne">📄 当前工艺单 JSON</button>
        <button class="btn" :disabled="!total" @click="doSheetsCsv">📊 工艺单清单 CSV</button>
        <button class="btn" @click="doRecordsCsv">📊 生产记录明细 CSV</button>
      </div>
      <p class="sub" style="margin-top:6px">全库 JSON 与原单文件版结构一致，可直接回灌旧版台账；CSV 带 BOM，Excel 双击打开不乱码。</p>
    </div>

    <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px">
      <div style="font-size:12.5px;font-weight:700;color:#0f766e;margin-bottom:7px">导入</div>
      <input type="file" accept=".json,.txt,application/json,text/plain" style="font-size:12px" @change="onFile" />
      <div v-if="parseErr" class="mb w" style="margin-top:8px">{{ fileName }}：{{ parseErr }}</div>
      <div v-else-if="pending.length" class="mb ok" style="margin-top:8px">
        {{ fileName }}：识别到 {{ pending.length }} 份工艺单<template v-if="dupCount">，其中 {{ dupCount }} 份与本机同 ID（合并时按文件内容覆盖）</template>
      </div>
      <div v-if="pending.length" style="display:flex;gap:7px;margin-top:8px">
        <button class="btn p" :disabled="busy" @click="doImport('merge')">➕ 合并导入</button>
        <button class="btn pr" :disabled="busy" @click="doImport('replace')">♻️ 覆盖导入</button>
      </div>
      <p class="sub" style="margin-top:6px">支持三种 JSON：工艺单数组、{{ '{ sheets: [...] }' }}、单份工艺单对象。</p>
    </div>

    <div style="display:flex;gap:7px;margin-top:10px">
      <button class="btn a" @click="doPullCloud">☁️ 去云端拉取数据</button>
    </div>

    <template #footer>
      <button class="btn" @click="$emit('close')">关闭</button>
    </template>
  </BaseModal>
</template>
