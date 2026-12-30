<script setup>
import { computed, ref } from 'vue'
import { api } from '../api'
import { bacaExcel, buatExcel, unduh } from '../excel'
import { MAKS_BARIS, uraikan } from '../impor'
import { rp, tgl } from '../format'
import Ikon from './Ikon.vue'
import Laci from './Laci.vue'

const props = defineProps({ pos: Array })
const emit = defineEmits(['tutup', 'selesai'])
const nama = ref('')
const baris = ref(null)
const galat = ref('')
const memeriksa = ref(false)
const ikutGanda = ref(false)
const TAMPIL = 200

const siap = computed(() => (baris.value ?? []).filter(b => !b.galat && (!b.ganda || ikutGanda.value)))
const bermasalah = computed(() => (baris.value ?? []).filter(b => b.galat))
const ganda = computed(() => (baris.value ?? []).filter(b => b.ganda))
const total = computed(() => siap.value.reduce((a, b) => a + b.nominal, 0))
// yang perlu perhatian ditampilkan paling atas
const urut = computed(() => [...bermasalah.value, ...ganda.value, ...(baris.value ?? []).filter(b => !b.galat && !b.ganda)])
const kirimkan = b => ({ akunId: b.akunId, tanggal: b.tanggal, nominal: b.nominal, keterangan: b.keterangan })

async function pilihBerkas(e) {
  const f = e.target.files[0]
  e.target.value = '' // supaya berkas yang sama bisa dipilih lagi setelah diperbaiki
  if (!f) return
  nama.value = f.name
  baris.value = null
  galat.value = ''
  ikutGanda.value = false
  memeriksa.value = true
  try {
    if (!/\.xlsx$/i.test(f.name)) throw new Error('Pilih berkas .xlsx. Kalau masih .xls atau .csv, buka di Excel lalu Save As > Excel Workbook.')
    if (f.size > 5e6) throw new Error('Berkas lebih dari 5 MB.')
    const hasil = uraikan(bacaExcel(await f.arrayBuffer()), props.pos)
    const sah = hasil.filter(b => !b.galat)
    if (sah.length) for (const i of (await api('POST', '/transaksi/impor', { baris: sah.map(kirimkan), periksa: true })).ganda) sah[i].ganda = true
    baris.value = hasil
  } catch (e) { galat.value = e.message }
  memeriksa.value = false
}
async function impor() {
  const { jumlah } = await api('POST', '/transaksi/impor', { baris: siap.value.map(kirimkan) })
  const t = siap.value.map(b => b.tanggal).sort()
  emit('selesai', `${rp(jumlah)} transaksi berhasil diimpor, tanggal ${tgl(t[0])} sampai ${tgl(t.at(-1))}.`)
}
function unduhContoh() {
  const anak = props.pos.flatMap(p => p.akun.filter(a => a.aktif).map(a => [p.nama, a.nama]))
  const daftarPos = [...new Set(anak.map(a => a[0]))]
  unduh('format-impor-transaksi.xlsx', buatExcel([
    {
      nama: 'Transaksi', baris: [],
      kolom: [{ judul: 'Tanggal', lebar: 14, jenis: 'tanggal' }, { judul: 'Pos Biaya', lebar: 32 }, { judul: 'Anak Pos', lebar: 34 }, { judul: 'Keterangan', lebar: 44 }, { judul: 'Nominal', lebar: 18, jenis: 'angka' }],
      pilihan: [{ kolom: 1, rumus: `'Daftar Pos'!$D$2:$D$${daftarPos.length + 1}` }, { kolom: 2, rumus: `'Daftar Pos'!$B$2:$B$${anak.length + 1}` }]
    },
    { nama: 'Daftar Pos', kolom: [{ judul: 'Pos Biaya', lebar: 32 }, { judul: 'Anak Pos', lebar: 34 }, { judul: '', lebar: 4 }, { judul: 'Pilihan Pos', lebar: 32 }], baris: anak.map((a, i) => [...a, '', daftarPos[i] ?? '']) }
  ]))
}
</script>

<template>
  <Laci judul="Impor dari Excel" lebar :aksi="siap.length ? `Impor ${rp(siap.length)} transaksi` : 'Impor'" :mati="!siap.length || memeriksa" :kirim="impor" @tutup="emit('tutup')">
    <p class="redup">Kolom yang dibaca: <b>Tanggal, Pos Biaya, Anak Pos, Keterangan, Nominal</b>. Urutan kolom bebas, maksimal {{ rp(MAKS_BARIS) }} baris. Tidak ada yang tersimpan sebelum tombol Impor ditekan.</p>
    <div class="berkas">
      <label class="tbl utama"><Ikon n="unggah" />{{ nama ? 'Ganti berkas' : 'Pilih berkas Excel' }}<input type="file" accept=".xlsx" @change="pilihBerkas"></label>
      <button type="button" class="tbl" @click="unduhContoh"><Ikon n="unduh" />Unduh format</button>
      <span v-if="nama" class="redup nama">{{ nama }}</span>
    </div>
    <p v-if="memeriksa" class="redup" role="status">Memeriksa…</p>
    <p v-if="galat" class="peringatan" role="alert"><Ikon n="awas" />{{ galat }}</p>
    <template v-if="baris">
      <div class="hitungan" role="status">
        <span class="lencana w2">{{ rp(siap.length) }} siap diimpor · Rp {{ rp(total) }}</span>
        <span v-if="ganda.length" class="lencana w3">{{ rp(ganda.length) }} sudah ada</span>
        <span v-if="bermasalah.length" class="lencana w5">{{ rp(bermasalah.length) }} bermasalah, tidak ikut diimpor</span>
      </div>
      <label v-if="ganda.length" class="centang"><input v-model="ikutGanda" type="checkbox">Tetap impor {{ rp(ganda.length) }} baris yang sama persis dengan data yang sudah ada</label>
      <div class="kartu tabel pratinjau">
        <table>
          <thead><tr><th>Baris</th><th>Tanggal</th><th>Pos / anak pos</th><th>Keterangan</th><th class="num">Nominal (Rp)</th></tr></thead>
          <tbody>
            <tr v-for="b in urut.slice(0, TAMPIL)" :key="b.no" :class="{ lewat: b.galat || (b.ganda && !ikutGanda) }">
              <td class="redup">{{ b.no }}</td><td class="rapat">{{ b.tanggal ? tgl(b.tanggal) : '-' }}</td>
              <td>{{ b.akun || '-' }}<small class="redup">{{ b.pos }}</small></td>
              <td>{{ b.keterangan }}<small v-if="b.galat" class="galat">{{ b.galat }}</small><small v-else-if="b.ganda" class="sama">sama persis dengan transaksi yang sudah ada</small></td>
              <td class="num"><b>{{ b.nominal === null ? '-' : rp(b.nominal) }}</b></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="urut.length > TAMPIL" class="redup">Menampilkan {{ TAMPIL }} dari {{ rp(urut.length) }} baris. Sisanya tetap dihitung di atas.</p>
    </template>
  </Laci>
</template>
