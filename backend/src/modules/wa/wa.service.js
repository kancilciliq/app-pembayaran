import { pool } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';
import { muatPengirim, statusAntreanWA } from '../presensi/wa.service.js';

const KODE_RE = /^[a-z0-9._-]{2,30}$/;

function bersih(value) {
  return String(value ?? '').trim();
}

function validKode(value) {
  const kode = bersih(value).toLowerCase();
  if (!KODE_RE.test(kode)) {
    throw ApiError.badRequest('Kode 2-30 karakter: huruf kecil, angka, titik, strip, atau garis bawah.');
  }
  return kode;
}

async function validKelas(value) {
  const kelas = bersih(value);
  if (!kelas || kelas.length > 20) throw ApiError.badRequest('Kelas wajib diisi.');
  const [rows] = await pool.query('SELECT 1 FROM students WHERE class_name = ? LIMIT 1', [kelas]);
  if (!rows.length) throw ApiError.badRequest('Kelas tidak ditemukan pada data siswa.');
  return kelas;
}

function mapRow(r, withToken = false) {
  return {
    kode: r.kode,
    nama: r.nama,
    kelas: r.kelas,
    aktif: Number(r.aktif) === 1,
    hasToken: Boolean(r.token),
    ...(withToken ? { token: r.token } : {}),
  };
}

export async function daftar() {
  const [rows] = await pool.query('SELECT kode, nama, kelas, aktif, token FROM wa_pengirim ORDER BY kelas, kode');
  return rows.map((r) => mapRow(r));
}

export async function tambah(input) {
  const kode = validKode(input?.kode);
  const nama = bersih(input?.nama);
  const kelas = await validKelas(input?.kelas);
  const token = bersih(input?.token);
  if (!nama || nama.length > 100) throw ApiError.badRequest('Nama pengirim wajib diisi.');
  if (!token) throw ApiError.badRequest('Token Fonnte wajib diisi.');

  try {
    await pool.query(
      'INSERT INTO wa_pengirim (kode, nama, kelas, token, aktif) VALUES (?, ?, ?, ?, ?)',
      [kode, nama, kelas, token, input?.aktif === false ? 0 : 1],
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('Kode atau kelas sudah dipakai pengirim lain.');
    throw err;
  }
  await muatPengirim(true);
  return { kode };
}

export async function ubah(kodeRaw, input) {
  const kode = validKode(kodeRaw);
  const [rows] = await pool.query('SELECT * FROM wa_pengirim WHERE kode = ? LIMIT 1', [kode]);
  const t = rows[0];
  if (!t) throw ApiError.notFound('Pengirim tidak ditemukan.');

  const nama = input?.nama === undefined ? t.nama : bersih(input.nama);
  const kelas = input?.kelas === undefined ? t.kelas : await validKelas(input.kelas);
  const token = bersih(input?.token) || t.token;
  const aktif = input?.aktif === undefined ? Number(t.aktif) : (input.aktif ? 1 : 0);
  if (!nama || nama.length > 100) throw ApiError.badRequest('Nama pengirim wajib diisi.');

  try {
    await pool.query(
      'UPDATE wa_pengirim SET nama = ?, kelas = ?, token = ?, aktif = ? WHERE kode = ?',
      [nama, kelas, token, aktif, kode],
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('Kelas sudah dipakai pengirim lain.');
    throw err;
  }
  await muatPengirim(true);
  return { kode };
}

export async function hapus(kodeRaw) {
  const kode = validKode(kodeRaw);
  const [r] = await pool.query('DELETE FROM wa_pengirim WHERE kode = ?', [kode]);
  if (r.affectedRows === 0) throw ApiError.notFound('Pengirim tidak ditemukan.');
  await muatPengirim(true);
  return { kode };
}

export async function status() {
  return statusAntreanWA();
}
