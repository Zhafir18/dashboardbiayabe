<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { tanpaGerak } from '../motion'
const props = defineProps({ value: Number, format: Function })
const tampil = ref(tanpaGerak() ? props.value : 0)
let frame
watch(() => props.value, tujuan => {
  cancelAnimationFrame(frame)
  if (tanpaGerak()) return (tampil.value = tujuan)
  const awal = tampil.value, mulai = performance.now()
  const jalan = t => {
    const p = Math.min(1, Math.max(0, (t - mulai) / 900))
    tampil.value = p === 1 ? tujuan : awal + (tujuan - awal) * (1 - (1 - p) ** 3)
    if (p < 1) frame = requestAnimationFrame(jalan)
  }
  frame = requestAnimationFrame(jalan)
}, { immediate: true })
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>{{ format(tampil) }}</template>
