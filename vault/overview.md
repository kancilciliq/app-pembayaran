---
title: Ringkasan Proyek ADIMAS
type: overview
updated: 2026-12-11
tags: [overview]
sources:
  - README.md
  - backend/src/app.js
  - frontend/src/App.jsx
  - backend/src/db/schema.sql
summary: Sintesis ADIMAS: aplikasi madrasah untuk keuangan sekolah, presensi QR, dan administrasi akademik.
---

# ADIMAS — Aplikasi Digital Madrasah

ADIMAS adalah aplikasi web untuk madrasah/sekolah dengan dua pekerjaan utama: **mengelola keuangan sekolah** (tagihan, pembayaran tunai, kuitansi, rekap) dan **mengelola presensi** (scan QR siswa, presensi per mata pelajaran, rekap, notifikasi WhatsApp ke orang tua). Di atasnya ada administrasi akademik: data siswa, mata pelajaran, dan penugasan mengajar.

Repositori dan nama paket masih memakai nama lama `sibayar`; nama produk di antarmuka adalah **ADIMAS**.

## Arsitektur singkat

```mermaid
flowchart LR
  B[Browser<br/>React 18 + Vite] -->|JSON + Bearer JWT| A[Express API<br/>Node.js]
  A -->|mysql2 pool| D[(MySQL 8)]
  A -->|antrean| Q[wa_queue]
  Q --> W[Worker WhatsApp]
  W -->|Fonnte API| O[WhatsApp orang tua]
  A -->|ExcelJS| X[Export .xlsx]
```

| Lapis | Teknologi | Lokasi |
|---|---|---|
| Frontend | React 18, Vite 6, React Router 6, CSS murni | `frontend/src/` |
| Backend | Node.js >= 18, Express 4, ES modules | `backend/src/` |
| Database | MySQL 8, `mysql2/promise` | `backend/src/db/schema.sql` |
| Auth | JWT 12 jam, bcrypt, Zod | `backend/src/middleware/auth.js` |
| Excel | ExcelJS | `backend/src/utils/excel.js` |
| WhatsApp | Antrean `wa_queue` + API Fonnte | `backend/src/modules/presensi/wa.service.js` |

## Modul backend

| Modul | Prefiks | Tanggung jawab |
|---|---|---|
| auth | `/api/auth` | Login, profil, ganti password. |
| users | `/api/users` | Manajemen akun dan peran. |
| students | `/api/students` | Data siswa, impor/ekspor, naik kelas, akun siswa. |
| bills | `/api/bills` | Generate dan kelola tagihan. |
| bill-types | `/api/bill-types` | Master jenis tagihan. |
| payments | `/api/payments` | Pembayaran tunai, kuitansi, edit, void. |
| reports | `/api/reports` | Rekap pembayaran dan Excel. |
| dashboard | `/api/dashboard`, `/api/me/*` | Dashboard admin dan portal siswa. |
| settings | `/api/settings` | Profil sekolah dan periode aktif. |
| presensi | `/api/presensi` | Scan QR, rekap scan/mapel/bulanan, jam presensi. |
| mapel | `/api/mapel` | Mata pelajaran, penugasan mengajar, presensi per sesi. |
| wa | `/api/wa` | Nomor pengirim WhatsApp per kelas dan status antrean. |

Detail: [[backend-express]], [[peta-kode]].

## Peran

| Peran | Fokus | Halaman awal |
|---|---|---|
| `admin` | Keuangan, data siswa, akademik, pengguna, pengaturan | `/admin` |
| `wali_kelas` | Scan presensi, rekap kelasnya, data siswa kelasnya | `/presensi/scan` |
| `guru` | Scan presensi dan presensi mata pelajaran yang diampu | `/guru/mapel` |
| `student` | Dashboard dan tanggungan sendiri | `/portal` |

Matriks lengkap: [[matriks-akses-peran]].

## Alur utama

- **Pembayaran**: siswa → tagihan per periode/jenis → pembayaran tunai → nomor kuitansi → status dihitung dari pembayaran aktif. Lihat [[alur-pembayaran]].
- **Presensi harian**: kartu QR berisi NISN → scan oleh guru/wali kelas → status masuk/pulang → antrean WhatsApp ke orang tua. Lihat [[alur-presensi-scan]].
- **Presensi mapel**: guru memilih kelas dan mapel → isi H/I/S/A per jam 1–4 → tersimpan di `presensi_mapel`. Lihat [[presensi-mapel]].
- **Rekap bulanan**: gabungan scan harian dan presensi mapel, mengikuti aturan app-presensi, bisa diekspor Excel. Lihat [[rekap-bulanan]].
- **Migrasi**: data app-presensi dipetakan ke skema ADIMAS. Lihat [[migrasi-data]].

## Keadaan saat wiki ini dibuat

- Presensi sudah menyatu di ADIMAS: scan, rekap scan, rekap mapel, rekap bulanan, kartu QR, kelola mapel, tugas mengajar, pengaturan jam, dan antrean WhatsApp.
- Peran `guru` dan `wali_kelas` sudah ada di database dan UI.
- Login memakai username; siswa memakai NISN. Lihat [[0003-login-username-dan-nisn]].
- Sebagian dokumen di `docs/` masih menyebut SIBAYAR dan belum diperbarui untuk peran guru/wali kelas. Wiki mengikuti kode.

## Risiko yang perlu diketahui

- `mengajar` dan `presensi_mapel` belum memakai foreign key; integritas bergantung pada kode aplikasi.
- Kunci scan hanya berlaku dalam satu proses; beberapa instance API bisa memproses scan bersamaan.
- Token WhatsApp tersimpan sebagai teks biasa di database.
- Belum ada test otomatis selain smoke test API.
- Token JWT disimpan di `localStorage`; tidak ada pencabutan token di server.

Daftar lengkap ada di [[peta-kode]] dan [[database-mysql]].

## Cara memakai wiki

1. Mulai dari [[index]].
2. Cari konteks: `npm run wiki:context -- "topik"`.
3. Sebelum mengubah kode, baca halaman terkait.
4. Sesudah mengubah kode, perbarui halaman dan `vault/log.md`, lalu `npm run wiki:done`.
