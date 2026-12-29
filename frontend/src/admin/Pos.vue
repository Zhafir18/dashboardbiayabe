<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import PosIcon from '../components/PosIcon.vue'
import Ikon from './Ikon.vue'
import Laci from './Laci.vue'

const pos = ref([])
const galat = ref('')
const form = ref(null)
const jumlahAnak = computed(() => pos.value.reduce((a, p) => a + p.akun.length, 0))
async function muat() {
  try { pos.value = await api('GET', '/pos') } catch (e) { galat.value = e.message }
}
onMounted(muat)

const judul = computed(() => ({ pos: 'Tambah pos biaya', anak: 'Tambah anak pos', ubah: 'Ubah anak pos' })[form.value?.jenis])
async function simpan() {
  const f = form.value
  if (f.jenis === 'pos') await api('POST', '/pos', { nama: f.nama.trim() })
  else if (f.jenis === 'anak') await api('POST', '/akun', { posId: f.posId, nama: f.nama.trim() })
  else await api('PATCH', `/akun/${f.id}`, { nama: f.nama.trim(), aktif: f.aktif })
  muat()
}
</script>

<template>
  <header class="kepala">
    <div><h1>Pos biaya</h1><p class="redup">{{ pos.length }} pos, {{ jumlahAnak }} anak pos. Klik anak pos untuk mengubah atau menonaktifkan; riwayatnya tetap tersimpan.</p></div>
    <button type="button" class="tbl utama" @click="form = { jenis: 'pos', nama: '' }"><Ikon n="plus" />Tambah pos</button>
  </header>
  <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
  <div class="daftar-pos">
    <section v-for="p in pos" :key="p.id" class="kartu">
      <div class="judul-pos"><i class="keping" :class="`w${p.id % 6}`"><PosIcon :name="p.nama" /></i><h2>{{ p.nama }}</h2><span class="redup">{{ p.akun.length }} anak</span></div>
      <div class="cip">
        <button v-for="a in p.akun" :key="a.id" type="button" :class="{ mati: !a.aktif }" @click="form = { jenis: 'ubah', ...a }">{{ a.nama }}<template v-if="!a.aktif"> (nonaktif)</template></button>
      </div>
      <button type="button" class="tbl putus" @click="form = { jenis: 'anak', posId: p.id, induk: p.nama, nama: '' }"><Ikon n="plus" :u="16" />Anak pos</button>
    </section>
  </div>

  <Laci v-if="form" :judul="judul" :kirim="simpan" @tutup="form = null">
    <p v-if="form.induk" class="redup">Pos: {{ form.induk }}</p>
    <label>{{ form.jenis === 'pos' ? 'Nama pos biaya' : 'Nama anak pos' }}<input v-model="form.nama" required maxlength="100"></label>
    <label v-if="form.jenis === 'ubah'">Status<select v-model="form.aktif"><option :value="true">Aktif</option><option :value="false">Nonaktif</option></select></label>
  </Laci>
</template>
