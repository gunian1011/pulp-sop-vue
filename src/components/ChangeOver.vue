<script setup>
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'

const db = useDbStore()
const emit = defineEmits(['close'])
const aId = ref(db.sheets[0]?.id || '')
const bId = ref(db.sheets[1]?.id || db.sheets[0]?.id || '')

const A = computed(() => db.sheets.find((s) => s.id === aId.value))
const B = computed(() => db.sheets.find((s) => s.id === bId.value))

const rows = computed(() => {
  if (!A.value || !B.value) return []
  return [
    { k: '定量', a: A.value.spec || '—', b: B.value.spec || '—' },
    { k: '归类', a: A.value.cat, b: B.value.cat },
    { k: '标准网速', a: A.value.pm?.speed || '—', b: B.value.pm?.speed || '—' },
    { k: '浆线数', a: (A.value.lines || []).length, b: (B.value.lines || []).length },
    { k: '转产红线', a: (A.value.tabs || []).join('；') || '—', b: (B.value.tabs || []).join('；') || '—' }
  ]
})
</script>

<template>
  <BaseModal title="🔄 双工艺单改纸分析" width="880px" head-style="background:var(--pm)" @close="$emit('close')">
    <div class="fg" style="background:#f0fdfa;padding:9px;border-radius:6px;border:1px solid #99f6e4">
      <div class="fgr">
        <label>当前在机 (A)</label>
        <select v-model="aId"><option v-for="s in db.sheets" :key="s.id" :value="s.id">{{ s.title }}</option></select>
      </div>
      <div class="fgr">
        <label>即将改纸 (B)</label>
        <select v-model="bId"><option v-for="s in db.sheets" :key="s.id" :value="s.id">{{ s.title }}</option></select>
      </div>
    </div>

    <div class="tw" style="margin-top:10px">
      <table class="prt">
        <thead><tr><th>项目</th><th>A（当前）</th><th>B（改纸）</th><th>差异</th></tr></thead>
        <tbody>
          <tr v-for="r in rows" :key="r.k">
            <td>{{ r.k }}</td><td>{{ r.a }}</td><td>{{ r.b }}</td>
            <td>{{ String(r.a) === String(r.b) ? '一致' : '需确认' }}</td>
          </tr>
          <tr v-if="!rows.length"><td colspan="4">请选择两张工艺单</td></tr>
        </tbody>
      </table>
    </div>
    <p class="sub" style="margin-top:8px">原 runCo() 的 A→B 方案文本生成与打印单为后续迁移项，当前先输出结构化差异表。</p>
  </BaseModal>
</template>
