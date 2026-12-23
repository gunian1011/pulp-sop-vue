<script setup>
import { computed, reactive } from 'vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { todayStr } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const sheet = computed(() => db.active)
const records = computed(() => sheet.value?.productionRecords || [])

const form = reactive({
  date: todayStr(), shift: '早班', grade: '', speed: '', bw: '', th: '', mo: '',
  ps: '', ad: '', dr: '', fd: '', bd: '', sf: '', pk: '', note: ''
})

async function add() {
  if (!sheet.value) return
  if (!form.grade || !form.speed) return ui.say('纸种与网速为必填')
  await db.addProduction({ ...form })
  ui.say('已保存生产班次')
  Object.keys(form).forEach((k) => {
    if (!['date', 'shift'].includes(k)) form[k] = ''
  })
}
</script>

<template>
  <div class="ws">
    <div v-if="!sheet" class="page empty">请先选择一张工艺单</div>
    <template v-else>
      <div class="page">
        <h2>🏭 实际生产记录</h2>
        <p class="sub">{{ sheet.title }} · 共 {{ records.length }} 个班次</p>
        <div class="tw">
          <table class="prt">
            <thead>
              <tr>
                <th>日期</th><th>班组</th><th>纸种</th><th>网速</th><th>定量</th><th>厚度</th>
                <th>水分</th><th>压榨</th><th>耐折 CD/MD</th><th>备注</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in records" :key="i">
                <td>{{ r.date }}</td><td>{{ r.shift }}</td><td>{{ r.grade }}</td><td>{{ r.speed }}</td>
                <td>{{ r.bw }}</td><td>{{ r.th }}</td><td>{{ r.mo }}</td><td>{{ r.ps }}</td>
                <td>{{ r.fd }}</td><td>{{ r.note }}</td>
              </tr>
              <tr v-if="!records.length"><td colspan="10">暂无生产记录</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="page">
        <h2>+ 新增生产班次</h2>
        <div class="fg3">
          <div class="fgr"><label>日期</label><input v-model="form.date" /></div>
          <div class="fgr"><label>班组</label><input v-model="form.shift" /></div>
          <div class="fgr"><label>纸种</label><input v-model="form.grade" /></div>
          <div class="fgr"><label>网速</label><input v-model="form.speed" /></div>
          <div class="fgr"><label>定量</label><input v-model="form.bw" /></div>
          <div class="fgr"><label>厚度</label><input v-model="form.th" /></div>
          <div class="fgr"><label>水分</label><input v-model="form.mo" /></div>
          <div class="fgr"><label>压榨线压</label><input v-model="form.ps" /></div>
          <div class="fgr"><label>耐折 CD/MD</label><input v-model="form.fd" /></div>
        </div>
        <div class="fgr full"><label>备注</label><textarea v-model="form.note" rows="2"></textarea></div>
        <button class="btn pr" style="margin-top:8px" @click="add">校验并保存</button>
      </div>
    </template>
  </div>
</template>
