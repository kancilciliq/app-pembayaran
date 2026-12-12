# Deploy ADIMAS di VPS: Dokploy + Tailscale + Cloudflare Tunnel

> **Status:** jalur ini opsional, bukan produksi saat ini. Server
> `adimas.mts-musidomulyo.cloud` memakai Nginx + PM2 + MySQL karena RAM 2,2 GB
> dan port 80/443/3000 sudah dipakai aplikasi lain. Lihat
> [`DEPLOYMENT-VPS.md`](DEPLOYMENT-VPS.md) untuk jalur yang benar-benar dipakai.

Panduan ini untuk server Ubuntu khusus yang menjalankan Docker, panel Dokploy, akses lewat GitHub, panel privat lewat Tailscale, dan publik lewat Cloudflare Tunnel tanpa membuka port 80/443.

Panduan Nginx + systemd lama tetap ada di [`DEPLOYMENT.md`](DEPLOYMENT.md) sebagai alternatif.

## Arsitektur

```text
User -> Cloudflare (HTTPS) -> Cloudflare Tunnel -> cloudflared
     -> Traefik (Dokploy) -> web (Nginx) -> api (Express) -> db (MySQL)

Admin -> Tailscale -> http://<tailnet-ip>:3000 (panel Dokploy)
```

- Hanya cloudflared yang menghubungi internet (keluar). Tidak ada port publik.
- `web`, `api`, dan `db` berada di network internal Docker.
- Hanya `web` yang tersambung ke `dokploy-network` agar bisa diarahkan Traefik.
- Worker WhatsApp berjalan di proses API. Jalankan **satu replika** API.

## Yang perlu disiapkan

| Kebutuhan | Keterangan |
|---|---|
| VPS | Ubuntu 22.04/24.04, minimal 2 GB RAM dan 30 GB disk |
| Akses SSH | User dengan `sudo` (root atau user biasa) |
| Domain | Dikelola Cloudflare (free tier cukup) |
| GitHub | Repo berisi kode ADIMAS, branch `main` |
| Rahasia | Password MySQL, `JWT_SECRET` acak, password admin |

## 1. Siapkan VPS dan Tailscale

```bash
sudo apt update && sudo apt upgrade -y
sudo timedatectl set-timezone Asia/Jakarta

# Tailscale dipasang sebelum Dokploy agar panel tidak pernah terbuka ke publik
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --ssh
tailscale ip -4
```

Di firewall provider VPS (Hetzner/DO/AWS), izinkan hanya:

- TCP 22 (SSH)
- TCP 80 dan 443 (hanya bila tidak memakai Tunnel; bisa ditutup setelah Tunnel aktif)
- UDP 41641 (Tailscale)
- **Tolak TCP 3000 dari publik**

UFW saja tidak cukup karena Docker menulis aturan iptables sendiri. Verifikasi dari jaringan seluler bahwa `http://IP_PUBLIK:3000` tidak bisa dibuka.

Jika RAM hanya 2 GB, tambahkan swap agar build tidak kehabisan memori:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. Install Dokploy

Pastikan port 80, 443, dan 3000 kosong (hentikan Nginx/systemd lama bila ada).

```bash
curl -sSL https://dokploy.com/install.sh | sh
```

Buka `http://<tailnet-ip>:3000`, buat akun admin **segera**, lalu aktifkan 2FA. Jangan menunda: selama akun belum dibuat, siapa pun yang bisa mencapai port 3000 dapat mengklaim instalasi.

## 3. Hubungkan GitHub

Di Dokploy: **Settings → Git → GitHub**, pasang GitHub App pada repo ADIMAS. Pilih hanya repo yang diperlukan.

## 4. Buat service Compose

1. **Projects → Create Project**, misalnya `adimas`.
2. **Create Service → Compose**.
3. Isi:
   - Provider: GitHub
   - Repository: repo ADIMAS
   - Branch: `main`
   - Compose path: `docker-compose.dokploy.yml`
   - Build path: `/`
4. Buka tab **Environment**, isi nilai berikut (contoh ada di `.env.dokploy.example`):

```text
MYSQL_ROOT_PASSWORD=<acak kuat>
MYSQL_PASSWORD=<acak kuat, berbeda dari root>
JWT_SECRET=<acak minimal 32 karakter>
CORS_ORIGIN=https://adimas.domainanda.com
TRUST_PROXY=1
```

5. Aktifkan **Auto Deploy**, lalu **Deploy**.

Tunggu sampai `db` healthy, `api` menjalankan migrasi, dan `web` sehat. Cek log service `api` bila gagal.

> Jangan menjalankan `db:seed` di produksi. Compose hanya menjalankan migrasi. Seed demo diblokir saat `NODE_ENV=production`.

## 5. Domain dan Cloudflare Tunnel

### 5.1 Buat tunnel

Cloudflare Dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel** → pilih **Cloudflared** → salin token.

### 5.2 Jalankan cloudflared di Dokploy

**Create Service → Compose → Raw**, lalu gunakan:

