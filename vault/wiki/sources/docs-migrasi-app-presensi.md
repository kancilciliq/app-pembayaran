---
title: Ringkasan docs/MIGRASI-APP-PRESENSI.md
type: source
updated: 2026-12-11
tags: [source, migrasi]
sources:
  - docs/MIGRASI-APP-PRESENSI.md
summary: Pemetaan tabel dan kolom dari app-presensi ke ADIMAS, langkah migrasi, dan baris yang dilewati.
---

# Ringkasan docs/MIGRASI-APP-PRESENSI.md

- **Sumber**: `docs/MIGRASI-APP-PRESENSI.md`
- **Tanggal ingest**: 2026-12-11
- **Cakupan**: skema yang sengaja mirip, langkah migrasi, pemetaan kolom, baris yang dilewati, verifikasi.

## Pemetaan utama

| app-presensi | ADIMAS |
|---|---|
| `siswa.nis` | `students.nisn` |
| `siswa.nama` | `students.name` |
| `siswa.kelas` | `students.class_name` |
| `siswa.no_wa_ortu` | `students.phone` |
| `presensi.nis` | `presensi.nisn` |
| `presensi_mapel.nis` | `presensi_mapel.nisn` |
| `pengaturan(kunci,nilai)` | `pengaturan(kunci,nilai)` |

## Langkah

1. `cd backend && npm run db:migrate`.
2. Isi `SOURCE_DB_*` untuk database app-presensi dan `DB_*` untuk tujuan.
3. `npm run db:migrate-app-presensi`.
4. Verifikasi endpoint rekap, mapel, jam, dan pengguna.

## Yang dilewati

- Siswa dengan NISN/NIS bukan 10 digit angka.
- Baris presensi yang siswanya tidak ada.
- `presensi_mapel` tidak valid.
- Penugasan `mengajar` yang guru/mapelnya tidak terpetakan.
- Nama/kelas/nomor WA yang terlalu panjang dipotong.

## Catatan yang sudah tertinggal

Dokumen menyebut peran `guru`/`wali_kelas` **tidak punya padanan** dan perlu peran baru. Kenyataannya peran itu **sudah ada** di `users.role` dan UI. Migrasi sekarang memetakan pengguna app-presensi ke peran tersebut; lihat `backend/scripts/migrate-from-app-presensi.js`.

## Peringatan

- Kartu QR lama app-presensi berisi **NIS**, sedangkan kartu ADIMAS berisi **NISN**. Cetak ulang bila berbeda.
- Migrasi produksi harus didahului backup.
- Script migrasi idempoten, tetapi tetap periksa laporan baris yang dilewati.

## Halaman terkait

- [[migrasi-data]]
- [[qr-presensi]]
- [[database-migration]]
