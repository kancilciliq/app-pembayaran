---
title: Runbook Deploy
type: runbook
updated: 2026-12-12
tags: [runbook, deploy, produksi, nginx, pm2, docker]
sources:
  - docs/DEPLOYMENT-VPS.md
  - docs/DEPLOYMENT.md
  - docs/DEPLOYMENT-DOKPLOY.md
  - docker-compose.yml
  - docker-compose.dokploy.yml
  - deploy/backup-db.sh
  - deploy/backup-db-native.sh
  - backend/Dockerfile
  - frontend/Dockerfile
summary: Deploy produksi Nginx + PM2 + MySQL, Docker/Dokploy, backup, dan rollback.
---

# Runbook: Deploy

Jalur produksi saat ini (sejak 2026-12-12): **Nginx + PM2 + MySQL** di VPS Ubuntu, di belakang Cloudflare. Panduan lengkap: [[docs-deployment-vps]].

Jalur lain tetap tersedia:

1. **Docker + Dokploy + Cloudflare Tunnel** untuk server khusus. Detail di [[docs-deployment-dokploy]].
2. **Nginx + systemd** di VPS dengan IP publik. Detail di [[docs-deployment]].

Arsitektur Docker:

```text
Internet -> Cloudflare -> Tunnel -> cloudflared
  -> Traefik -> web (Nginx) -> api (Express) -> db (MySQL)
Admin -> Tailscale -> Dokploy :3000
```

Arsitektur Nginx + PM2 (dipakai saat ini):

```text
Internet -> Cloudflare -> Nginx (80/443)
  /       -> /var/www/adimas/frontend/dist (SPA)
  /api/   -> 127.0.0.1:4000 (Express, pm2 "adimas-api")
                -> MySQL localhost (database "adimas")
```

## Produksi saat ini

| Komponen | Nilai |
|---|---|
| URL | `https://adimas.mts-musidomulyo.cloud` |
| Aplikasi | `/var/www/adimas` |
| API | PM2 `adimas-api`, port 4000, user `deploy` |
| Frontend | `/var/www/adimas/frontend/dist` |
| Env API | `/var/www/adimas/backend/.env` (mode 600) |
| Nginx | `/etc/nginx/sites-available/adimas` |
| Database | `adimas`, user `adimas_user`@`localhost` |
| TLS | Let's Encrypt, redirect HTTP ke HTTPS |
| Backup | `/home/deploy/backups/adimas`, retensi 30 hari |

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

Jalankan dengan PM2 (dipakai di produksi):

```bash
cd /var/www/adimas/backend
pm2 start src/server.js --name adimas-api --time
pm2 save

# sekali saja agar hidup setelah reboot
sudo env PATH=/usr/bin:/bin pm2 startup systemd -u deploy --hp /home/deploy
pm2 save
pm2 status
```

Alternatif systemd: buat unit `adimas.service` dengan `ExecStart=/usr/bin/node src/server.js`, `WorkingDirectory=/var/www/adimas/backend`, `EnvironmentFile=/var/www/adimas/backend/.env`, lalu `systemctl enable --now adimas`.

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
git pull --ff-only origin main
cd backend && npm ci --omit=dev && npm run db:migrate
cd ../frontend && npm ci && VITE_API_URL=/api npm run build
pm2 restart adimas-api --update-env
pm2 save
```

## 7. Backup

Script native (tanpa Docker): `deploy/backup-db-native.sh`. Kredensial dibaca dari `~/.my-adimas.cnf` (mode 600).

```bash
/var/www/adimas/deploy/backup-db-native.sh
```

Contoh cron user `deploy`:

```cron
15 2 * * * /var/www/adimas/deploy/backup-db-native.sh >> /home/deploy/backups/backup.log 2>&1
```

Simpan minimal 30 hari dan uji restore ke database terpisah secara berkala. Jalur Docker memakai `deploy/backup-db.sh`.

## 8. WhatsApp worker

Worker berjalan di dalam proses API. **Jalankan hanya satu instance backend** (satu proses systemd), kecuali worker dipisah. Beberapa instance bisa mengirim pesan ganda.

## 9. Docker dan Dokploy (opsional)

Docker + Dokploy **tidak dipakai** di VPS produksi saat ini karena RAM 2,2 GB dan port 80/443/3000 sudah dipakai aplikasi lain. Jalur ini cocok untuk server khusus.

`docker-compose.dokploy.yml`: `db` dan `api` hanya di network internal, `web` tersambung ke `dokploy-network`, tanpa port publik. Domain diatur di panel Dokploy pada service `web` port 80, lalu diarahkan dari Cloudflare Tunnel ke `dokploy-traefik:80`.

- Panel Dokploy hanya lewat Tailscale; port 3000 ditolak dari firewall publik.
- Saat memakai Tunnel, HTTPS domain Dokploy dimatikan; Cloudflare memakai Full (strict).
- Compose hanya menjalankan migrasi. Seed demo diblokir di produksi.
- Admin pertama: `accounts:setup` dengan `ADMIN_USERNAME` dan `ADMIN_PASSWORD`.
- Backup: `deploy/backup-db.sh`, dijalankan dari root repo.

`docker-compose.yml` tersedia untuk uji lokal/standalone dengan port `WEB_PORT`. Build image sudah diuji lokal lewat Colima dan `docker compose up -d --build`. Halaman terkait: [[docs-deployment-dokploy]].

## Checklist go-live

- [ ] `/api/health` hijau.
- [ ] Login admin berhasil.
- [ ] Pengaturan sekolah dan periode aktif benar.
- [ ] Jenis tagihan dan tagihan awal dibuat.
- [ ] Pengaturan jam presensi sesuai.
- [ ] Kartu QR dicetak dan diuji scan.
- [ ] Pengirim WhatsApp per kelas dikonfigurasi dan diuji.
- [ ] Backup otomatis berjalan dan restore diuji.
- [ ] HTTPS aktif, redirect HTTP, dan Cloudflare Full (strict).
- [ ] `pm2 save` dan service `pm2-deploy` enabled.
- [ ] Port 4000 dan 3306 tidak terbuka ke publik.
- [ ] Hanya kunci SSH `openbot-deploy` yang aktif.

## Rollback

Jalur Nginx + PM2 (produksi saat ini):

1. `pm2 stop adimas-api`.
2. `git checkout <commit-sebelumnya>` di `/var/www/adimas`.
3. Restore backup database bila migrasi mengubah data.
4. `npm ci` backend/frontend dan build ulang frontend.
5. `pm2 start adimas-api`, lalu cek `/api/health`.

Jalur Docker/Dokploy:

1. Buka **Deployments** service, pilih deployment sebelumnya, lalu **Redeploy**.
2. Bila migrasi mengubah data, restore backup dari `deploy/backup-db.sh` ke database.
3. Cek `/api/health` dan login.

## Halaman terkait

- [[docs-deployment-vps]]
- [[docs-deployment]]
- [[docs-deployment-dokploy]]
- [[database-migration]]
- [[troubleshooting]]
- [[whatsapp-fonnte]]
