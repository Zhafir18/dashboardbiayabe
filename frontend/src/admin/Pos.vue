<script setup>
import Pilih from './Pilih.vue'
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import PosIcon from '../components/PosIcon.vue'
import Ikon from './Ikon.vue'
import Laci from './Laci.vue'

const pos = ref([])
const galat = ref('')
const form = ref(null)
const pilih = ref(null)
const terpilih = computed(() => pos.value.find(p => p.id === pilih.value) ?? pos.value[0])
const jumlahAnak = computed(() => pos.value.reduce((a, p) => a + p.akun.length, 0))
async function muat() {
  try { pos.value = await api('GET', '/pos') } catch (e) { galat.value = e.message }
}
onMounted(muat)

const judul = computed(() => ({ pos: 'Tambah pos biaya', anak: 'Tambah anak pos', ubah: 'Ubah anak pos' })[form.value?.jenis])
async function simpan() {
  const f = form.value
  if (f.jenis === 'pos') pilih.value = (await api('POST', '/pos', { nama: f.nama.trim() })).id
  else if (f.jenis === 'anak') await api('POST', '/akun', { posId: f.posId, nama: f.nama.trim() })
  else await api('PATCH', `/akun/${f.id}`, { nama: f.nama.trim(), aktif: f.aktif })
  muat()
}
</script>

<template>
  <header class="kepala">
    <div><h1>Pos biaya</h1><p class="redup">{{ pos.length }} pos, {{ jumlahAnak }} anak pos. Pilih pos untuk melihat anak posnya.</p></div>
    <button type="button" class="tbl utama" @click="form = { jenis: 'pos', nama: '' }"><Ikon n="plus" />Tambah pos</button>
  </header>
  <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
  <div v-if="terpilih" class="induk-anak">
    <div class="kartu daftar" role="group" aria-label="Daftar pos biaya">
      <button v-for="p in pos" :key="p.id" type="button" :aria-current="p.id === terpilih.id ? 'true' : undefined" @click="pilih = p.id">
        <i class="keping" :class="`w${p.id % 6}`"><PosIcon :name="p.nama" /></i>
        <span>{{ p.nama }}</span>
        <b>{{ p.akun.length }}</b>
      </button>
    </div>
    <section class="kartu tabel rincian">
      <div class="atas">
        <div><h2>{{ terpilih.nama }}</h2><p class="redup">{{ terpilih.akun.filter(a => a.aktif).length }} aktif dari {{ terpilih.akun.length }} anak pos</p></div>
        <button type="button" class="tbl" @click="form = { jenis: 'anak', posId: terpilih.id, induk: terpilih.nama, nama: '' }"><Ikon n="plus" :u="16" />Tambah anak pos</button>
      </div>
      <table>
        <thead><tr><th class="no">No</th><th>Nama anak pos</th><th>Status</th><th class="num">Aksi</th></tr></thead>
        <tbody>
          <tr v-for="(a, i) in terpilih.akun" :key="a.id">
            <td class="no redup">{{ i + 1 }}</td><td>{{ a.nama }}</td>
            <td><span class="lencana" :class="a.aktif ? 'w2' : 'mati'">{{ a.aktif ? 'Aktif' : 'Nonaktif' }}</span></td>
            <td class="num"><button type="button" class="tbl-ikon" :aria-label="`Ubah ${a.nama}`" title="Ubah" @click="form = { jenis: 'ubah', ...a }"><Ikon n="ubah" /></button></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!terpilih.akun.length" class="kosong">Belum ada anak pos.</p>
    </section>
  </div>

  <Laci v-if="form" :judul="judul" :kirim="simpan" @tutup="form = null">
    <p v-if="form.induk" class="redup">Pos: {{ form.induk }}</p>
    <label>{{ form.jenis === 'pos' ? 'Nama pos biaya' : 'Nama anak pos' }}<input v-model="form.nama" required maxlength="100"></label>
    <Pilih v-if="form.jenis === 'ubah'" v-model="form.aktif" label="Status" :options="[{ value: true, label: 'Aktif' }, { value: false, label: 'Nonaktif' }]" />
  </Laci>
</template>
