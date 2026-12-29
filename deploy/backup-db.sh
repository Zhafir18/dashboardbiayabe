#!/bin/sh
# Jalankan di server. Hasil: /var/backups/biaya/biaya-YYYYmmdd-HHMM.sql.gz (14 terakhir).
set -eu
umask 077
DIR=/var/backups/biaya
mkdir -p "$DIR"
FILE="$DIR/biaya-$(date +%Y%m%d-%H%M).sql.gz"
DB=$(docker ps --filter "label=com.docker.compose.service=biaya-db" --format '{{.Names}}' | head -n1)
[ -n "$DB" ] || { echo "container biaya-db tidak ditemukan" >&2; exit 1; }
# lewat berkas sementara supaya dump yang gagal tidak tersimpan sebagai backup
docker exec "$DB" sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$FILE.tmp"
gzip -c "$FILE.tmp" > "$FILE"
rm "$FILE.tmp"
echo "Backup selesai: $FILE"
ls -1t "$DIR"/biaya-*.sql.gz | tail -n +15 | xargs -r rm --
