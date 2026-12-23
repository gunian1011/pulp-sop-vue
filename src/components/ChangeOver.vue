<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { filterTransitionRules } from '../utils/rules'
import { todayStr } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const emit = defineEmits(['close'])

const aId = ref(db.active?.id || db.sheets[0]?.id || '')
const bId = ref(db.sheets.find((s) => s.id !== aId.value)?.id || db.sheets[0]?.id || '')

const A = computed(() => db.sheets.find((s) => s.id === aId.value) || db.active || db.sheets[0] || null)
const B = computed(() => db.sheets.find((s) => s.id === bId.value) || db.sheets.find((s) => s.id !== aId.value) || null)
const enough = computed(() => db.sheets.length >= 2)

// 库加载晚于组件创建时，自动补齐 A/B 选择，避免落到同一张单
watch(
  () => [db.sheets.length, db.active?.id],
  () => {
    if (!db.sheets.some((s) => s.id === aId.value)) aId.value = db.active?.id || db.sheets[0]?.id || ''
    if (!db.sheets.some((s) => s.id === bId.value) || bId.value === aId.value) {
      bId.value = (db.sheets.find((s) => s.id !== aId.value) || {}).id || ''
    }
  },
  { immediate: true }
)

/* ---------------- 工具 ---------------- */

const S = (v) => String(v == null ? '' : v).trim()
const show = (v) => {
  const t = S(v)
  return t || '—'
}
const same = (x, y) => S(x) === S(y)

// 数值差方向描述：B 相对 A 的升高/降低，无法解析时返回空
function trend(a, b, unit = '') {
  const x = parseFloat(String(a).replace(/[^\d.\-]/g, ''))
  const y = parseFloat(String(b).replace(/[^\d.\-]/g, ''))
  if (isNaN(x) || isNaN(y) || x === y) return ''
  const d = y - x
  const sign = d > 0 ? '提高' : '降低'
  return `${sign} ${Math.abs(d).toFixed(Math.abs(d) < 10 ? 1 : 0)}${unit}`
}

// 名称归一：用于跨单匹配同名列（化学品名 / 网格项 / 层名）
const keyOf = (t) => S(t).toLowerCase().replace(/[\s()（）·、]/g, '')

// 工艺单上的层信息（抄纸标准 layerWeights，回退 lines）
function layersOf(s) {
  if (!s) return []
  const lw = s.pm?.layerWeights || []
  if (lw.length) return lw.map((l, i) => ({ name: `第${i + 1}层`, spec: l.spec, top: l.top, mid: l.mid, core: l.core, bot: l.bot, spray: l.spray }))
  return (s.lines || []).map((l, i) => ({ name: l.name || `第${i + 1}层`, spec: l.furnish, top: '', mid: '', core: '', bot: '', spray: l.csf }))
}

function layerSpecText(l) {
  // 已有标准描述（spec）时直接使用，避免与 top/mid/core/bot 分层字段重复拼接
  if (S(l.spec)) return S(l.spec)
  return [l.top && '面' + l.top, l.mid && '芯' + l.mid, l.core && '中' + l.core, l.bot && '底' + l.bot, l.spray && '喷雾' + l.spray]
    .filter(Boolean).join(' / ') || '—'
}

/* ---------------- 差异结构 ---------------- */

