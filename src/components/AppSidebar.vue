<script setup>
import { computed } from 'vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { exportAllJson } from '../services/exchange'

const db = useDbStore()
const ui = useUiStore()

const quickFilters = [
  { k: 'all', t: '全部' },
  { k: 'prod', t: '🏭含生产' },
  { k: 'hl', t: '🟩重点' },
  { k: 'pm', t: '纯抄纸' },
  { k: 'pl', t: '纯制浆' }
]

function doExportAll() {
  if (!db.sheets.length) return ui.say('本机暂无数据，无可导出内容', 3000)
  const n = exportAllJson(db.sheets)
  ui.say(`已导出全库 ${n} 份工艺单`, 3500)
}

async function doClear() {
  if (!db.sheets.length) return ui.say('本机库已是空的', 2500)
  if (!confirm(`将清空本机 ${db.sheets.length} 份工艺单（云端库不受影响，可重新拉取）。确定？`)) return
  await db.clearAll()
  ui.say('本机库已清空', 3000)
}

// 原版 rSb：分类药丸 = 全部 + 实际分类 ∪ CATS，未使用的标灰
const cats = computed(() => db.catList.list)
const used = computed(() => db.catList.used)

// 原版条目类型：制浆/抄纸/全
function typeOf(s) {
  const hp = (s.lines || []).length > 0
  const hm = !!(s.paperMachine && s.paperMachine.enabled)
  return hp && hm ? '全' : hm ? '抄纸' : '制浆'
}
</script>

<template>
  <aside class="sb" :class="{ col: !ui.sidebarOpen }">
    <div class="sbh">
      <div>
        <h2>造纸工艺台账 <button class="ver-btn" @click="ui.openModal('version')">V14.4 ▾</button></h2>
        <p>AI识图 · 岗位分析 · 动态预测</p>
      </div>
      <button class="sbc" @click="ui.toggleSidebar(false)">✕</button>
    </div>

    <div class="sbctrl">
      <button class="bnew" @click="ui.openModal('editor')">+ 手动新建工艺单</button>
      <input v-model="db.keyword" class="si" placeholder="搜索品名、客户、定量、化工..." />
    </div>

    <div class="sbtools">
      <button class="sbt pu" @click="ui.openModal('defect')">🩺 纸病预测</button>
      <button class="sbt te" @click="ui.openModal('coater')">🔄 改纸分析</button>
      <button class="sbt" @click="ui.openModal('role')">👷 岗位分析</button>
      <button class="sbt te" @click="ui.openModal('wetChem')">🧪 湿部化工</button>
      <button class="sbt w" @click="ui.openModal('transition')">🚫 排产禁忌</button>
      <button class="sbt" @click="ui.openModal('calc')">📐 松厚/流量</button>
      <button class="sbt" style="grid-column: 1/-1" @click="ui.openModal('gai')">🤖 AI 识图入库</button>
      <button class="sbt" style="grid-column: 1/-1" @click="ui.openModal('plugin')">🧩 插件扩展</button>
    </div>

    <div class="qfb">
      <button v-for="q in quickFilters" :key="q.k" :class="{ on: db.quickFilter === q.k }" @click="db.quickFilter = q.k">{{ q.t }}</button>
    </div>

    <div class="cps">
      <button
        v-for="c in cats"
        :key="c"
        class="cp"
        :class="{ on: db.catFilter === c, em: c !== '全部' && !used.has(c) }"
        @click="db.catFilter = c"
      >{{ c }}</button>
    </div>

    <div class="sl">
      <div v-if="!db.filtered.length" class="empty">
        《{{ db.catFilter }}》暂无数据<br />
        <button class="btn a" style="margin-top: 8px" @click="ui.openModal('editor')">+ 立即新建</button>
      </div>
      <div
        v-for="s in db.filtered"
        :key="s.id"
        class="sit"
        :class="{ on: s.id === db.activeId }"
        @click="db.select(s.id)"
      >
        <div class="sit-t">
          <span>{{ s.title }}</span>
          <span class="sit-c">{{ s.cat || '未分类' }}</span>
        </div>
        <div class="sit-m">
          <span>{{ s.date || '' }}·{{ typeOf(s) }}{{ s.imageData ? ' 📷' : '' }}</span>
          <span v-if="(s.productionRecords || []).length" style="color: var(--pr); font-weight: 700">●{{ (s.productionRecords || []).length }}班</span>
        </div>
      </div>
    </div>

    <div class="sbf">
      <button class="bm" @click="doExportAll">导出全库</button>
      <button class="bm" @click="ui.openModal('data')">导入</button>
      <button class="bm" style="color: #b91c1c" @click="doClear">清空库</button>
    </div>
  </aside>
</template>
