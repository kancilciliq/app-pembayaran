---
title: Presensi Mata Pelajaran
type: concept
updated: 2026-12-11
tags: [presensi, mapel, akademik]
sources:
  - backend/src/modules/mapel/mapel.service.js
  - backend/src/modules/mapel/mapel.routes.js
  - frontend/src/pages/PresensiMapel.jsx
  - frontend/src/pages/MataPelajaran.jsx
summary: Guru mengisi kehadiran H/I/S/A per jam pelajaran; satu baris per siswa per jam per tanggal.
---

# Presensi Mata Pelajaran

Selain scan harian, guru mencatat kehadiran per jam pelajaran dengan status **H** (Hadir), **I** (Izin), **S** (Sakit), **A** (Alpa). Data masuk ke `presensi_mapel`.

## Siapa yang boleh

- `guru` dan `wali_kelas` dapat membuka sesi **hanya untuk penugasan di `mengajar`** miliknya.
- `admin` mengelola mapel dan penugasan, dan dapat melihat rekap.

## Alur guru dan wali kelas

1. Buka `/guru/mapel` (guru) atau `/wali/mapel` (wali kelas) — daftar mapel/kelas dari `GET /api/mapel/saya`. Keduanya memakai komponen `MataPelajaran` yang sama; basis tautan ditentukan dari peran.
2. Pilih kelas → `/guru/mapel/:id` atau `/wali/mapel/:id`.
3. `GET /api/mapel/sesi/:id?tanggal=YYYY-MM-DD&jam=N` memuat daftar siswa, presensi mapel yang sudah ada, dan status scan pagi.
4. Isi H/I/S/A, kirim `POST /api/mapel/sesi/:id` dengan `{ tanggal, jam | jams, data: [{ nisn, status }] }`.
5. Hapus satu pertemuan dari tab **Rincian per Pertemuan** di halaman Rekap Mapel. Tombol hapus memanggil `DELETE /api/presensi/rekap-mapel/sesi` dengan `{ tanggal, jam, kelas, mapel_id, guru_id }` setelah dialog konfirmasi.

## Aturan validasi

- `jam` 1–4.
- `status` salah satu `H`, `I`, `S`, `A`.
- Tanggal tidak boleh di masa depan.
- Tanggal tidak lebih lama dari `PRESENSI_MAPEL_MAX_HARI_MUNDUR` (default 7 hari, dari environment).
- Semua NISN harus anggota kelas sesi.
- Tidak boleh menimpa slot jam yang sudah diisi mapel/guru lain; konflik ditolak dan dilaporkan.
- Penyimpanan memakai transaksi dan `ON DUPLICATE KEY UPDATE`.

## Skema penyimpanan

`presensi_mapel`: `tanggal`, `jam`, `kelas`, `mapel_id`, `guru_id`, `nisn`, `status`, timestamps.

- Unique key: `(tanggal, jam, nisn)`.
- Artinya satu siswa hanya punya satu catatan per jam per hari, apa pun mapelnya.
- `mengajar` dan `presensi_mapel` **tidak punya foreign key**; validasi bergantung pada service.

## Hubungan dengan scan harian

- Scan pagi (`presensi`) mencatat masuk/pulang.
- Presensi mapel mencatat kehadiran per jam.
- Rekap bulanan menggabungkan keduanya; lihat [[rekap-bulanan]].

## Endpoint

| Endpoint | Peran |
|---|---|
| `GET /api/mapel/aktif` | admin, guru, wali_kelas |
| `GET /api/mapel/saya` | guru, wali_kelas |
| `GET /api/mapel/sesi/:id` | guru, wali_kelas |
| `POST /api/mapel/sesi/:id` | guru, wali_kelas |
| `GET /api/presensi/rekap-mapel/sesi` | admin, wali_kelas (kelas sendiri) |
| `DELETE /api/presensi/rekap-mapel/sesi` | admin, wali_kelas (kelas sendiri) |
| `GET/POST/PUT/DELETE /api/mapel` | admin |
| `GET/POST/DELETE /api/mapel/penugasan` | admin |

Penghapusan sesi memvalidasi tanggal, jam 1–4, `mapel_id`, dan `kelas`. Wali kelas dipaksa memakai kelasnya sendiri. Bila tidak ada baris yang cocok, API mengembalikan 404; `guru_id` opsional dipakai untuk membatasi satu penugasan.

## Halaman terkait

- [[alur-presensi-scan]]
- [[rekap-bulanan]]
- [[database-mysql]]
- [[matriks-akses-peran]]