function diffSheets(a, b) {
  if (!a || !b) return []
  const groups = []

  // 1) 品种归类与规格（定量 / 幅宽 / 紧度）
  const base = [
    { k: '品种归类', a: a.cat, b: b.cat },
    { k: '工艺单标题', a: a.title, b: b.title },
    { k: '定量', a: a.pm?.basisWt || a.bw || a.spec, b: b.pm?.basisWt || b.bw || b.spec, unit: ' g/m²' },
    { k: '幅宽', a: a.pm?.width || a.width || '', b: b.pm?.width || b.width || '', unit: ' mm' },
    { k: '紧度/厚度', a: a.pm?.thickness || a.th || '', b: b.pm?.thickness || b.th || '' },
    { k: '认证/标签', a: (a.tags || []).join?.('、') || a.tags, b: (b.tags || []).join?.('、') || b.tags }
  ]
  groups.push({ group: '品种归类与规格', rows: base.map((r) => ({ ...r, same: same(r.a, r.b) })) })

  // 2) 产能与车速
  const speedTrend = trend(a.pm?.speed, b.pm?.speed, ' m/min')
  const spd = (v) => (S(v) ? S(v) + ' m/min' : '—')
  const cap = [
    { k: '标准网速', a: spd(a.pm?.speed), b: spd(b.pm?.speed) },
    { k: '车速变化幅度', a: '—', b: speedTrend || '无变化', same: !speedTrend }
  ]
  groups.push({ group: '产能与车速', rows: cap.map((r) => ({ ...r, same: r.same === undefined ? same(r.a, r.b) : r.same })) })

  // 各层定量
  const la = layersOf(a)
  const lb = layersOf(b)
  const n = Math.max(la.length, lb.length)
  const layerRows = []
  for (let i = 0; i < n; i++) {
    const x = la[i]
    const y = lb[i]
    layerRows.push({
      k: `第${i + 1}层`,
      a: x ? layerSpecText(x) : '无此层',
      b: y ? layerSpecText(y) : '无此层',
      same: same(x && layerSpecText(x), y && layerSpecText(y))
    })
  }
  groups.push({ group: '各层定量结构', rows: layerRows })

  // 浆料与配比
  const pa = (a.lines || []).map((l) => ({ name: l.name || l.furnish, furnish: l.furnish, csf: l.csf }))
  const pb = (b.lines || []).map((l) => ({ name: l.name || l.furnish, furnish: l.furnish, csf: l.csf }))
  const pulpKeys = [...new Set([...pa, ...pb].map((x) => keyOf(x.furnish || x.name)))]
  const pulpRows = pulpKeys.filter(Boolean).map((k) => {
    const x = pa.find((p) => keyOf(p.furnish || p.name) === k)
    const y = pb.find((p) => keyOf(p.furnish || p.name) === k)
    const tx = x ? `CSF ${show(x.csf)}` : '停用'
    const ty = y ? `CSF ${show(y.csf)}` : '停用'
    return { k: (x || y).furnish || (x || y).name, a: tx, b: ty, same: same(tx, ty) }
  })
  groups.push({ group: '浆料与配比', rows: pulpRows.length ? pulpRows : [{ k: '浆料明细', a: '—', b: '—', same: true }] })

  // 湿部化学品
  const wa = a.pm?.wetEndChem || []
  const wb = b.pm?.wetEndChem || []
  const wKeys = [...new Set([...wa, ...wb].map((w) => keyOf(w.name)))]
  const wRows = wKeys.filter(Boolean).map((k) => {
    const x = wa.find((w) => keyOf(w.name) === k)
    const y = wb.find((w) => keyOf(w.name) === k)
    const tx = x ? [x.spec, x.note].filter(Boolean).join(' · ') || '已列' : '不加'
    const ty = y ? [y.spec, y.note].filter(Boolean).join(' · ') || '已列' : '不加'
    return { k: (x || y).name, a: tx, b: ty, same: same(tx, ty) }
  })
  groups.push({ group: '湿部化学品', rows: wRows.length ? wRows : [{ k: '化学品清单', a: '—', b: '—', same: true }] })

  // 纸机参数（网部/涂布网格）与客户工艺
  const ga = a.pm?.wireCoating || []
  const gb = b.pm?.wireCoating || []
  const gKeys = [...new Set([...ga, ...gb].map((g) => keyOf(g.item)))]
  const gRows = gKeys.filter(Boolean).map((k) => {
    const x = ga.find((g) => keyOf(g.item) === k)
    const y = gb.find((g) => keyOf(g.item) === k)
    return { k: (x || y).item, a: x ? show(x.val) : '未设', b: y ? show(y.val) : '未设', same: same(x && x.val, y && y.val), unit: '' }
  })
  groups.push({ group: '纸机参数（网部/涂布）', rows: gRows.length ? gRows : [{ k: '参数网格', a: '—', b: '—', same: true }] })

  // 客户工艺与红线
  const custRows = []
  const ca = a.pm?.customerSpecs || []
  const cb = b.pm?.customerSpecs || []
  if (ca.length || cb.length) {
    custRows.push({ k: '客户条目数', a: ca.length, b: cb.length, same: ca.length === cb.length })
  }
  custRows.push({ k: 'A 单转产红线', a: (a.tabs || []).join('；') || '—', b: '—', same: true })
  custRows.push({ k: 'B 单转产红线', a: '—', b: (b.tabs || []).join('；') || '—', same: true })
  groups.push({ group: '客户工艺与红线', rows: custRows })

  return groups.map((g) => ({
    ...g,
    diffCount: g.rows.filter((r) => !r.same).length
  }))
}

