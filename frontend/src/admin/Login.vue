<script setup>
import { ref } from 'vue'
import { api, pengguna } from '../api'
import { gelap, gantiTema } from '../tema'
import Ikon from './Ikon.vue'
const username = ref('')
const password = ref('')
const lihat = ref(false)
const galat = ref('')
const sibuk = ref(false)
async function masuk() {
  sibuk.value = true
  galat.value = ''
  try {
    pengguna.value = await api('POST', '/auth/login', { username: username.value.trim(), password: password.value })
  } catch (e) { galat.value = e.message }
  password.value = ''
  sibuk.value = false
}
const fitur = [
  ['chart', 'Dashboard ringkas', 'Tren, komposisi, dan rincian tiap pos biaya'],
  ['trx', 'Pencatatan transaksi', 'Input pengeluaran per pos dan anak pos'],
  ['perisai', 'Akses terkendali', 'Peran admin dan operator dengan jejak aktivitas']
]
</script>

<template>
  <div class="masuk">
    <aside class="panel">
      <div class="merek"><span class="logo"><Ikon n="logo" :u="22" /></span>Biaya Operasional</div>
      <div class="sambutan">
        <h2>Kendalikan biaya operasional dalam satu layar</h2>
        <ul>
          <li v-for="[ik, judul, ket] in fitur" :key="ik"><span class="logo"><Ikon :n="ik" /></span><div><b>{{ judul }}</b><small>{{ ket }}</small></div></li>
        </ul>
      </div>
      <svg class="hias" viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true">
        <path class="luas" d="M0 160C60 150 90 100 150 112S250 170 310 130 410 50 470 74 560 60 600 30V200H0Z" />
        <path class="garis" d="M0 160C60 150 90 100 150 112S250 170 310 130 410 50 470 74 560 60 600 30" />
      </svg>
    </aside>

    <section class="sisi">
      <button type="button" class="tbl tbl-tema" :aria-label="gelap ? 'Mode terang' : 'Mode gelap'" @click="gantiTema"><Ikon :n="gelap ? 'matahari' : 'bulan'" /></button>
      <form class="kotak" @submit.prevent="masuk">
        <div>
          <h1>Selamat datang</h1>
          <p class="redup">Masuk dengan akun yang diberikan admin.</p>
        </div>
        <label>Username
          <span class="medan"><Ikon n="orang" /><input v-model="username" autocomplete="username" required maxlength="100" placeholder="Username Anda"></span>
        </label>
        <label>Password
          <span class="medan"><Ikon n="kunci" /><input v-model="password" :type="lihat ? 'text' : 'password'" autocomplete="current-password" required maxlength="200" placeholder="Password Anda">
            <button type="button" class="tbl-ikon" :aria-label="lihat ? 'Sembunyikan password' : 'Tampilkan password'" :aria-pressed="lihat" @click="lihat = !lihat"><Ikon :n="lihat ? 'tutupmata' : 'mata'" /></button>
          </span>
        </label>
        <p v-if="galat" class="peringatan" role="alert"><Ikon n="awas" />{{ galat }}</p>
        <button type="submit" class="tbl utama" :disabled="sibuk"><Ikon n="masuk" />{{ sibuk ? 'Memeriksa…' : 'Masuk' }}</button>
        <p class="redup bantuan">Lupa password? Hubungi admin untuk mengatur ulang.</p>
      </form>
    </section>
  </div>
</template>
