---
title: Ringkasan docs/DEPLOYMENT-DOKPLOY.md
type: source
updated: 2026-12-12
tags: [source, deployment, docker, dokploy]
sources:
  - docs/DEPLOYMENT-DOKPLOY.md
  - docker-compose.dokploy.yml
  - deploy/backup-db.sh
summary: Deploy Docker di VPS dengan Dokploy, Tailscale, Cloudflare Tunnel, dan backup.
---

# Ringkasan docs/DEPLOYMENT-DOKPLOY.md

- **Sumber**: `docs/DEPLOYMENT-DOKPLOY.md`
- **Tanggal ingest**: 2026-12-12
- **Cakupan**: arsitektur produksi, Tailscale, Dokploy, service Compose, domain Traefik, Cloudflare Tunnel, admin pertama, backup, update/rollback, troubleshooting.

## Arsitektur

```text
User -> Cloudflare (HTTPS) -> Tunnel -> cloudflared
     -> Traefik (Dokploy) -> web (Nginx) -> api (Express) -> db (MySQL)

Admin -> Tailscale -> http://<tailnet-ip>:3000
```

- Tidak ada port publik; cloudflared hanya membuka koneksi keluar.
- `db` dan `api` hanya di network internal. `web` juga tersambung ke `dokploy-network` agar Traefik bisa merutekan domain.
- Worker WhatsApp ada di proses API, jadi API harus satu replika.

## Poin penting

- `docker-compose.dokploy.yml` tidak mem-publish port; domain diatur di panel Dokploy pada service `web` port 80.
- Saat memakai Tunnel, HTTPS domain Dokploy dimatikan dan Cloudflare memakai mode **Full (strict)**.
- Panel Dokploy hanya lewat Tailscale; port 3000 ditolak dari publik.
- Rahasia disimpan di Environment Dokploy, bukan repo.
- Compose produksi hanya menjalankan migrasi, bukan seed demo. `seed.js` menolak berjalan bila `NODE_ENV=production` tanpa `ALLOW_DEMO_SEED=true`.
- Admin pertama dibuat dengan `ADMIN_USERNAME` dan `ADMIN_PASSWORD` melalui `accounts:setup`.
- Backup harian memakai `deploy/backup-db.sh`; restore diuji ke database terpisah.

## Perubahan pendukung

- Dockerfile backend memakai Node 22 dan berjalan sebagai user `node`.
- Nginx menerima upload sampai 20 MB dan mengambil IP asli dari `CF-Connecting-IP` untuk jaringan internal.
- Batas impor Excel juga 20 MB dan 500 baris.
- `TRUST_PROXY` dapat diatur lewat env; default 1 hop.
- CI GitHub Actions memeriksa sintaks backend dan build frontend.

## Verifikasi yang belum dilakukan

- Build image dan `docker compose up` belum dijalankan karena Docker tidak tersedia di mesin pengembangan ini.
- Uji end-to-end di VPS, Tunnel, dan Tailscale belum dilakukan.
- Restore backup ke database produksi belum diuji.

## Halaman terkait

- [[deploy]]
- [[docs-deployment]]
- [[database-migration]]
- [[troubleshooting]]
