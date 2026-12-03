import { z } from 'zod';
import { ApiError } from '../utils/ApiError.js';

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(ApiError.badRequest('Data yang dikirim belum valid.', details));
  }
  if (source === 'query') {
    Object.assign(req.query, result.data);
  } else {
    req[source] = result.data;
  }
  return next();
};

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID tidak valid.'),
});

export const emptyStringToNull = (value) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

export const nullableDate = z
  .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'), z.literal(''), z.null()])
  .optional()
  .transform((value) => (value === '' || value === null ? null : value));
