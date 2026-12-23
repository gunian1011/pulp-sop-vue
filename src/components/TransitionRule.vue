<script setup>
import { computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { TRANSITION_RULES, TR_FROM_OPTIONS, TR_TO_OPTIONS, filterTransitionRules } from '../utils/rules'

defineEmits(['close'])

const db = useDbStore()
const from = ref('')
const to = ref('')
const kw = ref('')
const onlyRel = ref(false)

// 当前工艺单的分类与品名，用于「仅看相关」
const curWords = computed(() => {
  const s = db.active
  if (!s) return []
  return [s.cat, s.title, s.sub, s.spec]
    .map((x) => String(x || '').trim())
    .filter(Boolean)
})

const baseOf = (v) => String(v || '').split(/[（(]/)[0].trim()

function related(x) {
  if (!curWords.value.length) return true
  const hit = (v) => {
    const b = baseOf(v)
    return curWords.value.some((w) => (b && (b.includes(w) || w.includes(b))) || String(v).includes(w))
  }
  return hit(x.f) || hit(x.t)
}

const rows = computed(() => {
  let base = filterTransitionRules(from.value, to.value, TRANSITION_RULES)
  if (onlyRel.value) base = base.filter(related)
  const q = kw.value.trim().toLowerCase()
  if (q) base = base.filter((x) => [x.f, x.t, x.w, x.r].join(' ').toLowerCase().includes(q))
  return base
})
</script>

<template>
  <BaseModal title="🚫 跨品种排产红线" width="760px" head-style="background:var(--rk)" @close="$emit('close')">
    <p class="hint" style="margin-bottom:8px">
      共 {{ rows.length }} / {{ TRANSITION_RULES.length }} 条
      <span v-if="db.active">· 当前单一：{{ db.active.cat || '未分类' }} {{ db.active.title }}</span>
    </p>
    <div class="fg">
      <div class="fgr">
        <label>上一品种</label>
        <select v-model="from">
          <option value="">全部</option>
          <option v-for="o in TR_FROM_OPTIONS" :key="o" :value="o">{{ o }}</option>
        </select>
      </div>
      <div class="fgr">
        <label>下一品种</label>
        <select v-model="to">
          <option value="">全部</option>
          <option v-for="o in TR_TO_OPTIONS" :key="o" :value="o">{{ o }}</option>
        </select>
      </div>
      <div class="fgr full">
        <label>关键词检索（品种 / 窗口 / 红线）</label>
        <input v-model="kw" placeholder="如 康美、湿强、冲塔、紫丹" />
      </div>
    </div>
    <div class="pills" style="margin-bottom:8px">
      <button :class="{ on: !onlyRel }" @click="onlyRel = false">全部</button>
      <button :class="{ on: onlyRel }" @click="onlyRel = true">仅看与当前工艺单相关</button>
    </div>
    <div class="tw">
      <table>
        <thead>
          <tr><th>上一品种</th><th>下一品种</th><th>提前窗口</th><th>强制红线</th></tr>
        </thead>
        <tbody>
          <tr v-for="(x, i) in rows" :key="i">
            <td><strong>{{ x.f }}</strong></td>
            <td><strong>{{ x.t }}</strong></td>
            <td class="cc"><span class="bwn">{{ x.w }}</span></td>
            <td>{{ x.r }}</td>
          </tr>
          <tr v-if="!rows.length"><td colspan="4" class="cc">无冲突</td></tr>
        </tbody>
      </table>
    </div>
  </BaseModal>
</template>
