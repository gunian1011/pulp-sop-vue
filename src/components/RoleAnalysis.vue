<script setup>
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { nowStr, auditIssues } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()
const emit = defineEmits(['close'])

const out = ref('')
const sheet = computed(() => db.active)

function generate() {
  const s = sheet.value
  if (!s) return ui.say('请先选择工艺单')
  const issues = auditIssues(s)
  out.value = [
    `岗位：${s.cat} · ${s.spec || '未标注定量'}`,
    `核心职责：按《${s.title}》标准执行配浆、网部、压榨、干燥与成纸检验`,
    `关键控制点：${(s.notes || ['—']).join('；')}`,
    `红线禁止：${(s.tabs || ['—']).join('；')}`,
    `交接关注：${(s.pm?.notes || ['—']).join('；')}`,
    issues.length ? `资料待补齐：${issues.join('、')}` : '资料完整性：通过'
  ].join('\n')
  ui.say('已本地生成岗位分析')
}

async function saveToSheet() {
  if (!out.value) return ui.say('先生成分析')
  const s = sheet.value
  s.analysis = [
    ...(s.analysis || []),
    {
      type: 'field',
      title: '👷 岗位职责与注意方向',
      createdAt: nowStr(),
      items: out.value.split('\n').filter(Boolean)
    }
  ]
  await db.save(s)
  ui.say('已写入预测分析')
  emit('close')
}
</script>

<template>
  <BaseModal title="👷 AI 岗位职责与注意方向分析" width="860px" head-style="background:#0369a1" @close="$emit('close')">
    <div class="fg" style="background:#eff6ff;padding:8px;border-radius:6px;border:1px solid #bfdbfe">
      <div class="fgr"><label>基准工艺单</label><span>{{ sheet?.title || '未选择' }}</span></div>
      <div class="fgr">
        <label>生成方式</label>
        <div style="display:flex;gap:6px">
          <button class="btn ai" @click="ui.say('AI 深度分析：待接入模型调用')">🤖 AI 深度分析</button>
          <button class="btn p" @click="generate">⚡ 本地快生成</button>
        </div>
      </div>
    </div>
    <pre v-if="out" style="white-space:pre-wrap;font-size:12.5px;margin-top:10px;line-height:1.7">{{ out }}</pre>
    <template #footer>
      <button class="btn pm" @click="saveToSheet">✅ 写入工艺单分析</button>
      <button class="btn" @click="$emit('close')">关闭</button>
    </template>
  </BaseModal>
</template>
