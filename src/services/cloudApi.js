// 云同步底层：GitHub 私有 Gist + 自定义 REST JSON 接口
// 对齐原项目 app.js 的 mkGist / pushCl / pullCl 三个 fetch 分支，去掉 DOM 依赖，统一抛错语义
const GH = 'https://api.github.com'
export const REMOTE_FILE = 'paper_mill_sop_db.json'

function httpErr(status) {
  if (status === 401) return new Error('Token 无效或缺少 gist 权限')
  if (status === 403) return new Error('权限不足或触发频率限制（403）')
  if (status === 404) return new Error('Gist 不存在，或 Token 无权访问该 Gist')
  if (status === 422) return new Error('请求被拒绝（422），检查 Token 是否有 gist 权限')
  return new Error('HTTP ' + status)
}

async function readJSON(r) {
  const text = await r.text()
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// ---------- GitHub Gist ----------
export async function gistCreate(token, bundle) {
  if (!token) throw new Error('请填写 GitHub Token')
  const r = await fetch(GH + '/gists', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      description: '造纸工艺云台账库',
      public: false,
      files: { [REMOTE_FILE]: { content: JSON.stringify(bundle) } }
    })
  })
  if (!r.ok) throw httpErr(r.status)
  const res = await readJSON(r)
  if (!res || !res.id) throw new Error('建库失败：返回中缺少 Gist ID')
  return res.id
}

export async function gistPush(token, gistId, bundle) {
  if (!token || !gistId) throw new Error('请先填写 Token 与 Gist ID')
  const r = await fetch(GH + '/gists/' + gistId, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ files: { [REMOTE_FILE]: { content: JSON.stringify(bundle) } } })
  })
  if (!r.ok) throw httpErr(r.status)
  return true
}

// 列出账号下可作为云库的 Gist（含台账数据文件的私有 Gist）
export async function gistList(token) {
  if (!token) throw new Error('请填写 GitHub Token')
  const r = await fetch(GH + '/gists?per_page=100&t=' + Date.now(), {
    headers: { Authorization: 'Bearer ' + token }
  })
  if (!r.ok) throw httpErr(r.status)
  const list = await readJSON(r)
  if (!Array.isArray(list)) return []
  return list
    .filter((g) => g && g.files && (g.files[REMOTE_FILE] || Object.keys(g.files).length === 1))
    .map((g) => {
      const f = g.files[REMOTE_FILE] || Object.values(g.files)[0] || {}
      return {
        id: g.id,
        description: g.description || '（无描述）',
        updatedAt: g.updated_at || '',
        size: f.size || 0,
        filename: f.filename || ''
      }
    })
}

export async function gistPull(token, gistId) {
  if (!token || !gistId) throw new Error('请先填写 Token 与 Gist ID')
  const r = await fetch(GH + '/gists/' + gistId + '?t=' + Date.now(), {
    headers: { Authorization: 'Bearer ' + token }
  })
  if (!r.ok) throw httpErr(r.status)
  const g = await readJSON(r)
  const files = (g && g.files) || {}
  const f = files[REMOTE_FILE] || Object.values(files)[0]
  if (!f) throw new Error('云端无数据文件')
  let raw = f.content
  if (f.truncated && f.raw_url) {
    const rr = await fetch(f.raw_url, { headers: { Authorization: 'Bearer ' + token } })
    if (!rr.ok) throw httpErr(rr.status)
    raw = await rr.text()
  }
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error('云端内容不是合法 JSON')
  }
}

// ---------- 自定义 REST JSON 接口 ----------
export async function customPush(url, key, bundle) {
  if (!url) throw new Error('请填写接口地址')
  const hd = { 'Content-Type': 'application/json' }
  if (key) hd.Authorization = 'Bearer ' + key
  let r
  try {
    r = await fetch(url, { method: 'PUT', headers: hd, body: JSON.stringify(bundle) })
  } catch (e) {
    throw new Error('网络或跨域失败：' + e.message)
  }
  if (!r.ok) throw httpErr(r.status)
  return true
}

export async function customPull(url, key) {
  if (!url) throw new Error('请填写接口地址')
  const hd = {}
  if (key) hd.Authorization = 'Bearer ' + key
  let r
  try {
    r = await fetch(url, { headers: hd })
  } catch (e) {
    throw new Error('网络或跨域失败：' + e.message)
  }
  if (!r.ok) throw httpErr(r.status)
  const text = await r.text()
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('接口返回不是合法 JSON')
  }
}
