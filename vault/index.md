---
title: Indeks Wiki ADIMAS
type: index
updated: 2026-12-11
summary: Katalog seluruh halaman wiki ADIMAS.
---

# Indeks Wiki ADIMAS

Mulai dari [[overview|ringkasan proyek]], lalu pilih halaman sesuai kebutuhan. Aturan kerja ada di [[SCHEMA]] dan `AGENTS.md`.

## Sumber

- [[readme-adimas]] — Ringkasan README: fitur, peran, cara menjalankan, dan batasan versi.
- [[docs-architecture]] — Struktur backend/frontend, alur request, autentikasi, dan keputusan desain.
- [[docs-api]] — Peta endpoint REST dan hak akses yang didokumentasikan.
- [[docs-database]] — Skema tabel, relasi, dan catatan integritas data.
- [[docs-deployment]] — Deployment VPS, Nginx, systemd, backup, dan Docker.
- [[docs-deployment-vps]] — Jalur produksi Nginx + PM2 + MySQL di VPS saat ini.
- [[docs-deployment-dokploy]] — Deploy Docker di VPS dengan Dokploy, Tailscale, dan Cloudflare Tunnel.
- [[docs-migrasi-app-presensi]] — Pemetaan data dari app-presensi ke ADIMAS.

## Entitas

- [[backend-express]] — API Node.js/Express: bootstrap, middleware, modul, dan konfigurasi.
- [[frontend-react]] — Aplikasi React/Vite: routing, state, komponen, dan styling.
- [[database-mysql]] — Database MySQL: tabel inti, relasi, dan risiko integritas.
- [[auth-jwt]] — Autentikasi JWT, siklus token, dan pemuatan ulang user.
- [[peran-pengguna]] — Empat peran: admin, guru, wali_kelas, student.
- [[whatsapp-fonnte]] — Antrean WhatsApp dan pengiriman lewat Fonnte.
- [[qr-presensi]] — Kartu QR siswa dan isi QR berbasis NISN.

## Konsep

- [[alur-pembayaran]] — Dari generate tagihan sampai kuitansi, edit, dan void.
- [[alur-presensi-scan]] — Scan masuk/pulang, jendela waktu, dan notifikasi orang tua.
- [[presensi-mapel]] — Presensi per jam pelajaran dengan status H/I/S/A.
- [[rekap-bulanan]] — Aturan hitung kehadiran bulanan dan ekspor Excel.
- [[migrasi-data]] — Migrasi siswa, presensi, mapel, dan pengguna dari app-presensi.
- [[konvensi-modul-backend]] — Pola routes/controller/service dan aturan menambah endpoint.

## Keputusan

- [[0001-vault-di-dalam-repo]] — Vault Obsidian disimpan di dalam repo agar ikut versi.
- [[0002-presensi-menjadi-modul-adimas]] — Presensi digabung ke ADIMAS, bukan aplikasi terpisah.
- [[0003-login-username-dan-nisn]] — Login memakai username; siswa memakai NISN.

## Runbook

- [[development]] — Menyiapkan dan menjalankan backend/frontend di lokal.
- [[database-migration]] — Menjalankan migrasi skema dan migrasi data.
- [[deploy]] — Deploy produksi, update, dan backup.
- [[troubleshooting]] — Gejala umum dan penyebabnya.
- [[wiki-maintenance]] — Merawat vault: sync, lint, ingest, dan membangun ulang.

## Analisis

- [[peta-kode]] — Peta modul backend ke halaman frontend dan tabel database.
- [[matriks-akses-peran]] — Matriks menu, route, dan endpoint per peran.

## Halaman khusus

- [[overview]] — Sintesis proyek.
- [[log]] — Catatan kronologis.
- [[conventions]] — Gaya penulisan.
- [[inbox]] — Perubahan kode yang belum didokumentasikan.
