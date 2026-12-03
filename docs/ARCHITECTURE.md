# Arsitektur SIBAYAR

Dokumen ini menjelaskan bagaimana kode disusun, bagaimana request mengalir, dan keputusan desain utama. Cocok dibaca sebelum menambah fitur atau melakukan maintenance.

## Gambaran Sistem

```
┌──────────────────────────────────────────────────────────┐
│                        Browser                           │
│  React 18 + Vite + React Router + CSS murni              │
│  - AuthContext (token JWT di localStorage)               │
│  - SettingsContext (profil sekolah & periode)            │
│  - ToastContext (notifikasi)                             │
└───────────────────────────┬──────────────────────────────┘
                            │ fetch /api (JSON + Bearer token)
┌───────────────────────────▼──────────────────────────────┐
│                    Express REST API                      │
│  middleware: helmet, cors, json, morgan, auth, validate  │
│  modules: auth, students, bills, bill-types, payments,   │
│           dashboard, reports, settings                   │
│  service layer: SQL + aturan bisnis + transaksi          │
└───────────────────────────┬──────────────────────────────┘
                            │ mysql2/promise pool
┌───────────────────────────▼──────────────────────────────┐
│                        MySQL 8                           │
│  students, users, bill_types, bills, payments,           │
│  receipt_counters, school_settings                       │
└──────────────────────────────────────────────────────────┘
```

## Struktur Backend

```
backend/src/
├── app.js                 # middleware global + mount routes
├── server.js              # start, cek DB, graceful shutdown
├── config/
│   ├── env.js             # baca & validasi environment
│   └── db.js              # pool mysql2 + withTransaction()
├── middleware/
│   ├── auth.js            # authenticate, authorize, signToken
│   ├── validate.js        # validasi Zod + nullableDate
│   └── error.js           # 404 & error handler terpusat
├── modules/
│   ├── auth/              # login, me, ganti password
│   ├── students/          # CRUD, template/ekspor/impor Excel, bulk, reset password
│   ├── bills/             # generate, list, diskon, hapus, ekspor Excel
│   ├── bill-types/        # master jenis tagihan
│   ├── payments/          # catat pembayaran, kuitansi, edit, void
│   ├── dashboard/         # dashboard admin & portal siswa
│   ├── reports/           # rekap + ekspor Excel
│   └── settings/          # profil sekolah & periode
└── utils/
    ├── ApiError.js        # error dengan status HTTP
    ├── asyncHandler.js    # wrapper async route
    ├── excel.js           # workbook ExcelJS + unduh (sendWorkbook)
    ├── money.js           # pembulatan, status tagihan, map baris
    └── pagination.js      # page/limit/meta
```

Setiap modul mengikuti pola yang sama:

- `*.routes.js` — definisi endpoint dan hak akses.
- `*.controller.js` — validasi input (Zod) dan bentuk respons HTTP.
- `*.service.js` — query SQL dan aturan bisnis.

Controller tidak menulis SQL; service tidak menangani `req`/`res`. Pemisahan ini memudahkan pengujian dan menjaga route tetap tipis.

## Alur Request

Contoh `POST /api/payments`:

1. `helmet`, `cors`, `express.json`, `morgan` berjalan.
2. `authenticate` membaca header `Authorization`, memverifikasi JWT, lalu mengisi `req.user`.
3. `authorize('admin')` memastikan hanya bendahara.
4. `validate(createSchema)` memvalidasi `billId`, `amount`, `paidAt`, `note`.
5. Controller memanggil `createPayment`.
6. Service membuka transaksi:
   - `SELECT ... FOR UPDATE` mengunci tagihan.
   - Menghitung total pembayaran dan sisa.
   - Menolak jika melebihi sisa.
   - Mengambil nomor kuitansi berikutnya dari `receipt_counters` (juga dikunci).
   - Insert ke `payments`, update counter, commit.
7. Controller mengembalikan `201` + data pembayaran lengkap.
8. Error apa pun dilempar sebagai `ApiError` dan ditangani `errorHandler`.

## Autentikasi dan Otorisasi

- Login menghasilkan JWT berisi `sub` (user id), `role`, dan `studentId` bila ada.
- Token disimpan di `localStorage` dengan key `sibayar_token`.
- Setiap request menyertakan `Authorization: Bearer <token>`.
- `authenticate` memverifikasi signature dan masa berlaku, lalu memuat ulang user dari database agar akun nonaktif langsung ditolak.
- `authorize('admin')` / `authorize('student')` membatasi endpoint per peran.
- Endpoint siswa memakai `forceStudentId: req.user.studentId`, sehingga siswa tidak bisa membaca data siswa lain meskipun mengubah parameter.
- Respons `401` memicu event `sibayar:unauthorized`; `AuthContext` menghapus token dan mengarahkan ke login.

## Struktur Frontend

```
frontend/src/
├── main.jsx               # React root + provider
├── App.jsx                # routing & proteksi peran
├── api/client.js          # fetch wrapper, token, download
├── contexts/
│   ├── AuthContext.jsx    # user, login, logout, boot dari token
│   ├── SettingsContext.jsx# profil sekolah & periode
│   └── ToastContext.jsx   # notifikasi sukses/gagal
├── hooks/useApi.js        # fetch + loading/error + reload
├── components/            # Sidebar, Topbar, Modal, Receipt, dsb.
├── pages/                 # halaman admin & portal siswa
├── utils/                 # format rupiah/tanggal/terbilang/print
└── styles/index.css       # seluruh design system
```

