import { pool } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';
import { kirimNotifikasiPresensi } from './wa.service.js';

const ZONA_WAKTU = 'Asia/Jakarta';
const sedangDiproses = new Set();

/* =====================================================================
   Presensi (dari app-presensi ADIMAS)
   - Rekap scan siswa harian (Tepat Waktu / Terlambat / Belum Scan)
   - Rekap mapel per siswa + per pertemuan (H=Hadir, I=Izin, S=Sakit, A=Alpa)
   - Pengaturan jam (kunci/nilai di tabel `pengaturan`, key-value)
   ===================================================================== */

const TGL_RE = /^\d{4}-\d{2}-\d{2}$/;
const JAM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_RENTANG_HARI = 366;

export const KUNCI_JAM = ['jam_masuk_mulai', 'jam_masuk_batas', 'jam_pulang_mulai'];

export const BAWAAN_JAM = {
  jam_masuk_mulai: '00:00',   // scan masuk mulai dibuka
  jam_masuk_batas: '07:30',   // lewat jam ini = Terlambat
  jam_pulang_mulai: '13:00',  // scan pulang mulai dibuka (scan masuk ditutup)
};

export function jamKeMenit(jam) {
  const [h, m] = String(jam).split(':').map(Number);
  return h * 60 + m;
}

export function isJamValid(jam) {
  return JAM_RE.test(String(jam));
}

function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function assertTanggal(value, field) {
  if (!value || !TGL_RE.test(String(value))) {
    throw ApiError.badRequest(`${field} wajib diisi dengan format YYYY-MM-DD.`);
  }
}

function menitSekarang() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA_WAKTU, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const jam = Number(parts.find((p) => p.type === 'hour').value);
  const menit = Number(parts.find((p) => p.type === 'minute').value);
  return jam * 60 + menit;
}

/* ------------------------------- Scan QR ------------------------------- */

