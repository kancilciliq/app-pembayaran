---
title: Kartu QR Presensi
type: entity
updated: 2026-12-11
tags: [qr, presensi, cetak]
sources:
  - frontend/src/pages/CetakKartuQr.jsx
  - frontend/src/pages/ScanPresensi.jsx
  - frontend/src/styles/index.css
summary: Kartu QR siswa berisi NISN, tata letak cetak A4, dan cara scan memakainya.
---

# Kartu QR Presensi

Setiap siswa punya kartu QR untuk scan presensi harian. Isi QR adalah **NISN** siswa, bukan token acak.

## Cetak kartu

Halaman admin `/admin/cetak-kartu-qr` (`frontend/src/pages/CetakKartuQr.jsx`):

- Mengambil seluruh siswa dari `GET /api/students` halaman demi halaman (limit 100), berurutan di klien.
- Menampilkan kartu dengan nama, kelas, NISN, dan QR.
- Tata letak cetak: 8 kartu per lembar A4 portrait (grid 2×4), QR sekitar 30 mm.
- Print dipicu dengan menambahkan class `printing-cards` ke `body`, lalu `window.print()`.

CSS cetak ada di `frontend/src/styles/index.css` pada blok `@media print` dan `@page print-cards`.

## Scan

Halaman scan (`ScanPresensi.jsx`) dipakai `guru` dan `wali_kelas`:

1. Kamera membaca QR atau petugas mengetik NISN manual.
2. `POST /api/presensi/scan` dengan `{ nisn }`.
3. Server menentukan fase masuk atau pulang dari jam presensi.
4. Hasil sukses/gagal ditampilkan, lalu daftar `GET /api/presensi/hari-ini` diperbarui.

Aturan fase dan status ada di [[alur-presensi-scan]].

## Penting saat migrasi

Kartu dari aplikasi lama **app-presensi** berisi **NIS**, sedangkan ADIMAS membaca **NISN**. Kartu lama harus dicetak ulang bila NIS ≠ NISN. Lihat [[migrasi-data]].

## Risiko

- NISN adalah identitas yang mudah ditebak. Siapa pun yang mengetahui NISN siswa bisa memalsukan kartu.
- Scan tidak memverifikasi bahwa QR benar-benar kartu resmi; hanya NISN yang dicek.
- `CetakKartuQr` mengambil semua siswa satu per satu; sekolah besar akan menunggu lama dan membebani API.

## Halaman terkait

- [[alur-presensi-scan]]
- [[frontend-react]]
- [[migrasi-data]]
