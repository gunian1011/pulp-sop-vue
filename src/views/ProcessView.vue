<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { deepAudit, chkSums } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const router = useRouter()

const sheet = computed(() => db.active)
const recs = computed(() => sheet.value?.productionRecords || [])
const audit = computed(() => deepAudit(sheet.value))
const sums = computed(() => chkSums(sheet.value?.ratios))

// 原版判定：有制浆数据，或抄纸页未启用 → 出制浆页
const hp = computed(() => {
  const s = sheet.value
  if (!s) return false
  return (s.lines || []).length > 0 || (s.ratios || []).length > 0
})
const pm = computed(() => sheet.value?.pm || {})
const pmOn = computed(() => !!pm.value.enabled)
const showP1 = computed(() => hp.value || !pmOn.value)

function goProd() {
  router.push('/production')
}
</script>

<template>
  <div class="ws">
    <div v-if="!sheet" class="page" style="min-height:auto;text-align:center;padding:38px 18px">
      <h2 style="color:var(--p);margin-bottom:8px">{{ db.sheets.length ? '未选中工艺单' : '框架已就绪 · 暂无数据' }}</h2>
      <p style="color:#64748b;margin-bottom:14px">
        框架本体不含任何业务数据。数据来源：云同步拉取、导入 JSON 数据包、AI 识图建单，或手动新建。
      </p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
        <button class="btn ai" @click="ui.openModal('gai')">🤖 AI识图</button>
        <button class="btn a" @click="ui.openModal('data')">📥 导入数据包</button>
        <button class="btn p" @click="ui.openModal('cloud')">☁️ 云同步拉取</button>
        <button class="btn" @click="ui.openModal('editor')">✏️ 手动新建</button>
      </div>
    </div>

    <template v-else>
      <div class="jc no-print">
        <span>
          🏭
          <template v-if="recs.length">已关联 <strong>{{ recs.length }} 班</strong>生产</template>
          <template v-else>暂无生产</template>
          ｜ 🔮 <strong>{{ audit.predict.length }} 条</strong>纸病预警
        </span>
        <div>
          <button v-if="recs.length" class="btn pr" @click="goProd">实际生产 →</button>
          <button v-else class="btn pr" @click="goProd">+ 补录生产</button>
          <button class="btn pm" @click="ui.openModal('coater')">🔄 改纸分析</button>
          <button class="btn" style="border-color:#0369a1;color:#0369a1" @click="ui.openModal('role')">👷 岗位分析</button>
          <button class="btn ai" @click="$router.push('/chat')">💬 问AI</button>
        </div>
      </div>

      <!-- 第 1 页：制浆工艺单 -->
      <div v-if="showP1" class="page">
        <header class="dh">
          <div>
            <h1>{{ sheet.title }}</h1>
            <div class="dhs">{{ sheet.sub }}</div>
            <div v-if="sheet.tags" class="ctag">🏷 {{ sheet.tags }}</div>
          </div>
          <div class="dhm">
            <div>日期：<strong>{{ sheet.date || '—' }}</strong></div>
            <div>定量：<strong>{{ sheet.spec || '—' }}</strong></div>
            <div v-if="sheet.docNo">编号：<strong>{{ sheet.docNo }}</strong></div>
          </div>
        </header>

        <template v-if="(sheet.lines || []).length">
          <div class="st">
            <span>一、原料及磨浆标准</span>
            <span style="font-size:11px;color:#64748b">归类：{{ sheet.cat }}</span>
          </div>
          <div class="tw">
            <table>
              <thead><tr><th>浆线</th><th>原料组成</th><th>游离度</th><th>备注</th></tr></thead>
              <tbody>
                <tr v-for="(l, i) in sheet.lines" :key="i">
                  <td class="cc"><strong>{{ l.name }}</strong></td>
                  <td><span v-if="l.highlight" class="hlc">{{ l.furnish }}</span><template v-else>{{ l.furnish }}</template></td>
                  <td class="mn">{{ l.csf }}</td>
                  <td>
                    <span v-if="l.highlight" class="tc">{{ l.note || '重点' }}</span>
                    <template v-else>{{ l.note || '—' }}</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-if="(sheet.ratios || []).length">
          <div class="st">
            <span>二、标准配比</span>
            <span :class="sums.ok ? 'bok' : 'bwn'">{{ sums.msg }}</span>
          </div>
          <div class="tw">
            <table>
              <thead><tr><th>浆层</th><th>规格</th><th>配比公式</th><th>折算/备注</th></tr></thead>
              <tbody>
                <tr v-for="(r, i) in sheet.ratios" :key="i">
                  <td class="cc"><strong>{{ r.layer }}</strong></td>
                  <td class="cc"><span class="rt">{{ r.spec || '通用' }}</span></td>
                  <td>{{ r.formula }}</td>
                  <td style="font-size:calc(var(--fs)*.9);color:var(--mu)">{{ r.actual || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <div v-if="(sheet.notices || []).length" class="nb">
          <h3>三、制浆注意事项</h3>
          <ol>
            <li v-for="(n, i) in sheet.notices" :key="i">
              <span v-if="i === sheet.highlightNoticeIndex" class="hlc">{{ n }}</span>
              <template v-else>{{ n }}</template>
            </li>
          </ol>
        </div>

        <div v-if="(sheet.transitionAlerts || []).length" class="nb trb">
          <h3>转产清线与禁忌红线</h3>
          <ul>
            <li v-for="(t, i) in sheet.transitionAlerts" :key="i">{{ t }}</li>
          </ul>
        </div>
      </div>

      <!-- 第 2 页：抄纸标准 -->
      <div v-if="pmOn" class="page">
        <header class="dh pmh">
          <div>
            <h1>{{ pm.title || sheet.title + ' · 抄纸标准' }}</h1>
            <div class="dhs">{{ pm.speed ? '网速：' + pm.speed + ' ｜ ' : '' }}抄纸工艺标准</div>
            <div v-if="!hp && sheet.tags" class="ctag">🏷 {{ sheet.tags }}</div>
          </div>
          <div class="dhm">
            <div>日期：<strong>{{ sheet.date || '—' }}</strong></div>
            <div>定量：<strong>{{ sheet.spec || '—' }}</strong></div>
          </div>
        </header>

        <template v-if="(pm.customerSpecs || []).length">
          <div class="st pmt"><span>物理与客户指标矩阵</span></div>
          <div class="tw">
            <table class="pmt">
              <thead><tr><th>客户/规格</th><th>工艺</th><th>核心指标</th><th>质量红线</th></tr></thead>
              <tbody>
                <tr v-for="(c, i) in pm.customerSpecs" :key="i">
                  <td><strong>{{ c.customer }}</strong></td>
                  <td class="cc">{{ c.craft }}</td>
                  <td><strong>{{ c.indicators }}</strong></td>
                  <td>{{ c.keyPoint }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-if="(pm.layerWeights || []).length">
          <div class="st pmt"><span>各层定量与喷淋</span></div>
          <div class="tw">
            <table class="pmt">
              <thead><tr><th>规格</th><th>面</th><th>衬</th><th>芯</th><th>底</th><th>喷淋要求</th></tr></thead>
              <tbody>
                <tr v-for="(l, i) in pm.layerWeights" :key="i">
                  <td class="cc"><strong>{{ l.spec }}</strong></td>
                  <td class="cc">{{ l.top || '—' }}</td>
                  <td class="cc">{{ l.mid || '—' }}</td>
                  <td class="cc">{{ l.core || '—' }}</td>
                  <td class="cc">{{ l.bot || '—' }}</td>
                  <td>{{ l.spray || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-if="(pm.wetEndChem || []).length">
          <div class="st pmt"><span>湿部化学品标准</span></div>
          <div class="tw">
            <table class="pmt">
              <thead><tr><th>助剂</th><th>用量与流量</th><th>控制要点</th></tr></thead>
              <tbody>
                <tr v-for="(w, i) in pm.wetEndChem" :key="i">
                  <td class="cc"><strong>{{ w.name }}</strong></td>
                  <td>{{ w.spec }}</td>
                  <td style="color:var(--mu)">{{ w.note || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <template v-if="(pm.wireCoating || []).length">
          <div class="st pmt"><span>网部与涂布参数</span></div>
          <div class="tw">
            <table class="pmt">
              <tbody>
                <tr v-for="(g, i) in pm.wireCoating" :key="i">
                  <td class="cc" style="width:24%"><strong>{{ g.item }}</strong></td>
                  <td>{{ g.val }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <div v-if="(pm.precautions || []).length" class="nb pmb">
          <h3>抄纸注意事项</h3>
          <ol>
            <li v-for="(p, i) in pm.precautions" :key="i">{{ p }}</li>
          </ol>
        </div>

        <div v-if="!hp && (sheet.notices || []).length" class="nb">
          <h3>基础说明</h3>
          <ol>
            <li v-for="(n, i) in sheet.notices" :key="i">{{ n }}</li>
          </ol>
        </div>

        <div v-if="!hp && (sheet.transitionAlerts || []).length" class="nb trb">
          <h3>转产清线与禁忌红线</h3>
          <ul>
            <li v-for="(t, i) in sheet.transitionAlerts" :key="i">{{ t }}</li>
          </ul>
        </div>
      </div>

      <div v-if="!hp && !pmOn && !(sheet.notices || []).length" class="mb">
        该工艺单尚无制浆与抄纸数据，可通过下方「编辑工艺单」补录，或使用 AI识图重新识别。
      </div>

      <div class="no-print" style="text-align:center;margin:4px 0 18px">
        <button class="btn" @click="ui.openModal('editor')">✏️ 编辑工艺单</button>
      </div>
    </template>
  </div>
</template>
