// 纸病库服务：内置字典（utils/rules.js 的 DEFECTS）+ 本机自定义（localStorage['sop_dfs']）
// 纯框架：自定义纸病只存 localStorage，不内置任何用户数据/示例数据
import { DEFECTS, DEFECT_LEVELS, defectAliases, defectShortName, defectTokens } from '../utils/rules'

export const DEFECT_LS_KEY = 'sop_dfs'

const LEVEL_RANK = { 高: 0, 中: 1, 低: 2 }

function readRaw() {
  try {
    const arr = JSON.parse(localStorage.getItem(DEFECT_LS_KEY) || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function writeRaw(list) {
  try {
    localStorage.setItem(DEFECT_LS_KEY, JSON.stringify(list || []))
  } catch {
    /* 超出配额等异常忽略，不影响页面 */
  }
}

// 自建纸病统一结构（字段与原版 svDf 写入的 {n,g,c,f} 保持一致，另补 level/keywords）
function normCustom(d) {
  const n = String((d && d.n) || '').trim()
  return {
    n,
    g: String((d && d.g) || '').trim() || '通用',
    c: String((d && d.c) || '').trim() || '现场记录',
    f: String((d && d.f) || '').trim(),
    level: DEFECT_LEVELS.includes(d && d.level) ? d.level : '中',
    keywords: Array.isArray(d && d.keywords) ? d.keywords.map((x) => String(x || '').trim()).filter(Boolean) : [],
    custom: true
  }
}

export function getCustomDefects() {
  return readRaw().map(normCustom).filter((d) => d.n && d.f)
}

// 与原版 getDfs() 一致：自定义在前，内置字典在后
export function getDefects() {
  return [...getCustomDefects(), ...DEFECTS]
}

export function addDefect(d) {
  const rec = normCustom(d)
  if (!rec.n || !rec.f) return { ok: false, msg: '名称与处置措施不能为空' }
  const list = readRaw()
  list.unshift({ n: rec.n, g: rec.g, c: rec.c, f: rec.f, level: rec.level, keywords: rec.keywords })
  writeRaw(list)
  return { ok: true, item: rec }
}

// idx 为 getDefects() 中的下标；仅允许删除自定义项
export function removeDefect(idx) {
  const customs = getCustomDefects()
  const all = getDefects()
  const target = all[Number(idx)]
  if (!target) return { ok: false, msg: '未找到该纸病' }
  if (!target.custom) return { ok: false, msg: '内置纸病不可删除' }
  const ci = customs.findIndex((x) => x.n === target.n && x.f === target.f)
  if (ci < 0) return { ok: false, msg: '未找到该自定义纸病' }
  const raw = readRaw()
  raw.splice(ci, 1)
  writeRaw(raw)
  return { ok: true }
}

export function clearCustomDefects() {
  writeRaw([])
}

export function exportDefects() {
  return JSON.stringify(getDefects(), null, 2)
}

export function defectCount() {
  const customs = getCustomDefects().length
  return { custom: customs, builtin: DEFECTS.length, total: customs + DEFECTS.length }
}

// 搜索：名称/别名/易发条件/成因/措施全文包含匹配（与原版 rDf 的 JSON 全量检索一致）
export function searchDefects(kw) {
  const q = String(kw || '').trim().toLowerCase()
  const list = getDefects()
  if (!q) return list
  return list.filter((d) => JSON.stringify(d).toLowerCase().includes(q))
}

/* ------------------------- 匹配引擎 ------------------------- */

function pushStr(bag, v) {
  if (v == null) return
  const t = String(v).trim()
  if (t) bag.push(t)
}

// 抽取工艺单中与纸病相关的关键词文本
export function sheetDefectText(sheet) {
  const bag = []
  if (!sheet) return ''
  pushStr(bag, sheet.cat)
  pushStr(bag, sheet.category)
  pushStr(bag, sheet.spec)
  pushStr(bag, sheet.specs)
  pushStr(bag, sheet.tags)
  pushStr(bag, sheet.docNo)
  pushStr(bag, sheet.sub)

  ;(sheet.lines || []).forEach((l) => {
    pushStr(bag, l.name)
    pushStr(bag, l.furnish)
    pushStr(bag, l.csf)
    pushStr(bag, l.note)
  })
  ;(sheet.ratios || []).forEach((r) => {
    pushStr(bag, r.layer)
    pushStr(bag, r.spec)
    pushStr(bag, r.formula)
    pushStr(bag, r.actual)
  })

  const pm = sheet.pm || sheet.paperMachine || {}
  pushStr(bag, pm.title)
  pushStr(bag, pm.speed)
  ;(pm.wetEndChem || pm.wet || []).forEach((w) => {
    pushStr(bag, w.name || w.n)
    pushStr(bag, w.spec || w.d)
    pushStr(bag, w.note || w.p)
  })
  ;(pm.layerWeights || pm.layers || []).forEach((l) => {
    pushStr(bag, l.spec || l.s)
    pushStr(bag, l.top || l.a)
    pushStr(bag, l.mid || l.b)
    pushStr(bag, l.core || l.c)
    pushStr(bag, l.bot || l.d)
    pushStr(bag, l.spray || l.w)
  })
  ;(pm.wireCoating || pm.grid || []).forEach((g) => {
    pushStr(bag, g.item || g.k)
    pushStr(bag, g.val || g.v)
  })
  ;(pm.customerSpecs || pm.cust || []).forEach((c) => {
    pushStr(bag, c.customer || c.c)
    pushStr(bag, c.indicators || c.i)
    pushStr(bag, c.keyPoint || c.r)
  })
  ;(pm.precautions || pm.notes || []).forEach((x) => pushStr(bag, x))

  ;(sheet.notices || []).forEach((x) => pushStr(bag, x))
  ;(sheet.transitionAlerts || []).forEach((x) => pushStr(bag, x))

  // 生产记录只取文本类字段，剔除原图 base64
  ;(sheet.productionRecords || []).forEach((r) => {
    pushStr(bag, r.date)
    pushStr(bag, r.shift)
    pushStr(bag, r.note)
    pushStr(bag, r.insight)
    const lab = r.labResults || r.lab
    if (lab) pushStr(bag, JSON.stringify(lab).replace(/[{}"\[\]]/g, ' '))
    const sum = r.pmSummary || r.pm
    if (sum) pushStr(bag, JSON.stringify(sum).replace(/[{}"\[\]]/g, ' '))
    const pulp = r.pulpLog || r.pulp
    if (pulp) pushStr(bag, JSON.stringify(pulp).replace(/[{}"\[\]]/g, ' '))
  })

  return bag.join(' ␟ ').toLowerCase()
}

/**
 * 纸病预测：纸病「名称/别名」或 keywords 命中工艺单文本即为候选，按命中数排序
 * 输出 { name, level, cause, action, hits: [] }（另带 g 易发条件、short 短名、custom 标记）
 */
export function predictDefects(sheet, limit = 12) {
  if (!sheet) return []
  const text = sheetDefectText(sheet)
  if (!text) return []

  const out = []
  getDefects().forEach((d) => {
    const hits = defectTokens(d).filter((t) => t && text.includes(t))
    if (!hits.length) return
    out.push({
      name: d.n,
      short: defectShortName(d),
      g: d.g,
      level: DEFECT_LEVELS.includes(d.level) ? d.level : '中',
      cause: d.c || '',
      action: d.f || '',
      hits,
      custom: !!d.custom
    })
  })

  out.sort(
    (a, b) =>
      b.hits.length - a.hits.length ||
      (LEVEL_RANK[a.level] ?? 9) - (LEVEL_RANK[b.level] ?? 9) ||
      a.name.localeCompare(b.name)
  )
  return out.slice(0, limit)
}

// 按严重度分组（界面分区展示用）
export function groupByLevel(list) {
  return DEFECT_LEVELS.map((lv) => ({
    level: lv,
    items: (list || []).filter((d) => d.level === lv)
  })).filter((g) => g.items.length)
}

export { DEFECTS, DEFECT_LEVELS, defectAliases, defectShortName }