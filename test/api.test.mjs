// Uji ujung-ke-ujung terhadap PostgreSQL sungguhan. DB_* harus menunjuk database KOSONG khusus uji.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { after, before, test } from 'node:test';

const PORT = 3999;
const env = { ...process.env, PORT: String(PORT), JWT_SECRET: 'x'.repeat(40), ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'rahasia-uji-123456' };
const URL_API = `http://127.0.0.1:${PORT}/api`;
let server, admin, operator;

async function api(method, path, body, sesi, header = { 'x-requested-with': 'biaya' }) {
  const r = await fetch(URL_API + path, {
    method,
    headers: { ...header, ...(body && { 'content-type': 'application/json' }), ...(sesi && { cookie: sesi }) },
    body: body && JSON.stringify(body),
  });
  const teks = await r.text();
  const kuki = r.headers.get('set-cookie') ?? '';
  return { status: r.status, data: teks ? JSON.parse(teks) : null, kuki, sesi: kuki.split(';')[0], header: r.headers };
}

before(async () => {
  execFileSync('node', ['dist/database/setup.js'], { env, stdio: 'inherit' });
  execFileSync('node', ['dist/database/setup.js'], { env, stdio: 'inherit' }); // harus aman diulang
  server = spawn('node', ['dist/main.js'], { env, stdio: 'inherit' });
  for (let i = 0; i < 50; i++) {
    try { if ((await api('GET', '/health')).status === 200) return; } catch {}
    await new Promise((s) => setTimeout(s, 200));
  }
  throw new Error('server tidak menyala');
});
after(() => server?.kill());