### Routing

| Path | Peran | Halaman |
|---|---|---|
| `/login` | publik | Login. |
| `/admin` | admin | Dashboard. |
| `/admin/siswa` | admin | Data siswa. |
| `/admin/tagihan` | admin | Tagihan. |
| `/admin/pembayaran` | admin | Pembayaran. |
| `/admin/rekap` | admin | Rekap pembayaran. |
| `/admin/pengaturan` | admin | Pengaturan. |
| `/portal` | student | Dashboard siswa. |
| `/portal/tanggungan` | student | Tanggungan & riwayat. |
| `/` | — | Redirect sesuai peran. |
| `*` | — | Halaman 404. |

`ProtectedRoute` menunggu proses boot auth selesai, lalu mengarahkan user yang belum login ke `/login` dan user dengan peran salah ke halaman yang benar.

### State Management

Tidak memakai library state global. Yang dipakai:

- **Context** untuk data yang dipakai lintas halaman (auth, settings, toast).
- **`useApi`** untuk data per halaman, dengan `reload({ silent: true })` setelah mutasi.
- **State lokal** untuk form, filter, modal, dan pagination.

Pola ini cukup untuk skala aplikasi dan menghindari kompleksitas yang tidak perlu.

## Design System

- Warna: hijau tua `#0c2e1d`, krem `#f6f0e2`, emas `#c29a4b`, merah bata untuk tunggakan.
- Tipografi: **Fraunces** untuk heading, **Inter** untuk teks.
- Komponen: panel krem, tabel data, badge status, kartu statistik, modal, sidebar hijau, topbar sticky.
- Responsif: sidebar menjadi off-canvas di bawah 1040px; grid statistik dan form menyesuaikan di mobile.
- Cetak: `printArea('receipt')` dan `printArea('report')` menambahkan class ke `<body>` agar hanya area yang dipilih yang tercetak.

## Keputusan Desain

| Keputusan | Alasan |
|---|---|
| Status tagihan dihitung, bukan disimpan | Selalu konsisten dengan pembayaran; tidak perlu update manual. |
| Nomor kuitansi per tahun dengan counter | Sederhana, mudah dibaca, dan aman lewat transaksi + row lock. |
| Akun siswa otomatis | Bendahara tidak perlu membuat akun satu per satu; login berbasis NISN (password awal = NISN) mudah diingat. |
| Tagihan unik per periode + jenis | Mencegah tagihan ganda saat generate diulang. |
| Void, bukan hapus pembayaran | Menjaga jejak audit; status tagihan dihitung ulang dari pembayaran yang masih aktif. |
| Impor/ekspor pakai Excel | Format yang sudah dipakai bendahara; validasi dilakukan di server. |
| Pembayaran hanya tunai | Sesuai kebutuhan loket dan menghindari integrasi gateway pada versi awal. |
| Kuitansi via browser print | Tidak butuh library PDF/server printer; bisa dicetak ke printer biasa maupun PDF. |
| Satu akun per siswa | Model data sederhana; multi-anak dapat ditambahkan nanti dengan tabel relasi orang tua. |
| CSS murni | Ringan, tanpa build tambahan, dan mudah disesuaikan sekolah. |

## Menambah Fitur

### Endpoint baru

1. Buat `*.service.js` untuk query dan aturan bisnis.
2. Buat `*.controller.js` dengan skema Zod.
3. Daftarkan route di `*.routes.js` dan mount di `app.js` bila modul baru.
4. Tambahkan dokumentasi di `docs/API.md`.

### Halaman baru

1. Buat komponen di `frontend/src/pages/`.
2. Tambahkan route di `App.jsx` dan metadata di `AppLayout.jsx`.
3. Tambahkan menu di `Sidebar.jsx` bila perlu.
4. Gunakan `useApi`, `Modal`, `ConfirmDialog`, dan `useToast` yang sudah ada.

### Perubahan skema

1. Ubah `backend/src/db/schema.sql` untuk instalasi baru.
2. Untuk database yang sudah berjalan, buat skrip migrasi terpisah dan jalankan manual.
3. Perbarui `docs/DATABASE.md`.

## Pengujian

- **Smoke test API**: `cd backend && npm run smoke`. Menguji login admin & siswa (NISN), dashboard, CRUD siswa, template/ekspor/impor Excel, generate tagihan, diskon, pembayaran, edit/void, kuitansi, laporan, akses siswa, dan penolakan peran.
- **Build frontend**: `cd frontend && npm run build` memastikan tidak ada import/JSX yang rusak.
- **Uji manual**: login admin → buat siswa → buat tagihan → catat pembayaran → edit/void → cetak kuitansi → cek rekap → login siswa (NISN) → lihat tanggungan.

Smoke test membersihkan data uji (siswa uji) sebelum dan sesudah dijalankan, sehingga aman diulang dan tidak merusak data demo.

## Keterbatasan Arsitektur

- Belum ada layer cache; setiap halaman mengambil data langsung dari API.
- Belum ada rate limit global (hanya login).
- Belum ada job queue/notifikasi.
- Belum ada audit trail penuh (void pembayaran menyimpan pelaku, waktu, dan alasan).
- Skema belum memakai sistem migrasi berversi; perubahan produksi harus dilakukan hati-hati.
