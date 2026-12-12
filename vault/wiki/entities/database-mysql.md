---
title: Database MySQL
type: entity
updated: 2026-12-11
tags: [database, mysql]
sources:
  - backend/src/db/schema.sql
  - docs/DATABASE.md
summary: Skema MySQL ADIMAS: tabel keuangan, presensi, pengguna, dan risiko integritas.
---

# Database MySQL

Database MySQL 8, charset `utf8mb4`, collation `utf8mb4_unicode_ci`. Skema ada di `backend/src/db/schema.sql` dan dijalankan lewat `npm run db:migrate`.

## Tabel

### Keuangan dan pengguna

| Tabel | Isi | Kunci |
|---|---|---|
| `school_settings` | Profil sekolah, periode aktif, prefix kuitansi. Satu baris (`id=1`). | `CHECK (id = 1)` |
| `students` | NISN (10 digit), nama, kelas, telepon, status. | `UNIQUE(nisn)` |
| `users` | Akun admin/guru/wali_kelas/student. | `UNIQUE(username)`, `UNIQUE(email)`, `UNIQUE(student_id)` |
| `bill_types` | Master jenis tagihan. | `UNIQUE(name)` |
| `bills` | Tagihan per siswa, jenis, tahun, semester. | `UNIQUE(student_id, bill_type_id, academic_year, semester)` |
| `payments` | Pembayaran tunai + kuitansi + void. | `UNIQUE(receipt_number)` |
| `receipt_counters` | Nomor kuitansi terakhir per tahun. | PK `year` |

### Presensi dan akademik

| Tabel | Isi | Catatan |
|---|---|---|
| `presensi` | Scan harian: masuk, pulang, status, `status_wa`. | FK `nisn` → `students.nisn`. |
| `pengaturan` | Key-value jam presensi. | `jam_masuk_mulai`, `jam_masuk_batas`, `jam_pulang_mulai`. |
| `wa_pengirim` | Nomor pengirim Fonnte per kelas. | `UNIQUE(kelas)`, token teks biasa. |
| `wa_queue` | Antrean pesan WhatsApp. | Status `pending/sending/sent/failed/expired`. |
| `mapel` | Master mata pelajaran. | `UNIQUE(nama)`. |
| `mengajar` | Penugasan guru → mapel → kelas. | Tanpa foreign key. |
| `presensi_mapel` | Presensi per tanggal, jam 1–4, mapel, guru, siswa. | `UNIQUE(tanggal, jam, nisn)`, tanpa FK. |

## Relasi penting

```mermaid
erDiagram
  students ||--o| users : "akun siswa"
  students ||--o{ bills : "tagihan"
  bills ||--o{ payments : "pembayaran"
  students ||--o{ presensi : "scan harian"
  users ||--o{ mengajar : "guru"
  mapel ||--o{ mengajar : "mapel"
  mengajar ||--o{ presensi_mapel : "sesi"
```

- `users.student_id` → `students.id` (1:1 untuk peran student).
- `users.kelas` menyimpan kelas untuk wali kelas.
- `presensi.nisn` → `students.nisn` (FK, cascade).
- `mengajar` dan `presensi_mapel` **tidak punya FK**; validasi ada di service.

## Status tagihan

Status tidak disimpan. Dihitung dari `bills.amount - bills.discount - total payments aktif`:

- `lunas` bila sisa ≤ 0.
- `sebagian` bila ada pembayaran tetapi belum lunas.
- `belum bayar` bila belum ada pembayaran.
- `terlambat` bila belum lunas dan `due_date` sudah lewat.

Pembayaran yang di-void tidak dihitung.

## Risiko integritas

- `mengajar`/`presensi_mapel` bisa menyimpan `guru_id`, `mapel_id`, atau `nisn` yang sudah tidak ada.
- `UNIQUE(tanggal, jam, nisn)` berarti satu siswa hanya punya satu baris per jam per hari; pergantian mapel di jam yang sama ditolak di service.
- Tidak ada constraint database yang menjamin total pembayaran ≤ tagihan; dijaga service + transaksi.
- `wa_pengirim.token` tersimpan tanpa enkripsi.
- `status_wa` di `presensi` hanya kompatibilitas app-presensi; antrean sekarang memakai `wa_queue`.

## Perubahan skema

1. Ubah `backend/src/db/schema.sql` untuk instalasi baru.
2. Tambahkan penyesuaian idempoten di `backend/scripts/migrate.js` untuk database lama.
3. Perbarui halaman ini dan [[docs-database]].
4. Jalankan `npm run db:migrate` lalu verifikasi.

## Halaman terkait

- [[alur-pembayaran]]
- [[alur-presensi-scan]]
- [[presensi-mapel]]
- [[database-migration]]
