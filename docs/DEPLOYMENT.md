# Deployment SIBAYAR

Panduan ini mencakup deployment produksi di VPS Linux (Ubuntu/Debian), konfigurasi Nginx, HTTPS, systemd, backup, dan alternatif Docker Compose.

> Untuk jalur Docker + Dokploy + Tailscale + Cloudflare Tunnel, lihat [`DEPLOYMENT-DOKPLOY.md`](DEPLOYMENT-DOKPLOY.md).

## Ringkasan Arsitektur Produksi

```
Internet
   │ HTTPS
   ▼
Nginx (port 80/443)
   ├── /            → frontend/dist (React SPA)
   └── /api/        → proxy ke 127.0.0.1:4000 (Express)
                          │
                          ▼
                     MySQL 8 (localhost)
```

- Frontend berupa file statis hasil `npm run build`.
- Backend berjalan sebagai service systemd (atau PM2).
- MySQL hanya mendengarkan localhost.
- Nginx menangani HTTPS dan meneruskan `/api`.

## Prasyarat Server

- Ubuntu 22.04/24.04 atau Debian 12.
- RAM minimal **1 GB** (2 GB lebih nyaman).
- Domain yang sudah diarahkan ke IP server (mis. `sibayar.sekolah.sch.id`).
- Akses SSH dengan sudo.

## 1. Install Dependensi

```bash
sudo apt update
sudo apt install -y nginx mysql-server git curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # minimal v18
```

Amankan MySQL:

```bash
sudo mysql_secure_installation
```

## 2. Siapkan Database

```bash
sudo mysql
```

```sql
CREATE DATABASE sibayar CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sibayar'@'localhost' IDENTIFIED BY 'PASSWORD_DATABASE_KUAT';
GRANT ALL PRIVILEGES ON sibayar.* TO 'sibayar'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

## 3. Deploy Aplikasi

```bash
sudo mkdir -p /var/www/sibayar
sudo chown -R $USER:$USER /var/www/sibayar
git clone <URL_REPOSITORY> /var/www/sibayar
cd /var/www/sibayar
```

### Backend

```bash
cd /var/www/sibayar/backend
cp .env.example .env
nano .env
```

Isi `.env` produksi:

```env
NODE_ENV=production
PORT=4000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=sibayar
DB_PASSWORD=PASSWORD_DATABASE_KUAT
DB_NAME=sibayar

JWT_SECRET=GANTI_DENGAN_STRING_ACAK_MINIMAL_32_KARAKTER
JWT_EXPIRES_IN=12h

CORS_ORIGIN=https://sibayar.sekolah.sch.id
```

Buat secret acak:

```bash
openssl rand -base64 48
```

Install dan migrasi:

```bash
npm ci --omit=dev
npm run db:migrate
npm run accounts:setup   # opsional: bendahara kedua + password siswa = NISN
# Opsional: isi data demo
# npm run db:seed
```

> Untuk produksi sungguhan, **jangan** jalankan `db:seed` jika tidak ingin data contoh. Buat akun admin pertama secara manual (lihat bagian [Membuat Admin Pertama](#membuat-admin-pertama)).
>
> `db:seed` membuat **dua** akun bendahara (`admin@sibayar.local` dan `bendahara2@sibayar.local`) dan menyetel password awal setiap siswa **sama dengan NISN-nya**. `accounts:setup` aman dijalankan berulang untuk database yang sudah ada.

Uji backend:

```bash
node src/server.js
# terminal lain:
curl http://127.0.0.1:4000/api/health
```

Hentikan dengan `Ctrl+C` setelah berhasil.

### Frontend

```bash
cd /var/www/sibayar/frontend
cp .env.example .env
# VITE_API_URL=/api sudah benar untuk reverse proxy Nginx
npm ci
npm run build
```

Hasil build ada di `/var/www/sibayar/frontend/dist`.

## 4. Jalankan Backend sebagai Service

Buat user sistem (opsional tetapi disarankan):

```bash
sudo useradd --system --home /var/www/sibayar --shell /usr/sbin/nologin sibayar
sudo chown -R sibayar:sibayar /var/www/sibayar
```

Buat file service:

```bash
sudo nano /etc/systemd/system/sibayar-api.service
```

```ini
[Unit]
Description=SIBAYAR API
After=network.target mysql.service
Wants=mysql.service

