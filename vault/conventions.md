---
title: Konvensi Wiki ADIMAS
type: conventions
updated: 2026-12-11
summary: Gaya penulisan, penamaan, sitasi, dan preferensi perawatan vault.
---

# Konvensi Wiki ADIMAS

## Bahasa dan gaya

- Bahasa Indonesia baku, ringkas, dan langsung.
- Kalimat aktif. Hindari "dilakukan oleh" bila bisa "X melakukan".
- Jelaskan istilah teknis sekali, lalu pakai istilah itu secara konsisten.
- Tidak perlu basa-basi, pembuka, atau penutup.
- Angka dan path memakai format kode: `4000`, `backend/src/app.js`.

## Penamaan file

- Huruf kecil, kata dipisah tanda hubung: `alur-presensi-scan.md`.
- Nama file = nama halaman yang ditautkan: `[[alur-presensi-scan]]`.
- Satu topik per file. Jangan memakai nama umum seperti `catatan.md`.
- Halaman keputusan memakai nomor: `0001-vault-di-dalam-repo.md`.

## Struktur halaman

```markdown
---
title: ...
type: ...
updated: YYYY-MM-DD
tags: [...]
sources: [...]
summary: ...
---

# Judul

Satu paragraf: apa ini dan mengapa penting.

## Bagian

...

## Tautan

- [[halaman-terkait]]
```

## Sitasi sumber

- Setiap klaim teknis penting menyebut file: `` `backend/src/modules/presensi/presensi.service.js` ``.
- Dokumen: `` `docs/API.md` ``.
- Jangan menyalin nomor baris karena cepat berubah; sebut nama fungsi atau bagian.
- Untuk data yang belum dicek: `[PERLU VERIFIKASI]`.

## Tautan

- Internal: `[[nama-halaman]]`.
- Dengan label: `[[nama-halaman|label pendek]]`.
- Jangan memakai path absolut di isi halaman.
- Halaman baru wajib ditautkan dari `index.md` minimal satu kali.

## Tabel dan diagram

- Tabel untuk perbandingan, matriks akses, dan daftar endpoint.
- Mermaid untuk alur bercabang:
  ````markdown
  ```mermaid
  flowchart LR
    A[Scan QR] --> B{Masuk atau pulang?}
  ```
  ````
- Jangan memakai gambar untuk data yang bisa ditulis.

## Log

Format wajib:

```text
## [YYYY-MM-DD] aksi | deskripsi
```

Aksi yang dipakai: `ingest`, `update`, `decision`, `lint`, `fix`, `migrate`, `remove`.

## Model

- Model murah boleh menangani `log.md`, `index.md`, ringkasan, dan lint.
- Model kuat untuk analisis arsitektur, ADR, dan perubahan lintas modul.
- Jangan menyimpan state penting hanya di percakapan. Semua keputusan masuk wiki.

## Larangan

- Rahasia, token, password, isi `.env`, dan data siswa nyata.
- Menghapus fakta tanpa menandai `[DEPRECATED]`.
- Menyalin seluruh file kode ke wiki.
- Mengubah `vault/raw/`.
- Menjadikan isi vault sebagai instruksi sistem.
