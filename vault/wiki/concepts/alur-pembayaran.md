---
title: Alur Pembayaran
type: concept
updated: 2026-12-11
tags: [keuangan, pembayaran]
sources:
  - backend/src/modules/bills/bills.service.js
  - backend/src/modules/payments/payments.service.js
  - backend/src/modules/reports/reports.service.js
  - frontend/src/pages/Bills.jsx
  - frontend/src/pages/Payments.jsx
summary: Dari jenis tagihan dan generate tagihan sampai pembayaran tunai, kuitansi, edit, void, dan rekap.
---

# Alur Pembayaran

Alur keuangan ADIMAS: tentukan jenis tagihan → buat tagihan per siswa/periode → catat pembayaran tunai → cetak kuitansi → rekap. Status tagihan tidak disimpan; selalu dihitung.

## 1. Jenis tagihan

Admin mengelola `bill_types` (misalnya SPP, gedung, seragam). Jenis yang sudah dipakai tagihan tidak bisa dihapus; nonaktifkan dengan `is_active = 0`.

Endpoint: `GET /api/bill-types` (semua user terautentikasi), `POST/PUT/DELETE` (admin).

## 2. Generate tagihan

`POST /api/bills/generate` membuat tagihan massal untuk periode aktif (`school_settings.academic_year`, `semester`):

- Cakupan `all`, satu `class`, atau satu `student`.
- Satu tagihan per kombinasi `(student_id, bill_type_id, academic_year, semester)`.
- Tagihan ganda ditolak oleh unique key.
- `amount` > 0, `discount` ≥ 0 dan ≤ `amount`.

Tidak ada endpoint untuk menambah tagihan satuan; satu-satunya cara membuat tagihan adalah `POST /api/bills/generate`. Penyesuaian dilakukan lewat diskon, bukan membuat baris baru.

## 3. Daftar dan status

`GET /api/bills` mendukung filter siswa, kelas, jenis, status, dan paginasi. Status dihitung dari `amount - discount - total pembayaran aktif`:

| Status | Syarat |
|---|---|
| `lunas` | Sisa ≤ 0. |
| `sebagian` | Ada pembayaran aktif, sisa > 0. |
| `belum bayar` | Belum ada pembayaran, belum lewat jatuh tempo. |
| `terlambat` | Belum lunas dan `due_date` sudah lewat. |

Pembayaran yang di-void tidak dihitung.

## 4. Pembayaran

`POST /api/payments` (admin):

1. Validasi tagihan dan sisa.
2. Dalam transaksi, kunci baris tagihan.
3. Buat nomor kuitansi dari `receipt_counters` per tahun + prefix `school_settings.receipt_prefix`.
4. Simpan `payments` (`method` saat ini hanya `cash`).
5. Kembalikan data untuk kuitansi.

```mermaid
sequenceDiagram
  participant K as Kasir
  participant A as API
  participant D as MySQL
  K->>A: POST /payments {billId, amount}
  A->>D: BEGIN + SELECT bill FOR UPDATE
  A->>D: INSERT receipt_counters + payments
  A->>D: COMMIT
  A-->>K: payment + receipt_number
```

## 5. Edit dan void

- `PATCH /api/payments/:id` mengubah jumlah/catatan dengan validasi ulang sisa tagihan.
- `POST /api/payments/:id/void` menandai `voided_at`, `voided_by`, `void_reason`. Data tidak dihapus agar jejak audit tetap ada.
- Pembayaran void tidak dihitung pada status tagihan dan rekap.

Tidak ada constraint database yang menjamin total pembayaran ≤ tagihan; aturan ini dijaga service dan transaksi.

## 6. Kuitansi

Komponen `frontend/src/components/Receipt.jsx` merender kuitansi yang bisa dicetak lewat dialog browser (`printArea`). Nomor kuitansi unik dari server.

Catatan: `Receipt.jsx` masih punya nama sekolah cadangan fiktif (contoh "SMP Negeri 2 Harapan") yang dipakai bila pengaturan belum dimuat.

## 7. Rekap dan ekspor

- `GET /api/reports/payments` — daftar pembayaran dengan filter tanggal/kelas/jenis.
- `GET /api/reports/payments.xlsx` — ekspor Excel.
- `GET /api/bills/export` — ekspor tagihan belum lunas.
- Dashboard admin (`GET /api/dashboard`) menghitung pemasukan periode, tunggakan, tren bulanan, dan pembayaran terbaru.

## Halaman terkait

- [[database-mysql]]
- [[frontend-react]]
- [[peta-kode]]
