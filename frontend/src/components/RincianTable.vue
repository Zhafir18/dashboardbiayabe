<script setup>
import { computed, ref } from 'vue'
import { penuh, persen } from '../format'
const props = defineProps({ rows: Array, total: Number })
const cari = ref('')
const urut = ref({ key: 'nilai', arah: -1 })
const kolom = [['kategori', 'Kategori'], ['akun', 'Akun'], ['nilai', 'Nilai'], ['porsi', 'Porsi']]
const max = computed(() => Math.max(1, ...props.rows.map(r => r.nilai)))
const hasil = computed(() => {
  const q = cari.value.trim().toLowerCase()
  const { key, arah } = urut.value
  const k = key === 'porsi' ? 'nilai' : key
  return props.rows.filter(r => !q || `${r.kategori} ${r.akun}`.toLowerCase().includes(q))
    .sort((a, b) => arah * (k === 'nilai' ? a.nilai - b.nilai : a[k].localeCompare(b[k], 'id')))
})
function urutkan(key) {
  urut.value = urut.value.key === key ? { key, arah: -urut.value.arah } : { key, arah: key === 'nilai' || key === 'porsi' ? -1 : 1 }
}
</script>

<template>
  <section class="card">
    <div class="table-head">
      <h2>Rincian per akun <em>{{ hasil.length }} akun</em></h2>
      <input v-model="cari" type="search" placeholder="Cari kategori atau akun…" aria-label="Cari kategori atau akun">
    </div>
    <div class="scroll">
      <table>
        <thead><tr>
          <th v-for="[key, label] in kolom" :key="key" :class="[{ num: key === 'nilai' }, 'kolom-' + key]"
            :aria-sort="urut.key === key ? (urut.arah > 0 ? 'ascending' : 'descending') : 'none'">
            <button type="button" @click="urutkan(key)">{{ label }} {{ urut.key === key ? (urut.arah > 0 ? '▲' : '▼') : '' }}</button>
          </th>
        </tr></thead>
        <tbody>
          <tr v-for="r in hasil" :key="r.kategori + r.akun">
            <td class="kolom-kategori">{{ r.kategori }}</td><td>{{ r.akun }}<small class="sub">{{ r.kategori }}</small></td>
            <td class="num">{{ penuh(r.nilai) }}</td>
            <td class="share kolom-porsi"><span class="meter"><span :style="{ width: r.nilai / max * 100 + '%' }" /></span>{{ persen(total ? r.nilai / total : 0) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!hasil.length" class="empty">Tidak ada akun yang cocok dengan “{{ cari }}”.</p>
    </div>
  </section>
</template>
