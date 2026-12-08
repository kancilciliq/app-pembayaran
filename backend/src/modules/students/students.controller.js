import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  addInstructions,
  addSheet,
  createWorkbook,
  pick,
  readSheetRows,
  sendWorkbook,
} from '../../utils/excel.js';
import * as service from './students.service.js';

const studentSchema = z.object({
  nisn: z.string().trim().regex(/^\d{10}$/, 'NISN harus 10 digit angka.'),
  name: z.string().trim().min(2, 'Nama siswa minimal 2 karakter.').max(120),
  className: z.string().trim().min(1, 'Kelas wajib diisi.').max(20),
  phone: z
    .string()
    .trim()
    .max(25)
    .regex(/^[0-9+()\-\s]*$/, 'Nomor WA hanya boleh berisi angka dan tanda + - ( ).')
    .optional()
    .default(''),
  status: z.enum(['reguler', 'beasiswa']).default('reguler'),
});

const promoteSchema = z.object({
  fromClass: z.string().trim().min(1, 'Kelas asal wajib dipilih.').max(20),
  toClass: z.string().trim().min(1, 'Kelas tujuan wajib diisi.').max(20),
});

const bulkSchema = z.object({
  students: z.array(studentSchema).min(1, 'Tidak ada data siswa.').max(500),
});

const HEADER_ALIASES = {
  nisn: ['nisn'],
  name: ['namasiswa', 'nama', 'namalengkap'],
  className: ['kelas', 'class', 'classname'],
  phone: ['nomorwa', 'nowa', 'nohp', 'phone', 'telepon', 'whatsapp'],
  status: ['status'],
};

const STUDENT_COLUMNS = [
  { header: 'NISN', key: 'nisn', width: 16, numFmt: '@' },
  { header: 'Nama Siswa', key: 'name', width: 30 },
  { header: 'Kelas', key: 'className', width: 12 },
  { header: 'Nomor WA', key: 'phone', width: 20, numFmt: '@' },
  { header: 'Status', key: 'status', width: 14 },
];

export const list = asyncHandler(async (req, res) => {
  const result = await service.listStudents(req.query);
  res.json({ success: true, ...result });
});

export const classes = asyncHandler(async (_req, res) => {
  const items = await service.listClasses();
  res.json({ success: true, data: items });
});

export const myClass = asyncHandler(async (req, res) => {
  const items = await service.listMyClass(req.user);
  res.json({ success: true, data: items });
});

export const detail = asyncHandler(async (req, res) => {
  const student = await service.getStudent(Number(req.params.id));
  res.json({ success: true, data: student });
});

export const create = [
  validate(studentSchema),
  asyncHandler(async (req, res) => {
    const result = await service.createStudent(req.body);
    res.status(201).json({ success: true, data: result });
  }),
];

export const update = [
  validate(studentSchema),
  asyncHandler(async (req, res) => {
    const student = await service.updateStudent(Number(req.params.id), req.body);
    res.json({ success: true, data: student, message: 'Data siswa diperbarui.' });
  }),
];

export const remove = asyncHandler(async (req, res) => {
  await service.deleteStudent(Number(req.params.id));
  res.json({ success: true, message: 'Data siswa dihapus.' });
});

export const bulk = [
  validate(bulkSchema),
  asyncHandler(async (req, res) => {
    const result = await service.bulkCreateStudents(req.body.students);
    res.status(201).json({
      success: true,
      data: result,
      message: `${result.created.length} siswa ditambahkan, ${result.skipped.length} dilewati.`,
    });
  }),
];

export const promote = [
  validate(promoteSchema),
  asyncHandler(async (req, res) => {
    const data = await service.promoteStudents(req.body.fromClass, req.body.toClass);
    res.json({
      success: true,
      data,
      message: `${data.updated} siswa naik kelas dari ${data.fromClass} ke ${data.toClass}.`,
    });
  }),
];

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await service.resetStudentPassword(Number(req.params.id));
  res.json({
    success: true,
    data: result,
    message: 'Password siswa direset menjadi NISN.',
  });
});

