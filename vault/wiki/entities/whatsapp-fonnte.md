---
title: WhatsApp via Fonnte
type: entity
updated: 2026-12-11
tags: [whatsapp, presensi, antrean]
sources:
  - backend/src/modules/presensi/wa.service.js
  - backend/src/modules/wa/wa.service.js
  - backend/src/db/schema.sql
summary: Antrean pesan WhatsApp presensi, pengirim per kelas, dan aturan pengiriman lewat Fonnte.
---

# WhatsApp via Fonnte

Notifikasi presensi dikirim ke orang tua lewat WhatsApp memakai API Fonnte. Pengiriman tidak langsung; pesan masuk ke tabel `wa_queue` dan diproses worker di proses API.

## Data

| Tabel | Isi |
|---|---|
| `wa_pengirim` | Nomor pengirim per kelas: `kode`, `nama`, `kelas` (unik), `token`, `aktif`. |
| `wa_queue` | Antrean: `target`, `pesan`, `jenis` (`masuk`/`pulang`), `pengirim`, `status`, `attempts`, `next_attempt_at`, `sent_at`. |

Satu kelas memakai satu pengirim aktif. Pemilihan pengirim dicocokkan dengan `students.class_name` setelah dinormalisasi, dan di-cache 60 detik.

## Alur

```mermaid
flowchart LR
  S[Scan berhasil] --> Q[Insert wa_queue pending]
  Q --> W[Worker per pengirim]
  W -->|POST api.fonnte.com/send| F[Fonnte]
  F -->|sukses| T[status sent]
  F -->|gagal| R[attempts++, next_attempt_at]
  R --> W
```

1. Scan masuk/pulang berhasil.
2. `kirimNotifikasiPresensi` mencari pengirim aktif untuk kelas siswa.
3. Bila nomor siswa kosong atau pengirim tidak ada, pesan tidak dibuat.
4. Pesan diformat dengan tanggal/jam WIB dan dimasukkan ke `wa_queue` sebagai `pending`.
5. Worker mengambil pesan, mengirim ke Fonnte (`Bearer token`, `{ target, message, typing: true }`, timeout 20 detik), lalu menandai `sent` atau `failed`.

## Aturan worker

Nilai dapat diatur lewat environment:

- Polling 5 detik.
- Jeda antar pesan 25–50 detik.
- Batch 12–20 pesan, lalu istirahat 3–6 menit.
- Maksimum 60 pesan/jam dan 150/hari per pengirim.
- Maksimum 5 percobaan, backoff eksponensial.
- Error perangkat/token/kuota memicu jeda dengan backoff sampai 8 jam.
- Housekeeping: reset status `sending` yang macet, kedaluwarsakan `pending` > 12 jam, hapus baris lama > 30 hari.
- `WA_PAUSED=true` menjeda pengiriman.

## Endpoint admin

`/api/wa` (admin):

- `GET /pengirim`, `POST /pengirim`, `PUT /pengirim/:kode`, `DELETE /pengirim/:kode`
- `GET /status` — ringkasan antrean hari ini

## Risiko

- Token Fonnte disimpan sebagai teks biasa di `wa_pengirim.token`.
- Worker berjalan di dalam proses API. Menjalankan lebih dari satu instance backend bisa menyebabkan pengiriman ganda.
- Pesan berisi nama siswa dan status kehadiran; pastikan nomor tujuan benar.
- Tidak ada antrean persisten terpisah (misalnya Redis); semua bergantung pada tabel MySQL dan proses yang hidup.

Antrean dipakai oleh [[alur-presensi-scan]]. Konfigurasi pengirim ada di halaman Pengaturan admin ([[frontend-react]]).

## Halaman terkait

- [[alur-presensi-scan]]
- [[database-mysql]]
- [[deploy]]
