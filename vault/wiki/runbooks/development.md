---
title: Runbook Development
type: runbook
updated: 2026-12-12
tags: [runbook, development]
sources:
  - README.md
  - backend/package.json
  - frontend/package.json
  - backend/src/config/env.js
  - backend/src/config/db-options.js
summary: Menyiapkan database, environment, dan menjalankan backend/frontend di lokal.
---

# Runbook: Development

## Prasyarat

- Node.js >= 18 (diverifikasi pada Node 22).
- MySQL 8 berjalan di lokal.
- Git.

## 1. Database

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS adimas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

## 2. Backend

```bash
cd backend
cp .env.example .env    # bila ada; isi nilainya
npm install
npm run db:migrate
npm run db:seed         # data demo; menolak bila sudah ada user
npm run dev             # http://localhost:4000
```

`backend/.env` wajib berisi minimal:

```text
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=adimas
JWT_SECRET=ganti-dengan-nilai-acak-panjang
PORT=4000
CORS_ORIGIN=http://localhost:5173
```

Cek kesehatan:

```bash
curl http://localhost:4000/api/health
```

## 3. Frontend

```bash
cd frontend
npm install
npm run dev             # http://localhost:5173
```

Vite mem-proxy `/api` ke `http://localhost:4000`, jadi `VITE_API_URL` tidak wajib di lokal.

## 4. Akun demo

Dari `npm run db:seed`:

| Peran | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin123!` |
| Admin | `bendahara2` | `Admin123!` |
| Siswa | NISN | NISN |

Setelah seed, data demo bisa dihapus dengan `npm run db:reset` (destruktif; butuh izin).

## 5. Perintah harian

```bash
cd backend && npm run smoke          # uji API terhadap server yang berjalan
cd frontend && npm run build         # cek build produksi
npm run wiki:status                  # dari akar repo
npm run wiki:lint
```

## 6. Sebelum menyerahkan perubahan

- Backend berjalan tanpa error.
- Frontend `npm run build` sukses.
- Wiki diperbarui untuk modul yang berubah.
- `npm run wiki:done` dan `npm run wiki:lint`.

## Troubleshooting singkat

| Gejala | Solusi |
|---|---|
| `Missing env: JWT_SECRET` | Isi `backend/.env`. |
| `ECONNREFUSED 3306` | MySQL belum jalan. |
| `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` / `caching_sha2_password` | Host database dianggap tidak tepercaya. Pakai `localhost`/`127.0.0.1`/`db`, atau set `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` untuk host tepercaya lain. |
| CORS 403 | Tambahkan origin frontend ke `CORS_ORIGIN`. |
| Login gagal setelah seed | Pakai username (`admin`), bukan email. |
| Worker WA error | Normal bila tabel/token belum siap; worker menonaktifkan diri. |

Detail masalah lain: [[troubleshooting]].

## Halaman terkait

- [[backend-express]]
- [[frontend-react]]
- [[database-migration]]
- [[auth-jwt]]
