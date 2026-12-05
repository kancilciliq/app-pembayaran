import { asyncHandler } from '../../utils/asyncHandler.js';
import { addSheet, createWorkbook, sendWorkbook } from '../../utils/excel.js';
import { getPaymentReport } from './reports.service.js';

export const payments = asyncHandler(async (req, res) => {
  const data = await getPaymentReport(req.query, { paginate: true });
  res.json({ success: true, data });
});

export const paymentsExcel = asyncHandler(async (req, res) => {
  const report = await getPaymentReport(req.query);
  const workbook = createWorkbook();
  const worksheet = addSheet(workbook, {
    name: 'Rekap Pembayaran',
    columns: [
      { header: 'Tanggal', key: 'paidAt', width: 14, numFmt: 'yyyy-mm-dd' },
      { header: 'No. Kuitansi', key: 'receiptNumber', width: 18 },
      { header: 'NISN', key: 'nisn', width: 16, numFmt: '@' },
      { header: 'Nama Siswa', key: 'studentName', width: 30 },
      { header: 'Kelas', key: 'className', width: 12 },
      { header: 'Jenis Tagihan', key: 'billType', width: 20 },
      { header: 'Semester', key: 'semester', width: 12 },
      { header: 'Tahun Ajaran', key: 'academicYear', width: 14 },
      { header: 'Jumlah', key: 'amount', width: 18, numFmt: '#,##0' },
      { header: 'Petugas', key: 'cashierName', width: 22 },
    ],
    rows: report.items,
    emptyMessage: 'Tidak ada transaksi pada filter ini.',
  });

  const totalRow = worksheet.addRow({
    receiptNumber: 'TOTAL',
    amount: report.summary.totalAmount,
  });
  totalRow.font = { bold: true };

  const stamp = new Date().toISOString().slice(0, 10);
  await sendWorkbook(workbook, res, `rekap-pembayaran-${stamp}.xlsx`);
});
