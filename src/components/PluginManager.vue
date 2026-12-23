<script setup>
import { ref, computed, onMounted } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { usePluginStore } from '../stores/plugin'
import { nowStr } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const plugin = usePluginStore()
const emit = defineEmits(['close'])

const raw = ref('')
const kw = ref('')          // 查看代码：插件 id
const pendingDel = ref('')  // 待删除二次确认的插件 id
const runningLocal = ref(false)

const list = computed(() => plugin.list)
const enabledCount = computed(() => plugin.enabled.length)

onMounted(() => plugin.init())

async function installText() {
  const t = raw.value.trim()
  if (!t) return ui.say('请粘贴插件 JSON')
  let r
  try {
    r = plugin.install(t)
  } catch (e) {
    return ui.say('JSON 解析失败：' + ((e && e.message) || e))
  }
  if (!r.ok) return ui.say(r.msg)
  raw.value = ''
  pendingDel.value = ''
  kw.value = ''
  await runOnce(true)
  ui.say(`已安装 ${r.added} 个插件${r.updated ? `，更新 ${r.updated} 个同名插件` : ''}${r.skipped ? `，跳过 ${r.skipped} 条` : ''}`)
}

function pickFile(ev) {
  const f = ev.target.files && ev.target.files[0]
  if (!f) return
  const fr = new FileReader()
  fr.onload = () => {
    raw.value = String(fr.result || '')
    installText()
  }
  fr.onerror = () => ui.say('文件读取失败')
  fr.readAsText(f, 'utf-8')
  ev.target.value = ''
}

function toggle(id) {
  plugin.toggle(id)
  runOnce()
}

function askRemove(id) {
  pendingDel.value = pendingDel.value === id ? '' : id
}

function doRemove(id) {
  const p = plugin.list.find((x) => x.id === id)
  plugin.remove(id)
  pendingDel.value = ''
  kw.value = ''
  runOnce(true)
  ui.say(`已移除插件：${p ? p.name : id}`)
}

async function runOnce(silent = false) {
  if (runningLocal.value) return
  if (!db.ready || !db.sheets.length) {
    if (!silent) ui.say('库为空，插件未执行')
    return
  }
  if (!plugin.enabled.length) {
    if (!silent) ui.say('当前无启用插件，未执行')
    return
  }
  runningLocal.value = true
  try {
    await plugin.runAll(db, ui)
    if (silent) return
    const last = plugin.logs[0]
    ui.say(last ? `运行完成：${last.ok ? '成功' : '有异常，见运行日志'}` : '无启用插件')
  } finally {
    runningLocal.value = false
  }
}

function exportList() {
  try {
    const blob = new Blob([JSON.stringify(plugin.list, null, 2)], { type: 'application/json;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'plugins-' + nowStr().replace(/[^\d]/g, '').slice(0, 12) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    ui.say('已导出插件列表')
  } catch (e) {
    ui.say('导出失败：' + ((e && e.message) || e))
  }
}
</script>

<template>
  <BaseModal title="🧩 插件扩展管理" width="840px" head-style="background:#0369a1" @close="$emit('close')">
    <div class="pl-warn">⚠️ 插件代码在本机直接执行，仅安装你信任来源的插件。</div>

    <div class="fg" style="margin-top:8px">
      <div class="fgr" style="flex:1">
        <label>安装插件（JSON，支持单条对象或数组）</label>
        <textarea v-model="raw" rows="5" class="si" placeholder='{"name":"插件名","code":"API.say(\"你好\")","desc":"说明"}'></textarea>
      </div>
    </div>
    <div class="pl-bar">
      <button class="btn pm" @click="installText">📥 粘贴安装</button>
      <label class="btn" style="cursor:pointer">
        📂 选择 .json 导入
        <input type="file" accept=".json,application/json" style="display:none" @change="pickFile" />
      </label>
      <button class="btn" :disabled="runningLocal" @click="runOnce">▶️ 立即运行全部启用插件</button>
      <button class="btn" @click="exportList">⬇️ 导出插件列表</button>
    </div>

    <div class="pl-hd">
      已安装 <b>{{ plugin.count }}</b> 个 · 启用 <b>{{ enabledCount }}</b> 个
      <span class="chip">存储：localStorage['sop_plgs']</span>
    </div>

    <div style="margin-top:6px">
      <div v-for="p in list" :key="p.id" class="pl-item">
        <div class="pl-row">
          <label class="pl-on">
            <input type="checkbox" :checked="p.on !== false" @change="toggle(p.id)" />
            <span :class="{ off: p.on === false }">{{ p.name }}</span>
          </label>
          <span class="chip">{{ p.on === false ? '已停用' : '启用中' }}</span>
          <span v-if="p.desc" class="pl-desc">{{ p.desc }}</span>
          <span class="pl-ops">
            <button class="btn" @click="kw = kw === p.id ? '' : p.id">{{ kw === p.id ? '收起代码' : '查看代码' }}</button>
            <button v-if="pendingDel !== p.id" class="btn d" @click="askRemove(p.id)">删除</button>
            <template v-else>
              <button class="btn d" @click="doRemove(p.id)">确认删除</button>
              <button class="btn" @click="pendingDel = ''">取消</button>
            </template>
          </span>
        </div>
        <div class="pl-meta">{{ p.createdAt }} · {{ (p.code || '').length }} 字符</div>
        <pre v-if="kw === p.id" class="pl-code">{{ p.code }}</pre>
      </div>
      <div v-if="!list.length" class="empty">暂无插件。插件只存本机，框架本体不内置任何插件。</div>
    </div>

    <div class="pl-hd" style="margin-top:12px">
      运行日志（最近 {{ plugin.logs.length }} 条 · 累计执行 {{ plugin.runs }} 次）
      <button v-if="plugin.logs.length" class="btn" style="margin-left:8px" @click="plugin.clearLogs()">清空</button>
    </div>
    <div v-if="plugin.logs.length" class="pl-logs">
      <div v-for="(l, i) in plugin.logs" :key="i" class="pl-log" :class="{ bad: !l.ok }">
        <span class="pl-lt">{{ l.at }}</span>
        <b>{{ l.name }}</b>
        <span>{{ l.ok ? '成功' : l.msg }}</span>
      </div>
    </div>
    <div v-else class="hint" style="margin-top:4px">暂无运行记录。库为空时插件不会执行。</div>

    <template #footer>
      <button class="btn" @click="$emit('close')">关闭</button>
    </template>
  </BaseModal>
</template>
