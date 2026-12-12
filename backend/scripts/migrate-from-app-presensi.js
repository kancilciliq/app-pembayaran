import 'dotenv/config';
import mysql from 'mysql2/promise';
import { withTrustedAuth } from '../src/config/db-options.js';

/* =====================================================================
   migrate-from-app-presensi.js
   Migrasi data dari database app-presensi ke ADIMAS (sibayar) yang
   schema-nya sudah dibuat (`npm run db:migrate`).

   Sumber (app-presensi), env override, default = local:
     SOURCE_DB_HOST / SOURCE_DB_PORT / SOURCE_DB_USER / SOURCE_DB_PASSWORD / SOURCE_DB_NAME (db_sekolah)
   Tujuan (ADIMAS):
     DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME

   Pemetaan kolom:
     siswa.nis            -> students.nisn        (wajib 10 digit angka)
     siswa.nama           -> students.name
     siswa.kelas          -> students.class_name
     siswa.no_wa_ortu     -> students.phone
     siswa.nis            -> presensi.nisn        (app-presensi presensi.nis)
     siswa.nis            -> presensi_mapel.nisn  (app-presensi presensi_mapel.nis)
     pengaturan(kunci,nilai) -> pengaturan(kunci,nilai)   (3 kunci jam + lainnya dilewati bila tak dikenal)
     mapel(id,nama,aktif,created_at) -> mapel(...)         (id di-remap bila bentrok)
     mengajar(guru_id,mapel_id,kelas) -> mengajar(...)    (guru di-remap berdasarkan username/nama bila cocok)
     presensi_mapel(...nis->nisn...) -> presensi_mapel(...)
     users (app-presensi) -> users sibayar untuk role admin/guru/wali_kelas
       username tetap; password_hash disalin (bcrypt); nama->name; aktif->is_active;
       kelas wali kelas -> users.kelas. Role student tidak ada di tabel users sumber.
     wa_pengirim(kode,nama,kelas,token,aktif) -> wa_pengirim(...)  (upsert per kode)
   Baris dengan NISN tidak valid / siswa tidak ditemukan dilewati + dilaporkan.
   Aman dijalankan ulang (INSERT IGNORE + ON DUPLICATE KEY; tidak menghapus data).
   ===================================================================== */

const srcConfig = withTrustedAuth({
  host: process.env.SOURCE_DB_HOST || '127.0.0.1',
  port: Number(process.env.SOURCE_DB_PORT || 3306),
  user: process.env.SOURCE_DB_USER || process.env.DB_USER || 'root',
  password: process.env.SOURCE_DB_PASSWORD || '',
  database: process.env.SOURCE_DB_NAME || 'db_sekolah',
});

const dstConfig = withTrustedAuth({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
});

const NISN_RE = /^\d{10}$/;
const KUNCI_JAM = ['jam_masuk_mulai', 'jam_masuk_batas', 'jam_pulang_mulai'];
const STATUS_HIJAU = ['H', 'I', 'S', 'A'];

