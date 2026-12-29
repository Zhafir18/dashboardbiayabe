<script setup>
// panel dari kanan; <dialog> memberi fokus terkunci dan tombol Esc
import { onMounted, ref } from 'vue'
import Ikon from './Ikon.vue'
const props = defineProps({ judul: String, aksi: { type: String, default: 'Simpan' }, bahaya: Boolean, kirim: Function })
const emit = defineEmits(['tutup'])
const el = ref(null)
const galat = ref('')
const sibuk = ref(false)
onMounted(() => el.value.showModal())

async function simpan() {
  sibuk.value = true
  galat.value = ''
  try { await props.kirim(); emit('tutup') } catch (e) { galat.value = e.message }
  sibuk.value = false
}
</script>

<template>
  <dialog ref="el" class="laci" :aria-label="judul" @cancel.prevent="emit('tutup')">
    <form @submit.prevent="simpan">
      <header>
        <h2>{{ judul }}</h2>
        <button type="button" class="tbl-ikon" aria-label="Tutup" @click="emit('tutup')"><Ikon n="x" /></button>
      </header>
      <div class="isi"><slot /></div>
      <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
      <footer>
        <button type="button" class="tbl" @click="emit('tutup')">Batal</button>
        <button type="submit" class="tbl" :class="bahaya ? 'merah' : 'utama'" :disabled="sibuk"><Ikon :n="bahaya ? 'hapus' : 'cek'" />{{ aksi }}</button>
      </footer>
    </form>
  </dialog>
</template>
