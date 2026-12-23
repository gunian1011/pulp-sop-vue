// 云同步兼容层：把单文件版（V1.x/V14）的云端数据结构映射为 Vue3 版模型
// 原则：新旧字段双向兼容 —— 原版字段（customerSpecs/layerWeights/... 与 pmSummary/pmLayers/...）
// 全部保留并补齐，Vue 内部简写字段（cust/layers/wet/grid、speed/bw/th/...）同步派生，
// 上传回云端后单文件版仍可正常读取；视图渲染优先原版结构，结构为空时回退简写字段。
const AVG = (arr) => {
  const vals = arr.map((v) => parseFloat(v)).filter((v) => !isNaN(v))
  if (!vals.length) return ''
  return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(0)
}

const asList = (v) => (Array.isArray(v) ? v : [])

/* ---------------- 生产班次 ---------------- */

function normPmSummary(r) {
  const p = r.pmSummary || r.pm || null
  if (!p) return null
  return {
    ...p,
    speed: p.speed || r.speed || '',
    coat: p.coat || r.co || '',
    calender: p.calender || p.calandar || r.ca || '',
    press: p.press || r.ps || '',
    rod: p.rod || r.dr || '',
    plyConc: p.plyConc || '',
    moisture: p.moisture || r.mo || '',
    basisWt: p.basisWt || r.bw || '',
    thickness: p.thickness || r.th || '',
    dryers: p.dryers || '',
    additives: p.additives || r.ad || '',
    note: p.note || r.note || ''
  }
}

function normLab(r) {
  const l = r.labResults || r.lab || null
  if (!l) return null
  return {
    ...l,
    pressure: l.pressure || '',
    moisture: l.moisture || r.mo || '',
    foldCD: l.foldCD || '',
    foldMD: l.foldMD || '',
    bond: l.bond || r.bd || '',
    stiffCD: l.stiffCD || '',
    stiffMD: l.stiffMD || '',
    pickTop: l.pickTop || '',
    pickBot: l.pickBot || '',
    color: l.color || '',
    shiftInsight: l.shiftInsight || ''
  }
}

function normPulpLog(r) {
  const g = r.pulpLog || r.pulp || null
  if (!g) return null
  return {
    ...g,
    refining: asList(g.refining || g.rows).map((x) => ({
      ...x,
      line: x.line || '',
      pulp: x.pulp || '',
      power: x.power || '',
      energy: x.energy || '',
      flow: x.flow || '',
      csfStd: x.csfStd || x.csf || ''
    })),
    ratioTimeline: Array.isArray(g.ratioTimeline)
      ? g.ratioTimeline
      : typeof g.ratioTimeline === 'string' && g.ratioTimeline.trim()
        ? g.ratioTimeline.split(/\n|；|;/).map((x) => x.trim()).filter(Boolean)
        : []
  }
}

function normPmLayers(r) {
  return asList(r.pmLayers || r.layers).map((x) => ({
    ...x,
    layer: x.layer || '',
    ratio: x.ratio || '',
    dry: x.dry || '',
    wtFlow: x.wtFlow || '',
    jwHead: x.jwHead || '',
    currFreq: x.currFreq || '',
    ph: x.ph || '',
    alum: x.alum || '',
    pid: x.pid || '',
    rosin: x.rosin || '',
    blade: x.blade || '',
    defoam: x.defoam || ''
  }))
}

function normRecord(r) {
  if (!r) return r
  const p = normPmSummary(r) || {}
  const lab = normLab(r) || {}
  return {
    ...r,
    id: r.id || 'pr_' + Math.random().toString(36).slice(2, 9),
    label: r.label || '',
    date: r.date || '',
    shift: r.shift || '',
    grade: r.grade || '',
    pmSummary: normPmSummary(r),
    pmLayers: normPmLayers(r),
    pulpLog: normPulpLog(r),
    labResults: normLab(r),
    // 旧简写字段：仅在缺失时由新结构回填，避免覆盖历史数据
    speed: r.speed || p.speed || '',
    bw: r.bw || p.basisWt || '',
    th: r.th || p.thickness || '',
    mo: r.mo || p.moisture || lab.moisture || '',
    co: r.co || p.coat || '',
    ca: r.ca || p.calender || '',
    ps: r.ps || p.press || '',
    ad: r.ad || p.additives || '',
    dr: r.dr || p.rod || '',
    fd: r.fd || [lab.foldCD, lab.foldMD].filter(Boolean).join('/'),
    bd: r.bd || lab.bond || '',
    sf: r.sf || [lab.stiffCD, lab.stiffMD].filter(Boolean).join('/'),
    pk: r.pk || [lab.pickTop, lab.pickBot].filter(Boolean).join('/'),
    note: r.note || p.note || lab.shiftInsight || ''
  }
}

/* ---------------- 抄纸标准（paperMachine / pm） ---------------- */

