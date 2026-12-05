# Panduan Pengguna SIBAYAR

Panduan ini untuk **bendahara sekolah** dan **siswa/orang tua**. Semua tampilan menggunakan bahasa Indonesia.

## Masuk ke Aplikasi

1. Buka alamat SIBAYAR sekolah, misalnya `https://sibayar.sekolah.sch.id`.
2. Isi **Email atau NISN**. Bendahara memakai email; siswa/orang tua cukup mengetik NISN.
3. Isi **Password**.
4. Klik **Masuk**.

Jika lupa password:

- **Siswa/orang tua**: hubungi bendahara untuk reset password (default: sama dengan NISN).
- **Bendahara**: minta administrator sistem mereset password langsung di database.

Setelah login pertama, ganti password melalui **nama Anda di kanan atas → Ganti password**.

---

# Bagian A — Panduan Bendahara

## 1. Dashboard

Dashboard menampilkan:

- **Total pemasukan** — akumulasi pembayaran tunai yang tercatat.
- **Total tunggakan** — sisa tagihan seluruh siswa pada periode aktif.
- **Siswa terdaftar** — jumlah siswa dan berapa yang beasiswa.
- **Tagihan lunas** — persentase dan jumlah tagihan yang sudah selesai.
- **Pemasukan bulanan** — grafik pembayaran per bulan.
- **Tunggakan per kelas** — kelas dengan sisa tagihan terbesar.
- **Pembayaran terakhir** — transaksi terbaru.

Gunakan ini untuk melihat kondisi keuangan sekolah sekilas.

## 2. Mengelola Data Siswa

Buka menu **Data Siswa**.

### Menambah satu siswa

1. Klik **Input Siswa**.
2. Isi:
   - **NISN** — 10 digit angka, harus unik.
   - **Nama siswa** — nama lengkap.
   - **Kelas** — contoh `7A`.
   - **Nomor WA** — opsional, untuk pengingat.
   - **Status** — `Reguler` atau `Beasiswa`.
3. Klik **Simpan Siswa**.
4. Akan muncul **Akun Login Dibuat** berisi NISN (login) dan password awal.
5. Klik **Salin detail** lalu berikan kepada siswa/orang tua.

Akun otomatis:

- Login: **NISN** (10 digit angka).
- Password awal: **sama dengan NISN**.

### Mengubah data siswa

1. Klik ikon **pensil** pada baris siswa.
2. Ubah data yang perlu.
3. Klik **Simpan Perubahan**.

Jika NISN diubah, password akun ikut disamakan dengan NISN baru. Siswa yang sudah mengganti password sendiri tidak terpengaruh.

### Reset password siswa

1. Buka edit siswa.
2. Klik **Reset password**.
3. Konfirmasi.
4. Password kembali ke **sama dengan NISN**. Sampaikan password baru kepada siswa.

### Menghapus siswa

1. Klik ikon **tempat sampah**.
2. Baca peringatan, lalu konfirmasi.

Penghapusan **ditolak** jika siswa sudah memiliki pembayaran. Ini melindungi riwayat keuangan.

### Impor banyak siswa (Excel)

1. Klik **Template Excel → Unduh** untuk mendapatkan `template-siswa.xlsx`.
2. Buka di Excel/Google Sheets. Jangan ubah urutan kolom:

   | NISN | Nama Siswa | Kelas | Nomor WA | Status |
   |---|---|---|---|---|
   | 0071234580 | Contoh Siswa | 7A | 081234567890 | reguler |

3. Isi data mulai baris kedua, lalu **simpan sebagai `.xlsx`**.
4. Buka **Input Siswa → Pilih file Excel (.xlsx)** dan pilih file tersebut.
5. Sistem menampilkan **Riwayat impor**: jumlah dibuat, dilewati, dan pesan kesalahan per baris.

Aturan:

- Maksimal **500 siswa** sekali impor.
- NISN duplikat akan dilewati dan dilaporkan.
- Status hanya `reguler` atau `beasiswa`.
- Nomor WA boleh kosong.
- Validasi dilakukan di server; tidak ada pratinjau di layar, jadi periksa hasil pada **Riwayat impor**.

### Ekspor data siswa ke Excel

