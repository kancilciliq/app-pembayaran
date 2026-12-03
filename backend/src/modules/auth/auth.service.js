import bcrypt from 'bcryptjs';
import { pool } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';
import { signToken } from '../../middleware/auth.js';

export function toUserDto(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    studentId: row.student_id ?? null,
    nisn: row.nisn ?? null,
    className: row.class_name ?? null,
    studentStatus: row.student_status ?? null,
  };
}

export async function login({ email, password }) {
  const identifier = email.trim();
  const [rows] = await pool.query(
    `SELECT u.*, s.nisn, s.class_name, s.status AS student_status
       FROM users u
       LEFT JOIN students s ON s.id = u.student_id
      WHERE u.email = ? OR (u.role = 'student' AND s.nisn = ?)
      LIMIT 1`,
    [identifier.toLowerCase(), identifier],
  );

  const user = rows[0];
  const valid = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!user || !valid || !user.is_active) {
    throw ApiError.unauthorized('Email/NISN atau password salah.');
  }

  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

  return {
    token: signToken(user),
    user: toUserDto(user),
  };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const [rows] = await pool.query(
    'SELECT password_hash FROM users WHERE id = ? LIMIT 1',
    [userId],
  );
  const user = rows[0];
  if (!user) throw ApiError.notFound('Akun tidak ditemukan.');

  const valid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!valid) {
    throw ApiError.badRequest('Password saat ini tidak cocok.');
  }

  if (currentPassword === newPassword) {
    throw ApiError.badRequest('Password baru harus berbeda dari password lama.');
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, userId]);
}
