# Deploy ADIMAS di VPS: Nginx + PM2 + MySQL

Panduan ini adalah jalur produksi yang dipakai saat ini di
`https://adimas.mts-musidomulyo.cloud`. Server hanya menjalankan Nginx, PM2,
Node.js 22, dan MySQL 8 yang sudah tersedia. Tidak ada Docker di server ini.

Jalur Docker + Dokploy tetap tersedia untuk server khusus di
[`DEPLOYMENT-DOKPLOY.md`](DEPLOYMENT-DOKPLOY.md).

> Detail alamat IP, kunci SSH, dan password tidak ditulis di repo publik ini.
> Simpan di pengelola sandi atau catatan operasional yang privat.

## Arsitektur

```text
Internet (HTTPS)
   |
   v
Cloudflare (proxy, TLS publik, cache)
   |
   v
Nginx VPS :443 (sertifikat Let's Encrypt)
   |-- /            -> /var/www/adimas/frontend/dist (SPA React)
   |-- /api/        -> 127.0.0.1:4000 (Express, PM2 "adimas-api")
   |-- /assets/     -> file statis dengan cache 30 hari
   |
   v
MySQL 8 lokal -> database "adimas" (user "adimas_user"@localhost)
```

- Nginx menjadi satu-satunya pintu masuk. Port 4000 tidak dibuka ke publik.
- API berjalan sebagai proses PM2 milik user `deploy`, bukan root.
- Cloudflare meneruskan IP asli lewat `CF-Connecting-IP`; Nginx memakai
  `real_ip_header` agar pembatasan login per IP bekerja benar.
- Worker WhatsApp berjalan di proses API. Jalankan **satu** instance
  `adimas-api`.

## Ringkasan produksi

| Komponen | Nilai |
|---|---|
| URL | `https://adimas.mts-musidomulyo.cloud` |
| OS | Ubuntu 24.04 LTS |
| Node.js | 22.x |
| Process manager | PM2, service systemd `pm2-deploy` |
| Nama proses API | `adimas-api` |
| Direktori aplikasi | `/var/www/adimas` |
| Frontend | `/var/www/adimas/frontend/dist` |
| Konfigurasi API | `/var/www/adimas/backend/.env` (mode 600) |
| Nginx | `/etc/nginx/sites-available/adimas` |
| Database | `adimas`, user `adimas_user`@`localhost` |
| Sertifikat | Let's Encrypt, perpanjangan otomatis |
| Backup | `/home/deploy/backups/adimas`, retensi 30 hari, cron 02.15 |

## 1. Prasyarat server

- Ubuntu 24.04 dengan Nginx, MySQL 8, Node.js 22, npm, PM2, git, dan certbot.
- DNS domain sudah dikelola Cloudflare dan record-nya diproksikan ke IP VPS.
- User `deploy` punya akses tulis ke `/var/www` dan bisa memakai `sudo`.
- Port 80 dan 443 terbuka; port 4000 dan 3306 tidak perlu dibuka.

## 2. Database

Jalankan sebagai root MySQL (lewat `sudo mysql`):

```sql
CREATE DATABASE adimas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'adimas_user'@'localhost' IDENTIFIED BY '<password-kuat>';
GRANT ALL PRIVILEGES ON adimas.* TO 'adimas_user'@'localhost';
FLUSH PRIVILEGES;
```

Simpan password di pengelola sandi. Jangan memakai user `root` untuk aplikasi.

## 3. Kode dan dependensi

```bash
sudo mkdir -p /var/www/adimas
sudo chown deploy:deploy /var/www/adimas

git clone --branch main https://github.com/kancilciliq/app-pembayaran.git /var/www/adimas
cd /var/www/adimas

cd backend
npm ci --omit=dev

cd ../frontend
npm ci
VITE_API_URL=/api npm run build
```

## 4. Konfigurasi API

Buat `/var/www/adimas/backend/.env` (jangan commit):

```text
NODE_ENV=production
PORT=4000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=adimas_user
DB_PASSWORD=<password-database>
DB_NAME=adimas
JWT_SECRET=<string-acak-minimal-32-karakter>
JWT_EXPIRES_IN=12h
CORS_ORIGIN=https://adimas.mts-musidomulyo.cloud
TRUST_PROXY=1
```

```bash
chmod 600 /var/www/adimas/backend/.env
```

`CORS_ORIGIN` dan `JWT_SECRET` wajib benar. Aplikasi menolak start di produksi
bila salah satunya kosong atau terlalu pendek.

## 5. Migrasi dan akun admin

```bash
cd /var/www/adimas/backend
npm run db:migrate

ADMIN_USERNAME=admin \
ADMIN_PASSWORD='<password-admin-yang-kuat>' \
npm run accounts:setup
```

Di produksi, `accounts:setup` menolak berjalan tanpa `ADMIN_USERNAME` dan
`ADMIN_PASSWORD`. Tidak ada akun demo yang dibuat otomatis.

## 6. Jalankan API dengan PM2

```bash
cd /var/www/adimas/backend
pm2 start src/server.js --name adimas-api --time
pm2 save

# sekali saja, agar hidup lagi setelah reboot
sudo env PATH=/usr/bin:/bin pm2 startup systemd -u deploy --hp /home/deploy
pm2 save
```

Periksa:

```bash
pm2 status
pm2 logs adimas-api --lines 50
curl -sS http://127.0.0.1:4000/api/health
```

Jawaban sehat: `{"success":true,"data":{"status":"ok","database":"connected"}}`.

## 7. Nginx

