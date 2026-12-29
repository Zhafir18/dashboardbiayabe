<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { transaksi, bulan } from '../data'
import { singkat, penuh, persen } from '../format'
import PosIcon from './PosIcon.vue'
import AnimNumber from './AnimNumber.vue'

const props = defineProps({ kategori: String, tahun: Number, bulanAktif: Number })
const emit = defineEmits(['close'])
const dialog = ref(null)

const anak = computed(() => {
  const m = new Map()
  for (const r of transaksi) {
    if (r.tahun !== props.tahun || r.kategori !== props.kategori) continue
    if (!m.has(r.akun)) m.set(r.akun, Array(12).fill(0))
    m.get(r.akun)[r.bulan] += r.nilai
  }
  return [...m].map(([nama, values]) => ({ nama, values,
    total: props.bulanAktif < 0 ? values.reduce((a, v) => a + v, 0) : values[props.bulanAktif] }))
    .sort((a, b) => b.total - a.total)
})
const perBulan = computed(() => bulan.map((_, i) => anak.value.reduce((a, r) => a + r.values[i], 0)))
const total = computed(() => anak.value.reduce((a, r) => a + r.total, 0))
const maxBulan = computed(() => Math.max(1, ...perBulan.value))
const periode = computed(() => (props.bulanAktif < 0 ? 'Jan–Des ' : bulan[props.bulanAktif] + ' ') + props.tahun)
const jt = v => Math.round(v / 1e6).toLocaleString('id-ID')

onMounted(async () => { await nextTick(); dialog.value.showModal() })
onUnmounted(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" class="detail" :aria-label="`Rincian ${kategori}`" @close="emit('close')"
    @click.self="emit('close')">
    <div class="detail-body">
      <header>
        <i class="chip"><PosIcon :name="kategori" /></i>
        <div>
          <h3>{{ kategori }}</h3>
          <p>{{ periode }} · {{ anak.length }} anak pos</p>
        </div>
        <strong :title="penuh(total)"><AnimNumber :value="total" :format="singkat" /></strong>
        <button type="button" class="tutup" aria-label="Tutup" @click="emit('close')">✕</button>
      </header>

      <h4>Total per bulan {{ tahun }}</h4>
      <div class="bulanan">
        <div v-for="(v, i) in perBulan" :key="i" :class="{ dim: bulanAktif >= 0 && bulanAktif !== i }">
          <small>{{ jt(v) }}</small>
          <span><i :style="{ height: (v / maxBulan * 100) + '%', '--i': i }" /></span>
          <small>{{ bulan[i] }}</small>
        </div>
      </div>

      <h4>Total per anak pos</h4>
      <ul class="anak">
        <li v-for="a in anak" :key="a.nama">
          <span>{{ a.nama }}</span>
          <span class="meter"><span :style="{ width: (anak[0].total ? a.total / anak[0].total * 100 : 0) + '%' }" /></span>
          <b>{{ singkat(a.total) }}</b>
          <small>{{ persen(total ? a.total / total : 0) }}</small>
        </li>
      </ul>

      <h4>Rincian per bulan <em>dalam juta rupiah</em></h4>
      <div class="hscroll">
        <table class="rinci">
          <thead><tr>
            <th>Anak pos</th>
            <th v-for="(b, i) in bulan" :key="b" class="num" :class="{ on: bulanAktif === i }">{{ b }}</th>
            <th class="num">Setahun</th>
          </tr></thead>
          <tbody>
            <tr v-for="a in anak" :key="a.nama">
              <th scope="row">{{ a.nama }}</th>
              <td v-for="(v, i) in a.values" :key="i" class="num" :class="{ on: bulanAktif === i }">{{ jt(v) }}</td>
              <td class="num">{{ jt(a.values.reduce((x, y) => x + y, 0)) }}</td>
            </tr>
          </tbody>
          <tfoot><tr>
            <th scope="row">Total</th>
            <td v-for="(v, i) in perBulan" :key="i" class="num" :class="{ on: bulanAktif === i }">{{ jt(v) }}</td>
            <td class="num">{{ jt(perBulan.reduce((x, y) => x + y, 0)) }}</td>
          </tr></tfoot>
        </table>
      </div>
    </div>
  </dialog>
</template>
