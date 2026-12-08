import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './mapel.service.js';

export const daftar = asyncHandler(async (_req, res) => {
  const data = await service.daftarMapel();
  res.json({ success: true, data });
});

export const daftarAktif = asyncHandler(async (_req, res) => {
  const data = await service.daftarMapelAktif();
  res.json({ success: true, data });
});

export const tambah = asyncHandler(async (req, res) => {
  const data = await service.tambahMapel(req.body?.nama);
  res.status(201).json({ success: true, data, message: 'Mata pelajaran ditambahkan.' });
});

export const ubah = asyncHandler(async (req, res) => {
  const data = await service.ubahMapel(req.params.id, req.body || {});
  res.json({ success: true, data, message: 'Mata pelajaran diperbarui.' });
});

export const hapus = asyncHandler(async (req, res) => {
  const data = await service.hapusMapel(req.params.id);
  res.json({ success: true, data, message: 'Mata pelajaran dihapus.' });
});

/* ------------------------- Penugasan mengajar ------------------------- */

export const daftarPenugasan = asyncHandler(async (_req, res) => {
  const data = await service.daftarPenugasan();
  res.json({ success: true, data });
});

export const tambahPenugasan = asyncHandler(async (req, res) => {
  const data = await service.tambahPenugasan(req.body || {});
  res.status(201).json({ success: true, data, message: 'Penugasan ditambahkan.' });
});

export const hapusPenugasan = asyncHandler(async (req, res) => {
  const data = await service.hapusPenugasan(req.params.id);
  res.json({ success: true, data, message: 'Penugasan dihapus (riwayat presensi tetap tersimpan).' });
});

/* ------------------------- Guru: input presensi mapel ------------------------- */

export const saya = asyncHandler(async (req, res) => {
  const data = await service.sayaMengajar(req.user);
  res.json({ success: true, data });
});

export const sesi = asyncHandler(async (req, res) => {
  const data = await service.sesiMapel(req.user, req.params.id, req.query);
  res.json({ success: true, data });
});

export const simpanSesi = asyncHandler(async (req, res) => {
  const data = await service.simpanSesiMapel(req.user, req.params.id, req.body || {});
  res.json({
    success: true,
    data,
    message: `Presensi jam ke-${data.jam.join(', ')} tersimpan untuk ${data.jumlah} siswa.`,
  });
});
