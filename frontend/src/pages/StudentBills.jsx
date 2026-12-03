import { useState } from 'react';
import { Eye, Printer, ReceiptText } from 'lucide-react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { Badge } from '../components/Badge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { Modal } from '../components/Modal.jsx';
import { Receipt } from '../components/Receipt.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { formatCurrency, formatDate, printArea } from '../utils/format.js';

export function StudentBills() {
  const toast = useToast();
  const { settings } = useSettings();
  const { data, loading, error, reload } = useApi('/me/bills');
  const paymentsApi = useApi('/me/payments?limit=100');
  const [status, setStatus] = useState('');
  const [semester, setSemester] = useState('');
  const [detail, setDetail] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const payload = data?.data;
  const allBills = payload?.items || [];
  const payments = paymentsApi.data?.data?.items || [];
  const stats = payload?.stats;

  const semesters = Array.from(new Set(allBills.map((bill) => bill.periodLabel)));
  const bills = allBills.filter(
    (bill) =>
      (!status || bill.status === status) &&
      (!semester || bill.periodLabel === semester),
  );

  async function openReceipt(paymentId) {
    try {
      const response = await api.get(`/payments/${paymentId}`);
      setReceipt(response.data);
    } catch (requestError) {
      toast.error(requestError.message);
    }
  }

  if (loading && !payload) return <Loading label="Memuat tanggungan..." />;

  if (error && !payload) {
    return (
      <div className="panel error-state">
        <strong>Tanggungan gagal dimuat</strong>
        <p>{error.message}</p>
        <button type="button" className="button button-primary" onClick={() => reload()}>
          Coba lagi
        </button>
      </div>
    );
  }

  if (!payload) return null;

  const billPayments = detail
    ? payments.filter((payment) => String(payment.billId) === String(detail.id))
    : [];

  return (
    <div className="page-stack">
      <section className="stats-grid stats-grid-4">
        <StatCard
          variant="outline"
          label="Total Tagihan"
          value={stats ? formatCurrency(stats.totalAmount) : '—'}
          hint={`${stats?.totalBills || 0} tagihan periode aktif`}
          icon={ReceiptText}
        />
        <StatCard
          variant="outline"
          label="Sudah Dibayar"
          value={stats ? formatCurrency(stats.totalPaid) : '—'}
          hint="Akumulasi pembayaran tunai"
          icon={ReceiptText}
        />
        <StatCard
          variant="outline"
          label="Sisa Tanggungan"
          value={stats ? formatCurrency(stats.remaining) : '—'}
          hint={stats ? `${stats.outstandingBills} tagihan belum lunas` : 'Memuat...'}
          icon={ReceiptText}
          className="stat-arrears"
        />
        <StatCard
          variant="outline"
          label="Tagihan Lunas"
          value={stats ? `${stats.paidBills}/${stats.totalBills}` : '—'}
          hint="Pada periode aktif"
          icon={ReceiptText}
        />
      </section>

      <section className="panel">
        <div className="panel-head panel-head-wrap">
          <div>
            <h2>Daftar Tanggungan</h2>
            <p>{bills.length} tagihan ditampilkan · {payload.profile?.name}</p>
          </div>
          <div className="toolbar-filters compact-filters">
            <select
              className="select"
              value={semester}
              onChange={(event) => setSemester(event.target.value)}
              aria-label="Filter semester"
            >
              <option value="">Semua semester</option>
              {semesters.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select
              className="select"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label="Filter status"
            >
              <option value="">Semua status</option>
              <option value="belum_bayar">Belum bayar</option>
              <option value="sebagian">Sebagian</option>
              <option value="lunas">Lunas</option>
            </select>
          </div>
        </div>

        {bills.length === 0 ? (
          <EmptyState title="Tidak ada tagihan" message="Tidak ada tagihan yang cocok dengan filter ini." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Jenis Tagihan</th>
                  <th>Semester</th>
                  <th className="align-right">Nominal</th>
                  <th className="align-right">Potongan</th>
                  <th className="align-right">Dibayar</th>
                  <th className="align-right">Sisa</th>
                  <th>Jatuh Tempo</th>
                  <th>Status</th>
                  <th className="align-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => (
                  <tr key={bill.id}>
                    <td><strong>{bill.billType}</strong></td>
                    <td>{bill.periodLabel}</td>
                    <td className="align-right money">{formatCurrency(bill.amount)}</td>
                    <td className="align-right money">
                      {bill.discount > 0 ? `− ${formatCurrency(bill.discount)}` : '—'}
                    </td>
                    <td className="align-right money">{formatCurrency(bill.paidAmount)}</td>
                    <td className="align-right money">{formatCurrency(bill.remaining)}</td>
                    <td>{bill.dueDate ? formatDate(bill.dueDate) : '—'}</td>
                    <td><Badge value={bill.status} /></td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => setDetail(bill)}
                          title="Lihat rincian"
                          aria-label={`Rincian ${bill.billType}`}
                        >
                          <Eye size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Riwayat Pembayaran</h2>
            <p>Semua kuitansi yang tercatat untuk akun ini</p>
          </div>
        </div>

        {payments.length === 0 ? (
          <EmptyState title="Belum ada pembayaran" message="Pembayaran tunai di loket akan muncul di sini." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>No. Kuitansi</th>
                  <th>Jenis</th>
                  <th>Semester</th>
                  <th className="align-right">Jumlah</th>
                  <th className="align-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>{formatDate(payment.paidAt)}</td>
                    <td className="mono">{payment.receiptNumber}</td>
                    <td>{payment.billType}</td>
                    <td>{payment.semester} {payment.academicYear}</td>
                    <td className="align-right money">{formatCurrency(payment.amount)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => openReceipt(payment.id)}
                          title="Lihat / cetak kuitansi"
                          aria-label={`Kuitansi ${payment.receiptNumber}`}
                        >
                          <Printer size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        eyebrow="Rincian tagihan"
        title={detail ? `${detail.billType} · ${detail.periodLabel}` : ''}
        subtitle="Rincian nominal, potongan, dan pembayaran yang sudah tercatat."
        footer={
          <button type="button" className="button button-ghost" onClick={() => setDetail(null)}>
            Tutup
          </button>
        }
      >
        {detail && (
          <div className="stack-16">
            <div className="bill-summary">
              <div>
                <span>Nominal</span>
                <strong>{formatCurrency(detail.amount)}</strong>
              </div>
              <div>
                <span>Potongan</span>
                <strong>{formatCurrency(detail.discount)}</strong>
              </div>
              <div>
                <span>Sudah dibayar</span>
                <strong>{formatCurrency(detail.paidAmount)}</strong>
              </div>
              <div className="highlight">
                <span>Sisa</span>
                <strong>{formatCurrency(detail.remaining)}</strong>
              </div>
            </div>

            <div className="inline-note">
              <div>
                <strong>Status tagihan</strong>
                <span>
                  Jatuh tempo {detail.dueDate ? formatDate(detail.dueDate) : 'belum ditentukan'} ·{' '}
                  {detail.notes || 'Tanpa catatan'}
                </span>
              </div>
              <Badge value={detail.status} />
            </div>

            <div>
              <h3 className="subheading">Pembayaran pada tagihan ini</h3>
              {billPayments.length === 0 ? (
                <EmptyState title="Belum ada pembayaran" message="Belum ada kuitansi untuk tagihan ini." />
              ) : (
                <div className="payment-list">
                  {billPayments.map((payment) => (
                    <div className="payment-list-row" key={payment.id}>
                      <div>
                        <strong>{payment.receiptNumber}</strong>
                        <span>{formatDate(payment.paidAt)} · {payment.cashierName}</span>
                      </div>
                      <strong className="money">{formatCurrency(payment.amount)}</strong>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => openReceipt(payment.id)}
                        title="Lihat kuitansi"
                      >
                        <Printer size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        eyebrow="Bukti pembayaran"
        title="Kuitansi Pembayaran"
        subtitle="Simpan atau cetak bukti ini untuk arsip keluarga."
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={() => setReceipt(null)}>
              Tutup
            </button>
            <button type="button" className="button button-primary" onClick={() => printArea('receipt')}>
              <Printer size={18} />
              Cetak Kuitansi
            </button>
          </>
        }
      >
        <Receipt payment={receipt} settings={settings} />
      </Modal>
    </div>
  );
}
