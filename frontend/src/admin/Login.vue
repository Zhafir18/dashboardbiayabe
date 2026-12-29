<script setup>
import { ref } from 'vue'
import { api, pengguna } from '../api'
import { gelap, gantiTema } from '../tema'
import Ikon from './Ikon.vue'
const username = ref('')
const password = ref('')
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
</script>

<template>
  <div class="masuk">
    <button type="button" class="tbl tbl-tema" :aria-label="gelap ? 'Mode terang' : 'Mode gelap'" @click="gantiTema"><Ikon :n="gelap ? 'matahari' : 'bulan'" /></button>
    <form class="kotak" @submit.prevent="masuk">
      <div><h1>Biaya Operasional</h1><p class="redup">Masuk untuk melihat dan mengisi data.</p></div>
      <label>Username<input v-model="username" autocomplete="username" required maxlength="100"></label>
      <label>Password<input v-model="password" type="password" autocomplete="current-password" required maxlength="200"></label>
      <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
      <button type="submit" class="tbl utama" :disabled="sibuk"><Ikon n="masuk" />Masuk</button>
    </form>
  </div>
</template>
