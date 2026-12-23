// AI 返回结果的解析、清洗与入库映射
// 清洗规则与字段判定逐条对齐原项目 app.js / ai_ext.js（V14.4），只把数据模型换成本工程结构
import { pad2, todayStr, nowStr } from '../utils/format'

/* ---------------- 基础清洗 ---------------- */

// 去掉代码块围栏，避免 JSON 解析被 ```json 干扰
export function strip(t) {
  return String(t == null ? '' : t)
    .replace(/```[a-zA-Z]*/g, '')
    .replace(/```/g, '')
    .trim()
}

// 完整版文本清洗：清除 markdown 标记、列表符号、序号、分隔线（原项目 cleanTxt）
export function cleanTxt(v) {
  let s = String(v == null ? '' : v).replace(/\r/g, '')
  s = s.replace(/\x60{3}[a-zA-Z]*/g, '').replace(/\x60/g, '')
  s = s.replace(/<\/?[^>]{1,40}>/g, '')
  s = s.replace(/\*\*|__|~~/g, '')
  s = s.replace(/[ \t]*#{1,6}[ \t]+/g, '')
  s = s.replace(/^[ \t]*[-–—•·*>+]+[ \t]*/gm, '')
  s = s.replace(/^[ \t]*\d{1,2}[.、)）][ \t]*(?!\d)/gm, '')
  s = s.replace(/^[ \t]*[（(]\d{1,2}[）)][ \t]*/gm, '')
  s = s.replace(/^[ \t]*[-–—_=]{3,}[ \t]*$/gm, '')
  s = s.replace(/[ \t]*[-–—_=]{3,}[ \t]*/g, '')
  s = s.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  return s
}

export function cleanList(arr) {
  const a = Array.isArray(arr) ? arr : [arr]
  return a.map((x) => cleanTxt(typeof x === 'object' && x ? JSON.stringify(x) : x)).filter(Boolean)
}

/**
 * 严格日期归一（原项目 normDate）：图片没年份时强制当前年，拦掉模型编出的 2023 等年份
 * 与 utils/format.js 的宽松 normDate 分开，避免影响手工输入的合法历史日期
 */
export function normDateStrict(v) {
  const td = todayStr()
  const cy = +td.slice(0, 4)
  const ok = (y, m, d) => y > 2000 && y < cy + 2 && m >= 1 && m <= 12 && d >= 1 && d <= 31
  const nums = (String(v == null ? '' : v).match(/\d+/g) || []).map(Number)
  if (nums.length >= 3 && nums[0] > 1000) {
    let y = nums[0]
    if (y !== cy) y = cy // 无年份却识别出 2023 等 → 强制当前年
    if (ok(y, nums[1], nums[2])) return `${y}-${pad2(nums[1])}-${pad2(nums[2])}`
  }
  if (nums.length >= 2 && ok(cy, nums[0], nums[1])) return `${cy}-${pad2(nums[0])}-${pad2(nums[1])}`
  if (nums.length === 1) {
    const n = String(nums[0])
    if (n.length === 8) {
      const m = +n.slice(4, 6)
      const d = +n.slice(6, 8)
      if (ok(cy, m, d)) return `${cy}-${pad2(m)}-${pad2(d)}`
    }
    if (n.length === 4) {
      const m = +n.slice(0, 2)
      const d = +n.slice(2, 4)
      if (ok(cy, m, d)) return `${cy}-${pad2(m)}-${pad2(d)}`
    }
  }
  return td
}

// 班组归一：保留「早/丁」这类双写，符合车间写法
export function normShiftStrict(v) {
  let s = String(v == null ? '' : v).trim().replace(/^[\-—–\s]+|[\-—–\s]+$/g, '')
  if (!s) return '班次待补'
  if (!/[/／]/.test(s)) {
    if (/^白/.test(s)) return '白班'
    if (/^早/.test(s)) return '早班'
    if (/^中/.test(s)) return '中班'
    if (/^(夜|晚)/.test(s)) return '夜班'
  }
  return s
}

