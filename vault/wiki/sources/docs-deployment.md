---
title: Ringkasan docs/DEPLOYMENT.md
type: source
updated: 2026-12-12
tags: [source, deployment]
sources:
  - docs/DEPLOYMENT.md
summary: Panduan deploy VPS, Nginx, systemd, HTTPS, backup, dan Docker Compose.
---

# Ringkasan docs/DEPLOYMENT.md

- **Sumber**: `docs/DEPLOYMENT.md`
- **Tanggal ingest**: 2026-12-11
- **Cakupan**: arsitektur produksi, instalasi server, database, deploy backend/frontend, systemd/PM2, Nginx, HTTPS, admin pertama, update, backup, Docker, checklist go-live, troubleshooting.

## Alur produksi

```text
Internet → Nginx (80/443)
  ├── /       → frontend/dist (SPA React)
  └── /api/   → 127.0.0.1:4000 (Express)
                    └── MySQL 8 localhost
```

## Poin penting

- Frontend dibangun dengan `npm run build`, dilayani Nginx.
- Backend berjalan sebagai systemd service atau PM2.
- MySQL hanya mendengarkan localhost.
- `JWT_SECRET` wajib acak dan panjang; `CORS_ORIGIN` hanya domain produksi.
- Backup harian memakai `mysqldump` + cron, simpan 30 hari.
- Docker Compose tersedia (`docker-compose.yml`, `docker-compose.dokploy.yml`, Dockerfile backend/frontend). Jalur Dokploy dijelaskan di [[docs-deployment-dokploy]]; build image belum diuji di mesin pengembangan karena Docker tidak terpasang.

## Bagian yang perlu diperbarui

- Nama layanan dan path masih `sibayar`.
- Pembuatan admin pertama masih memakai kolom `email`; kode sekarang memakai `username` (email opsional).
- Checklist belum menyebut peran `guru`/`wali_kelas`, pengaturan jam presensi, dan nomor WhatsApp per kelas.
- Worker WhatsApp berjalan di proses API; pastikan hanya satu instance backend aktif agar tidak ada pengiriman ganda.

## Verifikasi yang belum dilakukan

- Deploy Docker Compose belum diuji.
- Cetak fisik kuitansi dan kartu QR belum diuji ke printer.
- Restore backup belum diuji pada database terpisah.

## Halaman terkait

- [[deploy]]
- [[docs-deployment-dokploy]]
- [[database-migration]]
- [[troubleshooting]]
