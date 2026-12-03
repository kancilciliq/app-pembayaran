import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate, nullableDate } from '../../middleware/validate.js';
import { addSheet, createWorkbook, sendWorkbook } from '../../utils/excel.js';
import * as service from './bills.service.js';

const generateSchema = z.object({
  scope: z.enum(['all', 'class', 'student']).default('all'),
  className: z.string().trim().max(20).optional(),
  studentId: z.coerce.number().int().positive().optional(),
  billTypeId: z.coerce.number().int().positive('Jenis tagihan wajib dipilih.'),
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, 'Tahun ajaran harus dalam format 2026/2027.'),
  semester: z.enum(['Ganjil', 'Genap']),
  amount: z.coerce.number().positive('Nominal harus lebih dari 0.').max(999999999999),
  dueDate: nullableDate,
  notes: z.string().trim().max(255).optional().default(''),
});

const discountSchema = z.object({
  discount: z.coerce
    .number()
    .min(0, 'Potongan tidak boleh negatif.')
    .max(999999999999, 'Potongan terlalu besar.'),
});

export const list = asyncHandler(async (req, res) => {
  const result = await service.listBills(req.query);
  res.json({ success: true, ...result });
});

export const summary = asyncHandler(async (req, res) => {
  const data = await service.getBillSummary(req.query);
  res.json({ success: true, data });
});

export const detail = asyncHandler(async (req, res) => {
  const data = await service.getBill(Number(req.params.id));
  res.json({ success: true, data });
});

export const generate = [
  validate(generateSchema),
  asyncHandler(async (req, res) => {
    const data = await service.generateBills(req.body, req.user.id);
    res.status(201).json({
      success: true,
      data,
      message: `${data.created} tagihan dibuat, ${data.skipped} dilewati karena sudah ada.`,
    });
  }),
];

export const updateDiscount = [
  validate(discountSchema),
  asyncHandler(async (req, res) => {
    const data = await service.updateBillDiscount(
      Number(req.params.id),
      req.body.discount,
    );
    res.json({ success: true, data, message: 'Potongan tagihan disimpan.' });
  }),
];

export const remove = asyncHandler(async (req, res) => {
  await service.deleteBill(Number(req.params.id));
  res.json({ success: true, message: 'Tagihan dihapus.' });
});

export const exportExcel = asyncHandler(async (req, res) => {
  const items = await service.getStudentOutstanding(req.query);
  const workbook = createWorkbook();
  addSheet(workbook, {
    name: 'Tagihan Siswa',
    columns: [
      { header: 'No', key: 'no', width: 6 },
      { header: 'NISN', key: 'nisn', width: 16, numFmt: '@' },
      { header: 'Siswa', key: 'studentName', width: 30 },
      { header: 'Kelas', key: 'className', width: 12 },
      { header: 'Jumlah Tanggungan', key: 'totalRemaining', width: 20, numFmt: '#,##0' },
      { header: 'Status', key: 'status', width: 16 },
    ],
    rows: items.map((item, index) => ({ no: index + 1, ...item })),
    emptyMessage: 'Belum ada tagihan siswa.',
  });
  const stamp = new Date().toISOString().slice(0, 10);
  await sendWorkbook(workbook, res, `tagihan-siswa-${stamp}.xlsx`);
});