export async function scan(body = {}) {
  const nisn = String(body.nisn ?? body.nis ?? '').trim();
  if (!nisn) throw ApiError.badRequest('NISN tidak boleh kosong.');

  if (sedangDiproses.has(nisn)) {
    throw new ApiError(409, 'Scan sedang diproses, mohon tunggu sebentar.', {
      title: 'Mohon Tunggu',
      kode: 'DIPROSES',
    });
  }
  sedangDiproses.add(nisn);

  try {
    const [siswaRows] = await pool.query(
      'SELECT id, nisn, name, class_name, phone FROM students WHERE nisn = ? LIMIT 1',
      [nisn],
    );
    if (!siswaRows.length) {
      throw new ApiError(404, 'Siswa tidak ditemukan.', { title: 'Siswa Tidak Ditemukan' });
    }
    const siswa = siswaRows[0];

    const pengaturan = await ambilPengaturanJam();
    const sekarang = new Date();
    const menit = menitSekarang();
    const fasePulang = menit >= jamKeMenit(pengaturan.jam_pulang_mulai);

    const [rows] = await pool.query(
      'SELECT id, waktu_masuk, waktu_pulang, status FROM presensi WHERE nisn = ? AND DATE(waktu_masuk) = CURDATE() ORDER BY id DESC LIMIT 1',
      [nisn],
    );
    const presensi = rows[0];

    const infoSiswa = { nisn: siswa.nisn, nama: siswa.name, kelas: siswa.class_name };

    if (presensi?.waktu_pulang) {
      throw new ApiError(409, 'Siswa ini sudah melakukan presensi pulang hari ini.', {
        sudah_scan: true,
        kode: 'SUDAH_PULANG',
        title: 'Sudah Scan Pulang',
        data: { ...infoSiswa, waktu: presensi.waktu_pulang, status: 'Pulang' },
      });
    }

    if (fasePulang) {
      if (!presensi) {
        throw new ApiError(
          403,
          `${siswa.name} belum melakukan presensi masuk hari ini, sehingga presensi pulang tidak dapat dicatat.`,
          { kode: 'BELUM_SCAN_MASUK', title: 'Belum Scan Masuk' },
        );
      }

      const [upd] = await pool.query(
        'UPDATE presensi SET waktu_pulang = ? WHERE id = ? AND waktu_pulang IS NULL',
        [sekarang, presensi.id],
      );
      if (upd.affectedRows === 0) {
        throw new ApiError(409, 'Siswa ini sudah melakukan presensi pulang hari ini.', {
          sudah_scan: true,
          kode: 'SUDAH_PULANG',
          title: 'Sudah Scan Pulang',
        });
      }

      const dataPulang = {
        id: presensi.id,
        jenis: 'pulang',
        ...infoSiswa,
        waktu_masuk: presensi.waktu_masuk,
        waktu_pulang: sekarang,
        status: presensi.status,
      };

      await kirimNotifikasiPresensi({
        phone: siswa.phone,
        nama: siswa.name,
        waktu: sekarang,
        status: presensi.status,
        jenis: 'pulang',
        kelas: siswa.class_name,
      });

      return { message: 'Presensi pulang berhasil.', data: dataPulang };
    }

    if (presensi) {
      throw new ApiError(
        409,
        `Siswa ini sudah presensi masuk. Scan pulang dibuka mulai pukul ${pengaturan.jam_pulang_mulai}.`,
        {
          sudah_scan: true,
          kode: 'SUDAH_MASUK',
          title: 'Sudah Scan Masuk',
          data: { ...infoSiswa, waktu: presensi.waktu_masuk, status: presensi.status },
        },
      );
    }

    if (menit < jamKeMenit(pengaturan.jam_masuk_mulai)) {
      throw new ApiError(
        403,
        `Presensi masuk baru dibuka pukul ${pengaturan.jam_masuk_mulai}.`,
        { kode: 'BELUM_DIBUKA', title: 'Presensi Belum Dibuka' },
      );
    }

    const status = menit > jamKeMenit(pengaturan.jam_masuk_batas) ? 'Terlambat' : 'Tepat Waktu';

    const [result] = await pool.query(
      'INSERT INTO presensi (nisn, waktu_masuk, status) VALUES (?, ?, ?)',
      [nisn, sekarang, status],
    );

    const dataAbsen = {
      id: result.insertId,
      jenis: 'masuk',
      ...infoSiswa,
      waktu_masuk: sekarang,
      waktu_pulang: null,
      status,
    };

    await kirimNotifikasiPresensi({
      phone: siswa.phone,
      nama: siswa.name,
      waktu: sekarang,
      status,
      jenis: 'masuk',
      kelas: siswa.class_name,
    });

    return { message: 'Presensi masuk berhasil.', data: dataAbsen };
  } finally {
    sedangDiproses.delete(nisn);
  }
}

export async function presensiHariIni(user = {}) {
  let sql = `
    SELECT p.id, p.nisn, s.name AS nama, s.class_name AS kelas,
           p.waktu_masuk, p.waktu_pulang, p.status
      FROM presensi p
      JOIN students s ON p.nisn = s.nisn
     WHERE DATE(p.waktu_masuk) = CURDATE()
  `;
  const params = [];
  const kelas = user.role === 'wali_kelas' ? user.kelas : null;
  if (user.role === 'wali_kelas' && !kelas) return [];
  if (kelas) { sql += ' AND s.class_name = ?'; params.push(kelas); }
  sql += ' ORDER BY p.waktu_masuk DESC';
  const [rows] = await pool.query(sql, params);
  return rows;
}

/* ------------------------------- Rekap scan ------------------------------- */

