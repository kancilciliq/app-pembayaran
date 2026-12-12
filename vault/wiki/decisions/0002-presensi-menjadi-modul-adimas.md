---
title: ADR-0002 Presensi Menjadi Modul ADIMAS
type: decision
updated: 2026-12-11
tags: [decision, presensi]
sources:
  - backend/src/app.js
  - backend/src/db/schema.sql
  - docs/MIGRASI-APP-PRESENSI.md
summary: Presensi digabung ke ADIMAS, bukan dipertahankan sebagai aplikasi terpisah.
---

# ADR-0002: Presensi Menjadi Modul ADIMAS

- **Status**: diterima
- **Tanggal**: 2026-12-11

## Konteks

Sekolah memakai dua aplikasi: ADIMAS untuk keuangan dan app-presensi untuk kehadiran. Data siswa dan kelas terduplikasi, akun pengguna terpisah, dan rekap harus digabung manual.

## Keputusan

Presensi dipindahkan ke ADIMAS sebagai modul `/api/presensi` dan `/api/mapel`, dengan tabel `presensi`, `presensi_mapel`, `mapel`, `mengajar`, `pengaturan`, `wa_pengirim`, dan `wa_queue` di database yang sama.

Konsekuensi teknis:

- Satu sumber data siswa (`students`) untuk keuangan dan presensi.
- Satu akun pengguna dengan empat peran.
- Notifikasi WhatsApp memakai antrean internal.
- Skema sengaja mirip app-presensi agar migrasi mudah (`docs/MIGRASI-APP-PRESENSI.md`).

## Alternatif

| Alternatif | Alasan ditolak |
|---|---|
| Tetap dua aplikasi | Duplikasi data, dua login, rekap terpisah. |
| Presensi sebagai service terpisah | Menambah kompleksitas deploy tanpa manfaat untuk satu sekolah. |

## Konsekuensi

- Positif: satu login, satu database, rekap bulanan bisa menggabungkan scan dan presensi mapel.
- Positif: kartu QR dan data siswa konsisten.
- Negatif: modul menjadi lebih besar; `presensi` dan `mapel` menambah beban pada database yang sama.
- Negatif: kode membawa warisan app-presensi (misalnya `presensi.status_wa`) yang belum dibersihkan.

## Halaman terkait

- [[alur-presensi-scan]]
- [[presensi-mapel]]
- [[migrasi-data]]
- [[overview]]
