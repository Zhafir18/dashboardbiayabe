<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { api } from '../api'
import { rp, tgl } from '../format'
import Pilih from './Pilih.vue'

const KELOMPOK = { transaksi: ['Transaksi', 'w0'], pos: ['Pos biaya', 'w4'], anggaran: ['Anggaran', 'w2'], pengguna: ['Pengguna', 'w3'], akses: ['Akses', 'mati'] }
const filter = reactive({ kelompok: '', penggunaId: '' })
const halaman = ref(1)
const hasil = ref({ data: [], total: 0, perHalaman: 25 })
const orang = ref([])
const galat = ref('')
const jumlahHalaman = computed(() => Math.max(1, Math.ceil(hasil.value.total / hasil.value.perHalaman)))

let urutan = 0
async function muat() {
  const ini = ++urutan
  const q = new URLSearchParams({ halaman: halaman.value })
  for (const [k, v] of Object.entries(filter)) if (v) q.set(k, v)
  try {
    const r = await api('GET', `/riwayat?${q}`)
    if (ini === urutan) { hasil.value = r; galat.value = '' }
  } catch (e) { galat.value = e.message }
}
watch(filter, () => (halaman.value === 1 ? muat() : (halaman.value = 1)))
watch(halaman, muat)
onMounted(async () => {
  muat()
  try { orang.value = await api('GET', '/pengguna') } catch (e) { galat.value = e.message }
})

const waktu = v => new Date(v).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const uang = v => 'Rp ' + rp(v)
const KOLOM = { tanggal: ['Tanggal', tgl], pos: ['Pos biaya'], akun: ['Anak pos'], nominal: ['Nominal', uang], keterangan: ['Keterangan', v => v || '(kosong)'], nama: ['Nama'], peran: ['Peran', v => (v === 'admin' ? 'Admin' : 'Operator')], aktif: ['Status', v => (v ? 'Aktif' : 'Nonaktif')] }
const beda = ({ sebelum, sesudah }) => Object.entries(KOLOM)
  .filter(([k]) => k in sesudah && sebelum[k] !== sesudah[k])
  .map(([k, [nama, f = String]]) => `${nama}: ${f(sebelum[k])} → ${f(sesudah[k])}`)
const trx = d => [`${d.akun}, ${uang(d.nominal)}, ${tgl(d.tanggal)}`, d.keterangan].filter(Boolean)
const URAIAN = {
  'transaksi-dibuat': d => ['Menambah transaksi', trx(d)],
  'transaksi-diubah': d => [`Mengubah transaksi ${d.sebelum.akun}`, beda(d)],
  'transaksi-dihapus': d => ['Menghapus transaksi', trx(d)],
  'transaksi-diimpor': d => [`Mengimpor ${rp(d.jumlah)} transaksi dari Excel`, ['Total ' + uang(d.nominal)]],
  'transaksi-diekspor': d => [`Mengekspor ${rp(d.jumlah)} transaksi ke Excel`, []],
  'pos-pos-dibuat': d => [`Menambah pos ${d.nama}`, []],
  'pos-anak-dibuat': d => [`Menambah anak pos ${d.nama}`, [`Di pos ${d.pos}`]],
  'pos-anak-diubah': d => [`Mengubah anak pos ${d.sebelum.nama}`, beda(d)],
  'anggaran-diubah': d => [`Mengubah anggaran ${d.tahun}`, d.perubahan.map(p => `${p.pos}: ${uang(p.sebelum)} → ${uang(p.sesudah)}`)],
  'pengguna-dibuat': d => [`Menambah pengguna ${d.nama}`, [`${d.username}, ${KOLOM.peran[1](d.peran)}`]],
  'pengguna-diubah': d => [`Mengubah pengguna ${d.sebelum.nama}`, [...beda(d), ...(d.passwordDiganti ? ['Password diganti'] : [])]],
  'akses-masuk': d => ['Masuk', d.ip ? [`Dari ${d.ip}`] : []],
  'akses-keluar': () => ['Keluar', []],
  'akses-ganti-password': () => ['Mengganti password sendiri', []]
}
const baris = computed(() => hasil.value.data.map(r => {
  const [judul, rinci] = URAIAN[`${r.kelompok}-${r.aksi}`]?.(r.data) ?? [`${r.kelompok} ${r.aksi}`, []]
  return { ...r, judul, rinci: rinci.length || !r.data.sebelum ? rinci : ['Disimpan tanpa perubahan'] }
}))
</script>

<template>
  <header class="kepala">
    <div><h1>Riwayat perubahan</h1><p class="redup">Siapa mengubah apa, dan kapan. Tidak bisa diubah atau dihapus dari aplikasi.</p></div>
  </header>
  <div class="kartu saring">
    <Pilih v-model="filter.kelompok" label="Jenis" sembunyi-label :options="[{ value: '', label: 'Semua jenis' }, ...Object.entries(KELOMPOK).map(([value, [label]]) => ({ value, label }))]" />
    <Pilih v-model="filter.penggunaId" class="lebar" label="Pengguna" sembunyi-label :options="[{ value: '', label: 'Semua pengguna' }, ...orang.map(o => ({ value: o.id, label: o.nama }))]" />
  </div>
  <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
  <div class="kartu tabel riwayat">
    <table>
      <thead><tr><th>Waktu</th><th>Pengguna</th><th>Jenis</th><th>Kegiatan</th></tr></thead>
      <tbody>
        <tr v-for="r in baris" :key="r.id">
          <td class="rapat redup">{{ waktu(r.waktu) }}</td>
          <td><span class="orang"><span class="avatar" :class="`w${r.penggunaId % 6}`" aria-hidden="true">{{ r.pengguna.charAt(0).toUpperCase() }}</span>{{ r.pengguna }}</span></td>
          <td><span class="lencana" :class="KELOMPOK[r.kelompok][1]">{{ KELOMPOK[r.kelompok][0] }}</span></td>
          <td>
            <b>{{ r.judul }}</b>
            <small v-for="(t, i) in r.rinci.slice(0, 4)" :key="i" class="redup">{{ t }}</small>
            <details v-if="r.rinci.length > 4"><summary>{{ r.rinci.length - 4 }} lainnya</summary><small v-for="(t, i) in r.rinci.slice(4)" :key="i" class="redup">{{ t }}</small></details>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!hasil.data.length" class="kosong">Belum ada riwayat untuk filter ini.</p>
  </div>
  <div v-if="jumlahHalaman > 1" class="halaman">
    <button type="button" class="tbl" :disabled="halaman <= 1" @click="halaman--">Sebelumnya</button>
    <span class="redup">Halaman {{ halaman }} dari {{ jumlahHalaman }}</span>
    <button type="button" class="tbl" :disabled="halaman >= jumlahHalaman" @click="halaman++">Berikutnya</button>
  </div>
</template>
