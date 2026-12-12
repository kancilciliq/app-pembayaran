---
title: Runbook Troubleshooting
type: runbook
updated: 2026-12-12
tags: [runbook, troubleshooting]
sources:
  - backend/src/app.js
  - backend/src/config/env.js
  - backend/src/config/db-options.js
  - frontend/src/api/client.js
  - backend/src/modules/presensi/presensi.service.js
summary: Gejala umum ADIMAS dan penyebab yang paling mungkin.
---

# Runbook: Troubleshooting

## Backend tidak mau start

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Missing env: ...` | `.env` kurang | Isi `DB_HOST`, `DB_USER`, `DB_NAME`, `JWT_SECRET`. |
| `ECONNREFUSED` | MySQL mati atau port salah | Nyalakan MySQL; cek `DB_PORT`. |
| `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` / `caching_sha2_password` | mysql2 tanpa TLS butuh RSA public key; host database tidak dianggap lokal | Pakai `DB_HOST=127.0.0.1`/`localhost`/`db`, atau set `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` hanya untuk host tepercaya. |
| Exit code 1 saat start | `pingDatabase()` gagal | Cek kredensial dan izin database. |

## Login gagal

- Gunakan **username**, bukan email, kecuali akun lama memang punya email.
- Siswa login dengan NISN.
- Akun nonaktif (`is_active = 0`) selalu ditolak.
- Terlalu banyak percobaan → tunggu 15 menit (rate limit).
- Setelah seed, password admin demo `Admin123!`.

## Frontend menampilkan 401 terus

- Token kedaluwarsa (default 12 jam) → login ulang.
- `JWT_SECRET` berubah → semua token lama tidak valid.
- Cek `localStorage['sibayar_token']`.

## CORS 403

Origin frontend tidak ada di `CORS_ORIGIN`. Tambahkan origin lengkap (skema + host + port), pisahkan dengan koma, lalu restart backend.

## Scan presensi gagal

| Kode | Arti | Tindakan |
|---|---|---|
| `BELUM_DIBUKA` | Sebelum `jam_masuk_mulai` | Ubah jam atau tunggu. |
| `SUDAH_MASUK` | Sudah scan masuk | Scan pulang setelah `jam_pulang_mulai`. |
| `SUDAH_PULANG` | Sudah lengkap | Tidak perlu scan lagi. |
| `BELUM_SCAN_MASUK` | Pulang tanpa masuk | Scan masuk tidak tercatat; periksa. |
| `DIPROSES` | Kunci in-memory | Tunggu beberapa detik, ulangi. |

Bila "hari ini" tidak sesuai, periksa timezone database terhadap `Asia/Jakarta`.

## Rekap kosong atau aneh

- Pastikan `bulan` berformat `YYYY-MM`.
- Wali kelas hanya melihat kelasnya sendiri.
- Hari ini baru dihitung setelah jam pulang dibuka.
- Status `A` muncul bila tidak ada scan lengkap dan tidak ada `I`/`S` di presensi mapel, atau bila salah satu jam 1–4 bernilai `A`.

## WhatsApp tidak terkirim

1. Cek `wa_pengirim` aktif untuk kelas siswa.
2. Cek `students.phone` terisi.
3. Cek `GET /api/wa/status` untuk jumlah antrean.
4. Cek token Fonnte masih valid.
5. Cek `WA_PAUSED` tidak `true`.
6. Cek log backend untuk error perangkat/kuota.

## Excel gagal diunduh

- Pastikan token masih valid.
- Endpoint ekspor memakai `Content-Disposition`; periksa nama file.
- Untuk rekap mapel, rentang tanggal maksimal 366 hari.

## Cetak kuitansi/kartu QR bermasalah

- Print memakai dialog browser; pilih ukuran A4.
- Kartu QR butuh `@page print-cards`; jangan mengubah zoom printer.
- Bila CSS print hilang, dialog print terlalu lama; ulangi.

## Data lama dari app-presensi tidak masuk

- Lihat laporan `npm run db:migrate-app-presensi`.
- NISN harus 10 digit angka.
- Presensi tanpa siswa tujuan dilewati.
- Detail: [[migrasi-data]].

## Colima gagal start saat mengunduh image

Gejala: `colima start` berhenti dengan `error getting qcow image ... unexpected EOF` pada
`ubuntu-24.04-minimal-cloudimg-amd64-docker.raw.gz`.

Penyebab: URL aset rilis GitHub memakai token bertanda tangan yang kedaluwarsa setelah
satu jam. Image berukuran sekitar 358 MB; pada koneksi lambat unduhan tidak selesai sebelum
token habis. Cache parsial Colima tidak bisa dipakai ulang dengan aman.

Perbaikan:

1. Hapus cache rusak di `~/Library/Caches/colima/caches/`.
2. Unduh image versi yang diminta Colima (0.10.3 memakai image v0.10.4) secara terpisah,
   boleh dengan unduhan paralel, lalu cocokkan SHA-512 dengan file `.sha512sum` resmi.
3. Nyalakan Colima dengan image lokal:
   `colima start --disk-image /path/ubuntu-24.04-minimal-cloudimg-amd64-docker.raw.gz`.
4. Setelah VM dibuat, `colima start` biasa sudah cukup. Path image tersimpan di
   `~/.colima/default/colima.yaml`.

Di mesin pengembangan ini image terverifikasi disimpan di
`~/Library/Caches/colima/colima-v0.10.4-ubuntu-24.04-docker.raw.gz`.

## Halaman terkait

- [[development]]
- [[deploy]]
- [[database-migration]]
- [[whatsapp-fonnte]]
