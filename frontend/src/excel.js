// Baca dan tulis .xlsx langsung di browser. Berkas .xlsx = zip berisi XML; zip-nya ditangani fflate.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

const HARI = 86400000
const EPOCH = Date.UTC(1899, 11, 30)
export const serialKeIso = (n, geser = 0) => new Date(EPOCH + (Math.floor(n) + geser) * HARI).toISOString().slice(0, 10)
const isoKeSerial = iso => (Date.parse(iso + 'T00:00:00Z') - EPOCH) / HARI

const MAKS_ISI = 60e6 // batas isi setelah dibuka, supaya berkas jahil tidak menghabiskan memori

/** → [{ nama, baris: [{ no, sel: [nilai, ...] }] }]; tanggal masih berupa angka serial Excel (sistem 1900) */
export function bacaExcel(buffer) {
  let isi, total = 0
  try {
    isi = unzipSync(new Uint8Array(buffer), {
      filter: f => {
        if (!/^xl\/.*\.(xml|rels)$/.test(f.name)) return false
        if ((total += f.originalSize) > MAKS_ISI) throw new Error('besar')
        return true
      }
    })
  } catch (e) {
    throw new Error(e.message === 'besar' ? 'Isi berkas terlalu besar.' : 'Berkas tidak bisa dibaca. Simpan sebagai Excel Workbook (.xlsx) tanpa password.')
  }
  const xml = nama => isi[nama] && new DOMParser().parseFromString(strFromU8(isi[nama]), 'application/xml')
  const semua = (el, tag) => (el ? [...el.getElementsByTagNameNS('*', tag)] : [])
  // teks bisa terpecah per gaya huruf; rPh = cara baca (Jepang), bukan isi
  const teks = el => semua(el, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')

  const buku = xml('xl/workbook.xml')
  if (!buku) throw new Error('Ini bukan berkas Excel .xlsx.')
  const geser = ['1', 'true'].includes(semua(buku, 'workbookPr')[0]?.getAttribute('date1904')) ? 1462 : 0
  const tujuan = new Map(semua(xml('xl/_rels/workbook.xml.rels'), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]))
  const kamus = semua(xml('xl/sharedStrings.xml'), 'si').map(teks)

  return semua(buku, 'sheet').map(s => {
    const id = [...s.attributes].find(a => a.localName === 'id')?.value
    const t = tujuan.get(id) ?? ''
    const lembar = xml(t.startsWith('/') ? t.slice(1) : 'xl/' + t)
    const baris = semua(lembar, 'row').map((r, i) => {
      const sel = []
      for (const c of semua(r, 'c')) {
        const huruf = c.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
        const kolom = huruf ? [...huruf].reduce((a, h) => a * 26 + h.charCodeAt(0) - 64, 0) - 1 : sel.length
        const v = semua(c, 'v')[0]?.textContent ?? ''
        const jenis = c.getAttribute('t') ?? 'n'
        sel[kolom] = jenis === 's' ? kamus[v] ?? '' : jenis === 'inlineStr' ? teks(c) : jenis === 'n' ? (v === '' ? '' : Number(v)) : jenis === 'e' ? '' : v
      }
      return { no: Number(r.getAttribute('r')) || i + 1, sel: Array.from(sel, x => x ?? '') }
    })
    return { nama: s.getAttribute('name'), baris, geser }
  })
}

const aman = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const huruf = i => String.fromCharCode(65 + i)
const GAYA = { teks: 0, judul: 1, tanggal: 2, angka: 3, total: 4 }

/**
 * lembar: [{ nama, kolom: [{ judul, lebar, jenis: 'tanggal' | 'angka' }], baris: [[...]], total: indeks kolom, pilihan: [{ kolom, rumus }] }]
 * Teks selalu ditulis sebagai teks, jadi isi yang diawali "=" tidak dijalankan sebagai rumus.
 */
export function buatExcel(lembar) {
  const sel = (r, i, v, gaya) => {
    const ref = `r="${huruf(i)}${r}" s="${gaya}"`
    if (v === '' || v == null) return `<c ${ref}/>`
    return typeof v === 'number' ? `<c ${ref}><v>${v}</v></c>` : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${aman(v)}</t></is></c>`
  }
  const isiLembar = ({ kolom, baris, total, pilihan = [] }) => {
    const akhir = baris.length + 1
    const barisXml = baris.map((b, i) => `<row r="${i + 2}">${b.map((v, k) => {
      const j = kolom[k].jenis
      return sel(i + 2, k, j === 'tanggal' && v ? isoKeSerial(v) : v, GAYA[j ?? 'teks'])
    }).join('')}</row>`).join('')
    const n = akhir + 1
    const barisTotal = total === undefined || !baris.length ? '' : `<row r="${n}">${sel(n, 0, 'TOTAL', GAYA.judul)}<c r="${huruf(total)}${n}" s="${GAYA.total}"><f>SUM(${huruf(total)}2:${huruf(total)}${akhir})</f><v>${baris.reduce((a, b) => a + b[total], 0)}</v></c></row>`
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${kolom.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k.lebar}" style="${GAYA[k.jenis ?? 'teks']}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${kolom.map((k, i) => sel(1, i, k.judul, GAYA.judul)).join('')}</row>${barisXml}${barisTotal}</sheetData>${baris.length ? `<autoFilter ref="A1:${huruf(kolom.length - 1)}${akhir}"/>` : ''}${pilihan.length ? `<dataValidations count="${pilihan.length}">${pilihan.map(p => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${huruf(p.kolom)}2:${huruf(p.kolom)}2001"><formula1>${aman(p.rumus)}</formula1></dataValidation>`).join('')}</dataValidations>` : ''}</worksheet>`
  }
  const NS = 'http://schemas.openxmlformats.org'
  const KEPALA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const berkas = {
    '[Content_Types].xml': `${KEPALA}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lembar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${KEPALA}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${KEPALA}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${lembar.map((l, i) => `<sheet name="${aman(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${KEPALA}<Relationships xmlns="${NS}/package/2006/relationships">${lembar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${lembar.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${KEPALA}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E40AF"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="3" fontId="2" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  }
  lembar.forEach((l, i) => (berkas[`xl/worksheets/sheet${i + 1}.xml`] = isiLembar(l)))
  return zipSync(Object.fromEntries(Object.entries(berkas).map(([k, v]) => [k, strToU8(v)])))
}

export function unduh(nama, isi) {
  const url = URL.createObjectURL(new Blob([isi], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  Object.assign(document.createElement('a'), { href: url, download: nama }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
