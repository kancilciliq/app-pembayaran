---
title: Alur Presensi Scan
type: concept
updated: 2026-12-11
tags: [presensi, scan, qr]
sources:
  - backend/src/modules/presensi/presensi.service.js
  - backend/src/modules/presensi/wa.service.js
  - frontend/src/pages/ScanPresensi.jsx
summary: Scan QR masuk dan pulang, jendela jam, status keterlambatan, dan pemicu notifikasi WhatsApp.
---

# Alur Presensi Scan

Presensi harian dicatat saat siswa memindai kartu QR (berisi NISN) di halaman scan. Satu baris `presensi` per siswa per hari.

## Endpoint

| Endpoint | Peran | Fungsi |
|---|---|---|
| `POST /api/presensi/scan` | `guru`, `wali_kelas` | Catat masuk atau pulang. |
| `GET /api/presensi/hari-ini` | `guru`, `wali_kelas` | Daftar scan hari ini. |
| `GET /api/presensi/rekap-scan` | `admin`, `wali_kelas` | Rekap rentang tanggal. |
| `GET/PUT /api/presensi/jam` | `admin` | Jendela waktu scan. |

## Langkah scan

```mermaid
flowchart TD
  A[QR / NISN] --> B{Sedang diproses?}
  B -->|ya| X1[409 DIPROSES]
  B -->|tidak| C[Siswa ada?]
  C -->|tidak| X2[404]
  C --> D[Baca pengaturan jam]
  D --> E{Sekarang >= jam pulang?}
  E -->|ya| F{Sudah masuk?}
  F -->|tidak| X3[403 BELUM_SCAN_MASUK]
  F -->|ya| G{Sudah pulang?}
  G -->|ya| X4[409 SUDAH_PULANG]
  G -->|tidak| H[Set waktu_pulang + antre WA pulang]
  E -->|tidak| I{Sudah masuk?}
  I -->|ya| X5[409 SUDAH_MASUK]
  I -->|tidak| J{Sebelum jam mulai?}
  J -->|ya| X6[403 BELUM_DIBUKA]
  J -->|tidak| K[Insert presensi + status + antre WA masuk]
```

1. NISN divalidasi; siswa harus ada di `students`.
2. Kunci in-memory per NISN mencegah dua scan bersamaan untuk siswa yang sama.
3. Pengaturan jam dibaca dari tabel `pengaturan` dengan default:
   - `jam_masuk_mulai` `00:00`
   - `jam_masuk_batas` `07:30`
   - `jam_pulang_mulai` `13:00`
4. Fase ditentukan dari jam sekarang (WIB) dibanding `jam_pulang_mulai`.
5. Fase masuk: sebelum `jam_masuk_mulai` ditolak; setelahnya insert dengan status `Tepat Waktu` bila ≤ `jam_masuk_batas`, selain itu `Terlambat`.
6. Fase pulang: siswa harus sudah scan masuk; waktu pulang diisi dengan update atomik hanya bila masih `NULL`.
7. Setelah sukses, pesan WhatsApp dimasukkan ke antrean (lihat [[whatsapp-fonnte]]).

## Status dan kode error

| Kode | Arti |
|---|---|
| `SUDAH_MASUK` | Sudah scan masuk, pulang belum dibuka. |
| `SUDAH_PULANG` | Sudah scan masuk dan pulang. |
| `BELUM_SCAN_MASUK` | Mencoba pulang tanpa scan masuk. |
| `BELUM_DIBUKA` | Scan masuk sebelum jam mulai. |
| `DIPROSES` | Scan lain untuk NISN yang sama sedang berjalan. |

## Rekap scan

`GET /api/presensi/rekap-scan?startDate=&endDate=&kelas=` mengembalikan semua siswa (LEFT JOIN presensi) sehingga siswa tanpa scan tampil `Belum Scan`. Wali kelas dipaksa memakai kelasnya sendiri.

Tidak ada batas rentang tanggal pada rekap scan; rentang sangat besar bisa membebani database.

## Pemicu WhatsApp

Pesan `masuk` dan `pulang` dibuat bila:

- `students.phone` terisi, dan
- ada `wa_pengirim` aktif untuk kelas siswa.

Pesan masuk berisi status (`Tepat Waktu`/`Terlambat`) dan jam. Detail antrean di [[whatsapp-fonnte]].

## Risiko

- Kunci scan hanya berlaku dalam satu proses; beberapa instance API bisa memproses scan bersamaan.
- `CURDATE()` mengikuti timezone database, sedangkan jendela jam memakai `Asia/Jakarta`. Samakan timezone database dengan WIB.
- NISN mudah ditebak; lihat [[qr-presensi]].

Untuk presensi per mata pelajaran, lihat [[presensi-mapel]]. Untuk rekap bulanan, lihat [[rekap-bulanan]].

## Halaman terkait

- [[backend-express]]
- [[database-mysql]]
- [[matriks-akses-peran]]
