<script setup>
import { computed, onMounted, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { useCloudStore } from '../stores/cloud'
import { useUiStore } from '../stores/ui'

const cloud = useCloudStore()
const ui = useUiStore()

const LS_KEY = 'sop_wet_chem_data'

const list = ref([])
const cat = ref('全部')
const kw = ref('')
const showImp = ref(false)
const showAdd = ref(false)
const impText = ref('')
const impMode = ref('merge') // merge | replace

const blank = () => ({ name: '', cat: '', role: '', timing: '', dosage: '', overdose: '', note: '' })
const form = ref(blank())

// 字段兼容：既接受可读字段名，也接受原版简写 n/c/r/t/d/o
function norm(x) {
  if (!x || typeof x !== 'object') return null
  const name = String(x.name != null ? x.name : x.n != null ? x.n : '').trim()
  if (!name) return null
  const p = (k, sk) => String(x[k] != null ? x[k] : x[sk] != null ? x[sk] : '').trim()
  return {
    name,
    cat: p('cat', 'c') || '其他',
    role: p('role', 'r'),
    timing: p('timing', 't'),
    dosage: p('dosage', 'd'),
    overdose: p('overdose', 'o'),
    note: String(x.note == null ? '' : x.note).trim()
  }
}

// 兼容数组 / {items:[...]} / 单对象
function pickList(v) {
  if (Array.isArray(v)) return v
  if (v && Array.isArray(v.items)) return v.items
  if (v && typeof v === 'object') return [v]
  return []
}

function load() {
  try {
    list.value = pickList(JSON.parse(localStorage.getItem(LS_KEY) || '[]')).map(norm).filter(Boolean)
  } catch (e) {
    list.value = []
  }
}


// 写入后沿用云同步链路：湿部化工数据已纳入云端 bundle（key: sop_wet_chem_data）
function save(next) {
  list.value = next
  localStorage.setItem(LS_KEY, JSON.stringify(next))
  cloud.schedulePush()
}

const cats = computed(() => ['全部', ...new Set(list.value.map((x) => x.cat || '其他'))])

const shown = computed(() => {
  const q = kw.value.trim().toLowerCase()
  return list.value.filter(
    (x) => (cat.value === '全部' || (x.cat || '其他') === cat.value) && (!q || JSON.stringify(x).toLowerCase().includes(q))
  )
})

function imp() {
  const raw = (impText.value || '').trim()
  if (!raw) return alert('请先选文件或粘贴化工数据')
  try {
    const arr = pickList(JSON.parse(raw)).map(norm).filter(Boolean)
    if (!arr.length) throw new Error('未解析到有效条目（需包含化工名称）')
    if (impMode.value === 'replace') {
      if (!confirm(`覆盖导入将清空现有 ${list.value.length} 条数据，确定？`)) return
      save(arr)
    } else {
      const map = new Map(list.value.map((x) => [x.name, x]))
      arr.forEach((x) => map.set(x.name, x))
      save([...map.values()])
    }
    showImp.value = false
    impText.value = ''
    ui.say(`✅ 已导入 ${arr.length} 种湿部化工（${impMode.value === 'replace' ? '覆盖' : '合并'}）`)
  } catch (e) {
    alert('导入失败：' + e.message)
  }
}

function onFile(e) {
  const f = e.target.files?.[0]
  e.target.value = ''
  if (!f) return
  const r = new FileReader()
  r.onload = () => (impText.value = String(r.result || '').replace(/^\uFEFF/, ''))
  r.readAsText(f, 'utf-8')
}

function onDrop(e) {
  const f = e.dataTransfer?.files?.[0]
  if (!f) return
  const r = new FileReader()
  r.onload = () => (impText.value = String(r.result || '').replace(/^\uFEFF/, ''))
  r.readAsText(f, 'utf-8')
}

function add() {
  const n = form.value.name.trim()
  if (!n) return alert('请填写化工名称')
  const it = {
    name: n,
    cat: form.value.cat.trim() || '其他',
    role: form.value.role.trim(),
    timing: form.value.timing.trim(),
    dosage: form.value.dosage.trim(),
    overdose: form.value.overdose.trim(),
    note: form.value.note.trim()
  }
  save([it, ...list.value])
  form.value = blank()
  showAdd.value = false
  ui.say('已保存')
}

function del(i) {
  const x = list.value[i]
  if (!x) return
  if (!confirm(`删除【${x.name}】？`)) return
  const next = [...list.value]
  next.splice(i, 1)
  save(next)
}

function exportJson() {
  const blob = new Blob([JSON.stringify(list.value)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = '湿部化工数据.json'
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    URL.revokeObjectURL(url)
    a.remove()
  }, 0)
}

onMounted(load)
</script>

<template>
  <BaseModal title="🧪 湿部化工百科（框架与数据分离）" width="860px" head-style="background:var(--pm)" @close="$emit('close')">
    <div style="display: flex; gap: 6px; flex-wrap: wrap">
      <input v-model="kw" class="si" style="flex: 1; min-width: 160px" placeholder="搜化工名、作用、过量后果..." />
      <button class="btn a" @click="showImp = !showImp">📥 导入化工数据</button>
      <button class="btn pm" @click="showAdd = !showAdd">+ 新增化工</button>
      <button class="btn" @click="exportJson">导出(.json)</button>
    </div>

    <div v-if="showImp" class="cbx">
      <div class="fpb" style="margin-bottom: 6px" @dragover.prevent @drop.prevent="onDrop">
        <label class="btn a" style="cursor: pointer">
          📂 选/拖入 .txt/.json 文件
          <input type="file" accept=".txt,.json" class="hidden" @change="onFile" />
        </label>
        <button class="btn pm" @click="imp">确认导入</button>
      </div>
      <textarea v-model="impText" rows="4" class="si" placeholder="粘贴湿部化工 JSON（数组 / {items:[...]} / 单对象均可）..."></textarea>
      <div class="pills" style="margin-top: 6px">
        <span class="hint" style="align-self: center">导入模式：</span>
        <button :class="{ on: impMode === 'merge' }" @click="impMode = 'merge'">合并（同名覆盖）</button>
        <button :class="{ on: impMode === 'replace' }" @click="impMode = 'replace'">覆盖（清空后导入）</button>
      </div>
    </div>

    <div v-if="showAdd" class="cbx">
      <div class="fg">
        <div class="fgr"><label>化工名称</label><input v-model="form.name" /></div>
        <div class="fgr"><label>分类</label><input v-model="form.cat" placeholder="助留/施胶/淀粉/增强/pH/消泡" /></div>
        <div class="fgr full"><label>主要作用</label><input v-model="form.role" /></div>
        <div class="fgr"><label>添加时机与加药点</label><input v-model="form.timing" /></div>
        <div class="fgr"><label>常规加入量</label><input v-model="form.dosage" /></div>
        <div class="fgr full"><label>加入量过高/过低后果</label><textarea v-model="form.overdose" rows="2"></textarea></div>
        <div class="fgr full"><label>禁忌与注意</label><input v-model="form.note" /></div>
      </div>
      <button class="btn pm" style="margin-top: 6px" @click="add">保存</button>
    </div>

    <div style="display: flex; gap: 5px; flex-wrap: wrap">
      <span v-for="c in cats" :key="c" class="dfp" :class="{ on: c === cat }" @click="cat = c">{{ c }}</span>
    </div>

    <div>
      <div v-for="(x, i) in shown" :key="x.name + i" class="ac linkage" style="margin-bottom: 9px">
        <h4 style="display: flex; justify-content: space-between">
          <span>🧪 {{ x.name }} <span class="rt">{{ x.cat || '' }}</span></span>
          <button class="btn d" style="padding: 1px 6px; font-size: 11px" @click="del(list.indexOf(x))">删</button>
        </h4>
        <p><strong>核心作用：</strong>{{ x.role }}</p>
        <p><strong>添加时机：</strong>{{ x.timing }}</p>
        <p><strong>加入量：</strong><strong>{{ x.dosage }}</strong></p>
        <p style="color: #991b1b; background: #fef2f2; padding: 4px 7px; border-radius: 4px; margin: 4px 0">
          <strong>⚠ 加入过高/过低后果：</strong>{{ x.overdose }}
        </p>
        <p style="color: #475569"><strong>禁忌注意：</strong>{{ x.note || '—' }}</p>
      </div>
      <p v-if="!shown.length" style="text-align: center; color: #64748b; padding: 20px">
        湿部化工库为空 · 化工数据不属于框架本体，请导入或新增
      </p>
    </div>
  </BaseModal>
</template>
