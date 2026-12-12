import { asyncHandler } from '../../utils/asyncHandler.js';
import { pool } from '../../config/db.js';
import * as service from './presensi.service.js';
import { sendRekapBulananExcel } from './rekapBulanan.excel.js';

export const scan = asyncHandler(async (req, res) => {
  const data = await service.scan(req.body || {});
  res.json({ success: true, ...data });
});

export const hariIni = asyncHandler(async (req, res) => {
  const data = await service.presensiHariIni(req.user);
  res.json({ success: true, data });
});

export const rekapScan = asyncHandler(async (req, res) => {
  const data = await service.rekapScan(req.query, req.user);
  res.json({ success: true, data });
});

export const rekapMapel = asyncHandler(async (req, res) => {
  const data = await service.rekapMapel(req.query, req.user);
  res.json({ success: true, data });
});

export const rekapMapelSesi = asyncHandler(async (req, res) => {
  const data = await service.rekapMapelSesi(req.query, req.user);
  res.json({ success: true, data });
});

export const hapusRekapMapelSesi = asyncHandler(async (req, res) => {
  const data = await service.hapusRekapMapelSesi({ ...req.query, ...req.body }, req.user);
  res.json({
    success: true,
    data,
    message: `Presensi pertemuan dihapus (${data.dihapus} baris).`,
  });
});

export const rekapBulanan = asyncHandler(async (req, res) => {
  const data = await service.rekapBulanan(req.query, req.user);
  res.json({ success: true, data });
});

export const rekapBulananExcel = asyncHandler(async (req, res) => {
  const data = await service.rekapBulanan(req.query, req.user);
  const [rows] = await pool.query('SELECT name FROM school_settings WHERE id = 1');
  const kelas = req.query.kelas && req.query.kelas !== 'Semua' ? String(req.query.kelas) : 'Semua Kelas';
  await sendRekapBulananExcel(
    data,
    { schoolName: rows[0]?.name || 'ADIMAS Aplikasi Digital Madrasah', kelas },
    res,
  );
});

export const jam = asyncHandler(async (_req, res) => {
  const data = await service.ambilPengaturanJam();
  res.json({ success: true, data });
});

export const simpanJam = asyncHandler(async (req, res) => {
  const data = await service.simpanPengaturanJam(req.body);
  res.json({ success: true, data, message: 'Pengaturan jam berhasil disimpan.' });
});
