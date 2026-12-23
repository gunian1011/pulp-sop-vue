// 从原 app.js 迁移的纯格式化 / 校验 / 规则引擎函数（无 DOM 依赖）
export const pad2 = (n) => String(n).padStart(2, '0')

export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function nowStr(d = new Date()) {
  return `${todayStr(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

// 统一日期：图片缺年份时按当前年；兼容 2024/3/5、2024.3.5、2024年3月5日
export function normDate(s) {
  const raw = String(s || '').trim()
  if (!raw) return todayStr()
  const m = raw.match(/(\d{4})\D{0,2}(\d{1,2})\D{0,2}(\d{1,2})/)
  const now = new Date()
  if (m) return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`
  const m2 = raw.match(/(\d{1,2})\D{0,2}(\d{1,2})/)
  if (m2) return `${now.getFullYear()}-${pad2(m2[1])}-${pad2(m2[2])}`
  return todayStr()
}

export function normShift(s) {
  const t = String(s || '')
  if (/早|白班|A班/i.test(t)) return '早班'
  if (/中|小夜/i.test(t)) return '中班'
  if (/夜|大夜/i.test(t)) return '夜班'
  return t || '—'
}

export function cleanTxt(s) {
  return String(s == null ? '' : s)
    .replace(/[*#`]/g, '')
    .replace(/^-+\s*/gm, '')
    .trim()
}

export function cleanList(s) {
  if (Array.isArray(s)) return s.map(cleanTxt).filter(Boolean)
  return String(s || '').split(/\n|；|;/).map(cleanTxt).filter(Boolean)
}

export function fldOf(row, keys) {
  for (const k of keys) {
    if (row && row[k] != null && row[k] !== '') return row[k]
  }
  return ''
}

/* ---------------- HTML 安全与数值解析（原版同名工具） ---------------- */

export const esc = (s) =>
  s == null
    ? ''
    : String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')

export const num = (s) => {
  const m = s ? String(s).match(/(\d+(?:\.\d+)?)/) : null
  return m ? parseFloat(m[1]) : null
}

/* ---------------- 配比校验 chkSums ---------------- */

export function chkSums(rs) {
  const er = []
  ;(rs || []).forEach((r) => {
    const m = (r.formula || '').match(/(\d+(?:\.\d+)?)\s*%/g)
    if (m && m.length) {
      const sum = m.reduce((a, x) => a + parseFloat(x), 0)
      if (Math.abs(sum - 100) > 0.01) er.push(`${r.layer}=${sum}%`)
    }
  })
  return er.length
    ? { ok: 0, msg: '⚠ 配比异常:' + er.join(',') }
    : { ok: 1, msg: '✓ 各层配比均为100%' }
}

/* ---------------- 班次与工艺匹配 chkMatch ---------------- */

export function chkMatch(s, rd, rg) {
  if (!s) return { ok: 1, msg: '暂无基准' }
  const is = []
  const sd = (s.date || '').trim()
  const d = (rd || '').trim()
  if (sd && d && /^\d{4}-\d{2}-\d{2}$/.test(sd) && /^\d{4}-\d{2}-\d{2}$/.test(d) && d < sd)
    is.push(`生产日期(${d})早于工艺生效日(${sd})`)
  const gw = (rg || '').toLowerCase().match(/(\d{3}(?:\.\d+)?)\s*g/g) || []
  const spec = s.spec || s.specs || ''
  if (gw.length && spec) {
    const sn = (spec.match(/\d{3}/g) || []).map(Number)
    if (sn.length && !gw.some((x) => sn.some((n) => Math.abs(n - parseFloat(x)) <= 2)))
      is.push(`定量(${gw.join('/')})不在工艺(${spec})内`)
  }
  return is.length
    ? { ok: 0, msg: '⚠ 匹配提醒：' + is.join('；') }
    : { ok: 1, msg: `✓ 日期与纸种匹配（生效:${sd || '不限'}｜定量:${spec || '通用'}）` }
}

/* ---------------- 规则引擎 deepAudit ---------------- */
// 返回 { pulp, chem, predict }：制浆配比与磨浆研判 / 湿部化工与助剂评估 / 动态纸病风险预测
// 规则条目与原版 app.js 逐条对齐（23 条输出分支：21 条实质风险规则 + 2 条默认提示）
export function deepAudit(s) {
  if (!s) return { pulp: [], chem: [], predict: [] }
  const blob = JSON.stringify({ ...s, imageData: '' })
  const recs = s.productionRecords || []
  const latest = recs[0] || null
  const pulp = []
  const chem = []
  const predict = []
  const lm = {}

  ;(s.lines || []).forEach((l) => {
    const v = num(l.csf != null && l.csf !== '' ? l.csf : l.freeness)
    if (v && l.name) lm[l.name.replace(/（.*?）/g, '').trim()] = v
    const ln = l.name || l.line || ''
    const fu = l.furnish || l.mat || ''
    if (ln.includes('阔') && (fu.includes('凯利普') || fu.includes('针')))
      pulp.push(
        `<strong>名实分离预警：</strong>【${esc(ln)}】实投“${esc(fu)}”，必须挂牌防误投纯阔叶致耐折暴跌。`
      )
  })

  ;(s.ratios || []).forEach((r) => {
    if (!r.formula) return
    let tw = 0
    let ws = 0
    r.formula.split('+').forEach((p) => {
      const m = p.match(/(\d+(?:\.\d+)?)\s*%/)
      if (!m) return
      const pc = parseFloat(m[1]) / 100
      for (const [k, v] of Object.entries(lm))
        if (p.includes(k)) {
          ws += pc * v
          tw += pc
          break
        }
    })
    if (tw >= 0.95)
      pulp.push(
        `<strong>加权游离度：</strong>${esc(r.layer)}(${esc(r.spec || '通用')}) 理论 ≈ <strong>${Math.round(ws * 10) / 10} CSF</strong>。`
      )
  })

  if (lm['面混'] && (lm['化针'] || lm['化阔']) && (lm['化针'] || 400) - lm['面混'] >= 45)
    pulp.push(
      `<strong>抄前精磨强控：</strong>面混(${lm['面混']} CSF)比原料降 45+ CSF，确保平整与表强，切忌放粗。`
    )
  if (blob.includes('低液位'))
    pulp.push(`<strong>低液位稳浆：</strong>低液位须稳住打浆浓度(3.8%-4.2%)与盘磨负荷防游离度波动。`)
  if (blob.includes('颜店'))
    pulp.push(
      `<strong>浆批耐折差异：</strong>含颜店化阔（耐折低），高耐折单务必切换金鱼并提前1h/0.5h加化针置换。`
    )

  if (blob.includes('AKD') || blob.includes('松香'))
    chem.push(`<strong>双元施胶提前量：</strong>松香提前4h、AKD提前3h加一半；白水塔水温 ≤45℃ 防 AKD 水解。`)
  if (blob.includes('215') && blob.includes('AKD'))
    chem.push(`<strong>AKD 牌号禁混：</strong>续用 215 康美 AKD、禁止切天成 AKD，防破乳胶黏物堵网。`)
  if (blob.includes('湿强') || blob.includes('PAE'))
    chem.push(
      `<strong>湿强剂(PAE)风险：</strong>含 PAE 损纸极难疏解；切回液包前必须提前2天停湿强、1天改抗水防氯丙醇超标。`
    )
  if (blob.includes('喷淋'))
    chem.push(`<strong>层间喷淋控制：</strong>断纸或换班必手电筒查边部10-15cm喷嘴防堵，配合复合点8-12%湿润度防分层。`)
  if (blob.includes('干强'))
    chem.push(`<strong>干强剂平衡：</strong>过量降松厚增压花风险；紫丹/吉宏/庞度/普乐单必关干强。`)
  if (blob.includes('067') || blob.includes('助留'))
    chem.push(`<strong>助留(067)甩浆管控：</strong>衬浆流速快易甩浆出纤维团，遇此优先停衬浆 067 改低浓稳匀度。`)
  if (blob.includes('硫酸铝') || blob.includes('pH') || blob.includes('PH'))
    chem.push(`<strong>pH 与铝盐沉积：</strong>面底 pH<5.2 易生粘性铝盐/松香沉积断纸，停机必刷洗唇口。`)
  if (blob.includes('滑石粉'))
    chem.push(`<strong>填料加填权衡：</strong>结合偏低或跑高松/咖啡杯时立即降填或停填。`)
  if (!chem.length)
    chem.push(`当前单据未录入湿部化工参数，可在【编辑抄纸】补充以获得化工风险评估。`)

  const lFold = num(latest?.labResults?.foldCD)
  const lBond = num(latest?.labResults?.bond)
  const lPick = num(latest?.labResults?.pickTop)
  const lMoist = num(latest?.pmSummary?.moisture || latest?.labResults?.moisture)
  const lThick = num(latest?.pmSummary?.thickness)

  if (blob.includes('鲜浆') || blob.includes('滑石粉') || blob.includes('掉粉') || (lPick && lPick < 1.8))
    predict.push(
      `🔴 <strong>预测【表面掉粉/掉毛】：</strong>${lPick && lPick < 1.8 ? `实测表强仅${lPick}，` : ''}稳鲜浆CSF上限、提表胶(≥6%)、降前烘防粘缸、查复卷圆刀。`
    )
  if (
    (blob.includes('涂布') && blob.includes('损纸')) ||
    latest?.pulpLog?.refining?.some((r) => (r.line || '').includes('损纸') && num(r.power) < 280)
  )
    predict.push(`🟠 <strong>预测【印刷起泡/表强波动】：</strong>损纸磨浆提至360kW+、前烘压低至350-380℃。`)
  if (blob.includes('270g') || blob.includes('分层') || (lBond && lBond < 155))
    predict.push(`🔴 <strong>预测【底芯分层/结合低】：</strong>加大喷淋查边部喷嘴、降复合前真空留8-12%湿润度。`)
  if (lBond && lBond > 185)
    predict.push(
      `🟡 <strong>【结合虚高浪费】：</strong>实测结合 ${lBond} J/m²${lThick ? `（厚${lThick}）` : ''}，可停干强、放高游离度并微提硬压控厚降本。`
    )
  if (lFold && lFold < 85)
    predict.push(`🔴 <strong>【耐折偏低(${lFold})】：</strong>核查底浆 40:60、避颜店阔叶、防水分过干(<6%)。`)
  if (lMoist && lMoist > 7.8)
    predict.push(`🟠 <strong>【压光压黑预警】：</strong>水分(${lMoist}%)逼近上限，控后烘或降压光线压。`)
  if (blob.includes('本色') || blob.includes('335') || blob.includes('325'))
    predict.push(`🟠 <strong>【高定量压花预警】：</strong>游离度跑上限(480-520 CSF)并降上网浓度防压榨压花。`)
  if (blob.includes('翘') || blob.includes('对角'))
    predict.push(`🟡 <strong>【翘曲/对角翘关注】：</strong>统一着网点 1-2cm，核查正反棒号与背胶张力。`)
  if (!predict.length)
    predict.push(`🟢 当前工艺与实测处于稳态，持续监控水分、游离度与喷淋均匀度。`)

  return { pulp, chem, predict }
}

// 扁平化审计条目（去掉 HTML 标记，供 chips / 岗位分析等纯文本场景使用）
export function auditIssues(sheet) {
  const da = deepAudit(sheet)
  const strip = (t) =>
    String(t)
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  return [...da.pulp, ...da.chem, ...da.predict].map(strip).filter(Boolean)
}

// 规则引擎覆盖度自查：返回 { total, pulp, chem, predict }
export function auditRuleCount(sheet) {
  const da = deepAudit(sheet)
  return { total: da.pulp.length + da.chem.length + da.predict.length, pulp: da.pulp.length, chem: da.chem.length, predict: da.predict.length }
}

/* ---------------- 生产班次分析卡片（prodAnalysisCards） ---------------- */

export function prodAnalysisCards(s) {
  if (!s) return []
  return (s.productionRecords || [])
    .filter((r) => r && r.labResults && r.labResults.shiftInsight)
    .map((r) => ({
      type: 'prod-cmp',
      title: `🏭 ${r.date || ''} ${r.shift || ''} 班次分析结论`,
      createdAt: r.date || '',
      items: cleanList(String(r.labResults.shiftInsight).split(/\n|[；;]/))
    }))
}

/* ---------------- AI 识别工艺要素（aiCraft） ---------------- */

export const FLD_KEYS = {
  speed: ['网速', '车速', 'speed'],
  coat: ['涂布', 'coating'],
  calender: ['压光', 'calender'],
  press: ['压榨', 'press'],
  moisture: ['水分', 'moisture'],
  basisWt: ['定量', '克重', 'basis'],
  thickness: ['厚度', 'thickness'],
  dryers: ['烘缸', '干燥', 'dryer'],
  additives: ['助剂', '化学品', 'additive'],
  rod: ['施胶', '棒', 'size', 'rod'],
  plyConc: ['浓度', '浆浓', 'concentration'],
  foldCD: ['耐折', 'fold'],
  bond: ['结合', 'bond'],
  stiffCD: ['挺度', 'stiff'],
  stiffMD: ['挺度', 'stiff'],
  pickTop: ['表强', '正面', 'pick'],
  pickBot: ['反面', '底面', 'pick'],
  color: ['色相', '颜色', 'color']
}

export function aiCraftHtml(s) {
  const rows = (s && s.aiCraft) || []
  if (!rows.length) return ''
  const body = rows
    .map(
      (r) =>
        `<tr><td class="cc"><strong>${esc(r.item || r.name || '')}</strong></td><td class="mn">${esc(r.value || r.val || '')}</td><td style="font-size:calc(var(--fs)*.9);color:var(--mu)">${esc(r.note || r.basis || '')}</td></tr>`
    )
    .join('')
  return `<div class="st prt"><span>AI 识别工艺要素</span></div><div class="tw"><table class="prt"><thead><tr><th>项目</th><th>识别值</th><th>说明与依据</th></tr></thead><tbody>${body}</tbody></table></div>`
}
