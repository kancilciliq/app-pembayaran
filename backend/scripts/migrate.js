import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { withTrustedAuth } from '../src/config/db-options.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const dbName = process.env.DB_NAME;
if (!dbName || !/^[A-Za-z0-9_]+$/.test(dbName)) {
  console.error('DB_NAME tidak valid. Gunakan huruf, angka, dan garis bawah.');
  process.exit(1);
}

const baseConfig = withTrustedAuth({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true,
});

async function hasColumn(connection, table, column) {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?
      LIMIT 1`,
    [table, column],
  );
  return rows.length > 0;
}

async function hasIndex(connection, table, index) {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.statistics
      WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?
      LIMIT 1`,
    [table, index],
  );
  return rows.length > 0;
}

async function hasConstraint(connection, table, constraint) {
  const [rows] = await connection.query(
    `SELECT 1 FROM information_schema.table_constraints
      WHERE table_schema = DATABASE() AND table_name = ? AND constraint_name = ?
      LIMIT 1`,
    [table, constraint],
  );
  return rows.length > 0;
}

async function ensurePaymentVoidColumns(connection) {
  if (!(await hasColumn(connection, 'payments', 'voided_at'))) {
    await connection.query(
      'ALTER TABLE payments ADD COLUMN voided_at DATETIME NULL AFTER created_by',
    );
  }
  if (!(await hasColumn(connection, 'payments', 'voided_by'))) {
    await connection.query(
      'ALTER TABLE payments ADD COLUMN voided_by BIGINT UNSIGNED NULL AFTER voided_at',
    );
  }
  if (!(await hasColumn(connection, 'payments', 'void_reason'))) {
    await connection.query(
      "ALTER TABLE payments ADD COLUMN void_reason VARCHAR(255) NOT NULL DEFAULT '' AFTER voided_by",
    );
  }
  if (!(await hasIndex(connection, 'payments', 'idx_payments_voided'))) {
    await connection.query('ALTER TABLE payments ADD INDEX idx_payments_voided (voided_at)');
  }
  if (!(await hasConstraint(connection, 'payments', 'fk_payments_voider'))) {
    await connection.query(
      `ALTER TABLE payments
         ADD CONSTRAINT fk_payments_voider FOREIGN KEY (voided_by) REFERENCES users (id)
         ON DELETE SET NULL ON UPDATE CASCADE`,
    );
  }
}

async function ensureStudentStatusValues(connection) {
  const [rows] = await connection.query(
    `SELECT COLUMN_TYPE AS column_type FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = 'students' AND column_name = 'status'
      LIMIT 1`,
  );
  const columnType = rows[0]?.column_type || '';
  if (columnType.includes('lulus')) {
    await connection.query("UPDATE students SET status = 'reguler' WHERE status = 'lulus'");
    await connection.query(
      "ALTER TABLE students MODIFY status ENUM('reguler', 'beasiswa') NOT NULL DEFAULT 'reguler'",
    );
  }
}

function slugUsername(value) {
  const bersih = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (bersih || 'pengguna').slice(0, 24);
}

