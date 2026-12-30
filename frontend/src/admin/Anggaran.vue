<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '../api'
import { ketikRupiah, keAngka, persen, rp } from '../format'
import PosIcon from '../components/PosIcon.vue'
import Ikon from './Ikon.vue'
import Laci from './Laci.vue'
import Pilih from './Pilih.vue'

const kini = new Date().getFullYear()
const tahun = ref(kini)
const daftarTahun = Array.from({ length: 6 }, (_, i) => kini + 1 - i)
const data = ref([])
const galat = ref('')
const form = ref(null)
const info = ref('')

async function muat() {
  const t = tahun.value
  try {
    const d = await api('GET', `/anggaran?tahun=${t}`)
    if (t === tahun.value) { data.value = d; galat.value = '' }
  } catch (e) { galat.value = e.message }
}
watch(tahun, muat)
onMounted(muat)

const berisi = computed(() => data.value.filter(d => d.anggaran))
const jumlah = k => berisi.value.reduce((a, d) => a + d[k], 0)
const total = computed(() => ({ anggaran: jumlah('anggaran'), realisasi: jumlah('realisasi') }))
const sisa = computed(() => total.value.anggaran - total.value.realisasi)
const status = d => {
  if (!d.anggaran) return ['Belum diisi', 'mati']
  const r = d.realisasi / d.anggaran
  return r > 1 ? ['Melebihi', 'w5'] : r >= 0.8 ? ['Hampir habis', 'w3'] : ['Aman', 'w2']
}
const minus = v => (v < 0 ? '−' : '') + 'Rp ' + rp(Math.abs(v))

const buka = () => {
  info.value = ''
  form.value = data.value.map(d => ({ posId: d.posId, pos: d.pos, nominal: d.anggaran ? rp(d.anggaran) : '' }))
}
async function salin() {
  const lalu = new Map((await api('GET', `/anggaran?tahun=${tahun.value - 1}`).catch(() => [])).map(d => [d.posId, d.anggaran]))
  let n = 0
  for (const f of form.value) if (!f.nominal && lalu.get(f.posId)) { f.nominal = rp(lalu.get(f.posId)); n++ }
  info.value = n ? `${n} pos yang masih kosong diisi dari anggaran ${tahun.value - 1}. Belum tersimpan.` : `Tidak ada anggaran ${tahun.value - 1} yang bisa disalin.`
}
async function simpan() {
  await api('PUT', '/anggaran', { tahun: tahun.value, isi: form.value.map(f => ({ posId: f.posId, nominal: keAngka(f.nominal) })) })
  muat()
}
</script>

<template>
  <header class="kepala">
    <div><h1>Anggaran</h1><p class="redup">Bandingkan anggaran setahun dengan biaya yang sudah tercatat.</p></div>
    <div class="aksi">
      <Pilih v-model="tahun" label="Tahun" sembunyi-label :options="daftarTahun.map(t => ({ value: t, label: String(t) }))" />
      <button type="button" class="tbl utama" :disabled="!data.length" @click="buka"><Ikon n="ubah" />Atur anggaran</button>
    </div>
  </header>
  <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
  <div class="angka">
    <div class="kartu stat w0"><i class="keping"><Ikon n="sasaran" :u="22" /></i><div><p class="redup">Total anggaran {{ tahun }}</p><strong>Rp {{ rp(total.anggaran) }}</strong></div></div>
    <div class="kartu stat w1"><i class="keping"><Ikon n="uang" :u="22" /></i><div><p class="redup">Realisasi pos yang dianggarkan</p><strong>Rp {{ rp(total.realisasi) }}</strong></div></div>
    <div class="kartu stat" :class="sisa < 0 ? 'w5' : 'w2'"><i class="keping"><Ikon n="rata" :u="22" /></i><div><p class="redup">{{ sisa < 0 ? 'Melebihi anggaran' : 'Sisa anggaran' }}</p><strong>{{ minus(sisa) }}</strong></div></div>
  </div>
  <div class="kartu tabel anggaran">
    <table>
      <thead><tr><th>Pos biaya</th><th class="num">Anggaran (Rp)</th><th class="num">Realisasi (Rp)</th><th class="num">Sisa (Rp)</th><th>Terpakai</th><th>Status</th></tr></thead>
      <tbody>
        <tr v-for="d in data" :key="d.posId">
          <td><span class="orang"><i class="keping" :class="`w${d.posId % 6}`"><PosIcon :name="d.pos" /></i><b>{{ d.pos }}</b></span></td>
          <td class="num">{{ d.anggaran ? rp(d.anggaran) : '-' }}</td>
          <td class="num">{{ rp(d.realisasi) }}</td>
          <td class="num" :class="{ galat: d.anggaran && d.realisasi > d.anggaran }">{{ d.anggaran ? minus(d.anggaran - d.realisasi).replace('Rp ', '') : '-' }}</td>
          <td><span v-if="d.anggaran" class="pakai" :class="status(d)[1]"><i><u :style="{ width: Math.min(100, d.realisasi / d.anggaran * 100) + '%' }" /></i>{{ persen(d.realisasi / d.anggaran) }}</span><span v-else class="redup">-</span></td>
          <td><span class="lencana" :class="status(d)[1]">{{ status(d)[0] }}</span></td>
        </tr>
      </tbody>
    </table>
  </div>

  <Laci v-if="form" :judul="`Atur anggaran ${tahun}`" :kirim="simpan" @tutup="form = null">
    <p class="redup">Isi anggaran setahun per pos. Kosongkan kalau tidak ada anggarannya.</p>
    <button type="button" class="tbl" @click="salin"><Ikon n="salin" :u="16" />Salin dari {{ tahun - 1 }}</button>
    <p v-if="info" class="redup" role="status">{{ info }}</p>
    <label v-for="f in form" :key="f.posId">{{ f.pos }}<input :value="f.nominal" inputmode="numeric" placeholder="0" @input="f.nominal = ketikRupiah($event, 14)"></label>
  </Laci>
</template>