const diff = computed(() => diffSheets(A.value, B.value))
const diffTotal = computed(() => diff.value.reduce((n, g) => n + g.diffCount, 0))

/* ---------------- 方案文本引擎（本地规则，6 段） ---------------- */

function matchedRules(a, b) {
  if (!a || !b) return []
  return filterTransitionRules(a.cat, b.cat)
}

function buildPlan(a, b, d) {
  if (!a || !b) return []
  const rules = matchedRules(a, b)
  const changed = (group) => (d.find((g) => g.group === group)?.rows || []).filter((r) => !r.same)
  const la = layersOf(a)
  const lb = layersOf(b)

  // 1 切换前准备
  const prep = [
    `确认改纸窗口与排产顺序：${a.cat} → ${b.cat}，提前通知制浆、湿部、复卷、质检与仓储。`,
    '浆塔/成浆池、流送系统、白水盘与损纸塔按目标品种要求排空或冲底隔浆，禁止残留上一品种的高湿强/高 AKD/着色体系。',
    '流浆箱、网部吸水箱、压榨毛毯、烘缸刮刀检查清洗；喷涂淀粉喷嘴与边部 10-15cm 重点查通。',
    `备料核对：目标品种 ${b.cat} 的浆料（${(b.lines || []).map((l) => l.furnish).filter(Boolean).join('、') || '按 B 单浆料配比'}）与化学品到厂/储罐余量。`,
    'DCS 调出目标品种配方与联锁参数集，操作与质检双方确认版本一致。'
  ]

  // 2 浆料与配比
  const pulp = []
  const pulpDiff = changed('浆料与配比')
  if (pulpDiff.length) {
    pulpDiff.forEach((r) => {
      if (r.b === '停用') pulp.push(`${r.k}：本次停用，改纸前用完并冲洗该线管道与浆池。`)
      else if (r.a === '停用') pulp.push(`${r.k}：本次新增投用，提前完成叩解度/浓度确认（目标 ${r.b}）。`)
      else pulp.push(`${r.k}：${r.a} → ${r.b}，按差值分步调整，避免一次性大步改配比造成定量波动。`)
    })
  } else {
    pulp.push('浆料种类与叩解度无差异，保持现有配比，仅按定量变化微调各层绝干量。')
  }
  if (la.length !== lb.length) pulp.push(`层结构由 ${la.length} 层调整为 ${lb.length} 层，需提前与抄纸核对复合点与喷雾淀粉布置。`)
  pulp.push('配比切换遵循「先稳浓度→再调配比→最后追定量」顺序，每步待定量稳定 10-15 分钟后再动下一项。')

  // 3 湿部化学品
  const wet = []
  const wetDiff = changed('湿部化学品')
  if (wetDiff.length) {
    wetDiff.forEach((r) => {
      if (r.b === '不加') wet.push(`${r.k}：本次停加，按倒计时逐级降量而非直接切断，观察首件施胶度/抗水。`)
      else if (r.a === '不加') wet.push(`${r.k}：本次需新加，提前配液并确定加入点（${r.b}）。`)
      else wet.push(`${r.k}：${r.a} → ${r.b}，加入量按阶梯过渡，加入点后移/前移须与湿部确认。`)
    })
  } else {
    wet.push('湿部化学品体系一致，仅按定量与车速微调加入量（成纸定量下降时注意助留比例）。')
  }
  if (rules.length) rules.forEach((r) => wet.push(`红线前置（${r.f}→${r.t}）：${r.w}。`))
  wet.push('表胶/施胶切换必须等前一批胶液走空后再换，禁止新旧胶液混用。')

  // 4 纸机参数过渡
  const machine = []
  const sA = parseFloat(a.pm?.speed)
  const sB = parseFloat(b.pm?.speed)
  if (!isNaN(sA) && !isNaN(sB) && sA !== sB) {
    machine.push(`网速：${sA} → ${sB} m/min（${trend(sA, sB, ' m/min')}），按每 10-15 分钟 3-5% 幅度升降，同步跟随定量与横幅。`)
  } else {
    machine.push('网速无显著差异，保持当前车速，靠定量与浆网速比调整成纸指标。')
  }
  machine.push('速比：网速变动后先稳浆网速比（网速/喷浆速比），再调压榨与干燥曲线，避免横幅定量与水分同时跑偏。')
  machine.push('压榨：定量上升时优先提压榨线压力保脱水，定量下降时减压防止压溃与透印。')
  machine.push('干燥：前烘低温起步（防粘缸与表面强度损失），按成纸水分逐步回收烘缸温度曲线；表胶段单独按施胶量设定。')
  machine.push('横幅控制：扫描架 CD 曲线待定量稳定后重新标定，重点看边部 10-15cm 与复合层结合。')

  // 5 红线与禁止项
  const red = []
  if (rules.length) {
    rules.forEach((r) => red.push(`${r.f} → ${r.t}：${r.w}。${r.r}`))
  } else {
    red.push(`排产禁忌库中未命中「${a.cat} → ${b.cat}」专项条目，按通用红线执行：禁止混用未放空的损纸与白水。`)
  }
  ;(b.tabs || []).forEach((t) => red.push(`B 单转产红线：${t}`))
  ;(a.tabs || []).forEach((t) => red.push(`A 单转产红线（改纸后作废，注意撤除现场标识）：${t}`))

  // 6 过渡时间与首件检验
  const base = rules.length ? 90 : 60
  const add = (diffTotal.value > 6 ? 30 : 0) + (la.length !== lb.length ? 30 : 0)
  const total = base + add
  const insp = [
    `建议过渡时间：约 ${total} 分钟（基础 ${base} min${add ? ` + 差异项追加 ${add} min` : ''}），以定量与水分双稳为准，不硬卡时间。`,
    '首件检验：定量（横幅 5 点）、水分、厚度/松厚度、紧度、平滑度、表面强度（蜡棒/拉毛）、层间结合（IB/Z 向）。',
    '功能项：按品种要求抽检施胶度/抗水（Cobb）、挺度、白度与色差；液包/烟包类加验氯丙醇与荧光。',
    '首件合格前禁止大批量放料，过渡损纸单独堆放并标注，未确认前不得回抄。'
  ]

  return [
    { no: 1, title: '切换前准备', items: prep },
    { no: 2, title: '浆料与配比切换', items: pulp },
    { no: 3, title: '湿部化学品切换', items: wet },
    { no: 4, title: '纸机参数过渡', items: machine },
    { no: 5, title: '红线与禁止项', items: red },
    { no: 6, title: '过渡时间与首件检验', items: insp }
  ]
}

