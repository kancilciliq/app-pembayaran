import { pool, withTransaction } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { mapBillRow, roundMoney, toNumber } from '../../utils/money.js';

export const billSelect = `
  SELECT b.id, b.student_id, s.name AS student_name, s.nisn, s.class_name,
         s.status AS student_status, b.bill_type_id, bt.name AS bill_type,
         b.academic_year, b.semester, b.amount, b.discount, b.due_date, b.notes,
         b.created_at, COALESCE(SUM(p.amount), 0) AS paid_amount
    FROM bills b
    JOIN students s ON s.id = b.student_id
    JOIN bill_types bt ON bt.id = b.bill_type_id
    LEFT JOIN payments p ON p.bill_id = b.id AND p.voided_at IS NULL
`;

function buildFilters(query, params) {
  const conditions = [];
  if (query.studentId) {
    conditions.push('b.student_id = ?');
    params.push(query.studentId);
  }
  if (query.search) {
    conditions.push('(s.name LIKE ? OR s.nisn LIKE ?)');
    params.push(`%${query.search}%`, `%${query.search}%`);
  }
  if (query.className) {
    conditions.push('s.class_name = ?');
    params.push(query.className);
  }
  if (query.billTypeId) {
    conditions.push('b.bill_type_id = ?');
    params.push(query.billTypeId);
  }
  if (query.semester) {
    conditions.push('b.semester = ?');
    params.push(query.semester);
  }
  if (query.academicYear) {
    conditions.push('b.academic_year = ?');
    params.push(query.academicYear);
  }
  return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
}

function statusHaving(status) {
  if (status === 'lunas') {
    return 'HAVING (b.amount - b.discount - COALESCE(SUM(p.amount), 0)) <= 0';
  }
  if (status === 'sebagian') {
    return `HAVING COALESCE(SUM(p.amount), 0) > 0
              AND (b.amount - b.discount - COALESCE(SUM(p.amount), 0)) > 0`;
  }
  if (status === 'belum_bayar') {
    return 'HAVING COALESCE(SUM(p.amount), 0) = 0';
  }
  return '';
}

export async function listBills(query) {
  const { page, limit, offset } = parsePagination(query);
  const params = [];
  const where = buildFilters(query, params);
  const having = statusHaving(query.status);
  const group = 'GROUP BY b.id';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM (
       ${billSelect} ${where} ${group} ${having}
     ) AS filtered`,
    params,
  );

  const [rows] = await pool.query(
    `${billSelect} ${where} ${group} ${having}
     ORDER BY s.class_name ASC, s.name ASC, bt.name ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    items: rows.map(mapBillRow),
    meta: buildPaginationMeta(countRows[0].total, page, limit),
  };
}

export async function getBill(id) {
  const [rows] = await pool.query(
    `${billSelect} WHERE b.id = ? GROUP BY b.id LIMIT 1`,
    [id],
  );
  if (!rows[0]) throw ApiError.notFound('Tagihan tidak ditemukan.');
  return mapBillRow(rows[0]);
}

export async function getCurrentPeriod() {
  const [rows] = await pool.query(
    'SELECT academic_year, semester FROM school_settings WHERE id = 1',
  );
  return rows[0] || { academic_year: '2026/2027', semester: 'Ganjil' };
}

