// 数据交换层：只做「序列化 / 反序列化 / 下载 / 读取文件」，不包含任何业务数据
// 框架本身不持有业务数据；数据来源恒为外部（本机 IndexedDB、你的云端库、你导入的备份文件）
import { normSheets } from '../utils/normalize'
import { todayStr } from '../utils/format'

const BOM = '\uFEFF'

function download(name, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    URL.revokeObjectURL(url)
    a.remove()
  }, 0)
}

/* ---------------- JSON ---------------- */

export function exportAllJson(sheets) {
  const arr = JSON.parse(JSON.stringify(sheets || []))
  download(`造纸工艺全库_${todayStr()}.json`, JSON.stringify(arr), 'application/json;charset=utf-8')
  return arr.length
}

export function exportOneJson(sheet) {
  if (!sheet) return 0
  const one = JSON.parse(JSON.stringify(sheet))
  const name = String(sheet.title || '工艺单').replace(/[\\/:*?"<>|]/g, '_')
  download(`${name}_${todayStr()}.json`, JSON.stringify(one), 'application/json;charset=utf-8')
  return 1
}

// 兼容三种形态：数组 / {sheets:[...]} / 单个对象
export function parseSheetsJson(text) {
  const raw = JSON.parse(text)
  let arr = []
  if (Array.isArray(raw)) arr = raw
  else if (raw && Array.isArray(raw.sheets)) arr = raw.sheets
  else if (raw && typeof raw === 'object') arr = [raw]
  return normSheets(arr).filter((x) => x && x.id)
}

export function readFileText(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result || ''))
    fr.onerror = () => reject(new Error('读取文件失败'))
    fr.readAsText(file, 'UTF-8')
  })
}

/* ---------------- CSV（Excel 可直接打开，带 BOM 不乱码） ---------------- */

const cell = (v) => {
  const s = v == null ? '' : String(v)
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
const toCsv = (rows) => BOM + rows.map((r) => r.map(cell).join(',')).join('\r\n')

export function exportSheetsCsv(sheets) {
  const rows = [['工艺单编号', '品名', '归类', '定量', '版本日期', '标签', '浆线数', '配比层数', '生产记录数', '注意事项数', '排产禁忌数', '更新时间']]
  for (const s of sheets || []) {
    rows.push([
      s.id, s.title, s.cat, s.spec, s.date, s.tags,
      (s.lines || []).length, (s.ratios || []).length, (s.productionRecords || []).length,
      (s.notes || []).length, (s.tabs || []).length,
      s.updatedAt ? new Date(s.updatedAt).toLocaleString('zh-CN') : ''
    ])
  }
  download(`工艺单清单_${todayStr()}.csv`, toCsv(rows), 'text/csv;charset=utf-8')
  return rows.length - 1
}

export function exportRecordsCsv(sheets) {
  const rows = [[
    '工艺单编号', '品名', '归类', '生产日期', '班次', '纸种', '车速', '定量', '厚度',
    '水分', '涂布', '压光', '压榨', '助剂', '干燥', '网部', '成纸', '断纸', '备注'
  ]]
  for (const s of sheets || []) {
    for (const r of s.productionRecords || []) {
      rows.push([
        s.id, s.title, s.cat,
        r.date, r.shift, r.grade, r.speed, r.bw, r.th, r.mo, r.co, r.ca, r.ps, r.ad, r.dr, r.fd, r.bd, r.sf, r.pk, r.note
      ])
    }
  }
  if (rows.length === 1) return 0
  download(`生产记录明细_${todayStr()}.csv`, toCsv(rows), 'text/csv;charset=utf-8')
  return rows.length - 1
}
