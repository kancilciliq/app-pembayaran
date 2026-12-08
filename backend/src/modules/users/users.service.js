import bcrypt from 'bcryptjs';
import { pool } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';

export const ROLES = ['admin', 'student', 'guru', 'wali_kelas'];

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

const KOLOM = `
  u.id, u.name, u.username, u.role, u.kelas, u.student_id, u.is_active, u.last_login_at, u.created_at,
  s.nisn AS student_nisn, s.class_name AS student_class, s.name AS student_name
`;

function parseId(id) {
  const num = Number(id);
  if (!Number.isInteger(num) || num <= 0) throw ApiError.badRequest('ID pengguna tidak valid.');
  return num;
}

function validateName(name) {
  const bersih = String(name ?? '').trim();
  if (!bersih || bersih.length > 120) throw ApiError.badRequest('Nama wajib diisi (maks. 120 karakter).');
  return bersih;
}

function validateUsername(username) {
  const bersih = String(username ?? '').trim().toLowerCase();
  if (!USERNAME_RE.test(bersih)) {
    throw ApiError.badRequest('Username 3-30 karakter: huruf kecil, angka, titik, strip, atau garis bawah.');
  }
  return bersih;
}

async function validateKelas(kelas) {
  const bersih = String(kelas ?? '').trim();
  if (!bersih || bersih.length > 20) throw ApiError.badRequest('Wali kelas wajib memilih kelas.');
  const [rows] = await pool.query('SELECT 1 FROM students WHERE class_name = ? LIMIT 1', [bersih]);
  if (!rows.length) throw ApiError.badRequest('Kelas tidak ditemukan pada data siswa.');
  return bersih;
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 100) {
    throw ApiError.badRequest('Password minimal 8 karakter (maks. 100 karakter).');
  }
  return password;
}

function validateRole(role) {
  if (!ROLES.includes(role)) throw ApiError.badRequest('Peran tidak valid.');
  return role;
}

function mapDup(err) {
  if (err.code === 'ER_DUP_ENTRY') {
    const pesan = String(err.message || '').includes('student')
      ? 'Siswa ini sudah memiliki akun pengguna.'
      : 'Username sudah dipakai.';
    throw ApiError.conflict(pesan);
  }
  throw err;
}

function mapRow(r) {
  return {
    id: r.id,
    name: r.name,
    username: r.username,
    role: r.role,
    kelas: r.kelas || null,
    studentId: r.student_id,
    studentNisn: r.student_nisn || null,
    studentClass: r.student_class || null,
    studentName: r.student_name || null,
    isActive: Number(r.is_active) === 1,
    lastLoginAt: r.last_login_at || null,
    createdAt: r.created_at || null,
  };
}

async function adminAktifLain(idKecuali) {
  const [r] = await pool.query(
    "SELECT COUNT(*) AS n FROM users WHERE role='admin' AND is_active=1 AND id <> ?",
    [idKecuali],
  );
  return Number(r[0].n);
}

async function ambilSiswa(studentIdRaw) {
  const studentId = Number(studentIdRaw);
  if (!Number.isInteger(studentId) || studentId <= 0) throw ApiError.badRequest('Siswa tidak valid.');
  const [siswa] = await pool.query('SELECT id, nisn FROM students WHERE id = ? LIMIT 1', [studentId]);
  if (!siswa.length) throw ApiError.notFound('Siswa tidak ditemukan.');
  return siswa[0];
}

/* ------------------------------- Baca ------------------------------- */

export async function daftar() {
  const [rows] = await pool.query(
    `SELECT ${KOLOM} FROM users u LEFT JOIN students s ON s.id = u.student_id
     ORDER BY FIELD(u.role,'admin','wali_kelas','guru','student'), u.name`,
  );
  return rows.map(mapRow);
}

export async function daftarKelas() {
  const [rows] = await pool.query('SELECT DISTINCT class_name FROM students ORDER BY class_name');
  return rows.map((r) => r.class_name);
}

