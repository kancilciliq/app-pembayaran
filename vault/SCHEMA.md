---
title: Skema LLM Wiki ADIMAS
type: schema
updated: 2026-12-11
tags: [wiki, aturan]
summary: Aturan lengkap cara agen AI membangun, membaca, dan merawat vault Obsidian ADIMAS.
---

# Skema LLM Wiki ADIMAS

Halaman ini adalah kontrak kerja antara manusia dan agen AI. Pola dasarnya mengikuti [LLM Wiki Karpathy](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f): pengetahuan tidak dicari ulang dari nol setiap pertanyaan, tetapi **dikompilasi sekali lalu dirawat**.

## 1. Prinsip inti

1. **Wiki adalah artefak yang terus bertambah.** Setiap perubahan kode atau keputusan baru memperkaya wiki.
2. **Agen yang menulis, manusia yang mengarahkan.** Manusia memilih sumber dan mengajukan pertanyaan; agen merangkum, menautkan, dan merapikan.
3. **Kode adalah sumber kebenaran.** Wiki menjelaskan kode; bila bertentangan, kode menang.
4. **Satu topik, satu halaman.** Halaman panjang dipecah dan ditautkan.
5. **Semua klaim penting punya jejak.** Sebut file atau dokumen sumbernya.
6. **Wiki harus tetap berguna tanpa agen.** Manusia bisa membacanya langsung di Obsidian.

## 2. Tiga lapis

| Lapis | Lokasi | Penulis | Isi |
|---|---|---|---|
| **Sumber mentah** | `backend/`, `frontend/`, `docs/`, `README.md`, `docker-compose.yml` | Manusia | Kode dan dokumen asli. Agen hanya membaca. |
| **Wiki** | `vault/wiki/**` | Agen | Ringkasan, entitas, konsep, keputusan, runbook, analisis. |
| **Skema** | `AGENTS.md`, `vault/SCHEMA.md`, `vault/wiki-map.json` | Manusia + agen | Aturan, pemetaan perubahan, konvensi. |

`vault/raw/` disediakan untuk sumber tambahan yang bukan bagian repo (artikel, tangkapan layar, PDF). Isinya tidak boleh diubah setelah masuk.

## 3. Struktur folder

```text
vault/
├── README.md              # panduan manusia
├── SCHEMA.md              # halaman ini
├── index.md               # katalog semua halaman
├── log.md                 # catatan kronologis
├── overview.md            # sintesis tingkat proyek
├── conventions.md         # gaya penulisan dan preferensi
├── wiki-map.json          # pemetaan file kode -> halaman wiki
├── raw/                   # sumber mentah tambahan (imutabel)
├── templates/             # template halaman
└── wiki/
    ├── inbox.md           # perubahan kode yang belum didokumentasikan
    ├── sources/           # ringkasan dokumen sumber
    ├── entities/          # komponen nyata: backend, database, layanan
    ├── concepts/          # alur dan aturan bisnis
    ├── decisions/         # ADR: keputusan dan alasannya
    ├── runbooks/          # langkah operasional
    └── analyses/          # peta, matriks, perbandingan
```

## 4. Jenis halaman

| Tipe | Folder | Isi wajib |
|---|---|---|
| `source` | `wiki/sources/` | Ringkasan dokumen, poin penting, tautan ke halaman terkait. |
| `entity` | `wiki/entities/` | Apa itu, tanggung jawab, file utama, relasi. |
| `concept` | `wiki/concepts/` | Alur langkah demi langkah, aturan, endpoint/tabel yang terlibat. |
| `decision` | `wiki/decisions/` | Konteks, keputusan, alternatif, konsekuensi. |
| `runbook` | `wiki/runbooks/` | Prasyarat, perintah, verifikasi, rollback. |
| `analysis` | `wiki/analyses/` | Tabel/peta perbandingan dan kesimpulan. |

Halaman root (`overview.md`, `index.md`, `log.md`, `conventions.md`) adalah halaman khusus, bukan tipe di atas.

## 5. Frontmatter

Semua halaman di `vault/wiki/**` wajib memakai:

```yaml
---
title: Judul Halaman
type: concept
updated: 2026-12-11
tags: [presensi, backend]
sources:
  - backend/src/modules/presensi/presensi.service.js
summary: Satu kalimat untuk katalog.
---
```

Aturan:

- `updated` = tanggal terakhir isi halaman diverifikasi terhadap kode.
- `sources` = path relatif dari akar repo, bukan URL.
- `tags` huruf kecil, satu kata atau kebab-case.
- `summary` maksimal ~160 karakter.

## 6. Siklus hidup halaman

1. **Draft** — dibuat dari template, `updated` hari ini, boleh bertanda `[PERLU VERIFIKASI]`.
2. **Aktif** — sudah diverifikasi terhadap kode/dokumen.
3. **Deprecated** — fakta lama tidak dihapus; beri `[DEPRECATED]` dan tautan ke penggantinya.
4. **Arsip** — pindahkan ke `vault/wiki/.trash/` hanya bila benar-benar tidak relevan, dan catat di `log.md`.

Jangan menghapus halaman yang masih ditautkan. Perbaiki tautannya lebih dulu.

## 7. Alur kerja

### 7.1 Ingest sumber

Dipakai saat ada dokumen baru, modul baru, atau perubahan besar.

1. Baca sumber sampai selesai.
2. Tulis halaman `sources/` berisi ringkasan dan poin yang mengubah pemahaman proyek.
3. Perbarui halaman `entities/`, `concepts/`, atau `decisions/` yang terpengaruh.
4. Perbarui `index.md` (tautan + ringkasan satu baris).
5. Tambahkan entri `log.md`.
6. Jalankan `npm run wiki:lint`.