// 从模型输出里抠出 JSON（先对象后数组，最后兜底整体解析）
export function parseJson(t) {
  const raw = strip(t || '')
  const mO = raw.match(/\{[\s\S]*\}/)
  const mA = raw.match(/\[[\s\S]*\]/)
  const cand = mO ? mO[0] : mA ? mA[0] : ''
  if (cand) {
    try {
      return JSON.parse(cand)
    } catch (e) {
      /* 继续兜底 */
    }
  }
  return JSON.parse(raw)
}

/* ---------------- 字段映射表 ---------------- */

const FLD_KEYS = {
  speed: ['网速', '车速', '抄速'],
  coat: ['涂布', '涂布量'],
  calender: ['压光'],
  press: ['压榨', '线压'],
  moisture: ['水分', '含水'],
  basisWt: ['定量', '克重', '基重'],
  thickness: ['厚度'],
  dryers: ['烘缸', '干燥', '汽压'],
  additives: ['助剂', '化学品', '加药'],
  rod: ['施胶棒', '刮棒', '棒号'],
  plyConc: ['浓度', '浆浓'],
  foldCD: ['耐折cd', '横向耐折', '耐折(横)'],
  foldMD: ['耐折md', '纵向耐折', '耐折(纵)'],
  bond: ['结合力', '层间结合', '结合'],
  stiffCD: ['挺度cd', '横向挺度'],
  stiffMD: ['挺度md', '纵向挺度'],
  pickTop: ['表强正', '正面表强', '表强(正)'],
  pickBot: ['表强反', '反面表强', '表强(反)'],
  color: ['色相', '颜色']
}

export function fldOf(item) {
  const k = String(item || '').toLowerCase().replace(/\s/g, '')
  for (const [f, ws] of Object.entries(FLD_KEYS)) {
    if (ws.some((w) => k.includes(w.toLowerCase()))) return f
  }
  return ''
}

// 本工程生产记录的扁平字段 ↔ AI 结构化字段
const FLAT_MAP = {
  speed: 'speed',
  coat: 'co',
  calender: 'ca',
  press: 'ps',
  moisture: 'mo',
  basisWt: 'bw',
  thickness: 'th',
  dryers: 'dr',
  additives: 'ad',
  rod: 'ps',
  plyConc: 'mo'
}
const LAB_FLAT = { foldCD: 'fd', foldMD: 'fd', bond: 'bd', stiffCD: 'sf', stiffMD: 'sf', pickTop: 'pk', pickBot: 'pk', color: 'note' }

/* ---------------- 工艺单：AI → 本工程模型 ---------------- */

const CAT_HINTS = [
  ['白芯烟包', '白芯'],
  ['康美包', '康美'],
  ['利乐包', '利乐'],
  ['液包原纸', '液包'],
  ['本色纸杯', '本色'],
  ['纸杯原纸', '纸杯'],
  ['重包白卡', '重包'],
  ['社会白卡', '白卡'],
  ['灰底白板', '灰底'],
  ['牛皮卡纸', '牛皮'],
  ['淋膜原纸', '淋膜'],
  ['文化用纸', '文化'],
  ['试机打样', '试机'],
  ['质量整改', '整改']
]

export function guessCat(text) {
  const t = String(text || '')
  for (const [cat, kw] of CAT_HINTS) if (t.includes(kw)) return cat
  return ''
}

const uid = () => 'sop-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

/**
 * 把工艺单模式的 AI 结果转成本工程的工艺单对象
 * @param {object} parsed 模型原始 JSON（字段见 prompts.js 的 sopPrompt）
 * @param {{imageData?:string, userInput?:string}} opt
 */
