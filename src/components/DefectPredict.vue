<script setup>
import { ref, reactive, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import {
  getDefects, searchDefects, predictDefects, groupByLevel, addDefect, removeDefect,
  exportDefects, defectCount, DEFECT_LEVELS
} from '../services/defectLibrary'

const db = useDbStore()
const ui = useUiStore()
const emit = defineEmits(['close'])

const q = ref('')
const ver = ref(0) // 字典增删后手动触发重算
const showAdd = ref(false)
const collapsed = reactive({})
const form = reactive({ n: '', g: '', c: '', f: '', level: '中' })

const sheet = computed(() => db.active)
const counts = computed(() => {
  void ver.value
  return defectCount()
})

// 当前工艺单实时预测
const live = computed(() => {
  const s = sheet.value
  if (!s) return []
  return predictDefects(s, 20)
})
const liveGroups = computed(() => groupByLevel(live.value))

// 字典检索结果
const allList = computed(() => {
  void ver.value
  return searchDefects(q.value)
})
const groups = computed(() => groupByLevel(allList.value))

function isOpen(name, dft = true) {
  const v = collapsed[name]
  return v === undefined ? dft : !v
}
function toggle(name) {
  collapsed[name] = isOpen(name) ? false : true
}

function pick(name) {
  q.value = name
}

function submitAdd() {
  if (!form.n.trim()) return ui.say('请填写纸病名称')
  if (!form.f.trim()) return ui.say('请填写处置措施')
  const r = addDefect({ ...form })
  if (!r.ok) return ui.say(r.msg)
  form.n = ''
  form.g = ''
  form.c = ''
  form.f = ''
  form.level = '中'
  showAdd.value = false
  ver.value++
  ui.say('已加入纸病库（仅存本机）')
}

function delItem(d) {
  const idx = getDefects().findIndex((x) => x.n === d.n && x.f === d.f)
  const r = removeDefect(idx)
  if (!r.ok) return ui.say(r.msg)
  ver.value++
  ui.say('已删除自定义纸病')
}

// 导出整库为 JSON 文件（浏览器下载）
function exportJson() {
  try {
    const txt = exportDefects()
    const blob = new Blob([txt], { type: 'application/json;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'defect-library-' + new Date().toISOString().slice(0, 10) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    ui.say('已导出纸病库 JSON')
  } catch (e) {
    ui.say('导出失败：' + (e.message || e))
  }
}
</script>

<template>
  <BaseModal title="🩺 纸病库与实时诊断" width="880px" head-style="background:var(--pu)" @close="$emit('close')">
    <!-- 当前单实时预测 -->
    <div class="df-sec">
      <div class="df-hd">
        <b>当前工艺单实时预测</b>
        <span class="chip">{{ sheet ? sheet.title : '未选择工艺单' }}</span>
        <span class="chip">{{ sheet ? sheet.cat || '未分类' : '—' }}</span>
        <span class="chip">{{ sheet ? sheet.spec || '未标注规格' : '—' }}</span>
      </div>
      <div v-if="!sheet" class="empty">请先在侧栏选择工艺单，预测将按当前单的分类、规格、浆料、湿部化学品与生产记录自动匹配。</div>
      <div v-else-if="!live.length" class="empty">当前工艺单文本未命中字典关键词，无预警纸病。</div>
      <div v-else>
        <div v-for="g in liveGroups" :key="'L' + g.level" class="df-grp">
          <div class="df-lv" :class="'lv-' + g.level">{{ g.level }}风险 · {{ g.items.length }}</div>
          <div v-for="d in g.items" :key="'live' + d.name" class="cbx df-cb">
            <div class="df-t" @click="toggle('live' + d.name)">
              <span class="df-name">{{ d.name }}</span>
              <span class="chip">{{ d.g }}</span>
              <span v-if="d.custom" class="chip warn-chip">自定义</span>
              <span class="chip">命中 {{ d.hits.length }}</span>
              <span class="df-arw">{{ isOpen('live' + d.name) ? '−' : '+' }}</span>
            </div>
            <div v-if="isOpen('live' + d.name)" class="df-bd">
              <div class="df-row"><b>命中依据：</b>{{ d.hits.join('、') }}</div>
              <div class="df-row"><b>成因：</b>{{ d.cause || '—' }}</div>
              <div class="df-row"><b>处置措施：</b>{{ d.action || '—' }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 纸病库检索 -->
    <div class="df-sec">
      <div class="df-hd">
        <b>纸病百科（共 {{ counts.total }} 条，内置 {{ counts.builtin }} / 自定义 {{ counts.custom }}）</b>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">
        <input v-model="q" class="si" style="flex:1;min-width:200px" placeholder="搜纸病名称 / 易发条件 / 成因 / 措施（掉粉、起泡、分层…）" />
        <button class="btn pu" @click="showAdd = !showAdd">{{ showAdd ? '收起' : '+ 新增纸病' }}</button>
        <button class="btn" @click="exportJson">导出 JSON</button>
      </div>

      <div v-if="showAdd" class="fg" style="background:#faf5ff;border:1px solid #e9d5ff;padding:8px;border-radius:6px">
        <div class="fgr"><label>纸病名称 *</label><input v-model="form.n" placeholder="如：表面掉粉 / 掉毛" /></div>
        <div class="fgr"><label>易发条件</label><input v-model="form.g" placeholder="如：康美/烟包/纸杯" /></div>
        <div class="fgr"><label>严重度</label>
          <select v-model="form.level"><option v-for="lv in DEFECT_LEVELS" :key="lv" :value="lv">{{ lv }}</option></select>
        </div>
        <div class="fgr"><label>成因</label><textarea v-model="form.c" rows="2" placeholder="现场成因…"></textarea></div>
        <div class="fgr"><label>处置措施 *</label><textarea v-model="form.f" rows="2" placeholder="处置措施…"></textarea></div>
        <div style="margin-top:6px"><button class="btn pm" @click="submitAdd">保存到本机纸病库</button></div>
      </div>

      <div style="margin-top:8px">
        <div v-for="g in groups" :key="'lib' + g.level" class="df-grp">
          <div class="df-lv" :class="'lv-' + g.level">{{ g.level }}风险 · {{ g.items.length }}</div>
          <div v-for="d in g.items" :key="'lib' + d.n" class="cbx df-cb">
            <div class="df-t" @click="toggle(d.n)">
              <span class="df-name">{{ d.n }}</span>
              <span class="chip">{{ d.g }}</span>
              <span v-if="d.custom" class="chip warn-chip">自定义</span>
              <span class="df-arw">{{ isOpen(d.n) ? '−' : '+' }}</span>
            </div>
            <div v-if="isOpen(d.n)" class="df-bd">
              <div class="df-row"><b>成因：</b>{{ d.c || '—' }}</div>
              <div class="df-row"><b>处置措施：</b>{{ d.f || '—' }}</div>
              <div v-if="d.custom" style="margin-top:4px">
                <button class="btn d" @click="delItem(d)">删除该自定义纸病</button>
              </div>
            </div>
          </div>
        </div>
        <div v-if="!groups.length" class="empty">无匹配纸病，换个关键词或新增一条自定义纸病。</div>
      </div>
    </div>

    <template #footer>
      <button class="btn pu" @click="q = ''; ver++">重置检索</button>
      <button class="btn" @click="$emit('close')">关闭</button>
    </template>
  </BaseModal>
</template>