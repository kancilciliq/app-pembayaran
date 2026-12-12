---
title: Rekap Bulanan Presensi
type: concept
updated: 2026-12-11
tags: [presensi, rekap, excel]
sources:
  - backend/src/modules/presensi/presensi.service.js
  - backend/src/modules/presensi/rekapBulanan.excel.js
  - frontend/src/pages/RekapMapel.jsx
summary: Aturan menghitung status harian dari scan dan presensi mapel, plus ekspor Excel per kelas.
---

# Rekap Bulanan Presensi

Rekap bulanan menggabungkan scan harian (`presensi`) dan presensi per jam (`presensi_mapel`) menjadi satu status per siswa per hari, lalu menghitung total H/I/S/A.

## Endpoint

| Endpoint | Peran | Fungsi |
|---|---|---|
| `GET /api/presensi/rekap-bulanan?bulan=YYYY-MM&kelas=` | admin, wali_kelas | Data rekap. |
| `GET /api/presensi/rekap-bulanan.xlsx` | admin, wali_kelas | Ekspor Excel. |

Wali kelas selalu dibatasi ke `users.kelas` miliknya, apa pun parameter `kelas`.

## Hari efektif

Hari efektif = tanggal yang punya minimal satu `waktu_masuk` di bulan itu. Hari ini baru dihitung setelah jendela pulang dibuka (`jam_pulang_mulai`). Bila hari ini ikut dihitung, hasil ditandai **sementara**.

## Aturan status harian

`tentukanStatusHari` memakai aturan berikut:

1. Bila **salah satu** jam 1–4 bernilai `A` → status harian `A`, termasuk bila scan lengkap.
2. Bila tidak ada `A` dan scan masuk **dan** pulang lengkap → status dasar `H`.
   - Pengecualian: bila semua jam 1–4 terisi dan tidak ada satu pun `H`, pakai status dominan `I`/`S`; bila tidak ada `I`/`S`, `A`.
3. Bila scan tidak lengkap (tidak scan sama sekali, hanya masuk, atau hanya pulang) → lihat presensi mapel:
   - Ada `I`/`S` → pakai yang dominan (`S` menang bila jumlah sama).
   - Tidak ada → `A`.
   - Scan tidak lengkap **tidak pernah** menghasilkan `H`.

Dominan dihitung dari jumlah; untuk `I` vs `S`, kode memakai `sakit >= izin ? 'S' : 'I'`.

Sejak 2026-12-11 syarat pengecualian dibetulkan menjadi `semuaTerisi && tidakAdaHadir`. Sebelumnya kondisi terbalik (`!tidakAdaHadir`), sehingga siswa yang scan lengkap dan punya minimal satu `H` justru diberi `A`.

Sejak 2026-12-12 `A` di salah satu jam 1–4 diprioritaskan di atas scan lengkap dan di atas `I`/`S`. Dengan begitu siswa yang tidak scan tetap `A` kecuali ada `I`/`S`, dan `A` dari mapel tidak bisa tertutup oleh `H`.

## Sumber data

- `students` — daftar siswa per kelas.
- `presensi` — scan masuk/pulang per tanggal.
- `presensi_mapel` — status per tanggal/jam/nisn.
- `pengaturan` — jam pulang untuk menentukan hari berjalan.

## Ekspor Excel

`rekapBulanan.excel.js` membuat workbook ExcelJS:

- Satu sheet per kelas.
- Kolom tanggal + total H/I/S/A.
- Header dibekukan, status harian diwarnai (H hijau, I biru, S oranye, A merah).
- Kolom ringkasan H/I/S/A juga diwarnai dan ditebalkan agar cocok dengan tabel web.
- Nama file menyertakan nama sekolah dari `school_settings`.

## Perbedaan dengan rekap mapel

| Rekap | Isi |
|---|---|
| `rekap-bulanan` | Status harian gabungan + total, per kelas. |
| `rekap-mapel` | Rekap per mapel dalam rentang tanggal (maks 366 hari). |
| `rekap-mapel/sesi` | Detail satu sesi, maksimum 1000 baris. Bisa dihapus per pertemuan lewat `DELETE /api/presensi/rekap-mapel/sesi`. |
| `rekap-scan` | Hanya scan harian, tanpa presensi mapel. |

## Risiko

- `rekap-scan` tidak punya batas rentang tanggal, berbeda dari `rekap-mapel`.
- Hasil bergantung pada timezone database untuk `CURDATE()`.
- Aturan dominan `I`/`S` adalah warisan; ubah hanya dengan persetujuan pengguna karena mengubah laporan resmi.

## Halaman terkait

- [[alur-presensi-scan]]
- [[presensi-mapel]]
- [[frontend-react]]
- [[migrasi-data]]
