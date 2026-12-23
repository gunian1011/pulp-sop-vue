import { defineStore } from 'pinia'
import { useDbStore } from './db'
import { useSettingsStore } from './settings'
import { useUiStore } from './ui'
import { callGai } from '../services/ai'
import { sopPrompt, prodPrompt, prodRetryPrompt } from '../services/prompts'
import {
  parseJson,
  sheetFromAi,
  prodRecordFromAi,
  smartMatchSheet,
  chkMatch,
  applyAiCraft,
  cleanList
} from '../services/aiParse'
import { todayStr } from '../utils/format'

const AUTO = '__auto__'

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = (e) => resolve(e.target.result)
    r.onerror = () => reject(new Error('图片读取失败：' + file.name))
    r.readAsDataURL(file)
  })
}

// 同一班次（日期 + 班组）判重，供二次复核补漏后合并
const recKey = (r) => `${r.date}|${r.shift}`

export const useAiStore = defineStore('ai', {
  state: () => ({
    mode: 'sop', // sop = 工艺单识别入库；prod = 生产记录识别入库
    imgs: [],
    extra: '',
    targetId: AUTO,
    busy: false,
    pct: 0,
    stage: '',
    logs: [],
    lastErr: '',
    lastSheetId: '',
    lastSummary: '',
    done: false
  }),
  getters: {
    canRun: (s) => !s.busy && s.imgs.length > 0
  },
  actions: {
    log(msg) {
      this.logs.push(`${new Date().toLocaleTimeString('zh-CN', { hour12: false })} ${msg}`)
      if (this.logs.length > 300) this.logs.splice(0, this.logs.length - 300)
    },
    prog(pct, text) {
      this.pct = Math.max(0, Math.min(100, Math.round(pct)))
      if (text != null) this.stage = text
    },
    async addFiles(files) {
      const arr = [...(files || [])].filter((f) => String(f.type || '').startsWith('image/'))
      if (!arr.length) return useUiStore().say('请选择图片文件（jpg/png/webp 等）', 2500)
      const kb = Math.round(arr.reduce((a, f) => a + f.size, 0) / 1024)
      this.log(`读取 ${arr.length} 张图片，共 ${kb} KB`)
      this.prog(5, `加载图片 0/${arr.length}…`)
      let i = 0
      for (const f of arr) {
        const url = await readAsDataURL(f)
        this.imgs.push(url)
        i++
        this.prog((i / arr.length) * 10, `已就绪 ${i}/${arr.length} 张`)
        if (f.size > 3 * 1024 * 1024) this.log(`⚠ ${f.name} 超过 3MB，模型可能拒绝或变慢`)
      }
      this.prog(0, `✅ 已就绪 ${this.imgs.length} 张 (${kb} KB)`)
    },
    removeAt(i) {
      this.imgs.splice(i, 1)
    },
    clearImgs() {
      this.imgs = []
      this.prog(0, '')
    },
    resetAll() {
      this.imgs = []
      this.extra = ''
      this.logs = []
      this.pct = 0
      this.stage = ''
      this.lastErr = ''
      this.lastSummary = ''
      this.done = false
    },

    /** 全链路：识别 → 解析清洗 → 匹配 → 入库 → 结果回执（对齐原 runGai） */
    async run() {
      const settings = useSettingsStore()
      const db = useDbStore()
      const ui = useUiStore()
      if (this.busy) return
      if (!settings.ai.key) return ui.say('请先在【⚙️ AI 配置】里填入 API Key', 3000)
      if (!this.imgs.length) return ui.say('请先选择或拖入图片', 2500)

      this.busy = true
      this.done = false
      this.lastErr = ''
      this.lastSummary = ''
      this.logs = []
      const td = todayStr()
      const extra = String(this.extra || '').trim()
      const extraLine = extra ? `\n【用户补充文字信息（必须优先采信，与图片冲突时以此为准）】\n${extra}\n` : ''

      try {
        this.prog(12, `正在调用 ${settings.ai.model} 识别 ${this.imgs.length} 张图片…`)
        this.log(`模式：${this.mode === 'sop' ? '工艺单识别' : '生产记录识别'}｜模型：${settings.ai.prov}/${settings.ai.model}`)

        if (this.mode === 'sop') {
          const raw = await callGai(settings.ai, sopPrompt(td, extraLine), this.imgs)
          this.prog(58, '模型已返回，正在解析工艺单…')
          const parsed = parseJson(raw)
          this.log('JSON 解析成功，开始字段清洗与映射')
          const sheet = sheetFromAi(parsed, { imageData: this.imgs[0] || '', userInput: extra })
          this.prog(84, '正在写入工艺单库…')
          await db.save(sheet)
          this.lastSheetId = sheet.id
          this.lastSummary = [
            `标题：${sheet.title}`,
            `分类：${sheet.cat}｜日期：${sheet.date}｜定量：${sheet.spec || '未识别'}`,
            `浆线：${sheet.lines.length} 条｜配比：${sheet.ratios.length} 条｜注意事项：${sheet.notes.length} 条｜转产红线：${sheet.tabs.length} 条`,
            `分析卡片：${sheet.analysis.length} 条｜工艺要素：${(parsed?.craftFields || []).length} 项`
          ].join('\n')
          this.log('✅ 已生成并入库工艺单：' + sheet.title)
          this.prog(100, '✅ 工艺单识别完成')
        } else {
          const raw = await callGai(settings.ai, prodPrompt(td, extraLine), this.imgs)
          this.prog(48, '模型已返回，正在解析班次记录…')
          const parsed = parseJson(raw)
          let list = (Array.isArray(parsed) ? parsed : parsed?.records || parsed?.productionRecords || []).filter(Boolean)
          this.log(`首轮识别到 ${list.length} 个班次`)

          // 不足 3 班时二次复核补漏（原项目同策略）
          if (list.length > 0 && list.length < 3) {
            this.prog(62, '班次不足 3 个，正在二次复核补漏…')
            this.log(`班次仅 ${list.length} 个，触发二次复核`)
            const raw2 = await callGai(settings.ai, prodRetryPrompt(td, extraLine, list.length), this.imgs)
            const p2 = parseJson(raw2)
            const list2 = (Array.isArray(p2) ? p2 : p2?.records || p2?.productionRecords || []).filter(Boolean)
            const seen = new Set(list.map((r) => recKey(prodRecordFromAi(r, extra))))
            list2.forEach((r) => {
              const k = recKey(prodRecordFromAi(r, extra))
              if (!seen.has(k)) {
                seen.add(k)
                list.push(r)
              }
            })
            this.log(`二次复核后合计 ${list.length} 个班次`)
          }
          if (!list.length) throw new Error('未从图片中识别到任何生产班次，请确认图片内容或补充文字信息')

          this.prog(72, '正在匹配工艺单…')
          const recs = list.map((r) => prodRecordFromAi(r, extra))
          const first = recs[0]
          let sheet = null
          if (this.targetId !== AUTO) sheet = db.sheets.find((s) => s.id === this.targetId) || null

          let matchMsg = ''
          if (!sheet) {
            const m = smartMatchSheet({ ...first, categoryHint: list[0]?.categoryHint }, db.sheets)
            sheet = m?.sheet || null
            matchMsg = sheet ? `智能匹配到工艺单：${sheet.title}（得分 ${m.score}）` : '未匹配到既有工艺单'
            this.log(matchMsg)
          } else {
            this.log(`已指定工艺单：${sheet.title}`)
          }

          if (!sheet) {
            sheet = db.createBlank()
            sheet.cat = guessCat(String(first.grade || '')) || '质量整改'
            sheet.title = `${first.grade || '生产记录'} · 实绩台账`
            sheet.date = first.date
            this.log('已按识别结果新建工艺单承载这些班次')
          }

          sheet.productionRecords = [...(sheet.productionRecords || []), ...recs]
          const craft = applyAiCraft(sheet, list[0]?.craftFields)
          if (craft) this.log(`已回填 ${craft} 项工艺要素到 aiCraft 与最新班次`)

          const mk = chkMatch(sheet, first.date, first.grade)
          this.prog(90, '正在写入工艺单…')
          await db.save(sheet)
          this.lastSheetId = sheet.id
          this.lastSummary = [
            `目标工艺单：${sheet.title}（${sheet.cat}）`,
            `本次入库：${recs.length} 个班次（${recs.map((r) => `${r.date.slice(5)} ${r.shift}`).join('、')}）`,
            `校验：${mk.msg}`,
            craft ? `工艺要素：已回填 ${craft} 项` : ''
          ].filter(Boolean).join('\n')
          this.log('✅ 生产记录已入库：' + sheet.title)
          this.prog(100, '✅ 生产记录识别完成')
        }
        this.done = true
        ui.say('✅ AI 识图完成', 2200)
      } catch (e) {
        this.lastErr = e?.message || String(e)
        this.log('❌ ' + this.lastErr)
        this.prog(0, '❌ 识别失败')
        ui.say('识图失败：' + this.lastErr, 4200)
      } finally {
        this.busy = false
      }
    }
  }
})

export { AUTO, cleanList }
