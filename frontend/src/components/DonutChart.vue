<script setup>
import { computed, ref } from 'vue'
import { singkat, persen } from '../format'
const props = defineProps({ items: Array })
const hover = ref(null)
const total = computed(() => props.items.reduce((a, i) => a + i.nilai, 0))
const R = 70, C = 2 * Math.PI * R
const arcs = computed(() => {
  let acc = 0
  return props.items.filter(i => i.nilai > 0).map(i => {
    const len = (i.nilai / total.value) * C
    const arc = { ...i, dash: `${Math.max(0, len - (len < C ? 2 : 0))} ${C}`, off: -acc }
    acc += len
    return arc
  })
})
const fokus = computed(() => props.items.find(i => i.nama === hover.value))
</script>

<template>
  <div class="donut">
    <div class="ring">
      <svg viewBox="0 0 180 180" role="img" aria-label="Komposisi biaya">
        <g transform="rotate(-90 90 90)">
          <circle v-for="a in arcs" :key="a.nama" cx="90" cy="90" :r="R" fill="none" :stroke="a.warna"
            :stroke-dasharray="a.dash" :stroke-dashoffset="a.off" :class="{ dim: hover && hover !== a.nama }"
            @mouseenter="hover = a.nama" @mouseleave="hover = null" />
        </g>
      </svg>
      <div class="center">
        <strong>{{ singkat(fokus ? fokus.nilai : total) }}</strong>
        <small>{{ fokus ? persen(fokus.nilai / total) : 'Total' }}</small>
      </div>
    </div>
    <ul class="legend">
      <li v-for="i in items" :key="i.nama" @mouseenter="hover = i.nama" @mouseleave="hover = null">
        <i :style="{ background: i.warna }" /><span>{{ i.nama }}</span><b>{{ persen(total ? i.nilai / total : 0) }}</b>
      </li>
    </ul>
  </div>
</template>
