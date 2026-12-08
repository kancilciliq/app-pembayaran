import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';

const studentSelect = `
  SELECT id, nisn, name, class_name, phone, status, created_at, updated_at
    FROM students
`;

export function mapStudent(row) {
  return {
    id: row.id,
    nisn: row.nisn,
    name: row.name,
    className: row.class_name,
    phone: row.phone,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function studentEmail(nisn) {
  return `${nisn}@siswa.sibayar.local`;
}

export function studentInitialPassword(nisn) {
  return String(nisn);
}

function buildStudentFilters(query) {
  const conditions = [];
  const params = [];

  if (query.search) {
    conditions.push('(name LIKE ? OR nisn LIKE ?)');
    params.push(`%${query.search}%`, `%${query.search}%`);
  }
  if (query.className) {
    conditions.push('class_name = ?');
    params.push(query.className);
  }
  if (query.status) {
    conditions.push('status = ?');
    params.push(query.status);
  }

  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

export async function listStudents(query) {
  const { page, limit, offset } = parsePagination(query);
  const { where, params } = buildStudentFilters(query);

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM students ${where}`,
    params,
  );
  const [rows] = await pool.query(
    `${studentSelect} ${where} ORDER BY class_name ASC, name ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    items: rows.map(mapStudent),
    meta: buildPaginationMeta(countRows[0].total, page, limit),
  };
}

export async function listAllStudents(query) {
  const { where, params } = buildStudentFilters(query);
  const [rows] = await pool.query(
    `${studentSelect} ${where} ORDER BY class_name ASC, name ASC`,
    params,
  );
  return rows.map(mapStudent);
}

export async function listMyClass(user) {
  if (!user?.kelas) return [];
  const [rows] = await pool.query(
    `${studentSelect} WHERE class_name = ? ORDER BY name ASC`,
    [user.kelas],
  );
  return rows.map(mapStudent);
}

export async function listClasses() {
  const [rows] = await pool.query(
    'SELECT DISTINCT class_name FROM students ORDER BY class_name ASC',
  );
  return rows.map((row) => row.class_name);
}

export async function getStudent(id) {
  const [rows] = await pool.query(`${studentSelect} WHERE id = ? LIMIT 1`, [id]);
  if (!rows[0]) throw ApiError.notFound('Siswa tidak ditemukan.');
  return mapStudent(rows[0]);
}

async function insertStudentAccount(connection, student) {
  const passwordHash = await bcrypt.hash(studentInitialPassword(student.nisn), 10);
  await connection.query(
    `INSERT INTO users (name, username, password_hash, role, student_id)
     VALUES (?, ?, ?, 'student', ?)`,
    [student.name, student.nisn, passwordHash, student.id],
  );
  return {
    username: student.nisn,
    login: student.nisn,
    initialPassword: studentInitialPassword(student.nisn),
  };
}

export async function createStudent(payload) {
  const created = await withTransaction(async (connection) => {
    const [result] = await connection.query(
      `INSERT INTO students (nisn, name, class_name, phone, status)
       VALUES (?, ?, ?, ?, ?)`,
      [payload.nisn, payload.name, payload.className, payload.phone || '', payload.status],
    );
    const student = { id: result.insertId, ...payload };
    const account = await insertStudentAccount(connection, student);
    return { id: result.insertId, account };
  });

  return {
    student: await getStudent(created.id),
    account: created.account,
  };
}

export async function updateStudent(id, payload) {
  await withTransaction(async (connection) => {
    const [rows] = await connection.query(
      'SELECT id, nisn FROM students WHERE id = ? FOR UPDATE',
      [id],
    );
    if (!rows[0]) throw ApiError.notFound('Siswa tidak ditemukan.');

    await connection.query(
      `UPDATE students
          SET nisn = ?, name = ?, class_name = ?, phone = ?, status = ?
        WHERE id = ?`,
      [payload.nisn, payload.name, payload.className, payload.phone || '', payload.status, id],
    );

    await connection.query(
      'UPDATE users SET name = ?, username = ? WHERE student_id = ?',
      [payload.name, payload.nisn, id],
    );
  });

  return getStudent(id);
}

export async function deleteStudent(id) {
  const [paymentRows] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM payments p
       JOIN bills b ON b.id = p.bill_id
      WHERE b.student_id = ?`,
    [id],
  );
  if (paymentRows[0].total > 0) {
    throw ApiError.conflict(
      'Siswa sudah memiliki riwayat pembayaran sehingga tidak boleh dihapus. Data keuangan harus tetap utuh.',
    );
  }

  const [result] = await pool.query('DELETE FROM students WHERE id = ?', [id]);
  if (result.affectedRows === 0) throw ApiError.notFound('Siswa tidak ditemukan.');
}

export async function bulkCreateStudents(students) {
  const created = [];
  const skipped = [];

  for (const item of students) {
    try {
      const [existing] = await pool.query(
        'SELECT id FROM students WHERE nisn = ? LIMIT 1',
        [item.nisn],
      );
      if (existing[0]) {
        skipped.push({ nisn: item.nisn, reason: 'NISN sudah terdaftar.' });
        continue;
      }
      const result = await createStudent(item);
      created.push({
        nisn: item.nisn,
        name: item.name,
        login: result.account.login,
        initialPassword: result.account.initialPassword,
      });
    } catch (error) {
      skipped.push({
        nisn: item.nisn,
        reason: error.isApiError ? error.message : 'Gagal menyimpan baris ini.',
      });
    }
  }

  return { created, skipped };
}

export async function promoteStudents(fromClass, toClass) {
  const source = fromClass.trim();
  const target = toClass.trim();
  if (source === target) {
    throw ApiError.badRequest('Kelas asal dan kelas tujuan tidak boleh sama.');
  }

  const [existing] = await pool.query(
    'SELECT COUNT(*) AS total FROM students WHERE class_name = ?',
    [source],
  );
  if (existing[0].total === 0) {
    throw ApiError.badRequest(`Tidak ada siswa di kelas ${source}.`);
  }

  const [result] = await pool.query(
    `UPDATE students SET class_name = ?
      WHERE class_name = ?`,
    [target, source],
  );

  return {
    fromClass: source,
    toClass: target,
    updated: result.affectedRows,
    skipped: existing[0].total - result.affectedRows,
  };
}

export async function resetStudentPassword(id) {
  const [rows] = await pool.query(
    `SELECT u.id, s.nisn
       FROM users u
       JOIN students s ON s.id = u.student_id
      WHERE u.student_id = ? LIMIT 1`,
    [id],
  );
  if (!rows[0]) throw ApiError.notFound('Akun siswa tidak ditemukan.');

  const initialPassword = studentInitialPassword(rows[0].nisn);
  const hash = await bcrypt.hash(initialPassword, 10);
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, rows[0].id]);

  return { login: rows[0].nisn, nisn: rows[0].nisn, initialPassword };
}
