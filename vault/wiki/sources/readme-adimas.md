---
title: Ringkasan README ADIMAS
type: source
updated: 2026-12-12
tags: [source, readme]
sources:
  - README.md
summary: Fitur, peran, cara menjalankan, dan batasan yang didokumentasikan di README.
---

# Ringkasan README ADIMAS

- **Sumber**: `README.md`
- **Tanggal ingest**: 2026-12-11
- **Cakupan**: gambaran produk, fitur per peran, prasyarat, menjalankan lokal, akun demo, perintah, struktur, keamanan, batasan.

## Poin penting

- Nama produk **ADIMAS (Aplikasi Digital Madrasah)**, tetapi folder/paket masih `sibayar`.
- Dua kelompok fitur: keuangan sekolah dan presensi. Presensi mencakup kartu QR, rekap scan, rekap mapel, kelola mapel, pengaturan jam, dan manajemen pengguna.
- Peran yang disebut README: bendahara/admin dan siswa/orang tua. README belum menjelaskan peran `guru` dan `wali_kelas` yang sekarang ada di kode.
- Stack: Node.js >= 18, Express, MySQL 8, React 18 + Vite, JWT, bcrypt, Zod, ExcelJS.
- Menjalankan lokal: siapkan database → `backend/.env` → `npm run dev` backend → `npm run dev` frontend.
- Perintah penting: `db:migrate`, `db:seed`, `db:reset`, `accounts:setup`, `smoke`, `db:migrate-app-presensi`.
- Batasan yang disebut: satu sekolah per instalasi, satu akun per siswa, pembayaran tunai, belum ada notifikasi pengingat, belum ada backup otomatis, kuitansi lewat dialog browser.
- Bagian Deployment kini menunjuk jalur Docker + Dokploy + Cloudflare Tunnel, dengan Nginx/systemd sebagai alternatif.

## Yang perlu diperbarui di README

- Tambahkan peran `guru` dan `wali_kelas` beserta menunya.
- Ganti contoh akun berbasis email menjadi username (`admin`, `bendahara2`, NISN untuk siswa).
- Sebut modul presensi dan migrasi app-presensi secara eksplisit di daftar fitur.
- Perjelas bahwa nama repo/paket `sibayar` hanya warisan teknis.

## Halaman terkait

- [[docs-architecture]]
- [[peran-pengguna]]
- [[development]]
