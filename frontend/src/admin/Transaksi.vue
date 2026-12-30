<script setup>
import Pilih from './Pilih.vue'
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { api } from '../api'
import { bulan } from '../data'
import { buatExcel, unduh } from '../excel'
import { keAngka, ketikRupiah, rp, tgl } from '../format'
import Ikon from './Ikon.vue'
import Impor from './Impor.vue'
import Laci from './Laci.vue'

const sekarang = new Date()
const filter = reactive({ tahun: sekarang.getFullYear(), bulan: sekarang.getMonth() + 1, posId: '', q: '' })
const urut = reactive({ kolom: 'tanggal', arah: 'desc' })
const halaman = ref(1)
const hasil = ref({ data: [], total: 0, totalNominal: 0, perHalaman: 25 })
const pos = ref([])
const galat = ref('')
const form = ref(null)
const hapus = ref(null)
const impor = ref(false)
const berhasil = ref('')
const tersimpan = ref(0) // jumlah yang disimpan lewat "Simpan & tambah lagi"
const elNominal = ref(null)

const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const warna = id => `w${id % 6}`
const rataRata = computed(() => (hasil.value.total ? Math.round(hasil.value.totalNominal / hasil.value.total) : 0))
const jumlahHalaman = computed(() => Math.max(1, Math.ceil(hasil.value.total / hasil.value.perHalaman)))
const daftarTahun = Array.from({ length: 6 }, (_, i) => sekarang.getFullYear() + 1 - i)
const anak = computed(() => pos.value.find(p => p.id === form.value?.posId)?.akun.filter(a => a.aktif || a.id === form.value.akunId) ?? [])

const kueri = tambahan => {
  const q = new URLSearchParams({ urut: urut.kolom, arah: urut.arah, ...tambahan })
  for (const [k, v] of Object.entries(filter)) if (v) q.set(k, v)
  return q
}
const KOLOM = [['tanggal', 'Tanggal'], ['pos', 'Pos biaya'], ['akun', 'Anak pos'], ['keterangan', 'Keterangan'], ['nominal', 'Nominal (Rp)']]
const urutkan = k => Object.assign(urut, urut.kolom === k
  ? { arah: urut.arah === 'asc' ? 'desc' : 'asc' }
  : { kolom: k, arah: ['tanggal', 'nominal'].includes(k) ? 'desc' : 'asc' })

let urutan = 0
async function muat() {
  const ini = ++urutan
  try {
    const r = await api('GET', `/transaksi?${kueri({ halaman: halaman.value })}`)
    if (ini !== urutan) return // jawaban lama diabaikan
    hasil.value = r
    galat.value = ''
    if (halaman.value > jumlahHalaman.value) halaman.value = jumlahHalaman.value
  } catch (e) { galat.value = e.message }
}
watch([filter, urut], () => (halaman.value === 1 ? muat() : (halaman.value = 1)))
watch(halaman, muat)
onMounted(async () => {
  muat()
  try { pos.value = await api('GET', '/pos') } catch (e) { galat.value = e.message }
})

