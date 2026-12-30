# Deploy ke server (Docker + Portainer)

Pola yang sama dengan proyek K3: image dibuat di laptop, dikirim sebagai file, lalu stack dijalankan di Portainer.

## Sebelum pertama kali

Server 1 GB RAM sudah menjalankan aplikasi lain. Cek sisa memori dulu:

```bash
free -h
sudo docker stats --no-stream
```

Stack ini dibatasi sekitar 460 MB (database 160, API 256, web 48). Kalau sisa memori tipis, pastikan ada swap.

## Langkah

1. **Di laptop** (Docker Desktop menyala), dari folder repo ini:
   ```powershell
   .\deploy\deploy.ps1 -Version 1.0.0 -Server user@IP-SERVER -Key C:\path\kunci.pem
   ```
   Membuat image backend dan frontend, mengirim ke server, lalu memuatnya.
2. **Di Portainer:** Stacks > Add stack, nama `biaya`, tempel isi `docker-compose.yml`, isi variabel sesuai `deploy.env.example`
   (`BE_TAG` dan `FE_TAG` = `1.0.0`), lalu Deploy.
3. Buka port `8443` di firewall server / penyedia.
4. Akses `http://IP-SERVER:8443`.

**Sementara memakai HTTP:** password dan data tidak terenkripsi di jaringan. Untuk kembali ke HTTPS, isi `WEB_TARGET=443` dan `COOKIE_SECURE=true` di environment stack, lalu *Update the stack* (browser akan memperingatkan sertifikat self-signed).
5. Masuk sebagai admin, **ganti password**, lalu hapus `ADMIN_PASSWORD` dari variabel stack dan update stack.

Kalau gagal: Portainer > Containers > lihat log `biaya-api` dan `biaya-web`.

## Update versi

Jalankan lagi `deploy.ps1` dengan nomor versi baru, backup dulu (`sudo biaya-backup`), lalu ganti `BE_TAG`/`FE_TAG` di stack.

## Backup harian

Salin `deploy/backup-db.sh` ke `/usr/local/bin/biaya-backup` di server (`chmod +x`), lalu di `sudo crontab -e`:

```
30 1 * * * /usr/local/bin/biaya-backup
```

Salin hasil backup ke luar server secara berkala.

## Keamanan (mengacu OWASP Top 10:2025)

| Risiko | Yang sudah diterapkan |
|---|---|
| Broken Access Control | peran diperiksa di server; operator hanya mengubah transaksi sendiri |
| Security Misconfiguration | header keamanan + CSP, versi server disembunyikan, container dibatasi, database tanpa port publik |
| Software Supply Chain | versi dikunci di `package-lock.json`; jalankan `npm audit` sebelum update |
| Cryptographic Failures | HTTPS (**sedang dimatikan sementara**), password di-hash bcrypt (cost 12) |
| Injection | query berparameter, semua input divalidasi |
| Authentication Failures | cookie HttpOnly/Secure/SameSite, password min. 12, batas percobaan login, logout mencabut sesi |
| Logging | login, logout, dan perubahan data tersimpan di database (menu Riwayat); login gagal dan diblokir ada di log `biaya-api` (`[Audit]`) |

**Yang belum:**
- Sertifikat self-signed mengenkripsi, tetapi tidak membuktikan identitas server. Untuk pemakaian resmi, pakai domain + sertifikat tepercaya.
- Belum ada 2FA.
- Backup belum dienkripsi dan belum otomatis disalin ke luar server.
- Belum pernah diuji penetrasi.
