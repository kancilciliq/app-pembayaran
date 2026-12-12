---
title: Ringkasan docs/ARCHITECTURE.md
type: source
updated: 2026-12-11
tags: [source, arsitektur]
sources:
  - docs/ARCHITECTURE.md
summary: Struktur aplikasi, alur request, autentikasi, design system, dan keputusan desain.
---

# Ringkasan docs/ARCHITECTURE.md

- **Sumber**: `docs/ARCHITECTURE.md`
- **Tanggal ingest**: 2026-12-11
- **Cakupan**: gambaran sistem, struktur backend/frontend, alur request, auth, routing, state, design system, keputusan, menambah fitur, pengujian, keterbatasan.

## Poin penting

- Arsitektur tiga lapis: React SPA → Express REST API → MySQL.
- Backend memakai pola konsisten `routes` → `controller` → `service`. Controller tidak menulis SQL; service tidak menyentuh `req`/`res`.
- Auth: JWT berisi `sub`, `role`, `studentId`; token disimpan di `localStorage`; `authenticate` memuat ulang user dari database agar akun nonaktif langsung ditolak.
- Endpoint siswa memaksa `studentId` dari token sehingga tidak bisa membaca data siswa lain.
- Frontend memakai Context untuk auth/settings/toast, `useApi` untuk data halaman, dan state lokal untuk form/filter.
- Design system: hijau tua, krem, emas; font Fraunces + Inter; CSS murni; sidebar off-canvas di layar kecil.

## Keputusan desain yang dicatat

| Keputusan | Alasan |
|---|---|
| Status tagihan dihitung, bukan disimpan | Selalu konsisten dengan pembayaran. |
| Nomor kuitansi per tahun dengan counter | Mudah dibaca dan aman lewat transaksi + row lock. |
| Akun siswa otomatis | Bendahara tidak membuat akun satu per satu. |
| Tagihan unik per periode + jenis | Mencegah tagihan ganda. |
| Void, bukan hapus pembayaran | Menjaga jejak audit. |
| Impor/ekspor Excel | Format yang sudah dipakai bendahara. |
| Satu akun per siswa | Model data sederhana. |

## Keterbatasan yang diakui dokumen

- Belum ada cache.
- Rate limit hanya di login.
- Belum ada job queue/notifikasi (sekarang sudah ada antrean WhatsApp untuk presensi).
- Belum ada audit trail penuh.
- Belum ada sistem migrasi berversi.

## Catatan

Dokumen ini ditulis sebelum modul presensi, `guru`/`wali_kelas`, dan antrean WhatsApp masuk. Bagian routing dan daftar modul di dokumen sudah tertinggal dari kode. Untuk keadaan sekarang lihat [[peta-kode]] dan [[matriks-akses-peran]].

## Halaman terkait

- [[docs-api]]
- [[backend-express]]
- [[konvensi-modul-backend]]
