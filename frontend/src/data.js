import { api } from './api'

export const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const tahun = []
export const transaksi = []

export async function muatData() {
  const [ringkasan, pos] = await Promise.all([api('GET', '/ringkasan'), api('GET', '/pos')])
  const daftarTahun = [...new Set(ringkasan.map(r => r.tahun))]
  if (!daftarTahun.length) daftarTahun.push(new Date().getFullYear())
  tahun.splice(0, tahun.length, ...daftarTahun.sort((a, b) => b - a))
  const ada = new Set(ringkasan.map(r => `${r.tahun}|${r.bulan}|${r.kategori}|${r.akun}`))
  // pos tanpa transaksi tetap tampil dengan nilai 0
  const kosong = []
  for (const t of tahun)
    for (let b = 0; b < 12; b++)
      for (const p of pos)
        for (const a of p.akun)
          if (a.aktif && !ada.has(`${t}|${b}|${p.nama}|${a.nama}`))
            kosong.push({ tahun: t, bulan: b, kategori: p.nama, akun: a.nama, nilai: 0 })
  transaksi.length = 0
  for (const r of ringkasan.concat(kosong)) transaksi.push(r)
}
