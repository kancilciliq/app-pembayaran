import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, BookOpenCheck, Printer, ReceiptText, Wallet } from 'lucide-react';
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

export function StudentDashboard() {
  const toast = useToast();
  const { settings } = useSettings();
  const { data, loading, error, reload } = useApi('/me/dashboard');
  const dashboard = data?.data;
  const [receipt, setReceipt] = useState(null);

  async function openReceipt(paymentId) {
    try {
      const payload = await api.get(`/payments/${paymentId}`);
      setReceipt(payload.data);
    } catch (requestError) {
      toast.error(requestError.message);
    }
  }

  if (loading && !dashboard) return <Loading label="Memuat ringkasan tanggungan..." />;

  if (error && !dashboard) {
    return (
      <div className="panel error-state">
        <strong>Dashboard belum bisa dimuat</strong>
        <p>{error.message}</p>
        <button type="button" className="button button-primary" onClick={() => reload()}>
          Coba lagi
        </button>
      </div>
    );
  }

  if (!dashboard) return null;

  const { profile, stats, bills, recentPayments, period } = dashboard;
  const paidPercent =
    stats.totalAmount > 0 ? Math.round((stats.totalPaid / stats.totalAmount) * 100) : 0;
  const outstanding = bills.filter((bill) => bill.remaining > 0).slice(0, 5);
  const firstName = profile?.name?.split(' ')[0] || 'Siswa';

  return (
    <div className="page-stack">
      <section className={`student-hero ${stats.remaining > 0 ? 'has-debt' : 'is-clear'}`}>
        <div className="student-hero-copy">
          <span className="eyebrow light">Semester {period.semester} {period.academicYear}</span>
          <h2>Halo, {firstName}.</h2>
          <p>
            {stats.remaining > 0
              ? `Masih ada ${stats.outstandingBills} tagihan yang perlu diselesaikan. Pembayaran dilakukan tunai di loket sekolah.`
              : 'Semua tagihan periode ini sudah lunas. Terima kasih atas pembayaran tepat waktu.'}
          </p>
          <Link to="/portal/tanggungan" className="button button-gold">
            Lihat tanggungan
            <ArrowRight size={18} />
          </Link>
        </div>
        <div className="student-hero-amount">
          <span>Sisa tanggungan</span>
          <strong>{formatCurrency(stats.remaining)}</strong>
          <small>{profile?.className} · NISN {profile?.nisn}</small>
        </div>
      </section>

      <section className="stats-grid stats-grid-4">
        <StatCard
          variant="outline"
          label="Total Tagihan"
          value={formatCurrency(stats.totalAmount)}
          hint={`${stats.totalBills} tagihan periode ini`}
          icon={ReceiptText}
        />
        <StatCard
          variant="outline"
          label="Sudah Dibayar"
          value={formatCurrency(stats.totalPaid)}
          hint={`${paidPercent}% dari total tagihan`}
          icon={Wallet}
        />
        <StatCard
          variant="outline"
          label="Tagihan Lunas"
          value={`${stats.paidBills}/${stats.totalBills}`}
          hint="Tagihan selesai"
          icon={BadgeCheck}
        />
        <StatCard
          variant="outline"
          label="Status Siswa"
          value={profile?.status === 'beasiswa' ? 'Beasiswa' : 'Reguler'}
          hint={profile?.status === 'beasiswa' ? 'Berhak atas keringanan' : 'Tagihan penuh'}
          icon={BookOpenCheck}
        />
      </section>

      <section className="panel progress-panel">
        <div className="panel-head">
          <div>
            <h2>Progres Pembayaran</h2>
            <p>Perbandingan yang sudah dibayar dan sisa tanggungan</p>
          </div>
          <strong className="progress-percent">{paidPercent}%</strong>
        </div>
        <div className="payment-progress">
          <div className="payment-progress-bar" style={{ width: `${Math.min(paidPercent, 100)}%` }} />
        </div>
        <div className="progress-legend">
          <span><i className="dot-paid" /> Dibayar {formatCurrency(stats.totalPaid)}</span>
          <span><i className="dot-due" /> Sisa {formatCurrency(stats.remaining)}</span>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Tagihan Perlu Diselesaikan</h2>
            <p>{stats.outstandingBills} tagihan belum lunas</p>
          </div>
          <Link to="/portal/tanggungan" className="text-link">
            Lihat semua
          </Link>
        </div>

        {outstanding.length === 0 ? (
          <EmptyState
            icon={BadgeCheck}
            title="Tidak ada tunggakan"
            message="Semua tagihan pada periode aktif sudah lunas."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Jenis Tagihan</th>
                  <th>Semester</th>
                  <th className="align-right">Sisa</th>
                  <th>Jatuh Tempo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {outstanding.map((bill) => (
                  <tr key={bill.id}>
                    <td><strong>{bill.billType}</strong></td>
                    <td>{bill.periodLabel}</td>
                    <td className="align-right money">{formatCurrency(bill.remaining)}</td>
                    <td>{bill.dueDate ? formatDate(bill.dueDate) : '—'}</td>
                    <td><Badge value={bill.status} /></td>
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
            <h2>Pembayaran Terakhir</h2>
            <p>Kuitansi yang tercatat di loket</p>
          </div>
        </div>

        {recentPayments.length === 0 ? (
          <EmptyState title="Belum ada pembayaran" message="Kuitansi akan muncul setelah pembayaran dicatat bendahara." />
        ) : (
          <div className="payment-list">
            {recentPayments.map((payment) => (
              <div className="payment-list-row" key={payment.id}>
                <div>
                  <strong>{payment.billType}</strong>
                  <span>{payment.receiptNumber} · {formatDate(payment.paidAt)}</span>
                </div>
                <strong className="money">{formatCurrency(payment.amount)}</strong>
                <button type="button" className="icon-button" onClick={() => openReceipt(payment.id)} title="Lihat kuitansi">
                  <Printer size={17} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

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
