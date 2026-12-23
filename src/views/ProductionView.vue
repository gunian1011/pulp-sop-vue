<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { todayStr, chkMatch, cleanList, aiCraftHtml } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const router = useRouter()

const sheet = computed(() => db.active)
const recs = computed(() => sheet.value?.productionRecords || [])
const shIdx = ref(0)
const showEditor = ref(false)
const editIdx = ref(null)

watch(
  () => sheet.value?.id,
  () => {
    shIdx.value = 0
    showEditor.value = false
  }
)

// 顶栏「🏭 + 新增生产班次」入口：跳到本页后自动打开空白班次表单
watch(
  () => ui.prodNewTick,
  () => {
    if (ui.prodNewTick > 0 && sheet.value) openEditor(null)
  }
)

const cur = computed(() => {
  const list = recs.value
  if (!list.length) return null
  const i = shIdx.value
  return list[i] || list[0]
})
const compareMode = computed(() => shIdx.value === -1)
const match = computed(() => {
  const r = cur.value
  if (!r || !sheet.value) return { ok: 1, msg: '' }
  return chkMatch(sheet.value, r.date, r.grade)
})
const craftHtml = computed(() => aiCraftHtml(sheet.value))

// 取值回退：优先新结构字段，空则回退旧简写字段
const V = (...args) => {
  for (const a of args) if (a !== undefined && a !== null && a !== '') return a
  return '—'
}

function pillsLabel(r) {
  return r.label || `${r.date || ''} ${r.shift || ''}`.trim() || '未命名班次'
}

/* ---------------- 班次表单 ---------------- */

function blankForm() {
  return {
    id: 'pr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    label: '',
    date: todayStr(),
    shift: '早班',
    grade: '',
    pmSummary: {
      speed: '', coat: '', calender: '', press: '', rod: '', plyConc: '',
      moisture: '', basisWt: '', thickness: '', dryers: '', additives: '', note: ''
    },
    pmLayers: [],
    pulpLog: { refining: [], ratioTimeline: [] },
    labResults: {
      pressure: '', moisture: '', foldCD: '', foldMD: '', bond: '',
      stiffCD: '', stiffMD: '', pickTop: '', pickBot: '', color: '', shiftInsight: ''
    }
  }
}

const form = reactive(blankForm())

// 配比调整时间轴：数组 <-> 多行文本
const timelineText = computed({
  get: () =>
    Array.isArray(form.pulpLog.ratioTimeline)
      ? form.pulpLog.ratioTimeline.join('\n')
      : String(form.pulpLog.ratioTimeline || ''),
  set: (v) => {
    form.pulpLog.ratioTimeline = String(v || '')
      .split(/\n/)
      .map((x) => x.trim())
      .filter(Boolean)
  }
})

function cloneRec(r) {
  const base = blankForm()
  return {
    ...base,
    ...r,
    pmSummary: { ...base.pmSummary, ...(r.pmSummary || {}) },
    labResults: { ...base.labResults, ...(r.labResults || {}) },
    pulpLog: {
      ...base.pulpLog,
      ...(r.pulpLog || {}),
      refining: (r.pulpLog?.refining || []).map((x) => ({ ...x })),
      ratioTimeline: Array.isArray(r.pulpLog?.ratioTimeline)
        ? [...r.pulpLog.ratioTimeline]
        : String(r.pulpLog?.ratioTimeline || '')
            .split(/\n/)
            .filter((x) => x.trim())
    },
    pmLayers: (r.pmLayers || []).map((x) => ({ ...x }))
  }
}

function openEditor(i) {
  const rec = typeof i === 'number' ? recs.value[i] : null
  editIdx.value = typeof i === 'number' ? i : null
  Object.assign(form, rec ? cloneRec(rec) : blankForm())
  showEditor.value = true
}

function cancelEditor() {
  showEditor.value = false
  editIdx.value = null
}

