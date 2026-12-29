# Dashboard Biaya Operasional - Backend

NestJS 12 + TypeORM + PostgreSQL.

## Jalankan lokal

```bash
cp .env.example .env      # isi DB_*, JWT_SECRET, ADMIN_PASSWORD
npm ci
npm run build
npm run db:setup          # tabel, 11 pos biaya, 36 anak pos, akun admin
npm start                 # http://localhost:3000/api
```

`npm test` butuh `DB_*` yang menunjuk ke database **kosong khusus uji**.

## API (awalan `/api`)

Selain `health` dan `auth/login`, semua butuh header `Authorization: Bearer <token>` (berlaku 8 jam).

| Method | Path | Keterangan | Peran |
|---|---|---|---|
| GET | `/health` | cek API dan database | - |
| POST | `/auth/login` | `{username, password}` | - |
| GET | `/auth/saya` | pengguna yang sedang masuk | semua |
| POST | `/auth/ganti-password` | `{passwordLama, passwordBaru}` | semua |
| GET | `/ringkasan` | total per tahun, bulan, pos, anak pos (untuk dashboard) | semua |
| GET | `/pos` | pos biaya beserta anak pos | semua |
| POST | `/pos`, `/akun` | tambah pos / anak pos | admin |
| PATCH | `/akun/:id` | ubah nama / nonaktifkan | admin |
| GET | `/transaksi` | `?tahun&bulan&posId&q&halaman` | semua |
| POST, PATCH, DELETE | `/transaksi[/:id]` | `{akunId, tanggal, nominal, keterangan}`; hapus bersifat lunak | semua |
| GET, POST, PATCH | `/pengguna[/:id]` | kelola akun | admin |

## Deploy

Lihat [DEPLOY.md](DEPLOY.md).
