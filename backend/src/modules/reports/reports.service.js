import { pool } from '../../config/db.js';
import { paymentSummary, paymentSelect, buildPaymentFilters, mapPayment } from '../payments/payments.service.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';

export async function getPaymentReport(query, { paginate = false } = {}) {
  const params = [];
  const where = buildPaymentFilters(query, params, { excludeVoided: true });

  let meta = null;
  let pagingClause = '';
  const pagingParams = [];

  if (paginate) {
    const { page, limit, offset } = parsePagination(query);
    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
         FROM payments p
         JOIN bills b ON b.id = p.bill_id
         JOIN students s ON s.id = b.student_id
         ${where}`,
      params,
    );
    meta = buildPaginationMeta(countRows[0].total, page, limit);
    pagingClause = 'LIMIT ? OFFSET ?';
    pagingParams.push(limit, offset);
  }

  const [rows] = await pool.query(
    `${paymentSelect} ${where}
     ORDER BY p.paid_at ASC, p.id ASC
     ${pagingClause}`,
    [...params, ...pagingParams],
  );

  const result = {
    items: rows.map(mapPayment),
    summary: await paymentSummary(query),
  };
  if (paginate) result.meta = meta;
  return result;
}
