# API SIBAYAR

Dokumen ini menjelaskan REST API yang dipakai frontend. Semua endpoint berada di bawah `/api`.

- **Base URL development**: `http://localhost:4000/api`
- **Format**: JSON (`Content-Type: application/json`)
- **Autentikasi**: `Authorization: Bearer <token>`
- **Token**: JWT dari `POST /auth/login`, berlaku 12 jam (dapat diubah lewat `JWT_EXPIRES_IN`).

## Format Respons

Respons sukses:

```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 },
  "message": "Pesan opsional."
}
```

Respons gagal:

```json
{
  "success": false,
  "message": "Penjelasan kesalahan.",
  "errors": [{ "path": "nisn", "message": "NISN harus 10 digit angka." }]
}
```

Kode status yang dipakai:

| Kode | Arti |
|---|---|
| 200 | Berhasil. |
| 201 | Data berhasil dibuat. |
| 400 | Validasi/permintaan tidak valid. |
| 401 | Belum login atau token tidak valid/kedaluwarsa. |
| 403 | Tidak punya hak akses. |
| 404 | Data tidak ditemukan. |
| 409 | Konflik data (duplikat, sudah dibayar, dsb.). |
| 429 | Terlalu banyak percobaan login. |
| 500 | Kesalahan server. |

## Autentikasi

### `POST /auth/login`

Login untuk admin maupun siswa. Dibatasi 20 percobaan / 15 menit / IP.

Field `email` menerima **email admin** atau **NISN siswa** (10 digit angka).

```json
{
  "email": "admin@sibayar.local",
  "password": "Admin123!"
}
```

Contoh login siswa:

```json
{
  "email": "0071234569",
  "password": "0071234569"
}
```

Respons:

```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOi...",
    "user": {
      "id": 1,
      "name": "Rani Puspita",
      "email": "admin@sibayar.local",
      "role": "admin",
      "studentId": null,
      "nisn": null,
      "className": null,
      "studentStatus": null
    }
  }
}
```

### `GET /auth/me`

Mengembalikan user yang sedang login. Memerlukan token.

### `PATCH /auth/password`

Mengubah password sendiri.

```json
{
  "currentPassword": "Admin123!",
  "newPassword": "PasswordBaru123!"
}
```

Aturan password: minimal 8 karakter, mengandung huruf dan angka (lihat validasi di `auth.controller.js`).

---

## Dashboard Admin

### `GET /dashboard`

Ringkasan untuk halaman utama bendahara.

```json
{
  "success": true,
  "data": {
    "stats": {
      "totalIncome": 13940000,
      "incomeTransactions": 18,
      "totalArrears": 24237500,
      "arrearsStudents": 13,
      "studentsTotal": 13,
      "scholarshipStudents": 3,
      "paidBills": 14,
      "totalBills": 42,
      "paidPercentage": 33
    },
    "monthlyIncome": [{ "month": "2026-07", "label": "Jul", "amount": 3600000 }],
    "classArrears": [{ "className": "7A", "amount": 9800000 }],
    "recentPayments": []
  }
}
```

---

## Siswa

Semua endpoint siswa hanya untuk **admin**.

### `GET /students`

Query:

| Parameter | Contoh | Keterangan |
|---|---|---|
| `search` | `citra` | Cari nama atau NISN. |
| `className` | `7A` | Filter kelas. |
| `status` | `beasiswa` | `reguler` atau `beasiswa`. |
| `page` | `1` | Halaman (default 1). |
| `limit` | `10` | Jumlah per halaman (default 10, maksimal 100). |

### `GET /students/classes`

Daftar kelas unik, dipakai untuk dropdown.

```json
{ "success": true, "data": ["7A", "7B", "8A"] }
```

### `GET /students/:id`

Detail satu siswa beserta ringkasan tagihan.

### `POST /students`

Membuat siswa **dan** akun login otomatis.

```json
{
  "nisn": "0071234580",
  "name": "Contoh Siswa",
  "className": "7A",
  "phone": "081234567890",
  "status": "reguler"
}
```

