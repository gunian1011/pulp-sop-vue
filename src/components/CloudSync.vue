<script setup>
import { reactive } from 'vue'
import BaseModal from './BaseModal.vue'
import { useSettingsStore } from '../stores/settings'
import { useUiStore } from '../stores/ui'

const settings = useSettingsStore()
const ui = useUiStore()
const emit = defineEmits(['close'])
const form = reactive({ ...settings.cloud })

function save() {
  settings.saveCloud(form)
  ui.say('云同步设置已保存')
  emit('close')
}
</script>

<template>
  <BaseModal title="☁️ 云端同步（GitHub 私有 Gist）" width="560px" head-style="background:#0369a1" @close="$emit('close')">
    <div class="mb" :class="settings.cloudReady ? 'ok' : 'w'">
      {{ settings.cloudReady ? '已绑定凭据' : '未配置' }}
    </div>
    <div class="fg" style="margin-top:8px">
      <div class="fgr full"><label>GitHub Token（只勾 gist）</label><input v-model="form.token" type="password" placeholder="ghp_..." /></div>
      <div class="fgr full"><label>Gist ID</label><input v-model="form.gistId" placeholder="首次可留空" /></div>
    </div>
    <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;margin-top:8px">
      <input v-model="form.auto" type="checkbox" /> 自动同步
    </label>
    <p class="sub" style="margin-top:8px">建库 / 拉取 / 上传（mkGist / pullCl / pushCl）为第二阶段迁移项，当前仅保留配置与状态位。</p>
    <template #footer>
      <button class="btn" @click="$emit('close')">关闭</button>
      <button class="btn p" @click="save">保存设置</button>
    </template>
  </BaseModal>
</template>