Satu sumber boleh menyentuh 5–15 halaman. Itu normal.

### 7.2 Query

Dipakai saat menjawab pertanyaan atau sebelum mengubah kode.

1. Baca `index.md`.
2. Cari dengan `npm run wiki:context -- "<pertanyaan>"`.
3. Baca halaman teratas dan ikuti tautannya.
4. Jawab dengan menyebut halaman dan file sumber.
5. Jika jawabannya bernilai tahan lama, simpan sebagai halaman baru di `analyses/` atau `concepts/`.

### 7.3 Sinkronisasi perubahan kode

1. `npm run wiki:status` menampilkan file yang berubah dan halaman yang harus diperbarui (dari `wiki-map.json`).
2. `npm run wiki:sync` menulis `wiki/inbox.md`.
3. Agen memperbarui halaman terkait.
4. `npm run wiki:done` mencatat commit terakhir yang sudah didokumentasikan dan membersihkan inbox.
5. `npm run wiki:lint` memastikan tidak ada tautan rusak.

Hook `post-commit` menjalankan langkah 1–2 otomatis setiap commit. Hook tidak memblokir commit dan tidak memanggil model AI; ia hanya menandai pekerjaan yang tertunda.

### 7.4 Lint

Dipakai berkala, minimal sebelum rilis.

- Tautan `[[...]]` rusak.
- Halaman tanpa frontmatter atau `updated` salah format.
- Halaman yang belum terdaftar di `index.md`.
- Halaman yatim tanpa tautan masuk.
- Judul ganda.
- Entri `log.md` yang tidak mengikuti format.

`npm run wiki:lint` keluar dengan kode 1 bila ada error.

## 8. Konvensi isi

- Bahasa Indonesia, kalimat pendek, hindari jargon tanpa penjelasan.
- Tulis keadaan sekarang: "Endpoint X memakai role Y", bukan "dulu Z".
- Sebut path file dalam backtick: `` `backend/src/app.js` ``.
- Tautan internal: `[[nama-halaman]]` atau `[[nama-halaman|label]]`.
- Jangan menempel blok kode lebih dari ~20 baris; ringkas dan tautkan file.
- Tabel dipakai untuk perbandingan; diagram Mermaid untuk alur yang bercabang.
- Tandai data yang belum dicek: `[PERLU VERIFIKASI]`.
- Jangan menulis rahasia, token, password, atau data siswa nyata.

## 9. Indeks dan log

### index.md

Katalog berbasis isi. Dikelompokkan per folder. Setiap baris: `- [[nama]] — ringkasan satu baris`. Perbarui setiap kali halaman ditambah atau diganti namanya.

### log.md

Catatan kronologis, append-only. Format:

```text
## [2026-12-11] ingest | Ringkasan dokumen API
## [2026-12-11] update | Alur scan presensi setelah perubahan jam
## [2026-12-12] decision | Pisahkan rekap bulanan dari rekap mapel
## [2026-12-12] lint | 3 tautan rusak diperbaiki
```

Prefiks tanggal memungkinkan pemeriksaan cepat:

```bash
grep '^## \[' vault/log.md | tail -5
```

## 10. Model dan pembagian biaya

- **Model murah / cepat**: update `log.md`, `index.md`, ringkasan halaman, lint, sinkronisasi rutin.
- **Model kuat**: analisis arsitektur, ADR, debugging lintas modul, migrasi data.
- **Ganti model**: tidak ada state yang hilang karena semua pengetahuan ada di Markdown. Model baru cukup membaca `index.md`, `overview.md`, dan `AGENTS.md`.

## 11. Obsidian

Buka folder `vault/` sebagai vault. Pengaturan yang disarankan:

- **Files & Links → Attachment folder**: `raw/assets`.
- **Core plugins**: Backlinks, Graph view, Outgoing links, Templates, Search, File recovery.
- **Community plugins (opsional)**:
  - **Dataview** — tabel dinamis dari frontmatter. Contoh:
    ```dataview
    TABLE updated, summary
    FROM "wiki/concepts"
    SORT updated DESC
    ```
  - **Obsidian Git** — commit otomatis vault bila repo dipisah.
  - **Web Clipper** — simpan artikel ke `raw/`.

Graph view berguna untuk melihat halaman hub dan halaman yatim. Warna node disarankan per folder (lihat `.obsidian/graph.json`).

## 12. Git dan privasi

- Vault ikut repo supaya pengetahuan bercampur dengan kode yang dijelaskannya.
- `.obsidian/workspace.json` diabaikan karena hanya menyimpan tata letak lokal.
- `vault/.state.json` diabaikan karena menyimpan posisi sinkronisasi mesin.
- Jangan commit `vault/.trash/`.
- Vault tidak boleh memuat data siswa nyata; gunakan contoh yang jelas fiktif.

## 13. Membangun ulang dari nol

Jika vault hilang:

1. Buat struktur folder seperti bagian 3.
2. Salin `SCHEMA.md`, `conventions.md`, `AGENTS.md`, dan `wiki-map.json` dari git.
3. Jalankan `npm run wiki:sync` untuk melihat cakupan kode.
4. Minta agen meng-ingest `README.md`, `docs/`, lalu modul backend/frontend satu per satu.
5. Jalankan `npm run wiki:lint`.

## 14. Batasan yang diketahui

- Wiki tidak menggantikan test otomatis. Ia menjelaskan niat dan perilaku, bukan membuktikan kebenaran.
- `presensi_mapel` dan `mengajar` belum memakai foreign key; wiki mencatat risiko ini.
- Dokumen `docs/` sebagian masih memakai nama lama (SIBAYAR) dan mungkin tertinggal dari kode. Wiki harus mengikuti kode.
