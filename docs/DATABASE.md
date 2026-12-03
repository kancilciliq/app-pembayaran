# Database SIBAYAR

Database memakai **MySQL 8+** (kompatibel dengan MariaDB 10.6+) dan charset `utf8mb4`. Skema lengkap ada di [`backend/src/db/schema.sql`](../backend/src/db/schema.sql).

## Ringkasan Tabel

| Tabel | Fungsi |
|---|---|
| `school_settings` | Profil sekolah, periode aktif, prefix kuitansi. Selalu satu baris (`id = 1`). |
| `students` | Data induk siswa. |
| `users` | Akun login admin dan siswa. |
| `bill_types` | Master jenis tagihan (SPP, Kegiatan, Seragam, Uang Gedung, dst.). |
| `bills` | Tagihan per siswa per jenis per periode. |
| `payments` | Pembayaran tunai dan nomor kuitansi. |
| `receipt_counters` | Penomoran kuitansi per tahun agar tidak duplikat. |

## Relasi

```
students 1 ──── 1 users            (akun siswa, ON DELETE CASCADE)
students 1 ──── * bills
bill_types 1 ── * bills
bills 1 ─────── * payments
users 1 ─────── * bills.created_by   (ON DELETE SET NULL)
users 1 ─────── * payments.created_by (ON DELETE SET NULL)
users 1 ─────── * payments.voided_by   (ON DELETE SET NULL)
```

Tidak ada tabel `classes`; kelas disimpan sebagai string di `students.class_name` agar sederhana dan mudah diimpor dari file Excel.

## Detail Kolom

### `school_settings`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TINYINT | Selalu `1` (constraint `chk_school_single_row`). |
| `name` | VARCHAR(150) | Nama sekolah untuk kop kuitansi. |
| `address` | VARCHAR(255) | Alamat. |
| `phone` | VARCHAR(30) | Telepon. |
| `treasurer_name` | VARCHAR(120) | Nama bendahara. |
| `headmaster_name` | VARCHAR(120) | Nama kepala sekolah. |
| `academic_year` | VARCHAR(9) | Contoh `2026/2027`. |
| `semester` | ENUM | `Ganjil` / `Genap`. |
| `receipt_prefix` | VARCHAR(10) | Prefix nomor kuitansi, default `SB`. |

### `students`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | BIGINT | Primary key. |
| `nisn` | CHAR(10) | **Unik**, 10 digit. |
| `name` | VARCHAR(120) | Nama lengkap. |
| `class_name` | VARCHAR(20) | Contoh `7A`. |
| `phone` | VARCHAR(25) | Nomor WA orang tua/siswa. |
| `status` | ENUM | `reguler` / `beasiswa`. |

Index: `nisn` (unik), `class_name`, `name`.

### `users`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | BIGINT | Primary key. |
| `name` | VARCHAR(120) | Nama tampilan. |
| `email` | VARCHAR(190) | **Unik**. Untuk admin dipakai login; untuk siswa hanya identitas pelengkap (login memakai NISN). |
| `password_hash` | VARCHAR(255) | Hash bcrypt. |
| `role` | ENUM | `admin` / `student`. |
| `student_id` | BIGINT NULL | **Unik**, relasi ke siswa untuk role student. |
| `is_active` | TINYINT(1) | Nonaktifkan akun tanpa menghapus. |
| `last_login_at` | DATETIME | Diperbarui saat login berhasil. |

Aturan akun siswa:

- Email internal: `{nisn}@siswa.sibayar.local` (tidak dipakai untuk login).
- Login: **NISN** (10 digit angka).
- Password awal: **sama dengan NISN**.
- Satu siswa hanya boleh punya satu akun (`uq_users_student`).

### `bill_types`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | BIGINT | Primary key. |
| `name` | VARCHAR(80) | **Unik**. |
| `description` | VARCHAR(255) | Keterangan opsional. |
| `is_active` | TINYINT(1) | Jenis nonaktif tidak muncul untuk tagihan baru. |

### `bills`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | BIGINT | Primary key. |
| `student_id` | BIGINT | FK ke `students`, cascade delete. |
| `bill_type_id` | BIGINT | FK ke `bill_types`, restrict delete. |
| `academic_year` | VARCHAR(9) | Contoh `2026/2027`. |
| `semester` | ENUM | `Ganjil` / `Genap`. |
| `amount` | DECIMAL(14,2) | Nominal tagihan, harus > 0. |
| `discount` | DECIMAL(14,2) | Potongan, `0 <= discount <= amount`. |
| `due_date` | DATE NULL | Jatuh tempo opsional. |
| `notes` | VARCHAR(255) | Catatan. |
| `created_by` | BIGINT NULL | User admin pembuat. |