const buka = t => {
  tersimpan.value = 0
  form.value = t
    ? { id: t.id, tanggal: t.tanggal, posId: t.posId, akunId: t.akunId, nominal: rp(t.nominal), keterangan: t.keterangan }
    : { tanggal: hariIni(), posId: '', akunId: '', nominal: '', keterangan: '' }
}
// biaya yang berulang: isi sama, tanggal hari ini, tersimpan sebagai transaksi baru
function gandakan(t) {
  buka(t)
  const { id, ...isi } = form.value
  const aktif = pos.value.some(p => p.akun.some(a => a.id === t.akunId && a.aktif))
  form.value = { ...isi, tanggal: hariIni(), akunId: aktif ? t.akunId : '' }
}
async function simpan(lagi) {
  if (!form.value.akunId) throw new Error('Pilih pos biaya dan anak pos dulu')
  const { id, posId, nominal, ...isi } = form.value
  await api(id ? 'PATCH' : 'POST', id ? `/transaksi/${id}` : '/transaksi', { ...isi, nominal: keAngka(nominal) })
  muat()
  if (!lagi) return
  tersimpan.value++
  Object.assign(form.value, { nominal: '', keterangan: '' })
  await nextTick()
  elNominal.value.focus()
}
const mengekspor = ref(false)
async function ekspor() {
  mengekspor.value = true
  berhasil.value = ''
  try {
    const data = await api('GET', `/transaksi/ekspor?${kueri()}`)
    const nama = ['transaksi', filter.tahun, filter.bulan && String(filter.bulan).padStart(2, '0')].filter(Boolean).join('-')
    unduh(`${nama}.xlsx`, buatExcel([{
      nama: 'Transaksi', total: 4,
      kolom: [{ judul: 'Tanggal', lebar: 14, jenis: 'tanggal' }, { judul: 'Pos Biaya', lebar: 32 }, { judul: 'Anak Pos', lebar: 34 }, { judul: 'Keterangan', lebar: 44 }, { judul: 'Nominal', lebar: 20, jenis: 'angka' }, { judul: 'Dicatat oleh', lebar: 22 }],
      baris: data.map(d => [d.tanggal, d.pos, d.akun, d.keterangan, d.nominal, d.oleh])
    }]))
    galat.value = ''
    berhasil.value = `${rp(data.length)} transaksi diekspor ke ${nama}.xlsx.`
  } catch (e) { galat.value = e.message }
  mengekspor.value = false
}
function selesaiImpor(pesan) {
  berhasil.value = pesan
  muat()
}
async function buang() {
  await api('DELETE', `/transaksi/${hapus.value.id}`)
  muat()
}
</script>

