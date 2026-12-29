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

1. Di laptop: `.\deploy\deploy.ps1 -Server user@IP-SERVER -Key C:\path\kunci.pem`
   (frontend versi tersambung API harus sudah ada di folder `-FrontendPath`).
2. Di Portainer: **Add stack** bernama `biaya`, tempel `docker-compose.yml`, isi variabel sesuai `deploy.env.example`.
3. Buka port `8080` di firewall, lalu akses `http://IP-SERVER:8080`.
4. Masuk sebagai admin, ganti password, lalu hapus `ADMIN_PASSWORD` dari variabel stack.

## Backup harian

Salin `deploy/backup-db.sh` ke `/usr/local/bin/biaya-backup` di server (`chmod +x`), lalu di `sudo crontab -e`:

```
30 1 * * * /usr/local/bin/biaya-backup
```

Salin hasil backup ke luar server secara berkala.

## Catatan keamanan

Akses lewat IP masih HTTP, jadi password dan data biaya terkirim tanpa enkripsi.
Sebelum dipakai dengan data asli, sebaiknya pasang domain + HTTPS atau batasi akses (VPN / jaringan kantor).
