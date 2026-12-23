<script setup>
import BaseModal from './BaseModal.vue'
import { VERSION_LOGS, CURRENT_VERSION } from '../utils/versionLogs'

defineEmits(['close'])
</script>

<template>
  <BaseModal
    :title="`📜 版本升级历史与功能说明（当前 ${CURRENT_VERSION}）`"
    width="860px"
    @close="$emit('close')"
  >
    <div v-for="(x, i) in VERSION_LOGS" :key="x.v" class="ac" :class="{ engine: i === 0 }">
      <h4><span class="time-tag">{{ x.v }}</span>更新日期：{{ x.d }}</h4>
      <ul>
        <li v-for="(t, j) in x.items" :key="j">{{ t }}</li>
      </ul>
    </div>
  </BaseModal>
</template>