Constraint unik:

```sql
UNIQUE (student_id, bill_type_id, academic_year, semester)
```

Artinya satu siswa hanya boleh punya satu tagihan untuk jenis dan periode yang sama. Inilah yang membuat pembuatan tagihan massal aman dijalankan berulang: kombinasi yang sudah ada akan dilewati.

### `payments`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | BIGINT | Primary key. |
| `bill_id` | BIGINT | FK ke `bills`, cascade delete. |
| `receipt_number` | VARCHAR(30) | **Unik**, contoh `SB.2026.001`. |
| `amount` | DECIMAL(14,2) | Jumlah dibayar, harus > 0. |
| `paid_at` | DATE | Tanggal pembayaran. |
| `method` | ENUM | Saat ini hanya `cash`. |
| `note` | VARCHAR(255) | Catatan. |
| `created_by` | BIGINT NULL | Bendahara penerima. |
| `voided_at` | DATETIME NULL | Waktu pembatalan; `NULL` = masih aktif. |
| `voided_by` | BIGINT NULL | FK ke `users`, admin yang membatalkan. |
| `void_reason` | VARCHAR(255) | Alasan pembatalan (wajib saat void). |

Satu tagihan boleh punya **banyak pembayaran** (cicilan/parsial). Pembayaran yang dibatalkan (`voided_at` terisi) tetap tersimpan tetapi **tidak** dihitung dalam total pembayaran.

### `receipt_counters`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `year` | SMALLINT | Tahun kuitansi. |
| `last_number` | INT | Nomor terakhir pada tahun tersebut. |

Penomoran dilakukan dalam transaksi database dengan `SELECT ... FOR UPDATE`, sehingga dua pembayaran bersamaan tidak mendapat nomor yang sama.

## Status Tagihan

Status **tidak disimpan** di tabel, tetapi dihitung dari:

```
sisa = amount - discount - total_pembayaran_aktif
```

Pembayaran dengan `voided_at` terisi **tidak dihitung** sebagai pembayaran aktif.

| Kondisi | Status |
|---|---|
| `sisa <= 0` | `lunas` |
| `total_pembayaran > 0` dan `sisa > 0` | `sebagian` |
| `total_pembayaran = 0` dan `sisa > 0` | `belum_bayar` |

Keuntungan: status selalu konsisten dengan data pembayaran, tidak perlu sinkronisasi manual.

## Aturan Bisnis Penting

1. **Nominal tagihan > 0** dan **potongan 0..nominal**.
2. **Pembayaran tidak boleh melebihi sisa tagihan.**
3. **Tagihan dengan pembayaran tidak bisa dihapus.**
4. **Siswa dengan pembayaran tidak bisa dihapus.**
5. **Jenis tagihan yang sudah dipakai tidak bisa dihapus**; nonaktifkan saja.
6. **Tagihan unik per siswa + jenis + tahun ajaran + semester.**
7. **Tanggal pembayaran tidak boleh di masa depan.**
8. **Pembayaran bisa diedit atau dibatalkan (void)** dengan alasan; data tetap tersimpan untuk audit dan status tagihan dihitung ulang otomatis.

## Migrasi dan Seed

```bash
cd backend
npm run db:migrate       # membuat tabel + menambah kolom baru (aman diulang)
npm run db:seed          # data demo (hanya jika users kosong)
npm run accounts:setup   # bendahara kedua + password siswa = NISN (aman diulang)
npm run db:reset         # hapus semua data lalu seed ulang (DESTRUKTIF)
```

`db:migrate` memakai `CREATE TABLE IF NOT EXISTS` dan pemeriksaan kolom satu per satu, jadi aman dijalankan berulang pada database yang sudah berisi data (misalnya menambah kolom `voided_at` pada tabel `payments`).

## Backup dan Restore

Backup:

```bash
mysqldump -u sibayar -p --single-transaction --routines --triggers sibayar > backup-sibayar-$(date +%F).sql
```

Restore:

```bash
mysql -u sibayar -p sibayar < backup-sibayar-2026-12-02.sql
```

Untuk produksi, jalankan backup harian lewat cron dan simpan salinan di lokasi berbeda. Contoh ada di [`DEPLOYMENT.md`](DEPLOYMENT.md).

## Reset Data Demo

Jika ingin mengembalikan data ke kondisi awal:

```bash
cd backend
npm run db:reset
```

Perintah ini **menghapus seluruh siswa, tagihan, dan pembayaran**, lalu mengisi 13 siswa, 42 tagihan, dan 18 pembayaran. Jangan jalankan di database produksi.
