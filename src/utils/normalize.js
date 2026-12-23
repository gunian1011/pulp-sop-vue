// 云同步兼容层：把单文件版（V1.x/V14）的云端数据结构映射为 Vue3 版模型
// 原则：只补齐 Vue3 版视图需要的键，原有键全部保留，上传回云端后单文件版仍可正常读取
const AVG = (arr) => {
  const vals = arr.map((v) => parseFloat(v)).filter((v) => !isNaN(v))
  if (!vals.length) return ''
  return (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(0)
}

function normRecord(r) {
  if (!r) return r
  const pm = r.pmSummary || {}
  const lab = r.labResults || {}
  return {
    ...r,
    date: r.date || '',
    shift: r.shift || '',
    grade: r.grade || '',
    speed: r.speed || pm.speed || '',
    bw: r.bw || pm.basisWt || '',
    th: r.th || pm.thickness || '',
    mo: r.mo || pm.moisture || lab.moisture || '',
    co: r.co || pm.coat || '',
    ca: r.ca || pm.calender || '',
    ps: r.ps || pm.press || '',
    ad: r.ad || pm.additives || '',
    dr: r.dr || pm.rod || '',
    fd: r.fd || [lab.foldCD, lab.foldMD].filter(Boolean).join('/'),
    bd: r.bd || lab.bond || '',
    sf: r.sf || [lab.stiffCD, lab.stiffMD].filter(Boolean).join('/'),
    pk: r.pk || [lab.pickTop, lab.pickBot].filter(Boolean).join('/'),
    note: r.note || pm.note || lab.shiftInsight || ''
  }
}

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

  s.lines = (raw.lines || []).map((l) => ({
    ...l,
    line: l.line || l.name || '',
    mat: l.mat || l.furnish || '',
    freeness: l.freeness || l.csf || '',
    note: l.note || '',
    hi: l.hi != null ? l.hi : l.highlight ? 1 : 0
  }))

  s.ratios = (raw.ratios || []).map((r) => ({
    ...r,
    layer: r.layer || '',
    spec: r.spec || '',
    formula: r.formula || '',
    conv: r.conv != null ? r.conv : r.actual || ''
  }))

  s.notes = raw.notes || raw.notices || []
  s.tabs = raw.tabs || raw.transitionAlerts || []

  const records = (raw.productionRecords || []).map(normRecord)
  s.productionRecords = records

  const pm0 = raw.pm || raw.paperMachine || {}
  s.pm = {
    ...pm0,
    title: pm0.title || '',
    speed: pm0.speed || AVG(records.map((r) => r.speed)),
    cust:
      pm0.cust ||
      (pm0.customerSpecs || []).map((c) => ({
        c: c.customer || '',
        p: c.craft || '',
        i: c.indicators || '',
        r: c.keyPoint || ''
      })),
    layers:
      pm0.layers ||
      (pm0.layerWeights || []).map((l) => ({
        s: l.spec || '',
        a: l.top || '',
        b: l.mid || '',
        c: l.core || '',
        d: l.bot || '',
        w: l.spray || ''
      })),
    wet:
      pm0.wet ||
      (pm0.wetEndChem || []).map((w) => ({ n: w.name || '', d: w.spec || '', p: w.note || '' })),
    grid:
      pm0.grid ||
      (pm0.wireCoating || []).map((g) => ({ k: g.item || '', v: g.val || '' })),
    notes: pm0.notes || pm0.precautions || []
  }

  // 原版分析结论为 {type,title,items[]}，Vue3 版渲染 {t,text}
  s.analysis = (raw.analysis || []).map((a) => {
    if (a && (a.t != null || a.text != null)) return a
    const items = Array.isArray(a?.items) ? a.items.join('\n') : ''
    return { t: a?.title || '', text: items }
  })

  s.imageData = raw.imageData || ''
  s.updatedAt = raw.updatedAt || Date.now()
  return s
}

export function normSheets(list) {
  return (Array.isArray(list) ? list : []).map(normSheet)
}
