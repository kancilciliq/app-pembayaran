import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const dbName = process.env.DB_NAME;
if (!dbName || !/^[A-Za-z0-9_]+$/.test(dbName)) {
  console.error('DB_NAME tidak valid. Gunakan huruf, angka, dan garis bawah.');
  process.exit(1);
}

const baseConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true,
};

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
