import { defineStore } from 'pinia'
import * as api from '../services/cloudApi'
import * as idb from '../services/idb'
import { useSettingsStore } from './settings'
import { useDbStore } from './db'
import { normSheets } from '../utils/normalize'

// 与原项目 mkBundle 保持同构的同步数据包键位
const LS = {
  plugins: 'sop_plugins',
  wetChem: 'sop_wet_chem_data',
  defects: 'sop_dfs',
  chat: 'sop_chat_sessions'
}
const K_LS = 'cl_ls'

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}
function writeLS(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val))
  } catch {
    /* 配额溢出忽略 */
  }
}
function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
function sortSheets(list) {
  return list.sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || 0) - (a.updatedAt || 0)
  )
}

export const useCloudStore = defineStore('cloud', {
  state: () => ({
    busy: false,
    stage: '',
    status: 'idle', // idle | ok | err
    lastSync: localStorage.getItem(K_LS) || '',
    logs: [],
    pulling: false
  }),
  getters: {
    cfg: () => useSettingsStore().cloud,
    ready() {
      const c = this.cfg
      return c.mode === 'custom' ? !!c.url : !!(c.token && c.gistId)
    }
  },
  actions: {
    log(msg) {
      this.logs.unshift(`[${stamp()}] ${msg}`)
      if (this.logs.length > 30) this.logs.length = 30
    },
    setStage(s) {
      this.stage = s
    },
    markSync(word, n) {
      this.lastSync = `${word} ${stamp()}（${n} 份）`
      localStorage.setItem(K_LS, this.lastSync)
    },

    // 组装数据包：工艺单取自 IndexedDB，其余附属数据取自 localStorage
    async mkBundle() {
      const sheets = await idb.getAll()
      return {
        __bundle: 2,
        app: 'pulp-sop-vue',
        version: '1.1.0',
        exportedAt: Date.now(),
        sheets,
        plugins: readLS(LS.plugins, []),
        wetChem: readLS(LS.wetChem, null),
        defects: readLS(LS.defects, null),
        chatSessions: readLS(LS.chat, null)
      }
    },

    // 数据包体积过大时（多为工艺单内嵌原图）先提示，避免上传被服务端拒绝后无从排查
    checkSize(bundle) {
      const size = JSON.stringify(bundle).length
      if (size > 8_000_000) throw new Error(`数据包过大（${(size / 1048576).toFixed(1)} MB），请先清理工艺单原图再同步`)
      if (size > 900_000) this.log(`提示：数据包 ${(size / 1024).toFixed(0)} KB，接近 Gist 单文件读取上限，原图较多时建议精简`)
      return size
    },

    // 一键新建云端库（仅 Gist 模式）
    async mkGist() {
      const settings = useSettingsStore()
      if (!settings.cloud.token) throw new Error('请先填写 GitHub Token')
      this.busy = true
      this.stage = '正在新建私有 Gist…'
      try {
        const bundle = await this.mkBundle()
        this.checkSize(bundle)
        const id = await api.gistCreate(settings.cloud.token, bundle)
        settings.saveCloud({ gistId: id, auto: true })
        this.markSync('建库', bundle.sheets.length)
        this.status = 'ok'
        this.log(`新建云端库成功：Gist ${id}`)
        return id
      } catch (e) {
        this.status = 'err'
        this.log('新建失败：' + e.message)
        throw e
      } finally {
        this.busy = false
        this.stage = ''
      }
    },

    // 扫描账号下已有的云库，方便沿用旧台账（如单文件版建过的 Gist）
    async scan(token) {
      const tk = token || useSettingsStore().cloud.token
      if (!tk) throw new Error('请先填写 GitHub Token')
      this.busy = true
      this.setStage('正在扫描账号下的云库…')
      try {
        const list = await api.gistList(tk)
        this.log(`扫描到 ${list.length} 个可用云库`)
        return list
      } catch (e) {
        this.log('扫描失败：' + e.message)
        throw e
      } finally {
        this.busy = false
        this.setStage('')
      }
    },

    async push(silent = false) {
      const settings = useSettingsStore()
      const c = settings.cloud
      if (!this.ready) return false
      if (this.busy) return false
      this.busy = true
      this.setStage(silent ? '自动上传中…' : '正在上传到云端…')
      try {
        const bundle = await this.mkBundle()
        this.checkSize(bundle)
        if (c.mode === 'gist') await api.gistPush(c.token, c.gistId, bundle)
        else await api.customPush(c.url, c.key, bundle)
        this.markSync('上传', bundle.sheets.length)
        this.status = 'ok'
        this.log(`上传成功：${bundle.sheets.length} 份工艺单`)
        return true
      } catch (e) {
        this.status = 'err'
        this.log('上传失败：' + e.message)
        if (!silent) throw e
        return false
      } finally {
        this.busy = false
        this.setStage('')
      }
    },

    async pull(silent = false) {
      const settings = useSettingsStore()
      const db = useDbStore()
      const c = settings.cloud
      if (!this.ready) return false
      if (this.busy) return false
      this.busy = true
      this.pulling = true
      this.setStage(silent ? '自动拉取中…' : '正在拉取云端数据…')
      try {
        const data = c.mode === 'gist'
          ? await api.gistPull(c.token, c.gistId)
          : await api.customPull(c.url, c.key)
        const sheets = Array.isArray(data) ? data : (data && data.sheets) || []
        if (!Array.isArray(sheets) || !sheets.length) throw new Error('云端没有可用工艺单')

        // 云端为单文件版结构时做字段兼容映射，原字段保留以便回传
        const list = normSheets(sheets).filter((x) => x && x.id)

        // 逐条落库，保留本机已有 id 的覆盖语义
        for (const rec of list) await idb.put(rec)
        // 附属数据回写
        if (data.plugins) writeLS(LS.plugins, data.plugins)
        if (data.wetChem) writeLS(LS.wetChem, data.wetChem)
        if (data.defects) writeLS(LS.defects, data.defects)
        if (data.chatSessions) writeLS(LS.chat, data.chatSessions)

        const merged = await idb.getAll()
        db.sheets = sortSheets(normSheets(merged))
        if (!db.sheets.some((x) => x.id === db.activeId)) db.activeId = db.sheets[0]?.id || null

        this.markSync('拉取', db.sheets.length)
        this.status = 'ok'
        this.log(`拉取成功：${db.sheets.length} 份工艺单已合并到本机`)
        return true
      } catch (e) {
        this.status = 'err'
        this.log('拉取失败：' + e.message)
        if (!silent) throw e
        return false
      } finally {
        this.busy = false
        this.pulling = false
        this._pullAt = Date.now()
        this.setStage('')
      }
    },

    // 数据变更后延迟上传，避免连续编辑触发多次请求
    schedulePush() {
      const settings = useSettingsStore()
      if (!settings.cloud.auto || !this.ready || this.pulling) return
      // 本机库为空时绝不上传：防止清空本机库后自动把云端数据一起清掉
      if (!useDbStore().sheets.length) {
        this.log('本机库为空，已跳过自动上传（云端数据未受影响）')
        return
      }
      // 刚拉取完的 3 秒内不回传，避免拉取结果被立刻覆盖上传
      if (this._pullAt && Date.now() - this._pullAt < 3000) return
      clearTimeout(this._t)
      this._t = setTimeout(() => {
        if (!this.busy && !this.pulling) this.push(true)
      }, 1200)
    }
  }
})
