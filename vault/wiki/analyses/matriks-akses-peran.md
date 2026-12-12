---
title: Matriks Akses per Peran
type: analysis
updated: 2026-12-11
tags: [analisis, peran, otorisasi]
sources:
  - backend/src/middleware/auth.js
  - backend/src/modules/*/*.routes.js
  - frontend/src/App.jsx
  - frontend/src/components/Sidebar.jsx
summary: Tabel menu, route, dan endpoint yang boleh diakses setiap peran.
---

# Matriks Akses per Peran

## Menu sidebar

| Menu | admin | wali_kelas | guru | student |
|---|---|---|---|---|
| Dashboard | `/admin` | — | — | `/portal` |
| Data Siswa | `/admin/siswa` | `/wali/data-siswa` | — | — |
| Tagihan | `/admin/tagihan` | — | — | — |
| Pembayaran | `/admin/pembayaran` | — | — | — |
| Rekap Pembayaran | `/admin/rekap` | — | — | — |
| Scan Presensi | — | `/presensi/scan` | `/guru/scan` | — |
| Rekap Scan | `/admin/rekap-scan` | `/presensi/rekap-scan` | — | — |
| Rekap Mapel/Bulanan | `/admin/rekap-mapel` | `/presensi/rekap-mapel` | — | — |
| Cetak Kartu QR | `/admin/cetak-kartu-qr` | — | — | — |
| Kelola Mapel | `/admin/mapel` | — | — | — |
| Tugas Mengajar | `/admin/tugas-mengajar` | — | — | — |
| Mata Pelajaran | — | `/wali/mapel` | `/guru/mapel` | — |
| Manajemen Pengguna | `/admin/pengguna` | — | — | — |
| Pengaturan | `/admin/pengaturan` | — | — | — |
| Tanggungan Saya | — | — | — | `/portal/tanggungan` |

## Route frontend

`ProtectedRoute` menolak pengguna tanpa login dan mengarahkan peran salah ke `roleHome`. Grup route di `frontend/src/App.jsx`:

- `/admin/*` → `admin`
- `/presensi/*`, `/wali/*` → `wali_kelas`
- `/guru/*` → `guru`
- `/portal/*` → `student`

## Endpoint backend

| Endpoint | admin | wali_kelas | guru | student |
|---|---|---|---|---|
| `POST /auth/login` | publik | publik | publik | publik |
| `GET /auth/me` | ya | ya | ya | ya |
| `PATCH /auth/password` | ya | ya | ya | ya |
| `GET /bill-types` | ya | ya | ya | ya |
| `GET /settings` | ya | ya | ya | ya |
| `GET /students/classes` | ya | ya | ya | — |
| `GET /students/my-class` | — | ya | — | — |
| `/students` CRUD, impor, ekspor, promote | ya | — | — | — |
| `/users/*` | ya | — | — | — |
| `/bills/*` | ya | — | — | — |
| `/bill-types` tulis | ya | — | — | — |
| `/payments` list/summary/create/edit/void | ya | — | — | — |
| `GET /payments/:id` | ya | — | — | milik sendiri |
| `/reports/*` | ya | — | — | — |
| `GET /dashboard` | ya | — | — | — |
| `/me/*` | — | — | — | ya |
| `PUT /settings` | ya | — | — | — |
| `POST /presensi/scan` | — | ya | ya | — |
| `GET /presensi/hari-ini` | — | ya | ya | — |
| `GET /presensi/rekap-scan` | ya | ya (kelas sendiri) | — | — |
| `GET /presensi/rekap-mapel` | ya | ya (kelas sendiri) | — | — |
| `GET /presensi/rekap-mapel/sesi` | ya | ya (kelas sendiri) | — | — |
| `DELETE /presensi/rekap-mapel/sesi` | ya | ya (kelas sendiri) | — | — |
| `GET /presensi/rekap-bulanan` + xlsx | ya | ya (kelas sendiri) | — | — |
| `GET/PUT /presensi/jam` | ya | — | — | — |
| `GET /mapel/aktif` | ya | ya | ya | — |
| `GET /mapel/saya`, `GET/POST /mapel/sesi/:id` | — | ya | ya | — |
| `/mapel` CRUD, `/mapel/penugasan` | ya | — | — | — |
| `/wa/*` | ya | — | — | — |

## Catatan penting

- Wali kelas dipaksa memakai `req.user.kelas`; parameter `kelas` dari klien diabaikan.
- Wali kelas memakai route `/wali/mapel` dan `/wali/mapel/:id`; isinya sama dengan halaman guru, hanya basis tautannya berbeda.
- `DELETE /presensi/rekap-mapel/sesi` menolak wali kelas yang menghapus kelas lain, dan menolak akun wali tanpa `users.kelas`.
- Guru hanya bisa membuka sesi `mengajar` miliknya.
- `GET /api/payments/:id` untuk siswa dicek di service, bukan di route.
- `GET /api/bill-types` dan `GET /api/settings` terbuka untuk semua user terautentikasi karena dipakai layout.
- `Sidebar.jsx` mendefinisikan label siswa "Siswa", sedangkan `roles.js` memakai "Siswa / Orang Tua". Tidak memengaruhi akses.

## Risiko

- Peran tak dikenal di `roleHome` jatuh ke `/portal`, lalu ditolak `ProtectedRoute`, lalu diarahkan lagi ke `/portal` — berpotensi loop.
- `AppLayout` kini mencocokkan `PAGE_META` lewat awalan path, jadi route anak seperti `/wali/mapel/:id` mewarisi judul induknya. Route yang belum terdaftar tetap jatuh ke "Halaman".
- Tidak ada test otomatis yang memverifikasi matriks ini; perubahan `authorize` harus diperiksa manual.

## Halaman terkait

- [[peran-pengguna]]
- [[auth-jwt]]
- [[frontend-react]]
- [[peta-kode]]
