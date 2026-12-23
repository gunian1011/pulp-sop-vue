import { defineStore } from 'pinia'
import * as idb from '../services/idb'
import { esc, nowStr } from '../utils/format'

// 插件运行时：插件存 localStorage['sop_plgs']，元素 { id, name, code, on, desc, createdAt }
export const PLUGIN_LS_KEY = 'sop_plgs'
const LEGACY_LS_KEY = 'sop_plugins' // 第一批 CloudSync 曾用键，读取时做一次性迁移

function readRaw() {
  try {
    const arr = JSON.parse(localStorage.getItem(PLUGIN_LS_KEY) || '[]')
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function writeRaw(list) {
  try {
    localStorage.setItem(PLUGIN_LS_KEY, JSON.stringify(list || []))
  } catch {
    /* 忽略配额异常 */
  }
}

function normPlugin(p) {
  return {
    id: String((p && p.id) || 'plg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
    name: String((p && p.name) || '').trim(),
    code: String((p && p.code) || ''),
    on: !(p && p.on === false),
    desc: String((p && p.desc) || '').trim(),
    createdAt: (p && p.createdAt) || nowStr()
  }
}

export const usePluginStore = defineStore('plugin', {
  state: () => ({
    list: [],
    logs: [], // 运行日志（最多保留 200 条）
    loaded: false,
    running: false,
    runs: 0
  }),
  getters: {
    enabled: (s) => s.list.filter((p) => p.on !== false),
    count: (s) => s.list.length
  },
  actions: {
    load() {
      let list = readRaw()
      // 兼容第一批使用的旧键
      if (!list.length) {
        try {
          const old = JSON.parse(localStorage.getItem(LEGACY_LS_KEY) || '[]')
          if (Array.isArray(old) && old.length) {
            list = old
            writeRaw(list.map(normPlugin))
          }
        } catch {
          /* 忽略旧数据解析失败 */
        }
      }
      this.list = list.map(normPlugin)
      this.loaded = true
    },
    init() {
      if (!this.loaded) this.load()
    },
    save() {
      writeRaw(this.list.map((p) => ({ ...p })))
    },
    // 安装：支持单条对象或数组，字段校验只要求 name + code（与原版 addPlgTxt 一致）
    install(input) {
      const raw = typeof input === 'string' ? JSON.parse(input) : input
      const arr = Array.isArray(raw) ? raw : [raw]
      const okList = []
      const bad = []
      arr.forEach((item) => {
        if (!item || typeof item !== 'object') return bad.push('非对象条目')
        const name = String(item.name || '').trim()
        const code = String(item.code || '')
        if (!name || !code) return bad.push(`缺少 name/code：${name || '未命名'}`)
        okList.push(normPlugin(item))
      })
      if (!okList.length) return { ok: false, msg: bad[0] || '没有可用插件' }
      // 同 id 或同名视为更新覆盖：避免重复安装同名插件后堆叠执行
      const map = new Map(this.list.map((p) => [p.id, p]))
      const byName = new Map(this.list.map((p) => [p.name, p]))
      let added = 0
      let updated = 0
      okList.forEach((p) => {
        const hit = map.get(p.id) || byName.get(p.name)
        if (hit) {
          updated++
          map.set(hit.id, { ...hit, ...p, id: hit.id, name: hit.name || p.name, createdAt: hit.createdAt, on: true })
        } else {
          added++
          map.set(p.id, { ...p, on: true })
        }
      })
      this.list = [...map.values()]
      this.save()
      return { ok: true, added, updated, skipped: bad.length, names: okList.map((p) => p.name) }
    },
    toggle(id) {
      this.list = this.list.map((p) => (p.id === id ? { ...p, on: p.on === false } : p))
      this.save()
    },
    remove(id) {
      this.list = this.list.filter((p) => p.id !== id)
      this.save()
    },
    pushLog(name, ok, msg) {
      this.logs = [{ at: nowStr(), name, ok, msg: String(msg || '') }, ...this.logs].slice(0, 200)
    },
    clearLogs() {
      this.logs = []
    },
    // 运行时 API：与原版 runAllPlgs 注入的 API 同名同义，另补 sheets/active 快照与 ui 提示
    buildAPI(db, ui) {
      const refresh = () => {
        // 库为响应式数组，重新赋引用即触发侧栏与视图重算（等价原版 rSb/rWs 的刷新）
        db.sheets = [...db.sheets]
      }
      return {
        $: (sel) => document.querySelector(sel),
        all: () => db.sheets,
        act: () => db.active,
        sheets: db.sheets,
        active: db.active,
        dbPut: async (sheet) => (sheet ? db.save(sheet) : null),
        dbAll: async () => await idb.getAll(),
        rSb: refresh,
        rWs: refresh,
        cls: (sel) => {
          document.querySelectorAll(sel).forEach((el) => el.classList.add('hidden'))
        },
        esc,
        say: (t) => {
          try {
            ui && ui.say && ui.say(t)
          } catch {
            /* 提示失败不影响插件 */
          }
        }
      }
    },
    // 执行全部启用插件：单个插件异常隔离，不影响其他插件
    async runAll(db, ui) {
      if (!this.loaded) this.load()
      if (this.running) return
      // 空库 / 无插件时不执行任何逻辑
      if (!this.list.length || !db || !db.ready) return
      const targets = this.enabled
      if (!targets.length) return

      this.running = true
      this.runs += 1
      const logs = []
      for (const p of targets) {
        try {
          const API = this.buildAPI(db, ui)
          // eslint-disable-next-line no-new-func
          const fn = new Function('API', p.code)
          const ret = fn(API)
          if (ret && typeof ret.then === 'function') await ret
          logs.push({ at: nowStr(), name: p.name, ok: true, msg: '执行成功' })
        } catch (e) {
          logs.push({ at: nowStr(), name: p.name, ok: false, msg: (e && e.message) || String(e) })
          try {
            console.error('[插件错误] ' + p.name, e)
          } catch {
            /* 忽略 */
          }
        }
      }
      this.logs = [...logs, ...this.logs].slice(0, 200)
      this.running = false
    }
  }
})