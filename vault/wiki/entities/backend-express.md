---
title: Backend Express
type: entity
updated: 2026-12-12
tags: [backend, express]
sources:
  - backend/src/app.js
  - backend/src/server.js
  - backend/src/config/env.js
  - backend/src/config/db.js
  - backend/src/config/db-options.js
summary: API Node.js/Express ADIMAS: bootstrap, middleware, modul, dan konfigurasi.
---

# Backend Express

Backend ADIMAS adalah REST API Node.js (>=18) dengan Express 4 dan ES modules. Semua modul mengikuti pola `routes` → `controller` → `service`.

## Bootstrap

`backend/src/server.js`:

1. `pingDatabase()`; gagal → log lalu `process.exit(1)`.
2. `app.listen(env.port)` (default `4000`).
3. `mulaiWorkerWA()` untuk antrean WhatsApp.
4. `SIGINT`/`SIGTERM` → hentikan worker, tutup server, tutup pool.

`backend/src/app.js` — urutan middleware:

1. `trust proxy`
2. `helmet()`
3. `cors()` dengan allowlist dari `CORS_ORIGIN`; origin lain → 403
4. `express.json({ limit: '1mb' })`
5. `express.urlencoded()`
6. `morgan()`
7. Routes
8. `notFoundHandler` → `errorHandler`

## Konfigurasi

Wajib ada di `backend/.env`: `DB_HOST`, `DB_USER`, `DB_NAME`, `JWT_SECRET`. Opsional: `PORT` (4000), `DB_PORT` (3306), `DB_PASSWORD`, `JWT_EXPIRES_IN` (12h), `CORS_ORIGIN`, `TRUST_PROXY` (default `1` hop; `true`/`false`/angka).

Pool MySQL: `mysql2/promise`, limit 10, `decimalNumbers`, `dateStrings`, `utf8mb4`. Helper `withTransaction(work)` dan `pingDatabase()` ada di `backend/src/config/db.js`.

Autentikasi MySQL 8+/9 memakai `caching_sha2_password`. `backend/src/config/db-options.js` menambahkan `allowPublicKeyRetrieval` hanya untuk host tepercaya (`127.0.0.1`, `localhost`, `::1`, `db`). Host lain perlu TLS atau `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true`. Semua skrip database memakai helper yang sama.

Di produksi, `env.js` menolak start bila `CORS_ORIGIN` kosong atau `JWT_SECRET` kurang dari 32 karakter.

## Modul

| Modul | Prefiks | Inti |
|---|---|---|
| auth | `/api/auth` | Login, `me`, ganti password. |
| users | `/api/users` | CRUD pengguna, reset password, siswa tanpa akun. |
| students | `/api/students` | CRUD siswa, impor/ekspor, naik kelas, akun siswa. |
| bills | `/api/bills` | Generate, daftar, diskon, hapus, ekspor. |
| bill-types | `/api/bill-types` | Master jenis tagihan. |
| payments | `/api/payments` | Pembayaran, kuitansi, edit, void. |
| reports | `/api/reports` | Rekap pembayaran + Excel. |
| dashboard | `/api` | Dashboard admin dan `/me/*` siswa. |
| settings | `/api/settings` | Profil sekolah dan periode. |
| presensi | `/api/presensi` | Scan, rekap, jam presensi. |
| mapel | `/api/mapel` | Mapel, penugasan, presensi sesi. |
| wa | `/api/wa` | Pengirim WhatsApp dan status antrean. |

Detail endpoint dan hak akses: [[peta-kode]] dan [[matriks-akses-peran]].

## Pola modul

`[[konvensi-modul-backend]]` menjelaskan aturan:

- `*.routes.js` — endpoint + `authenticate`/`authorize`.
- `*.controller.js` — validasi Zod + bentuk respons.
- `*.service.js` — SQL dan aturan bisnis, transaksi.

## Risiko

- Worker WhatsApp berjalan di proses API; beberapa instance bisa mengirim ganda.
- Kunci scan hanya di memori proses.
- `presensi` memakai `CURDATE()` database tetapi jendela jam memakai waktu `Asia/Jakarta`; pastikan timezone database konsisten.
- Belum ada test framework; hanya `scripts/smoke-test.js`.
- Beberapa pesan dan nama masih `sibayar`.

## Halaman terkait

- [[frontend-react]]
- [[database-mysql]]
- [[auth-jwt]]
- [[development]]
