#!/usr/bin/env sh
# Backup harian database ADIMAS dari container MySQL.
# Jalankan dari root repo, atau set COMPOSE_FILE ke path absolut.
#
# Contoh cron (01.00):
#   0 1 * * * cd /opt/adimas && COMPOSE_FILE=docker-compose.dokploy.yml /opt/adimas/deploy/backup-db.sh >> /var/log/adimas-backup.log 2>&1
set -eu

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.dokploy.yml}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/adimas}"
KEEP_DAYS="${KEEP_DAYS:-30}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/adimas-$STAMP.sql.gz"

docker compose -f "$COMPOSE_FILE" exec -T db sh -c \
  'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --quick --routines --triggers "$MYSQL_DATABASE"' \
  | gzip > "$FILE"

gzip -t "$FILE"
find "$BACKUP_DIR" -type f -name 'adimas-*.sql.gz' -mtime +"$KEEP_DAYS" -delete

echo "Backup selesai: $FILE"
