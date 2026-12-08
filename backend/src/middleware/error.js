import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`));
}

export function errorHandler(error, _req, res, _next) {
  if (error.isApiError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.details ? { errors: error.details } : {}),
    });
  }

  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'Data yang sama sudah ada. Periksa NISN, username, atau tagihan periode ini.',
    });
  }

  if (error.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({
      success: false,
      message: 'Data masih dipakai oleh data lain sehingga tidak bisa dihapus.',
    });
  }

  if (!env.isProduction) {
    console.error(error);
  }

  return res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan pada server. Silakan coba lagi.',
    ...(env.isProduction ? {} : { detail: error.message }),
  });
}
