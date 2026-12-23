<script setup>
import { reactive, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore, CATS } from '../stores/db'
import { useUiStore } from '../stores/ui'
import { todayStr, cleanList } from '../utils/format'

const db = useDbStore()
const ui = useUiStore()

const isNew = computed(() => !db.active)
const src = db.active || db.createBlank()

const form = reactive({
  id: src.id,
  cat: src.cat,
  title: src.title,
  sub: src.sub,
  date: src.date || todayStr(),
  spec: src.spec,
  tags: src.tags,
  notes: (src.notes || []).join('\n'),
  tabs: (src.tabs || []).join('\n'),
  pmTitle: src.pm?.title || '',
  pmSpeed: src.pm?.speed || '',
  pmNotes: (src.pm?.notes || []).join('\n')
})

const emit = defineEmits(['close'])

async function save() {
  if (!form.title.trim()) return ui.say('请填写标题')
  const base = db.active || db.createBlank()
  const rec = {
    ...base,
    cat: form.cat,
    title: form.title,
    sub: form.sub,
    date: form.date,
    spec: form.spec,
    tags: form.tags,
    notes: cleanList(form.notes),
    tabs: cleanList(form.tabs),
    pm: {
      ...(base.pm || {}),
      title: form.pmTitle,
      speed: form.pmSpeed,
      notes: cleanList(form.pmNotes)
    }
  }
  await db.save(rec)
  ui.say('已保存工艺单')
  emit('close')
}
</script>

<template>
  <BaseModal :title="isNew ? '+ 手动新建工艺单' : '✏️ 编辑工艺单'" @close="$emit('close')">
    <div class="fg">
      <div class="fgr">
        <label>归类</label>
        <select v-model="form.cat"><option v-for="c in CATS" :key="c" :value="c">{{ c }}</option></select>
      </div>
      <div class="fgr"><label>标题</label><input v-model="form.title" /></div>
      <div class="fgr"><label>副标题</label><input v-model="form.sub" /></div>
      <div class="fgr"><label>日期</label><input v-model="form.date" /></div>
      <div class="fgr"><label>适用定量</label><input v-model="form.spec" /></div>
      <div class="fgr"><label>标签</label><input v-model="form.tags" placeholder="重点,液包" /></div>
      <div class="fgr full"><label>注意事项（每行一条）</label><textarea v-model="form.notes" rows="3"></textarea></div>
      <div class="fgr full"><label>转产红线（每行一条）</label><textarea v-model="form.tabs" rows="2"></textarea></div>
      <div class="fgr"><label>抄纸标准标题</label><input v-model="form.pmTitle" /></div>
      <div class="fgr"><label>网速</label><input v-model="form.pmSpeed" /></div>
      <div class="fgr full"><label>抄纸注意事项（每行一条）</label><textarea v-model="form.pmNotes" rows="2"></textarea></div>
    </div>
    <template #footer>
      <button class="btn" @click="$emit('close')">取消</button>
      <button class="btn p" @click="save">保存并更新预测</button>
    </template>
  </BaseModal>
</template>
