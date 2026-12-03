export const roundMoney = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export function billStatus({ amount, discount, paidAmount }) {
  const remaining = roundMoney(toNumber(amount) - toNumber(discount) - toNumber(paidAmount));
  if (remaining <= 0.009) return 'lunas';
  if (toNumber(paidAmount) > 0) return 'sebagian';
  return 'belum_bayar';
}

export const BILL_STATUS_LABEL = {
  lunas: 'Lunas',
  sebagian: 'Sebagian',
  belum_bayar: 'Belum bayar',
};

export function mapBillRow(row) {
  const amount = toNumber(row.amount);
  const discount = toNumber(row.discount);
  const paidAmount = toNumber(row.paid_amount);
  const remaining = Math.max(0, roundMoney(amount - discount - paidAmount));
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    nisn: row.nisn,
    className: row.class_name,
    studentStatus: row.student_status,
    billTypeId: row.bill_type_id,
    billType: row.bill_type,
    academicYear: row.academic_year,
    semester: row.semester,
    periodLabel: `${row.semester} ${row.academic_year}`,
    amount,
    discount,
    paidAmount,
    remaining,
    status: billStatus({ amount, discount, paidAmount }),
    dueDate: row.due_date,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export function formatDateOnly(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}
