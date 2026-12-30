# Dashboard Biaya Operasional

Backend (NestJS 12 + TypeORM + PostgreSQL) di akar repo, frontend (Vue 3) di `frontend/`.

## Jalankan lokal

```bash
cp .env.example .env      # isi DB_*, JWT_SECRET, ADMIN_PASSWORD
npm ci
npm run build
npm run db:setup          # tabel, 11 pos biaya, 36 anak pos, akun admin
npm start                 # http://localhost:3000/api

cd frontend && npm ci && npm run dev   # http://localhost:5173
```

`npm test` butuh `DB_*` yang menunjuk ke database **kosong khusus uji**. Pembaca impor Excel punya test sendiri: `cd frontend && npm test`.

## API (awalan `/api`)

Sesi disimpan di cookie `biaya_sesi` (HttpOnly, Secure, SameSite=Strict, 8 jam). Semua permintaan selain GET wajib membawa header `X-Requested-With: biaya`.

| Method | Path | Keterangan | Peran |
|---|---|---|---|
| GET | `/health` | cek API dan database | - |
| POST | `/auth/login` | `{username, password}` | - |
| POST | `/auth/logout` | mencabut semua sesi pengguna itu | semua |
| GET | `/auth/saya` | pengguna yang sedang masuk | semua |
| POST | `/auth/ganti-password` | `{passwordLama, passwordBaru}` | semua |
| GET | `/ringkasan` | total per tahun, bulan, pos, anak pos (untuk dashboard) | semua |
| GET | `/pos` | pos biaya beserta anak pos | semua |
| POST | `/pos`, `/akun` | tambah pos / anak pos | admin |
| PATCH | `/akun/:id` | ubah nama / nonaktifkan | admin |
| GET | `/transaksi` | `?tahun&bulan&posId&q&urut&arah&halaman`; `urut` = tanggal, pos, akun, keterangan, nominal | semua |
| GET | `/transaksi/ekspor` | semua baris sesuai filter, maksimal 20.000; berkas Excel dibuat di browser | semua |
| POST | `/transaksi/impor` | `{baris: [...], periksa?}` maksimal 2.000; `periksa: true` hanya mencari yang sudah ada | semua |
| POST, PATCH, DELETE | `/transaksi[/:id]` | `{akunId, tanggal, nominal, keterangan}`; hapus bersifat lunak; operator hanya miliknya sendiri | semua |
| GET | `/anggaran?tahun=` | anggaran dan realisasi per pos | admin |
| PUT | `/anggaran` | `{tahun, isi: [{posId, nominal}]}`; nominal 0 = dikosongkan | admin |
| GET | `/riwayat` | siapa mengubah apa; `?kelompok&penggunaId&halaman` | admin |
| GET, POST, PATCH | `/pengguna[/:id]` | kelola akun | admin |

## Deploy

Lihat [DEPLOY.md](DEPLOY.md).