export async function siswaTanpaAkun() {
  const [rows] = await pool.query(
    `SELECT s.id, s.nisn, s.name, s.class_name AS className
       FROM students s
       LEFT JOIN users u ON u.student_id = s.id
      WHERE u.id IS NULL
      ORDER BY s.name`,
  );
  return rows;
}

/* ------------------------------- Tulis ------------------------------- */

export async function tambah(input) {
  const name = validateName(input?.name);
  const password = validatePassword(input?.password);
  const role = validateRole(input?.role || 'student');

  let studentId = null;
  let username;
  let kelas = null;

  if (role === 'student') {
    const siswa = await ambilSiswa(input?.studentId ?? input?.student_id);
    studentId = siswa.id;
    username = validateUsername(siswa.nisn);
  } else {
    username = validateUsername(input?.username);
    if (role === 'wali_kelas') kelas = await validateKelas(input?.kelas);
  }

  const hash = await bcrypt.hash(password, 10);
  try {
    const [r] = await pool.query(
      'INSERT INTO users (name, username, password_hash, role, kelas, student_id, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)',
      [name, username, hash, role, kelas, studentId],
    );
    return { id: r.insertId, username };
  } catch (err) { mapDup(err); }
}

export async function ubah(idRaw, input, requesterId) {
  const id = parseId(idRaw);

  const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
  const t = rows[0];
  if (!t) throw ApiError.notFound('Pengguna tidak ditemukan.');

  const name = input?.name === undefined ? t.name : validateName(input.name);
  const role = input?.role === undefined ? t.role : validateRole(input.role);
  const isActive = input?.isActive === undefined ? Number(t.is_active) === 1 : Boolean(input.isActive);

  let studentId = null;
  let kelas = null;
  let username = t.username;

  if (role === 'student') {
    const siswa = await ambilSiswa(input?.studentId ?? input?.student_id ?? t.student_id);
    studentId = siswa.id;
    username = validateUsername(siswa.nisn);
  } else {
    if (input?.username !== undefined && input.username !== '') {
      username = validateUsername(input.username);
    }
    if (role === 'wali_kelas') {
      kelas = await validateKelas(input?.kelas ?? t.kelas);
    }
  }

  // Proteksi akun sendiri + admin aktif terakhir
  if (Number(requesterId) === id) {
    if (role !== t.role) throw ApiError.badRequest('Anda tidak dapat mengubah peran akun sendiri.');
    if (!isActive) throw ApiError.badRequest('Anda tidak dapat menonaktifkan akun sendiri.');
  }
  if (t.role === 'admin' && Number(t.is_active) === 1 && (role !== 'admin' || !isActive)) {
    if ((await adminAktifLain(id)) === 0) throw ApiError.badRequest('Harus tersisa minimal satu admin aktif.');
  }

  try {
    await pool.query(
      'UPDATE users SET name = ?, username = ?, role = ?, kelas = ?, student_id = ?, is_active = ? WHERE id = ?',
      [name, username, role, kelas, studentId, isActive ? 1 : 0, id],
    );
  } catch (err) { mapDup(err); }
  return { id, username };
}

export async function resetPassword(idRaw, password) {
  const id = parseId(idRaw);
  const pw = validatePassword(password);

  const [rows] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw ApiError.notFound('Pengguna tidak ditemukan.');

  const hash = await bcrypt.hash(pw, 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, id]);
  return { id };
}

export async function hapus(idRaw, requesterId) {
  const id = parseId(idRaw);
  if (Number(requesterId) === id) throw ApiError.badRequest('Anda tidak dapat menghapus akun sendiri.');

  const [rows] = await pool.query('SELECT role, is_active FROM users WHERE id = ?', [id]);
  const t = rows[0];
  if (!t) throw ApiError.notFound('Pengguna tidak ditemukan.');
  if (t.role === 'admin' && Number(t.is_active) === 1 && (await adminAktifLain(id)) === 0) {
    throw ApiError.badRequest('Harus tersisa minimal satu admin aktif.');
  }

  await pool.query('DELETE FROM users WHERE id = ?', [id]);
  return { id };
}