export async function rekapScan(query = {}, user = {}) {
  const startDate = query.startDate || query.mulai || today();
  const endDate = query.endDate || query.akhir || today();
  let kelas = query.kelas || query.className || query.kelasFilter || null;

  if (user.role === 'wali_kelas') {
    if (!user.kelas) return [];
    kelas = user.kelas;
  }

  assertTanggal(startDate, 'startDate');
  assertTanggal(endDate, 'endDate');
  if (startDate > endDate) throw ApiError.badRequest('Tanggal mulai tidak boleh setelah tanggal akhir.');

  const params = [startDate, endDate];
  let sql = `
    SELECT s.nisn AS nisn,
           s.name AS name,
           s.class_name AS className,
           p.id AS id,
           p.waktu_masuk AS waktuMasuk,
           p.waktu_pulang AS waktuPulang,
           COALESCE(p.status, 'Belum Scan') AS status
      FROM students s
      LEFT JOIN presensi p
        ON p.nisn = s.nisn AND DATE(p.waktu_masuk) BETWEEN ? AND ?
     WHERE 1=1
  `;
  if (kelas && kelas !== 'Semua') {
    sql += ' AND s.class_name = ?';
    params.push(kelas);
  }
  sql += ' ORDER BY p.waktu_masuk DESC';

  const [rows] = await pool.query(sql, params);
  return rows;
}

/* ------------------------------- Rekap mapel ------------------------------- */

function filterRekap(query = {}) {
  const mulai = query.mulai || query.startDate;
  const akhir = query.akhir || query.endDate;
  const kelas = query.kelas || query.className || null;
  const mapelIdRaw = query.mapel_id ?? query.mapelId ?? null;

  if (!mulai || !akhir) throw ApiError.badRequest('Tanggal mulai dan akhir wajib diisi (YYYY-MM-DD).');
  assertTanggal(mulai, 'Tanggal mulai');
  assertTanggal(akhir, 'Tanggal akhir');
  if (mulai > akhir) throw ApiError.badRequest('Tanggal mulai tidak boleh setelah tanggal akhir.');

  const rentangHari = Math.round((Date.parse(akhir) - Date.parse(mulai)) / 86400000);
  if (rentangHari > MAX_RENTANG_HARI) throw ApiError.badRequest(`Rentang tanggal maksimal ${MAX_RENTANG_HARI} hari.`);

  let mapelId = null;
  if (mapelIdRaw !== null && mapelIdRaw !== '' && mapelIdRaw !== undefined) {
    mapelId = Number(mapelIdRaw);
    if (!Number.isInteger(mapelId) || mapelId <= 0) throw ApiError.badRequest('Mata pelajaran tidak valid.');
  }

  return {
    mulai,
    akhir,
    kelasFilter: kelas && kelas !== 'Semua' ? kelas : null,
    mapelId,
  };
}

export async function rekapMapel(query = {}, user = {}) {
  const f = filterRekap(query);
  if (user.role === 'wali_kelas') {
    if (!user.kelas) return [];
    f.kelasFilter = user.kelas;
  }

  const jOn = ['pm.nisn = s.nisn', 'pm.tanggal BETWEEN ? AND ?'];
  const params = [f.mulai, f.akhir];
  if (f.mapelId) { jOn.push('pm.mapel_id = ?'); params.push(f.mapelId); }

  let sql = `
    SELECT s.nisn AS nisn, s.name AS name, s.class_name AS kelas,
        COALESCE(SUM(pm.status = 'H'), 0) AS h,
        COALESCE(SUM(pm.status = 'I'), 0) AS i,
        COALESCE(SUM(pm.status = 'S'), 0) AS s,
        COALESCE(SUM(pm.status = 'A'), 0) AS a,
        COUNT(pm.id) AS total
      FROM students s LEFT JOIN presensi_mapel pm ON ${jOn.join(' AND ')}
  `;
  if (f.kelasFilter) { sql += ' WHERE s.class_name = ?'; params.push(f.kelasFilter); }
  sql += ' GROUP BY s.nisn, s.name, s.class_name ORDER BY s.class_name, s.name';

  const [rows] = await pool.query(sql, params);
  return rows.map((r) => ({ ...r, h: Number(r.h), i: Number(r.i), s: Number(r.s), a: Number(r.a), total: Number(r.total) }));
}

