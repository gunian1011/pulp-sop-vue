<script setup>
import { computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'
import { callGai } from '../services/ai'
import { parseJson, strip, cleanTxt } from '../services/aiParse'
import { deepAudit, auditIssues } from '../utils/format'

const db = useDbStore()
const settings = useSettingsStore()
const ui = useUiStore()
const emit = defineEmits(['close'])

const sid = ref(db.active?.id || db.sheets[0]?.id || '')
const S = computed(() => db.sheets.find((x) => x.id === sid.value) || db.active || db.sheets[0] || null)

const busy = ref(false)
const mode = ref('') // local | ai
const cards = ref([])
const logs = ref([])
const out = ref('')

// 岗位角色清单：对应原版 openRole 的五大类岗位，拆成 7 个可直接下发的角色
const JOBS = [
  { k: '制浆DCS', desc: '碎浆、配浆、磨浆与浆塔调度' },
  { k: '抄纸DCS', desc: '流送、网部、压榨、干燥全线参数' },
  { k: '湿部', desc: '化学品加入、留着率与白水系统' },
  { k: '施胶', desc: '施胶/涂布、刮棒与压光' },
  { k: '复卷', desc: '分切、接头与包装标识' },
  { k: '质检', desc: '定量、耐折、表强、水分与纸病判定' },
  { k: '班组长', desc: '交接班、改纸协同与异常上报' }
]

function log(t) {
  logs.value.unshift(`${new Date().toLocaleTimeString('zh-CN', { hour12: false })} ${t}`)
  if (logs.value.length > 60) logs.value.pop()
}

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function card(type, title, items) {
  const list = (items || []).map((x) => cleanTxt(x)).filter((x) => x && x.length > 1)
  return { type: type || 'field', title, items: list, createdAt: stamp() }
}

const show = (v) => {
  const t = String(v == null ? '' : v).trim()
  return t || '待补'
}

/* ---------------- 本地快生成 ---------------- */
function runLocal() {
  const s = S.value
  if (!s) return ui.say('请先选择工艺单')
  mode.value = 'local'
  const pm = s.pm || {}
  const rec = (s.productionRecords || [])[0] || {}
  const da = deepAudit(s)
  const issues = auditIssues(s)
  const list = []

  // 1 制浆DCS
  const pulp = []
  ;(s.lines || []).forEach((l) => {
    const nm = l.name || l.line || '浆线'
    pulp.push(`${nm}：${show(l.furnish || l.mat)}，打浆度 ${show(l.csf || l.freeness)}，按设定流量稳定供浆，每 2 h 记录一次游离度并回传 DCS。`)
    if (l.note) pulp.push(`${nm} 注意：${l.note}`)
  })
  ;(s.ratios || []).forEach((r) => {
    if (r.formula || r.spec) pulp.push(`${r.layer || '配比'}：工艺 ${show(r.formula || r.spec)}，实际 ${show(r.actual || r.conv)}，偏差超过 2% 立即回报当班并补调。`)
  })
  ;(da.pulp || []).forEach((x) => pulp.push(String(x)))
  if (!pulp.length) pulp.push('本单未登记浆线与配比，按当班工艺卡执行，每塔浆料叩解度入厂必检。')
  list.push(card('field', '👷 制浆DCS 岗位职责与注意方向', pulp))

  // 2 抄纸DCS
  const paper = []
  if (rec.speed) paper.push(`网速按 ${rec.speed} 控制，升降车速每步不超过 3%，同步跟随定量与横幅。`)
  if (rec.bw) paper.push(`定量 ${rec.bw}，每小时扫描一次 CD 曲线，边部 10-15 cm 重点核对。`)
  if (rec.ps) paper.push(`压榨 ${rec.ps}，定量上升优先提线压力保脱水，防止压溃与透印。`)
  if (rec.dr) paper.push(`干燥 ${rec.dr}，前烘低温起步防粘缸，按成纸水分逐步回收烘缸曲线。`)
  ;(pm.wireCoating || []).forEach((g) => {
    if (g.item || g.val) paper.push(`${show(g.item)}：标准 ${show(g.val)}，偏离即调整并记录调整前后值。`)
  })
  if (!paper.length) paper.push('本单未登记抄纸参数，按当班工艺卡设定网速、压榨与干燥，首件全项确认后再提速。')
  list.push(card('field', '👷 抄纸DCS 岗位职责与注意方向', paper))

  // 3 湿部
  const wet = []
  ;(pm.wetEndChem || []).forEach((w) => {
    wet.push(`${show(w.name)}：${show(w.spec)}${w.note ? '，' + w.note : ''}，按顺序与加入点投加，禁止颠倒加药顺序。`)
  })
  ;(da.chem || []).forEach((x) => wet.push(String(x)))
  wet.push('白水系统每班测一次浓度与留着率，上网浓度波动超过 0.1% 立即查浆流量与助留剂。')
  wet.push('改纸或换单前必须确认化学品储罐与管路已放空冲洗，禁止新旧体系混用。')
  list.push(card('field', '👷 湿部 岗位职责与注意方向', wet))

  // 4 施胶
  const size = []
  ;(pm.layerWeights || []).forEach((l, i) => {
    if (l.spray) size.push(`第 ${i + 1} 层喷雾淀粉 ${l.spray}，喷嘴逐支查通，边部 10-15 cm 不得漏喷。`)
  })
  if (rec.co) size.push(`涂布/施胶：${rec.co}，注意刮棒号与涂布量匹配，防止条痕与漏涂。`)
  ;(pm.customerSpecs || []).forEach((c) => {
    if (c.indicators || c.keyPoint) size.push(`客户 ${show(c.customer)}：指标 ${show(c.indicators)}，关键点 ${show(c.keyPoint)}。`)
  })
  if (!size.length) size.push('本单未登记施胶/涂布标准，按当班工艺卡执行，首卷核对施胶量与抗水。')
  list.push(card('field', '👷 施胶 岗位职责与注意方向', size))

  // 5 复卷
  const rw = []
  rw.push(`复卷按成品规格 ${show(s.spec)} 分切，接头不得超过 1 个/卷，接头处做好标识与记录。`)
  rw.push('每卷核对卷号、定量、班次与客户标识，标签与实物一致方可入库。')
  rw.push('端面不齐、松紧不一、纸边破损立即停机调整并记录原因与处理结果。')
  list.push(card('field', '👷 复卷 岗位职责与注意方向', rw))

  // 6 质检
  const qc = []
  qc.push('首件全项：定量、厚度/松厚度、紧度、耐折（纵/横）、层间结合、表强（正/反）、水分、色相。')
  if (rec.fd) qc.push(`耐折实测 ${rec.fd}，低于工艺下限判不合格并双倍复测。`)
  if (rec.bd) qc.push(`层间结合实测 ${rec.bd}，关注复合层间剥离与气泡。`)
  if (rec.pk) qc.push(`表强实测 ${rec.pk}，注意正反面差异与印刷适性。`)
  if (rec.mo) qc.push(`水分实测 ${rec.mo}，超出范围通知纸机调整干燥曲线。`)
  ;(s.analysis || []).forEach((a) => {
    if (a.title && /质检|纸病|缺陷/.test(a.title)) (a.items || []).slice(0, 3).forEach((i) => qc.push(`${a.title}：${i}`))
  })
  ;(da.predict || []).forEach((x) => qc.push(`风险预判：${x}`))
  issues.slice(0, 6).forEach((x) => qc.push(`待跟踪问题：${x}`))
  list.push(card('field', '👷 质检 岗位职责与注意方向', qc))

  // 7 班组长
  const lead = []
  lead.push(`当班品种：${show(s.cat)}《${show(s.title)}》，生效日期 ${show(s.date)}。`)
  ;(s.notices || []).forEach((n) => lead.push(`重点提醒：${n}`))
  ;(s.tabs || []).forEach((t) => lead.push(`转产红线：${t}`))
  ;(pm.precautions || []).forEach((n) => lead.push(`设备注意：${n}`))
  lead.push('交接班必须交接：在机品种、异常处理进度、待跟踪质量问题与改纸计划。')
  lead.push('改纸/换单前 30 min 完成三方通知（制浆、湿部、纸机），确认备料与损纸走向。')
  list.push(card('field', '👷 班组长 岗位职责与注意方向', lead))

  cards.value = list
  out.value = list.map((c) => `${c.title}\n${c.items.map((i) => '· ' + i).join('\n')}`).join('\n\n')
  log(`本地快生成完成：${list.length} 个岗位角色，共 ${list.reduce((n, c) => n + c.items.length, 0)} 条职责`)
}

/* ---------------- AI 深度分析 ---------------- */
function buildPrompt(s) {
  const pm = s.pm || {}
  const rec = (s.productionRecords || [])[0] || {}
  const ctx = {
    品种: s.cat || '',
    品名: s.title || '',
    规格: s.spec || '',
    日期: s.date || '',
    浆线与打浆: (s.lines || []).map((l) => ({ 线: l.name || l.line, 浆种: l.furnish || l.mat, 打浆度: l.csf || l.freeness, 备注: l.note })),
    配比: (s.ratios || []).map((r) => ({ 层: r.layer, 工艺: r.formula || r.spec, 实际: r.actual || r.conv })),
    湿部化学品: (pm.wetEndChem || []).map((w) => ({ 名称: w.name, 规格: w.spec, 备注: w.note })),
    抄纸标准: (pm.wireCoating || []).map((g) => ({ 项目: g.item, 值: g.val })),
    客户要求: (pm.customerSpecs || []).map((c) => ({ 客户: c.customer, 工艺: c.craft, 指标: c.indicators, 关键点: c.keyPoint })),
    设备注意: pm.precautions || [],
    转产提醒: s.tabs || [],
    最新班次: {
      日期: rec.date,
      班次: rec.shift,
      网速: rec.speed,
      定量: rec.bw,
      水分: rec.mo,
      压榨: rec.ps,
      干燥: rec.dr,
      耐折: rec.fd,
      结合力: rec.bd,
      表强: rec.pk
    },
    岗位清单: JOBS.map((j) => `${j.k}（${j.desc}）`)
  }
  return `你是造纸厂工艺技术主管。下面是本机台当前工艺单的实际数据（JSON）：
${JSON.stringify(ctx)}

请按岗位清单 ${JOBS.map((j) => j.k).join('、')} 逐个岗位，输出该岗位在**本单**的具体职责、操作要点与风险注意方向。
要求：
1. 只依据上面给定的数据，数据缺失就写"单上未登记，按当班工艺卡执行"，严禁编造具体数值。
2. 每条要点必须可执行、可考核，写明对象/动作/判定，单条不超过 60 字。
3. 每个岗位 3~6 条要点。
4. 只输出 JSON，不要任何解释文字、不要 Markdown 代码块，结构如下：
{"title":"岗位职责与注意方向","items":[{"t":"制浆DCS","text":"要点1；要点2；要点3"}]}
其中 items 的 t 必须是上面岗位清单中的岗位名。`
}

function normalizeAi(parsed) {
  const acc = []
  const pushCard = (title, items) => {
    const list = (items || [])
      .map((x) => cleanTxt(typeof x === 'string' ? x : x?.text || x?.content || x?.t || ''))
      .filter((x) => x && x.length > 1)
    if (title || list.length) acc.push(card('field', `👷 ${cleanTxt(title) || '岗位职责'}`, list))
  }
  const splitItems = (txt) =>
    String(txt || '')
      .split(/\n|；|;/)
      .map((y) => cleanTxt(y))
      .filter((y) => y.length > 1)

  const walk = (node) => {
    if (!node) return
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (typeof node !== 'object') return
    if (Array.isArray(node.items)) {
      // 形如 {t/title, text} 的子项 -> 逐项成卡；形如 {type,title,items:[string]} -> 直接成卡
      const isStringItems = node.items.every((x) => typeof x === 'string')
      if (isStringItems) {
        pushCard(node.title || node.t || node.job, node.items)
        return
      }
      node.items.forEach((x) => {
        if (!x) return
        if (Array.isArray(x.items)) {
          pushCard(x.t || x.title || x.job, x.items)
          return
        }
        const jobName = x.t || x.title || x.job || node.title
        const seg = splitItems(x.text || x.content || '')
        pushCard(jobName, seg.length ? seg : [String(x.text || '')])
      })
      return
    }
    if (node.cards) {
      walk(node.cards)
      return
    }
    if (node.title || node.t) {
      const seg = splitItems(node.text || node.content || '')
      if (seg.length) pushCard(node.t || node.title, seg)
    }
  }

  if (typeof parsed === 'string') {
    // 模型有时返回整段文本，按「岗位名：要点」粗解析
    parsed
      .split(/\n(?=[^\s：:]{2,12}[：:])/)
      .map((x) => x.trim())
      .filter(Boolean)
      .forEach((blk) => {
        const m = blk.match(/^([^\s：:]{2,12})[：:]([\s\S]*)$/)
        if (m) pushCard(m[1], splitItems(m[2]))
      })
    return acc
  }

  walk(parsed)
  return acc
}

async function runAi() {
  const s = S.value
  if (!s) return ui.say('请先选择工艺单')
  if (!settings.aiReady) {
    ui.say('请先配置模型：打开【⚙️ AI 配置】填入 API Key')
    return
  }
  busy.value = true
  mode.value = 'ai'
  log('已汇总本单实际数据，提交模型做岗位深度分析…')
  try {
    const raw = await callGai(settings.ai, buildPrompt(s))
    const text = String(raw || '')
    if (!text.trim()) throw new Error('模型返回为空')
    let parsed = null
    try {
      parsed = parseJson(text)
    } catch (e) {
      parsed = strip(text)
    }
    const got = parsed ? normalizeAi(parsed) : []
    if (!got.length) throw new Error('模型返回内容无法解析为岗位卡片')
    cards.value = got
    out.value = got.map((c) => `${c.title}\n${c.items.map((i) => '· ' + i).join('\n')}`).join('\n\n')
    log(`AI 深度分析完成：${got.length} 个岗位卡片，共 ${got.reduce((n, c) => n + c.items.length, 0)} 条要点`)
    ui.say('AI 岗位分析完成')
  } catch (e) {
    log(`AI 失败：${e?.message || e}`)
    ui.say('AI 调用失败，已回退本地分析结果')
    runLocal()
  } finally {
    busy.value = false
  }
}

/* ---------------- 保存到本单 ---------------- */
async function saveToSheet() {
  const s = S.value
  if (!s) return ui.say('请先选择工艺单')
  if (!cards.value.length) return ui.say('请先生成岗位分析')
  const list = cards.value.map((c) => ({
    type: c.type || 'field',
    title: c.title,
    items: (c.items || []).slice(),
    createdAt: c.createdAt || stamp()
  }))
  // 1) 写入 sheet.roleAnalysis（同标题覆盖，避免重复堆积）
  const map = new Map((s.roleAnalysis || []).map((x) => [x.title, x]))
  list.forEach((c) => map.set(c.title, c))
  s.roleAnalysis = [...map.values()]
  // 2) 同步进本单分析卡（同标题已存在则跳过，保证分析视图可见）
  const exist = new Set((s.analysis || []).map((x) => x.title))
  const add = list.filter((c) => !exist.has(c.title))
  s.analysis = [...(s.analysis || []), ...add]
  await db.save(s)
  log(`已保存 ${list.length} 张岗位卡片到本单（新增分析卡 ${add.length} 张）`)
  ui.say('已保存到本单', 1500)
  setTimeout(() => emit('close'), 200)
}

function copyOut() {
  if (!out.value) return ui.say('暂无可复制内容')
  navigator.clipboard?.writeText(out.value).then(
    () => ui.say('已复制到剪贴板'),
    () => ui.say('复制失败，请手动选择文本')
  )
}
</script>

<template>
  <BaseModal
    title="👷 岗位分析（本地快生成 / AI 深度）"
    width="960px"
    head-style="background:var(--ai)"
    @close="$emit('close')"
  >
    <div class="fg" style="background:#f5f3ff;padding:9px;border-radius:6px;border:1px solid #ddd6fe">
      <div class="fgr">
        <label>目标工艺单</label>
        <select v-model="sid">
          <option v-for="s in db.sheets" :key="s.id" :value="s.id">{{ s.cat }} · {{ s.title }}</option>
        </select>
      </div>
      <div class="fgr" style="align-self:flex-end">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn p" :disabled="busy" @click="runLocal">⚡ 本地快生成</button>
          <button class="btn a" :disabled="busy" @click="runAi">
            {{ busy ? 'AI 分析中…' : '🤖 AI 深度分析' }}
          </button>
        </div>
      </div>
    </div>

    <p class="sub">
      岗位清单：{{ JOBS.map((j) => j.k).join(' / ') }}
      <span v-if="!settings.aiReady" style="color:#b45309">
        （未配置模型 Key，AI 按钮会提示先配置，可先用本地快生成）
      </span>
    </p>

    <div v-if="!db.sheets.length" class="empty">
      <strong>暂无工艺单</strong>
      <p class="sub" style="margin-top:6px">请先新建或导入工艺单后再做岗位分析。</p>
    </div>

    <template v-else>
      <div v-if="cards.length" style="margin-top:8px">
        <div v-for="c in cards" :key="c.title" class="cbx" style="margin-bottom:6px;border-left:3px solid #7c3aed">
          <div style="font-weight:700;font-size:12.8px;color:#5b21b6;margin-bottom:4px">{{ c.title }}</div>
          <ul class="co-ul" style="color:#1f2937">
            <li v-for="(it, i) in c.items" :key="i">{{ it }}</li>
          </ul>
        </div>
      </div>
      <div v-else class="empty">
        尚未生成。<br />
        点击「⚡ 本地快生成」按本单数据直接产出岗位职责；配置模型后可点「🤖 AI 深度分析」生成更细的操作要点。
      </div>

      <div v-if="logs.length" class="cbx" style="margin-top:8px;background:#f8fafc">
        <div style="font-size:11.5px;font-weight:700;color:#334155;margin-bottom:4px">运行日志</div>
        <div v-for="(l, i) in logs" :key="i" class="sub" style="font-family:Consolas,monospace">{{ l }}</div>
      </div>
    </template>

    <template #footer>
      <button class="btn" :disabled="!cards.length" @click="copyOut">复制文本</button>
      <button class="btn a" :disabled="!cards.length || busy" @click="saveToSheet">保存到本单</button>
      <button class="btn" @click="$emit('close')">关闭</button>
    </template>
  </BaseModal>
</template>