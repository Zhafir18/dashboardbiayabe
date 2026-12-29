<script setup>
import { computed } from 'vue'
import { singkat, penuh } from '../format'
const props = defineProps({ items: Array, selected: String, clickable: Boolean })
defineEmits(['pick'])
const max = computed(() => Math.max(1, ...props.items.map(i => i.nilai)))
</script>

<template>
  <ul class="barlist">
    <li v-for="i in items" :key="i.nama">
      <component :is="clickable ? 'button' : 'div'" class="row"
        :class="{ dim: selected && selected !== i.nama }"
        :title="`${i.nama}: ${penuh(i.nilai)}`" @click="clickable && $emit('pick', i.nama)">
        <span class="name">{{ i.nama }}</span>
        <span class="track"><span class="bar" :style="{ width: (i.nilai / max * 100) + '%' }" /></span>
        <span class="val">{{ singkat(i.nilai) }}</span>
      </component>
    </li>
  </ul>
</template>
