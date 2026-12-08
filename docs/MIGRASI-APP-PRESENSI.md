# Migrasi dari app-presensi ke ADIMAS (Aplikasi Digital Madrasah)

Skema sibayar ditambahi tabel presensi yang **disengaja serupa app-presensi** agar migrasi data mudah.
Tidak ada data yang dihapus; script aman dijalankan ulang.

## 1. Siapkan skema sibayar

```bash
cd backend
npm run db:migrate
```

Tabel baru (ditambah ke `src/db/schema.sql`, dibuat `CREATE TABLE IF NOT EXISTS`):

| Tabel | Asal app-presensi | Pemetaan kolom |
|---|---|---|
| `presensi` | `presensi` | `nis`→`nisn`; `waktu_masuk`,`waktu_pulang`; `status`; `status_wa` (kompatibilitas); FK `nisn`→`students.nisn` |
| `pengaturan` | `pengaturan` | `kunci`,`nilai` (kunci `jam_masuk_mulai`,`jam_masuk_batas`,`jam_pulang_mulai` + lainnya) |
| `mapel` | `mapel` | `id`,`nama`,`aktif`,`created_at` |
| `mengajar` | `mengajar` | `guru_id`,`mapel_id`,`kelas` (id `guru_id` tidak FK ke `users`; peran pengajar perlu diatur ulang) |
| `presensi_mapel` | `presensi_mapel` | `nis`→`nisn`; `tanggal`,`jam`,`kelas`,`mapel_id`,`guru_id`,`status('H'|'I'|'S'|'A')`; `UNIQUE(tanggal,jam,nisn)` |
| `students` (siswa) | `siswa` | `nis`→`nisn`; `nama`→`name`; `kelas`→`class_name`; `no_wa_ortu`→`phone`; `nisn` wajib 10 digit angka |
| `users` | `users` app-presensi | `username`→`email` (`${username}@adimas.local`, khusus `role='admin'`); `nama`→`name`; `password_hash`; `aktif`→`is_active`. Peran `guru`/`wali_kelas` **tidak punya padanan** di sibayar (`admin`/`student`); perlu peran baru bila modul presensi guru akan diaktifkan. |

## 2. Jalankan migrasi

```bash
cd backend

SOURCE_DB_HOST=127.0.0.1 \
SOURCE_DB_PORT=3306 \
SOURCE_DB_USER=root \
SOURCE_DB_PASSWORD=password_app_presensi \
SOURCE_DB_NAME=absensi_lokal \
DB_NAME=sibayar \
npm run db:migrate-app-presensi
```

(`DB_HOST`,`DB_PORT`,`DB_USER`,`DB_PASSWORD` tujuan dibaca dari `.env` bila tidak di-override.)

## 3. Yang dilewati + dilaporkan

- Siswa dengan `nis` kosong / bukan **10 digit angka** (sibayar mewajibkan NISN 10 digit; app-presensi memakai `VARCHAR(20)`), nama/kelas kosong; baris presensi yang siswanya tidak ada; `presensi_mapel` tidak valid; `mengajar` yang guru/mapelnya tidak terpetakan.
- Peran `guru` / `wali_kelas` app-presensi; penugasan `mengajar` untuk guru tersebut dilewati kecuali ada pengguna sibayar dengan nama/email sama.
- Nama `kelas` (maks. 20 karakter), `nama` siswa (maks. 120), nomor WA (maks. 25), nama mapel (maks. 100) dipotong bila melebihi; `status` siswa dibuat `reguler`.
- `presensi_mapel` yang `nisn` siswanya tidak ada di sibayar tetap disalin bila di sumber ada; baris rekap hanya muncul bila siswa ada di `students`. Bersihkan data uji lebih dulu di sumber.
- `NISN` siswa duplikat di sumber `siswa` akan `ON DUPLICATE KEY UPDATE` nama/kelas/no_wa. Siswa yang sudah ada di sibayar dengan NISN sama juga diperbarui.

## 4. Verifikasi setelah migrasi

- `GET /api/presensi/rekap-scan`, `GET /api/presensi/rekap-mapel`, `GET /api/mapel`, `GET /api/presensi/jam`, `GET /api/users`.
- Menu siswa baru: **Presensi** (Cetak Kartu QR, Rekap Scan, Rekap Mapel), **Akademik** (Kelola Mapel), **Sistem** (Pengaturan Jam, Manajemen Pengguna), **Keuangan** (menu pembayaran sediaan).
- Scan QR app-presensi berisi NIS; sibayar memakai NISN. Kartu QR baru dari menu **Cetak Kartu QR** mencetak `nisn`. Kartu lama berisi `nis` app-presensi harus dicetak ulang bila `nis != nisn`.
