<script setup>
import { computed } from 'vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { deepAudit } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const sheet = computed(() => db.active)
const issues = computed(() => deepAudit(sheet.value))
</script>

<template>
  <div class="ws">
    <div v-if="!sheet" class="page" style="text-align:center;padding:34px 18px">
      <h2>{{ db.sheets.length ? '未选中工艺单' : '框架已就绪 · 暂无数据' }}</h2>
      <p class="sub" style="margin-top:6px">
        框架本体不含任何业务数据。数据来源：你的云端库拉取、导入 JSON 备份、手动新建。
      </p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">
        <button class="btn p" @click="ui.openModal('cloud')">☁️ 从云端拉取</button>
        <button class="btn a" @click="ui.openModal('data')">🗂️ 导入本地备份</button>
        <button class="btn" @click="ui.openModal('editor')">✏️ 手动新建工艺单</button>
      </div>
    </div>

    <template v-else>
      <div class="page">
        <h2>{{ sheet.title }}</h2>
        <p class="sub">{{ sheet.sub }}</p>
        <div class="kv">
          <div><b>归类</b><span>{{ sheet.cat }}</span></div>
          <div><b>日期</b><span>{{ sheet.date }}</span></div>
          <div><b>定量</b><span>{{ sheet.spec || '—' }}</span></div>
          <div><b>标签</b><span>{{ sheet.tags || '—' }}</span></div>
        </div>
        <div v-if="issues.length" class="ac risk" style="margin-top:10px">
          <span class="warn-chip">审计</span>
          <span v-for="i in issues" :key="i" class="chip warn-chip">{{ i }}</span>
        </div>
      </div>

      <div class="page">
        <h2>一、原料及磨浆</h2>
        <div class="tw">
          <table class="prt">
            <thead><tr><th>浆线</th><th>原料</th><th>游离度</th><th>备注</th></tr></thead>
            <tbody>
              <tr v-for="(l, i) in sheet.lines" :key="i">
                <td>{{ l.line }}</td><td>{{ l.mat }}</td><td>{{ l.freeness }}</td>
                <td :class="{ hlc: l.hi }">{{ l.note }}</td>
              </tr>
              <tr v-if="!sheet.lines?.length"><td colspan="4">暂无数据</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="page">
        <h2>二、配比</h2>
        <div class="tw">
          <table class="prt">
            <thead><tr><th>浆层</th><th>规格</th><th>配比公式</th><th>折算</th></tr></thead>
            <tbody>
              <tr v-for="(r, i) in sheet.ratios" :key="i">
                <td>{{ r.layer }}</td><td>{{ r.spec }}</td><td>{{ r.formula }}</td><td>{{ r.conv }}</td>
              </tr>
              <tr v-if="!sheet.ratios?.length"><td colspan="4">暂无数据</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="page">
        <h2>三、注意事项</h2>
        <ul class="ai-ul">
          <li v-for="(n, i) in sheet.notes" :key="i">{{ n }}</li>
          <li v-if="!sheet.notes?.length">暂无数据</li>
        </ul>
      </div>

      <div class="page">
        <h2>四、转产红线</h2>
        <ul class="ai-ul">
          <li v-for="(t, i) in sheet.tabs" :key="i" style="color:#b91c1c">{{ t }}</li>
          <li v-if="!sheet.tabs?.length">暂无数据</li>
        </ul>
      </div>

      <div class="page">
        <h2>五、抄纸标准</h2>
        <div class="kv">
          <div><b>标题</b><span>{{ sheet.pm?.title || '—' }}</span></div>
          <div><b>网速</b><span>{{ sheet.pm?.speed || '—' }}</span></div>
        </div>
        <ul class="ai-ul" style="margin-top:8px">
          <li v-for="(n, i) in sheet.pm?.notes || []" :key="i">{{ n }}</li>
        </ul>
        <button class="btn p" style="margin-top:8px" @click="ui.openModal('editor')">✏️ 编辑</button>
      </div>
    </template>
  </div>
</template>