function addLayer() {
  form.pmLayers.push({
    layer: '', ratio: '', dry: '', wtFlow: '', jwHead: '', currFreq: '',
    ph: '', alum: '', pid: '', rosin: '', blade: '', defoam: ''
  })
}
function delLayer(i) {
  form.pmLayers.splice(i, 1)
}
function addRefine() {
  form.pulpLog.refining.push({ line: '', pulp: '', power: '', energy: '', flow: '', csfStd: '' })
}
function delRefine(i) {
  form.pulpLog.refining.splice(i, 1)
}

async function saveRec() {
  if (!sheet.value) return ui.say('请先选择工艺单')
  if (!form.grade) return ui.say('纸种为必填项')
  const payload = JSON.parse(JSON.stringify(form))
  const m = chkMatch(sheet.value, payload.date, payload.grade)
  if (!m.ok && !window.confirm(`${m.msg}\n\n仍要保存该班次吗？`)) return
  if (editIdx.value == null) {
    await db.addProduction(payload)
    shIdx.value = 0
    ui.say('已新增生产班次')
  } else {
    await db.updateProduction(editIdx.value, payload)
    shIdx.value = editIdx.value
    ui.say('已更新生产班次')
  }
  showEditor.value = false
  editIdx.value = null
}

async function delRec() {
  const i = shIdx.value
  if (i < 0) return
  const r = recs.value[i]
  if (!r) return
  if (!window.confirm(`确认删除班次「${pillsLabel(r)}」？该操作不可撤销。`)) return
  await db.removeProduction(i)
  shIdx.value = 0
  ui.say('已删除该班次')
  if (!recs.value.length) showEditor.value = false
}
</script>

