import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized();
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw ApiError.unauthorized('Sesi Anda sudah berakhir. Silakan masuk kembali.');
  }

  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.username, u.role, u.kelas, u.student_id, u.is_active,
            s.nisn, s.class_name, s.status AS student_status
       FROM users u
       LEFT JOIN students s ON s.id = u.student_id
      WHERE u.id = ? LIMIT 1`,
    [payload.sub],
  );

  const user = rows[0];
  if (!user || !user.is_active) {
    throw ApiError.unauthorized('Akun tidak aktif atau tidak ditemukan.');
  }

  req.user = {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    kelas: user.kelas,
    studentId: user.student_id,
    nisn: user.nisn,
    className: user.kelas || user.class_name,
    studentStatus: user.student_status,
  };
  return next();
});

export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden());
  }
  return next();
};

export const signToken = (user) =>
  jwt.sign(
    { sub: user.id, role: user.role, studentId: user.student_id ?? null },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
