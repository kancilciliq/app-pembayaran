import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { withTrustedAuth } from '../src/config/db-options.js';

const force = process.argv.includes('--force');

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
  console.error(
    'Seed data demo diblokir saat NODE_ENV=production. ' +
      'Gunakan npm run accounts:setup untuk membuat admin, ' +
      'atau set ALLOW_DEMO_SEED=true bila memang ingin data demo.',
  );
  process.exit(1);
}

const config = withTrustedAuth({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  multipleStatements: true,
  decimalNumbers: true,
});

const students = [
  ['0071234567', 'Aisyah Nur Fadilah', '7A', '0812-3456-7890', 'reguler'],
  ['0071234568', 'Bagas Pratama', '7A', '0813-2211-3344', 'reguler'],
  ['0071234569', 'Citra Maharani', '7A', '0857-8899-1122', 'beasiswa'],
  ['0071234570', 'Dimas Aryo Nugroho', '7B', '0821-3344-5566', 'reguler'],
  ['0071234571', 'Elsa Kirana', '7B', '0812-7788-9900', 'reguler'],
  ['0071234572', 'Fajar Ramadhan', '8A', '0856-1122-3344', 'beasiswa'],
  ['0071234573', 'Gita Larasati', '8A', '0813-9988-7766', 'reguler'],
  ['0071234574', 'Hendra Wijaya', '8B', '0821-5566-7788', 'reguler'],
  ['0071234575', 'Intan Permata', '9A', '0857-1234-5678', 'reguler'],
  ['0071234576', 'Joko Susilo', '9A', '0812-4455-6677', 'beasiswa'],
  ['0071234577', 'Kirana Ayu', '9B', '0813-6677-8899', 'reguler'],
  ['0071234578', 'Lukman Hakim', '9B', '0821-7788-9900', 'reguler'],
  ['0071234579', 'Maya Sari', '9B', '0857-3344-5566', 'reguler'],
];

const billTypes = [
  ['SPP', 'Sumbangan Pembinaan Pendidikan'],
  ['Kegiatan', 'Iuran kegiatan sekolah'],
  ['Seragam', 'Seragam sekolah'],
  ['Uang Gedung', 'Iuran pembangunan gedung'],
];

const baseAmounts = {
  SPP: 1350000,
  Kegiatan: 450000,
  Seragam: 780000,
  'Uang Gedung': 2500000,
};

const discounts = {
  '0071234569': { SPP: 675000, Kegiatan: 112500, 'Uang Gedung': 500000 },
  '0071234572': { SPP: 675000, Kegiatan: 112500 },
  '0071234576': { SPP: 675000, Kegiatan: 112500 },
};

const paymentPlan = [
  ['2026-07-03', '0071234567', 'SPP', 1350000],
  ['2026-07-10', '0071234577', 'SPP', 1350000],
  ['2026-07-23', '0071234574', 'Kegiatan', 450000],
  ['2026-07-25', '0071234570', 'Kegiatan', 450000],
  ['2026-08-07', '0071234578', 'Kegiatan', 450000],
  ['2026-08-11', '0071234569', 'Seragam', 780000],
  ['2026-09-06', '0071234575', 'SPP', 1350000],
  ['2026-09-19', '0071234572', 'Kegiatan', 115000],
  ['2026-10-03', '0071234576', 'Kegiatan', 115000],
  ['2026-10-05', '0071234571', 'SPP', 1350000],
  ['2026-10-07', '0071234568', 'Kegiatan', 225000],
  ['2026-10-15', '0071234573', 'SPP', 1350000],
  ['2026-10-20', '0071234579', 'Seragam', 780000],
  ['2026-11-02', '0071234567', 'Kegiatan', 450000],
  ['2026-11-05', '0071234569', 'SPP', 675000],
  ['2026-11-10', '0071234572', 'SPP', 675000],
  ['2026-11-14', '0071234570', 'SPP', 1350000],
  ['2026-11-26', '0071234568', 'SPP', 675000],
];

