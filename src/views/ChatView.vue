<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDbStore } from '../stores/db'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'
import { callGai } from '../services/ai'
import { applyAiCraft } from '../services/aiParse'
import { cleanTxt, nowStr } from '../utils/format'
import { parseStruct, aiStructHtml } from '../utils/struct'
import { CHAT_MODEL_GROUPS, DEFAULT_CHAT_MODEL, provOfModel } from '../data/chatModels'
import { ensureChats, getCurId, newChat, delChat, setCurId, svChats } from '../services/chatSessions'

const db = useDbStore()
const settings = useSettingsStore()
const ui = useUiStore()

const sessions = ref([])
const curId = ref('')
const sheetId = ref('')
const input = ref('')
const busy = ref(false)
const imgs = ref([])
const boxRef = ref(null)
const fileRef = ref(null)

const cur = computed(() => sessions.value.find((x) => x.id === curId.value) || sessions.value[0])
const msgs = computed(() => (cur.value ? cur.value.msgs : []))
const bindSheet = computed(() => (sheetId.value ? db.sheets.find((x) => x.id === sheetId.value) : null))
const adoptTarget = computed(() => bindSheet.value || db.active || null)
const curModel = computed(() => settings.ai.model || DEFAULT_CHAT_MODEL)

function load() {
  sessions.value = ensureChats()
  curId.value = getCurId()
}

function persist() {
  svChats(sessions.value)
}

