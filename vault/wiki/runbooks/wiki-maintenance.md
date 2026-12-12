---
title: Runbook Perawatan Wiki
type: runbook
updated: 2026-12-11
tags: [runbook, wiki]
sources:
  - AGENTS.md
  - vault/SCHEMA.md
  - tools/wiki/sync.js
  - tools/wiki/lint.js
summary: Merawat vault: sinkronisasi, lint, ingest, memperbaiki tautan, dan membangun ulang.
---

# Runbook: Perawatan Wiki

## Harian

```bash
npm run wiki:status       # file berubah + halaman yang harus diperbarui
npm run wiki:context -- "topik"
```

## Setelah perubahan kode

1. Perbarui halaman terkait.
2. Tambah entri `vault/log.md`:

   ```text
   ## [YYYY-MM-DD] update | Ringkasan
   ```

3. `npm run wiki:done`.
4. `npm run wiki:lint`.

## Mingguan

- `npm run wiki:lint` — perbaiki error tautan.
- Tinjau halaman yatim; tautkan dari `index.md` atau gabungkan.
- Periksa halaman dengan `updated` lama; verifikasi terhadap kode.
- Pastikan `inbox.md` bersih atau alasannya jelas.

## Ingest sumber baru

1. Baca sumber sampai selesai.
2. Buat halaman `wiki/sources/` dari `templates/source.md`.
3. Perbarui halaman entitas/konsep yang terpengaruh.
4. Tambahkan tautan di `index.md`.
5. Tambah entri `log.md` dengan aksi `ingest`.
6. `npm run wiki:lint`.

## Memperbaiki tautan rusak

`lint` menyebut halaman dan tautan. Pilihan:

- Perbaiki nama tautan bila salah ketik.
- Buat halaman yang hilang dari template.
- Hapus tautan bila topik sudah tidak relevan, dan catat di `log.md`.

Jangan menghapus halaman yang masih ditautkan; perbaiki tautannya dulu.

## Menandai fakta usang

Jangan hapus langsung. Tulis:

```markdown
[DEPRECATED] Endpoint lama `GET /api/old` sudah dihapus.
Pengganti: `GET /api/new` (lihat [[halaman-baru]]).
```

## Hook git

Pasang sekali:

```bash
npm run wiki:hooks
```

Setiap commit menjalankan `tools/wiki/sync.js --hook` yang menulis `vault/wiki/inbox.md`. Hook tidak pernah menggagalkan commit.

Matikan:

```bash
git config --unset core.hooksPath
```

## Membangun ulang vault

1. Buat struktur folder sesuai `vault/SCHEMA.md`.
2. Pulihkan `SCHEMA.md`, `conventions.md`, `AGENTS.md`, `wiki-map.json` dari git.
3. `npm run wiki:sync` untuk melihat cakupan.
4. Ingest `README.md`, lalu `docs/`, lalu modul backend/frontend satu per satu.
5. `npm run wiki:lint`.

## Menambah aturan pemetaan

Saat menambah modul atau folder baru, tambahkan rule di `vault/wiki-map.json` agar `sync.js` menunjuk halaman yang benar. Uji dengan:

```bash
touch backend/src/modules/contoh/x.js
npm run wiki:status
rm backend/src/modules/contoh/x.js
```

## Halaman terkait

- [[SCHEMA]]
- [[conventions]]
- [[0001-vault-di-dalam-repo]]
