<script setup>
import { computed } from 'vue'
import { useDbStore, CATS } from '../stores/db'
import { useUiStore } from '../stores/ui'

const db = useDbStore()
const ui = useUiStore()

const quickFilters = [
  { k: 'all', t: '全部' },
  { k: 'prod', t: '🏭含生产' },
  { k: 'hl', t: '🟩重点' }
]

const cats = computed(() => ['全部', ...CATS.filter((c) => db.sheets.some((s) => s.cat === c))])
</script>

<template>
  <aside class="sb" :class="{ col: !ui.sidebarOpen }">
    <div class="sbh">
      <div>
        <h2>造纸工艺台账 <button class="ver-btn" @click="ui.say('Vue3 重构版 v0.1.0')">Vue3 ▾</button></h2>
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
      <button class="sbt te" @click="ui.say('湿部化工百科：待迁移')">🧪 湿部化工</button>
      <button class="sbt w" @click="ui.say('排产禁忌：待迁移')">🚫 排产禁忌</button>
      <button class="sbt" @click="ui.openModal('calc')">📐 松厚/流量</button>
      <button class="sbt" style="grid-column:1/-1" @click="ui.openModal('gai')">🤖 AI 识图入库</button>
      <button class="sbt" style="grid-column:1/-1" @click="ui.openModal('plugin')">🧩 插件扩展</button>
    </div>

    <div class="qfb">
      <button v-for="q in quickFilters" :key="q.k" :class="{ on: db.quickFilter === q.k }" @click="db.quickFilter = q.k">{{ q.t }}</button>
    </div>

    <div class="cps">
      <button
        v-for="c in cats"
        :key="c"
        class="ctag"
        :class="{ on: db.catFilter === c }"
        @click="db.catFilter = c"
      >{{ c }}</button>
    </div>

    <div class="sl">
      <div v-if="!db.filtered.length" class="empty">暂无工艺单</div>
      <div
        v-for="s in db.filtered"
        :key="s.id"
        class="sit"
        :class="{ on: s.id === db.activeId }"
        @click="db.select(s.id)"
      >
        <div class="sit-t">{{ s.title }}</div>
        <div class="sit-c">{{ s.cat }} · {{ s.spec || '未定量' }} · {{ s.date }}</div>
      </div>
    </div>

    <div class="sbf">
      <button class="bm" @click="ui.say('导出全库：待迁移')">导出全库</button>
      <button class="bm" @click="ui.say('导入：待迁移')">导入</button>
      <button class="bm" style="color:#b91c1c" @click="db.clearAll()">清空库</button>
    </div>
  </aside>
</template>