async function ensureUserAccounts(connection) {
  // Peran baru: guru & wali kelas (dipakai untuk scan QR presensi).
  const [roleRows] = await connection.query(
    `SELECT COLUMN_TYPE AS column_type FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'role'
      LIMIT 1`,
  );
  const roleType = roleRows[0]?.column_type || '';
  if (!roleType.includes('wali_kelas') || !roleType.includes('guru')) {
    await connection.query(
      "ALTER TABLE users MODIFY role ENUM('admin','student','guru','wali_kelas') NOT NULL",
    );
  }

  if (!(await hasColumn(connection, 'users', 'username'))) {
    await connection.query('ALTER TABLE users ADD COLUMN username VARCHAR(30) NULL AFTER name');
  }
  if (!(await hasColumn(connection, 'users', 'kelas'))) {
    await connection.query('ALTER TABLE users ADD COLUMN kelas VARCHAR(20) NULL AFTER role');
  }

  // Login memakai username; email tidak wajib lagi.
  await connection.query('ALTER TABLE users MODIFY email VARCHAR(190) NULL DEFAULT NULL');

  // Isi username lama: siswa memakai NISN, lainnya memakai bagian sebelum @ pada email.
  await connection.query(
    `UPDATE users u JOIN students s ON s.id = u.student_id
        SET u.username = s.nisn
      WHERE (u.username IS NULL OR u.username = '') AND u.role = 'student'`,
  );
  await connection.query(
    `UPDATE users
        SET username = LOWER(SUBSTRING_INDEX(email, '@', 1))
      WHERE (username IS NULL OR username = '') AND email IS NOT NULL AND email <> ''`,
  );

  // Pastikan unik dan aman dipakai login.
  const [rows] = await connection.query('SELECT id, username FROM users ORDER BY id');
  const terpakai = new Set();
  for (const row of rows) {
    let dasar = slugUsername(row.username || `user${row.id}`);
    if (dasar.length < 3) dasar = `user${row.id}`;
    let calon = dasar;
    let urutan = 2;
    while (terpakai.has(calon)) {
      calon = `${dasar}${urutan}`.slice(0, 30);
      urutan += 1;
    }
    terpakai.add(calon);
    if (calon !== row.username) {
      await connection.query('UPDATE users SET username = ? WHERE id = ?', [calon, row.id]);
    }
  }

  await connection.query('ALTER TABLE users MODIFY username VARCHAR(30) NOT NULL');
  if (!(await hasIndex(connection, 'users', 'uq_users_username'))) {
    await connection.query('ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)');
  }
}

async function ensureWhatsappTables(connection) {
  await connection.query(
    `CREATE TABLE IF NOT EXISTS wa_pengirim (
       kode VARCHAR(30) NOT NULL PRIMARY KEY,
       nama VARCHAR(100) NOT NULL,
       kelas VARCHAR(20) NOT NULL,
       token VARCHAR(100) NOT NULL,
       aktif TINYINT(1) NOT NULL DEFAULT 1,
       UNIQUE KEY uq_wa_pengirim_kelas (kelas)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  await connection.query(
    `CREATE TABLE IF NOT EXISTS wa_queue (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
       target VARCHAR(30) NOT NULL,
       pesan TEXT NOT NULL,
       jenis VARCHAR(20) NOT NULL DEFAULT 'masuk',
       pengirim VARCHAR(30) NOT NULL DEFAULT '',
       status ENUM('pending','sending','sent','failed','expired') NOT NULL DEFAULT 'pending',
       attempts INT NOT NULL DEFAULT 0,
       last_error VARCHAR(255) NULL,
       next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
       diklaim_at DATETIME NULL,
       sent_at DATETIME NULL,
       created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
       KEY idx_wa_queue_status (status, next_attempt_at),
       KEY idx_wa_queue_pengirim (pengirim, status, next_attempt_at)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
}

async function run() {
  const connection = await mysql.createConnection(baseConfig);
  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await connection.query(`USE \`${dbName}\``);

    const schema = await fs.readFile(path.join(rootDir, 'src/db/schema.sql'), 'utf8');
    await connection.query(schema);

    await ensurePaymentVoidColumns(connection);
    await ensureStudentStatusValues(connection);
    await ensureUserAccounts(connection);
    await ensureWhatsappTables(connection);

    await connection.query(
      `INSERT INTO school_settings
         (id, name, address, phone, treasurer_name, headmaster_name,
          academic_year, semester, receipt_prefix)
       VALUES (1, 'SMP Negeri 2 Harapan', 'Jl. Pendidikan No. 12, Kota Harapan',
               '(021) 555-0123', 'Rani Puspita', 'Drs. Bambang Sutrisno, M.Pd.',
               '2026/2027', 'Ganjil', 'SB')
       ON DUPLICATE KEY UPDATE id = id`,
    );

    console.log(`Migrasi selesai. Database "${dbName}" siap digunakan.`);
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error('Migrasi gagal:', error.message);
  process.exit(1);
});
