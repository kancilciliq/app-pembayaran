---
title: Ringkasan docs/API.md
type: source
updated: 2026-12-11
tags: [source, api]
sources:
  - docs/API.md
summary: Dokumentasi endpoint lama; belum mencakup presensi, mapel, users, dan WA.
---

# Ringkasan docs/API.md

- **Sumber**: `docs/API.md`
- **Tanggal ingest**: 2026-12-11
- **Cakupan**: format respons, autentikasi, dashboard, siswa, jenis tagihan, tagihan, pembayaran, portal siswa, laporan, pengaturan, health.

## Yang didokumentasikan

| Bagian | Endpoint utama |
|---|---|
| Auth | `POST /auth/login`, `GET /auth/me`, `PATCH /auth/password` |
| Dashboard | `GET /dashboard` |
| Siswa | CRUD, `classes`, `template`, `export`, `import`, `bulk`, reset password |
| Jenis tagihan | `GET/POST/PUT/DELETE /bill-types` |
| Tagihan | list, `summary`, `export`, `generate`, diskon, hapus |
| Pembayaran | list, `summary`, create, edit, void, detail |
| Portal siswa | `/me`, `/me/dashboard`, `/me/profile`, `/me/bills`, `/me/payments` |
| Laporan | `GET /reports/payments`, `GET /reports/payments.xlsx` |
| Pengaturan | `GET/PUT /settings` |
| Kesehatan | `GET /health` |

## Yang belum ada di dokumen

- `/api/presensi/*` (scan, rekap scan, rekap mapel, rekap bulanan, jam).
- `/api/mapel/*` (mapel, penugasan, presensi sesi).
- `/api/users/*` (manajemen pengguna).
- `/api/wa/*` (pengirim dan status antrean).
- Endpoint `students/promote` dan `students/my-class`.
- Peran `guru` dan `wali_kelas`.

Untuk endpoint ini, sumber kebenaran adalah `backend/src/modules/*/*.routes.js`. Lihat [[peta-kode]].

## Catatan penting

- Dokumen masih memakai nama **SIBAYAR**.
- Contoh login masih menyebut email; kode sekarang menerima username, NISN siswa, atau email lama.
- Respons error memakai `{ message, errors? }`; `401` memicu logout di frontend.

## Halaman terkait

- [[peta-kode]]
- [[auth-jwt]]
- [[alur-pembayaran]]