Respons berisi `student` dan `account`:

```json
{
  "success": true,
  "data": {
    "student": { "id": 14, "nisn": "0071234580", "name": "Contoh Siswa" },
    "account": {
      "email": "0071234580@siswa.sibayar.local",
      "initialPassword": "0071234580"
    }
  }
}
```

`initialPassword` sama dengan NISN. Siswa masuk memakai NISN sebagai identitas login.

### `PUT /students/:id`

Mengubah data siswa. Body sama dengan create. Jika NISN berubah, password akun ikut disamakan dengan NISN baru.

### `PATCH /students/:id/reset-password`

Mengembalikan password siswa ke NISN-nya.

```json
{
  "success": true,
  "data": { "initialPassword": "0071234580" }
}
```

### `DELETE /students/:id`

Menghapus siswa beserta akun dan tagihannya. **Ditolak** jika sudah ada pembayaran.

### `GET /students/template`

Mengunduh template impor Excel (`.xlsx`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`).
Kolom: `NISN`, `Nama Siswa`, `Kelas`, `Nomor WA`, `Status`.

### `GET /students/export`

Mengunduh seluruh data siswa ke Excel (`.xlsx`). Terima filter `search`, `className`, `status`, `page`, `limit` seperti `GET /students`.

### `POST /students/import`

Impor siswa dari file Excel. Terima body **mentah** file `.xlsx` (bukan JSON), `Content-Type: application/octet-stream`, maksimal 20 MB / 500 baris.

Respons:

```json
{
  "success": true,
  "data": {
    "created": [{ "nisn": "0071234581", "name": "Siswa Baru" }],
    "skipped": [{ "row": 3, "nisn": "0071234581", "reason": "NISN sudah terdaftar." }],
    "errors": [{ "row": 4, "nisn": "abc", "reason": "NISN harus 10 digit angka." }]
  }
}
```

### `POST /students/bulk`

Impor banyak siswa sekaligus (maksimal 500).

```json
{
  "students": [
    {
      "nisn": "0071234581",
      "name": "Siswa Baru",
      "className": "7A",
      "phone": "081200000000",
      "status": "reguler"
    }
  ]
}
```

Respons:

```json
{
  "success": true,
  "data": {
    "created": [{ "nisn": "0071234581", "name": "Siswa Baru" }],
    "skipped": [{ "nisn": "0071234581", "reason": "NISN sudah terdaftar." }]
  }
}
```

---

## Jenis Tagihan

- `GET /bill-types` — daftar jenis aktif. Tambahkan `?includeInactive=1` untuk semua.
- `POST /bill-types` — buat jenis (admin).
- `PUT /bill-types/:id` — ubah nama/keterangan/status aktif (admin).
- `DELETE /bill-types/:id` — hapus (admin). Ditolak jika sudah dipakai tagihan.

Body:

```json
{ "name": "Uang Kegiatan", "description": "Iuran kegiatan", "isActive": true }
```

---

## Tagihan

Semua endpoint tagihan hanya untuk **admin**.

### `GET /bills`

Query: `studentId`, `search`, `className`, `billTypeId`, `semester`, `academicYear`, `status`, `page`, `limit`.

`status` menerima `lunas`, `sebagian`, `belum_bayar`.

Contoh item:

```json
{
  "id": 1,
  "studentId": 1,
  "studentName": "Aisyah Nur Fadilah",
  "nisn": "0071234567",
  "className": "7A",
  "studentStatus": "reguler",
  "billTypeId": 1,
  "billType": "SPP",
  "academicYear": "2026/2027",
  "semester": "Ganjil",
  "periodLabel": "Ganjil 2026/2027",
  "amount": 1350000,
  "discount": 0,
  "paidAmount": 1350000,
  "remaining": 0,
  "dueDate": "2026-12-31",
  "notes": "",
  "status": "lunas"
}
```

### `GET /bills/summary`

Query opsional: `academicYear`, `semester`.

- Tanpa query: ringkasan mengakumulasi **semua periode** (seluruh tahun ajaran dan semester), `periodLabel` menjadi `"Semua periode"`.
- Dengan query salah satu atau keduanya: ringkasan difilter sesuai periode tersebut (yang tidak diisi diambil dari periode aktif).

```json
{
  "success": true,
  "data": {
    "academicYear": null,
    "semester": null,
    "periodLabel": "Semua periode",
    "billCount": 42,
    "totalAmount": 41040000,
    "totalDiscount": 2862500,
    "totalPaid": 13940000,
    "totalRemaining": 24237500,
    "paidBills": 14,
    "partialBills": 4
  }
}
```

### `GET /bills/export`

Mengunduh rekap tunggakan ke Excel (`.xlsx`). Query sama dengan `GET /bills`.
Kolom: **No, NISN, Siswa, Kelas, Jumlah Tanggungan, Status** — jumlah seluruh jenis tagihan pada periode aktif setelah potongan.

### `POST /bills/generate`

Membuat tagihan massal. Tagihan dengan kombinasi siswa + jenis + tahun ajaran + semester yang sama akan **dilewati**.

```json
{
  "scope": "student",
  "studentId": 4,
  "billTypeId": 1,
  "academicYear": "2026/2027",
  "semester": "Ganjil",
  "amount": 1350000,
  "dueDate": "2026-12-31",
  "notes": "SPP semester ganjil"
}
```

`scope`: `all`, `class`, atau `student` (sertakan `studentId`). Frontend menyediakan **Semua siswa** dan **Per siswa**.

Respons: `{ "created": 10, "skipped": 0 }`.

### `PATCH /bills/:id/discount`

```json
{ "discount": 675000 }
```

Potongan tidak boleh negatif dan tidak boleh melebihi nominal tagihan. Tidak boleh membuat total pembayaran melebihi sisa.

### `DELETE /bills/:id`

Ditolak jika tagihan sudah memiliki pembayaran.

---

## Pembayaran

### `GET /payments` (admin)

Query: `studentId`, `billId`, `month` (`YYYY-MM`), `className`, `billTypeId`, `semester`, `academicYear`, `search`, `page`, `limit`.

### `GET /payments/summary` (admin)

Query sama dengan daftar. Respons:

```json
{
  "success": true,
  "data": {
    "transactionCount": 18,
    "totalAmount": 13940000,
    "studentCount": 13,
    "averageAmount": 774444
  }
}
```

### `POST /payments` (admin)

Mencatat pembayaran tunai. Nomor kuitansi dibuat otomatis dan aman dari duplikasi.

```json
{
  "billId": 7,
  "amount": 100000,
  "paidAt": "2026-12-02",
  "note": "Dibayar oleh orang tua"
}
```

Aturan:

- `amount` > 0 dan tidak boleh melebihi sisa tagihan.
- `paidAt` tidak boleh melewati hari ini.
- Hanya metode `cash` (tunai).
- Respons berisi data pembayaran lengkap termasuk `receiptNumber`, `billRemaining`, dan `billStatus`.

Contoh respons:

```json
{
  "success": true,
  "message": "Pembayaran berhasil dicatat.",
  "data": {
    "id": 19,
    "receiptNumber": "SB.2026.019",
    "amount": 100000,
    "paidAt": "2026-12-02",
    "method": "cash",
    "cashierName": "Rani Puspita",
    "billId": 7,
    "billType": "Kegiatan",
    "studentName": "Bagas Pratama",
    "nisn": "0071234568",
    "className": "7A",
    "academicYear": "2026/2027",
    "semester": "Ganjil",
    "billAmount": 450000,
    "billDiscount": 0,
    "billPaidTotal": 325000,
    "billRemaining": 125000,
    "billStatus": "sebagian"
  }
}
```

### `PATCH /payments/:id` (admin)

Mengedit pembayaran yang belum dibatalkan.

```json
{ "amount": 400000, "paidAt": "2026-12-02", "note": "Koreksi nominal" }
```

Aturan sama dengan create: `amount` > 0 dan tidak melebihi sisa tagihan (dihitung ulang setelah mengabaikan pembayaran yang diedit), `paidAt` tidak boleh melewati hari ini. Ditolak (409) jika pembayaran sudah `isVoid`.

### `POST /payments/:id/void` (admin)

Membatalkan pembayaran. Data tetap tersimpan (`isVoid = true`, `voidedAt`, `voidedBy`, `voidReason`) sehingga jejak audit terjaga.

```json
{ "reason": "Uang diterima tidak sesuai" }
```

`reason` wajib diisi. Ditolak jika pembayaran sudah dibatalkan. Status tagihan dihitung ulang otomatis.

### `GET /payments/:id`

Detail kuitansi. Admin bisa melihat semua; siswa hanya kuitansi miliknya sendiri (403 jika bukan miliknya).

---

## Portal Siswa

Semua endpoint di bawah hanya untuk peran **student** dan otomatis dibatasi ke siswa yang login.

| Endpoint | Fungsi |
|---|---|
| `GET /me` | Profil user yang login. |
| `GET /me/dashboard` | Ringkasan dashboard siswa (statistik tagihan akumulasi semua periode). |
| `GET /me/profile` | Profil siswa lengkap. |
| `GET /me/bills` | Semua tagihan siswa + statistik. |
| `GET /me/payments` | Riwayat pembayaran siswa + ringkasan. |

Contoh `GET /me/dashboard`:

```json
{
  "success": true,
  "data": {
    "profile": {
      "id": 3,
      "name": "Citra Maharani",
      "nisn": "0071234569",
      "className": "7A",
      "status": "beasiswa"
    },
    "period": { "academicYear": "2026/2027", "semester": "Ganjil", "label": "Ganjil 2026/2027" },
    "stats": {
      "totalBills": 4,
      "totalAmount": 3792500,
      "totalPaid": 1455000,
      "remaining": 2337500,
      "paidBills": 2,
      "outstandingBills": 2
    },
    "bills": [],
    "recentPayments": []
  }
}
```

---

## Laporan

Hanya **admin**.

### `GET /reports/payments`

Query: `month` (`YYYY-MM`), `className`, `billTypeId`, `semester`, `academicYear`.

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 1,
        "paidAt": "2026-07-03",
        "receiptNumber": "SB.2026.001",
        "nisn": "0071234567",
        "studentName": "Aisyah Nur Fadilah",
        "className": "7A",
        "billType": "SPP",
        "semester": "Ganjil",
        "academicYear": "2026/2027",
        "amount": 1350000
      }
    ],
    "summary": {
      "transactionCount": 18,
      "totalAmount": 13940000,
      "studentCount": 13,
      "averageAmount": 774444
    }
  }
}
```

### `GET /reports/payments.xlsx`

Parameter sama. Mengembalikan file Excel (`.xlsx`) dengan `Content-Disposition: attachment`.

---

## Pengaturan

### `GET /settings`

Bisa diakses semua user yang login (dipakai untuk kop kuitansi dan nama sekolah).

```json
{
  "success": true,
  "data": {
    "name": "SMP Negeri 2 Harapan",
    "address": "Jl. Pendidikan No. 12, Kota Harapan",
    "phone": "(021) 555-0123",
    "treasurerName": "Rani Puspita",
    "headmasterName": "Drs. Bambang Sutrisno, M.Pd.",
    "academicYear": "2026/2027",
    "semester": "Ganjil",
    "receiptPrefix": "SB"
  }
}
```

### `PUT /settings` (admin)

Body sama dengan respons di atas. `receiptPrefix` 1–5 karakter huruf/angka.

---

## Kesehatan Sistem

### `GET /health`

Tidak memerlukan token.

```json
{ "success": true, "data": { "status": "ok", "database": "connected" } }
```

Mengembalikan `503` jika database tidak dapat dihubungi.
