#!/usr/bin/env sh
# Backup harian database ADIMAS pada MySQL lokal (tanpa Docker).
#
# File kredensial default: ~/.my-adimas.cnf (mode 600, jangan commit).
# Contoh cron user deploy (02.15):
#   15 2 * * * /var/www/adimas/deploy/backup-db-native.sh >> /home/deploy/backups/backup.log 2>&1
set -eu

DEFAULTS_FILE="${DB_DEFAULTS_FILE:-$HOME/.my-adimas.cnf}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/adimas}"
KEEP_DAYS="${KEEP_DAYS:-30}"
DB_NAME="${DB_NAME:-adimas}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/adimas-$STAMP.sql.gz"

mysqldump --defaults-extra-file="$DEFAULTS_FILE" \
  --single-transaction --quick --routines --triggers "$DB_NAME" \
  | gzip > "$FILE"

gzip -t "$FILE"
find "$BACKUP_DIR" -type f -name 'adimas-*.sql.gz' -mtime +"$KEEP_DAYS" -delete

echo "Backup selesai: $FILE"
