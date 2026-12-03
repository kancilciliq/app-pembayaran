import { pool } from '../../config/db.js';
import { paymentSummary, paymentSelect, buildPaymentFilters, mapPayment } from '../payments/payments.service.js';

export async function getPaymentReport(query) {
  const params = [];
  const where = buildPaymentFilters(query, params, { excludeVoided: true });

  const [rows] = await pool.query(
    `${paymentSelect} ${where}
     ORDER BY p.paid_at ASC, p.id ASC`,
    params,
  );

  return {
    items: rows.map(mapPayment),
    summary: await paymentSummary(query),
  };
}
