import { ref } from 'vue'

// pengguna yang sedang masuk; sesi disimpan di cookie HttpOnly, tidak ada token di JavaScript
export const pengguna = ref(null)

export async function api(metode, path, body) {
  const r = await fetch('/api' + path, {
    method: metode,
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'biaya', ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body)
  })
  const data = await r.json().catch(() => null)
  if (r.ok) return data
  if (r.status === 401 && path !== '/auth/login') pengguna.value = null
  const pesan = [].concat(data?.message ?? 'Server tidak dapat dihubungi').join(', ')
  throw Object.assign(new Error(pesan), { status: r.status })
}
