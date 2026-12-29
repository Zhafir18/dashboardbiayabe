<script setup>
import { computed } from 'vue'
const props = defineProps({ values: Array })
const d = computed(() => {
  const min = Math.min(...props.values), r = Math.max(...props.values) - min || 1
  return props.values.map((v, i) => `${i ? 'L' : 'M'}${i * 10},${30 - ((v - min) / r) * 26}`).join('')
})
</script>

<template>
  <svg class="spark" viewBox="0 0 110 32" preserveAspectRatio="none" aria-hidden="true"><path :d="d" /></svg>
</template>
