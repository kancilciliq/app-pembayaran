---
title: Ringkasan docs/DATABASE.md
type: source
updated: 2026-12-11
tags: [source, database]
sources:
  - docs/DATABASE.md
  - backend/src/db/schema.sql
summary: Dokumentasi tabel keuangan; tabel presensi belum tercakup.
---

# Ringkasan docs/DATABASE.md

- **Sumber**: `docs/DATABASE.md`
- **Tanggal ingest**: 2026-12-11
- **Cakupan**: ringkasan tabel, relasi, detail kolom, status tagihan, aturan bisnis, migrasi/seed, backup, reset demo.

## Tabel yang didokumentasikan

`school_settings`, `students`, `users`, `bill_types`, `bills`, `payments`, `receipt_counters`.

## Tabel yang belum didokumentasikan

`presensi`, `pengaturan`, `wa_pengirim`, `wa_queue`, `mapel`, `mengajar`, `presensi_mapel`.

Ketujuh tabel itu ada di `backend/src/db/schema.sql` dan dijelaskan di [[database-mysql]].

## Aturan bisnis yang dicatat

- Status tagihan dihitung: `lunas`, `sebagian`, `belum bayar`, `terlambat` berdasarkan jumlah pembayaran aktif dan `due_date`.
- Tagihan unik per `(student_id, bill_type_id, academic_year, semester)`.
- Pembayaran yang di-void tidak dihitung.
- Nomor kuitansi memakai `receipt_counters` per tahun.
- Hapus siswa ditolak bila sudah punya pembayaran.
- Hapus jenis tagihan ditolak bila masih dipakai.

## Catatan

- Dokumen masih memakai nama **SIBAYAR**.
- Dokumen menyebut akun admin memakai email; kode sekarang memakai username.
- Belum ada sistem migrasi berversi; `scripts/migrate.js` menjalankan `schema.sql` lalu penyesuaian idempoten.

## Halaman terkait

- [[database-mysql]]
- [[alur-pembayaran]]
- [[database-migration]]
