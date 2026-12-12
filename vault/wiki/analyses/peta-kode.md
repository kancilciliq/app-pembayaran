---
title: Peta Kode ADIMAS
type: analysis
updated: 2026-12-11
tags: [analisis, peta]
sources:
  - backend/src/app.js
  - backend/src/modules
  - frontend/src/App.jsx
  - frontend/src/pages
  - backend/src/db/schema.sql
summary: Peta modul backend ke endpoint, halaman frontend, dan tabel database.
---

# Peta Kode ADIMAS

Satu tabel untuk menjawab "kalau saya mengubah X, apa yang terpengaruh".

## Backend -> frontend -> tabel

| Modul backend | Endpoint | Halaman frontend | Tabel |
|---|---|---|---|
| `auth` | `/api/auth/*` | Login, Topbar (ganti password) | `users`, `students` |
| `users` | `/api/users/*` | ManajemenPengguna | `users`, `students` |
| `students` | `/api/students/*` | Students, DataSiswaWali, CetakKartuQr, form tagihan/pembayaran | `students`, `users` |
| `bills` | `/api/bills/*` | Bills | `bills`, `students`, `bill_types`, `payments`, `school_settings` |
| `bill-types` | `/api/bill-types/*` | Settings, Bills, Payments | `bill_types`, `bills` |
| `payments` | `/api/payments/*` | Payments, StudentBills, Receipt | `payments`, `bills`, `receipt_counters`, `school_settings` |
| `reports` | `/api/reports/*` | Reports | `payments`, `bills`, `students`, `bill_types` |
| `dashboard` | `/api/dashboard`, `/api/me/*` | DashboardAdmin, StudentDashboard | `bills`, `payments`, `students`, `school_settings` |
| `settings` | `/api/settings` | Settings, seluruh layout | `school_settings` |
| `presensi` | `/api/presensi/*` | ScanPresensi, RekapScan, RekapMapel | `presensi`, `pengaturan`, `presensi_mapel`, `mapel`, `wa_queue`, `wa_pengirim` |
| `mapel` | `/api/mapel/*` | KelolaMapel, TugasMengajar, MataPelajaran, PresensiMapel | `mapel`, `mengajar`, `presensi_mapel`, `students`, `users` |
| `wa` | `/api/wa/*` | Settings (WaPengirimPanel) | `wa_pengirim`, `wa_queue` |

## Halaman frontend -> endpoint

| Halaman | Endpoint utama |
|---|---|
| `DashboardAdmin` | `GET /dashboard` |
| `Students` | `/students`, `/students/classes`, `/students/template`, `/students/export`, `/students/import`, `/students/promote`, reset password |
| `Bills` | `/bills`, `/bills/summary`, `/bills/generate`, `/bills/:id/discount`, `/bills/export`, `/bill-types`, `/students/classes` |
| `Payments` | `/payments`, `/payments/summary`, `/payments/:id`, `/payments/:id/void`, `/bills?studentId`, `/bill-types` |
| `Reports` | `/reports/payments`, `/reports/payments.xlsx` |
| `RekapScan` | `/presensi/rekap-scan`, `/students/classes` |
| `RekapMapel` | `/presensi/rekap-bulanan`, `/presensi/rekap-mapel`, `/presensi/rekap-mapel/sesi` (GET/DELETE), `/presensi/rekap-bulanan.xlsx`, `/mapel/aktif` |
| `ScanPresensi` | `GET /presensi/hari-ini`, `POST /presensi/scan` |
| `PresensiMapel` | `GET/POST /mapel/sesi/:id` (dipakai guru dan wali kelas) |
| `MataPelajaran` | `GET /mapel/saya` (dipakai guru dan wali kelas) |
| `DataSiswaWali` | `GET /students/my-class` |
| `CetakKartuQr` | `GET /students` (semua halaman) |
| `KelolaMapel` | `GET/POST/PUT/DELETE /mapel` |
| `TugasMengajar` | `/mapel`, `/mapel/penugasan`, `/users`, `/students/classes` |
| `ManajemenPengguna` | `/users`, `/users/kelas`, `/users/siswa-tanpa-akun`, `PUT /users/:id/password` |
| `Settings` | `/settings`, `/bill-types`, `/presensi/jam`, `/wa/pengirim`, `/users/kelas` |
| `StudentDashboard` | `/me/dashboard` |
| `StudentBills` | `/me/bills`, `/me/payments`, `/payments/:id` |
| `Login` | `POST /auth/login`, `GET /auth/me` |

## Berkas kunci

```text
backend/
  src/server.js                     bootstrap + worker WA
  src/app.js                        middleware + mount route
  src/config/env.js                 validasi environment
  src/config/db.js                  pool + withTransaction
  src/middleware/auth.js            JWT + authorize
  src/middleware/error.js           error handler
  src/db/schema.sql                 skema lengkap
  src/modules/<modul>/              routes + controller + service
  src/modules/presensi/wa.service.js  worker + antrean
  src/modules/presensi/rekapBulanan.excel.js
  scripts/migrate.js                skema + penyesuaian idempoten
  scripts/seed.js                   data demo
  scripts/migrate-from-app-presensi.js
  scripts/smoke-test.js

frontend/
  src/App.jsx                       routing per peran
  src/components/ProtectedRoute.jsx
  src/components/AppLayout.jsx      layout + PAGE_META
  src/components/Sidebar.jsx        menu per peran
  src/api/client.js                 fetch + token + download/upload
  src/contexts/AuthContext.jsx
  src/contexts/SettingsContext.jsx
  src/hooks/useApi.js
  src/pages/*.jsx
  src/styles/index.css              seluruh CSS + print
```

## Titik yang sering perlu diubah bersama

| Ubah | Ikut periksa |
|---|---|
| Route baru | `frontend/src/App.jsx`, `Sidebar.jsx`, `AppLayout.jsx` `PAGE_META`, `roles.js` |
| Peran baru | `schema.sql`, `users.service.js`, `auth.js`, `roles.js`, `Sidebar.jsx`, semua `authorize(...)` |
| Kolom/tabel | `schema.sql`, `scripts/migrate.js`, `docs/DATABASE.md`, [[database-mysql]] |
| Status rekap | `presensi.service.js`, `rekapBulanan.excel.js`, halaman `RekapMapel`, [[rekap-bulanan]] |
| Notifikasi WA | `wa.service.js`, `wa_pengirim`, `Settings`, [[whatsapp-fonnte]] |
| Kuitansi | `payments.service.js`, `Receipt.jsx`, `receipt_counters`, CSS print |

## Berkas besar

- `frontend/src/pages/Payments.jsx` (~1.030 baris) — kasir, edit, void, kuitansi.
- `frontend/src/pages/Bills.jsx` (~698 baris) — generate, filter, diskon.
- `frontend/src/styles/index.css` (~3.637 baris) — semua gaya, termasuk print.

Perubahan di berkas ini berisiko tinggi; uji alur utama setelah mengubah.

## Halaman terkait

- [[matriks-akses-peran]]
- [[backend-express]]
- [[frontend-react]]
- [[database-mysql]]