[Service]
Type=simple
User=sibayar
Group=sibayar
WorkingDirectory=/var/www/sibayar/backend
EnvironmentFile=/var/www/sibayar/backend/.env
ExecStart=/usr/bin/node src/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

# Pengerasan dasar
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true

[Install]
WantedBy=multi-user.target
```

Aktifkan:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sibayar-api
sudo systemctl status sibayar-api
sudo journalctl -u sibayar-api -f
```

### Alternatif PM2

```bash
sudo npm install -g pm2
cd /var/www/sibayar/backend
pm2 start src/server.js --name sibayar-api
pm2 save
pm2 startup
```

## 5. Konfigurasi Nginx

```bash
sudo nano /etc/nginx/sites-available/sibayar
```

```nginx
server {
    listen 80;
    server_name sibayar.sekolah.sch.id;

    root /var/www/sibayar/frontend/dist;
    index index.html;

    # Keamanan dasar
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options SAMEORIGIN;
    add_header Referrer-Policy strict-origin-when-cross-origin;

    # Ukuran upload (file Excel)
    client_max_body_size 5m;

    # API
    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # Aset statis dengan cache
    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Aktifkan:

```bash
sudo ln -s /etc/nginx/sites-available/sibayar /etc/nginx/sites-enabled/sibayar
sudo nginx -t
sudo systemctl reload nginx
```

## 6. HTTPS dengan Let's Encrypt

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d sibayar.sekolah.sch.id
```

Certbot akan mengubah konfigurasi Nginx dan memasang renewal otomatis. Uji:

```bash
sudo certbot renew --dry-run
```

Setelah HTTPS aktif, pastikan `CORS_ORIGIN` memakai `https://...` dan restart backend:

```bash
sudo systemctl restart sibayar-api
```

## 7. Membuat Admin Pertama

Jika tidak memakai seed, buat hash password lalu insert user admin.

```bash
cd /var/www/sibayar/backend
node -e "import('bcryptjs').then(async b => console.log(await b.default.hash('PasswordAdmin123!', 10)))"
```

Salin hash, lalu:

```bash
sudo mysql sibayar
```

```sql
INSERT INTO users (name, email, password_hash, role)
VALUES ('Bendahara Sekolah', 'admin@sekolah.sch.id', '<HASH_BCRYPT>', 'admin');
```

Ulangi perintah yang sama dengan email berbeda untuk membuat **bendahara kedua** bila sekolah memakai dua akun.

Login, lalu ganti password melalui menu akun. Siswa login memakai **NISN** (password awal = NISN).

## 8. Update Aplikasi

```bash
cd /var/www/sibayar
sudo -u sibayar git pull

cd backend
sudo -u sibayar npm ci --omit=dev
sudo -u sibayar npm run db:migrate

cd ../frontend
sudo -u sibayar npm ci
sudo -u sibayar npm run build

sudo systemctl restart sibayar-api
sudo systemctl reload nginx
```

## 9. Backup Harian

Buat folder backup:

```bash
sudo mkdir -p /var/backups/sibayar
sudo chown sibayar:sibayar /var/backups/sibayar
```

Skrip:

```bash
sudo nano /usr/local/bin/backup-sibayar.sh
```

```bash
#!/usr/bin/env bash
set -euo pipefail

DATE=$(date +%F-%H%M)
DIR=/var/backups/sibayar
FILE="$DIR/sibayar-$DATE.sql.gz"

mysqldump --single-transaction --routines --triggers \
  -u sibayar -p"PASSWORD_DATABASE_KUAT" sibayar | gzip > "$FILE"

# Simpan 30 hari terakhir
find "$DIR" -name 'sibayar-*.sql.gz' -mtime +30 -delete

echo "Backup selesai: $FILE"
```

