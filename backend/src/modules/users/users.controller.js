import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './users.service.js';

export const daftar = asyncHandler(async (_req, res) => {
  const data = await service.daftar();
  res.json({ success: true, data });
});

export const kelas = asyncHandler(async (_req, res) => {
  const data = await service.daftarKelas();
  res.json({ success: true, data });
});

export const siswaTanpaAkun = asyncHandler(async (_req, res) => {
  const data = await service.siswaTanpaAkun();
  res.json({ success: true, data });
});

export const tambah = asyncHandler(async (req, res) => {
  const data = await service.tambah(req.body || {});
  res.status(201).json({ success: true, data, message: 'Pengguna berhasil ditambahkan.' });
});

export const ubah = asyncHandler(async (req, res) => {
  const data = await service.ubah(req.params.id, req.body || {}, req.user?.id);
  res.json({ success: true, data, message: 'Data pengguna diperbarui.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const data = await service.resetPassword(req.params.id, req.body?.password);
  res.json({ success: true, data, message: 'Password berhasil direset. Sampaikan password baru kepada pengguna.' });
});

export const hapus = asyncHandler(async (req, res) => {
  const data = await service.hapus(req.params.id, req.user?.id);
  res.json({ success: true, data, message: 'Pengguna dihapus.' });
});
