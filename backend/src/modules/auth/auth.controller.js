import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import * as authService from './auth.service.js';

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64).optional(),
  email: z.string().trim().min(1).max(64).optional(),
  password: z.string().min(1, 'Password wajib diisi.'),
}).refine((value) => value.username || value.email, {
  message: 'Username wajib diisi.',
  path: ['username'],
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Password saat ini wajib diisi.'),
    newPassword: z
      .string()
      .min(8, 'Password baru minimal 8 karakter.')
      .regex(/[A-Za-z]/, 'Password baru harus memuat huruf.')
      .regex(/\d/, 'Password baru harus memuat angka.'),
  })
  .strict();

export const login = [
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.json({ success: true, data: result });
  }),
];

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

export const changePassword = [
  validate(passwordSchema),
  asyncHandler(async (req, res) => {
    await authService.changePassword(req.user.id, req.body);
    res.json({
      success: true,
      message: 'Password berhasil diperbarui. Gunakan password baru pada login berikutnya.',
    });
  }),
];
