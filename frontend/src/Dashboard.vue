<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { transaksi, tahun, bulan } from './data'
import { singkat, penuh, persen } from './format'
import BarList from './components/BarList.vue'
import AreaChart from './components/AreaChart.vue'
import DonutChart from './components/DonutChart.vue'
import AnimNumber from './components/AnimNumber.vue'
import { vReveal } from './motion'
import PosIcon from './components/PosIcon.vue'
import DetailModal from './components/DetailModal.vue'
import MonthlyBreakdown from './components/MonthlyBreakdown.vue'
import FilterSelect from './components/FilterSelect.vue'
import RincianTable from './components/RincianTable.vue'
import ThemeToggle from './components/ThemeToggle.vue'
import Sparkline from './components/Sparkline.vue'

const th = ref(tahun[0])
const bln = ref(-1)          // -1 = semua bulan
const kat = ref('')          // '' = semua kategori

const sum = rows => rows.reduce((a, r) => a + r.nilai, 0)
const kelompok = (rows, key) => {
  const m = new Map()
  for (const r of rows) m.set(r[key], (m.get(r[key]) || 0) + r.nilai)
  return [...m].map(([nama, nilai]) => ({ nama, nilai })).sort((a, b) => b.nilai - a.nilai)
}
const cocok = (r, { tahun = th.value, bulan = bln.value, kategori = kat.value } = {}) =>
  r.tahun === tahun && (bulan < 0 || r.bulan === bulan) && (!kategori || r.kategori === kategori)

const data = computed(() => transaksi.filter(r => cocok(r)))
const total = computed(() => sum(data.value))
const lalu = computed(() => sum(transaksi.filter(r => cocok(r, { tahun: th.value - 1 }))))
const selisih = computed(() => lalu.value ? (total.value / lalu.value - 1) * 100 : null)

const perKategori = computed(() => kelompok(transaksi.filter(r => cocok(r, { kategori: '' })), 'kategori'))
const dinas = computed(() => kelompok(
  transaksi.filter(r => cocok(r, { kategori: 'Perjalanan Dinas' })), 'akun'))
const tren = computed(() => bulan.map((_, i) => sum(transaksi.filter(r => cocok(r, { bulan: i })))))
const rincian = computed(() => {
  const m = new Map()
  for (const r of data.value) {
    const k = r.kategori + '|' + r.akun
    const x = m.get(k) || { kategori: r.kategori, akun: r.akun, nilai: 0 }
    x.nilai += r.nilai
    m.set(k, x)
  }
  return [...m.values()].sort((a, b) => b.nilai - a.nilai)
})

// Tanpa filter kategori: 4 kategori terbesar. Dengan filter: 4 akun terbesar di kategori itu.
// Urutan diambil dari seluruh data, jadi warna tidak berubah saat tahun/bulan difilter.
const grup = computed(() => {
  const key = kat.value ? 'akun' : 'kategori'
  const semua = kelompok(transaksi.filter(r => !kat.value || r.kategori === kat.value), key).map(k => k.nama)
  const utama = semua.slice(0, 4)
  const hasil = utama.map((nama, i) => ({ nama, warna: `var(--c${i + 1})`, cocok: r => r[key] === nama }))
  if (semua.length > 4) hasil.push({ nama: 'Lainnya', warna: 'var(--other)', cocok: r => !utama.includes(r[key]) })
  return hasil
})
const komposisi = computed(() => grup.value.map(g => ({ ...g, nilai: sum(data.value.filter(g.cocok)) })))
const tumpuk = computed(() => grup.value.map(g => ({ ...g,
  values: bulan.map((_, i) => sum(transaksi.filter(r => cocok(r, { bulan: i }) && g.cocok(r)))) })))
const trenLalu = computed(() => tahun.includes(th.value - 1)
  ? bulan.map((_, i) => sum(transaksi.filter(r => cocok(r, { tahun: th.value - 1, bulan: i })))) : null)
const trenDinas = computed(() => bulan.map((_, i) =>
  sum(transaksi.filter(r => cocok(r, { bulan: i, kategori: 'Perjalanan Dinas' })))))
const trenAkun = computed(() => bulan.map((_, i) => sum(transaksi.filter(r =>
  cocok(r, { bulan: i }) && r.kategori === rincian.value[0]?.kategori && r.akun === rincian.value[0]?.akun))))
const totalDinas = computed(() => sum(data.value.filter(r => r.kategori === 'Perjalanan Dinas')))

const dinasTersaring = computed(() => kat.value && kat.value !== 'Perjalanan Dinas')
const berubah = computed(() => th.value !== tahun[0] || bln.value !== -1 || kat.value !== '')
function reset() { th.value = tahun[0]; bln.value = -1; kat.value = '' }

const menempel = ref(false)
const slot = ref(null)
const cekGulir = () => (menempel.value = slot.value.getBoundingClientRect().bottom < 0)
onMounted(() => addEventListener('scroll', cekGulir, { passive: true }))
onUnmounted(() => removeEventListener('scroll', cekGulir))

const baris = computed(() => {
  const key = kat.value ? 'akun' : 'kategori'
  const semua = transaksi.filter(r => r.tahun === th.value && (!kat.value || r.kategori === kat.value))
  return kelompok(semua, key).map(({ nama }) => ({ nama,
    values: bulan.map((_, i) => sum(semua.filter(r => r.bulan === i && r[key] === nama))) }))
})

