---
title: Panduan Vault ADIMAS
type: readme
updated: 2026-12-11
summary: Cara membuka, memakai, dan merawat LLM Wiki ADIMAS di Obsidian.
---

# Vault ADIMAS — LLM Wiki

Vault ini adalah **memori proyek** ADIMAS. Isinya pengetahuan yang sudah dikompilasi dari kode dan dokumen, bukan salinan mentah. Agen AI membacanya sebelum mengubah kode dan memperbaruinya setelah kode berubah.

Pola ini mengikuti [LLM Wiki dari Andrej Karpathy](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f): tiga lapis, yaitu sumber mentah, wiki, dan skema aturan.

## Buka di Obsidian

1. Buka Obsidian → **Open folder as vault**.
2. Pilih folder `adimas/vault`.
3. Obsidian akan memakai `.obsidian/` yang sudah disiapkan (tema, graph, plugin inti).
4. Mulai dari `index.md` atau `overview.md`.

Vault ini berada di dalam repo, jadi ikut versi dan bisa dibuka di komputer lain setelah `git clone`.

## Isi vault

| Lokasi | Isi |
|---|---|
| `overview.md` | Ringkasan proyek: apa yang dibangun dan bagaimana bagian-bagiannya menyatu. |
| `index.md` | Katalog semua halaman. Mulai dari sini. |
| `log.md` | Catatan kronologis perubahan pengetahuan. |
| `SCHEMA.md` | Aturan lengkap untuk agen AI. |
| `wiki/sources/` | Ringkasan dokumen sumber (README, API, database, deployment). |
| `wiki/entities/` | Komponen nyata: backend, frontend, database, auth, WhatsApp, QR. |
| `wiki/concepts/` | Alur bisnis: pembayaran, scan presensi, presensi mapel, rekap bulanan. |
| `wiki/decisions/` | Keputusan arsitektur dan alasannya (ADR). |
| `wiki/runbooks/` | Langkah operasional: development, migrasi, deploy, troubleshooting. |
| `wiki/analyses/` | Peta kode dan matriks akses per peran. |
| `wiki/inbox.md` | Daftar perubahan kode yang belum didokumentasikan (otomatis). |
| `templates/` | Template halaman untuk Obsidian. |

## Alur harian

### 1. Sebelum mulai kerja

```bash
npm run wiki:status
npm run wiki:context -- "topik yang dicari"
```

`wiki:status` memberi tahu file kode yang berubah dan halaman wiki yang harus dibaca/diperbarui. `wiki:context` mencetak halaman paling relevan beserta kutipannya.

### 2. Setelah mengubah kode

```bash
npm run wiki:sync   # tulis inbox (opsional; hook sudah melakukannya)
npm run wiki:lint   # cek tautan dan indeks
npm run wiki:done   # tandai sudah didokumentasikan
```

### 3. Hook otomatis

Aktifkan sekali:

```bash
npm run wiki:hooks
```

Setelah itu setiap `git commit` menjalankan `tools/wiki/sync.js --hook`. Hook hanya menulis `vault/wiki/inbox.md`; ia tidak memanggil model AI dan tidak pernah menggagalkan commit. Matikan dengan:

```bash
git config --unset core.hooksPath
```

## Bagaimana AI membaca vault

Tiga lapis pengaman:

1. **`AGENTS.md`** di akar repo adalah aturan yang dibaca otomatis oleh Codex, OpenCode, Cursor, Gemini CLI, dan agen sejenis.
2. **`CLAUDE.md`**, `.github/copilot-instructions.md`, dan `.cursor/rules/adimas-wiki.mdc` adalah adaptor tipis untuk Claude Code, GitHub Copilot, dan Cursor.
3. **Hook + inbox** mengingatkan agen ketika ada kode yang berubah tanpa dokumentasi.

Alur yang diwajibkan ke agen:

```text
mulai
  -> baca index.md + context
  -> baca halaman terkait
  -> ubah kode
  -> perbarui halaman + log.md
  -> npm run wiki:done
  -> npm run wiki:lint
  -> commit
```

Karena semua pengetahuan berupa Markdown, model apa pun bisa melanjutkan pekerjaan model sebelumnya.

## Menambah halaman baru

1. Salin template yang sesuai dari `vault/templates/`.
2. Simpan di folder yang benar dengan nama kebab-case, misal `wiki/concepts/import-siswa.md`.
3. Isi frontmatter (`title`, `type`, `updated`, `tags`, `sources`, `summary`).
4. Tambahkan tautan di `index.md`.
5. Tambahkan entri di `log.md`.
6. Jalankan `npm run wiki:lint`.

## Plugin Obsidian yang disarankan

- **Dataview** — tabel otomatis dari frontmatter.
- **Obsidian Git** — commit/pull vault dari dalam Obsidian (opsional; repo utama sudah git).
- **Web Clipper** — simpan artikel ke `vault/raw/`.

Plugin inti yang sudah aktif: Backlinks, Graph, Outgoing links, Templates, Search, File recovery.

Contoh query Dataview:

```dataview
TABLE updated, summary
FROM "wiki/concepts"
SORT updated DESC
```

## Aturan penting

- Jangan mengubah `vault/raw/` kecuali menambah sumber baru.
- Jangan menaruh token, password, isi `.env`, atau data siswa nyata.
- Kode adalah sumber kebenaran. Jika wiki salah, perbaiki wiki.
- Jangan menghapus halaman tanpa mencatat di `log.md`.

## Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| `node: command not found` | Node belum ada di PATH shell | Pakai Node 18+; cek `node -v`. |
| `wiki:context` tidak menemukan apa pun | Halaman belum ada | Baca `index.md`, buat halaman dari template. |
| Inbox terus menyala | `wiki:done` belum dijalankan | Perbarui halaman lalu `npm run wiki:done`. |
| Tautan `[[...]]` merah | Nama file berbeda | Perbaiki nama tautan atau buat halaman. |
| Hook tidak jalan | `core.hooksPath` belum diatur | `npm run wiki:hooks`. |