<template>
  <header class="kepala">
    <div><h1>Transaksi</h1><p class="redup">Catat pengeluaran; dashboard terhitung otomatis.</p></div>
    <div class="aksi">
      <button type="button" class="tbl" :disabled="!pos.length" @click="berhasil = '', impor = true"><Ikon n="unggah" />Impor</button>
      <button type="button" class="tbl" :disabled="!hasil.total || mengekspor" title="Sesuai filter yang dipilih" @click="ekspor"><Ikon n="unduh" />Ekspor</button>
      <button type="button" class="tbl utama" @click="buka()"><Ikon n="plus" />Tambah transaksi</button>
    </div>
  </header>
  <div class="kartu saring">
    <Pilih v-model="filter.tahun" label="Tahun" sembunyi-label :options="[{ value: '', label: 'Semua tahun' }, ...daftarTahun.map(t => ({ value: t, label: String(t) }))]" />
    <Pilih v-model="filter.bulan" label="Bulan" sembunyi-label :options="[{ value: '', label: 'Semua bulan' }, ...bulan.map((b, i) => ({ value: i + 1, label: b }))]" />
    <Pilih v-model="filter.posId" class="lebar" label="Pos biaya" sembunyi-label :options="[{ value: '', label: 'Semua pos biaya' }, ...pos.map(p => ({ value: p.id, label: p.nama }))]" />
    <span class="medan"><Ikon n="cari" /><input v-model.lazy="filter.q" type="search" aria-label="Cari" placeholder="Cari keterangan atau anak pos, lalu Enter" maxlength="100"></span>
  </div>
  <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
  <p v-if="berhasil" class="berhasil" role="status"><Ikon n="cek" />{{ berhasil }}</p>
  <div class="angka">
    <div class="kartu stat w0"><i class="keping"><Ikon n="uang" :u="22" /></i><div><p class="redup">Total sesuai filter</p><strong>Rp {{ rp(hasil.totalNominal) }}</strong></div></div>
    <div class="kartu stat w1"><i class="keping"><Ikon n="daftar" :u="22" /></i><div><p class="redup">Jumlah transaksi</p><strong>{{ rp(hasil.total) }}</strong></div></div>
    <div class="kartu stat w2"><i class="keping"><Ikon n="rata" :u="22" /></i><div><p class="redup">Rata-rata per transaksi</p><strong>Rp {{ rp(rataRata) }}</strong></div></div>
  </div>
  <div class="kartu tabel">
    <table>
      <thead><tr>
        <th v-for="[k, nama] in KOLOM" :key="k" :class="{ num: k === 'nominal' }" :aria-sort="urut.kolom === k ? (urut.arah === 'asc' ? 'ascending' : 'descending') : undefined">
          <button type="button" class="urut" :title="`Urutkan menurut ${nama}`" @click="urutkan(k)">{{ nama }}<svg viewBox="0 0 10 14" aria-hidden="true"><path class="atas" d="M1 5l4-4 4 4" /><path class="bawah" d="M1 9l4 4 4-4" /></svg></button>
        </th>
        <th>Aksi</th>
      </tr></thead>
      <tbody>
        <tr v-for="t in hasil.data" :key="t.id">
          <td class="rapat">{{ tgl(t.tanggal) }}</td><td><span class="lencana" :class="warna(t.posId)">{{ t.pos }}</span></td><td>{{ t.akun }}</td><td class="redup">{{ t.keterangan }}</td>
          <td class="num"><b>{{ rp(t.nominal) }}</b></td>
          <td class="rapat">
            <button type="button" class="tbl-ikon" aria-label="Duplikat" title="Duplikat" @click="gandakan(t)"><Ikon n="salin" /></button>
            <template v-if="t.bolehUbah">
              <button type="button" class="tbl-ikon" aria-label="Ubah" title="Ubah" @click="buka(t)"><Ikon n="ubah" /></button>
              <button type="button" class="tbl-ikon bahaya" aria-label="Hapus" title="Hapus" @click="hapus = t"><Ikon n="hapus" /></button>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!hasil.data.length" class="kosong">Belum ada transaksi untuk filter ini.</p>
  </div>
  <div v-if="jumlahHalaman > 1" class="halaman">
    <button type="button" class="tbl" :disabled="halaman <= 1" @click="halaman--">Sebelumnya</button>
    <span class="redup">Halaman {{ halaman }} dari {{ jumlahHalaman }}</span>
    <button type="button" class="tbl" :disabled="halaman >= jumlahHalaman" @click="halaman++">Berikutnya</button>
  </div>

  <Laci v-if="form" :judul="form.id ? 'Ubah transaksi' : 'Tambah transaksi'" :lanjut="form.id ? '' : 'Simpan & tambah lagi'" :kirim="simpan" @tutup="form = null">
    <p v-if="tersimpan" class="berhasil" role="status"><Ikon n="cek" />{{ tersimpan }} transaksi tersimpan. Lanjut isi berikutnya.</p>
    <label>Tanggal<input v-model="form.tanggal" type="date" required></label>
    <Pilih v-model="form.posId" label="Pos biaya" placeholder="Pilih pos" :options="pos.map(p => ({ value: p.id, label: p.nama }))" @ubah="form.akunId = ''" />
    <Pilih v-model="form.akunId" label="Anak pos" :placeholder="form.posId ? 'Pilih anak pos' : 'Pilih pos biaya dulu'" :options="anak.map(a => ({ value: a.id, label: a.nama }))" />
    <label>Nominal (Rp)<input ref="elNominal" :value="form.nominal" inputmode="numeric" required placeholder="contoh: 1.500.000" @input="form.nominal = ketikRupiah($event)"></label>
    <label>Keterangan (opsional)<input v-model="form.keterangan" maxlength="500" placeholder="contoh: BBM mobil operasional"></label>
  </Laci>
  <Laci v-if="hapus" judul="Hapus transaksi" aksi="Hapus" bahaya :kirim="buang" @tutup="hapus = null">
    <p>Hapus transaksi <b>{{ hapus.akun }}</b> tanggal {{ tgl(hapus.tanggal) }} senilai <b>Rp {{ rp(hapus.nominal) }}</b>?</p>
  </Laci>
  <Impor v-if="impor" :pos="pos" @tutup="impor = false" @selesai="selesaiImpor" />
</template>