const plan = computed(() => buildPlan(A.value, B.value, diff.value))

/* ---------------- 打印方案单 ---------------- */

function prtPlan() {
  if (!enough.value || !A.value || !B.value) return ui.say('库中工艺单不足 2 份，无法生成改纸方案单')
  if (aId.value === bId.value) return ui.say('A 与 B 为同一张工艺单，请选择不同工艺单')
  const rows = diff.value
    .map((g) => `<h3>${g.group}${g.diffCount ? `（差异 ${g.diffCount} 项）` : '（无差异）'}</h3>
      <table><tr><th>项目</th><th>A ${escT(A.value.title)}</th><th>B ${escT(B.value.title)}</th></tr>
      ${g.rows.map((r) => `<tr class="${r.same ? '' : 'df'}"><td>${escT(r.k)}</td><td>${escT(show(r.a))}</td><td>${escT(show(r.b))}</td></tr>`).join('')}
      </table>`)
    .join('')
  const planHtml = plan.value
    .map((s) => `<h3>${s.no}. ${escT(s.title)}</h3><ul>${s.items.map((i) => `<li>${escT(i)}</li>`).join('')}</ul>`)
    .join('')
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>改纸方案单 ${escT(A.value.title)} → ${escT(B.value.title)}</title>
  <style>
    body{font-family:"Microsoft YaHei",sans-serif;font-size:12px;color:#111;padding:14px}
    h1{font-size:16px;margin:0 0 4px}
    .meta{font-size:11.5px;color:#555;margin-bottom:8px}
    h3{font-size:13px;margin:12px 0 4px;border-left:3px solid #0f766e;padding-left:6px}
    table{width:100%;border-collapse:collapse;font-size:11.5px}
    th,td{border:1px solid #bbb;padding:3px 5px;text-align:left;vertical-align:top}
    th{background:#f1f5f9}
    tr.df td{background:#fffbeb}
    ul{margin:0;padding-left:20px;line-height:1.7}
    @media print{body{padding:0}}
  </style></head><body>
  <h1>改纸方案单：${escT(A.value.cat)} → ${escT(B.value.cat)}</h1>
  <div class="meta">A（原品种）：${escT(A.value.title)}　B（目标品种）：${escT(B.value.title)}　打印日期：${todayStr()}　差异合计：${diffTotal.value} 项</div>
  ${rows}
  <h2 style="font-size:14px;margin:14px 0 4px">切换方案（本地规则引擎生成）</h2>
  ${planHtml}
  <p style="font-size:11px;color:#666;margin-top:14px">本方案由规则引擎按两张工艺单差异自动生成，须经工艺/生产复核后执行。</p>
  </body></html>`
  const w = window.open('', '_blank')
  if (!w) {
    // 弹窗被拦截：退化为当前窗口打印方案区
    window.print()
    return ui.say('浏览器拦截了新窗口，已改用当前窗口打印')
  }
  w.document.write(html)
  w.document.close()
  w.focus()
  setTimeout(() => w.print(), 300)
  ui.say('已生成改纸方案单，请在打印窗口确认')
}

function escT(t) {
  return String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
</script>

<template>
  <BaseModal title="🔄 改纸分析（A→B 切换方案）" width="900px" head-style="background:var(--pm)" @close="$emit('close')">
    <div v-if="!enough" class="empty">库中工艺单不足 2 份，至少需要 2 份工艺单才能做改纸分析。</div>

    <template v-else>
      <div class="fg" style="background:#f0fdfa;padding:9px;border-radius:6px;border:1px solid #99f6e4">
        <div class="fgr">
          <label>A · 原品种（在机）</label>
          <select v-model="aId"><option v-for="s in db.sheets" :key="s.id" :value="s.id">{{ s.title }}</option></select>
        </div>
        <div class="fgr">
          <label>B · 目标品种（改纸）</label>
          <select v-model="bId"><option v-for="s in db.sheets" :key="s.id" :value="s.id">{{ s.title }}</option></select>
        </div>
        <div class="fgr">
          <label>差异总览</label>
          <span><span class="chip">{{ diffTotal }} 项差异</span><span class="chip">{{ matchedRules(A, B).length }} 条红线命中</span></span>
        </div>
      </div>

      <div v-if="A && B && aId === bId" class="empty">A 与 B 为同一张工艺单，请选择不同工艺单。</div>

      <div class="co-wrap" v-else>
        <div class="co-col">
          <div class="co-hd">差异明细</div>
          <div v-for="g in diff" :key="g.group" class="co-grp">
            <div class="co-gt">{{ g.group }} <span v-if="g.diffCount" class="chip warn-chip">{{ g.diffCount }} 项差异</span><span v-else class="chip">一致</span></div>
            <div class="tw">
              <table>
                <thead><tr><th>项目</th><th>A</th><th>B</th></tr></thead>
                <tbody>
                  <tr v-for="r in g.rows" :key="g.group + r.k" :class="{ df: !r.same }">
                    <td>{{ r.k }}</td>
                    <td>{{ show(r.a) }}</td>
                    <td>{{ show(r.b) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="co-col">
          <div class="co-hd">切换方案（本地规则引擎 6 段）</div>
          <div v-for="s in plan" :key="s.no" class="co-sec">
            <div class="co-st">{{ s.no }}. {{ s.title }}</div>
            <ul class="co-ul"><li v-for="(it, i) in s.items" :key="i">{{ it }}</li></ul>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <button class="btn pm" @click="prtPlan">🖨️ 打印方案单</button>
      <button class="btn" @click="$emit('close')">关闭</button>
    </template>
  </BaseModal>
</template>