<template>
  <div class="ws">
    <div v-if="!sheet" class="page empty">请先选择一张工艺单</div>

    <!-- 无班次 -->
    <template v-else-if="!recs.length && !showEditor">
      <div class="jc no-print">
        <span>暂无实际生产台账{{ (sheet.aiCraft || []).length ? '（已有 AI 识别工艺要素）' : '' }}。</span>
        <div>
          <button class="btn" @click="router.push('/process')">← 返回标准工艺</button>
          <button class="btn pr" @click="openEditor(null)">+ 新增班次</button>
          <button class="btn ai" @click="ui.openModal('gai')">🤖 AI识图补录</button>
        </div>
      </div>
      <div v-if="(sheet.aiCraft || []).length" class="page">
        <header class="dh prh">
          <div>
            <h1>{{ sheet.title }} · AI 识别要素</h1>
            <div class="dhs">识别结果已按字段逐项入栏</div>
          </div>
          <div class="dhm">关联：<strong>{{ sheet.title }}</strong></div>
        </header>
        <div v-html="craftHtml"></div>
      </div>
    </template>

    <template v-else>
      <div class="shb no-print">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
          <strong style="color:var(--pr)">🏭 实际生产台账</strong>
          <div>
            <button class="btn pr" @click="openEditor(null)">+ 新增{{ compareMode ? '班次' : '' }}</button>
            <template v-if="!compareMode">
              <button class="btn" @click="openEditor(shIdx)">编辑</button>
              <button class="btn d" @click="delRec">删除</button>
            </template>
            <button class="btn" @click="router.push('/process')">← 工艺</button>
            <button class="btn pm" @click="router.push('/analysis')">预测</button>
          </div>
        </div>
        <div class="pills shp">
          <button
            v-for="(r, i) in recs"
            :key="r.id || i"
            class="sp"
            :class="{ on: shIdx === i }"
            @click="shIdx = i; showEditor = false"
          >
            {{ pillsLabel(r) }}
          </button>
          <button class="sp" :class="{ on: compareMode }" @click="shIdx = -1; showEditor = false">📊 多班次对比</button>
        </div>
      </div>

      <!-- 多班次横向对比 -->
      <div v-if="compareMode" class="page">
        <header class="dh prh">
          <div><h1>{{ sheet.title }} · 多班次横向对比</h1></div>
          <div class="dhm">对比：<strong>{{ recs.length }} 班</strong></div>
        </header>
        <div class="tw">
          <table class="prt">
            <thead>
              <tr><th>日期/班组</th><th>网速</th><th>压光/涂布</th><th>水分/厚度</th><th>耐折</th><th>结合</th><th>表强</th></tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in recs.filter((x) => x.pmSummary || x.labResults)" :key="r.id || i">
                <td><strong>{{ r.date }} {{ r.shift }}</strong><br /><span style="font-size:11px;color:#64748b">{{ r.grade }}</span></td>
                <td class="cc">{{ V(r.pmSummary?.speed, r.speed) }}</td>
                <td>{{ V(r.pmSummary?.calender, r.ca) }}<br /><span style="font-size:11px;color:#64748b">{{ r.pmSummary?.coat || '' }}</span></td>
                <td class="cc">{{ V(r.pmSummary?.moisture, r.labResults?.moisture, r.mo) }}<br />厚:{{ V(r.pmSummary?.thickness, r.th) }}</td>
                <td class="cc">{{ V(r.labResults?.foldCD, r.fd) }}/{{ V(r.labResults?.foldMD) }}</td>
                <td class="cc"><strong>{{ V(r.labResults?.bond, r.bd) }}</strong></td>
                <td>正:{{ V(r.labResults?.pickTop, r.pk) }}<br />反:{{ V(r.labResults?.pickBot) }}</td>
              </tr>
              <tr v-if="!recs.some((x) => x.pmSummary || x.labResults)">
                <td colspan="7" class="empty">暂无可对比的纸机与实测数据</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 单班详情 -->
      <div v-else-if="cur" class="page">
        <header class="dh prh">
          <div>
            <h1>{{ cur.date }} {{ cur.shift }} · 生产台账</h1>
            <div class="dhs">{{ cur.grade }}</div>
          </div>
          <div class="dhm">关联：<strong>{{ sheet.title }}</strong></div>
        </header>

        <div v-if="match.msg" class="mb" :class="match.ok ? 'ok' : 'w'">{{ match.msg }}</div>

        <template v-if="cur.pmSummary">
          <div class="st prt">
            <span>一、纸机运行记录</span>
            <span class="bpr">{{ cur.pmSummary.speed || '' }}</span>
          </div>
          <div class="kg">
            <div class="kb"><div class="kl">网速/卷曲</div><div class="kv">{{ V(cur.pmSummary.speed, cur.speed) }}</div></div>
            <div class="kb"><div class="kl">涂布/浓度</div><div class="kv">{{ V(cur.pmSummary.coat, cur.co) }}</div></div>
            <div class="kb"><div class="kl">水分(原/成)</div><div class="kv">{{ V(cur.pmSummary.moisture, cur.mo) }}</div></div>
            <div class="kb"><div class="kl">厚度(原/成)</div><div class="kv">{{ V(cur.pmSummary.thickness, cur.th) }}</div></div>
          </div>
          <div class="tw">
            <table class="prt">
              <tbody>
                <tr>
                  <td class="cc" style="width:16%"><strong>压光</strong></td>
                  <td style="width:34%">{{ V(cur.pmSummary.calender, cur.ca) }}</td>
                  <td class="cc" style="width:16%"><strong>定量</strong></td>
                  <td style="width:34%">{{ V(cur.pmSummary.basisWt, cur.bw) }}</td>
                </tr>
                <tr><td class="cc"><strong>压榨线压</strong></td><td colspan="3">{{ V(cur.pmSummary.press, cur.ps) }}</td></tr>
                <tr>
                  <td class="cc"><strong>施胶棒</strong></td>
                  <td>{{ V(cur.pmSummary.rod, cur.dr) }}</td>
                  <td class="cc"><strong>各浆浓度</strong></td>
                  <td>{{ V(cur.pmSummary.plyConc) }}</td>
                </tr>
                <tr><td class="cc"><strong>助剂稀释</strong></td><td colspan="3">{{ V(cur.pmSummary.additives, cur.ad) }}</td></tr>
                <tr><td class="cc"><strong>烘缸温压</strong></td><td colspan="3">{{ V(cur.pmSummary.dryers) }}</td></tr>
                <tr v-if="cur.pmSummary.note">
                  <td class="cc"><strong>备注</strong></td><td colspan="3">{{ cur.pmSummary.note }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="(cur.pmLayers || []).length" class="tw">
            <table class="prt">
              <thead>
                <tr>
                  <th>层</th><th>配比</th><th>绝干</th><th>定量/流</th><th>浆网/头</th><th>电/频</th>
                  <th>pH</th><th>铝</th><th>PID</th><th>松香</th><th>刀口</th><th>消泡</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(x, i) in cur.pmLayers" :key="i">
                  <td class="cc"><strong>{{ x.layer }}</strong></td>
                  <td>{{ x.ratio }}</td>
                  <td class="mn">{{ x.dry }}</td>
                  <td class="mn">{{ x.wtFlow }}</td>
                  <td class="mn">{{ x.jwHead }}</td>
                  <td class="mn">{{ x.currFreq }}</td>
                  <td class="cc">{{ x.ph }}</td>
                  <td class="cc">{{ x.alum }}</td>
                  <td class="mn">{{ x.pid }}</td>
                  <td class="cc">{{ x.rosin }}</td>
                  <td class="mn">{{ x.blade }}</td>
                  <td class="cc">{{ x.defoam }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <div v-if="craftHtml" v-html="craftHtml"></div>

        <template v-if="cur.pulpLog">
          <div class="st prt"><span>二、制浆记录</span></div>
          <div class="tw">
            <table class="prt">
              <thead><tr><th>浆线</th><th>原料与切换</th><th>功率</th><th>能耗</th><th>流量</th><th>游离度</th></tr></thead>
              <tbody>
                <tr v-for="(rf, i) in cur.pulpLog.refining || []" :key="i">
                  <td class="cc"><strong>{{ rf.line }}</strong></td>
                  <td>{{ rf.pulp }}</td>
                  <td class="mn">{{ rf.power }}</td>
                  <td class="mn">{{ rf.energy }}</td>
                  <td class="mn">{{ rf.flow }}</td>
                  <td class="mn">{{ rf.csfStd }}</td>
                </tr>
                <tr v-if="!(cur.pulpLog.refining || []).length">
                  <td colspan="6" class="empty">暂无磨浆记录</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="(cur.pulpLog.ratioTimeline || []).length" class="nb prb">
            <h3>配比调整时间轴</h3>
            <ul>
              <li v-for="(t, i) in cur.pulpLog.ratioTimeline" :key="i">{{ t }}</li>
            </ul>
          </div>
        </template>

        <template v-if="cur.labResults">
          <div class="st prt"><span>三、物性实测与结论</span></div>
          <div class="tw">
            <table class="prt">
              <tbody>
                <tr>
                  <td class="cc" style="width:16%"><strong>耐折</strong></td>
                  <td style="width:34%"><strong>{{ V(cur.labResults.foldCD, cur.fd) }}｜{{ V(cur.labResults.foldMD) }}</strong></td>
                  <td class="cc" style="width:16%"><strong>结合力</strong></td>
                  <td style="width:34%"><strong>{{ V(cur.labResults.bond, cur.bd) }}</strong></td>
                </tr>
                <tr>
                  <td class="cc"><strong>挺度</strong></td>
                  <td>{{ V(cur.labResults.stiffCD, cur.sf) }}｜{{ V(cur.labResults.stiffMD) }}</td>
                  <td class="cc"><strong>水/压</strong></td>
                  <td>{{ V(cur.labResults.moisture, cur.mo) }}｜{{ V(cur.labResults.pressure) }}</td>
                </tr>
                <tr>
                  <td class="cc"><strong>表强</strong></td>
                  <td colspan="3">正:<strong>{{ V(cur.labResults.pickTop, cur.pk) }}</strong> ｜ 反:<strong>{{ V(cur.labResults.pickBot) }}</strong></td>
                </tr>
                <tr><td class="cc"><strong>色相</strong></td><td colspan="3">{{ V(cur.labResults.color) }}</td></tr>
              </tbody>
            </table>
          </div>
          <div v-if="cur.labResults.shiftInsight" class="ac field" style="margin-top:8px">
            <h4>本班分析结论</h4>
            <ul>
              <li v-for="(x, i) in cleanList(String(cur.labResults.shiftInsight).split(/\n|[；;]/))" :key="i">{{ x }}</li>
            </ul>
          </div>
        </template>
      </div>

      <!-- 班次编辑表单 -->
      <div v-if="showEditor" class="page">
        <header class="dh prh">
          <div>
            <h1>{{ editIdx == null ? '+ 新增生产班次' : '编辑生产班次' }}</h1>
            <div class="dhs">关联工艺单：{{ sheet.title }}</div>
          </div>
          <div class="dhm">日期：<strong>{{ form.date || '—' }}</strong></div>
        </header>

        <div class="st prt"><span>基本信息</span></div>
        <div class="fg3">
          <div class="fgr"><label>日期</label><input v-model="form.date" placeholder="YYYY-MM-DD" /></div>
          <div class="fgr"><label>班组</label><input v-model="form.shift" placeholder="早班/中班/夜班" /></div>
          <div class="fgr"><label>纸种</label><input v-model="form.grade" placeholder="如 270g 白芯烟包" /></div>
          <div class="fgr"><label>班次标签</label><input v-model="form.label" placeholder="留空则显示 日期+班组" /></div>
        </div>

        <div class="st prt"><span>纸机运行记录</span></div>
        <div class="fg3">
          <div class="fgr"><label>网速/卷曲</label><input v-model="form.pmSummary.speed" /></div>
          <div class="fgr"><label>涂布/浓度</label><input v-model="form.pmSummary.coat" /></div>
          <div class="fgr"><label>压光</label><input v-model="form.pmSummary.calender" /></div>
          <div class="fgr"><label>压榨线压</label><input v-model="form.pmSummary.press" /></div>
          <div class="fgr"><label>施胶棒</label><input v-model="form.pmSummary.rod" /></div>
          <div class="fgr"><label>各浆浓度</label><input v-model="form.pmSummary.plyConc" /></div>
          <div class="fgr"><label>水分(原/成)</label><input v-model="form.pmSummary.moisture" /></div>
          <div class="fgr"><label>定量</label><input v-model="form.pmSummary.basisWt" /></div>
          <div class="fgr"><label>厚度(原/成)</label><input v-model="form.pmSummary.thickness" /></div>
          <div class="fgr"><label>烘缸温压</label><input v-model="form.pmSummary.dryers" /></div>
          <div class="fgr"><label>助剂稀释</label><input v-model="form.pmSummary.additives" /></div>
          <div class="fgr"><label>备注</label><input v-model="form.pmSummary.note" /></div>
        </div>

        <div class="st prt">
          <span>各层参数</span>
          <span class="bpr"><button class="btn" @click="addLayer">+ 加一层</button></span>
        </div>
        <div class="tw">
          <table class="prt">
            <thead>
              <tr>
                <th>层</th><th>配比</th><th>绝干</th><th>定量/流</th><th>浆网/头</th><th>电/频</th>
                <th>pH</th><th>铝</th><th>PID</th><th>松香</th><th>刀口</th><th>消泡</th><th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(x, i) in form.pmLayers" :key="i">
                <td><input v-model="x.layer" style="width:52px" /></td>
                <td><input v-model="x.ratio" style="width:52px" /></td>
                <td><input v-model="x.dry" style="width:52px" /></td>
                <td><input v-model="x.wtFlow" style="width:64px" /></td>
                <td><input v-model="x.jwHead" style="width:64px" /></td>
                <td><input v-model="x.currFreq" style="width:64px" /></td>
                <td><input v-model="x.ph" style="width:46px" /></td>
                <td><input v-model="x.alum" style="width:46px" /></td>
                <td><input v-model="x.pid" style="width:52px" /></td>
                <td><input v-model="x.rosin" style="width:52px" /></td>
                <td><input v-model="x.blade" style="width:52px" /></td>
                <td><input v-model="x.defoam" style="width:52px" /></td>
                <td class="cc"><button class="btn d" @click="delLayer(i)">删</button></td>
              </tr>
              <tr v-if="!form.pmLayers.length"><td colspan="13" class="empty">未录入各层参数</td></tr>
            </tbody>
          </table>
        </div>

        <div class="st prt">
          <span>制浆记录</span>
          <span class="bpr"><button class="btn" @click="addRefine">+ 加一条</button></span>
        </div>
        <div class="tw">
          <table class="prt">
            <thead><tr><th>浆线</th><th>原料与切换</th><th>功率</th><th>能耗</th><th>流量</th><th>游离度</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-for="(rf, i) in form.pulpLog.refining" :key="i">
                <td><input v-model="rf.line" style="width:60px" /></td>
                <td><input v-model="rf.pulp" /></td>
                <td><input v-model="rf.power" style="width:56px" /></td>
                <td><input v-model="rf.energy" style="width:56px" /></td>
                <td><input v-model="rf.flow" style="width:56px" /></td>
                <td><input v-model="rf.csfStd" style="width:56px" /></td>
                <td class="cc"><button class="btn d" @click="delRefine(i)">删</button></td>
              </tr>
              <tr v-if="!form.pulpLog.refining.length"><td colspan="7" class="empty">未录入磨浆记录</td></tr>
            </tbody>
          </table>
        </div>
        <div class="fgr full" style="margin-top:6px">
          <label>配比调整时间轴（每行一条）</label>
          <textarea v-model="timelineText" rows="3"></textarea>
        </div>

        <div class="st prt"><span>物性实测与结论</span></div>
        <div class="fg3">
          <div class="fgr"><label>耐折 CD</label><input v-model="form.labResults.foldCD" /></div>
          <div class="fgr"><label>耐折 MD</label><input v-model="form.labResults.foldMD" /></div>
          <div class="fgr"><label>结合力</label><input v-model="form.labResults.bond" /></div>
          <div class="fgr"><label>挺度 CD</label><input v-model="form.labResults.stiffCD" /></div>
          <div class="fgr"><label>挺度 MD</label><input v-model="form.labResults.stiffMD" /></div>
          <div class="fgr"><label>逐层表强(正)</label><input v-model="form.labResults.pickTop" /></div>
          <div class="fgr"><label>逐层表强(反)</label><input v-model="form.labResults.pickBot" /></div>
          <div class="fgr"><label>水分</label><input v-model="form.labResults.moisture" /></div>
          <div class="fgr"><label>压力/其他</label><input v-model="form.labResults.pressure" /></div>
          <div class="fgr"><label>色相</label><input v-model="form.labResults.color" /></div>
        </div>
        <div class="fgr full">
          <label>本班分析结论（每行一条，用于生成班次分析卡片）</label>
          <textarea v-model="form.labResults.shiftInsight" rows="3"></textarea>
        </div>

        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button class="btn pr" @click="saveRec">校验并保存</button>
          <button class="btn" @click="cancelEditor">取消</button>
        </div>
      </div>
    </template>
  </div>
</template>
