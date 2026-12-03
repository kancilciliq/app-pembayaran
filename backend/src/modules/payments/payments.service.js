import { pool, withTransaction } from '../../config/db.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { formatReceiptNumber } from '../../utils/format.js';
import { billStatus, roundMoney, toNumber } from '../../utils/money.js';

export const paymentSelect = `
  SELECT p.id, p.receipt_number, p.amount, p.paid_at, p.method, p.note, p.created_at,
         p.voided_at, p.void_reason,
         b.id AS bill_id, b.academic_year, b.semester, b.amount AS bill_amount,
         b.discount AS bill_discount,
         (SELECT COALESCE(SUM(pm.amount), 0) FROM payments pm
           WHERE pm.bill_id = b.id AND pm.voided_at IS NULL)
           AS bill_paid_total,
         bt.name AS bill_type, s.id AS student_id, s.name AS student_name,
         s.nisn, s.class_name, u.name AS cashier_name, v.name AS voided_by_name
    FROM payments p
    JOIN bills b ON b.id = p.bill_id
    JOIN students s ON s.id = b.student_id
    JOIN bill_types bt ON bt.id = b.bill_type_id
    LEFT JOIN users u ON u.id = p.created_by
    LEFT JOIN users v ON v.id = p.voided_by
`;

export function buildPaymentFilters(query, params, options = {}) {
  const conditions = [];
  const studentId = options.forceStudentId ?? query.studentId;

  if (studentId) {
    conditions.push('b.student_id = ?');
    params.push(studentId);
  }
  if (query.billId) {
    conditions.push('p.bill_id = ?');
    params.push(query.billId);
  }
  if (query.month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(query.month)) {
      throw ApiError.badRequest('Format bulan harus YYYY-MM.');
    }
    const [year, month] = query.month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    conditions.push('p.paid_at BETWEEN ? AND ?');
    params.push(`${query.month}-01`, `${query.month}-${String(lastDay).padStart(2, '0')}`);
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
  if (query.search) {
    conditions.push('(s.name LIKE ? OR s.nisn LIKE ? OR p.receipt_number LIKE ?)');
    params.push(`%${query.search}%`, `%${query.search}%`, `%${query.search}%`);
  }
  if (options.excludeVoided) {
    conditions.push('p.voided_at IS NULL');
  }

  return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
}

export function mapPayment(row) {
  const billAmount = roundMoney(row.bill_amount);
  const billDiscount = roundMoney(row.bill_discount);
  const billPaidTotal = roundMoney(row.bill_paid_total);
  return {
    id: row.id,
    receiptNumber: row.receipt_number,
    amount: roundMoney(row.amount),
    paidAt: row.paid_at,
    method: row.method,
    note: row.note,
    cashierName: row.cashier_name || 'Bendahara',
    createdAt: row.created_at,
    isVoid: Boolean(row.voided_at),
    voidedAt: row.voided_at,
    voidReason: row.void_reason || '',
    voidedByName: row.voided_by_name || null,
    billId: row.bill_id,
    billType: row.bill_type,
    academicYear: row.academic_year,
    semester: row.semester,
    studentId: row.student_id,
    studentName: row.student_name,
    nisn: row.nisn,
    className: row.class_name,
    billAmount,
    billDiscount,
    billPaidTotal,
    billRemaining: Math.max(0, roundMoney(billAmount - billDiscount - billPaidTotal)),
    billStatus: billStatus({ amount: billAmount, discount: billDiscount, paidAmount: billPaidTotal }),
  };
}

export async function listPayments(query, options = {}) {
  const { page, limit, offset } = parsePagination(query);
  const params = [];
  const where = buildPaymentFilters(query, params, options);

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM payments p
       JOIN bills b ON b.id = p.bill_id
       JOIN students s ON s.id = b.student_id
       ${where}`,
    params,
  );

  const [rows] = await pool.query(
    `${paymentSelect} ${where}
     ORDER BY p.paid_at DESC, p.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return {
    items: rows.map(mapPayment),
    meta: buildPaginationMeta(countRows[0].total, page, limit),
  };
}

export async function paymentSummary(query, options = {}) {
  const params = [];
  const where = buildPaymentFilters(query, params, { ...options, excludeVoided: true });

  const [rows] = await pool.query(
    `SELECT COUNT(*) AS transaction_count,
            COALESCE(SUM(p.amount), 0) AS total_amount,
            COUNT(DISTINCT b.student_id) AS student_count
       FROM payments p
       JOIN bills b ON b.id = p.bill_id
       JOIN students s ON s.id = b.student_id
       ${where}`,
    params,
  );

  const row = rows[0] || {};
  const count = toNumber(row.transaction_count);
  const total = roundMoney(row.total_amount);
  return {
    transactionCount: count,
    totalAmount: total,
    studentCount: toNumber(row.student_count),
    averageAmount: count > 0 ? roundMoney(total / count) : 0,
  };
}