function scrollBottom() {
  nextTick(() => {
    const el = boxRef.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

function onNew() {
  sessions.value = newChat()
  curId.value = getCurId()
  scrollBottom()
}

function onSel(id) {
  curId.value = id
  setCurId(id)
  scrollBottom()
}

function onDel(id, e) {
  if (e) e.stopPropagation()
  const r = delChat(id)
  if (!r.ok) return ui.say(r.msg)
  sessions.value = r.list
  curId.value = getCurId()
}

function onMod(e) {
  const v = e.target.value
  settings.saveAi({ model: v, prov: provOfModel(v) })
  ui.say(`已切换模型：${v}`)
}

function readFiles(files) {
  const list = [...(files || [])].filter((f) => String(f.type || '').includes('image'))
  list.forEach((f) => {
    const r = new FileReader()
    r.onload = () => {
      imgs.value.push(String(r.result || ''))
      scrollBottom()
    }
    r.readAsDataURL(f)
  })
}

function onPick(e) {
  readFiles(e.target.files)
  e.target.value = ''
}

function onDrop(e) {
  readFiles(e.dataTransfer?.files)
}

function onPaste(e) {
  const items = [...((e.clipboardData || window.clipboardData)?.items || [])]
  const files = items.filter((it) => String(it.type || '').includes('image')).map((it) => it.getAsFile())
  if (files.length) readFiles(files)
}

async function send() {
  if (busy.value) return
  const q = input.value.trim()
  if (!q && !imgs.value.length) return ui.say('请输入问题或附图')
  if (!settings.aiReady) {
    ui.say('请先配置 API Key')
    ui.openModal('ai')
    return
  }

  const list = sessions.value
  const c = list.find((x) => x.id === curId.value) || list[0]
  const s = bindSheet.value
  if (!c.msgs.length && q) c.title = q.slice(0, 14)
  c.msgs.push({ role: 'user', text: q || '（分析附图）', sheetTitle: s?.title || '', imgCount: imgs.value.length })
  c.updatedAt = Date.now()
  persist()
  busy.value = true
  scrollBottom()

  try {
    let ctxStr = ''
    if (s) {
      // 与原版一致：仅带本次单据的工艺与最新生产数据，不含历史对话
      const clean = {
        title: s.title,
        category: s.category,
        date: s.date,
        specs: s.specs,
        lines: s.lines,
        ratios: s.ratios,
        notices: s.notices,
        paperMachine: s.paperMachine,
        latestProduction: (s.productionRecords || []).slice(0, 2)
      }
      ctxStr = `\n【附带工艺与最新生产数据（不含历史对话）】：${JSON.stringify(clean)}`
    }

    const prompt = `你是资深造纸制浆与抄纸工艺总工。请针对本次提问给出专业可落地的建议（不假设任何历史对话），并严格按下列字段逐项填写，禁止把内容堆成一段。
输出严格JSON：
{"title":"本次主题(不超过18字)","conclusion":"一句话总体结论","sections":[{"type":"engine|linkage|control|risk|field","title":"分块标题(如 配浆与游离度、网压涂干燥联动、湿部化工、纸病风险、车间执行)","items":["可直接执行的一条建议","另一条建议"]}],"craft":[{"item":"工艺参数名(如 网速/压榨线压/耐折CD)","value":"建议取值","note":"依据或适用条件"}],"production":[{"item":"生产数据项(如 定量/水分/厚度)","value":"目标值或实测值","note":"调整方向"}]}
【硬性要求】1 必须逐字段填写，sections、craft、production 分别写清，禁止整段文字；2 禁止出现 markdown、星号、井号、连字符列表符号与"1."式序号；3 items 每条只写一句话；4 提问或图中无依据的字段留空字符串，不要编造；5 只输出 JSON，不要解释文字。${ctxStr}
【本次问题】：${q}`

    const ans = await callGai(settings.ai, prompt, imgs.value)
    imgs.value = []
    const st = parseStruct(ans)
    c.msgs.push({ role: 'ai', text: st.conclusion || cleanTxt(st.raw).slice(0, 300), struct: st, qRef: q.slice(0, 18) })
    c.updatedAt = Date.now()
    persist()
  } catch (e) {
    c.msgs.push({ role: 'ai', text: '❌ 请求失败：' + e.message, dismissed: true })
    persist()
  } finally {
    busy.value = false
    scrollBottom()
  }
}

async function adopt(idx) {
  const c = cur.value
  const m = c?.msgs[idx]
  const s = adoptTarget.value
  if (!s || !m) return
  const tm = nowStr()
  const st = m.struct || parseStruct(m.text)
  const secs = st.sections?.length ? st.sections : [{ type: 'field', title: m.qRef || '工艺建议', items: cleanTxt(m.text).split('\n') }]
  const cards = secs.map((x) => ({
    type: x.type || 'field',
    title: `💬 AI顾问：${cleanTxt(x.title) || m.qRef || '工艺建议'}`,
    createdAt: tm,
    items: (x.items || []).map((y) => cleanTxt(y)).filter(Boolean)
  }))
  if (st.conclusion) {
    cards.unshift({
      type: 'field',
      title: `💬 AI顾问结论：${m.qRef || '本次提问'}`,
      createdAt: tm,
      items: [cleanTxt(st.conclusion)]
    })
  }
  s.analysis = [...cards, ...(s.analysis || [])]

  const craft = [...(st.craft || []), ...(st.production || [])]
  if (craft.length) applyAiCraft(s, craft)

  s.updatedAt = Date.now()
  await db.save(s)
  m.adopted = true
  m.adoptedTo = s.title
  persist()
  ui.say(`✅ 分析 ${cards.length} 块已进预测分析页${craft.length ? `；工艺/生产 ${craft.length} 项已填生产页` : ''}`)
}

function dismiss(idx) {
  const c = cur.value
  if (c?.msgs[idx]) {
    c.msgs[idx].dismissed = true
    persist()
  }
}

onMounted(() => {
  load()
  scrollBottom()
  window.addEventListener('paste', onPaste)
})

onBeforeUnmount(() => window.removeEventListener('paste', onPaste))

watch(() => db.sheets.length, () => {
  if (sheetId.value && !db.sheets.some((x) => x.id === sheetId.value)) sheetId.value = ''
})
</script>

<template>
  <div class="ws" @dragover.prevent @drop.prevent="onDrop">
    <div class="chat-shell">
      <div class="chat-hist">
        <div class="chat-hist-top">
          <button class="btn a" style="width: 100%" @click="onNew">+ 新建对话</button>
        </div>
        <div class="chat-hist-list">
          <div
            v-for="c in sessions"
            :key="c.id"
            class="ch-item"
            :class="{ on: c.id === (cur && cur.id) }"
            @click="onSel(c.id)"
          >
            <span>💬 {{ c.title }}</span>
            <button class="btn d" style="padding: 0 4px; border: none" @click="onDel(c.id, $event)">✕</button>
          </div>
        </div>
      </div>

      <div class="chat-main">
        <div class="chat-top">
          <select v-model="sheetId" class="chat-sheet-sel">
            <option value="">— 不带工艺单（纯通用造纸问答）—</option>
            <option v-for="x in db.sheets" :key="x.id" :value="x.id">📎 [{{ x.date || '' }}] {{ x.title }}</option>
          </select>
          <div style="display: flex; gap: 5px; align-items: center">
            <select :value="curModel" style="padding: 4px 7px; border: 1px solid var(--bd); border-radius: 6px; font-size: 12px" @change="onMod">
              <optgroup v-for="g in CHAT_MODEL_GROUPS" :key="g.label" :label="g.label">
                <option v-for="m in g.models" :key="m" :value="m">{{ m }}</option>
              </optgroup>
            </select>
            <button class="btn" style="padding: 4px 8px" @click="ui.openModal('ai')">🔑 Key</button>
          </div>
        </div>

        <div ref="boxRef" class="chat-msgs">
          <template v-if="msgs.length">
            <div v-for="(m, i) in msgs" :key="i">
              <div v-if="m.role === 'user'" class="cmsg-row user">
                <div class="cmsg-meta">
                  👨‍🔧 我 · {{ m.sheetTitle ? `📎 《${m.sheetTitle}》` : '纯问答' }}{{ m.imgCount ? ` · 📷${m.imgCount}张图` : '' }}
                </div>
                <div class="cmsg user">{{ m.text }}</div>
              </div>
              <div v-else class="cmsg-row ai">
                <div class="cmsg-meta">🤖 AI 工艺总工</div>
                <div class="cmsg ai">
                  <div v-if="m.struct" v-html="aiStructHtml(m.struct)"></div>
                  <div v-else style="white-space: pre-wrap">{{ m.text }}</div>
                  <span v-if="m.struct" class="ai-tag">· 已按字段结构化（结论 / 分块分析 / 工艺参数 / 生产数据）</span>
                  <div class="cmsg-act">
                    <span v-if="m.adopted" class="bok">✅ 已带时间写入《{{ m.adoptedTo }}》并云同步</span>
                    <span v-else-if="m.dismissed" style="font-size: 11px; color: #94a3b8">已忽略</span>
                    <template v-else>
                      <button v-if="adoptTarget" class="btn pm" @click="adopt(i)">✅ 采纳写入《{{ adoptTarget.title }}》并云同步</button>
                      <button class="btn" @click="dismiss(i)">🙈 暂不使用</button>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </template>
          <div v-else style="text-align: center; padding: 34px 16px; color: #64748b">
            <h3 style="color: var(--p); margin-bottom: 8px">💬 AI 造纸工艺顾问</h3>
            <p style="font-size: 12.5px; line-height: 1.8">
              • 顶部工艺单默认为空（纯通用问答）；如需结合某份单据分析，在上方下拉框选中即可。<br />
              • 每次提问<strong>仅发送本次内容，不含上文</strong>，不串台更省额度。<br />
              • 支持把图片<strong>直接拖进聊天框</strong>或点下方 📷 一次传多张！
            </p>
          </div>
          <div v-if="busy" class="cmsg-row ai">
            <div class="cmsg-meta">🤖 AI 工艺总工</div>
            <div class="cmsg ai" style="background: #f0f9ff; border-color: #7dd3fc; color: #0369a1">
              ⏳ 正在使用 <strong>{{ curModel }}</strong> 深入分析中（读取图片 → 结合工艺推演），请稍候...
            </div>
          </div>
        </div>

        <div class="chat-in">
          <div v-if="imgs.length" class="chat-imgs">
            <img
              v-for="(u, i) in imgs"
              :key="i"
              :src="u"
              style="height: 46px; border: 1px solid var(--bd); border-radius: 6px; cursor: pointer"
              title="点击删除"
              @click="imgs.splice(i, 1)"
            />
          </div>
          <div class="chat-composer">
            <textarea
              v-model="input"
              rows="2"
              placeholder="输入造纸疑问，或拖入/粘贴现场图片（仅本次独立分析，不含上文）..."
              @keydown.enter.exact.prevent="send"
            ></textarea>
            <div style="display: flex; gap: 5px; align-items: center">
              <input ref="fileRef" type="file" accept="image/*" multiple class="hidden" @change="onPick" />
              <button class="btn" style="padding: 7px 9px" title="上传多张附图" @click="fileRef && fileRef.click()">
                📷{{ imgs.length ? `(${imgs.length})` : '' }}
              </button>
              <button class="btn ai" style="padding: 7px 14px" @click="send">{{ busy ? '分析中' : '发送' }}</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
