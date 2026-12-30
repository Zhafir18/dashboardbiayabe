// Ubah isi Excel menjadi transaksi. Judul kolom boleh bervariasi; setiap baris diperiksa dan diberi alasan kalau bermasalah.
import { serialKeIso } from './excel.js'

export const MAKS_BARIS = 2000
const KOLOM = {
  tanggal: ['tanggal', 'tgl', 'tanggal transaksi', 'date'],
  pos: ['pos', 'pos biaya', 'kategori', 'nama pos'],
  akun: ['anak pos', 'akun', 'nama akun', 'sub pos', 'sub akun', 'anak akun', 'jenis biaya'],
  nominal: ['nominal', 'jumlah', 'nilai', 'biaya', 'jumlah biaya', 'total'],
  keterangan: ['keterangan', 'uraian', 'deskripsi', 'catatan']
}
const rapi = v => String(v ?? '').trim().replace(/\s+/g, ' ')
const kunci = v => rapi(v).toLowerCase()
const judul = v => kunci(v).replace(/\(.*?\)|\brp\b\.?/g, '').replace(/[^a-z ]/g, '').trim()
const NAMA_BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des']
const INGGRIS = { may: 4, aug: 7, oct: 9, dec: 11, ags: 7 }

/** angka serial Excel, 31/12/2026, 2026-12-31, atau 31 Desember 2026 → 'YYYY-MM-DD', null kalau tidak sah */
export function bacaTanggal(v, geser = 0) {
  if (typeof v === 'number') {
    if (!(v > 0 && v < 200000)) return null
    const iso = serialKeIso(v, geser)
    return iso >= '2000-01-01' && iso < '2101-01-01' ? iso : null
  }
  const s = kunci(v)
  let m, y, b, h
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[t ].*)?$/))) [, y, b, h] = m
  else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [, h, b, y] = m
  else if ((m = s.match(/^(\d{1,2})[ -]([a-z]{3})[a-z]*[ -](\d{4})$/))) {
    const i = INGGRIS[m[2]] ?? NAMA_BULAN.indexOf(m[2])
    if (i < 0) return null
    ;[h, b, y] = [m[1], i + 1, m[3]]
  } else return null
  const d = new Date(Date.UTC(+y, b - 1, +h))
  return d.getUTCFullYear() === +y && y >= 2000 && y <= 2100 && d.getUTCMonth() === b - 1 && d.getUTCDate() === +h ? d.toISOString().slice(0, 10) : null
}

/** angka, "Rp 1.500.000", "1.500.000,00", atau "1,500,000" → rupiah utuh, null kalau tidak jelas */
export function bacaNominal(v) {
  let n = v
  if (typeof v !== 'number') {
    const s = kunci(v).replace(/^rp\.?/, '').replace(/,-$/, '').replace(/\s/g, '')
    if (/^\d+$/.test(s)) n = Number(s)
    else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s) || /^\d+,\d{1,2}$/.test(s)) n = Number(s.replace(/\./g, '').replace(',', '.'))
    else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s) || /^\d+\.\d{1,2}$/.test(s)) n = Number(s.replace(/,/g, ''))
    else return null
  }
  // sisa pembulatan rumus Excel boleh, sen sungguhan tidak: angkanya jangan diubah diam-diam
  return Number.isFinite(n) && Math.abs(n - Math.round(n)) < 0.001 ? Math.round(n) : null
}

function cariJudul(lembar) {
  for (const l of lembar)
    for (const b of l.baris.slice(0, 30)) {
      const j = b.sel.map(judul)
      const peta = Object.fromEntries(Object.entries(KOLOM).map(([k, nama]) => [k, nama.map(n => j.indexOf(n)).find(i => i >= 0) ?? -1]))
      if (peta.tanggal >= 0 && peta.nominal >= 0 && (peta.akun >= 0 || peta.pos >= 0)) return { l, peta, mulai: b.no }
    }
  throw new Error('Judul kolom tidak ditemukan. Berkas harus punya kolom Tanggal, Pos Biaya, Anak Pos, dan Nominal.')
}

/** → [{ no, tanggal, akunId, nominal, keterangan, pos, akun, galat }] */
export function uraikan(lembar, daftarPos) {
  const { l, peta, mulai } = cariJudul(lembar)
  const semuaAnak = daftarPos.flatMap(p => p.akun.map(a => ({ ...a, pos: p.nama })))
  const hasil = []
  for (const { no, sel } of l.baris) {
    if (no <= mulai) continue
    const isi = k => (peta[k] >= 0 ? sel[peta[k]] ?? '' : '')
    if (Object.keys(KOLOM).every(k => rapi(isi(k)) === '')) continue
    if (rapi(isi('tanggal')) === '' ? sel.some(v => /^(grand |sub ?)?total\b|^jumlah\b/i.test(rapi(v))) : /^(grand |sub ?)?total\b|^jumlah\b/i.test(rapi(isi('tanggal')))) continue
    const b = { no, tanggal: bacaTanggal(isi('tanggal'), l.geser), nominal: bacaNominal(isi('nominal')), keterangan: rapi(isi('keterangan')), pos: rapi(isi('pos')), akun: rapi(isi('akun')), akunId: null }
    const cocok = semuaAnak.filter(a => (!b.pos || kunci(a.pos) === kunci(b.pos)) && (!b.akun || kunci(a.nama) === kunci(b.akun)))
    const galat = []
    if (!b.tanggal) galat.push(rapi(isi('tanggal')) ? `tanggal "${rapi(isi('tanggal'))}" tidak dikenali` : 'tanggal kosong')
    if (!b.pos && !b.akun) galat.push('pos biaya kosong')
    else if (!cocok.length) galat.push(`"${[b.pos, b.akun].filter(Boolean).join(' / ')}" tidak ada di daftar pos`)
    else if (cocok.length > 1) galat.push(b.akun ? `anak pos "${b.akun}" ada di beberapa pos, isi kolom Pos Biaya` : `anak pos untuk "${b.pos}" kosong`)
    else if (!cocok[0].aktif) galat.push(`anak pos "${cocok[0].nama}" nonaktif`)
    else Object.assign(b, { akunId: cocok[0].id, pos: cocok[0].pos, akun: cocok[0].nama })
    if (b.nominal === null) galat.push(rapi(isi('nominal')) ? `nominal "${rapi(isi('nominal'))}" tidak dikenali` : 'nominal kosong')
    else if (b.nominal < 1 || b.nominal > 1e12) galat.push('nominal harus antara 1 dan 1 triliun')
    if (b.keterangan.length > 500) galat.push('keterangan lebih dari 500 huruf')
    hasil.push({ ...b, galat: galat.join('; ') })
  }
  if (!hasil.length) throw new Error('Tidak ada baris transaksi di bawah judul kolom.')
  if (hasil.length > MAKS_BARIS) throw new Error(`Berkas berisi ${hasil.length.toLocaleString('id-ID')} baris, maksimal ${MAKS_BARIS.toLocaleString('id-ID')}. Pecah jadi beberapa berkas.`)
  return hasil
}
