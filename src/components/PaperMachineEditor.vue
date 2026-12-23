<script setup>
import { computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'

const db = useDbStore()
const ui = useUiStore()

const sheet = computed(() => db.active)
const pm = computed(() => (sheet.value && sheet.value.paperMachine) || {})

// 行数据：每行统一为定长数组，表格直接 v-model 编辑，可增删行
const pad = (arr, n) => Array.from({ length: n }, (_, i) => (arr || [])[i] || '')
const toRows = (list, keys) => (list || []).map((x) => keys.map((k) => x[k] || ''))

const enabled = ref(!!pm.value.enabled)
const title = ref(pm.value.title || (sheet.value ? sheet.value.title + ' · 抄纸标准' : ''))
const speed = ref(pm.value.speed || '')

const custRows = ref(toRows(pm.value.customerSpecs, ['customer', 'craft', 'indicators', 'keyPoint']))
const layerRows = ref(toRows(pm.value.layerWeights, ['spec', 'top', 'mid', 'core', 'bot', 'spray']))
const wetRows = ref(toRows(pm.value.wetEndChem, ['name', 'spec', 'note']))
const gridRows = ref(toRows(pm.value.wireCoating, ['item', 'val']))
const notesText = ref((pm.value.precautions || []).join('\n'))

const COLS = {
  cust: ['客户 / 规格', '工艺', '核心指标', '质量红线'],
  layer: ['规格', '面', '衬', '芯', '底', '喷淋要求'],
  wet: ['助剂', '用量与流量', '控制要点'],
  grid: ['项目', '参数']
}

function addRow(kind) {
  const map = { cust: [custRows, 4], layer: [layerRows, 6], wet: [wetRows, 3], grid: [gridRows, 2] }
  const [r, n] = map[kind]
  r.value.push(Array.from({ length: n }, () => ''))
}

function delRow(kind, i) {
  const map = { cust: custRows, layer: layerRows, wet: wetRows, grid: gridRows }
  map[kind].value.splice(i, 1)
}

const clean = (rows, keys) =>
  rows
    .map((r) => pad(r, keys.length))
    .filter((r) => r.some((v) => String(v || '').trim()))
    .map((r) => {
      const o = {}
      keys.forEach((k, i) => (o[k] = String(r[i] || '').trim()))
      return o
    })

async function save() {
  const s = sheet.value
  if (!s) return alert('请先选择工艺单')
  const customerSpecs = clean(custRows.value, ['customer', 'craft', 'indicators', 'keyPoint'])
  const layerWeights = clean(layerRows.value, ['spec', 'top', 'mid', 'core', 'bot', 'spray'])
  const wetEndChem = clean(wetRows.value, ['name', 'spec', 'note'])
  const wireCoating = clean(gridRows.value, ['item', 'val'])
  const precautions = String(notesText.value || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)

  // 与原版 svPm 一致：写 paperMachine 结构，normSheet 自动派生 pm / cust / layers / wet / grid / notes
  s.paperMachine = {
    enabled: enabled.value,
    title: String(title.value || '').trim(),
    speed: String(speed.value || '').trim(),
    customerSpecs,
    layerWeights,
    wetEndChem,
    wireCoating,
    precautions
  }
  await db.save(s)
  ui.say('✅ 抄纸与化工标准已保存')
  ui.closeModal()
}

async function clearPm() {
  const s = sheet.value
  if (!s) return
  if (!confirm('移除抄纸页？该单的抄纸标准将清空（工艺单本身不删除）。')) return
  s.paperMachine = {
    enabled: false,
    title: '',
    speed: '',
    customerSpecs: [],
    layerWeights: [],
    wetEndChem: [],
    wireCoating: [],
    precautions: []
  }
  await db.save(s)
  ui.say('已移除抄纸页')
  ui.closeModal()
}
</script>

<template>
  <BaseModal title="📄 编辑抄纸与化工标准" width="900px" head-style="background:var(--pm)" @close="$emit('close')">
    <div v-if="!sheet" class="empty">请先在左侧选择一份工艺单</div>
    <template v-else>
      <div class="fg">
        <div class="fgr">
          <label>启用抄纸页</label>
          <select v-model="enabled">
            <option :value="true">启用（工艺单显示抄纸标准页）</option>
            <option :value="false">不启用</option>
          </select>
        </div>
        <div class="fgr"><label>抄纸标准标题</label><input v-model="title" /></div>
        <div class="fgr"><label>网速 / 车速(m/min)</label><input v-model="speed" /></div>
      </div>

      <h4 style="margin:10px 0 5px">① 客户指标矩阵</h4>
      <div class="tw">
        <table class="mtx">
          <thead>
            <tr><th v-for="c in COLS.cust" :key="c">{{ c }}</th><th style="width:44px">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in custRows" :key="'c' + i">
              <td v-for="(_, j) in 4" :key="j"><input v-model="custRows[i][j]" /></td>
              <td class="cc"><button class="btn d" style="padding:1px 6px" @click="delRow('cust', i)">删</button></td>
            </tr>
            <tr v-if="!custRows.length"><td :colspan="5" class="cc">暂无数据，点下方「+ 加一行」</td></tr>
          </tbody>
        </table>
      </div>
      <button class="btn pm" style="margin-bottom:9px" @click="addRow('cust')">+ 加一行</button>

      <h4 style="margin:10px 0 5px">② 各层定量与喷淋</h4>
      <div class="tw">
        <table class="mtx">
          <thead>
            <tr><th v-for="c in COLS.layer" :key="c">{{ c }}</th><th style="width:44px">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in layerRows" :key="'l' + i">
              <td v-for="(_, j) in 6" :key="j"><input v-model="layerRows[i][j]" /></td>
              <td class="cc"><button class="btn d" style="padding:1px 6px" @click="delRow('layer', i)">删</button></td>
            </tr>
            <tr v-if="!layerRows.length"><td :colspan="7" class="cc">暂无数据，点下方「+ 加一行」</td></tr>
          </tbody>
        </table>
      </div>
      <button class="btn pm" style="margin-bottom:9px" @click="addRow('layer')">+ 加一行</button>

      <h4 style="margin:10px 0 5px">③ 湿部化学品</h4>
      <div class="tw">
        <table class="mtx">
          <thead>
            <tr><th v-for="c in COLS.wet" :key="c">{{ c }}</th><th style="width:44px">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in wetRows" :key="'w' + i">
              <td v-for="(_, j) in 3" :key="j"><input v-model="wetRows[i][j]" /></td>
              <td class="cc"><button class="btn d" style="padding:1px 6px" @click="delRow('wet', i)">删</button></td>
            </tr>
            <tr v-if="!wetRows.length"><td :colspan="4" class="cc">暂无数据，点下方「+ 加一行」</td></tr>
          </tbody>
        </table>
      </div>
      <button class="btn pm" style="margin-bottom:9px" @click="addRow('wet')">+ 加一行</button>

      <h4 style="margin:10px 0 5px">④ 网部与涂布</h4>
      <div class="tw">
        <table class="mtx">
          <thead>
            <tr><th v-for="c in COLS.grid" :key="c">{{ c }}</th><th style="width:44px">操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in gridRows" :key="'g' + i">
              <td v-for="(_, j) in 2" :key="j"><input v-model="gridRows[i][j]" /></td>
              <td class="cc"><button class="btn d" style="padding:1px 6px" @click="delRow('grid', i)">删</button></td>
            </tr>
            <tr v-if="!gridRows.length"><td :colspan="3" class="cc">暂无数据，点下方「+ 加一行」</td></tr>
          </tbody>
        </table>
      </div>
      <button class="btn pm" style="margin-bottom:9px" @click="addRow('grid')">+ 加一行</button>

      <div class="fgr full">
        <label>⑤ 抄纸注意事项（每行一条）</label>
        <textarea v-model="notesText" rows="3"></textarea>
      </div>

      <div style="display: flex; gap: 8px; margin-top: 10px">
        <button class="btn pm" @click="save">保存</button>
        <button class="btn d" @click="clearPm">移除抄纸页</button>
      </div>
    </template>
  </BaseModal>
</template>