export function sheetFromAi(parsed, opt = {}) {
  const tm = nowStr()
  const p = parsed || {}
  const date = normDateStrict(p.date)
  const catText = cleanTxt(p.category)
  const pm = p.paperMachine || {}
  const lines = (Array.isArray(p.lines) ? p.lines : []).map((l) => ({
    line: cleanTxt(l?.name),
    mat: cleanTxt(l?.furnish),
    freeness: cleanTxt(l?.csf),
    note: cleanTxt(l?.note),
    hi: l?.highlight ? 1 : 0
  }))
  const ratios = (Array.isArray(p.ratios) ? p.ratios : []).map((r) => ({
    layer: cleanTxt(r?.layer),
    spec: cleanTxt(r?.spec),
    formula: cleanTxt(r?.formula),
    conv: cleanTxt(r?.actual)
  }))
  const analysis = (Array.isArray(p.analysis) ? p.analysis : []).map((c) => {
    const items = cleanList(c?.items)
    return {
      t: tm,
      type: c?.type || 'field',
      title: cleanTxt(c?.title),
      items,
      text: items.join('；')
    }
  })

  return {
    id: uid(),
    cat: guessCat(catText) || catText || '试机打样',
    title: cleanTxt(p.title) || `工艺单 ${date}`,
    sub: cleanTxt(p.subtitle),
    date,
    spec: cleanTxt(p.specs),
    tags: cleanTxt(p.certTag),
    lines,
    ratios,
    notes: cleanList(p.notices),
    tabs: cleanList(p.transitionAlerts),
    pm: {
      title: cleanTxt(pm.title),
      speed: cleanTxt(pm.speed),
      cust: (Array.isArray(pm.customerSpecs) ? pm.customerSpecs : []).map((c) => ({
        c: cleanTxt(c?.customer),
        p: cleanTxt(c?.craft),
        i: cleanTxt(c?.indicators),
        r: cleanTxt(c?.keyPoint)
      })),
      layers: (Array.isArray(pm.layerWeights) ? pm.layerWeights : []).map((w) => ({
        s: cleanTxt(w?.spec),
        a: cleanTxt(w?.top),
        b: cleanTxt(w?.mid),
        c: cleanTxt(w?.core),
        d: cleanTxt(w?.bot),
        w: cleanTxt(w?.spray)
      })),
      wet: (Array.isArray(pm.wetEndChem) ? pm.wetEndChem : []).map((x) => ({
        n: cleanTxt(x?.name),
        d: cleanTxt(x?.spec),
        p: cleanTxt(x?.note)
      })),
      grid: (Array.isArray(pm.wireCoating) ? pm.wireCoating : []).map((x) => ({
        k: cleanTxt(x?.item),
        v: cleanTxt(x?.val)
      })),
      notes: cleanList(pm.precautions)
    },
    aiCraft: [],
    productionRecords: [],
    analysis,
    imageData: opt.imageData || '',
    userInput: opt.userInput || '',
    rawAi: p,
    updatedAt: Date.now()
  }
}

/* ---------------- 生产记录：AI → 本工程模型 ---------------- */

/**
 * 单条班次记录清洗（原项目 normRec），输出扁平字段 + 完整 detail
 */
export function prodRecordFromAi(raw, extra) {
  const tm = nowStr()
  const r = raw || {}
  const cs = cleanTxt
  const date = normDateStrict(r.date)
  const shift = normShiftStrict(r.shift || (String(r.label || '').match(/(早|中|夜|白|晚)班?/) || [])[0])
  const p = r.pmSummary || {}
  const l = r.labResults || {}
  const grade = cs(r.grade) || cs(r.categoryHint)
  const join2 = (a, b) => [cs(a), cs(b)].filter(Boolean).join('/')
  const insight = cs(l.shiftInsight)

  const rec = {
    date,
    shift,
    grade,
    speed: cs(p.speed),
    bw: cs(p.basisWt),
    th: cs(p.thickness),
    mo: cs(p.moisture) || cs(l.moisture),
    ps: cs(p.press),
    ad: cs(p.additives),
    dr: cs(p.dryers),
    fd: join2(l.foldCD, l.foldMD),
    bd: cs(l.bond),
    sf: join2(l.stiffCD, l.stiffMD),
    pk: join2(l.pickTop, l.pickBot),
    note: insight || cs(p.note),
    label: cs(r.label) || `${date.slice(5)} ${shift}${grade ? ' (' + grade + ')' : ''}`,
    createdAt: tm,
    userInput: extra || '',
    detail: {
      pmSummary: p,
      pmLayers: Array.isArray(r.pmLayers) ? r.pmLayers : [],
      pulpLog: r.pulpLog || {},
      labResults: l
    }
  }
  rec.insightItems = insight ? cleanList(insight.split(/\n|[；;]/)).filter((x) => x.length > 1) : []
  return rec
}

