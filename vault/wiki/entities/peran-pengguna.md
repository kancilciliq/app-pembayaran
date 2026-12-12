---
title: Peran Pengguna
type: entity
updated: 2026-12-11
tags: [peran, otorisasi]
sources:
  - backend/src/db/schema.sql
  - backend/src/middleware/auth.js
  - frontend/src/utils/roles.js
  - frontend/src/components/Sidebar.jsx
summary: Empat peran ADIMAS, tautan ke data, dan kemampuan utamanya.
---

# Peran Pengguna

Ada empat nilai `users.role`: `admin`, `guru`, `wali_kelas`, `student`. Nilai ini dipakai di database, middleware, dan frontend tanpa perbedaan penulisan.

## Ringkasan

| Peran | Tautan data | Kemampuan utama |
|---|---|---|
| `admin` | — | Semua modul keuangan, data siswa, akademik, pengguna, pengaturan, WhatsApp. |
| `guru` | `mengajar` (guru_id) | Scan presensi, presensi mapel yang diampu. |
| `wali_kelas` | `users.kelas` | Scan presensi, data siswa kelasnya, rekap scan/mapel/bulanan kelasnya. |
| `student` | `users.student_id` | Portal sendiri: dashboard, tagihan, pembayaran. |

## Admin

Mengelola:

- Keuangan: tagihan, pembayaran, rekap, ekspor.
- Data siswa: CRUD, impor, ekspor, naik kelas, reset password.
- Akademik: mapel, penugasan mengajar.
- Presensi: rekap scan, rekap mapel, rekap bulanan, cetak kartu QR, jam presensi.
- Sistem: pengguna, pengaturan sekolah, jenis tagihan, pengirim WhatsApp.

## Guru

- `POST /api/presensi/scan`, `GET /api/presensi/hari-ini`.
- `GET /api/mapel/saya`, `GET/POST /api/mapel/sesi/:id`.
- `GET /api/students/classes`, `GET /api/bill-types`, `GET /api/settings`.

Guru hanya bisa membuka sesi mapel yang ditugaskan kepadanya lewat `mengajar`.

## Wali Kelas

- Semua kemampuan guru untuk scan.
- `GET /api/students/my-class`.
- Rekap scan, rekap mapel, rekap bulanan, dan ekspor Excel, **dipaksa hanya untuk kelas di `users.kelas`**.

Wali kelas tidak otomatis bisa mengisi presensi mapel kecuali juga punya penugasan `mengajar`.

## Siswa

- `GET /api/me`, `/me/dashboard`, `/me/profile`, `/me/bills`, `/me/payments`.
- `GET /api/payments/:id` hanya untuk pembayaran miliknya.

Akun siswa dibuat otomatis saat siswa ditambahkan; username = NISN, password awal = NISN.

## Label di antarmuka

`frontend/src/utils/roles.js` memetakan label: Admin, Guru, Wali Kelas, Siswa / Orang Tua. `Sidebar.jsx` mendefinisikan ulang label siswa menjadi "Siswa". Perbedaan kecil ini tidak memengaruhi otorisasi.

Halaman awal per peran ada di [[frontend-react]] dan [[matriks-akses-peran]].

## Halaman terkait

- [[auth-jwt]]
- [[matriks-akses-peran]]
- [[0003-login-username-dan-nisn]]