1. Gunakan kotak pencarian/filters bila perlu (kelas, status).
2. Klik **Ekspor Excel**.
3. File `.xlsx` sesuai filter yang sedang aktif akan terunduh.

### Mencari dan memfilter

- Kotak pencarian: nama atau NISN.
- Dropdown kelas: hanya kelas yang ada.
- Dropdown status: reguler/beasiswa.

## 3. Mengelola Tagihan

Buka menu **Tagihan**.

Empat kartu ringkasan di atas tabel — **Total Tagihan**, **Sudah Dibayar**, **Potongan**, dan **Sisa Tunggakan** — menjumlah **seluruh periode** (semua tahun ajaran dan semester), tidak hanya periode aktif, sehingga cocok dengan daftar tagihan di bawahnya yang juga menampilkan semua periode.

### Membuat tagihan

1. Klik kartu **Tambah Tagihan**.
2. Pilih target:
   - **Semua siswa**,
   - **Per kelas** lalu pilih **Kelas**, atau
   - **Per siswa** lalu pilih **Nama siswa**.
3. Pilih **jenis tagihan**.
4. Isi **tahun ajaran** dan **semester**.
5. Isi **nominal** (contoh `1.350.000`).
6. Isi **jatuh tempo** bila perlu.
7. Tambahkan catatan bila perlu.
8. Klik **Buat Tagihan**.

Hasilnya akan menampilkan berapa tagihan dibuat dan berapa dilewati. Tagihan dilewati jika kombinasi siswa + jenis + tahun ajaran + semester sudah ada.

### Melihat dan memfilter tagihan

Gunakan:

- Pencarian nama/NISN.
- Filter kelas.
- Filter jenis tagihan.
- Filter status: belum bayar, sebagian, lunas.

Kolom **Sisa** adalah nominal setelah dikurangi potongan dan pembayaran.

### Memberi potongan (keringanan)

1. Klik kartu **Potongan Biaya Tagihan**.
2. Pilih siswa. Daftar hanya berisi siswa berstatus **beasiswa**.
3. Daftar tagihan siswa akan muncul.
4. Isi nominal potongan pada tagihan yang diinginkan.
5. Perhatikan **Sisa** yang dihitung otomatis.
6. Klik **Simpan Potongan**.

Aturan:

- Potongan tidak boleh negatif.
- Potongan tidak boleh melebihi nominal tagihan.
- Potongan tidak boleh membuat total pembayaran melebihi tagihan.

### Cetak tagihan ke Excel

1. Klik kartu **Cetak Tagihan**.
2. File Excel berisi **No, NISN, Siswa, Kelas, Jumlah Tanggungan, Status** akan terunduh.
3. Buka di Excel untuk dicetak atau dikirim ke kepala sekolah.

**Jumlah Tanggungan** adalah total seluruh jenis tagihan siswa (semua periode) setelah dikurangi potongan.

### Menghapus tagihan

1. Klik ikon **tempat sampah**.
2. Konfirmasi.

Tagihan **tidak bisa dihapus** jika sudah ada pembayaran.

## 4. Mencatat Pembayaran

Buka menu **Pembayaran**.

1. Klik **Pembayaran Baru**.
2. Ketik **Nama siswa** (atau NISN) pada kolom pencarian, lalu pilih dari saran yang muncul.
3. Pilih **semester**.
4. Pilih **jenis tagihan**.
5. Ringkasan tagihan muncul: nominal, potongan, sudah dibayar, sisa.
6. Isi **jumlah bayar**. Bisa penuh atau sebagian.
7. Pilih **tanggal bayar** (tidak boleh melewati hari ini).
8. Tambahkan catatan bila perlu.
9. **Banyak jenis tagihan sekaligus?** Klik **Tambah pembayaran** — pembayaran masuk ke daftar, lalu pilih jenis tagihan berikutnya untuk siswa yang sama. Ulangi sesuai kebutuhan.
10. Klik **Simpan & Buat Kuitansi** (berubah menjadi **Simpan N Pembayaran** bila daftar terisi).

Setelah tersimpan:

