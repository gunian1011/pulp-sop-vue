<script setup>
import { computed } from 'vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { deepAudit, prodAnalysisCards } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()

const sheet = computed(() => db.active)
const audit = computed(() => deepAudit(sheet.value))

// 历史分析卡片：班次分析结论（来自生产班次）+ 手工/AI 录入的分析
const allCards = computed(() => {
  const s = sheet.value
  if (!s) return []
  return [...prodAnalysisCards(s), ...(s.analysis || [])]
})

function cardType(c, i) {
  return c.type || (i === 0 ? 'engine' : i === 1 ? 'linkage' : i === 2 ? 'control' : 'field')
}

function cardTime(c) {
  return c.createdAt || sheet.value?.date || '历史分析'
}

function items(c) {
  return Array.isArray(c.items) ? c.items : []
}

function reanalyze() {
  ui.openModal('ai')
  ui.say('已打开 AI 顾问，可基于当前工艺单与生产班次更新分析结论')
}
</script>

<template>
  <div class="ws">
    <div v-if="!sheet" class="page empty">请先选择一张工艺单</div>

    <template v-else>
      <div class="jc no-print">
        <span>🔍 动态引擎实时预测 + 历次带时间分析</span>
        <div>
          <button class="btn ai" @click="reanalyze">🔄 AI更新分析</button>
          <button class="btn" style="border-color:#0369a1;color:#0369a1" @click="ui.openModal('role')">👷 岗位分析</button>
          <button class="btn pu" @click="ui.openModal('defect')">🩺 纸病百科</button>
        </div>
      </div>

      <div class="page">
        <header class="dh pmh">
          <div>
            <h1>{{ sheet.title }} · 动态分析与纸病预测</h1>
            <div class="dhs">实时引擎 + 带时间戳的历史AI分析追踪</div>
          </div>
          <div class="dhm">分析卡片 <strong>{{ allCards.length }} 项</strong></div>
        </header>

        <div class="ac risk">
          <h4><span class="time-tag">🕒 实时</span>🔮 动态纸病风险预测</h4>
          <ul>
            <li v-for="(t, i) in audit.predict" :key="'p' + i" v-html="t"></li>
          </ul>
        </div>
        <div class="ac control">
          <h4><span class="time-tag">🕒 实时</span>🧪 湿部化工与助剂评估</h4>
          <ul>
            <li v-for="(t, i) in audit.chem" :key="'c' + i" v-html="t"></li>
          </ul>
        </div>
        <div class="ac engine">
          <h4><span class="time-tag">🕒 实时</span>⚙️ 制浆配比与磨浆研判</h4>
          <ul>
            <li v-for="(t, i) in audit.pulp" :key="'e' + i" v-html="t"></li>
          </ul>
        </div>

        <div v-for="(c, i) in allCards" :key="'card' + i" class="ac" :class="cardType(c, i)">
          <h4><span class="time-tag">🕒 {{ cardTime(c) }}</span>{{ c.title }}</h4>
          <ul>
            <li v-for="(x, j) in items(c)" :key="j">
              <span style="color:#0369a1;font-size:11px">[{{ cardTime(c) }}]</span> {{ x }}
            </li>
          </ul>
        </div>

        <div v-if="!allCards.length" class="mb">暂无历史分析卡片。可在生产班次中填写「本班分析结论」，或通过 AI 顾问生成岗位/纸病分析。</div>
      </div>
    </template>
  </div>
</template>
