---
title: Runbook Deploy
type: runbook
updated: 2026-12-12
tags: [runbook, deploy, produksi, docker]
sources:
  - docs/DEPLOYMENT.md
  - docs/DEPLOYMENT-DOKPLOY.md
  - docker-compose.yml
  - docker-compose.dokploy.yml
  - deploy/backup-db.sh
  - backend/Dockerfile
  - frontend/Dockerfile
summary: Deploy produksi lewat Docker/Dokploy atau Nginx/systemd, termasuk backup dan rollback.
---

# Runbook: Deploy

Dua jalur produksi:

1. **Docker + Dokploy + Cloudflare Tunnel** (disarankan). Detail di [[docs-deployment-dokploy]].
2. **Nginx + systemd** di VPS dengan IP publik. Detail di [[docs-deployment]].

Arsitektur Docker:

```text
Internet -> Cloudflare -> Tunnel -> cloudflared
  -> Traefik -> web (Nginx) -> api (Express) -> db (MySQL)
Admin -> Tailscale -> Dokploy :3000
```

Arsitektur Nginx/systemd:

```text
Internet -> Nginx (80/443)
  /       -> frontend/dist (SPA)
  /api/   -> 127.0.0.1:4000 (Express)
                -> MySQL localhost
```

## Prasyarat

- VPS Linux dengan Node.js >= 18, MySQL 8, Nginx.
- Domain dan sertifikat TLS.
- `JWT_SECRET` acak panjang.
- Backup database terjadwal.

## 1. Database

```bash
mysql -u root -p -e "CREATE DATABASE adimas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Buat user database khusus aplikasi, bukan `root`.

## 2. Backend

```bash
cd /var/www/adimas/backend
npm ci --omit=dev
# isi .env produksi
npm run db:migrate
```

`backend/.env` produksi:

```text
NODE_ENV=production
DB_HOST=127.0.0.1
DB_USER=adimas
DB_PASSWORD=...
DB_NAME=adimas
JWT_SECRET=...
PORT=4000
CORS_ORIGIN=https://adimas.sekolah.sch.id
```

Jalankan sebagai systemd:

```ini
[Unit]
Description=ADIMAS API
After=network.target mysql.service

[Service]
WorkingDirectory=/var/www/adimas/backend
ExecStart=/usr/bin/node src/server.js
Restart=always
EnvironmentFile=/var/www/adimas/backend/.env
User=www-data

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload
systemctl enable --now adimas
systemctl status adimas
```

## 3. Frontend

```bash
cd /var/www/adimas/frontend
npm ci
VITE_API_URL=/api npm run build
```

Sajikan `frontend/dist` lewat Nginx.

## 4. Nginx

```nginx
server {
  listen 443 ssl http2;
  server_name adimas.sekolah.sch.id;

  root /var/www/adimas/frontend/dist;
  index index.html;

  location / {
    try_files $uri /index.html;
  }

  location /api/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

`trust proxy` sudah aktif di Express.

## 5. HTTPS

```bash
certbot --nginx -d adimas.sekolah.sch.id
```

## 6. Update rilis

```bash
cd /var/www/adimas
git pull
cd backend && npm ci --omit=dev && npm run db:migrate
cd ../frontend && npm ci && VITE_API_URL=/api npm run build
systemctl restart adimas
```

## 7. Backup

```bash
mysqldump -u adimas -p adimas | gzip > /backup/adimas-$(date +%F).sql.gz
```

Simpan minimal 30 hari. Uji restore ke database terpisah secara berkala.

## 8. WhatsApp worker

Worker berjalan di dalam proses API. **Jalankan hanya satu instance backend** (satu proses systemd), kecuali worker dipisah. Beberapa instance bisa mengirim pesan ganda.

## 9. Docker dan Dokploy

Jalur utama memakai `docker-compose.dokploy.yml`: `db` dan `api` hanya di network internal, `web` tersambung ke `dokploy-network`, tanpa port publik. Domain diatur di panel Dokploy pada service `web` port 80, lalu diarahkan dari Cloudflare Tunnel ke `dokploy-traefik:80`.

- Panel Dokploy hanya lewat Tailscale; port 3000 ditolak dari firewall publik.
- Saat memakai Tunnel, HTTPS domain Dokploy dimatikan; Cloudflare memakai Full (strict).
- Compose hanya menjalankan migrasi. Seed demo diblokir di produksi.
- Admin pertama: `accounts:setup` dengan `ADMIN_USERNAME` dan `ADMIN_PASSWORD`.
- Backup: `deploy/backup-db.sh`, dijalankan dari root repo.

`docker-compose.yml` tetap tersedia untuk uji lokal/standalone dengan port `WEB_PORT`. Build image belum diuji di mesin pengembangan karena Docker tidak terpasang.

Panduan langkah demi langkah: [[docs-deployment-dokploy]].

## Checklist go-live

- [ ] `/api/health` hijau.
- [ ] Login admin berhasil.
- [ ] Pengaturan sekolah dan periode aktif benar.
- [ ] Jenis tagihan dan tagihan awal dibuat.
- [ ] Pengaturan jam presensi sesuai.
- [ ] Kartu QR dicetak dan diuji scan.
- [ ] Pengirim WhatsApp per kelas dikonfigurasi dan diuji.
- [ ] Backup otomatis berjalan dan restore diuji.
- [ ] HTTPS aktif.
- [ ] Panel Dokploy hanya lewat Tailscale dan 2FA aktif.
- [ ] Port 80/443/3000 tertutup dari publik.

## Rollback

Jalur Docker/Dokploy:

1. Buka **Deployments** service, pilih deployment sebelumnya, lalu **Redeploy**.
2. Bila migrasi mengubah data, restore backup dari `deploy/backup-db.sh` ke database.
3. Cek `/api/health` dan login.

Jalur Nginx/systemd:

1. `systemctl stop adimas`.
2. `git checkout <tag-sebelumnya>`.
3. Restore backup database bila migrasi mengubah data.
4. Build ulang frontend.
5. `systemctl start adimas`.

## Halaman terkait

- [[docs-deployment]]
- [[docs-deployment-dokploy]]
- [[database-migration]]
- [[troubleshooting]]
- [[whatsapp-fonnte]]
