import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';

const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
};

const admins = [
  { name: 'Rani Puspita', email: 'admin@sibayar.local', password: 'Admin123!' },
  { name: 'Siti Aminah', email: 'bendahara2@sibayar.local', password: 'Admin123!' },
];

async function run() {
  const connection = await mysql.createConnection(config);

  try {
    let createdAdmins = 0;
    for (const admin of admins) {
      const [existing] = await connection.query(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [admin.email],
      );
      if (existing.length > 0) continue;
      const hash = await bcrypt.hash(admin.password, 10);
      await connection.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [admin.name, admin.email, hash, 'admin'],
      );
      createdAdmins += 1;
      console.log(`Bendahara dibuat : ${admin.email} / ${admin.password}`);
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
