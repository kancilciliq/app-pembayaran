import { z } from 'zod';
import { pool } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';

export const billTypeSchema = z.object({
  name: z.string().trim().min(2, 'Nama jenis tagihan minimal 2 karakter.').max(80),
  description: z.string().trim().max(255).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

export async function listBillTypes({ includeInactive = false } = {}) {
  const [rows] = await pool.query(
    `SELECT id, name, description, is_active
       FROM bill_types
      ${includeInactive ? '' : 'WHERE is_active = 1'}
      ORDER BY name ASC`,
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    isActive: Boolean(row.is_active),
  }));
}

export async function createBillType(payload) {
  const [result] = await pool.query(
    'INSERT INTO bill_types (name, description, is_active) VALUES (?, ?, ?)',
    [payload.name, payload.description || '', payload.isActive ? 1 : 0],
  );
  return { id: result.insertId, ...payload };
}

export async function updateBillType(id, payload) {
  const [result] = await pool.query(
    'UPDATE bill_types SET name = ?, description = ?, is_active = ? WHERE id = ?',
    [payload.name, payload.description || '', payload.isActive ? 1 : 0, id],
  );
  if (result.affectedRows === 0) throw ApiError.notFound('Jenis tagihan tidak ditemukan.');
  return { id, ...payload };
}

export async function deleteBillType(id) {
  const [rows] = await pool.query(
    'SELECT COUNT(*) AS total FROM bills WHERE bill_type_id = ?',
    [id],
  );
  if (rows[0].total > 0) {
    throw ApiError.conflict(
      'Jenis tagihan sudah dipakai. Nonaktifkan saja agar riwayat tagihan tetap utuh.',
    );
  }
  const [result] = await pool.query('DELETE FROM bill_types WHERE id = ?', [id]);
  if (result.affectedRows === 0) throw ApiError.notFound('Jenis tagihan tidak ditemukan.');
}
