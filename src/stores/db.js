import { defineStore } from 'pinia'
import * as idb from '../services/idb'
import { todayStr, normDate } from '../utils/format'
import { normSheet, normSheets } from '../utils/normalize'
import { useSettingsStore } from './settings'

export const CATS = [
  '白芯烟包', '康美包', '利乐包', '液包原纸', '本色纸杯', '纸杯原纸', '重包白卡',
  '社会白卡', '灰底白板', '牛皮卡纸', '淋膜原纸', '文化用纸', '试机打样', '质量整改'
]

const uid = () => 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

function demoSheets() {
  return [
    {
      id: uid(),
      cat: '液包原纸',
      title: '液包原纸 240g 复合卡',
      sub: '面芯底三层 · 液包专用',
      date: todayStr(),
      spec: '240g/m²',
      tags: '重点,液包',
      lines: [
        { line: '面层浆线', mat: '漂白硫酸盐针叶浆', freeness: '32°SR', note: '游离度上限控制', hi: 1 },
        { line: '芯层浆线', mat: '漂白硫酸盐阔叶浆', freeness: '36°SR', note: '—', hi: 0 }
      ],
      ratios: [
        { layer: '面层', spec: '80g', formula: '针叶 100%', conv: '80' },
        { layer: '芯层', spec: '120g', formula: '阔叶 100%', conv: '120' }
      ],
      notes: ['湿强剂提前 2 天停用，防止氯丙醇超标', '压榨线压按 90kN/m 起步，视脱水情况微调'],
      tabs: ['严禁混入康美 PAE/AKD/OBA 损纸'],
      pm: {
        title: '液包原纸 240g 抄纸标准',
        speed: '760 m/min',
        cust: [{ c: '客户A', p: '液包复合', i: '耐折 ≥ 60 次', r: '≥ 55' }],
        layers: [{ s: '240g', a: '80', b: '0', c: '120', d: '40', w: '1.5%' }],
        wet: [{ n: '湿强剂 PAE', d: '5.0 kg/t', p: '提前停用切换' }],
        grid: [{ k: '网部真空', v: '-45 kPa' }],
        notes: ['开机首卷必须做耐折与边渗验证']
      },
      productionRecords: [
        {
          date: todayStr(), shift: '早班', grade: '液包 240g', speed: '758', bw: '240', th: '318',
          mo: '6.2', co: '双面', ca: '软压光', ps: '90', ad: '1.5%', dr: '0.35MPa',
          fd: '62/58', bd: '良好', sf: '3.2/2.8', pk: '12/11', note: '运行平稳，无断纸'
        }
      ],
      analysis: [
        { t: todayStr(), text: '耐折余量偏小，建议提高面层针叶配比至 45% 并复核压榨线压。' }
      ],
      imageData: '',
      updatedAt: Date.now()
    },
    {
      id: uid(),
      cat: '本色纸杯',
      title: '本色纸杯原纸 210g',
      sub: '双面本色 · 食品级',
      date: todayStr(),
      spec: '210g/m²',
      tags: '常规',
      lines: [{ line: '本色浆线', mat: '未漂硫酸盐浆', freeness: '30°SR', note: '控制尘埃度', hi: 0 }],
      ratios: [{ layer: '单层', spec: '210g', formula: '本色浆 100%', conv: '210' }],
      notes: ['控制白水循环氯离子', '边渗蒸馏水 ≤ 1.4'],
      tabs: ['转产前放空冲洗损纸塔'],
      pm: {
        title: '本色纸杯 210g 抄纸标准', speed: '820 m/min',
        cust: [{ c: '客户B', p: '纸杯', i: '挺度 ≥ 2.6', r: '≥ 2.5' }],
        layers: [{ s: '210g', a: '100', b: '0', c: '0', d: '0', w: '—' }],
        wet: [{ n: '松香胶', d: '3.0 kg/t', p: '与 AKD 间隔加入' }],
        grid: [{ k: '网部真空', v: '-42 kPa' }],
        notes: ['本色品种避免与白色品种混排']
      },
      productionRecords: [],
      analysis: [],
      imageData: '',
      updatedAt: Date.now() - 86400000
    }
  ]
}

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
    filtered: (s) => {
      const kw = s.keyword.trim().toLowerCase()
      return s.sheets.filter((sh) => {
        if (s.catFilter !== '全部' && sh.cat !== s.catFilter) return false
        if (s.quickFilter === 'hl' && !(sh.tags || '').includes('重点')) return false
        if (!kw) return true
        const hay = [sh.title, sh.sub, sh.cat, sh.spec, sh.tags, ...(sh.notes || [])].join(' ').toLowerCase()
        return hay.includes(kw)
      })
    }
  },
  actions: {
    async init() {
      if (this.ready) return
      let list = normSheets(await idb.getAll())
      if (!list.length) {
        // 已绑定云端时不注入演示数据，避免与真实台账混在一起
        const settings = useSettingsStore()
        if (!settings.cloudReady) {
          list = demoSheets().map((x) => ({ ...normSheet(x), _demo: 1 }))
          for (const rec of list) await idb.put(rec)
        }
      }
      this.sheets = list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || 0) - (a.updatedAt || 0))
      this.activeId = this.sheets[0]?.id || null
      this.ready = true
    },
    async save(sheet) {
      const rec = { ...normSheet(sheet), date: normDate(sheet.date), updatedAt: Date.now() }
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
    async clearAll() {
      await idb.clear()
      this.sheets = []
      this.activeId = null
    },
    select(id) {
      this.activeId = id
    },
    createBlank() {
      return {
        id: uid(), cat: '试机打样', title: '新建工艺单', sub: '', date: todayStr(), spec: '', tags: '',
        lines: [], ratios: [], notes: [], tabs: [],
        pm: { title: '', speed: '', cust: [], layers: [], wet: [], grid: [], notes: [] },
        productionRecords: [], analysis: [], imageData: '', updatedAt: Date.now()
      }
    },
    addProduction(rec) {
      const sheet = this.active
      if (!sheet) return
      sheet.productionRecords = [...(sheet.productionRecords || []), rec]
      return this.save(sheet)
    }
  }
})