export async function getBillSummary(query = {}) {
  const hasPeriodFilter = Boolean(query.academicYear || query.semester);
  let academicYear = null;
  let semester = null;
  let where = '';
  const params = [];

  if (hasPeriodFilter) {
    const period = await getCurrentPeriod();
    academicYear = query.academicYear || period.academic_year;
    semester = query.semester || period.semester;
    where = 'WHERE b.academic_year = ? AND b.semester = ?';
    params.push(academicYear, semester);
  }

  const [rows] = await pool.query(
    `SELECT
       COUNT(*) AS bill_count,
       COALESCE(SUM(b.amount), 0) AS total_amount,
       COALESCE(SUM(b.discount), 0) AS total_discount,
       COALESCE(SUM(paid.paid_amount), 0) AS total_paid,
       COALESCE(SUM(GREATEST(b.amount - b.discount - COALESCE(paid.paid_amount, 0), 0)), 0) AS total_remaining,
       COALESCE(SUM(CASE WHEN b.amount - b.discount - paid.paid_amount <= 0 THEN 1 ELSE 0 END), 0) AS paid_bills,
       COALESCE(SUM(CASE WHEN paid.paid_amount > 0 AND b.amount - b.discount - paid.paid_amount > 0 THEN 1 ELSE 0 END), 0) AS partial_bills
     FROM bills b
     LEFT JOIN (
       SELECT bill_id, SUM(amount) AS paid_amount FROM payments
        WHERE voided_at IS NULL GROUP BY bill_id
     ) paid ON paid.bill_id = b.id
     ${where}`,
    params,
  );

  const row = rows[0] || {};
  return {
    academicYear,
    semester,
    periodLabel: hasPeriodFilter ? `${semester} ${academicYear}` : 'Semua periode',
    billCount: toNumber(row.bill_count),
    totalAmount: roundMoney(row.total_amount),
    totalDiscount: roundMoney(row.total_discount),
    totalPaid: roundMoney(row.total_paid),
    totalRemaining: roundMoney(row.total_remaining),
    paidBills: toNumber(row.paid_bills),
    partialBills: toNumber(row.partial_bills),
  };
}