test('login dan proteksi', async () => {
  assert.equal((await api('GET', '/ringkasan')).status, 401);
  assert.equal((await api('GET', '/transaksi', null, 'biaya_sesi=ngawur')).status, 401);
  assert.equal((await api('POST', '/auth/login', { username: 'admin', password: 'salah' })).status, 401);
  const r = await api('POST', '/auth/login', { username: 'admin', password: env.ADMIN_PASSWORD });
  assert.equal(r.status, 200);
  assert.equal(r.data.peran, 'admin');
  assert.equal(r.data.passwordHash, undefined);
  assert.equal(r.data.token, undefined, 'token tidak boleh bisa dibaca JavaScript');
  for (const atribut of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api']) assert.ok(r.kuki.includes(atribut), atribut);
  assert.equal(r.header.get('x-powered-by'), null);
  assert.equal(r.header.get('cache-control'), 'no-store');
  admin = r.sesi;
});

test('master data awal: 11 pos, 36 anak pos', async () => {
  const { data } = await api('GET', '/pos', null, admin);
  assert.equal(data.length, 11);
  assert.equal(data.flatMap((p) => p.akun).length, 36);
});

test('transaksi: tambah, cari, ubah, ringkasan, hapus', async () => {
  const [pos] = (await api('GET', '/pos', null, admin)).data;
  const akunId = pos.akun[0].id;
  const a = await api('POST', '/transaksi', { akunId, tanggal: '2026-03-10', nominal: 1500000, keterangan: 'tiket 100%' }, admin);
  assert.equal(a.status, 201);
  await api('POST', '/transaksi', { akunId, tanggal: '2026-03-25', nominal: 500000 }, admin);
  await api('POST', '/transaksi', { akunId, tanggal: '2025-12-31', nominal: 3_000_000_000 }, admin);

  let r = (await api('GET', '/ringkasan', null, admin)).data;
  assert.deepEqual(r, [
    { tahun: 2025, bulan: 11, kategori: 'Perjalanan Dinas', akun: 'Direksi', nilai: 3000000000 },
    { tahun: 2026, bulan: 2, kategori: 'Perjalanan Dinas', akun: 'Direksi', nilai: 2000000 },
  ]);

  let d = (await api('GET', '/transaksi?tahun=2026&bulan=3', null, admin)).data;
  assert.equal(d.total, 2);
  assert.equal(d.totalNominal, 2000000);
  assert.equal(d.data[0].tanggal, '2026-03-25');
  d = (await api('GET', `/transaksi?q=${encodeURIComponent('100%')}&posId=${pos.id}`, null, admin)).data;
  assert.equal(d.total, 1);

  assert.equal((await api('PATCH', `/transaksi/${a.data.id}`, { akunId, tanggal: '2026-04-01', nominal: 700000 }, admin)).status, 200);
  assert.equal((await api('DELETE', `/transaksi/${a.data.id}`, null, admin)).status, 204);
  assert.equal((await api('DELETE', `/transaksi/${a.data.id}`, null, admin)).status, 404);
  r = (await api('GET', '/ringkasan', null, admin)).data;
  assert.equal(r.find((x) => x.tahun === 2026).nilai, 500000);
});

test('input tidak valid ditolak', async () => {
  const dasar = { akunId: 1, tanggal: '2026-01-01', nominal: 1000 };
  for (const salah of [{ nominal: 0 }, { nominal: -5 }, { nominal: 10.5 }, { nominal: '1000' }, { tanggal: '2026-02-30' },
    { tanggal: '01/01/2026' }, { akunId: 99999 }, { dibuatOleh: 99 }]) {
    assert.equal((await api('POST', '/transaksi', { ...dasar, ...salah }, admin)).status, 400, JSON.stringify(salah));
  }
  assert.equal((await api('GET', '/transaksi?bulan=13', null, admin)).status, 400);
});

test('transaksi: urutan kolom', async () => {
  const nominal = async (q) => (await api('GET', `/transaksi?${q}`, null, admin)).data.data.map((t) => t.nominal);
  assert.deepEqual(await nominal('urut=nominal&arah=desc'), [3_000_000_000, 500_000]);
  assert.deepEqual(await nominal('urut=nominal&arah=asc'), [500_000, 3_000_000_000]);
  for (const urut of ['tanggal', 'pos', 'akun', 'keterangan']) assert.equal((await nominal(`urut=${urut}`)).length, 2);
  assert.equal((await api('GET', '/transaksi?urut=dihapusPada', null, admin)).status, 400);
});

test('impor: periksa dulu, tandai yang sudah ada, simpan semua atau tidak sama sekali; ekspor sesuai filter', async () => {
  const baris = [
    { akunId: 1, tanggal: '2026-03-25', nominal: 500000, keterangan: '' }, // sudah ada
    { akunId: 2, tanggal: '2024-05-01', nominal: 1000, keterangan: "O'Brien; DROP TABLE" },
    { akunId: 2, tanggal: '2024-05-02', nominal: 2000 },
  ];
  const jumlah = async () => (await api('GET', '/transaksi', null, admin)).data.total;
  const awal = await jumlah();
  const cek = await api('POST', '/transaksi/impor', { baris, periksa: true }, admin);
  assert.deepEqual([cek.status, cek.data], [200, { ganda: [0] }]);
  assert.equal(await jumlah(), awal, 'periksa tidak boleh menyimpan');
  assert.equal((await api('POST', '/transaksi/impor', { baris: [...baris, { akunId: 99999, tanggal: '2024-05-02', nominal: 1 }] }, admin)).status, 400);
  assert.equal((await api('POST', '/transaksi/impor', { baris: [...baris, { akunId: 1, tanggal: '2024-02-30', nominal: 1 }] }, admin)).status, 400);
  assert.equal((await api('POST', '/transaksi/impor', { baris: [] }, admin)).status, 400);
  assert.equal(await jumlah(), awal);
  assert.deepEqual((await api('POST', '/transaksi/impor', { baris: baris.slice(1) }, admin)).data, { jumlah: 2 });
  assert.equal(await jumlah(), awal + 2);
  const e = (await api('GET', '/transaksi/ekspor?tahun=2024&urut=tanggal&arah=asc', null, admin)).data;
  assert.deepEqual(e, [
    { tanggal: '2024-05-01', pos: 'Perjalanan Dinas', akun: 'Human Capital', keterangan: "O'Brien; DROP TABLE", nominal: 1000, oleh: 'Administrator' },
    { tanggal: '2024-05-02', pos: 'Perjalanan Dinas', akun: 'Human Capital', keterangan: '', nominal: 2000, oleh: 'Administrator' },
  ]);
  const besar = Array.from({ length: 2000 }, (_, i) => ({ akunId: 3, tanggal: '2023-01-01', nominal: i + 1, keterangan: 'x'.repeat(200) }));
  assert.equal((await api('POST', '/transaksi/impor', { baris: besar, periksa: true }, admin)).status, 200);
  assert.equal((await api('POST', '/transaksi/impor', { baris: [...besar, besar[0]], periksa: true }, admin)).status, 400);
});

test('anggaran: simpan, bandingkan dengan realisasi, kosongkan', async () => {
  const pos1 = async (tahun) => (await api('GET', `/anggaran?tahun=${tahun}`, null, admin)).data[0];
  assert.deepEqual(await pos1(2026), { posId: 1, pos: 'Perjalanan Dinas', anggaran: 0, realisasi: 500000 });
  assert.equal((await api('PUT', '/anggaran', { tahun: 2026, isi: [{ posId: 1, nominal: 2_000_000 }, { posId: 2, nominal: 5 }] }, admin)).status, 200);
  assert.equal((await pos1(2026)).anggaran, 2_000_000);
  assert.equal((await pos1(2025)).anggaran, 0);
  await api('PUT', '/anggaran', { tahun: 2026, isi: [{ posId: 1, nominal: 3_000_000 }, { posId: 2, nominal: 0 }] }, admin);
  const d = (await api('GET', '/anggaran?tahun=2026', null, admin)).data;
  assert.deepEqual([d.length, d[0].anggaran, d[1].anggaran], [11, 3_000_000, 0]);
  for (const isi of [[{ posId: 1, nominal: -1 }], [{ posId: 999, nominal: 1 }], [{ posId: 1, nominal: 1 }, { posId: 1, nominal: 2 }]])
    assert.equal((await api('PUT', '/anggaran', { tahun: 2026, isi }, admin)).status, 400);
  assert.equal((await api('GET', '/anggaran', null, admin)).status, 400);
});

test('riwayat: mencatat sebelum dan sesudah, tanpa password', async () => {
  const r = (await api('GET', '/riwayat?kelompok=transaksi', null, admin)).data;
  assert.deepEqual(r.data.slice(0, 2).map((x) => x.aksi), ['diekspor', 'diimpor']);
  assert.equal(r.data[0].pengguna, 'Administrator');
  assert.deepEqual(r.data[1].data, { jumlah: 2, nominal: 3000 });
  const ubah = r.data.find((x) => x.aksi === 'diubah').data;
  assert.deepEqual([ubah.sebelum.nominal, ubah.sesudah.nominal, ubah.sesudah.keterangan], [1500000, 700000, 'tiket 100%']);
  const ang = (await api('GET', '/riwayat?kelompok=anggaran', null, admin)).data;
  assert.equal(ang.total, 2);
  assert.deepEqual(ang.data[0].data.perubahan[1], { pos: 'Transportasi dan Kendaraan', sebelum: 5, sesudah: 0 });
  assert.equal((await api('GET', '/riwayat?kelompok=ngawur', null, admin)).status, 400);
});

test('operator: boleh input, tidak boleh kelola; pencabutan akses berlaku seketika', async () => {
  const u = await api('POST', '/pengguna', { username: 'magang', nama: 'Magang', password: 'sandi-operator-99', peran: 'operator' }, admin);
  assert.equal(u.status, 201);
  operator = (await api('POST', '/auth/login', { username: 'magang', password: 'sandi-operator-99' })).sesi;
  const milikAdmin = (await api('GET', '/transaksi', null, admin)).data.data.at(-1);
  const ubah = { akunId: milikAdmin.akunId, tanggal: milikAdmin.tanggal, nominal: 5 };
  assert.equal((await api('PATCH', `/transaksi/${milikAdmin.id}`, ubah, operator)).status, 403);
  assert.equal((await api('DELETE', `/transaksi/${milikAdmin.id}`, null, operator)).status, 403);
  assert.equal((await api('POST', '/transaksi', { akunId: 1, tanggal: '2026-01-02', nominal: 1000 }, operator)).status, 201);
  assert.equal((await api('GET', '/pengguna', null, operator)).status, 403);
  assert.equal((await api('POST', '/pos', { nama: 'X' }, operator)).status, 403);
  assert.equal((await api('GET', '/riwayat', null, operator)).status, 403);
  assert.equal((await api('GET', '/anggaran?tahun=2026', null, operator)).status, 403);
  assert.equal((await api('PUT', '/anggaran', { tahun: 2026, isi: [] }, operator)).status, 403);
  const daftar = (await api('GET', '/pengguna', null, admin)).data;
  assert.ok(daftar.every((p) => p.passwordHash === undefined));
  await api('PATCH', `/pengguna/${u.data.id}`, { aktif: false }, admin);
  assert.equal((await api('GET', '/ringkasan', null, operator)).status, 401);
  const jejak = JSON.stringify((await api('GET', '/riwayat?kelompok=pengguna', null, admin)).data.data);
  assert.ok(jejak.includes('"username":"magang"') && jejak.includes('"aktif":false'));
  assert.ok(!jejak.includes('sandi-operator'), 'password tidak boleh ikut tercatat');
});

test('master data: tambah dan nonaktifkan', async () => {
  const pos = await api('POST', '/pos', { nama: 'Pos Baru' }, admin);
  assert.equal(pos.status, 201);
  const akun = await api('POST', '/akun', { posId: pos.data.id, nama: 'Anak' }, admin);
  assert.equal(akun.status, 201);
  assert.equal((await api('POST', '/akun', { posId: pos.data.id, nama: 'Anak' }, admin)).status, 409);
  await api('PATCH', `/akun/${akun.data.id}`, { aktif: false }, admin);
  assert.equal((await api('POST', '/transaksi', { akunId: akun.data.id, tanggal: '2026-01-02', nominal: 1 }, admin)).status, 400);
});

test('ganti password membatalkan token lama; login salah berulang dibatasi', async () => {
  assert.equal((await api('POST', '/auth/ganti-password', { passwordLama: env.ADMIN_PASSWORD, passwordBaru: 'admin-pendek-aja' }, admin)).status, 400);
  const r = await api('POST', '/auth/ganti-password', { passwordLama: env.ADMIN_PASSWORD, passwordBaru: 'sandi-baru-456789' }, admin);
  assert.equal(r.status, 200);
  assert.equal((await api('GET', '/auth/saya', null, admin)).status, 401);
  assert.equal((await api('GET', '/auth/saya', null, r.sesi)).status, 200);
  assert.equal((await api('POST', '/auth/logout', null, r.sesi)).status, 204);
  assert.equal((await api('GET', '/auth/saya', null, r.sesi)).status, 401, 'token lama mati setelah logout');
  for (let i = 0; i < 5; i++) await api('POST', '/auth/login', { username: 'admin', password: 'salah' });
  assert.equal((await api('POST', '/auth/login', { username: 'admin', password: 'sandi-baru-456789' })).status, 429);
});

test('CSRF: permintaan pengubah data tanpa header khusus ditolak', async () => {
  assert.equal((await api('POST', '/auth/login', { username: 'x', password: 'y' }, null, {})).status, 403);
  assert.equal((await api('DELETE', '/transaksi/1', null, admin, {})).status, 403);
});