```bash
sudo chmod +x /usr/local/bin/backup-sibayar.sh
```

Jadwalkan tiap hari pukul 01.00:

```bash
sudo crontab -e
```

```cron
0 1 * * * /usr/local/bin/backup-sibayar.sh >> /var/log/backup-sibayar.log 2>&1
```

Uji restore di database terpisah sebelum benar-benar dibutuhkan.

## 10. Alternatif Docker Compose

Repositori menyertakan `docker-compose.yml` (lokal/standalone), `docker-compose.dokploy.yml` (Dokploy), `backend/Dockerfile`, `frontend/Dockerfile`, dan `frontend/nginx.conf`.

```bash
cd /var/www/sibayar
cp .env.docker.example .env
# Edit .env: ganti password MySQL dan JWT_SECRET
docker compose up -d --build
docker compose logs -f api
```

Akses `http://IP_SERVER:8080` (ubah `WEB_PORT` di `.env` bila perlu). Untuk HTTPS, letakkan Nginx/Caddy di depan, atau pakai jalur Dokploy + Cloudflare Tunnel di [`DEPLOYMENT-DOKPLOY.md`](DEPLOYMENT-DOKPLOY.md).

Perintah berguna:

```bash
docker compose ps
docker compose exec api npm run db:migrate
docker compose down
```

Jangan menjalankan `db:seed` di produksi. Compose hanya menjalankan migrasi; buat admin dengan `npm run accounts:setup` (isi `ADMIN_USERNAME` dan `ADMIN_PASSWORD`).

Backup volume database:

```bash
docker compose exec -T db sh -c 'exec mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" sibayar' | gzip > backup.sql.gz
```

## Checklist Go-Live

- [ ] `JWT_SECRET` acak dan panjang.
- [ ] Password database kuat; user MySQL hanya akses database `sibayar`.
- [ ] `CORS_ORIGIN` berisi domain produksi saja.
- [ ] HTTPS aktif dan redirect HTTP → HTTPS.
- [ ] Akun demo dihapus atau password diganti.
- [ ] Akun siswa tidak memakai NISN sebagai password di sekolah sungguhan (minta siswa mengganti password).
- [ ] Backup harian berjalan dan pernah diuji restore.
- [ ] Log dipantau (`journalctl -u sibayar-api`).
- [ ] Firewall hanya membuka 22, 80, 443.
- [ ] MySQL tidak terbuka ke internet.
- [ ] Uji alur: login admin → siswa → tagihan → impor/ekspor Excel → pembayaran → edit/void → kuitansi → rekap → login siswa pakai NISN.

## Troubleshooting

| Gejala | Kemungkinan penyebab | Solusi |
|---|---|---|
| `502 Bad Gateway` | Backend mati / port salah | `systemctl status sibayar-api`, cek `PORT`. |
| Halaman putih setelah refresh | SPA fallback belum ada | Pastikan `try_files $uri /index.html`. |
| Login gagal, API 500 | Database belum dimigrasi | Jalankan `npm run db:migrate`. |
| `CORS origin tidak diizinkan` | `CORS_ORIGIN` salah | Samakan dengan domain frontend, restart API. |
| Kuitansi tidak muncul | Popup/print diblokir | Izinkan print dialog browser. |
| File Excel tidak terunduh | Nginx memblokir | Pastikan `location /api/` meneruskan header `Content-Disposition`. |
| Data hilang setelah restart | Volume Docker salah | Gunakan volume `db_data` di compose. |

## Log dan Monitoring

```bash
sudo journalctl -u sibayar-api -n 100 --no-pager
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

Untuk monitoring uptime, arahkan health check ke `https://domain/api/health`.
