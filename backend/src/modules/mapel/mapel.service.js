import { pool } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';

function parseId(id) {
  const num = Number(id);
  if (!Number.isInteger(num) || num <= 0) throw ApiError.badRequest('ID mata pelajaran tidak valid.');
  return num;
}

function validateNama(nama) {
  const bersih = String(nama ?? '').trim();
  if (!bersih || bersih.length > 100) {
    throw ApiError.badRequest('Nama mata pelajaran wajib diisi (maks. 100 karakter).');
  }
  return bersih;
}

function mapDup(err, pesan) {
  if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict(pesan);
  throw err;
}

export async function daftarMapel() {
  const [rows] = await pool.query(
    `SELECT m.id, m.nama, m.aktif,
       (SELECT COUNT(*) FROM mengajar me WHERE me.mapel_id = m.id) AS jumlah_penugasan,
       (SELECT COUNT(*) FROM presensi_mapel pm WHERE pm.mapel_id = m.id) AS jumlah_presensi
     FROM mapel m ORDER BY m.nama`,
  );
  return rows.map((r) => ({
    id: r.id,
    nama: r.nama,
    aktif: Number(r.aktif) === 1,
    jumlahPenugasan: Number(r.jumlah_penugasan),
    jumlahPresensi: Number(r.jumlah_presensi),
  }));
}

export async function daftarMapelAktif() {
  const [rows] = await pool.query('SELECT id, nama FROM mapel WHERE aktif = 1 ORDER BY nama');
  return rows;
}

export async function tambahMapel(nama) {
  const bersih = validateNama(nama);
  try {
    const [r] = await pool.query('INSERT INTO mapel (nama) VALUES (?)', [bersih]);
    return { id: r.insertId, nama: bersih };
  } catch (err) {
    mapDup(err, 'Mata pelajaran dengan nama itu sudah ada.');
  }
}

export async function ubahMapel(idRaw, { nama, aktif } = {}) {
  const id = parseId(idRaw);

  const [rows] = await pool.query('SELECT id, nama, aktif FROM mapel WHERE id = ?', [id]);
  const t = rows[0];
  if (!t) throw ApiError.notFound('Mata pelajaran tidak ditemukan.');

  const namaBaru = nama === undefined ? t.nama : validateNama(nama);
  const aktifBaru = aktif === undefined ? Number(t.aktif) === 1 : Boolean(aktif);

  try {
    await pool.query('UPDATE mapel SET nama = ?, aktif = ? WHERE id = ?', [namaBaru, aktifBaru ? 1 : 0, id]);
  } catch (err) {
    mapDup(err, 'Mata pelajaran dengan nama itu sudah ada.');
  }
  return { id, nama: namaBaru, aktif: aktifBaru };
}

export async function hapusMapel(idRaw) {
  const id = parseId(idRaw);

  const [rows] = await pool.query(
    `SELECT m.id,
       (SELECT COUNT(*) FROM mengajar me WHERE me.mapel_id = m.id) AS jumlah_penugasan,
       (SELECT COUNT(*) FROM presensi_mapel pm WHERE pm.mapel_id = m.id) AS jumlah_presensi
     FROM mapel m WHERE m.id = ?`,
    [id],
  );
  const t = rows[0];
  if (!t) throw ApiError.notFound('Mata pelajaran tidak ditemukan.');
  if (Number(t.jumlah_penugasan) > 0 || Number(t.jumlah_presensi) > 0) {
    throw ApiError.conflict('Mata pelajaran ini sudah dipakai (penugasan atau riwayat presensi). Nonaktifkan saja.');
  }

  await pool.query('DELETE FROM mapel WHERE id = ?', [id]);
  return { id };
}

/* ------------------------- Penugasan mengajar ------------------------- */

const PENGAJAR = ['guru', 'wali_kelas'];
const JAM_MAPEL = [1, 2, 3, 4];
const STATUS_MAPEL = ['H', 'I', 'S', 'A'];
const MAX_MUNDUR = Number(process.env.PRESENSI_MAPEL_MAX_HARI_MUNDUR) || 7;
const TGL_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function daftarPenugasan() {
  const [rows] = await pool.query(
    `SELECT me.id, me.guru_id AS guruId, u.name AS guru, u.role,
            me.mapel_id AS mapelId, m.nama AS mapel, me.kelas
       FROM mengajar me
       JOIN users u ON u.id = me.guru_id
       JOIN mapel m ON m.id = me.mapel_id
      ORDER BY u.name, m.nama, me.kelas`,
  );
  return rows;
}

