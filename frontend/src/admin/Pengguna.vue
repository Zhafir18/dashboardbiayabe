<script setup>
import Pilih from './Pilih.vue'
import { onMounted, ref } from 'vue'
import { api } from '../api'
import Ikon from './Ikon.vue'
import Laci from './Laci.vue'

const daftar = ref([])
const galat = ref('')
const form = ref(null)
async function muat() {
  try { daftar.value = await api('GET', '/pengguna') } catch (e) { galat.value = e.message }
}
onMounted(muat)

const buka = u => (form.value = u
  ? { id: u.id, username: u.username, nama: u.nama, peran: u.peran, aktif: u.aktif, password: '', asal: u }
  : { username: '', nama: '', peran: 'operator', password: '' })
async function simpan() {
  const { id, username, asal, password, ...isi } = form.value
  if (!id) await api('POST', '/pengguna', { username, password, ...isi })
  else {
    // hanya kirim yang berubah: mengubah peran/status/password mengeluarkan sesi pengguna itu
    const ubah = Object.fromEntries(Object.entries(isi).filter(([k, v]) => v !== asal[k]))
    if (password) ubah.password = password
    await api('PATCH', `/pengguna/${id}`, ubah)
  }
  muat()
}
</script>

<template>
  <header class="kepala">
    <div><h1>Pengguna</h1><p class="redup">Admin mengelola semuanya. Operator mengisi transaksi, dan hanya bisa mengubah miliknya sendiri.</p></div>
    <button type="button" class="tbl utama" @click="buka()"><Ikon n="plus" />Tambah pengguna</button>
  </header>
  <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
  <div class="kartu tabel">
    <table>
      <thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>
        <tr v-for="u in daftar" :key="u.id">
          <td><span class="orang"><span class="avatar" :class="`w${u.id % 6}`" aria-hidden="true">{{ u.nama.charAt(0).toUpperCase() }}</span><b>{{ u.nama }}</b></span></td><td class="redup">{{ u.username }}</td>
          <td><span class="lencana" :class="u.peran === 'admin' ? 'w4' : 'w1'">{{ u.peran === 'admin' ? 'Admin' : 'Operator' }}</span></td>
          <td><span class="lencana" :class="u.aktif ? 'w2' : 'mati'">{{ u.aktif ? '● Aktif' : '○ Nonaktif' }}</span></td>
          <td><button type="button" class="tbl-ikon" aria-label="Ubah" title="Ubah" @click="buka(u)"><Ikon n="ubah" /></button></td>
        </tr>
      </tbody>
    </table>
  </div>

  <Laci v-if="form" :judul="form.id ? 'Ubah pengguna' : 'Tambah pengguna'" :kirim="simpan" @tutup="form = null">
    <label>Nama<input v-model="form.nama" required maxlength="100"></label>
    <label>Username<input v-model="form.username" required pattern="[a-z0-9._\-]{3,50}" :disabled="!!form.id" autocomplete="off" title="3-50 huruf kecil, angka, titik, garis"></label>
    <label>{{ form.id ? 'Password baru (kosongkan jika tidak diganti)' : 'Password' }}<input v-model="form.password" type="password" autocomplete="new-password" :required="!form.id" minlength="12" maxlength="72"></label>
    <Pilih v-model="form.peran" label="Peran" :options="[{ value: 'operator', label: 'Operator' }, { value: 'admin', label: 'Admin' }]" />
    <Pilih v-if="form.id" v-model="form.aktif" label="Status" :options="[{ value: true, label: 'Aktif' }, { value: false, label: 'Nonaktif' }]" />
  </Laci>
</template>
