import { ref, watchEffect } from 'vue'

const KEY = 'tema-cc'
let tersimpan
try { tersimpan = localStorage.getItem(KEY) } catch {}
export const gelap = ref(tersimpan ? tersimpan === 'dark' : true)
watchEffect(() => (document.documentElement.dataset.theme = gelap.value ? 'dark' : 'light'))
export function gantiTema() {
  gelap.value = !gelap.value
  try { localStorage.setItem(KEY, gelap.value ? 'dark' : 'light') } catch {}
}
