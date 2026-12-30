<script setup>
// panel dari kanan; <dialog> memberi fokus terkunci dan tombol Esc
import { onMounted, ref } from 'vue'
import Ikon from './Ikon.vue'
const props = defineProps({
  judul: String, aksi: { type: String, default: 'Simpan' }, bahaya: Boolean, lebar: Boolean, mati: Boolean,
  lanjut: String, // tulisan tombol kedua: simpan tanpa menutup panel
  kirim: Function
})
const emit = defineEmits(['tutup'])
const el = ref(null)
const galat = ref('')
const sibuk = ref(false)
onMounted(() => el.value.showModal())

async function simpan(tetapBuka) {
  if (sibuk.value) return
  sibuk.value = true
  galat.value = ''
  try {
    await props.kirim(tetapBuka)
    if (!tetapBuka) emit('tutup')
  } catch (e) { galat.value = e.message }
  sibuk.value = false
}
const simpanLanjut = () => el.value.querySelector('form').reportValidity() && simpan(true)
</script>

<template>
  <dialog ref="el" class="laci" :class="{ lebar }" :aria-label="judul" @cancel.prevent="emit('tutup')">
    <form @submit.prevent="simpan(false)">
      <header>
        <h2>{{ judul }}</h2>
        <button type="button" class="tbl-ikon" aria-label="Tutup" @click="emit('tutup')"><Ikon n="x" /></button>
      </header>
      <div class="isi"><slot /></div>
      <p v-if="galat" class="galat" role="alert">{{ galat }}</p>
      <footer>
        <button type="button" class="tbl" @click="emit('tutup')">Batal</button>
        <button v-if="lanjut" type="button" class="tbl" :disabled="sibuk" @click="simpanLanjut">{{ lanjut }}</button>
        <button type="submit" class="tbl" :class="bahaya ? 'merah' : 'utama'" :disabled="sibuk || mati"><Ikon :n="bahaya ? 'hapus' : 'cek'" />{{ aksi }}</button>
      </footer>
    </form>
  </dialog>
</template>