async function run() {
  const connection = await mysql.createConnection(config);

  try {
    const [userCountRows] = await connection.query('SELECT COUNT(*) AS total FROM users');
    if (userCountRows[0].total > 0 && !force) {
      console.log(
        'Database sudah berisi data. Seed dilewati agar tidak menimpa data.\n' +
          'Gunakan "npm run db:reset" hanya untuk database demo/development.',
      );
      return;
    }

    console.log('Menghapus data lama...');
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const table of [
      'payments',
      'bills',
      'receipt_counters',
      'bill_types',
      'users',
      'students',
      'school_settings',
    ]) {
      await connection.query(`TRUNCATE TABLE \`${table}\``);
    }
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    await connection.query(
      `INSERT INTO school_settings
         (id, name, address, phone, treasurer_name, headmaster_name,
          academic_year, semester, receipt_prefix)
       VALUES (1, 'SMP Negeri 2 Harapan', 'Jl. Pendidikan No. 12, Kota Harapan',
               '(021) 555-0123', 'Rani Puspita', 'Drs. Bambang Sutrisno, M.Pd.',
               '2026/2027', 'Ganjil', 'SB')`,
    );

    const studentIdByNisn = new Map();
    for (const [nisn, name, className, phone, status] of students) {
      const [result] = await connection.query(
        `INSERT INTO students (nisn, name, class_name, phone, status)
         VALUES (?, ?, ?, ?, ?)`,
        [nisn, name, className, phone, status],
      );
      studentIdByNisn.set(nisn, result.insertId);
    }

    const typeIdByName = new Map();
    for (const [name, description] of billTypes) {
      const [result] = await connection.query(
        'INSERT INTO bill_types (name, description) VALUES (?, ?)',
        [name, description],
      );
      typeIdByName.set(name, result.insertId);
    }

    const adminHash = await bcrypt.hash('Admin123!', 10);
    const [adminResult] = await connection.query(
      `INSERT INTO users (name, username, password_hash, role)
       VALUES (?, ?, ?, 'admin')`,
      ['Rani Puspita', 'admin', adminHash],
    );
    await connection.query(
      `INSERT INTO users (name, username, password_hash, role)
       VALUES (?, ?, ?, 'admin')`,
      ['Siti Aminah', 'bendahara2', adminHash],
    );

    for (const [nisn, name] of students) {
      const studentHash = await bcrypt.hash(nisn, 10);
      await connection.query(
        `INSERT INTO users (name, username, password_hash, role, student_id)
         VALUES (?, ?, ?, 'student', ?)`,
        [name, nisn, studentHash, studentIdByNisn.get(nisn)],
      );
    }

    const billIdByKey = new Map();
    for (const [nisn, , className] of students) {
      const studentId = studentIdByNisn.get(nisn);
      const types = ['SPP', 'Kegiatan', 'Seragam'];
      if (className === '7A') types.push('Uang Gedung');

      for (const type of types) {
        const discount = discounts[nisn]?.[type] || 0;
        const [result] = await connection.query(
          `INSERT INTO bills
             (student_id, bill_type_id, academic_year, semester, amount, discount,
              due_date, notes, created_by)
           VALUES (?, ?, '2026/2027', 'Ganjil', ?, ?, '2026-12-31', ?, ?)`,
          [
            studentId,
            typeIdByName.get(type),
            baseAmounts[type],
            discount,
            type === 'SPP' ? 'Tagihan semester ganjil' : '',
            adminResult.insertId,
          ],
        );
        billIdByKey.set(`${nisn}|${type}`, result.insertId);
      }
    }

    let sequence = 0;
    for (const [paidAt, nisn, type, amount] of paymentPlan) {
      sequence += 1;
      const billId = billIdByKey.get(`${nisn}|${type}`);
      if (!billId) throw new Error(`Tagihan tidak ditemukan untuk ${nisn} ${type}`);
      const receipt = `SB.${paidAt.slice(0, 4)}.${String(sequence).padStart(3, '0')}`;
      await connection.query(
        `INSERT INTO payments
           (bill_id, receipt_number, amount, paid_at, method, note, created_by, created_at)
         VALUES (?, ?, ?, ?, 'cash', 'Pembayaran tunai di loket', ?, ?)`,
        [billId, receipt, amount, paidAt, adminResult.insertId, `${paidAt} 09:00:00`],
      );
    }

    await connection.query(
      'INSERT INTO receipt_counters (year, last_number) VALUES (2026, ?)',
      [sequence],
    );

    console.log('Seed selesai.');
    console.log('Admin 1: admin@sibayar.local / Admin123!');
    console.log('Admin 2: bendahara2@sibayar.local / Admin123!');
    console.log('Siswa  : 0071234569 / 0071234569 (Citra Maharani, login pakai NISN)');
    console.log(`Total   : ${students.length} siswa, ${billIdByKey.size} tagihan, ${sequence} pembayaran.`);
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  if (error.code === 'ER_NO_SUCH_TABLE') {
    console.error('Tabel belum ada. Jalankan "npm run db:migrate" terlebih dahulu.');
  } else {
    console.error('Seed gagal:', error.message);
  }
  process.exit(1);
});
