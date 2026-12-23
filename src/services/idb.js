// 原生 IndexedDB 轻封装：替代原项目 rWs/initDB 里的手写 Promise 事务代码
const DB_NAME = 'pulp_sop_vue'
const DB_VERSION = 1
const STORE = 'sheets'

let dbPromise = null

function open() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (e) => {
      const db = e.target.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' })
    }
    req.onsuccess = (e) => resolve(e.target.result)
    req.onerror = (e) => reject(e.target.error)
  })
  return dbPromise
}

async function withStore(mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const store = tx.objectStore(STORE)
    let result
    const req = fn(store)
    if (req) {
      req.onsuccess = () => { result = req.result }
      req.onerror = (e) => reject(e.target.error)
    }
    tx.oncomplete = () => resolve(result)
    tx.onerror = (e) => reject(e.target.error)
  })
}

export const getAll = () => withStore('readonly', (s) => s.getAll())
export const put = (rec) => withStore('readwrite', (s) => s.put(rec))
export const del = (id) => withStore('readwrite', (s) => s.delete(id))
export const clear = () => withStore('readwrite', (s) => s.clear())