export async function generateBills(payload, userId) {
  const [typeRows] = await pool.query(
    'SELECT id, name FROM bill_types WHERE id = ? AND is_active = 1 LIMIT 1',
    [payload.billTypeId],
  );
  if (!typeRows[0]) throw ApiError.badRequest('Jenis tagihan tidak ditemukan atau tidak aktif.');

  const studentParams = [];
  let studentWhere = '';
  if (payload.scope === 'class') {
    if (!payload.className) throw ApiError.badRequest('Kelas wajib dipilih.');
    studentWhere = 'WHERE class_name = ?';
    studentParams.push(payload.className);
  } else if (payload.scope === 'student') {
    if (!payload.studentId) throw ApiError.badRequest('Siswa wajib dipilih.');
    studentWhere = 'WHERE id = ?';
    studentParams.push(payload.studentId);
  }

  const [students] = await pool.query(
    `SELECT id, name, class_name FROM students ${studentWhere} ORDER BY name ASC`,
    studentParams,
  );
  if (students.length === 0) {
    throw ApiError.badRequest('Tidak ada siswa yang cocok untuk dibuatkan tagihan.');
  }

  let created = 0;
  let skipped = 0;

  await withTransaction(async (connection) => {
    for (const student of students) {
      const [result] = await connection.query(
        `INSERT IGNORE INTO bills
           (student_id, bill_type_id, academic_year, semester, amount, discount, due_date, notes, created_by)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [
          student.id,
          payload.billTypeId,
          payload.academicYear,
          payload.semester,
          payload.amount,
          payload.dueDate || null,
          payload.notes || '',
          userId,
        ],
      );
      if (result.affectedRows === 1) created += 1;
      else skipped += 1;
    }
  });

  return {
    created,
    skipped,
    totalStudents: students.length,
    billType: typeRows[0].name,
  };
}

export async function updateBillDiscount(id, discount) {
  await withTransaction(async (connection) => {
    const [rows] = await connection.query(
      `SELECT b.id, b.amount, b.discount,
              COALESCE((SELECT SUM(p.amount) FROM payments p
                         WHERE p.bill_id = b.id AND p.voided_at IS NULL), 0) AS paid_amount
         FROM bills b WHERE b.id = ? FOR UPDATE`,
      [id],
    );
    const bill = rows[0];
    if (!bill) throw ApiError.notFound('Tagihan tidak ditemukan.');

    const amount = toNumber(bill.amount);
    const paid = toNumber(bill.paid_amount);
    if (discount > amount) {
      throw ApiError.badRequest('Potongan tidak boleh melebihi nominal tagihan.');
    }
    if (amount - discount < paid) {
      throw ApiError.badRequest(
        'Potongan terlalu besar karena melebihi jumlah yang sudah dibayar. Kurangi potongan atau koreksi pembayaran.',
      );
    }

    await connection.query('UPDATE bills SET discount = ? WHERE id = ?', [discount, id]);
  });

  return getBill(id);
}

export async function deleteBill(id) {
  const [paymentRows] = await pool.query(
    'SELECT COUNT(*) AS total FROM payments WHERE bill_id = ?',
    [id],
  );
  if (paymentRows[0].total > 0) {
    throw ApiError.conflict(
      'Tagihan sudah memiliki pembayaran sehingga tidak boleh dihapus. Riwayat keuangan harus tetap utuh.',
    );
  }
  const [result] = await pool.query('DELETE FROM bills WHERE id = ?', [id]);
  if (result.affectedRows === 0) throw ApiError.notFound('Tagihan tidak ditemukan.');
}

export async function getStudentOutstanding(query = {}) {
  const conditions = [];
  const params = [];

  if (query.search) {
    conditions.push('(s.name LIKE ? OR s.nisn LIKE ?)');
    params.push(`%${query.search}%`, `%${query.search}%`);
  }
  if (query.className) {
    conditions.push('s.class_name = ?');
    params.push(query.className);
  }
  if (query.academicYear) {
    conditions.push('b.academic_year = ?');
    params.push(query.academicYear);
  }
  if (query.semester) {
    conditions.push('b.semester = ?');
    params.push(query.semester);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT s.id, s.nisn, s.name, s.class_name,
            COALESCE(SUM(b.amount), 0) AS total_amount,
            COALESCE(SUM(b.discount), 0) AS total_discount,
            COALESCE(SUM(paid.paid_amount), 0) AS total_paid,
            COALESCE(SUM(GREATEST(b.amount - b.discount - COALESCE(paid.paid_amount, 0), 0)), 0)
              AS total_remaining,
            COUNT(*) AS bill_count
       FROM students s
       JOIN bills b ON b.student_id = s.id
       LEFT JOIN (
         SELECT bill_id, SUM(amount) AS paid_amount
           FROM payments
          WHERE voided_at IS NULL
          GROUP BY bill_id
       ) paid ON paid.bill_id = b.id
       ${where}
      GROUP BY s.id
      ORDER BY s.class_name ASC, s.name ASC`,
    params,
  );

  return rows.map((row) => {
    const totalAmount = roundMoney(row.total_amount);
    const totalDiscount = roundMoney(row.total_discount);
    const totalPaid = roundMoney(row.total_paid);
    const totalRemaining = roundMoney(row.total_remaining);
    return {
      studentId: row.id,
      nisn: row.nisn,
      studentName: row.name,
      className: row.class_name,
      billCount: toNumber(row.bill_count),
      totalAmount,
      totalDiscount,
      totalPaid,
      totalRemaining,
      status:
        totalRemaining <= 0 ? 'Lunas' : totalPaid > 0 ? 'Sebagian' : 'Belum bayar',
    };
  });
}

export async function listStudentBills(studentId, query = {}) {
  const [rows] = await pool.query(
    `${billSelect}
      WHERE b.student_id = ?
        ${query.academicYear ? 'AND b.academic_year = ?' : ''}
        ${query.semester ? 'AND b.semester = ?' : ''}
      GROUP BY b.id
      ORDER BY b.academic_year DESC, FIELD(b.semester, 'Ganjil', 'Genap'), bt.name ASC`,
    [
      studentId,
      ...(query.academicYear ? [query.academicYear] : []),
      ...(query.semester ? [query.semester] : []),
    ],
  );

  return rows.map(mapBillRow).filter((bill) => !query.status || bill.status === query.status);
}
