# ADIMAS — Aplikasi Digital Madrasah

**ADIMAS Aplikasi Digital Madrasah.**
Aplikasi web untuk bendahara sekolah mencatat tagihan, menerima pembayaran tunai di loket, mencetak kuitansi, dan menyusun rekap; plus modul **presensi** (kartu QR siswa, rekap scan, rekap mapel, kelola mapel, pengaturan jam, manajemen pengguna). Siswa dan orang tua dapat memantau tanggungan serta riwayat pembayaran melalui portal terpisah. Schema presensi kompatibel migrasi dari app-presensi — lihat `docs/MIGRASI-APP-PRESENSI.md`. *(Catatan repo: package/folder masih bernama `sibayar`.)*

![Status](https://img.shields.io/badge/status-siap%20pakai-1b5b39)
![Node](https://img.shields.io/badge/node-%3E%3D18-1b5b39)
![MySQL](https://img.shields.io/badge/mysql-8%2B-1b5b39)
![React](https://img.shields.io/badge/react-18-1b5b39)

## Daftar Isi

- [Fitur](#fitur)
- [Arsitektur Singkat](#arsitektur-singkat)
- [Prasyarat](#prasyarat)
- [Menjalankan di Komputer Lokal](#menjalankan-di-komputer-lokal)
- [Akun Demo](#akun-demo)
- [Perintah Penting](#perintah-penting)
- [Struktur Proyek](#struktur-proyek)
- [Dokumentasi](#dokumentasi)
- [Deployment](#deployment)
- [Keamanan](#keamanan)
- [Batasan Versi Ini](#batasan-versi-ini)

## Fitur

### Peran Bendahara (admin)

- **Dashboard** — total pemasukan, total tunggakan, jumlah siswa, persentase tagihan lunas, grafik pemasukan bulanan, tunggakan per kelas, dan pembayaran terakhir.
- **Data siswa** — tambah, ubah, hapus, cari, filter kelas/status, impor **Excel (.xlsx)** dari template, ekspor data ke Excel, dan reset password siswa.
- **Akun siswa otomatis** — setiap siswa baru mendapat akun login dengan **NISN** sebagai username dan password awal.
- **Tagihan** — buat tagihan untuk semua siswa atau **per siswa**, atur potongan lewat menu Potongan Biaya, filter, hapus tagihan, dan **cetak rekap tunggakan ke Excel**.
- **Pembayaran tunai** — cari siswa dengan mengetik nama/NISN, pilih semester → jenis tagihan → tagihan, bayar penuh atau sebagian, lalu cetak kuitansi.
- **Koreksi pembayaran** — **edit** (nominal, tanggal, catatan) dan **void** (pembatalan dengan alasan) langsung dari daftar pembayaran.
- **Kuitansi** — nomor otomatis `SB.YYYY.NNN`, terbilang, status `LUNAS`/`SEBAGIAN`, dan sisa tagihan.
- **Rekap pembayaran** — filter bulan/kelas/jenis, ringkasan, ekspor **Excel**, dan cetak laporan.
- **Pengaturan** — profil sekolah, kop kuitansi, tahun ajaran/semester aktif, dan jenis tagihan.
- **Keamanan** — JWT, password hash bcrypt, pembatasan percobaan login, validasi Zod, dan kontrol akses per peran.

### Peran Siswa / Orang Tua

- **Dashboard** — sisa tanggungan, progres pembayaran, tagihan yang belum lunas, dan pembayaran terakhir.
- **Tanggungan saya** — daftar tagihan lengkap dengan nominal, potongan, pembayaran, sisa, jatuh tempo, status, dan rincian per tagihan.
- **Riwayat pembayaran** — melihat dan mencetak ulang kuitansi.
- **Hanya baca** — siswa tidak dapat mengubah data apa pun.

## Arsitektur Singkat

```
Browser
  │
  ├── React + Vite (port 5173 saat development)
  │        │  /api (proxy)
  │        ▼
  └── Express REST API (port 4000)
           │  mysql2 pool
           ▼
       MySQL 8 (database sibayar)
```

- **Backend**: Node.js 18+, Express 4, ES Modules, `mysql2/promise`, Zod, JWT, bcryptjs.
- **Frontend**: React 18, React Router 6, Vite 6, Lucide icons, CSS murni.
- **Database**: MySQL 8 / MariaDB 10.6+ dengan `utf8mb4`.
- **Modular**: setiap domain backend punya folder `routes`, `controller`, `service` sendiri.

Detail lengkap ada di [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Prasyarat

- Node.js **18 atau lebih baru** dan npm.
- MySQL **8.0+** (MariaDB 10.6+ juga bisa).
- Git (opsional).
- Untuk deployment: Nginx, systemd/PM2, dan akses server Linux.

## Menjalankan di Komputer Lokal

### 1. Siapkan database

Masuk sebagai root MySQL, lalu buat database dan user khusus aplikasi:

```sql
CREATE DATABASE sibayar CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sibayar'@'localhost' IDENTIFIED BY 'ganti_password_kuat';
GRANT ALL PRIVILEGES ON sibayar.* TO 'sibayar'@'localhost';
FLUSH PRIVILEGES;
```

### 2. Jalankan backend

```bash
cd backend
cp .env.example .env
# Edit .env: isi DB_PASSWORD, DB_NAME, dan JWT_SECRET
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

API berjalan di `http://localhost:4000`. Cek dengan:

```bash
curl http://localhost:4000/api/health
```

### 3. Jalankan frontend

Buka terminal lain:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Buka `http://localhost:5173`.

> Development memakai proxy Vite: `/api` diteruskan ke `http://localhost:4000`, jadi `VITE_API_URL=/api` cukup.

### 4. Masuk

Gunakan akun demo di bawah, lalu **ganti password** melalui menu akun.

## Akun Demo

| Peran | Login (email / NISN) | Password |
|---|---|---|
| Bendahara 1 | `admin@sibayar.local` | `Admin123!` |
| Bendahara 2 | `bendahara2@sibayar.local` | `Admin123!` |
| Siswa / Orang Tua | `0071234569` (NISN) | `0071234569` (sama dengan NISN) |

Siswa masuk cukup dengan **NISN dan password awal yang sama dengan NISN**. Bendahara masuk dengan email.

Akun siswa demo adalah **Citra Maharani** (kelas 7A, penerima beasiswa).

Data seed: **13 siswa, 42 tagihan, 18 pembayaran**, periode aktif **Ganjil 2026/2027**.

> Akun demo hanya untuk pengembangan. Hapus atau ganti sebelum dipakai di sekolah sungguhan.

Database yang sudah terisi data (misal setelah dipakai sekolah) tidak perlu di-seed ulang. Jalankan dua perintah ini untuk menambah bendahara kedua dan menyamakan password siswa dengan NISN:

```bash
cd backend
npm run db:migrate       # menambah kolom void pada tabel payments bila belum ada
npm run accounts:setup   # membuat bendahara kedua + password siswa = NISN
```

## Perintah Penting

Semua perintah backend dijalankan dari folder `backend`.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan API dengan nodemon (auto reload). |
| `npm start` | Menjalankan API produksi. |
| `npm run db:migrate` | Membuat database/tabel dan pengaturan awal. Aman dijalankan berulang. |
| `npm run db:seed` | Mengisi data demo jika database masih kosong. |
| `npm run db:reset` | **Menghapus semua data** lalu mengisi ulang data demo. |
| `npm run accounts:setup` | Menambah bendahara kedua dan menyamakan password siswa dengan NISN. Aman dijalankan berulang. |
| `npm run smoke` | Uji alur API utama (login NISN, siswa, tagihan, Excel, pembayaran, edit/void, laporan). |

Frontend:

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server development Vite. |
| `npm run build` | Build produksi ke `frontend/dist`. |
| `npm run preview` | Melihat hasil build secara lokal. |

## Struktur Proyek

```
sibayar/
├── backend/
│   ├── scripts/            # migrate, seed, smoke test
│   ├── src/
│   │   ├── config/         # env & koneksi database
│   │   ├── db/schema.sql   # skema tabel
│   │   ├── middleware/     # auth, validasi, error handler
│   │   ├── modules/        # auth, students, bills, payments, reports, settings, dashboard
│   │   ├── utils/          # ApiError, pagination, format, money
│   │   ├── app.js          # konfigurasi Express
│   │   └── server.js       # entry point
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/            # client fetch + token
│   │   ├── components/     # layout, tabel, modal, kuitansi, dsb.
│   │   ├── contexts/       # auth, settings, toast
│   │   ├── hooks/          # useApi, useDebounced
│   │   ├── pages/          # halaman admin & portal siswa
│   │   ├── styles/         # index.css
│   │   └── utils/          # format rupiah, tanggal, terbilang, print
│   └── vite.config.js
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── DEPLOYMENT-VPS.md
│   ├── DEPLOYMENT.md
│   ├── DEPLOYMENT-DOKPLOY.md
│   ├── GITHUB.md
│   └── USER-GUIDE.md
├── deploy/
│   ├── backup-db.sh
│   └── backup-db-native.sh
├── docker-compose.yml
└── README.md
```

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [`docs/API.md`](docs/API.md) | Daftar endpoint, autentikasi, parameter, contoh request/response. |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Skema tabel, relasi, status tagihan, dan aturan bisnis. |
| [`docs/DEPLOYMENT-VPS.md`](docs/DEPLOYMENT-VPS.md) | Jalur produksi saat ini: Nginx + PM2 + MySQL, Cloudflare, HTTPS, backup, rollback. |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Deployment VPS umum dengan Nginx + systemd/PM2, HTTPS, backup, Docker. |
| [`docs/DEPLOYMENT-DOKPLOY.md`](docs/DEPLOYMENT-DOKPLOY.md) | Deploy Docker di VPS dengan Dokploy, Tailscale, dan Cloudflare Tunnel. |
| [`docs/USER-GUIDE.md`](docs/USER-GUIDE.md) | Panduan langkah demi langkah untuk bendahara dan siswa. |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Struktur kode, alur request, keputusan desain, dan pengembangan. |
| [`docs/GITHUB.md`](docs/GITHUB.md) | Langkah detail inisialisasi Git dan push proyek ke GitHub. |

## Deployment

Produksi saat ini berjalan di `https://adimas.mts-musidomulyo.cloud` dengan **Nginx + PM2 + MySQL** di VPS Ubuntu. Cloudflare menjadi proxy HTTPS, API berjalan di `127.0.0.1:4000`, dan frontend statis disajikan Nginx. Panduan lengkap, termasuk update, backup, dan rollback: [`docs/DEPLOYMENT-VPS.md`](docs/DEPLOYMENT-VPS.md).

Ringkasan update di server:

```bash
cd /var/www/adimas
git pull --ff-only origin main
cd backend && npm ci --omit=dev && npm run db:migrate
cd ../frontend && npm ci && VITE_API_URL=/api npm run build
pm2 restart adimas-api --update-env
```

Jalur Docker tetap tersedia untuk server khusus:

```bash
cp .env.docker.example .env    # isi password MySQL dan JWT_SECRET
docker compose up -d --build
curl http://localhost:8080/api/health
```

`docker-compose.dokploy.yml` dipakai untuk Dokploy: tanpa port publik, `web` tersambung ke `dokploy-network`. Panduan Docker + Dokploy + Tailscale + Cloudflare Tunnel ada di [`docs/DEPLOYMENT-DOKPLOY.md`](docs/DEPLOYMENT-DOKPLOY.md).

## Keamanan

- Password disimpan sebagai hash **bcrypt** (10 salt rounds).
- Autentikasi memakai **JWT** dengan masa berlaku default 12 jam.
- Login dibatasi **20 percobaan per 15 menit per IP**.
- Semua input divalidasi dengan **Zod** di backend.
- Query database memakai **prepared statement** (`?`) untuk mencegah SQL injection.
- **Helmet** memasang header keamanan; CORS dibatasi ke origin yang dikonfigurasi.
- Siswa hanya bisa membaca data miliknya sendiri; endpoint admin dilindungi `authorize('admin')`.
- Kuitansi dan rekap dicetak lewat browser, bukan file publik, sehingga tidak bisa diakses tanpa login.

Checklist produksi:

1. Ganti `JWT_SECRET` dengan string acak minimal 32 karakter.
2. Gunakan password database yang kuat dan user MySQL terbatas.
3. Set `CORS_ORIGIN` ke domain frontend sebenarnya.
4. Aktifkan HTTPS.
5. Ganti password akun demo atau hapus akun demo.
6. Batasi akses MySQL ke localhost/private network.
7. Jadwalkan backup database.

## Batasan Versi Ini

Fitur berikut **belum** tersedia dan dapat menjadi pengembangan lanjutan:

- Pembayaran **online** (transfer/QRIS/payment gateway). Versi ini khusus tunai di loket.
- **Satu akun orang tua untuk beberapa anak**. Saat ini satu akun terhubung ke satu siswa.
- **Notifikasi WhatsApp/email** otomatis untuk pengingat tunggakan.
- **Backup otomatis dari dalam aplikasi**. Di server produksi saat ini backup berjalan lewat cron + `mysqldump`; lihat [`docs/DEPLOYMENT-VPS.md`](docs/DEPLOYMENT-VPS.md).
- **Multi-sekolah** dalam satu instalasi. Pengaturan hanya untuk satu sekolah.
- **Audit log** perubahan data.
- **Cetak langsung ke printer thermal**; kuitansi dicetak melalui dialog print browser.
- **Reset password mandiri** untuk siswa (saat ini direset oleh bendahara).
- **Impor Excel** memakai format tetap dan maksimal 500 baris sekali impor.
- **PWA/offline mode**.

## Lisensi

Proyek ini dibuat untuk kebutuhan internal sekolah. Silakan sesuaikan lisensi sesuai kebijakan institusi.
