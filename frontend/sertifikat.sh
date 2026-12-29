#!/bin/sh
# Buat sertifikat self-signed sekali saja. Ganti berkas di volume ini kalau sudah punya sertifikat resmi.
set -eu
D=/etc/nginx/certs
if [ ! -f "$D/server.crt" ]; then
  mkdir -p "$D"
  openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=dashboard-biaya" \
    -keyout "$D/server.key" -out "$D/server.crt"
  chmod 600 "$D/server.key"
fi
