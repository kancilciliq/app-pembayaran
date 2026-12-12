---
title: ADR-0003 Login Username dan NISN
type: decision
updated: 2026-12-11
tags: [decision, auth]
sources:
  - backend/src/modules/auth/auth.service.js
  - backend/scripts/migrate.js
  - frontend/src/pages/Login.jsx
summary: Login memakai username; siswa memakai NISN; email hanya kompatibilitas.
---

# ADR-0003: Login Username dan NISN

- **Status**: diterima
- **Tanggal**: 2026-12-11

## Konteks

Versi awal memakai email sebagai identitas login. Siswa umumnya tidak punya email, dan banyak sekolah tidak mengelola email siswa. app-presensi memakai NIS untuk login siswa.

## Keputusan

- `users.username` menjadi identitas utama, unik.
- Akun siswa otomatis dibuat dengan `username = NISN` dan password awal = NISN.
- Login menerima username, NISN siswa, atau email lama (`users.email`) untuk kompatibilitas.
- `users.email` menjadi opsional dan unik bila diisi.

## Alternatif

| Alternatif | Alasan ditolak |
|---|---|
| Tetap email | Siswa tidak punya email; admin harus membuat email fiktif. |
| NISN saja untuk semua peran | Guru/admin tidak punya NISN. |
| Nomor HP | Tidak unik dan sering berubah. |

## Konsekuensi

- Positif: siswa bisa login tanpa email; admin cukup menambah siswa.
- Positif: migrasi dari app-presensi mudah karena NISN sudah dikenal.
- Negatif: password awal = NISN mudah ditebak; siswa harus segera mengganti.
- Negatif: dokumen lama dan sebagian pesan masih menyebut email.
- Negatif: NISN dipakai sebagai username sekaligus isi QR, sehingga kebocoran NISN berisiko.

## Halaman terkait

- [[auth-jwt]]
- [[peran-pengguna]]
- [[qr-presensi]]
- [[migrasi-data]]