export async function getPayment(id, user = null) {
  const [rows] = await pool.query(`${paymentSelect} WHERE p.id = ? LIMIT 1`, [id]);
  const payment = rows[0];
  if (!payment) throw ApiError.notFound('Pembayaran tidak ditemukan.');

  if (user?.role === 'student' && payment.student_id !== user.studentId) {
    throw ApiError.forbidden('Anda hanya dapat melihat bukti pembayaran sendiri.');
  }

  return mapPayment(payment);
}

export async function createPayment(payload, cashier) {
  const receipt = await withTransaction(async (connection) => {
    const [billRows] = await connection.query(
      `SELECT b.id, b.amount, b.discount, b.academic_year, b.semester,
              s.name AS student_name, s.nisn, s.class_name
         FROM bills b
         JOIN students s ON s.id = b.student_id
        WHERE b.id = ? FOR UPDATE`,
      [payload.billId],
    );
    const bill = billRows[0];
    if (!bill) throw ApiError.notFound('Tagihan tidak ditemukan.');

    const [paidRows] = await connection.query(
      `SELECT COALESCE(SUM(amount), 0) AS paid
         FROM payments
        WHERE bill_id = ? AND voided_at IS NULL`,
      [bill.id],
    );
    const alreadyPaid = toNumber(paidRows[0].paid);
    const remaining = roundMoney(
      toNumber(bill.amount) - toNumber(bill.discount) - alreadyPaid,
    );

    if (remaining <= 0) {
      throw ApiError.conflict('Tagihan ini sudah lunas.');
    }

    const amount = roundMoney(payload.amount);
    if (amount > remaining) {
      throw ApiError.badRequest(
        `Jumlah bayar melebihi sisa tagihan (sisa Rp${remaining.toLocaleString('id-ID')}).`,
      );
    }

    const year = Number(payload.paidAt.slice(0, 4));
    await connection.query(
      `INSERT INTO receipt_counters (year, last_number) VALUES (?, 1)
       ON DUPLICATE KEY UPDATE last_number = last_number + 1`,
      [year],
    );
    const [counterRows] = await connection.query(
      'SELECT last_number FROM receipt_counters WHERE year = ?',
      [year],
    );

    const [settingsRows] = await connection.query(
      'SELECT receipt_prefix FROM school_settings WHERE id = 1',
    );
    const prefix = settingsRows[0]?.receipt_prefix || 'SB';
    const receiptNumber = formatReceiptNumber(prefix, year, counterRows[0].last_number);

    const [result] = await connection.query(
      `INSERT INTO payments (bill_id, receipt_number, amount, paid_at, note, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [bill.id, receiptNumber, amount, payload.paidAt, payload.note || '', cashier.id],
    );

    return { id: result.insertId };
  });

  return getPayment(receipt.id);
}

export async function updatePayment(id, payload) {
  await withTransaction(async (connection) => {
    const [rows] = await connection.query(
      `SELECT p.id, p.bill_id, p.amount, p.voided_at,
              b.amount AS bill_amount, b.discount AS bill_discount
         FROM payments p
         JOIN bills b ON b.id = p.bill_id
        WHERE p.id = ? FOR UPDATE`,
      [id],
    );
    const payment = rows[0];
    if (!payment) throw ApiError.notFound('Pembayaran tidak ditemukan.');
    if (payment.voided_at) {
      throw ApiError.conflict('Pembayaran yang sudah dibatalkan tidak dapat diubah.');
    }

    const [paidRows] = await connection.query(
      `SELECT COALESCE(SUM(amount), 0) AS paid
         FROM payments
        WHERE bill_id = ? AND voided_at IS NULL`,
      [payment.bill_id],
    );
    const otherPaid = roundMoney(toNumber(paidRows[0].paid) - toNumber(payment.amount));
    const maxAmount = roundMoney(
      toNumber(payment.bill_amount) - toNumber(payment.bill_discount) - otherPaid,
    );
    const amount = roundMoney(payload.amount);

    if (amount > maxAmount) {
      throw ApiError.badRequest(
        `Jumlah bayar melebihi sisa tagihan. Maksimal Rp${maxAmount.toLocaleString('id-ID')}.`,
      );
    }

    await connection.query(
      `UPDATE payments SET amount = ?, paid_at = ?, note = ? WHERE id = ?`,
      [amount, payload.paidAt, payload.note || '', id],
    );
  });

  return getPayment(id);
}

export async function voidPayment(id, reason, user) {
  await withTransaction(async (connection) => {
    const [rows] = await connection.query(
      'SELECT id, voided_at FROM payments WHERE id = ? FOR UPDATE',
      [id],
    );
    if (!rows[0]) throw ApiError.notFound('Pembayaran tidak ditemukan.');
    if (rows[0].voided_at) {
      throw ApiError.conflict('Pembayaran ini sudah dibatalkan.');
    }

    await connection.query(
      `UPDATE payments
          SET voided_at = NOW(), voided_by = ?, void_reason = ?
        WHERE id = ?`,
      [user.id, reason, id],
    );
  });

  return getPayment(id);
}

export async function getReceiptForUser(paymentId, user) {
  return getPayment(paymentId, user);
}
