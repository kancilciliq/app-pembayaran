import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './wa.service.js';

export const daftar = asyncHandler(async (_req, res) => {
  const data = await service.daftar();
  res.json({ success: true, data });
});

export const tambah = asyncHandler(async (req, res) => {
  const data = await service.tambah(req.body || {});
  res.status(201).json({ success: true, data, message: 'Nomor pengirim WhatsApp ditambahkan.' });
});

export const ubah = asyncHandler(async (req, res) => {
  const data = await service.ubah(req.params.kode, req.body || {});
  res.json({ success: true, data, message: 'Nomor pengirim WhatsApp diperbarui.' });
});

export const hapus = asyncHandler(async (req, res) => {
  const data = await service.hapus(req.params.kode);
  res.json({ success: true, data, message: 'Nomor pengirim WhatsApp dihapus.' });
});

export const status = asyncHandler(async (_req, res) => {
  const data = await service.status();
  res.json({ success: true, data });
});