async function hasTable(conn, name) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1`,
    [name],
  );
  return rows.length > 0;
}

async function run() {
  const src = await mysql.createConnection(srcConfig);
  const dst = await mysql.createConnection(dstConfig);

  const skipped = [];
  const summary = {};
  const note = (msg) => { skipped.push(msg); };

  try {
    // Pastikan schema tujuan sudah ada
    for (const t of ['students', 'presensi', 'presensi_mapel', 'mapel', 'pengaturan', 'mengajar', 'users']) {
      if (!(await hasTable(dst, t))) {
        throw new Error(`Tabel tujuan "${t}" belum ada. Jalankan dulu: npm run db:migrate`);
      }
    }

    /* ---------------- 1. siswa -> students ---------------- */
    let siswaSrc = [];
    if (await hasTable(src, 'siswa')) {
      [siswaSrc] = await src.query('SELECT * FROM siswa');
    }
    let siswaCopied = 0;
    let siswaUpdated = 0;
    const siswaValid = [];

    for (const s of siswaSrc) {
      const nisn = String(s.nis ?? s.nisn ?? '').trim();
      const name = String(s.nama ?? s.name ?? '').trim();
      const className = String(s.kelas ?? s.class_name ?? '').trim();
      const phone = String(s.no_wa_ortu ?? s.phone ?? '').trim();

      if (!NISN_RE.test(nisn)) { note(`siswa dilewati: NISN/NIS "${nisn}" (${name || '-'}) bukan 10 digit angka.`); continue; }
      if (!name) { note(`siswa dilewati: ${nisn} nama kosong.`); continue; }
      if (!className) { note(`siswa dilewati: ${nisn} kelas kosong.`); continue; }

      const [existing] = await dst.query('SELECT id FROM students WHERE nisn = ? LIMIT 1', [nisn]);
      if (existing.length) siswaUpdated += 1; else siswaCopied += 1;

      await dst.query(
        `INSERT INTO students (nisn, name, class_name, phone, status)
         VALUES (?, ?, ?, ?, 'reguler')
         ON DUPLICATE KEY UPDATE name = VALUES(name), class_name = VALUES(class_name), phone = VALUES(phone)`,
        [nisn, name.slice(0, 120), className.slice(0, 20), phone.slice(0, 25)],
      );
      siswaValid.push(nisn);
    }
    summary.siswa = { sumber: siswaSrc.length, baru: siswaCopied, diperbarui: siswaUpdated };

    /* ---------------- 2. mapel ---------------- */
    let mapelSrc = [];
    if (await hasTable(src, 'mapel')) [mapelSrc] = await src.query('SELECT * FROM mapel');
    const mapelIdMap = new Map(); // source id -> target id
    let mapelCopied = 0;

    for (const m of mapelSrc) {
      const nama = String(m.nama ?? '').trim();
      if (!nama) { note(`mapel dilewati id=${m.id}: nama kosong.`); continue; }
      const aktif = m.aktif === undefined ? 1 : (m.aktif ? 1 : 0);

      // Sudah ada nama ini di tujuan?
      const [byNama] = await dst.query('SELECT id FROM mapel WHERE nama = ? LIMIT 1', [nama.slice(0, 100)]);
      if (byNama.length) {
        mapelIdMap.set(Number(m.id), Number(byNama[0].id));
        await dst.query('UPDATE mapel SET aktif = ? WHERE id = ?', [aktif, byNama[0].id]);
      } else {
        const [r] = await dst.query('INSERT INTO mapel (nama, aktif) VALUES (?, ?)', [nama.slice(0, 100), aktif]);
        mapelIdMap.set(Number(m.id), Number(r.insertId));
        mapelCopied += 1;
      }
    }
    summary.mapel = { sumber: mapelSrc.length, baru: mapelCopied };

    /* ---------------- 3. pengaturan (kunci jam dsb.) ---------------- */
    let pengaturanSrc = [];
    if (await hasTable(src, 'pengaturan')) [pengaturanSrc] = await src.query('SELECT kunci, nilai FROM pengaturan');
    let pengaturanCopied = 0;

    for (const p of pengaturanSrc) {
      const kunci = String(p.kunci ?? '').trim();
      const nilai = String(p.nilai ?? '').trim();
      if (!kunci || nilai === '') continue;
      if (kunci.startsWith('jam_') || KUNCI_JAM.includes(kunci)) {
        await dst.query(
          'INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)',
          [kunci.slice(0, 50), nilai.slice(0, 100)],
        );
        pengaturanCopied += 1;
      } else {
        // salin kunci lain apa adanya (tidak dipakai aplikasi, tapi ikut migrasi)
        await dst.query(
          'INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON DUPLICATE KEY UPDATE nilai = VALUES(nilai)',
          [kunci.slice(0, 50), nilai.slice(0, 100)],
        );
        pengaturanCopied += 1;
      }
    }
    summary.pengaturan = { sumber: pengaturanSrc.length, disalin: pengaturanCopied };

    /* ---------------- 4. users (app-presensi) ---------------- */
    let usersSrc = [];
    if (await hasTable(src, 'users')) [usersSrc] = await src.query('SELECT * FROM users');
    const guruIdMap = new Map(); // source user id -> target user id
    let userCopied = 0;

    // remap guru berdasarkan nama/username ke user sibayar yang sudah ada
    const [dstUsers] = await dst.query('SELECT id, name, username FROM users');
    const namaKeId = new Map(dstUsers.map((u) => [String(u.name).toLowerCase(), Number(u.id)]));
    const usernameKeId = new Map(dstUsers.map((u) => [String(u.username).toLowerCase(), Number(u.id)]));

    for (const u of usersSrc) {
      const sourceId = Number(u.id);
      let username = String(u.username ?? '').trim().toLowerCase();
      const nama = String(u.nama ?? u.name ?? '').trim();
      const role = ['admin', 'guru', 'wali_kelas'].includes(u.role) ? u.role : null;
      if (!role) continue;

      if (!username) username = `user${sourceId}`;
      const foundId = namaKeId.get(nama.toLowerCase()) || usernameKeId.get(username);
      if (foundId) { guruIdMap.set(sourceId, foundId); continue; }

      try {
        const [r] = await dst.query(
          `INSERT INTO users (name, username, password_hash, role, kelas, student_id, is_active)
           VALUES (?, ?, ?, ?, ?, NULL, ?)`,
          [
            nama || username || `pengguna-${sourceId}`,
            username.slice(0, 30),
            String(u.password_hash || '').slice(0, 255),
            role,
            role === 'wali_kelas' ? String(u.kelas || '').slice(0, 20) || null : null,
            u.aktif === 0 ? 0 : 1,
          ],
        );
        const newId = Number(r.insertId);
        guruIdMap.set(sourceId, newId);
        usernameKeId.set(username, newId);
        namaKeId.set((nama || username).toLowerCase(), newId);
        userCopied += 1;
      } catch (err) {
        note(`user ${role} dilewati ${username}: ${err.message}`);
      }
    }
    summary.users = { sumber: usersSrc.length, disalin: userCopied };

    /* ---------------- 5. presensi (scan masuk/pulang) ---------------- */
    let presensiSrc = [];
    if (await hasTable(src, 'presensi')) [presensiSrc] = await src.query('SELECT * FROM presensi');
    let presensiCopied = 0;

    // daftar NISN siswa yang ada di tujuan
    const [studentsDst] = await dst.query('SELECT nisn FROM students');
    const nisnSet = new Set(studentsDst.map((s) => s.nisn));

    for (const p of presensiSrc) {
      const nisn = String(p.nis ?? p.nisn ?? '').trim();
      if (!nisnSet.has(nisn)) { note(`presensi id=${p.id} dilewati: siswa ${nisn} tidak ada.`); continue; }

      const status = p.status === 'Terlambat' ? 'Terlambat' : 'Tepat Waktu';
      const statusWa = ['Pending', 'Terkirim', 'Gagal'].includes(p.status_wa) ? p.status_wa : 'Pending';

      const [r] = await dst.query(
        `INSERT IGNORE INTO presensi (id, nisn, waktu_masuk, waktu_pulang, status, status_wa)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [p.id || null, nisn, p.waktu_masuk || new Date(), p.waktu_pulang || null, status, statusWa],
      );
      if (r.affectedRows) presensiCopied += 1;
    }
    summary.presensi = { sumber: presensiSrc.length, disalin: presensiCopied };

    /* ---------------- 6. presensi_mapel ---------------- */
    let pmSrc = [];
    if (await hasTable(src, 'presensi_mapel')) [pmSrc] = await src.query('SELECT * FROM presensi_mapel');
    let pmCopied = 0;

    const fallbackGuru = Number(guruIdMap.values().next().value || dstUsers[0]?.id || 0);

    for (const pm of pmSrc) {
      const nisn = String(pm.nis ?? pm.nisn ?? '').trim();
      if (!nisnSet.has(nisn)) { note(`presensi_mapel id=${pm.id} dilewati: siswa ${nisn} tidak ada.`); continue; }
      if (!pm.tanggal || !pm.jam || !STATUS_HIJAU.includes(pm.status)) { note(`presensi_mapel id=${pm.id} dilewati: data tidak valid.`); continue; }

      const mapelTarget = mapelIdMap.get(Number(pm.mapel_id)) || Number(pm.mapel_id) || 0;
      // pastikan mapel ada di tujuan
      let mapelId = mapelTarget;
      if (mapelId) {
        const [mk] = await dst.query('SELECT id FROM mapel WHERE id = ? LIMIT 1', [mapelId]);
        if (!mk.length) mapelId = 0;
      }
      if (!mapelId) {
        const [mk] = await dst.query('SELECT id FROM mapel LIMIT 1');
        mapelId = Number(mk[0]?.id || 0);
      }
      if (!mapelId) { note(`presensi_mapel id=${pm.id} dilewati: tidak ada mapel tujuan.`); continue; }

      const guruId = guruIdMap.get(Number(pm.guru_id)) || Number(pm.guru_id) || fallbackGuru;

      const [r] = await dst.query(
        `INSERT IGNORE INTO presensi_mapel
           (tanggal, jam, kelas, mapel_id, guru_id, nisn, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))`,
        [
          pm.tanggal,
          Number(pm.jam),
          String(pm.kelas || '').slice(0, 20),
          mapelId,
          guruId,
          nisn,
          pm.status,
          pm.created_at || null,
          pm.updated_at || null,
        ],
      );
      if (r.affectedRows) pmCopied += 1;
    }
    summary.presensi_mapel = { sumber: pmSrc.length, disalin: pmCopied };

    /* ---------------- 7. mengajar ---------------- */
    let mengajarSrc = [];
    if (await hasTable(src, 'mengajar')) [mengajarSrc] = await src.query('SELECT * FROM mengajar');
    let mengajarCopied = 0;

    for (const me of mengajarSrc) {
      const mapelId = mapelIdMap.get(Number(me.mapel_id));
      const guruId = guruIdMap.get(Number(me.guru_id));
      const kelas = String(me.kelas || '').trim();
      if (!mapelId) { note(`mengajar id=${me.id} dilewati: mapel tidak terpetakan.`); continue; }
      if (!guruId) { note(`mengajar id=${me.id} dilewati: guru ${me.guru_id} tidak terpetakan ke pengguna sibayar.`); continue; }
      if (!kelas) { note(`mengajar id=${me.id} dilewati: kelas kosong.`); continue; }

      const [r] = await dst.query(
        'INSERT IGNORE INTO mengajar (guru_id, mapel_id, kelas) VALUES (?, ?, ?)',
        [guruId, mapelId, kelas.slice(0, 20)],
      );
      if (r.affectedRows) mengajarCopied += 1;
    }
    summary.mengajar = { sumber: mengajarSrc.length, disalin: mengajarCopied };

    /* ---------------- 8. nomor pengirim WhatsApp (wa_pengirim) ---------------- */
    let waSrc = [];
    if (await hasTable(src, 'wa_pengirim')) [waSrc] = await src.query('SELECT * FROM wa_pengirim');
    let waCopied = 0;
    for (const w of waSrc) {
      const kode = String(w.kode || '').trim().toLowerCase().slice(0, 30);
      const kelas = String(w.kelas || '').trim().slice(0, 20);
      if (!kode || !kelas || !w.token) { note(`wa_pengirim ${kode || '-'} dilewati: kode/kelas/token kosong.`); continue; }
      const [r] = await dst.query(
        `INSERT INTO wa_pengirim (kode, nama, kelas, token, aktif) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE nama = VALUES(nama), kelas = VALUES(kelas), token = VALUES(token), aktif = VALUES(aktif)`,
        [kode, String(w.nama || kode).slice(0, 100), kelas, String(w.token).slice(0, 100), w.aktif === 0 ? 0 : 1],
      );
      if (r.affectedRows) waCopied += 1;
    }
    summary.wa_pengirim = { sumber: waSrc.length, disalin: waCopied };

    console.log('\n=== Ringkasan migrasi app-presensi -> ADIMAS ===');
    console.log(JSON.stringify(summary, null, 2));
    if (skipped.length) {
      console.log(`\n=== Dilewati / perlu ditinjau (${skipped.length}) ===`);
      skipped.slice(0, 50).forEach((s) => console.log(' -', s));
      if (skipped.length > 50) console.log(` ... dan ${skipped.length - 50} lagi`);
    }
  } finally {
    await src.end();
    await dst.end();
  }
}

run().catch((err) => {
  console.error('Migrasi gagal:', err.message);
  process.exit(1);
});
