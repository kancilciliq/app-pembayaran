---
title: Log Wiki ADIMAS
type: log
updated: 2026-12-12
summary: Catatan kronologis operasi wiki.
---

# Log Operasi Wiki

Catatan append-only. Format: `## [YYYY-MM-DD] aksi | deskripsi`.

## [2026-12-11] decision | Vault disimpan di dalam repo

Vault Obsidian ditempatkan di `vault/` agar ikut versi bersama kode. Skrip, hook, dan aturan agen ditambahkan.

## [2026-12-11] ingest | README dan dokumentasi proyek

Meng-ingest `README.md` dan `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DATABASE.md`, `docs/DEPLOYMENT.md`, `docs/MIGRASI-APP-PRESENSI.md`.

## [2026-12-11] ingest | Peta backend dan frontend

Memetakan modul Express, peran, alur presensi, routing React, sidebar, dan tabel database dari kode aktual. Ditemukan beberapa dokumen lama yang tertinggal dari kode (lihat [[migrasi-data]] dan [[matriks-akses-peran]]).

## [2026-12-11] lint | Pemeriksaan awal vault

Vault awal dibuat dengan 30 halaman wiki. Jalankan `npm run wiki:lint` untuk pemeriksaan terkini.

## [2026-12-11] fix | Deteksi perubahan dan hook

`tools/wiki/sync.js` tidak lagi memangkas spasi awal keluaran `git status`, sehingga status file pertama terbaca benar. Path tooling (`tools/wiki/`, `.githooks/`, adapter agen) dikecualikan. Hook `post-commit` menambahkan PATH agar `node` ditemukan saat git berjalan tanpa shell login.

## [2026-12-11] update | Vault lengkap dan terhubung

Vault diisi 30 halaman: 6 sumber, 7 entitas, 6 konsep, 3 ADR, 5 runbook, 2 analisis, plus overview, indeks, log, skema, konvensi, inbox, dan template. Ditambahkan `AGENTS.md`, adapter `CLAUDE.md`/Copilot/Cursor, `tools/wiki/` (`context`, `sync`, `lint`, hook), dan skrip npm `wiki:*`. `wiki:lint` bersih.

## [2026-12-11] update | Enam perbaikan presensi dan tampilan

- Halaman Mata Pelajaran kini tersedia untuk wali kelas lewat `/wali/mapel` dan `/wali/mapel/:id`; sidebar, `PAGE_META`, dan tautan `MataPelajaran`/`PresensiMapel` mengikuti peran.
- Tombol menu mobile dibatasi ke `.topbar .mobile-menu` agar tidak tampil di desktop.
- Tab Rincian per Pertemuan menambah tombol hapus dengan dialog konfirmasi; backend menambah `DELETE /presensi/rekap-mapel/sesi` dengan otorisasi admin/wali kelas (kelas sendiri).
- `tentukanStatusHari` diperbaiki: pengecualian hanya berlaku ketika semua jam terisi dan tidak ada `H`, sehingga scan lengkap tidak lagi diberi `A`.
- Rekap bulanan mewarnai kolom H/I/S/A dan menebalkan Total di web, serta mewarnai kolom ringkasan di Excel.
- Sidebar dibuat bisa digulir dan footer diberi `flex: 0 0 auto`, sehingga footer admin tidak terpotong.

Halaman diperbarui: [[rekap-bulanan]], [[presensi-mapel]], [[matriks-akses-peran]], [[frontend-react]], [[peta-kode]].

## [2026-12-12] update | Scan wajib dan A dari mapel menang

`tentukanStatusHari` diubah: `A` pada salah satu jam 1–4 langsung menjadi status harian `A`, termasuk saat scan masuk dan pulang lengkap. Siswa tanpa scan lengkap tidak pernah mendapat `H`; hanya `I` atau `S` dari mapel yang dapat menggantikan `A`. Aturan dan contoh di [[rekap-bulanan]] diperbarui.

## [2026-12-12] fix | Koneksi MySQL caching_sha2_password

Backend gagal start dengan `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` setelah MySQL 9.7 lokal dipakai ulang. Ditambahkan `backend/src/config/db-options.js` dengan `withTrustedAuth`: `allowPublicKeyRetrieval` aktif hanya untuk host tepercaya (`127.0.0.1`, `localhost`, `::1`, `db`), dan bisa dipaksa lewat `DB_ALLOW_PUBLIC_KEY_RETRIEVAL`. Dipakai oleh pool `backend/src/config/db.js` serta skrip `migrate`, `seed`, `setup-accounts`, `smoke-test`, dan `migrate-from-app-presensi`. Verifikasi: `pingDatabase()` benar, `db:migrate` sukses, `/api/health` `200` dengan `database: connected`, login admin `200`, `npm run smoke` OK.

