---
title: Konvensi Modul Backend
type: concept
updated: 2026-12-11
tags: [backend, konvensi]
sources:
  - backend/src/modules/auth/auth.routes.js
  - backend/src/modules/students/students.controller.js
  - backend/src/modules/payments/payments.service.js
  - backend/src/middleware/validate.js
  - backend/src/utils/ApiError.js
summary: Pola routes/controller/service, validasi Zod, transaksi, dan aturan menambah endpoint baru.
---

# Konvensi Modul Backend

Setiap modul di `backend/src/modules/<nama>/` mengikuti pola yang sama. Ikuti pola ini saat menambah endpoint.

## Tiga lapis

| File | Tanggung jawab | Boleh menyentuh |
|---|---|---|
| `<nama>.routes.js` | Daftar endpoint, `authenticate`, `authorize` | Express router |
| `<nama>.controller.js` | Validasi input, panggil service, bentuk respons | `req`, `res`, `next` |
| `<nama>.service.js` | SQL, aturan bisnis, transaksi | Pool database |

Aturan:

- Controller tidak menulis SQL.
- Service tidak menerima `req`/`res`.
- Service melempar `ApiError(status, message)` untuk error yang bisa ditampilkan.
- Semua error ditangani `errorHandler` di `backend/src/middleware/error.js`.

## Contoh kerangka

```js
// contoh.routes.js
router.get('/', authenticate, authorize('admin'), controller.list);

// contoh.controller.js
export async function list(req, res) {
  const data = await service.list(req.query);
  res.json({ data });
}

// contoh.service.js
export async function list({ limit = 20 }) {
  const [rows] = await pool.query('SELECT ... LIMIT ?', [limit]);
  return rows;
}
```

## Validasi

- Gunakan Zod dan middleware `validate` untuk body/query yang kompleks.
- Validasi ringan (misalnya `jam` 1–4) boleh ada di service bila bergantung pada data.
- Jangan mempercayai `studentId` dari klien; ambil dari `req.user`.

## Transaksi

Gunakan `withTransaction(work)` dari `backend/src/config/db.js` untuk operasi yang menyentuh lebih dari satu tabel atau memerlukan row lock, misalnya pembayaran dan void.

```js
await withTransaction(async (conn) => {
  const [[bill]] = await conn.query('SELECT ... FOR UPDATE', [id]);
  // ...
});
```

## Async error

Bungkus handler async dengan `asyncHandler` agar error diteruskan ke `next`.

## Respons

- Sukses daftar: `{ data, pagination? }`.
- Sukses objek: objek langsung atau `{ data }` sesuai modul yang sudah ada; jangan mencampur dalam satu modul.
- Error: `{ message, errors? }` dengan status yang sesuai.

## Menambah endpoint baru

1. Tambah fungsi service.
2. Tambah controller.
3. Daftarkan route dengan `authenticate` dan `authorize`.
4. Perbarui frontend `api/client.js` atau halaman terkait.
5. Perbarui [[peta-kode]] dan [[matriks-akses-peran]].
6. Tambah `log.md` dan jalankan `npm run wiki:done`.

## Risiko yang harus dijaga

- `mengajar` dan `presensi_mapel` tanpa foreign key; validasi manual wajib.
- Jangan menaruh token di log.
- Rate limit hanya ada di login; endpoint berat seperti ekspor dan rekap perlu pertimbangan tambahan.

## Halaman terkait

- [[backend-express]]
- [[database-mysql]]
- [[auth-jwt]]