export async function tambahPenugasan(body = {}) {
  const guruId = Number(body.guru_id);
  const mapelId = Number(body.mapel_id);
  const kelas = String(body.kelas ?? '').trim();
  if (!guruId || !mapelId || !kelas) {
    throw ApiError.badRequest('Guru, mata pelajaran, dan kelas wajib dipilih.');
  }

  const [guru] = await pool.query('SELECT id, role, is_active FROM users WHERE id = ?', [guruId]);
  if (!guru[0] || !guru[0].is_active || !PENGAJAR.includes(guru[0].role)) {
    throw ApiError.badRequest('Pengguna harus berperan Guru atau Wali Kelas dan berstatus aktif.');
  }
  const [mapel] = await pool.query('SELECT id FROM mapel WHERE id = ? AND aktif = 1', [mapelId]);
  if (!mapel[0]) throw ApiError.badRequest('Mata pelajaran tidak ditemukan atau nonaktif.');
  const [kelasAda] = await pool.query('SELECT 1 AS ada FROM students WHERE class_name = ? LIMIT 1', [kelas]);
  if (!kelasAda[0]) throw ApiError.badRequest('Kelas tidak ditemukan di data siswa.');

  try {
    const [r] = await pool.query(
      'INSERT INTO mengajar (guru_id, mapel_id, kelas) VALUES (?, ?, ?)',
      [guruId, mapelId, kelas],
    );
    return { id: r.insertId };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('Penugasan yang sama sudah ada.');
    throw err;
  }
}

export async function hapusPenugasan(idRaw) {
  const id = Number(idRaw);
  if (!Number.isInteger(id) || id <= 0) throw ApiError.badRequest('ID penugasan tidak valid.');
  const [r] = await pool.query('DELETE FROM mengajar WHERE id = ?', [id]);
  if (!r.affectedRows) throw ApiError.notFound('Penugasan tidak ditemukan.');
  return { id };
}

/* ------------------------- Guru: input presensi mapel ------------------------- */

async function penugasanMilik(user, idRaw) {
  const id = Number(idRaw);
  if (!Number.isInteger(id) || id <= 0) throw ApiError.badRequest('ID penugasan tidak valid.');
  const [rows] = await pool.query(
    `SELECT me.id, me.guru_id, me.mapel_id, me.kelas, m.nama AS mapel
       FROM mengajar me JOIN mapel m ON m.id = me.mapel_id
      WHERE me.id = ? AND me.guru_id = ? AND m.aktif = 1`,
    [id, user.id],
  );
  if (!rows[0]) throw ApiError.notFound('Penugasan tidak ditemukan.');
  return rows[0];
}

async function selisihHari(tanggal) {
  if (!TGL_RE.test(String(tanggal ?? ''))) return null;
  const [r] = await pool.query(
    "SELECT DATEDIFF(CURDATE(), STR_TO_DATE(?, '%Y-%m-%d')) AS selisih",
    [tanggal],
  );
  const n = r[0]?.selisih;
  return n === null || n === undefined ? null : Number(n);
}

export async function sayaMengajar(user) {
  const [rows] = await pool.query(
    `SELECT me.id AS mengajarId, me.kelas, m.id AS mapelId, m.nama AS mapel,
       (SELECT COUNT(*) FROM students s WHERE s.class_name = me.kelas) AS jumlahSiswa
     FROM mengajar me JOIN mapel m ON m.id = me.mapel_id
     WHERE me.guru_id = ? AND m.aktif = 1
     ORDER BY m.nama, me.kelas`,
    [user.id],
  );
  return rows.map((r) => ({ ...r, jumlahSiswa: Number(r.jumlahSiswa) }));
}