Halaman diperbarui: [[backend-express]], [[development]], [[troubleshooting]], [[database-migration]].

## [2026-12-12] update | Infrastruktur deploy siap Dokploy

Gap deploy yang tidak butuh akses VPS dikerjakan:

- `docker-compose.dokploy.yml` tanpa port publik; `web` di `dokploy-network`, `db`/`api` hanya internal.
- `docker-compose.yml` tidak lagi menjalankan seed; hanya migrasi.
- Seed demo menolak jalan saat `NODE_ENV=production`; `accounts:setup` memakai `ADMIN_USERNAME`/`ADMIN_PASSWORD` dan membuat satu admin bila env diisi.
- Dockerfile backend Node 22 dan user `node`; nginx menerima upload 20 MB dan memakai `CF-Connecting-IP`.
- `TRUST_PROXY` dapat diatur lewat env (default 1).
- Di produksi, `CORS_ORIGIN` wajib diisi dan `JWT_SECRET` minimal 32 karakter.
- Ditambahkan `deploy/backup-db.sh`, `.env.dokploy.example`, CI GitHub Actions, dan [[docs-deployment-dokploy]].
- README dan [[deploy]] menunjuk jalur Docker/Dokploy.

Verifikasi: sintaks backend, YAML compose/workflow, guard seed/accounts, build frontend 1625 modul. Build image dan deploy VPS belum dijalankan karena Docker tidak tersedia di mesin ini.

Halaman diperbarui: [[docs-deployment-dokploy]], [[docs-deployment]], [[deploy]], [[backend-express]], [[readme-adimas]].

## [2026-12-12] fix | Colima jalan dan stack Docker diuji lokal

`colima start` gagal karena unduhan image 358 MB memakai URL GitHub bertoken satu jam dan
putus di tengah pada koneksi lambat. Cache parsial tidak dapat dipakai ulang.

Perbaikan: image resmi v0.10.4 diunduh ulang lewat beberapa koneksi paralel, SHA-512 dicocokkan
dengan `.sha512sum` resmi, lalu Colima dinyalakan dengan `--disk-image`. Setelah VM dibuat,
`colima start` biasa berhasil.

Verifikasi lokal dengan `docker compose up -d --build`: `db`, `api`, dan `web` sehat,
migrasi berjalan, admin dibuat lewat `accounts:setup`, login dan `GET /api/settings` lewat
`http://localhost:8080` berhasil. `docker compose -f docker-compose.dokploy.yml config` valid.

Halaman diperbarui: [[troubleshooting]].

## [2026-12-12] deploy | ADIMAS live di adimas.mts-musidomulyo.cloud

Deploy produksi memakai **Nginx + PM2 + MySQL** di VPS Ubuntu, bukan Dokploy.
Alasannya: RAM server 2,2 GB dan port 80/443/3000 sudah dipakai aplikasi lain,
sedangkan Dokploy butuh port dan RAM lebih besar.

- Kode di `/var/www/adimas` milik user `deploy`; API berjalan sebagai PM2 `adimas-api` di port 4000.
- Database MySQL terpisah `adimas` dengan user terbatas; data aplikasi lama tidak disentuh.
- Nginx menjadi pintu masuk domain, memakai `CF-Connecting-IP` dari Cloudflare dan batas upload 20 MB.
- Sertifikat Let's Encrypt dipasang dengan certbot dan redirect HTTP ke HTTPS.
- Admin pertama dibuat lewat `accounts:setup`; tidak ada akun demo produksi.
- Backup native `deploy/backup-db-native.sh` dijadwalkan lewat cron dan diuji restore ke database terpisah.
- Akses SSH user `deploy` dibatasi ke kunci `openbot-deploy`; kunci agen lain di `authorized_keys` dihapus.

Verifikasi: `/api/health` 200 lewat domain, login admin 200, frontend dan aset 200,
PM2 aktif dan tersimpan, `pm2-deploy` enabled.

Halaman diperbarui: [[deploy]], [[docs-deployment-vps]], [[docs-deployment-dokploy]], [[readme-adimas]].
