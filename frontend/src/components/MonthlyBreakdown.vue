<script setup>
import { computed, ref } from 'vue'
import { bulan } from '../data'
import { singkat, persen } from '../format'
import StackedChart from './StackedChart.vue'

const props = defineProps({ rows: Array, series: Array, active: Number, openable: Boolean })
defineEmits(['pick', 'open'])
const tampilan = ref('peta')
const pilihan = [['peta', 'Peta panas'], ['porsi', 'Porsi per bulan'], ['area', 'Area']]

// warna peta panas dihitung per baris, supaya kategori kecil tetap terbaca polanya
const peta = computed(() => props.rows.map(r => {
  const min = Math.min(...r.values), max = Math.max(...r.values)
  return { ...r, total: r.values.reduce((a, v) => a + v, 0),
    level: r.values.map(v => (max > min ? (v - min) / (max - min) : 0.5)) }
}))
const totalBulan = computed(() => bulan.map((_, i) => props.rows.reduce((a, r) => a + r.values[i], 0)))
const total = computed(() => totalBulan.value.reduce((a, v) => a + v, 0))
// dua rentang kepekatan, supaya angka di dalam sel tetap terbaca (kontras minimal 4,5:1)
const pekat = l => (l > 0.65 ? 88 + (l - 0.65) * 34 : 6 + l * 76) + '%'
const jt = v => Math.round(v / 1e6).toLocaleString('id-ID')
</script>

<template>
  <section class="card">
    <div class="card-head">
      <h2>Susunan biaya per bulan</h2>
      <div class="seg" role="group" aria-label="Pilih tampilan">
        <button v-for="[id, label] in pilihan" :key="id" type="button" :aria-pressed="tampilan === id" @click="tampilan = id">{{ label }}</button>
      </div>
    </div>

    <template v-if="tampilan === 'peta'">
      <p class="note">Angka dalam juta rupiah · makin pekat berarti makin tinggi dibanding bulan lain di baris yang sama</p>
      <div class="hscroll">
        <table class="heat">
          <thead><tr>
            <th />
            <th v-for="(b, i) in bulan" :key="b" :class="{ on: active === i }">
              <button type="button" @click="$emit('pick', i)">{{ b }}</button>
            </th>
            <th class="num">Total</th>
          </tr></thead>
          <tbody>
            <tr v-for="r in peta" :key="r.nama">
              <th scope="row">
                <button v-if="openable" type="button" class="link" @click="$emit('open', r.nama)">{{ r.nama }} ›</button>
                <template v-else>{{ r.nama }}</template>
              </th>
              <td v-for="(v, i) in r.values" :key="i" :class="{ off: active >= 0 && active !== i, strong: r.level[i] > 0.65 }"
                :style="{ '--p': pekat(r.level[i]) }" :title="`${r.nama}, ${bulan[i]}: ${singkat(v)}`">{{ jt(v) }}</td>
              <td class="num">{{ singkat(r.total) }}</td>
            </tr>
          </tbody>
          <tfoot><tr>
            <th scope="row">Total</th>
            <td v-for="(v, i) in totalBulan" :key="i">{{ jt(v) }}</td>
            <td class="num">{{ singkat(total) }}</td>
          </tr></tfoot>
        </table>
      </div>
    </template>

    <template v-else-if="tampilan === 'porsi'">
      <div class="legend inline">
        <span v-for="s in series" :key="s.nama"><i :style="{ background: s.warna }" />{{ s.nama }}</span>
      </div>
      <ul class="share-rows">
        <li v-for="(b, i) in bulan" :key="b">
          <button type="button" :class="{ off: active >= 0 && active !== i }" @click="$emit('pick', i)">
            <span>{{ b }}</span>
            <span class="share-bar">
              <span v-for="s in series" :key="s.nama" v-show="s.values[i]" :style="{ flexGrow: s.values[i], background: s.warna }"
                :title="`${s.nama}: ${singkat(s.values[i])} (${persen(s.values[i] / totalBulan[i])})`" />
            </span>
            <span class="num">{{ singkat(totalBulan[i]) }}</span>
          </button>
        </li>
      </ul>
    </template>

    <StackedChart v-else :series="series" :active="active" @pick="i => $emit('pick', i)" />
  </section>
</template>
