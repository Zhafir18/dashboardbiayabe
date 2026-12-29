<script setup>
import { computed, ref } from 'vue'
import { bulan } from '../data'
import { singkat, curve } from '../format'
const props = defineProps({ series: Array, active: Number })
defineEmits(['pick'])
const hover = ref(null)
const W = 1200, H = 260
const totals = computed(() => bulan.map((_, i) => props.series.reduce((a, s) => a + s.values[i], 0)))
const max = computed(() => Math.max(1, ...totals.value) * 1.05)
const x = i => (i + 0.5) * (W / 12)
const y = v => H - (v / max.value) * H
const layers = computed(() => {
  let base = bulan.map(() => 0)
  return props.series.map(s => {
    const atas = base.map((v, i) => v + s.values[i])
    const up = atas.map((v, i) => [x(i), y(v)])
    const down = base.map((v, i) => [x(i), y(v)]).reverse()
    base = atas
    return { ...s, d: `M${up[0]}${curve(up)}L${down[0]}${curve(down)}Z` }
  })
})
const show = computed(() => hover.value ?? (props.active >= 0 ? props.active : null))
</script>

<template>
  <div class="legend inline">
    <span v-for="s in series" :key="s.nama"><i :style="{ background: s.warna }" />{{ s.nama }}</span>
  </div>
  <div class="flow">
    <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" role="img" aria-label="Susunan biaya per bulan">
      <path v-for="l in layers" :key="l.nama" :d="l.d" :fill="l.warna" class="layer" />
      <line v-if="show !== null" :x1="x(show)" :x2="x(show)" y1="0" :y2="H" class="cross" />
    </svg>
    <div class="hits">
      <button v-for="(b, i) in bulan" :key="b" :aria-label="`${b}: ${singkat(totals[i])}`" @click="$emit('pick', i)"
        @mouseenter="hover = i" @mouseleave="hover = null" @focus="hover = i" @blur="hover = null"><span>{{ b }}</span></button>
    </div>
    <div v-if="show !== null" class="tip" :class="{ left: show > 7, right: show < 4 }" :style="{ left: x(show) / W * 100 + '%' }">
      <b>{{ bulan[show] }} · {{ singkat(totals[show]) }}</b>
      <span v-for="s in series" :key="s.nama"><i :style="{ background: s.warna }" />{{ s.nama }}: {{ singkat(s.values[show]) }}</span>
    </div>
  </div>
</template>