function normMachine(pm0) {
  const src = pm0 && typeof pm0 === 'object' ? pm0 : {}
  const customerSpecs = asList(src.customerSpecs).length
    ? asList(src.customerSpecs).map((c) => ({
        ...c,
        customer: c.customer || '',
        craft: c.craft || '',
        indicators: c.indicators || '',
        keyPoint: c.keyPoint || ''
      }))
    : asList(src.cust).map((c) => ({
        customer: c.c || '',
        craft: c.p || '',
        indicators: c.i || '',
        keyPoint: c.r || ''
      }))
  const layerWeights = asList(src.layerWeights).length
    ? asList(src.layerWeights).map((l) => ({
        ...l,
        spec: l.spec || '',
        top: l.top || '',
        mid: l.mid || '',
        core: l.core || '',
        bot: l.bot || '',
        spray: l.spray || ''
      }))
    : asList(src.layers).map((l) => ({
        spec: l.s || '',
        top: l.a || '',
        mid: l.b || '',
        core: l.c || '',
        bot: l.d || '',
        spray: l.w || ''
      }))
  const wetEndChem = asList(src.wetEndChem).length
    ? asList(src.wetEndChem).map((w) => ({ ...w, name: w.name || '', spec: w.spec || '', note: w.note || '' }))
    : asList(src.wet).map((w) => ({ name: w.n || '', spec: w.d || '', note: w.p || '' }))
  const wireCoating = asList(src.wireCoating).length
    ? asList(src.wireCoating).map((g) => ({ ...g, item: g.item || '', val: g.val || '' }))
    : asList(src.grid).map((g) => ({ item: g.k || '', val: g.v || '' }))
  const precautions = asList(src.precautions).length ? asList(src.precautions) : asList(src.notes)
  const hasTable =
    customerSpecs.length + layerWeights.length + wetEndChem.length + wireCoating.length + precautions.length > 0

  return {
    ...src,
    enabled: src.enabled != null ? !!src.enabled : hasTable,
    title: src.title || '',
    speed: src.speed || '',
    // 原版结构（视图渲染以此为准）
    customerSpecs,
    layerWeights,
    wetEndChem,
    wireCoating,
    precautions,
    // 简写结构（AI 识别 / 旧数据 / 部分组件仍在用）
    cust: customerSpecs.map((c) => ({ c: c.customer, p: c.craft, i: c.indicators, r: c.keyPoint })),
    layers: layerWeights.map((l) => ({ s: l.spec, a: l.top, b: l.mid, c: l.core, d: l.bot, w: l.spray })),
    wet: wetEndChem.map((w) => ({ n: w.name, d: w.spec, p: w.note })),
    grid: wireCoating.map((g) => ({ k: g.item, v: g.val })),
    notes: precautions
  }
}

/* ---------------- 分析卡片 ---------------- */

function normAnalysis(list) {
  return asList(list).map((a) => {
    if (!a || typeof a !== 'object') return { type: 'field', title: '', items: [], createdAt: '' }
    // 原版结构 {type,title,items[],createdAt}
    if (Array.isArray(a.items)) {
      return {
        ...a,
        type: a.type || 'field',
        title: a.title || '',
        items: a.items.map((x) => String(x == null ? '' : x)).filter(Boolean),
        createdAt: a.createdAt || ''
      }
    }
    // Vue 早期结构 {t,text}
    const items = String(a.text || '')
      .split(/\n|；|;/)
      .map((x) => x.trim())
      .filter(Boolean)
    return { type: a.type || 'field', title: a.t || a.title || '', items, createdAt: a.createdAt || a.t || '' }
  })
}

/* ---------------- 工艺单 ---------------- */

export function normSheet(raw) {
  if (!raw || typeof raw !== 'object') return raw
  const s = { ...raw }

  s.id = raw.id || 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  s.cat = raw.cat || raw.category || '试机打样'
  s.title = raw.title || '未命名工艺单'
  s.sub = raw.sub || raw.subtitle || ''
  s.date = raw.date || ''
  s.spec = raw.spec || raw.specs || ''
  s.tags = raw.tags || raw.certTag || ''
  s.docNo = raw.docNo || ''

  // 原版字段同步保留（导出/上传回单文件版不丢字段）
  s.category = s.cat
  s.subtitle = s.sub
  s.specs = s.spec
  s.certTag = s.tags

  s.lines = asList(raw.lines).map((l) => ({
    ...l,
    name: l.name || l.line || '',
    furnish: l.furnish || l.mat || '',
    csf: l.csf || l.freeness || '',
    note: l.note || '',
    highlight: l.highlight != null ? !!l.highlight : !!l.hi,
    // 简写回填
    line: l.line || l.name || '',
    mat: l.mat || l.furnish || '',
    freeness: l.freeness || l.csf || '',
    hi: l.hi != null ? l.hi : l.highlight ? 1 : 0
  }))

  s.ratios = asList(raw.ratios).map((r) => ({
    ...r,
    layer: r.layer || '',
    spec: r.spec || '',
    formula: r.formula || '',
    actual: r.actual != null ? r.actual : r.conv || '',
    conv: r.conv != null ? r.conv : r.actual || ''
  }))

  s.notices = asList(raw.notices).length ? asList(raw.notices) : asList(raw.notes)
  s.notes = s.notices
  s.transitionAlerts = asList(raw.transitionAlerts).length ? asList(raw.transitionAlerts) : asList(raw.tabs)
  s.tabs = s.transitionAlerts
  s.highlightNoticeIndex =
    typeof raw.highlightNoticeIndex === 'number' ? raw.highlightNoticeIndex : null

  s.productionRecords = asList(raw.productionRecords).map(normRecord)

  const pm = normMachine(raw.paperMachine || raw.pm)
  s.pm = pm
  s.paperMachine = pm
  if (!s.pm.speed) s.pm.speed = AVG(s.productionRecords.map((r) => r.speed))
  if (!s.paperMachine.title) s.paperMachine.title = ''

  s.analysis = normAnalysis(raw.analysis)
  s.aiCraft = asList(raw.aiCraft)
  s.imageData = raw.imageData || ''
  s.updatedAt = raw.updatedAt || Date.now()
  return s
}

export function normSheets(list) {
  return (Array.isArray(list) ? list : []).map(normSheet)
}
