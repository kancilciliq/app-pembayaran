---
title: ADR-0001 Vault di Dalam Repo
type: decision
updated: 2026-12-11
tags: [decision, wiki]
sources:
  - AGENTS.md
  - vault/SCHEMA.md
summary: Vault Obsidian disimpan di vault/ dalam repo agar pengetahuan ikut versi bersama kode.
---

# ADR-0001: Vault di Dalam Repo

- **Status**: diterima
- **Tanggal**: 2026-12-11

## Konteks

Agen AI perlu konteks proyek yang bertahan lintas sesi dan lintas model. Vault Obsidian yang terpisah dari repo mudah tertinggal dan sulit ditautkan ke file kode. Ada vault lama di `/Users/user/develop/vault` yang tidak terhubung ke ADIMAS dan memakai path hardcoded.

## Keputusan

Vault disimpan di `vault/` **di dalam** repo ADIMAS dan ikut git.

- `vault/wiki/` untuk pengetahuan yang dikompilasi.
- `vault/raw/` untuk sumber tambahan di luar repo.
- `AGENTS.md` dan `vault/SCHEMA.md` sebagai aturan.
- `tools/wiki/` untuk pencarian, sinkronisasi, dan lint.

## Alternatif

| Alternatif | Alasan ditolak |
|---|---|
| Vault terpisah di `develop/vault` | Path rapuh, mudah lupa, tidak ikut versi kode. |
| Hanya `docs/` Markdown | Tidak punya tautan, backlink, graph, dan alur ingest agen. |
| Menyimpan konteks di percakapan | Hilang saat sesi berakhir; tidak bisa dipakai model lain. |

## Konsekuensi

- Positif: pengetahuan dan kode berubah dalam commit yang sama; model apa pun bisa melanjutkan.
- Positif: Obsidian bisa dibuka langsung pada folder `vault/`.
- Negatif: commit berisi kode + dokumentasi; reviewer harus memeriksa keduanya.
- Negatif: vault bisa membengkak bila halaman tidak dirawat. Mitigasi: `wiki:lint` dan `log.md`.

## Halaman terkait

- [[SCHEMA]]
- [[wiki-maintenance]]
- [[overview]]
