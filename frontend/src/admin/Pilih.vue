<script setup>
// dropdown bertema pengganti <select>; daftar panjang otomatis punya kotak cari
import { computed, nextTick, ref, useId } from 'vue'
import Ikon from './Ikon.vue'
const props = defineProps({ label: String, options: Array, placeholder: { type: String, default: 'Pilih' }, sembunyiLabel: Boolean })
const model = defineModel()
const emit = defineEmits(['ubah'])
const buka = ref(false)
const cari = ref('')
const akar = ref(null)
const id = useId()
const terpilih = computed(() => props.options.find(o => o.value === model.value)?.label)
const tampil = computed(() => props.options.filter(o => o.label.toLowerCase().includes(cari.value.toLowerCase())))
const opsi = () => [...akar.value.querySelectorAll('[role=option]')]

async function tampilkan() {
  cari.value = ''
  buka.value = true
  await nextTick()
  const t = akar.value.querySelector('.pl-cari input') || akar.value.querySelector('[aria-selected=true]') || opsi()[0]
  t?.focus({ preventScroll: true })
  akar.value.querySelector('.pl-menu')?.scrollIntoView({ block: 'nearest' })
}
function tutup() {
  buka.value = false
  akar.value.querySelector('.pemicu').focus()
}
function ambil(v) {
  const beda = v !== model.value
  model.value = v
  tutup()
  if (beda) emit('ubah')
}
function geser(n) {
  const l = opsi()
  if (l.length) l[(l.indexOf(document.activeElement) + n + l.length) % l.length].focus()
}
function esc(e) {
  if (!buka.value) return
  e.preventDefault() // jangan ikut menutup laci
  e.stopPropagation()
  tutup()
}
const blur = e => { if (!akar.value?.contains(e.relatedTarget)) buka.value = false }
</script>

<template>
  <div ref="akar" class="pilih" @focusout="blur" @keydown.esc="esc">
    <span :id="id" :class="sembunyiLabel ? 'sr' : 'label'">{{ label }}</span>
    <button :id="`${id}-b`" type="button" class="pemicu" :class="{ buka }" aria-haspopup="listbox" :aria-expanded="buka"
      :aria-labelledby="`${id} ${id}-b`" @click="buka ? tutup() : tampilkan()" @keydown.down.prevent="tampilkan">
      <span :class="{ redup: terpilih === undefined }">{{ terpilih ?? placeholder }}</span>
      <svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" /></svg>
    </button>
    <div v-if="buka" class="pl-menu" @keydown.down.prevent="geser(1)" @keydown.up.prevent="geser(-1)">
      <span v-if="options.length > 13" class="pl-cari"><Ikon n="cari" :u="16" />
        <input v-model="cari" type="text" placeholder="Cari..." :aria-label="`Cari ${label}`" @keydown.enter.prevent="tampil[0] && ambil(tampil[0].value)">
      </span>
      <div role="listbox" :aria-labelledby="id">
        <button v-for="o in tampil" :key="String(o.value)" type="button" role="option" :aria-selected="o.value === model" @click="ambil(o.value)">
          <span>{{ o.label }}</span><Ikon v-if="o.value === model" n="cek" :u="16" />
        </button>
      </div>
      <p v-if="!tampil.length" class="redup">Tidak ada pilihan.</p>
    </div>
  </div>
</template>
