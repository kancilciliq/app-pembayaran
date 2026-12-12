---
title: Ringkasan docs/DEPLOYMENT-VPS.md
type: source
updated: 2026-12-12
tags: [source, deployment, nginx, pm2]
sources:
  - docs/DEPLOYMENT-VPS.md
summary: Jalur produksi Nginx + PM2 + MySQL, Cloudflare, HTTPS, backup, dan rollback.
---

# Ringkasan docs/DEPLOYMENT-VPS.md

- **Sumber**: `docs/DEPLOYMENT-VPS.md`
- **Tanggal ingest**: 2026-12-12
- **Cakupan**: arsitektur produksi, database, konfigurasi API, PM2, Nginx, certbot, Cloudflare, verifikasi, update, backup, rollback, troubleshooting.

## Alur produksi

```text
Internet → Cloudflare → Nginx :443
  ├── /       → /var/www/adimas/frontend/dist
  └── /api/   → 127.0.0.1:4000 (pm2 adimas-api)
                    └── MySQL 8 → database "adimas"
```

## Poin penting

- Produksi berjalan di `https://adimas.mts-musidomulyo.cloud` dengan user `deploy`.
- Kode di `/var/www/adimas`; API memakai PM2 `adimas-api`; frontend statis di `frontend/dist`.
- Nginx memakai `real_ip_header CF-Connecting-IP` dengan daftar IP Cloudflare, sehingga rate limit login memakai IP pengguna.
- `client_max_body_size 20m` untuk impor Excel.
- Sertifikat Let's Encrypt dipasang dengan `certbot --nginx` dan diperbarui otomatis.
- Upload dan reset: `git pull`, `npm ci`, migrasi, build frontend, lalu `pm2 restart adimas-api`.
- Backup native: `deploy/backup-db-native.sh`, kredensial di `~/.my-adimas.cnf`, cron 02.15, retensi 30 hari.
- Dokploy tidak dipakai di server ini karena RAM 2,2 GB dan port 80/443/3000 sudah terpakai.

## Batasan

- Tidak ada panel deploy; update lewat SSH dan perintah di atas.
- Backup belum disalin otomatis ke storage luar server.
- Worker WhatsApp berjalan di proses API; jalankan satu instance saja.

## Halaman terkait

- [[deploy]]
- [[docs-deployment]]
- [[docs-deployment-dokploy]]
