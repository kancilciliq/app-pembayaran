import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import * as service from './payments.service.js';

const createSchema = z.object({
  billId: z.coerce.number().int().positive('Tagihan wajib dipilih.'),
  amount: z.coerce.number().positive('Jumlah bayar harus lebih dari 0.'),
  paidAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal bayar harus dalam format YYYY-MM-DD.')
    .refine((value) => value <= new Date().toISOString().slice(0, 10), {
      message: 'Tanggal bayar tidak boleh melewati hari ini.',
    }),
  note: z.string().trim().max(255).optional().default(''),
});

const updateSchema = z.object({
  amount: z.coerce.number().positive('Jumlah bayar harus lebih dari 0.'),
  paidAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal bayar harus dalam format YYYY-MM-DD.')
    .refine((value) => value <= new Date().toISOString().slice(0, 10), {
      message: 'Tanggal bayar tidak boleh melewati hari ini.',
    }),
  note: z.string().trim().max(255).optional().default(''),
});

const voidSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Alasan pembatalan minimal 3 karakter.')
    .max(255, 'Alasan pembatalan terlalu panjang.'),
});

export const list = asyncHandler(async (req, res) => {
  const result = await service.listPayments(req.query);
  res.json({ success: true, ...result });
});

export const summary = asyncHandler(async (req, res) => {
  const data = await service.paymentSummary(req.query);
  res.json({ success: true, data });
});

export const detail = asyncHandler(async (req, res) => {
  const data = await service.getPayment(Number(req.params.id), req.user);
  res.json({ success: true, data });
});

export const create = [
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const data = await service.createPayment(req.body, req.user);
    res.status(201).json({
      success: true,
      data,
      message: 'Pembayaran berhasil dicatat.',
    });
  }),
];

export const update = [
  validate(updateSchema),
  asyncHandler(async (req, res) => {
    const data = await service.updatePayment(Number(req.params.id), req.body);
    res.json({ success: true, data, message: 'Pembayaran berhasil diperbarui.' });
  }),
];

export const voidPayment = [
  validate(voidSchema),
  asyncHandler(async (req, res) => {
    const data = await service.voidPayment(
      Number(req.params.id),
      req.body.reason,
      req.user,
    );
    res.json({ success: true, data, message: 'Pembayaran dibatalkan.' });
  }),
];
