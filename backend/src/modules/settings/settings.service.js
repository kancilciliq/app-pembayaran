import { z } from 'zod';
import { pool } from '../../config/db.js';

export const settingsSchema = z.object({
  name: z.string().trim().min(2, 'Nama sekolah wajib diisi.').max(150),
  address: z.string().trim().max(255).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  treasurerName: z.string().trim().max(120).optional().default(''),
  headmasterName: z.string().trim().max(120).optional().default(''),
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, 'Tahun ajaran harus dalam format 2026/2027.'),
  semester: z.enum(['Ganjil', 'Genap']),
  receiptPrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,5}$/, 'Prefix kuitansi 2-5 huruf, contoh SB.'),
});

export function mapSettings(row) {
  return {
    name: row.name,
    address: row.address,
    phone: row.phone,
    treasurerName: row.treasurer_name,
    headmasterName: row.headmaster_name,
    academicYear: row.academic_year,
    semester: row.semester,
    receiptPrefix: row.receipt_prefix,
  };
}

export async function getSettings() {
  const [rows] = await pool.query('SELECT * FROM school_settings WHERE id = 1 LIMIT 1');
  if (!rows[0]) return null;
  return mapSettings(rows[0]);
}

export async function updateSettings(payload) {
  await pool.query(
    `INSERT INTO school_settings
       (id, name, address, phone, treasurer_name, headmaster_name,
        academic_year, semester, receipt_prefix)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name), address = VALUES(address), phone = VALUES(phone),
       treasurer_name = VALUES(treasurer_name),
       headmaster_name = VALUES(headmaster_name),
       academic_year = VALUES(academic_year), semester = VALUES(semester),
       receipt_prefix = VALUES(receipt_prefix)`,
    [
      payload.name,
      payload.address || '',
      payload.phone || '',
      payload.treasurerName || '',
      payload.headmasterName || '',
      payload.academicYear,
      payload.semester,
      payload.receiptPrefix,
    ],
  );
  return getSettings();
}
