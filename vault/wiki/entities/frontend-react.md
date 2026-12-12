---
title: Frontend React
type: entity
updated: 2026-12-11
tags: [frontend, react]
sources:
  - frontend/src/App.jsx
  - frontend/src/components/Sidebar.jsx
  - frontend/src/api/client.js
  - frontend/src/styles/index.css
summary: Aplikasi React 18 + Vite ADIMAS: routing, state, sidebar, dan styling.
---

# Frontend React

Frontend adalah SPA React 18 dengan Vite 6 dan React Router 6. Tidak memakai Tailwind atau state library; CSS murni ada di `frontend/src/styles/index.css`.

## Routing

`frontend/src/App.jsx` membungkus grup route dengan `ProtectedRoute` dan `AppLayout`.

| Path | Halaman | Peran |
|---|---|---|
| `/login` | Login | publik |
| `/admin` | Dashboard admin | admin |
| `/admin/siswa` | Data siswa | admin |
| `/admin/tagihan` | Tagihan | admin |
| `/admin/pembayaran` | Pembayaran | admin |
| `/admin/rekap` | Rekap pembayaran | admin |
| `/admin/rekap-scan` | Rekap scan | admin |
| `/admin/rekap-mapel` | Rekap mapel + bulanan | admin |
| `/admin/cetak-kartu-qr` | Cetak kartu QR | admin |
| `/admin/mapel` | Kelola mapel | admin |
| `/admin/tugas-mengajar` | Tugas mengajar | admin |
| `/admin/pengguna` | Manajemen pengguna | admin |
| `/admin/pengaturan` | Pengaturan | admin |
| `/presensi/scan` | Scan presensi | wali_kelas |
| `/presensi/rekap-scan` | Rekap scan | wali_kelas |
| `/presensi/rekap-mapel` | Rekap mapel | wali_kelas |
| `/wali/data-siswa` | Data siswa kelas | wali_kelas |
| `/wali/mapel` | Mata pelajaran | wali_kelas |
| `/wali/mapel/:id` | Input presensi mapel | wali_kelas |
| `/guru/scan` | Scan presensi | guru |
| `/guru/mapel` | Mata pelajaran | guru |
| `/guru/mapel/:id` | Input presensi mapel | guru |
| `/portal` | Dashboard siswa | student |
| `/portal/tanggungan` | Tanggungan siswa | student |

`roleHome` di `frontend/src/utils/roles.js`: admin → `/admin`, wali_kelas → `/presensi/scan`, guru → `/guru/mapel`, lainnya → `/portal`.

## State dan API

- `AuthContext` menyimpan `user` dan token di `localStorage` dengan key `sibayar_token`.
- `SettingsContext` memuat profil sekolah sekali per user.
- `useApi` menangani fetch, loading, error, dan `reload`.
- `api/client.js` memakai `VITE_API_URL` atau `/api`, menambahkan `Authorization: Bearer`, dan memancarkan event `sibayar:unauthorized` saat 401.
- `api.download` dan `api.upload` dipakai untuk Excel dan impor siswa.

Detail auth: [[auth-jwt]].

## Sidebar

`frontend/src/components/Sidebar.jsx` merender menu berbeda per peran:

- **Admin**: Keuangan (dashboard, siswa, tagihan, pembayaran, rekap), Presensi (rekap scan, rekap mapel, cetak QR), Akademik (kelola mapel, tugas mengajar), Sistem (pengguna, pengaturan).
- **Wali kelas**: Data Siswa, Mata Pelajaran, Scan, Rekap Scan, Rekap Mapel.
- **Guru**: Scan Presensi, Mata Pelajaran.
- **Siswa**: Dashboard, Tanggungan.

Matriks lengkap: [[matriks-akses-peran]].

## Styling

- Palet: hijau tua, krem, emas. Font Fraunces (heading) dan Inter (teks).
- Sidebar hijau gelap dengan gradasi dan aksen emas. `.sidebar-nav` bisa digulir sendiri sehingga `.sidebar-footer` tidak terpotong di layar pendek.
- Tombol menu mobile memakai selector `.topbar .mobile-menu`; hanya tampil pada `@media (max-width: 1040px)`.
- Rekap bulanan memakai kelas `.col-h`, `.col-i`, `.col-s`, `.col-a`, `.col-total` (H hijau, I biru, S oranye, A merah, Total hitam tebal).
- Print: `body.printing-receipt` untuk kuitansi, `body.printing-cards` untuk kartu QR (A4, grid 2×4, QR ~30 mm).

## Risiko

- `AppLayout` `PAGE_META` memakai pencocokan awalan path; route baru tetap perlu entri agar judulnya tidak generik.
- `roleHome` untuk peran tak dikenal bisa memicu loop ke `/portal`.
- `Bills.jsx` dan `Payments.jsx` besar dan state-heavy.
- `CetakKartuQr` mengambil semua siswa berurutan di klien.
- `index.html` masih memakai `theme-color` biru yang tidak cocok dengan tema hijau.

## Halaman terkait

- [[backend-express]]
- [[qr-presensi]]
- [[peta-kode]]