export async function sesiMapel(user, idRaw, query = {}) {
  const tugas = await penugasanMilik(user, idRaw);
  const tanggal = String(query.tanggal ?? '');
  const jam = Number(query.jam);
  if (!JAM_MAPEL.includes(jam)) throw ApiError.badRequest('Jam pelajaran harus 1 sampai 4.');
  if ((await selisihHari(tanggal)) === null) throw ApiError.badRequest('Tanggal tidak valid.');

  const [siswa] = await pool.query(
    `SELECT s.nisn, s.name, pm.status, pm.mapel_id AS pmMapel, pm.guru_id AS pmGuru,
       EXISTS(SELECT 1 FROM presensi p WHERE p.nisn = s.nisn
              AND p.waktu_masuk >= ? AND p.waktu_masuk < DATE_ADD(?, INTERVAL 1 DAY)) AS hadirPagi
     FROM students s
     LEFT JOIN presensi_mapel pm ON pm.nisn = s.nisn AND pm.tanggal = ? AND pm.jam = ?
     WHERE s.class_name = ?
     ORDER BY s.name`,
    [tanggal, tanggal, tanggal, jam, tugas.kelas],
  );

  const lain = siswa.find((s) => s.status && (s.pmMapel !== tugas.mapel_id || s.pmGuru !== tugas.guru_id));
  let bentrok = null;
  if (lain) {
    const [b] = await pool.query(
      'SELECT m.nama AS mapel, u.name AS guru FROM mapel m, users u WHERE m.id = ? AND u.id = ?',
      [lain.pmMapel, lain.pmGuru],
    );
    bentrok = { mapel: b[0]?.mapel || '-', guru: b[0]?.guru || '-' };
  }

  return {
    penugasan: { id: tugas.id, mapel: tugas.mapel, kelas: tugas.kelas },
    tanggal,
    jam,
    bentrok,
    siswa: siswa.map((s) => ({
      nisn: s.nisn,
      nama: s.name,
      status: bentrok ? null : (s.status || null),
      hadirPagi: Boolean(Number(s.hadirPagi)),
    })),
  };
}

export async function simpanSesiMapel(user, idRaw, body = {}) {
  const tugas = await penugasanMilik(user, idRaw);
  const { tanggal, jam, data } = body;
  const jamList = [...new Set((Array.isArray(jam) ? jam : [jam]).map(Number))].sort((a, b) => a - b);
  if (!jamList.length || jamList.some((j) => !JAM_MAPEL.includes(j))) {
    throw ApiError.badRequest('Jam pelajaran harus berupa angka 1 sampai 4.');
  }
  if (!Array.isArray(data) || !data.length) throw ApiError.badRequest('Data presensi kosong.');

  const selisih = await selisihHari(tanggal);
  if (selisih === null) throw ApiError.badRequest('Tanggal tidak valid.');
  if (selisih < 0) throw ApiError.badRequest('Tidak dapat mengisi presensi untuk tanggal yang belum tiba.');
  if (selisih > MAX_MUNDUR) {
    throw ApiError.badRequest(`Presensi hanya dapat diisi sampai ${MAX_MUNDUR} hari ke belakang. Hubungi admin.`);
  }

  const peta = new Map();
  for (const it of data) {
    const nisn = String(it?.nisn ?? '').trim();
    if (!nisn || !STATUS_MAPEL.includes(it?.status)) {
      throw ApiError.badRequest('Setiap siswa harus punya status H, I, S, atau A.');
    }
    peta.set(nisn, it.status);
  }

  const [anggota] = await pool.query('SELECT nisn FROM students WHERE class_name = ?', [tugas.kelas]);
  const sah = new Set(anggota.map((a) => a.nisn));
  for (const nisn of peta.keys()) {
    if (!sah.has(nisn)) throw ApiError.badRequest(`Siswa ${nisn} bukan anggota kelas ${tugas.kelas}.`);
  }

  const [bentrok] = await pool.query(
    `SELECT DISTINCT pm.jam, m.nama AS mapel, u.name AS guru
       FROM presensi_mapel pm
       LEFT JOIN mapel m ON m.id = pm.mapel_id
       LEFT JOIN users u ON u.id = pm.guru_id
      WHERE pm.tanggal = ? AND pm.kelas = ? AND pm.jam IN (?)
        AND (pm.mapel_id <> ? OR pm.guru_id <> ?)`,
    [tanggal, tugas.kelas, jamList, tugas.mapel_id, tugas.guru_id],
  );
  if (bentrok.length) {
    const b = bentrok[0];
    throw ApiError.conflict(
      `Jam ke-${b.jam} kelas ${tugas.kelas} pada tanggal itu sudah diisi oleh ${b.guru || '-'} (${b.mapel || '-'}). Hubungi admin jika perlu diubah.`,
    );
  }

  const baris = [];
  for (const j of jamList) {
    for (const [nisn, status] of peta) {
      baris.push([tanggal, j, tugas.kelas, tugas.mapel_id, tugas.guru_id, nisn, status]);
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO presensi_mapel (tanggal, jam, kelas, mapel_id, guru_id, nisn, status) VALUES ?
       ON DUPLICATE KEY UPDATE status = VALUES(status), mapel_id = VALUES(mapel_id), guru_id = VALUES(guru_id), kelas = VALUES(kelas)`,
      [baris],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return { jumlah: peta.size, jam: jamList };
}
