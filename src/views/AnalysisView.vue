<script setup>
import { computed } from 'vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { deepAudit } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const sheet = computed(() => db.active)
const issues = computed(() => deepAudit(sheet.value))

const metrics = computed(() => {
  const recs = sheet.value?.productionRecords || []
  const avg = (key) => {
    const vals = recs.map((r) => parseFloat(r[key])).filter((v) => !isNaN(v))
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '—'
  }
  return { speed: avg('speed'), bw: avg('bw'), th: avg('th') }
})
</script>

<template>
  <div class="ws">
    <div v-if="!sheet" class="page empty">请先选择一张工艺单</div>
    <template v-else>
      <div class="page">
        <h2>🔍 预测分析</h2>
        <p class="sub">标准值 vs 实际值偏差、关键项完整性、历史结论</p>
        <div class="kv">
          <div><b>平均网速</b><span>{{ metrics.speed }}</span></div>
          <div><b>平均定量</b><span>{{ metrics.bw }}</span></div>
          <div><b>平均厚度</b><span>{{ metrics.th }}</span></div>
          <div><b>标准网速</b><span>{{ sheet.pm?.speed || '—' }}</span></div>
        </div>
        <div v-if="issues.length" class="ac risk" style="margin-top:10px">
          <span class="warn-chip">待补齐</span>
          <span v-for="i in issues" :key="i" class="chip warn-chip">{{ i }}</span>
        </div>
      </div>

      <div class="page">
        <h2>分析结论</h2>
        <div v-for="(a, i) in sheet.analysis" :key="i" class="ac" style="margin-bottom:8px">
          <div class="ai-sec-t">{{ a.t }}</div>
          <div>{{ a.text }}</div>
        </div>
        <div v-if="!sheet.analysis?.length" class="empty">暂无分析结论</div>
        <button class="btn ai" style="margin-top:8px" @click="ui.openModal('role')">👷 生成岗位分析</button>
      </div>
    </template>
  </div>
</template>
