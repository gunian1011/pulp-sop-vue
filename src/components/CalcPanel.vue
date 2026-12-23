<script setup>
import { reactive, computed } from 'vue'
import BaseModal from './BaseModal.vue'

const f = reactive({ th: null, bw: null, dt: null, kg: null })

const bulk = computed(() => {
  if (!f.th || !f.bw) return '松厚度 = 厚度 ÷ 定量'
  return '松厚度 = ' + (f.th / f.bw).toFixed(3) + ' cm³/g　紧度 = ' + (f.bw / (f.th * 10)).toFixed(3) + ' g/cm³'
})
const flow = computed(() => {
  if (!f.dt || !f.kg) return '参考流量：— L/H'
  return '参考流量：' + (f.dt * f.kg).toFixed(1) + ' L/H'
})
</script>

<template>
  <BaseModal title="📐 松厚度 / 流量计算与边渗速查" width="680px" head-style="background:var(--a)" @close="$emit('close')">
    <div class="cbx">
      <strong>1. 松厚度 / 紧度</strong>
      <div class="fg" style="margin-top:6px">
        <div class="fgr"><label>厚度(μm)</label><input v-model.number="f.th" type="number" /></div>
        <div class="fgr"><label>定量(g/m²)</label><input v-model.number="f.bw" type="number" /></div>
      </div>
      <div class="crs">{{ bulk }}</div>
    </div>
    <div class="cbx">
      <strong>2. 助剂流量（L/H = 绝干 t/h × kg/t）</strong>
      <div class="fg" style="margin-top:6px">
        <div class="fgr"><label>绝干(t/h)</label><input v-model.number="f.dt" type="number" /></div>
        <div class="fgr"><label>用量(kg/t)</label><input v-model.number="f.kg" type="number" /></div>
      </div>
      <div class="crs">{{ flow }}</div>
    </div>
    <div class="tw">
      <table>
        <thead><tr><th>项目</th><th>液包</th><th>咖啡杯</th><th>本色纸杯</th></tr></thead>
        <tbody>
          <tr><td class="cc">乳酸边渗</td><td class="cc">≤0.5</td><td class="cc">&lt;0.5</td><td class="cc">—</td></tr>
          <tr><td class="cc">双氧水边渗</td><td class="cc">≤0.6</td><td class="cc">&lt;0.5</td><td class="cc">≤0.7</td></tr>
          <tr><td class="cc">蒸馏水边渗</td><td class="cc">不做</td><td class="cc">&lt;1.0</td><td class="cc">≤1.4</td></tr>
        </tbody>
      </table>
    </div>
  </BaseModal>
</template>
