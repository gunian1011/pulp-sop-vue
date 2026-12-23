<script setup>
import { computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useDbStore } from '../stores/db'

defineEmits(['close'])

const db = useDbStore()
const sheet = computed(() => db.active)
const src = computed(() => (sheet.value && sheet.value.imageData) || '')

function download() {
  const s = sheet.value
  if (!s || !s.imageData) return
  const a = document.createElement('a')
  a.href = s.imageData
  a.download = `${s.title || '工艺单'}_原图.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
}
</script>

<template>
  <BaseModal title="🖼 原图对照" width="900px" head-style="background:var(--pm)" @close="$emit('close')">
    <div v-if="!src" class="empty">本单暂无原图（识别工艺单时上传的图片会自动保留在此）</div>
    <template v-else>
      <div style="text-align: center">
        <img :src="src" style="max-width: 100%; border: 1px solid var(--bd); border-radius: 8px" />
      </div>
      <div style="display: flex; gap: 8px; margin-top: 10px; justify-content: center">
        <button class="btn pm" @click="download">⬇ 下载原图</button>
      </div>
    </template>
  </BaseModal>
</template>
