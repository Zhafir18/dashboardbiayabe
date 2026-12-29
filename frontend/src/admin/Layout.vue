<script setup>
import { computed, ref } from 'vue'
import { api, pengguna } from '../api'
import { gelap, gantiTema } from '../tema'
import Ikon from './Ikon.vue'
import Laci from './Laci.vue'
import Transaksi from './Transaksi.vue'
import Pos from './Pos.vue'
import Pengguna from './Pengguna.vue'

const props = defineProps({ rute: String })
const admin = computed(() => pengguna.value?.peran === 'admin')
const menu = computed(() => [['transaksi', 'Transaksi', 'trx'], ...(admin.value ? [['pos', 'Pos biaya', 'pos'], ['pengguna', 'Pengguna', 'user']] : [])])
const halaman = computed(() => (!admin.value ? Transaksi : { pos: Pos, pengguna: Pengguna }[props.rute] || Transaksi))

const sandi = ref(null)
const bukaSandi = () => (sandi.value = { passwordLama: '', passwordBaru: '' })
const simpanSandi = () => api('POST', '/auth/ganti-password', sandi.value)
async function keluar() {
  try { await api('POST', '/auth/logout') } catch {}
  location.hash = '#/'
  pengguna.value = null
}
</script>

<template>
  <div class="admin">
    <nav aria-label="Menu admin">
      <div class="merek"><span class="logo"><Ikon n="logo" :u="20" /></span><div>Biaya Operasional<small>Panel pengelolaan</small></div></div>
      <p class="seksi">Menu</p>
      <a v-for="[id, nama, ik] in menu" :key="id" :href="`#/${id}`" class="menu" :aria-current="rute === id ? 'page' : undefined"><Ikon :n="ik" />{{ nama }}</a>
      <a href="#/" class="menu"><Ikon n="chart" />Lihat dashboard</a>
      <button type="button" class="tbl tema" @click="gantiTema"><Ikon :n="gelap ? 'matahari' : 'bulan'" />{{ gelap ? 'Mode terang' : 'Mode gelap' }}</button>
      <div class="akun">
        <div class="siapa">
          <span class="avatar" aria-hidden="true">{{ pengguna.nama.charAt(0).toUpperCase() }}</span>
          <div><b>{{ pengguna.nama }}</b><span class="peran">{{ pengguna.peran === 'admin' ? 'Admin' : 'Operator' }}</span></div>
        </div>
        <button type="button" class="tbl" aria-label="Ganti password" @click="bukaSandi"><Ikon n="kunci" :u="16" />Ganti password</button>
        <button type="button" class="tbl keluar" aria-label="Keluar" @click="keluar"><Ikon n="keluar" :u="16" />Keluar</button>
      </div>
    </nav>
    <div class="konten"><component :is="halaman" :key="rute" /></div>

    <Laci v-if="sandi" judul="Ganti password" :kirim="simpanSandi" @tutup="sandi = null">
      <label>Password lama<input v-model="sandi.passwordLama" type="password" autocomplete="current-password" required></label>
      <label>Password baru<input v-model="sandi.passwordBaru" type="password" autocomplete="new-password" required minlength="12" maxlength="72"></label>
      <p class="redup">Minimal 12 karakter, tidak memuat username. Perangkat lain akan keluar otomatis.</p>
    </Laci>
  </div>
</template>
