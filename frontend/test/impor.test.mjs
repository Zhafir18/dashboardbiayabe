import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bacaNominal, bacaTanggal, uraikan } from '../src/impor.js'

test('nominal: format Indonesia, Inggris, dan yang meragukan', () => {
  for (const [v, n] of [[1500000, 1500000], ['1500000', 1500000], ['1.500.000', 1500000], ['Rp 1.500.000,00', 1500000], ['Rp1.500.000,-', 1500000],
    ['1,500,000', 1500000], ['1,500,000.00', 1500000], ['1.500', 1500], ['1,500', 1500], [1500000.0000001, 1500000],
    ['1.500.00', null], ['1.5juta', null], ['', null], [1500.5, null], ['1.500,50', null], ['12.34.567', null], [NaN, null], ['-5000', null]])
    assert.equal(bacaNominal(v), n, JSON.stringify(v))
  assert.equal(bacaNominal(-5000), -5000) // ditolak kemudian oleh batas minimal
})

test('tanggal: serial Excel dan teks, hari/bulan bukan bulan/hari', () => {
  for (const [v, t] of [[46022, '2025-12-31'], [46022.75, '2025-12-31'], ['31/12/2025', '2025-12-31'], ['1-2-2026', '2026-02-01'], ['2026-02-01', '2026-02-01'],
    ['5 Agustus 2026', '2026-08-05'], ['5 Mei 2026', '2026-05-05'], ['05-Oct-2026', '2026-10-05'], ['12/31/2025', null], ['30/02/2026', null], ['', null], [5, null], ['1/1/26', null]])
    assert.equal(bacaTanggal(v), t, JSON.stringify(v))
  assert.equal(bacaTanggal(44560, 1462), '2025-12-31') // berkas Mac lama (sistem 1904)
})

const pos = [
  { nama: 'Transportasi dan Kendaraan', akun: [{ id: 1, nama: 'Tenaga Penunjang', aktif: true }, { id: 2, nama: 'Bahan Bakar', aktif: true }, { id: 5, nama: 'Lama', aktif: false }] },
  { nama: 'Keamanan', akun: [{ id: 3, nama: 'Tenaga Penunjang', aktif: true }] },
  { nama: 'Listrik', akun: [{ id: 4, nama: 'Listrik', aktif: true }] }
]
const lembar = (...sel) => [{ nama: 'Sampul', geser: 0, baris: [{ no: 1, sel: ['Laporan'] }] }, { nama: 'Data', geser: 0, baris: sel.map((s, i) => ({ no: i + 1, sel: s })) }]

test('baris: judul bervariasi, pos dicocokkan, masalah diberi alasan, baris total dilewati', () => {
  const r = uraikan(lembar(
    ['LAPORAN BIAYA 2026'], [],
    ['No', 'Tgl', 'Uraian', 'Kategori', 'Akun', 'Jumlah (Rp)'],
    [1, '1/3/2026', ' BBM  mobil ', 'transportasi dan kendaraan', 'BAHAN BAKAR', 'Rp 500.000'],
    [2, '2/3/2026', '', 'Keamanan', 'Tenaga Penunjang', 7],
    [3, '2/3/2026', '', '', 'Tenaga Penunjang', 7],
    [4, '2/3/2026', '', 'Listrik', '', 7],
    [5, 'kapan', '', 'Listrik', 'Air', 0],
    [6, '2/3/2026', '', '', 'Lama', 7],
    [], ['', '', '', '', 'TOTAL', 999]
  ), pos)
  assert.deepEqual(r.map(b => [b.no, b.akunId]), [[4, 2], [5, 3], [6, null], [7, 4], [8, null], [9, null]])
  assert.deepEqual([r[0].tanggal, r[0].nominal, r[0].keterangan, r[0].akun], ['2026-03-01', 500000, 'BBM mobil', 'Bahan Bakar'])
  assert.match(r[2].galat, /beberapa pos/)
  assert.match(r[4].galat, /"kapan".*Listrik \/ Air.*antara 1/)
  assert.match(r[5].galat, /nonaktif/)
  assert.ok([0, 1, 3].every(i => r[i].galat === ''))
})

test('berkas tanpa judul atau tanpa isi ditolak dengan jelas', () => {
  assert.throws(() => uraikan(lembar(['a', 'b']), pos), /Judul kolom/)
  assert.throws(() => uraikan(lembar(['Tanggal', 'Akun', 'Nominal']), pos), /Tidak ada baris/)
})