export async function rekapMapelSesi(query = {}, user = {}) {
  const f = filterRekap(query);
  if (user.role === 'wali_kelas') {
    if (!user.kelas) return [];
    f.kelasFilter = user.kelas;
  }

  const where = ['pm.tanggal BETWEEN ? AND ?'];
  const params = [f.mulai, f.akhir];
  if (f.kelasFilter) { where.push('pm.kelas = ?'); params.push(f.kelasFilter); }
  if (f.mapelId) { where.push('pm.mapel_id = ?'); params.push(f.mapelId); }

  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(pm.tanggal, '%Y-%m-%d') AS tanggal, pm.jam, pm.kelas, pm.mapel_id, pm.guru_id,
       m.nama AS mapel, u.name AS guru,
       SUM(pm.status = 'H') AS h, SUM(pm.status = 'I') AS i, SUM(pm.status = 'S') AS s, SUM(pm.status = 'A') AS a,
       COUNT(*) AS total
     FROM presensi_mapel pm
     LEFT JOIN mapel m ON m.id = pm.mapel_id
     LEFT JOIN users u ON u.id = pm.guru_id
     WHERE ${where.join(' AND ')}
     GROUP BY pm.tanggal, pm.jam, pm.kelas, pm.mapel_id, pm.guru_id, m.nama, u.name
     ORDER BY pm.tanggal DESC, pm.kelas, pm.jam
     LIMIT 1000`,
    params,
  );
  return rows.map((r) => ({ ...r, h: Number(r.h), i: Number(r.i), s: Number(r.s), a: Number(r.a), total: Number(r.total) }));
}

export async function hapusRekapMapelSesi(query = {}, user = {}) {
  const tanggal = String(query.tanggal ?? '');
  assertTanggal(tanggal, 'Tanggal');

  const jam = Number(query.jam);
  if (!JAM_MAPEL.includes(jam)) throw ApiError.badRequest('Jam pelajaran harus 1 sampai 4.');

  const mapelId = Number(query.mapel_id ?? query.mapelId);
  if (!Number.isInteger(mapelId) || mapelId <= 0) {
    throw ApiError.badRequest('Mata pelajaran tidak valid.');
  }

  let kelas = String(query.kelas ?? '').trim();
  if (!kelas) throw ApiError.badRequest('Kelas wajib diisi.');
  if (user.role === 'wali_kelas') {
    if (!user.kelas) throw ApiError.forbidden('Akun wali kelas belum memiliki kelas.');
    if (kelas !== user.kelas) {
      throw ApiError.forbidden('Anda hanya dapat menghapus presensi kelas Anda sendiri.');
    }
    kelas = user.kelas;
  }

  const guruIdRaw = query.guru_id ?? query.guruId;
  const guruId = guruIdRaw === undefined || guruIdRaw === null || guruIdRaw === ''
    ? null
    : Number(guruIdRaw);
  if (guruId !== null && (!Number.isInteger(guruId) || guruId <= 0)) {
    throw ApiError.badRequest('Guru tidak valid.');
  }

  const where = ['tanggal = ?', 'jam = ?', 'kelas = ?', 'mapel_id = ?'];
  const params = [tanggal, jam, kelas, mapelId];
  if (guruId !== null) {
    where.push('guru_id = ?');
    params.push(guruId);
  }

  const [hasil] = await pool.query(
    `DELETE FROM presensi_mapel WHERE ${where.join(' AND ')}`,
    params,
  );
  if (!hasil.affectedRows) throw ApiError.notFound('Pertemuan tidak ditemukan atau sudah dihapus.');

  return { tanggal, jam, kelas, mapelId, guruId, dihapus: hasil.affectedRows };
}

/* ------------------------------- Rekap bulanan ------------------------------- */

/* Aturan status harian:
   - A di salah satu jam 1-4 -> A, termasuk saat scan lengkap.
   - scan masuk DAN pulang lengkap -> H, kecuali jam 1-4 terisi semua dan
     tidak ada H, maka memakai I/S terbanyak atau A.
   - scan tidak lengkap -> I/S terbanyak bila guru mengisi, selain itu A;
     tidak pernah menghasilkan H.
   Hari efektif = tanggal yang punya minimal satu scan masuk, setelah jam
   pulang dibuka hari ini ikut dihitung. */
export const BULAN_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const JAM_MAPEL = [1, 2, 3, 4];

function izinSakitDominan(daftarStatus) {
  const izin = daftarStatus.filter((status) => status === 'I').length;
  const sakit = daftarStatus.filter((status) => status === 'S').length;
  if (!izin && !sakit) return null;
  return sakit >= izin ? 'S' : 'I';
}

export function tentukanStatusHari({ masuk, pulang, mapel = {} }) {
  const terisi = Object.values(mapel);

  // Satu pun A di jam 1-4 membuat status harian A, termasuk saat scan lengkap.
  if (terisi.includes('A')) return 'A';

  // H hanya boleh bila scan masuk dan pulang sama-sama ada.
  if (masuk && pulang) {
    const semuaTerisi = JAM_MAPEL.every((jam) => mapel[jam]);
    const tidakAdaHadir = JAM_MAPEL.every((jam) => mapel[jam] && mapel[jam] !== 'H');
    if (semuaTerisi && tidakAdaHadir) return izinSakitDominan(terisi) || 'A';
    return 'H';
  }

  // Tanpa scan lengkap: hanya I/S dari mapel yang boleh menggantikan A.
  return izinSakitDominan(terisi) || 'A';
}

function batasBulan(bulan) {
  const [tahun, nomor] = bulan.split('-').map(Number);
  const berikut = new Date(Date.UTC(tahun, nomor, 1));
  const akhirEksklusif = `${berikut.getUTCFullYear()}-${String(berikut.getUTCMonth() + 1).padStart(2, '0')}-01`;
  return { awal: `${bulan}-01`, akhirEksklusif };
}

export async function rekapBulanan(query = {}, user = {}) {
  const bulan = String(query.bulan ?? '');
  if (!BULAN_RE.test(bulan)) {
    throw ApiError.badRequest('Bulan wajib diisi dengan format YYYY-MM.');
  }

  let kelas = query.kelas && query.kelas !== 'Semua' ? String(query.kelas) : null;
  if (user.role === 'wali_kelas') {
    if (!user.kelas) return { bulan, hari: [], sementara: false, siswa: [] };
    kelas = user.kelas;
  }

  const { awal, akhirEksklusif } = batasBulan(bulan);

  const paramsSiswa = [];
  let sqlSiswa = 'SELECT nisn, name, class_name AS kelas FROM students';
  if (kelas) { sqlSiswa += ' WHERE class_name = ?'; paramsSiswa.push(kelas); }
  sqlSiswa += ' ORDER BY class_name, name';
  const [siswa] = await pool.query(sqlSiswa, paramsSiswa);

  const pengaturan = await ambilPengaturanJam();
  const hariIniDihitung = menitSekarang() >= jamKeMenit(pengaturan.jam_pulang_mulai);
  const batasAtas = hariIniDihitung ? 'DATE_ADD(CURDATE(), INTERVAL 1 DAY)' : 'CURDATE()';

  const [hariRows] = await pool.query(
    `SELECT DISTINCT DATE_FORMAT(waktu_masuk, '%Y-%m-%d') AS tanggal
       FROM presensi
      WHERE waktu_masuk >= ? AND waktu_masuk < ? AND waktu_masuk < ${batasAtas}
      ORDER BY tanggal`,
    [awal, akhirEksklusif],
  );
  const hari = hariRows.map((r) => ({ tanggal: r.tanggal, hari: Number(r.tanggal.slice(8, 10)) }));

  const [hariIniRows] = await pool.query("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS hariIni");
  const sementara = hariIniDihitung && hari.some((h) => h.tanggal === hariIniRows[0]?.hariIni);

  if (!hari.length || !siswa.length) {
    return {
      bulan,
      hari,
      sementara,
      siswa: siswa.map((s) => ({
        ...s, harian: [], h: 0, i: 0, s: 0, a: 0, total: 0, persen: null,
      })),
    };
  }

  const gabung = kelas ? ' AND s.class_name = ?' : '';
  const paramKelas = kelas ? [kelas] : [];

  const [scan] = await pool.query(
    `SELECT p.nisn, DATE_FORMAT(p.waktu_masuk, '%Y-%m-%d') AS tanggal,
            MAX(p.waktu_pulang IS NOT NULL) AS pulang
       FROM presensi p JOIN students s ON s.nisn = p.nisn${gabung}
      WHERE p.waktu_masuk >= ? AND p.waktu_masuk < ? AND p.waktu_masuk < ${batasAtas}
      GROUP BY p.nisn, DATE_FORMAT(p.waktu_masuk, '%Y-%m-%d')`,
    [...paramKelas, awal, akhirEksklusif],
  );

  const [mapelRows] = await pool.query(
    `SELECT pm.nisn, DATE_FORMAT(pm.tanggal, '%Y-%m-%d') AS tanggal, pm.jam, pm.status
       FROM presensi_mapel pm JOIN students s ON s.nisn = pm.nisn${gabung}
      WHERE pm.tanggal >= ? AND pm.tanggal < ?`,
    [...paramKelas, awal, akhirEksklusif],
  );

  const petaScan = new Map(scan.map((r) => [`${r.nisn}|${r.tanggal}`, Boolean(Number(r.pulang))]));
  const petaMapel = new Map();
  for (const r of mapelRows) {
    const kunci = `${r.nisn}|${r.tanggal}`;
    if (!petaMapel.has(kunci)) petaMapel.set(kunci, {});
    petaMapel.get(kunci)[r.jam] = r.status;
  }

  const hasil = siswa.map((s) => {
    const harian = hari.map(({ tanggal }) => {
      const kunci = `${s.nisn}|${tanggal}`;
      return tentukanStatusHari({
        masuk: petaScan.has(kunci),
        pulang: petaScan.get(kunci) === true,
        mapel: petaMapel.get(kunci) || {},
      });
    });
    const hitung = (status) => harian.filter((x) => x === status).length;
    const h = hitung('H');
    return {
      nisn: s.nisn,
      name: s.name,
      kelas: s.kelas,
      harian,
      h,
      i: hitung('I'),
      s: hitung('S'),
      a: hitung('A'),
      total: harian.length,
      persen: harian.length ? h / harian.length : null,
    };
  });

  return { bulan, hari, sementara, siswa: hasil };
}

/* ------------------------------- Pengaturan jam ------------------------------- */

export async function ambilPengaturanJam() {
  const [rows] = await pool.query('SELECT kunci, nilai FROM pengaturan');
  const hasil = { ...BAWAAN_JAM };
  for (const r of rows) {
    if (KUNCI_JAM.includes(r.kunci)) hasil[r.kunci] = r.nilai;
  }
  return { ...hasil, zona_waktu: 'WIB' };
}

export async function simpanPengaturanJam(data) {
  // Validasi format HH:MM untuk setiap kunci (wajib lengkap)
  const bersih = {};
  for (const k of KUNCI_JAM) {
    const nilai = String(data?.[k] ?? '').trim();
    if (!isJamValid(nilai)) {
      throw ApiError.badRequest(`Format jam tidak valid untuk "${k}". Gunakan HH:MM (contoh 07:30).`);
    }
    bersih[k] = nilai;
  }

  if (!(jamKeMenit(bersih.jam_masuk_mulai) < jamKeMenit(bersih.jam_masuk_batas))) {
    throw ApiError.badRequest('Jam masuk dibuka harus lebih awal dari batas tepat waktu.');
  }
  if (!(jamKeMenit(bersih.jam_masuk_batas) < jamKeMenit(bersih.jam_pulang_mulai))) {
    throw ApiError.badRequest('Jam pulang harus lebih akhir dari batas tepat waktu.');
  }

  const values = KUNCI_JAM.map((k) => [k, bersih[k]]);
  await pool.query(
    `INSERT INTO pengaturan (kunci, nilai) VALUES ?
     ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)`,
    [values],
  );

  return ambilPengaturanJam();
}