Buat `/etc/nginx/sites-available/adimas`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name adimas.mts-musidomulyo.cloud;

    client_max_body_size 20m;

    # Percayai IP asli hanya dari jaringan Cloudflare.
    set_real_ip_from 173.245.48.0/20;
    set_real_ip_from 103.21.244.0/22;
    set_real_ip_from 103.22.200.0/22;
    set_real_ip_from 103.31.4.0/22;
    set_real_ip_from 141.101.64.0/18;
    set_real_ip_from 108.162.192.0/18;
    set_real_ip_from 190.93.240.0/20;
    set_real_ip_from 188.114.96.0/20;
    set_real_ip_from 197.234.240.0/22;
    set_real_ip_from 198.41.128.0/17;
    set_real_ip_from 162.158.0.0/15;
    set_real_ip_from 104.16.0.0/13;
    set_real_ip_from 104.24.0.0/14;
    set_real_ip_from 172.64.0.0/13;
    set_real_ip_from 131.0.72.0/22;
    set_real_ip_from 2400:cb00::/32;
    set_real_ip_from 2606:4700::/32;
    set_real_ip_from 2803:f800::/32;
    set_real_ip_from 2405:b500::/32;
    set_real_ip_from 2405:8100::/32;
    set_real_ip_from 2a06:98c0::/29;
    set_real_ip_from 2c0f:f248::/32;
    real_ip_header CF-Connecting-IP;

    root /var/www/adimas/frontend/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }

    location /assets/ {
        try_files $uri =404;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Aktifkan dan minta sertifikat:

```bash
sudo ln -sf /etc/nginx/sites-available/adimas /etc/nginx/sites-enabled/adimas
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d adimas.mts-musidomulyo.cloud --redirect
```

Certbot menambahkan blok 443 dan redirect HTTP ke HTTPS. Perpanjangan otomatis
ditangani timer systemd certbot.

## 8. Cloudflare

1. Record `adimas` bertipe A/CNAME ke IP VPS dan **Proxied** (awan oranye).
2. SSL/TLS mode **Full (strict)**. Sertifikat origin sudah valid dari Let's Encrypt.
3. Jangan mengaktifkan cache untuk `/api/*`.
4. Kalau memakai Cloudflare Tunnel, lihat catatan di
   [`DEPLOYMENT-DOKPLOY.md`](DEPLOYMENT-DOKPLOY.md); jalur Nginx ini tidak
   memerlukan tunnel.

## 9. Verifikasi go-live

```bash
curl -sS https://adimas.mts-musidomulyo.cloud/api/health
curl -sSI https://adimas.mts-musidomulyo.cloud/
```

Lalu uji di browser:

1. Login admin, guru, wali kelas, dan siswa.
2. Scan QR masuk/pulang dan presensi mapel.
3. Rekap bulanan dan ekspor Excel.
4. Impor Excel lebih dari 5 MB.
5. Gagal login 21 kali dari satu perangkat; perangkat lain harus tetap bisa.

## 10. Update aplikasi

```bash
cd /var/www/adimas
git pull --ff-only origin main

cd backend
npm ci --omit=dev
npm run db:migrate

cd ../frontend
npm ci
VITE_API_URL=/api npm run build

pm2 restart adimas-api --update-env
pm2 save
```

`.env` tidak ikut berubah karena tidak dilacak git. Selalu cek
`curl http://127.0.0.1:4000/api/health` setelah restart.

## 11. Backup dan restore

Script native ada di [`../deploy/backup-db-native.sh`](../deploy/backup-db-native.sh).
Contoh cron user `deploy`:

```cron
15 2 * * * /var/www/adimas/deploy/backup-db-native.sh >> /home/deploy/backups/backup.log 2>&1
```

Uji restore ke database terpisah:

```bash
gunzip -c /home/deploy/backups/adimas/adimas-YYYYMMDD-HHMMSS.sql.gz \
  | mysql -u root -p adimas_restore_test
```

Bandingkan jumlah siswa, tagihan, pembayaran, dan presensi sebelum menghapus
database uji.

## 12. Rollback

```bash
cd /var/www/adimas
git log --oneline -5
git checkout <commit-sebelumnya>
cd backend && npm ci --omit=dev && npm run db:migrate
cd ../frontend && npm ci && VITE_API_URL=/api npm run build
pm2 restart adimas-api --update-env
```

Migrasi database bersifat maju. Sebelum rollback yang mengubah skema, pulihkan
backup terakhir ke database baru, lalu arahkan `.env` ke database tersebut.

## 13. Troubleshooting

| Gejala | Penyebab umum | Tindakan |
|---|---|---|
| 502 Bad Gateway | `adimas-api` mati atau crash | `pm2 status`, `pm2 logs adimas-api` |
| 404 di semua halaman | vhost tidak aktif atau `root` salah | `nginx -T`, cek symlink dan path `dist` |
| 413 saat impor | batas upload terlalu kecil | naikkan `client_max_body_size` lalu reload |
| Semua user kena limit login | IP asli tidak terbaca | cek `real_ip_header` dan `TRUST_PROXY` |
| Database tidak terhubung | password atau user MySQL salah | uji `mysql -u adimas_user -p adimas` |
| Sertifikat kedaluwarsa | timer certbot mati | `sudo certbot renew --dry-run` |

## Catatan keamanan

- Hanya kunci SSH `openbot-deploy` yang diizinkan untuk user `deploy`.
- Password database, `JWT_SECRET`, dan password admin tidak masuk repo.
- Panel tidak memakai Dokploy di server ini. Tidak ada port 3000 yang terbuka.
- Backup berisi data siswa; simpan di direktori dengan izin ketat dan salin ke
  storage di luar server.
