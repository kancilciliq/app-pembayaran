---
title: Migrasi Data app-presensi
type: concept
updated: 2026-12-11
tags: [migrasi, presensi, data]
sources:
  - backend/scripts/migrate-from-app-presensi.js
  - docs/MIGRASI-APP-PRESENSI.md
summary: Memindahkan siswa, presensi, mapel, penugasan, dan pengguna dari database app-presensi ke ADIMAS.
---

# Migrasi Data app-presensi

ADIMAS menyerap data aplikasi presensi lama. Skrip `backend/scripts/migrate-from-app-presensi.js` membaca database sumber dan menulis ke database ADIMAS. Skrip dibuat agar aman dijalankan berulang, tetapi tetap memerlukan backup.

## Prasyarat

- Database ADIMAS sudah dimigrasikan: `npm run db:migrate`.
- Variabel `DB_*` menunjuk database tujuan.
- Variabel `SOURCE_DB_*` menunjuk database app-presensi (default nama `db_sekolah`).
- Backup database tujuan sudah dibuat.

## Pemetaan

| app-presensi | ADIMAS |
|---|---|
| `siswa.nis` | `students.nisn` |
| `siswa.nama` | `students.name` |
| `siswa.kelas` | `students.class_name` |
| `siswa.no_wa_ortu` | `students.phone` |
| `presensi.nis` | `presensi.nisn` |
| `presensi_mapel.nis` | `presensi_mapel.nisn` |
| `mapel` | `mapel` |
| `mengajar` | `mengajar` |
| `pengaturan(kunci,nilai)` | `pengaturan(kunci,nilai)` |
| `users` admin/guru/wali | `users` dengan peran yang sesuai |
| `wa_pengirim` | `wa_pengirim` |

## Langkah

```bash
cd backend
npm run db:migrate
npm run db:migrate-app-presensi
```

Skrip mencetak laporan baris yang dilewati. Periksa laporan itu sebelum menganggap migrasi selesai.

## Baris yang dilewati

- NISN/NIS bukan 10 digit angka.
- Presensi yang siswanya tidak ada di tujuan.
- `presensi_mapel` yang tidak valid atau kehilangan konteks.
- Penugasan `mengajar` yang guru/mapelnya tidak terpetakan.
- Nama, kelas, atau nomor WA yang melebihi panjang kolom (dipotong).

## Setelah migrasi

1. Verifikasi jumlah siswa dan presensi per kelas.
2. Cek rekap scan, rekap mapel, dan rekap bulanan untuk beberapa tanggal.
3. Pastikan pengguna guru/wali kelas bisa login dan kelasnya benar.
4. Pastikan pengirim WhatsApp per kelas sudah aktif.
5. Cetak ulang kartu QR bila NIS lama ≠ NISN (lihat [[qr-presensi]]).

## Catatan dokumen lama

`docs/MIGRASI-APP-PRESENSI.md` menyebut peran `guru`/`wali_kelas` belum ada dan perlu dibuat. Kenyataannya peran itu sudah ada di `users.role` dan UI. Skrip migrasi sudah memetakannya. Dokumen itu perlu diperbarui.

## Peringatan

- Jangan menjalankan migrasi di jam sekolah tanpa backup.
- Migrasi tidak menghapus data sumber.
- Skrip tidak memperbaiki konflik data; baris bermasalah hanya dilaporkan.

## Halaman terkait

- [[database-migration]]
- [[qr-presensi]]
- [[database-mysql]]
- [[docs-migrasi-app-presensi]]