const detail = ref('')     // kategori yang sedang dibuka
const periode = computed(() => (bln.value < 0 ? 'Jan–Des ' : bulan[bln.value] + ' ') + th.value)
const pilihBulan = i => (bln.value = bln.value === i ? -1 : i)
</script>

<template>
  <main>
    <header class="hero">
      <div>
        <h1>Dashboard Biaya Operasional</h1>
        <p>Periode {{ periode }}</p>
      </div>
      <div ref="slot" class="slot">
      <div class="filters" :class="{ stuck: menempel }">
        <button v-if="berubah" type="button" class="reset" @click="reset">↺ Reset</button>
        <FilterSelect v-model="th" label="Tahun" :options="tahun.map(t => ({ value: t, label: String(t) }))" />
        <FilterSelect v-model="bln" label="Bulan"
          :options="[{ value: -1, label: 'Semua' }, ...bulan.map((b, i) => ({ value: i, label: b }))]" />
        <FilterSelect v-model="kat" label="Kategori"
          :options="[{ value: '', label: 'Semua' }, ...perKategori.map(k => ({ value: k.nama, label: k.nama }))]" />
        <ThemeToggle />
        <a class="ke-admin" href="#/transaksi">Admin →</a>
      </div>
      </div>
    </header>

    <section class="kpis">
      <article class="card kpi a">
        <h2>Total biaya <i class="chip"><PosIcon name="total" /></i></h2>
        <strong :title="penuh(total)"><AnimNumber :value="total" :format="singkat" /></strong>
        <small v-if="selisih !== null">{{ selisih > 0 ? '▲' : '▼' }} {{ persen(Math.abs(selisih) / 100) }} dari {{ th - 1 }}</small>
        <small v-else>Tidak ada data pembanding</small>
        <Sparkline :values="tren" />
      </article>
      <article class="card kpi b">
        <h2>Rata-rata per bulan <i class="chip"><PosIcon name="rata" /></i></h2>
        <strong><AnimNumber :value="total / (bln < 0 ? 12 : 1)" :format="singkat" /></strong>
        <small>{{ bln < 0 ? '12 bulan' : '1 bulan' }}</small>
        <Sparkline :values="tren" />
      </article>
      <article class="card kpi c">
        <h2>Perjalanan dinas <i class="chip"><PosIcon name="Perjalanan Dinas" /></i></h2>
        <strong><template v-if="dinasTersaring">—</template><AnimNumber v-else :value="totalDinas" :format="singkat" /></strong>
        <small>{{ dinasTersaring ? 'Di luar filter kategori' : persen(total ? totalDinas / total : 0) + ' dari total' }}</small>
        <Sparkline v-if="!dinasTersaring" :values="trenDinas" />
      </article>
      <article class="card kpi d">
        <h2>Akun terbesar <i class="chip"><PosIcon name="akun" /></i></h2>
        <strong :title="penuh(rincian[0]?.nilai || 0)"><AnimNumber :value="rincian[0]?.nilai || 0" :format="singkat" /></strong>
        <small>{{ rincian[0]?.nilai ? rincian[0].akun : 'Belum ada data' }}</small>
        <Sparkline :values="trenAkun" />
      </article>
    </section>

    <section v-reveal class="card">
      <h2>Pos biaya <em>klik untuk melihat anak pos dan per bulan</em></h2>
      <p class="geser">Geser ke samping untuk melihat semua pos →</p>
      <div class="pos" :class="{ bebas: perKategori.length !== 11 }" :style="{ '--kolom': Math.ceil(perKategori.length / 2) }">
        <button v-for="(k, i) in perKategori" :key="k.nama" type="button" :style="{ '--i': i }" @click="detail = k.nama">
          <i class="chip"><PosIcon :name="k.nama" /></i>
          <span>{{ k.nama }}</span>
          <strong><AnimNumber :value="k.nilai" :format="singkat" /></strong>
          <small>Lihat rincian →</small>
        </button>
      </div>
    </section>

    <div class="two wide">
      <section v-reveal class="card">
        <h2>Tren bulanan <em>klik bulan untuk menyaring</em></h2>
        <AreaChart :now="tren" :prev="trenLalu" :year="th" :active="bln" @pick="pilihBulan" />
      </section>
      <section v-reveal class="card">
        <h2>Komposisi biaya <em v-if="kat">per akun · {{ kat }}</em></h2>
        <DonutChart :items="komposisi" />
      </section>
    </div>

    <MonthlyBreakdown v-reveal :openable="!kat" :rows="baris" :series="tumpuk" :active="bln" @pick="pilihBulan" @open="n => (detail = n)" />

    <div class="two">
      <section v-reveal class="card">
        <h2>Biaya per kategori <em>klik untuk rincian</em></h2>
        <BarList :items="perKategori" :selected="kat" clickable @pick="n => (detail = n)" />
      </section>
      <section v-reveal class="card">
        <h2>Perjalanan dinas per unit</h2>
        <p v-if="dinasTersaring" class="empty">Tidak ditampilkan karena filter kategori: {{ kat }}.</p>
        <BarList v-else :items="dinas" />
      </section>
    </div>

    <RincianTable v-reveal :rows="rincian" :total="total" />
    <DetailModal v-if="detail" :kategori="detail" :tahun="th" :bulan-aktif="bln" @close="detail = ''" />
  </main>
</template>