- Nomor kuitansi dibuat otomatis, contoh `SB.2026.019`.
- Modal kuitansi muncul dengan status **LUNAS** atau **SEBAGIAN**.
- Bila ada lebih dari satu pembayaran, gunakan **Sebelumnya** / **Berikutnya** untuk menelusuri tiap kuitansi, lalu **Cetak Bukti** satu per satu.
- Klik **Selesai** untuk menutup.

### Mencetak ulang kuitansi

1. Buka menu **Pembayaran**.
2. Cari transaksi.
3. Klik ikon **printer** pada baris transaksi.
4. Klik **Cetak Bukti**.

### Pembayaran sebagian

Sistem mendukung cicilan. Setiap pembayaran punya kuitansi sendiri. Status tagihan berubah menjadi **Sebagian** sampai sisa menjadi nol, lalu **Lunas**.

### Kesalahan input: edit dan void pembayaran

Jika terjadi kesalahan pencatatan, koreksi langsung dari daftar pembayaran:

**Edit pembayaran** (memperbaiki nominal, tanggal, atau catatan):

1. Cari transaksi, klik ikon **pensil** pada barisnya.
2. Ubah **Jumlah bayar**, **Tanggal bayar**, dan **Catatan**.
3. Klik **Simpan Perubahan**.

**Void pembayaran** (membatalkan transaksi, misal uang diterima tidak sesuai):

1. Cari transaksi, klik ikon **batalkan** pada barisnya.
2. Isi **Alasan pembatalan** (wajib).
3. Klik **Batalkan Pembayaran**.

Catatan:

- Pembayaran yang sudah **Dibatalkan** tidak bisa diedit atau dibatalkan lagi.
- Baris yang dibatalkan tetap muncul di riwayat dengan status **Dibatalkan**, tetapi tidak dihitung dalam pemasukan.
- Status tagihan otomatis dihitung ulang berdasarkan pembayaran yang masih aktif.
- Void tidak menghapus data; ini menjaga jejak audit.

## 5. Rekap Pembayaran

Buka menu **Rekap**.

1. Pilih filter **bulan**, **kelas**, dan/atau **jenis tagihan**.
2. Ringkasan transaksi, total pemasukan, jumlah siswa, dan rata-rata muncul di atas.
3. Tabel menampilkan detail transaksi.
4. Klik **Unduh Excel** untuk ekspor rekap sesuai filter.
5. Klik **Cetak Rekap** untuk mencetak laporan dengan kop sekolah.

Rekap mengikuti filter. Jika bulan kosong, semua periode ditampilkan.

## 6. Pengaturan

Buka menu **Pengaturan**.

### Profil sekolah

Isi:

- Nama sekolah
- Alamat
- Telepon
- Prefix kuitansi (1–5 karakter)

Klik **Simpan Pengaturan**. Data ini dipakai pada kop kuitansi.

### Profil bendahara

Panel terpisah di halaman Pengaturan untuk mengubah:

- **Nama bendahara**
- **Nama kepala sekolah**

Klik **Simpan Profil Bendahara**. Nama ini dipakai pada kuitansi dan laporan.

### Periode aktif

Isi **tahun ajaran** dan **semester**. Dashboard dan portal siswa mengikuti periode ini; kartu ringkasan di halaman **Tagihan** dihitung dari semua periode.

### Jenis tagihan

- Tambah jenis baru: isi nama dan keterangan, klik **Tambah jenis**.
- Nonaktifkan: klik ikon **power**. Jenis nonaktif tidak muncul saat membuat tagihan baru, tetapi riwayat lama tetap ada.
- Hapus: klik ikon **tempat sampah**. Ditolak jika sudah dipakai tagihan.

## 7. Tips Operasional Harian

1. Buka Dashboard untuk melihat kondisi hari ini.
2. Catat pembayaran segera setelah uang diterima.
3. Cetak kuitansi dan serahkan ke pembayar.
4. Akhiri hari dengan mencocokkan total pemasukan hari itu.
5. Lakukan rekap bulanan dan simpan sebagai Excel.
6. Cadangkan database secara berkala.

---

# Bagian B — Panduan Siswa / Orang Tua

## 1. Masuk

Gunakan NISN dan password yang diberikan bendahara.

- **Email atau NISN**: isi NISN (10 digit angka).
- **Password awal**: sama dengan NISN.

