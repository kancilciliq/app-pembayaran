---
title: Runbook Migrasi Database
type: runbook
updated: 2026-12-12
tags: [runbook, database, migrasi]
sources:
  - backend/scripts/migrate.js
  - backend/src/db/schema.sql
  - backend/scripts/migrate-from-app-presensi.js
  - backend/src/config/db-options.js
summary: Menjalankan migrasi skema, menambah perubahan idempoten, seed, dan migrasi data app-presensi.
---

# Runbook: Migrasi Database

Proyek belum memakai sistem migrasi berversi. `scripts/migrate.js` menjalankan `schema.sql` lalu serangkaian penyesuaian idempoten untuk database lama.

Semua skrip database memakai `withTrustedAuth` dari `backend/src/config/db-options.js`, sehingga autentikasi `caching_sha2_password` MySQL 8+/9 berjalan di host lokal tanpa perlu opsi tambahan.

## Migrasi skema

```bash
cd backend
npm run db:migrate
```

Yang dilakukan:

1. Membuat database bila belum ada.
2. Menjalankan `src/db/schema.sql` (multi-statement).
3. Menyesuaikan database lama:
   - kolom void pada `payments` + index + foreign key,
   - normalisasi enum status siswa,
   - enum peran `users`, kolom `username`/`kelas`, backfill username unik,
   - tabel WhatsApp.
4. Menyisipkan baris default `school_settings` bila belum ada.

Migrasi aman dijalankan berulang, tetapi tetap buat backup sebelum produksi.

## Menambah perubahan skema

1. Ubah `backend/src/db/schema.sql` untuk instalasi baru.
2. Tambahkan blok `ensure*` idempoten di `backend/scripts/migrate.js` untuk database yang sudah ada.
3. Uji di database kosong **dan** database berisi data.
4. Perbarui [[database-mysql]] dan [[docs-database]].

Jangan mengubah `schema.sql` saja: database produksi tidak akan ikut berubah.

## Seed dan reset

```bash
npm run db:seed      # isi data demo bila belum ada user
npm run db:reset     # hapus dan isi ulang (destruktif)
```

`db:seed` menolak berjalan bila sudah ada user, kecuali `--force`. `db:reset` menjalankan seed dengan `--force`.

**Jangan menjalankan `db:reset` di produksi.**

## Migrasi data app-presensi

```bash
cd backend
# isi SOURCE_DB_* dan DB_* di environment
npm run db:migrate-app-presensi
```

Baca laporan baris yang dilewati. Detail pemetaan: [[migrasi-data]].

## Verifikasi

```bash
curl http://localhost:4000/api/health
curl -H "Authorization: Bearer <token>" http://localhost:4000/api/presensi/rekap-bulanan?bulan=2026-12
```

Periksa:

- jumlah siswa per kelas,
- presensi beberapa tanggal,
- rekap bulanan dan ekspor Excel,
- login guru/wali kelas.

## Rollback

Belum ada rollback otomatis. Cara aman:

1. Hentikan backend.
2. Restore backup: `mysql -u root -p adimas < backup.sql`.
3. Jalankan ulang backend.
4. Periksa `/api/health`.

## Halaman terkait

- [[database-mysql]]
- [[migrasi-data]]
- [[deploy]]
