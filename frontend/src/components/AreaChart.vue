<script setup>
import { computed, ref } from 'vue'
import { bulan } from '../data'
import { singkat, curve } from '../format'
const props = defineProps({ now: Array, prev: Array, year: Number, active: Number })
defineEmits(['pick'])
const hover = ref(null)
const W = 700, H = 240
const top = computed(() => {
  const max = Math.max(1, ...props.now, ...(props.prev || []))
  const mag = 10 ** Math.floor(Math.log10(max))
  return [1, 2, 2.5, 5, 6, 8, 10].map(s => s * mag).find(s => s >= max)
})
const x = i => (i + 0.5) * (W / 12)
const y = v => H - (v / top.value) * (H - 8)
const line = a => {
  const pts = a.map((v, i) => [x(i), y(v)])
  return `M${pts[0]}${curve(pts)}`
}
const area = computed(() => `${line(props.now)}L${x(11)},${H}L${x(0)},${H}Z`)
const show = computed(() => hover.value ?? (props.active >= 0 ? props.active : null))
</script>

<template>
  <div class="legend inline">
    <span><i style="background:var(--c1)" />{{ year }}</span>
    <span v-if="prev"><i style="background:var(--other)" />{{ year - 1 }}</span>
  </div>
  <div class="chart">
    <div class="yaxis"><span>{{ singkat(top) }}</span><span>{{ singkat(top / 2) }}</span><span>0</span></div>
    <div class="plotwrap">
      <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" role="img" :aria-label="`Tren biaya bulanan ${year}`">
        <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="var(--c1)" stop-opacity=".38" />
          <stop offset="1" stop-color="var(--c1)" stop-opacity="0" />
        </linearGradient></defs>
        <line v-for="g in [0, .5, 1]" :key="g" x1="0" :x2="W" :y1="y(top * g)" :y2="y(top * g)" class="grid" />
        <path :d="area" fill="url(#fill)" />
        <path v-if="prev" :d="line(prev)" class="ln prev" />
        <path :d="line(now)" class="ln" />
        <line v-if="show !== null" :x1="x(show)" :x2="x(show)" y1="0" :y2="H" class="cross" />
      </svg>
      <span v-if="show !== null" class="dot" :style="{ left: x(show) / W * 100 + '%', top: y(now[show]) / H * 100 + '%' }" />
      <div class="hits">
        <button v-for="(b, i) in bulan" :key="b" :aria-label="`${b}: ${singkat(now[i])}`" @click="$emit('pick', i)"
          @mouseenter="hover = i" @mouseleave="hover = null" @focus="hover = i" @blur="hover = null"><span>{{ b }}</span></button>
      </div>
      <div v-if="show !== null" class="tip" :style="{ left: Math.min(84, Math.max(16, x(show) / W * 100)) + '%' }">
        <b>{{ bulan[show] }}</b> · {{ year }}: {{ singkat(now[show]) }}<template v-if="prev"> · {{ year - 1 }}: {{ singkat(prev[show]) }}</template>
      </div>
    </div>
  </div>
</template>
