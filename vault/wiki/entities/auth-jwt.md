---
title: Autentikasi JWT
type: entity
updated: 2026-12-11
tags: [auth, keamanan]
sources:
  - backend/src/middleware/auth.js
  - backend/src/modules/auth/auth.service.js
  - frontend/src/contexts/AuthContext.jsx
  - frontend/src/api/client.js
summary: Cara login, isi token, pemuatan ulang user, dan perilaku logout di ADIMAS.
---

# Autentikasi JWT

ADIMAS memakai JWT berumur pendek dan bcrypt untuk password. Tidak ada sesi di server dan tidak ada pencabutan token.

## Login

`POST /api/auth/login` menerima `{ username, password }`. `username` boleh berisi:

- `users.username`
- NISN siswa (dicocokkan ke `students.nisn`)
- `users.email` lama

Syarat berhasil: user ditemukan, `is_active = 1`, dan password cocok dengan `password_hash`. Setelah itu `last_login_at` diperbarui.

Rate limit login: 20 percobaan per 15 menit.

## Isi token

`signToken(user)` di `backend/src/middleware/auth.js`:

```js
{ sub: user.id, role: user.role, studentId: user.student_id ?? null }
```

Masa berlaku `JWT_EXPIRES_IN`, default `12h`.

## Middleware `authenticate`

Setiap request dengan `Authorization: Bearer <token>`:

1. `jwt.verify` dengan `JWT_SECRET`. Gagal → 401.
2. Muat ulang user dari database (`users` LEFT JOIN `students`).
3. Tolak bila user tidak ada atau `is_active = 0`.
4. Isi `req.user`:

```js
{ id, name, username, role, kelas, studentId, nisn, className, studentStatus }
```

Karena user dimuat ulang setiap request, menonaktifkan akun langsung berlaku tanpa menunggu token kedaluwarsa.

## Otorisasi

`authorize(...roles)` menolak dengan 403 bila `req.user.role` tidak termasuk. Peran valid: `admin`, `guru`, `wali_kelas`, `student`.

Beberapa aturan tidak cukup dengan peran dan dicek di service:

- Siswa hanya boleh `GET /api/payments/:id` untuk pembayaran miliknya.
- Wali kelas dipaksa memakai `req.user.kelas` pada rekap dan data siswa kelas.

Matriks lengkap: [[matriks-akses-peran]].

## Ganti password

`PATCH /api/auth/password` memerlukan password lama, password baru minimal 8 karakter dengan huruf dan angka, dan harus berbeda dari yang lama.

## Sisi frontend

- Token disimpan di `localStorage` dengan key `sibayar_token`, bersama objek `user`.
- `api/client.js` menambahkan header Bearer dan memancarkan event `sibayar:unauthorized` saat menerima 401.
- `AuthContext` mendengarkan event itu, menghapus token, dan mengarahkan ke `/login`.
- Logout hanya menghapus data lokal; tidak ada panggilan server.
- Saat aplikasi dibuka, `AuthContext` memanggil `GET /api/auth/me` bila token ada.

## Risiko

- Token di `localStorage` rentan bila ada XSS.
- Tidak ada refresh token atau pencabutan token; token tetap valid sampai kedaluwarsa meski user logout.
- `JWT_SECRET` lemah membuat token bisa dipalsukan. Wajib acak dan panjang di produksi.

## Halaman terkait

- [[peran-pengguna]]
- [[backend-express]]
- [[troubleshooting]]
