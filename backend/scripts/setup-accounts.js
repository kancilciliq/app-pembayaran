import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { withTrustedAuth } from '../src/config/db-options.js';

const config = withTrustedAuth({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
});

const production = process.env.NODE_ENV === 'production';
const customUsername = process.env.ADMIN_USERNAME;
const adminPassword = process.env.ADMIN_PASSWORD;

if (customUsername && !adminPassword) {
  console.error('ADMIN_USERNAME diisi, tetapi ADMIN_PASSWORD kosong.');
  process.exit(1);
}

if (production && (!customUsername || !adminPassword)) {
  console.error(
    'Di produksi wajib set ADMIN_USERNAME dan ADMIN_PASSWORD. ' +
      'Contoh: ADMIN_USERNAME=admin ADMIN_PASSWORD="..." npm run accounts:setup',
  );
  process.exit(1);
}

const admins = customUsername
  ? [
      {
        name: process.env.ADMIN_NAME || 'Administrator',
        username: customUsername,
        password: adminPassword,
      },
    ]
  : [
      { name: 'Rani Puspita', username: 'admin', password: 'Admin123!' },
      { name: 'Siti Aminah', username: 'bendahara2', password: 'Admin123!' },
    ];

async function run() {
  const connection = await mysql.createConnection(config);

  try {
    let createdAdmins = 0;
    for (const admin of admins) {
      const [existing] = await connection.query(
        'SELECT id FROM users WHERE username = ? LIMIT 1',
        [admin.username],
      );
      if (existing.length > 0) continue;
      const hash = await bcrypt.hash(admin.password, 10);
      await connection.query(
        'INSERT INTO users (name, username, password_hash, role) VALUES (?, ?, ?, ?)',
        [admin.name, admin.username, hash, 'admin'],
      );
      createdAdmins += 1;
      console.log(
        customUsername
          ? `Admin dibuat     : ${admin.username}`
          : `Bendahara dibuat : ${admin.username} / ${admin.password}`,
      );
    }

    const [students] = await connection.query(
      `SELECT u.id, s.nisn
         FROM users u
         JOIN students s ON s.id = u.student_id
        WHERE u.role = 'student'`,
    );

    let synced = 0;
    let kept = 0;
    for (const student of students) {
      const [rows] = await connection.query(
        'SELECT password_hash FROM users WHERE id = ? LIMIT 1',
        [student.id],
      );
      const hash = rows[0].password_hash;

      if (await bcrypt.compare(student.nisn, hash)) continue;

      const oldDefault = process.env.DEFAULT_STUDENT_PASSWORD || 'Siswa123!';
      if (!(await bcrypt.compare(oldDefault, hash))) {
        kept += 1;
        continue;
      }

      await connection.query('UPDATE users SET password_hash = ? WHERE id = ?', [
        await bcrypt.hash(student.nisn, 10),
        student.id,
      ]);
      synced += 1;
    }

    console.log(
      `Selesai: ${createdAdmins} bendahara baru, ${synced} password siswa disamakan dengan NISN` +
        `, ${kept} password pilihan sendiri tetap dipertahankan.`,
    );
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error('Setup akun gagal:', error.message);
  process.exit(1);
});
