<script setup>
defineProps({
  title: { type: String, default: '' },
  width: { type: String, default: '760px' },
  headStyle: { type: String, default: '' }
})
defineEmits(['close'])
</script>

<template>
  <div class="mbk" @click.self="$emit('close')">
    <div class="md" :style="{ maxWidth: width }">
      <div class="mdh" :style="headStyle">
        <h3>{{ title }}</h3>
        <button class="mdc" @click="$emit('close')">✕</button>
      </div>
      <div class="mdb"><slot /></div>
      <div class="mdf" v-if="$slots.footer"><slot name="footer" /></div>
    </div>
  </div>
</template>
