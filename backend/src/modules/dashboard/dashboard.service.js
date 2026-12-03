import { pool } from '../../config/db.js';
import { getBillSummary, getCurrentPeriod, listStudentBills } from '../bills/bills.service.js';
import { listPayments, mapPayment } from '../payments/payments.service.js';
import { roundMoney, toNumber } from '../../utils/money.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function semesterMonths(academicYear, semester) {
  const [startYearText, endYearText] = academicYear.split('/');
  const startYear = Number(startYearText);
  const endYear = Number(endYearText);
  const months = semester === 'Ganjil' ? [7, 8, 9, 10, 11, 12] : [1, 2, 3, 4, 5, 6];
  const year = semester === 'Ganjil' ? startYear : endYear;
  return months.map((month) => ({
    year,
    month,
    key: `${year}-${String(month).padStart(2, '0')}`,
    label: MONTH_LABELS[month - 1],
  }));
}

export async function getAdminDashboard() {
  const period = await getCurrentPeriod();
  const { academic_year: academicYear, semester } = period;
  const billSummary = await getBillSummary({ academicYear, semester });
  const months = semesterMonths(academicYear, semester);
  const start = `${months[0].key}-01`;
  const last = months[months.length - 1];
  const lastDay = new Date(Date.UTC(last.year, last.month, 0)).getUTCDate();
  const end = `${last.key}-${String(lastDay).padStart(2, '0')}`;

  const [
    [studentRows],
    [incomeRows],
    [monthlyRows],
    [arrearsRows],
    [arrearsStudentRows],
    [recentRows],
  ] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(status = 'beasiswa'), 0) AS scholarship
         FROM students`,
    ),
    pool.query(
      `SELECT COUNT(*) AS transaction_count, COALESCE(SUM(p.amount), 0) AS total
         FROM payments p
         JOIN bills b ON b.id = p.bill_id
        WHERE b.academic_year = ? AND b.semester = ? AND p.voided_at IS NULL`,
      [academicYear, semester],
    ),
    pool.query(
      `SELECT DATE_FORMAT(p.paid_at, '%Y-%m') AS period_key,
              COALESCE(SUM(p.amount), 0) AS total
         FROM payments p
         JOIN bills b ON b.id = p.bill_id
        WHERE b.academic_year = ? AND b.semester = ?
          AND p.voided_at IS NULL
          AND p.paid_at BETWEEN ? AND ?
        GROUP BY period_key`,
      [academicYear, semester, start, end],
    ),
    pool.query(
      `SELECT s.class_name,
              COALESCE(SUM(GREATEST(b.amount - b.discount - COALESCE(paid.amount, 0), 0)), 0) AS total
         FROM bills b
         JOIN students s ON s.id = b.student_id
         LEFT JOIN (
           SELECT bill_id, SUM(amount) AS amount FROM payments
            WHERE voided_at IS NULL GROUP BY bill_id
         ) paid ON paid.bill_id = b.id
        WHERE b.academic_year = ? AND b.semester = ?
        GROUP BY s.class_name
       HAVING total > 0
        ORDER BY total DESC`,
      [academicYear, semester],
    ),
    pool.query(
      `SELECT COUNT(DISTINCT b.student_id) AS total
         FROM bills b
         LEFT JOIN (
           SELECT bill_id, SUM(amount) AS amount FROM payments
            WHERE voided_at IS NULL GROUP BY bill_id
         ) paid ON paid.bill_id = b.id
        WHERE b.academic_year = ? AND b.semester = ?
          AND (b.amount - b.discount - COALESCE(paid.amount, 0)) > 0`,
      [academicYear, semester],
    ),
    pool.query(
      `SELECT p.id, p.receipt_number, p.amount, p.paid_at,
              b.bill_type_id, bt.name AS bill_type,
              s.id AS student_id, s.name AS student_name, s.nisn, s.class_name,
              b.amount AS bill_amount, b.discount AS bill_discount,
              b.academic_year, b.semester, p.method, p.note, p.created_at
         FROM payments p
         JOIN bills b ON b.id = p.bill_id
         JOIN students s ON s.id = b.student_id
         JOIN bill_types bt ON bt.id = b.bill_type_id
        WHERE b.academic_year = ? AND b.semester = ?
          AND p.voided_at IS NULL
        ORDER BY p.paid_at DESC, p.id DESC
        LIMIT 5`,
      [academicYear, semester],
    ),
  ]);

  const monthlyMap = new Map(monthlyRows.map((row) => [row.period_key, toNumber(row.total)]));
  const totalBills = billSummary.billCount || 0;
  const paidBills = billSummary.paidBills || 0;

  return {
    period: {
      academicYear,
      semester,
      label: `${semester} ${academicYear}`,
    },
    stats: {
      totalIncome: roundMoney(incomeRows[0].total),
      incomeTransactions: toNumber(incomeRows[0].transaction_count),
      totalArrears: billSummary.totalRemaining,
      arrearsStudents: toNumber(arrearsStudentRows[0].total),
      studentsTotal: toNumber(studentRows[0].total),
      scholarshipStudents: toNumber(studentRows[0].scholarship),
      paidBills,
      totalBills,
      paidPercentage: totalBills > 0 ? Math.round((paidBills / totalBills) * 100) : 0,
    },
    monthlyIncome: months.map((month) => ({
      label: month.label,
      key: month.key,
      total: roundMoney(monthlyMap.get(month.key) || 0),
    })),
    arrearsByClass: arrearsRows.map((row) => ({
      className: row.class_name,
      total: roundMoney(row.total),
    })),
    recentPayments: recentRows.map(mapPayment),
  };
}

export async function getStudentProfile(studentId) {
  const [rows] = await pool.query(
    `SELECT s.id, s.nisn, s.name, s.class_name, s.phone, s.status, u.email
       FROM students s
       LEFT JOIN users u ON u.student_id = s.id
      WHERE s.id = ? LIMIT 1`,
    [studentId],
  );
  if (!rows[0]) return null;
  const row = rows[0];
  return {
    id: row.id,
    nisn: row.nisn,
    name: row.name,
    className: row.class_name,
    phone: row.phone,
    status: row.status,
    email: row.email,
  };
}

export async function getStudentDashboard(studentId) {
  const period = await getCurrentPeriod();
  const bills = await listStudentBills(studentId, {
    academicYear: period.academic_year,
    semester: period.semester,
  });
  const payments = await listPayments(
    { page: 1, limit: 5 },
    { forceStudentId: studentId },
  );
  const profile = await getStudentProfile(studentId);

  const totalAmount = roundMoney(
    bills.reduce((sum, bill) => sum + (bill.amount - bill.discount), 0),
  );
  const totalPaid = roundMoney(bills.reduce((sum, bill) => sum + bill.paidAmount, 0));
  const remaining = roundMoney(bills.reduce((sum, bill) => sum + bill.remaining, 0));

  return {
    profile,
    period: {
      academicYear: period.academic_year,
      semester: period.semester,
      label: `${period.semester} ${period.academic_year}`,
    },
    stats: {
      totalAmount,
      totalPaid,
      remaining,
      paidBills: bills.filter((bill) => bill.status === 'lunas').length,
      totalBills: bills.length,
      outstandingBills: bills.filter((bill) => bill.remaining > 0).length,
    },
    bills,
    recentPayments: payments.items,
  };
}
