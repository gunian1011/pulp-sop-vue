<script setup>
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useUiStore } from '../stores/ui'

const ui = useUiStore()
const emit = defineEmits(['close'])
const q = ref('')

const cases = ref([
  { n: '掉粉', g: '灰底白板 / 社会白卡', c: '涂料结合力不足、压光压力过高', f: '提高胶乳比例 0.3%，压光压力下调 5%，复核表强正反面差异' },
  { n: '起泡', g: '液包原纸 / 康美包', c: '湿部消泡不良、浆料含气量高', f: '加大消泡剂至 0.8kg/t，检查冲浆泵密封与除气系统' },
  { n: '分层', g: '白芯烟包', c: '层间结合力不足、喷淋水量偏低', f: '面芯结合力提到 ≥ 180J/m²，喷淋量 +15%，复核压榨线压' },
  { n: '耐折不足', g: '液包原纸', c: '针叶配比偏低、打浆度过高', f: '针叶配比提至 45%，游离度放宽 2°SR，避免过度打浆' },
  { n: '翘曲', g: '社会白卡', c: '两面差过大、水分不均', f: '控制两面差 ≤ 2g，烘缸曲线末段降温，成纸水分控制 6.5±0.5%' }
])

const list = computed(() => {
  const kw = q.value.trim()
  if (!kw) return cases.value
  return cases.value.filter((x) => (x.n + x.g + x.c + x.f).includes(kw))
})

function addCase() {
  cases.value.unshift({ n: '新纸病', g: '待补充', c: '待补充', f: '待补充' })
  ui.say('已新增一条空案例（编辑功能待迁移）')
}
</script>

<template>
  <BaseModal title="🩺 纸病预测与诊断方案库" width="760px" head-style="background:var(--pu)" @close="$emit('close')">
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <input v-model="q" class="si" style="flex:1" placeholder="搜纸病（掉粉、起泡、分层、耐折、翘曲...）" />
      <button class="btn pu" @click="addCase">+ 新增经验</button>
    </div>
    <div style="margin-top:10px">
      <div v-for="c in list" :key="c.n" class="cbx" style="margin-bottom:8px">
        <div class="ai-sec-t">{{ c.n }} <span class="chip">{{ c.g }}</span></div>
        <div style="font-size:12.5px;margin-top:4px"><b>成因：</b>{{ c.c }}</div>
        <div style="font-size:12.5px"><b>改进：</b>{{ c.f }}</div>
      </div>
      <div v-if="!list.length" class="empty">无匹配案例</div>
    </div>
  </BaseModal>
</template>