```yaml
services:
  cloudflared:
    image: cloudflare/cloudflared:latest
    restart: unless-stopped
    command: tunnel --no-autoupdate run
    environment:
      - TUNNEL_TOKEN=${TUNNEL_TOKEN}
    networks:
      - dokploy-network

networks:
  dokploy-network:
    external: true
```

Simpan `TUNNEL_TOKEN` di tab Environment service tersebut, lalu Deploy.

### 5.3 Arahkan hostname

Di tunnel Cloudflare → **Published application routes → Add**:

- Subdomain: `adimas`
- Domain: domain Anda
- Service: `HTTP` → `dokploy-traefik:80`

Di Cloudflare **SSL/TLS**, pilih **Full (strict)**. Jangan pakai **Flexible**.

### 5.4 Domain di Dokploy

Buka service Compose ADIMAS → service `web` → **Domains**:

- Host: `adimas.domainanda.com`
- Port: `80`
- HTTPS: **mati**
- Certificate: **none**

Redeploy service setelah menambah domain. Dengan Tunnel, Cloudflare yang menangani sertifikat; HTTPS di Dokploy akan menimbulkan redirect loop.

### 5.5 Tutup port publik

Setelah domain berjalan, tutup TCP 80/443 di firewall provider. Hanya Tailscale dan Cloudflare Tunnel yang diperlukan.

## 6. Buat admin pertama

Jangan pakai akun demo. Jalankan dari server (di direktori repo):

```bash
docker compose -f docker-compose.dokploy.yml exec \
  -e ADMIN_USERNAME=admin \
  -e ADMIN_NAME="Bendahara Sekolah" \
  -e ADMIN_PASSWORD='PasswordKuatSekali!' \
  api npm run accounts:setup
```

Akun hanya dibuat bila username belum ada. Ganti password lewat menu akun setelah login pertama.

## 7. Backup

Skrip `deploy/backup-db.sh` membuat dump terkompresi dan menghapus backup lebih lama dari 30 hari.

```bash
cd /opt/adimas
sudo mkdir -p /var/backups/adimas
sudo chown "$USER":"$USER" /var/backups/adimas
COMPOSE_FILE=docker-compose.dokploy.yml ./deploy/backup-db.sh
```

Jadwalkan harian:

```cron
0 1 * * * cd /opt/adimas && COMPOSE_FILE=docker-compose.dokploy.yml ./deploy/backup-db.sh >> /var/log/adimas-backup.log 2>&1
```

Uji restore ke database terpisah:

```bash
gunzip -c /var/backups/adimas/adimas-YYYYmmdd-HHMMSS.sql.gz \
  | docker compose -f docker-compose.dokploy.yml exec -T db \
      sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" adimas_restore'
```

Salin backup ke storage lain (S3, rclone, atau komputer sekolah). Backup di server yang sama bukan backup.

## 8. Update dan rollback

Update normal: push ke `main`, Dokploy membangun dan men-deploy otomatis.

Sebelum update yang mengubah skema:

1. Jalankan backup.
2. Deploy.
3. Cek `/api/health` dan login.

Rollback:

1. Dokploy → service → **Deployments** → pilih deployment sebelumnya → **Redeploy**.
2. Bila migrasi mengubah data, restore backup ke database.
3. Cek health dan login.

## 9. Verifikasi go-live

- [ ] `https://adimas.domainanda.com/api/health` → `database: connected`.
- [ ] Login admin, guru, wali kelas, dan siswa.
- [ ] Scan QR masuk/pulang dan presensi mapel.
- [ ] Rekap bulanan dan ekspor Excel.
- [ ] Impor Excel siswa.
- [ ] Panel Dokploy hanya bisa dibuka lewat Tailscale.
- [ ] Port 80/443/3000 tertutup dari publik.
- [ ] Backup berjalan dan restore diuji.
- [ ] `CORS_ORIGIN` hanya berisi domain produksi.
- [ ] 2FA panel Dokploy aktif.

## 10. Troubleshooting

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Cloudflare 404 | `web` tidak di `dokploy-network`, atau domain belum di-redeploy | Cek network service, simpan ulang domain, redeploy |
| Redirect loop | HTTPS Dokploy aktif padahal lewat Tunnel | Matikan HTTPS domain Dokploy |
| 502 dari Traefik | Container `web` tidak sehat | Cek log `web`, healthcheck, port 80 |
| `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` | Host MySQL tidak dianggap lokal | Sudah ditangani `db-options.js`; pastikan `DB_HOST=db` |
| `EADDRINUSE :4000` | Dua proses API | Hanya satu replika API |
| Data hilang setelah redeploy | Volume salah | Pastikan volume `db_data` tidak dihapus |

## 11. Keamanan

- Simpan rahasia hanya di Environment Dokploy, bukan di repo.
- Rotasi `JWT_SECRET` akan memaksa semua pengguna login ulang.
- Jangan buka port 3000 ke publik.
- Batasi akses SSH lewat Tailscale.
- Aktifkan notifikasi Cloudflare/Dokploy untuk kegagalan deploy.
