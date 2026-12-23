// 从原 app.js 迁移的纯格式化 / 校验函数（无 DOM 依赖，可原样复用）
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

// 关键项缺失审计（对齐原 deepAudit 的职责，规则可继续细化）
export function deepAudit(sheet) {
  const issues = []
  if (!sheet) return issues
  if (!sheet.date) issues.push('缺少日期')
  if (!sheet.spec) issues.push('缺少适用定量')
  if (!(sheet.lines || []).length) issues.push('缺少制浆原料参数')
  if (!(sheet.pm && sheet.pm.speed)) issues.push('缺少抄纸网速')
  if (!(sheet.notes || []).length) issues.push('缺少注意事项')
  if (!(sheet.tabs || []).length) issues.push('缺少转产红线')
  return issues
}