export const template = asyncHandler(async (_req, res) => {
  const workbook = createWorkbook();
  addSheet(workbook, { name: 'Siswa', columns: STUDENT_COLUMNS, rows: [], headerFill: null });
  addInstructions(workbook, [
    'PETUNJUK IMPOR SISWA',
    '1. Isi data mulai baris kedua pada lembar "Siswa". Jangan mengubah baris judul.',
    '2. Jangan mengubah nama kolom: NISN, Nama Siswa, Kelas, Nomor WA, Status.',
    '3. NISN wajib 10 digit angka dan harus unik.',
    '4. Status hanya boleh "reguler" atau "beasiswa".',
    '5. Nomor WA opsional. Awali dengan 0 agar nomor tersimpan lengkap.',
    '6. Maksimal 500 siswa sekali impor. Baris dengan NISN yang sudah terdaftar akan dilewati.',
    '7. Akun login siswa otomatis dibuat: username NISN dan password awal NISN.',
    '',
    'Contoh baris:',
    '0071234580 | Contoh Siswa | 7A | 081234567890 | reguler',
  ]);
  await sendWorkbook(workbook, res, 'template-siswa.xlsx');
});

export const exportExcel = asyncHandler(async (req, res) => {
  const students = await service.listAllStudents(req.query);
  const workbook = createWorkbook();
  addSheet(workbook, {
    name: 'Data Siswa',
    columns: STUDENT_COLUMNS,
    rows: students.map((student) => ({
      nisn: student.nisn,
      name: student.name,
      className: student.className,
      phone: student.phone,
      status: student.status,
    })),
    emptyMessage: 'Belum ada data siswa.',
  });
  const stamp = new Date().toISOString().slice(0, 10);
  await sendWorkbook(workbook, res, `data-siswa-${stamp}.xlsx`);
});

function rowToStudent(values) {
  const statusText = pick(values, HEADER_ALIASES.status).toLowerCase();
  return {
    nisn: pick(values, HEADER_ALIASES.nisn),
    name: pick(values, HEADER_ALIASES.name),
    className: pick(values, HEADER_ALIASES.className),
    phone: pick(values, HEADER_ALIASES.phone),
    status: ['beasiswa', 'scholarship', 'keringanan'].includes(statusText)
      ? 'beasiswa'
      : 'reguler',
  };
}

export const importExcel = asyncHandler(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw ApiError.badRequest('File Excel wajib diunggah.');
  }

  let parsed;
  try {
    parsed = await readSheetRows(req.body);
  } catch {
    throw ApiError.badRequest('File tidak bisa dibaca. Gunakan template Excel (.xlsx) ADIMAS.');
  }

  const requiredHeaders = ['nisn', 'name', 'className'];
  const missingHeaders = requiredHeaders.filter(
    (key) => !HEADER_ALIASES[key].some((alias) => parsed.headers.includes(alias)),
  );
  if (missingHeaders.length > 0) {
    throw ApiError.badRequest(
      'Kolom wajib tidak ditemukan. Gunakan judul: NISN, Nama Siswa, Kelas, Nomor WA, Status.',
    );
  }

  const students = [];
  const errors = [];
  for (const row of parsed.rows) {
    const parsedRow = studentSchema.safeParse(rowToStudent(row.values));
    if (!parsedRow.success) {
      errors.push(
        `Baris ${row.rowNumber}: ${parsedRow.error.issues[0]?.message || 'data tidak valid.'}`,
      );
      continue;
    }
    students.push(parsedRow.data);
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: `File memiliki ${errors.length} baris yang perlu diperbaiki.`,
      errors,
    });
  }

  if (students.length === 0) {
    throw ApiError.badRequest('File tidak berisi data siswa. Isi data mulai baris kedua.');
  }

  const result = await service.bulkCreateStudents(students);
  return res.status(201).json({
    success: true,
    data: result,
    message: `${result.created.length} siswa ditambahkan, ${result.skipped.length} dilewati.`,
  });
});
