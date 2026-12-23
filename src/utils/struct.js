// AI 结构化输出解析：把返回文本强制整理成"结构化字段"，避免整段堆砌
// 与 单文件版 parseStruct / aiStructHtml 逐行对齐，去掉 DOM 依赖
import { cleanTxt, cleanList, esc } from './format'

function strip(t) {
  return String(t || '')
    .replace(/^\uFEFF/, '')
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim()
}

const SECTION_TYPES = ['engine', 'linkage', 'control', 'risk', 'field', 'prod-cmp']

export function parseStruct(txt) {
  const raw = strip(txt)
  let o = null
  const m = raw.match(/\{[\s\S]*\}/)
  if (m) {
    try {
      o = JSON.parse(m[0])
    } catch {
      o = null
    }
  }

  const rows = (a) =>
    (Array.isArray(a) ? a : [])
      .map((r) => ({
        item: cleanTxt(r && (r.item || r.name || r.key)),
        value: cleanTxt(r && (r.value || r.val || r.内容)),
        note: cleanTxt(r && (r.note || r.desc || r.说明))
      }))
      .filter((r) => r.item || r.value)

  if (o && (Array.isArray(o.sections) || Array.isArray(o.craft) || Array.isArray(o.production) || o.conclusion)) {
    return {
      title: cleanTxt(o.title || ''),
      description: cleanTxt(o.description || o.conclusion || o.summary || ''),
      conclusion: cleanTxt(o.conclusion || o.summary || ''),
      sections: (Array.isArray(o.sections) ? o.sections : [])
        .map((s) => ({
          type: SECTION_TYPES.includes(s && s.type) ? s.type : 'field',
          title: cleanTxt(s && s.title) || '分析',
          items: cleanList(s && s.items)
        }))
        .filter((s) => s.items.length || s.title),
      craft: rows(o.craft),
      production: rows(o.production),
      raw: cleanTxt(raw)
    }
  }

  const lines = cleanTxt(raw).split('\n').map((x) => x.trim()).filter(Boolean)
  return {
    title: '',
    description: lines[0] || '',
    conclusion: lines[0] || '',
    sections: lines.length ? [{ type: 'field', title: 'AI 建议（按条排列）', items: lines }] : [],
    craft: [],
    production: [],
    raw: cleanTxt(raw)
  }
}

// 视图层用 v-html 渲染；所有内容已 esc 转义
export function aiStructHtml(st) {
  if (!st) return ''
  const secs = (st.sections || [])
    .map(
      (s) =>
        `<div class="ai-sec ${esc(s.type || 'field')}"><div class="ai-sec-t">${esc(s.title)}</div>${
          s.items && s.items.length ? `<ul class="ai-ul">${s.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''
        }</div>`
    )
    .join('')

  const tbl = (list, cls, tip) =>
    list && list.length
      ? `<div class="ai-sec-t" style="margin-top:8px;border-radius:6px 6px 0 0;border:1px solid #e2e8f0;border-bottom:none">${tip}</div><table class="ai-fld ${cls}"><thead><tr><th>项目</th><th>内容</th><th>说明</th></tr></thead><tbody>${list
          .map(
            (r) =>
              `<tr><td class="k">${esc(r.item || '—')}</td><td class="v">${esc(r.value || '—')}</td><td class="n">${esc(
                r.note || '—'
              )}</td></tr>`
          )
          .join('')}</tbody></table>`
      : ''

  return `${st.conclusion ? `<div class="ai-concl">${esc(st.conclusion)}</div>` : ''}${secs}${tbl(
    st.craft,
    'craft',
    '⚙️ 工艺参数（逐项填入生产页）'
  )}${tbl(st.production, 'prod', '🏭 生产数据（逐项填入生产页）')}`
}
