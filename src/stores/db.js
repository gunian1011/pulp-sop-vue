import { defineStore } from 'pinia'
import * as idb from '../services/idb'
import { todayStr, normDate } from '../utils/format'
import { normSheet, normSheets } from '../utils/normalize'

export const CATS = [
  '白芯烟包', '康美包', '利乐包', '液包原纸', '本色纸杯', '纸杯原纸', '重包白卡',
  '社会白卡', '灰底白板', '牛皮卡纸', '淋膜原纸', '文化用纸', '试机打样', '质量整改'
]

const uid = () => 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

export const useDbStore = defineStore('db', {
  state: () => ({
    sheets: [],
    activeId: null,
    ready: false,
    keyword: '',
    catFilter: '全部',
    quickFilter: 'all'
  }),
  getters: {
    active: (s) => s.sheets.find((x) => x.id === s.activeId) || null,
    // 侧栏分类药丸：原版 CATS ∪ 实际数据分类（空分类标灰 em）
    catList: (s) => {
      const used = new Set(s.sheets.map((x) => x.cat || '未分类'))
      return {
        list: ['全部', ...new Set([...used, ...CATS])],
        used
      }
    },
    // 与原版 rSb 的筛选链一致：分类 → 快捷筛选(prod/hl/pm/pl) → 全文 JSON 检索（排除原图）
    filtered: (s) => {
      const kw = s.keyword.trim().toLowerCase()
      return s.sheets.filter((sh) => {
        if (s.catFilter !== '全部' && (sh.cat || '未分类') !== s.catFilter) return false
        const hp = (sh.lines || []).length > 0 || (sh.ratios || []).length > 0
        const hm = !!(sh.paperMachine && sh.paperMachine.enabled)
        if (s.quickFilter === 'prod' && !(sh.productionRecords || []).length) return false
        if (s.quickFilter === 'hl') {
          const hl =
            (sh.lines || []).some((l) => l.highlight || l.hi) ||
            typeof sh.highlightNoticeIndex === 'number' ||
            String(sh.tags || '').includes('重点')
          if (!hl) return false
        }
        if (s.quickFilter === 'pm' && !(hm && !hp)) return false
        if (s.quickFilter === 'pl' && !(hp && !hm)) return false
        if (!kw) return true
        const plain = JSON.parse(JSON.stringify({ ...sh, imageData: '' }))
        return JSON.stringify(plain).toLowerCase().includes(kw)
      })
    }
  },
  actions: {
    async init() {
      if (this.ready) return
      // 纯框架：不写入任何内置/演示业务数据。库为空即空，等云端拉取或用户导入。
      const list = normSheets(await idb.getAll())
      this.sheets = list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || 0) - (a.updatedAt || 0))
      this.activeId = this.sheets[0]?.id || null
      this.ready = true
    },
    async save(sheet) {
      // 剥掉 Vue 响应式代理，否则 IndexedDB 结构化克隆会失败
      const rec = JSON.parse(
        JSON.stringify({ ...normSheet(sheet), date: normDate(sheet.date), updatedAt: Date.now() })
      )
      await idb.put(rec)
      const i = this.sheets.findIndex((x) => x.id === rec.id)
      if (i >= 0) this.sheets.splice(i, 1, rec)
      else this.sheets.unshift(rec)
      this.activeId = rec.id
      return rec
    },
    async remove(id) {
      await idb.del(id)
      this.sheets = this.sheets.filter((x) => x.id !== id)
      if (this.activeId === id) this.activeId = this.sheets[0]?.id || null
    },
    // 外部数据导入：框架自身不含任何业务数据，数据一律从文件/云端进入
    async importSheets(list, mode = 'merge') {
      const arr = normSheets(list).filter((x) => x && x.id)
      if (!arr.length) return 0
      if (mode === 'replace') {
        await idb.clear()
        this.sheets = []
      }
      const map = new Map(this.sheets.map((x) => [x.id, x]))
      for (const raw of arr) {
        // 剥掉 Vue 响应式代理，否则 IndexedDB 无法结构化克隆
        const rec = JSON.parse(JSON.stringify({ ...raw, updatedAt: raw.updatedAt || Date.now() }))
        await idb.put(rec)
        map.set(rec.id, rec)
      }
      this.sheets = [...map.values()].sort(
        (a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || 0) - (a.updatedAt || 0)
      )
      this.activeId = this.sheets[0]?.id || null
      return arr.length
    },
    async clearAll() {
      await idb.clear()
      this.sheets = []
      this.activeId = null
    },
    select(id) {
      this.activeId = id
    },
    createBlank() {
      // 纯框架：不含任何示例 / 演示业务数据，字段结构与单文件版 V14 一致
      return {
        id: uid(), cat: '试机打样', title: '新建工艺单', sub: '', date: todayStr(), spec: '', tags: '', docNo: '',
        lines: [], ratios: [], notes: [], notices: [], tabs: [], transitionAlerts: [], highlightNoticeIndex: null,
        pm: {
          enabled: false, title: '', speed: '',
          customerSpecs: [], layerWeights: [], wetEndChem: [], wireCoating: [], precautions: [],
          cust: [], layers: [], wet: [], grid: [], notes: []
        },
        productionRecords: [], analysis: [], aiCraft: [], imageData: '', updatedAt: Date.now()
      }
    },
    // 新增班次：新班次插到首位（视图与规则引擎均以 productionRecords[0] 为最新班次）
    addProduction(rec) {
      const sheet = this.active
      if (!sheet) return
      sheet.productionRecords = [rec, ...(sheet.productionRecords || [])]
      return this.save(sheet)
    },
    // 覆盖编辑指定序号的班次
    updateProduction(index, rec) {
      const sheet = this.active
      if (!sheet) return
      const list = [...(sheet.productionRecords || [])]
      if (index == null || index < 0 || index >= list.length) return
      list.splice(index, 1, rec)
      sheet.productionRecords = list
      return this.save(sheet)
    },
    // 删除指定序号的班次
    removeProduction(index) {
      const sheet = this.active
      if (!sheet) return
      const list = [...(sheet.productionRecords || [])]
      if (index == null || index < 0 || index >= list.length) return
      list.splice(index, 1)
      sheet.productionRecords = list
      return this.save(sheet)
    }
  }
})