Setelah masuk, ganti password melalui menu akun di kanan atas.

## 2. Dashboard

Halaman **Dashboard** menampilkan:

- **Sisa tanggungan** — total yang belum dibayar (akumulasi semua periode).
- **Total tagihan** akumulasi semua periode.
- **Sudah dibayar** dan persentasenya.
- **Tagihan lunas** dari total tagihan.
- **Status siswa** (reguler/beasiswa).
- **Progres pembayaran**.
- **Tagihan perlu diselesaikan**.
- **Pembayaran terakhir**.

Klik **Lihat tanggungan** untuk membuka daftar lengkap.

## 3. Tanggungan Saya

Halaman ini menampilkan:

- Ringkasan total tagihan, sudah dibayar, sisa, dan jumlah lunas (akumulasi **semua periode**).
- Tabel tagihan: jenis, semester, nominal, potongan, dibayar, sisa, jatuh tempo, status.
- Filter semester dan status.
- Riwayat pembayaran.

Klik ikon **mata** pada tagihan untuk melihat rincian dan pembayaran yang terkait.

## 4. Melihat dan Mencetak Kuitansi

1. Buka **Tanggungan Saya**.
2. Pada **Riwayat Pembayaran**, klik ikon **printer**.
3. Kuitansi muncul.
4. Klik **Cetak Kuitansi** untuk mencetak atau menyimpan sebagai PDF.

Kuitansi juga menampilkan baris **Catatan** bila bendahara mengisinya saat mencatat pembayaran.

## 5. Cara Membayar

Pembayaran dilakukan **tunai di loket sekolah**:

1. Datang ke bendahara.
2. Sebutkan nama dan NISN.
3. Bayar sesuai tagihan, boleh penuh atau sebagian.
4. Terima kuitansi cetak.
5. Setelah bendahara mencatat, status di portal akan berubah.

Tidak ada pembayaran online pada versi ini.

## 6. Pertanyaan Umum

**Mengapa status belum berubah setelah saya membayar?**
Pastikan bendahara sudah mencatat pembayaran. Portal hanya menampilkan data yang sudah dicatat.

**Apakah boleh mencicil?**
Boleh. Setiap pembayaran mendapat kuitansi dan sisa tagihan diperbarui.

**Mengapa potongan saya berbeda?**
Potongan ditentukan bendahara berdasarkan status beasiswa/keringanan.

**Bagaimana jika lupa password?**
Hubungi bendahara untuk reset ke password awal.

**Apakah orang tua bisa memantau lebih dari satu anak?**
Belum. Satu akun saat ini terhubung ke satu siswa.

---

# Lampiran — Format File Impor Siswa (Excel)

Header wajib (urutan bebas, nama kolom harus sama):

| NISN | Nama Siswa | Kelas | Nomor WA | Status |
|---|---|---|---|---|
| 0071234580 | Contoh Siswa | 7A | 081234567890 | reguler |
| 0071234581 | Siswa Beasiswa | 7B | 081200000001 | beasiswa |

Ketentuan:

- Format file: **`.xlsx`** (unduh template dari menu **Template Excel**).
- NISN: tepat 10 digit angka.
- Nama: minimal 2 karakter.
- Kelas: bebas, disarankan format angka + huruf (contoh `7A`, `10IPA1`).
- Nomor WA: opsional.
- Status: `reguler` atau `beasiswa`.

---

# Lampiran — Istilah

| Istilah | Arti |
|---|---|
| **Tagihan** | Kewajiban pembayaran siswa untuk jenis dan periode tertentu. |
| **Potongan** | Keringanan yang mengurangi nominal tagihan. |
| **Sisa** | Nominal tagihan dikurangi potongan dan pembayaran. |
| **Lunas** | Sisa sudah nol. |
| **Sebagian** | Sudah ada pembayaran tetapi sisa masih ada. |
| **Belum bayar** | Belum ada pembayaran sama sekali. |
| **Kuitansi** | Bukti pembayaran dengan nomor unik. |
| **Void** | Pembatalan pembayaran dengan alasan; transaksi tetap tersimpan namun tidak dihitung. |
| **Periode aktif** | Tahun ajaran + semester yang dipakai dashboard. |
