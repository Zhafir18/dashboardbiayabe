const n = (v, d) => v.toLocaleString('id-ID', { maximumFractionDigits: d })
export const singkat = v =>
  v >= 1e9 ? `Rp${n(v / 1e9, 2)} M` : `Rp${n(v / 1e6, 0)} jt`
export const penuh = v => 'Rp' + n(v, 0)
export const persen = v => (v * 100).toFixed(1).replace('.', ',') + '%'
// lengkungan halus antar titik, tanpa melewati nilai datanya
export const curve = pts => pts.slice(1).map(([px, py], i) => {
  const [ax, ay] = pts[i], mx = (ax + px) / 2
  return `C${mx},${ay} ${mx},${py} ${px},${py}`
}).join('')
export const rp = v => v.toLocaleString('id-ID')
export const tgl = v => new Date(v + 'T00:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
export const keAngka = teks => Number(teks.replace(/\D/g, ''))
/** untuk @input kolom rupiah: hanya angka, langsung diberi titik ribuan */
export const ketikRupiah = (e, digit = 13) => {
  const angka = e.target.value.replace(/\D/g, '').slice(0, digit)
  return (e.target.value = angka ? rp(Number(angka)) : '')
}
