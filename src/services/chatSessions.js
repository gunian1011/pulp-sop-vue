// 对话会话持久化（纯框架：只存会话结构与问答记录，不含任何内置业务数据）
// 对齐单文件版 getChats / svChats / ensureChat / newChatSess / selChatSess / delChatSess
const K_SESS = 'sop_chat_sessions'
const K_CUR = 'sop_cur_chat'

export function getChats() {
  try {
    const arr = JSON.parse(localStorage.getItem(K_SESS) || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export function svChats(list) {
  localStorage.setItem(K_SESS, JSON.stringify(list))
}

export function getCurId() {
  return localStorage.getItem(K_CUR) || ''
}

export function setCurId(id) {
  localStorage.setItem(K_CUR, id)
}

export function ensureChats() {
  let list = getChats()
  if (!list.length) {
    const id = 'ch-' + Date.now()
    list = [{ id, title: '默认工艺咨询', updatedAt: Date.now(), msgs: [] }]
    svChats(list)
    setCurId(id)
  }
  let cur = getCurId()
  if (!list.some((x) => x.id === cur)) {
    cur = list[0].id
    setCurId(cur)
  }
  return list
}

export function newChat() {
  const list = getChats()
  const id = 'ch-' + Date.now()
  const t = new Date()
  const hhmm = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`
  list.unshift({ id, title: `新对话 ${hhmm}`, updatedAt: Date.now(), msgs: [] })
  svChats(list)
  setCurId(id)
  return list
}

export function delChat(id) {
  let list = getChats()
  if (list.length <= 1) return { ok: false, list, msg: '至少保留一个对话窗口' }
  list = list.filter((x) => x.id !== id)
  svChats(list)
  setCurId(list[0].id)
  return { ok: true, list }
}