/* ---------------- 工艺单智能匹配与校验 ---------------- */

// 原项目 smartMatchSheet：按纸种关键词、定量、日期打分
export function smartMatchSheet(rec, sheets) {
  const all = Array.isArray(sheets) ? sheets : []
  if (!all.length) return null
  let best = all[0]
  let bestScore = -1
  const gt = ((rec?.grade || '') + ' ' + (rec?.categoryHint || '')).toLowerCase()
  const gw = gt.match(/\d{3}/g) || []
  all.forEach((s) => {
    let sc = 0
    const st = ((s.cat || '') + ' ' + (s.title || '') + ' ' + (s.spec || '')).toLowerCase()
    ;['白芯', '烟包', '康美', '利乐', '液包', '本色', '纸杯', '重包', '白卡'].forEach((k) => {
      if (gt.includes(k) && st.includes(k)) sc += 10
    })
    gw.forEach((w) => {
      if (st.includes(w)) sc += 8
    })
    if (s.date && rec.date && rec.date >= s.date) sc += 3
    if (sc > bestScore) {
      bestScore = sc
      best = s
    }
  })
  return { sheet: best, score: bestScore }
}

// 原项目 chkMatch：生产日期早于工艺生效日、定量不在工艺范围时给出提醒
export function chkMatch(sheet, rd, rg) {
  if (!sheet) return { ok: 1, msg: '暂无基准' }
  const is = []
  const sd = (sheet.date || '').trim()
  const d = (rd || '').trim()
  const isDate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x)
  if (sd && d && isDate(sd) && isDate(d) && d < sd) is.push(`生产日期(${d})早于工艺生效日(${sd})`)
  const gw = (rg || '').toLowerCase().match(/(\d{3}(?:\.\d+)?)\s*g/g) || []
  if (gw.length && sheet.spec) {
    const sn = (sheet.spec.match(/\d{3}/g) || []).map(Number)
    if (sn.length && !gw.some((x) => sn.some((n) => Math.abs(n - parseFloat(x)) <= 2))) {
      is.push(`定量(${gw.join('/')})不在工艺(${sheet.spec})内`)
    }
  }
  return is.length
    ? { ok: 0, msg: '⚠ 匹配提醒：' + is.join('；') }
    : { ok: 1, msg: `✓ 日期与纸种匹配（生效:${sd || '不限'}｜定量:${sheet.spec || '通用'}）` }
}

/**
 * 把 AI 输出的 craftFields 并进工艺单，并回填到最新生产班次的扁平字段
 * @returns {number} 有效工艺要素条数
 */
export function applyAiCraft(sheet, rows) {
  if (!sheet) return 0
  const cl = (Array.isArray(rows) ? rows : [])
    .map((r) => ({
      item: cleanTxt(r?.item || r?.name),
      value: cleanTxt(r?.value || r?.val),
      note: cleanTxt(r?.note || r?.desc)
    }))
    .filter((r) => r.item || r.value)
  if (!cl.length) return 0

  const map = new Map((sheet.aiCraft || []).filter((r) => r && r.item).map((r) => [r.item, r]))
  cl.forEach((r) => {
    if (r.item) map.set(r.item, { ...r, updatedAt: Date.now() })
  })
  sheet.aiCraft = [...map.values()]

  const rec = (sheet.productionRecords || [])[0]
  if (rec) {
    cl.forEach((r) => {
      const f = fldOf(r.item)
      if (!f || !r.value) return
      if (LAB_FLAT[f]) {
        if (f === 'color') rec.note = rec.note || r.value
        else if (['foldCD', 'foldMD', 'stiffCD', 'stiffMD', 'pickTop', 'pickBot'].includes(f)) {
          const cur = String(rec[LAB_FLAT[f]] || '')
          rec[LAB_FLAT[f]] = cur ? (cur.includes(r.value) ? cur : cur + '/' + r.value) : r.value
        } else rec[LAB_FLAT[f]] = r.value
        return
      }
      const fk = FLAT_MAP[f]
      if (fk) rec[fk] = r.value
    })
  }
  return cl.length
}
