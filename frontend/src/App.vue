<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { api, pengguna } from './api'
import { muatData } from './data'
import Dashboard from './Dashboard.vue'
import Login from './admin/Login.vue'
import Layout from './admin/Layout.vue'

const rute = ref(location.hash.slice(2))
const ubahRute = () => (rute.value = location.hash.slice(2))
const dicek = ref(false)
const siap = ref(false)
const galat = ref('')
const diAdmin = computed(() => ['transaksi', 'anggaran', 'pos', 'riwayat', 'pengguna'].includes(rute.value))

onMounted(async () => {
  addEventListener('hashchange', ubahRute)
  try { pengguna.value = await api('GET', '/auth/saya') } catch {}
  dicek.value = true
})
onUnmounted(() => removeEventListener('hashchange', ubahRute))

// data dashboard dimuat ulang setiap kali dibuka, supaya perubahan dari admin langsung terlihat
watch([pengguna, diAdmin], async () => {
  siap.value = false
  galat.value = ''
  if (!pengguna.value || diAdmin.value) return
  try { await muatData(); siap.value = true } catch (e) { galat.value = e.message }
})
</script>

<template>
  <template v-if="dicek">
    <Login v-if="!pengguna" />
    <Layout v-else-if="diAdmin" :rute="rute" />
    <Dashboard v-else-if="siap" />
    <p v-else class="memuat" role="status">{{ galat || 'Memuat data…' }}</p>
  </template>
</template>
