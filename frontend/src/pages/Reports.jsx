import { useMemo, useState } from 'react';
import { Download, Printer, ReceiptText, TrendingUp, Users, Wallet, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { formatCurrency, formatDate, monthLabel, printArea } from '../utils/format.js';

export function Reports() {
  const toast = useToast();
  const { settings } = useSettings();
  const [month, setMonth] = useState('');
  const [className, setClassName] = useState('');
  const [billTypeId, setBillTypeId] = useState('');
  const [page, setPage] = useState(1);

  const filterParams = useMemo(() => {
    const params = {};
    if (month) params.month = month;
    if (className) params.className = className;
    if (billTypeId) params.billTypeId = billTypeId;
    params.page = String(page);
    return params;
  }, [month, className, billTypeId, page]);

  const query = new URLSearchParams(filterParams).toString();
  const { data, loading, error, reload } = useApi(`/reports/payments${query ? `?${query}` : ''}`);
  const classesApi = useApi('/students/classes');
  const typesApi = useApi('/bill-types');

  const report = data?.data;
  const items = report?.items || [];
  const summary = report?.summary;
  const meta = report?.meta;
  const classes = classesApi.data?.data || [];
  const types = typesApi.data?.data || [];
  const selectedType = types.find((type) => String(type.id) === String(billTypeId));

  async function downloadExcel() {
    try {
      await api.download(
        '/reports/payments.xlsx',
        filterParams,
        `rekap-pembayaran-${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
      toast.success('Rekap Excel berhasil diunduh.');
    } catch (requestError) {
      toast.error(requestError.message);
    }
  }

  return (
    <div className="page-stack">
      <div className="toolbar report-noprint">
        <div className="toolbar-filters">
          <div className="month-field">
            <input
              type="month"
              className="select"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              aria-label="Filter bulan rekap"
            />
            {month && (
              <button type="button" className="icon-button" onClick={() => setMonth('')} aria-label="Hapus filter bulan">
                <X size={16} />
              </button>
            )}
          </div>
          <select
            className="select"
            value={className}
            onChange={(event) => setClassName(event.target.value)}
            aria-label="Filter kelas rekap"
          >
            <option value="">Semua kelas</option>
            {classes.map((item) => (
              <option key={item} value={item}>
                Kelas {item}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={billTypeId}
            onChange={(event) => setBillTypeId(event.target.value)}
            aria-label="Filter jenis rekap"
          >
            <option value="">Semua jenis</option>
            {types.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="toolbar-actions">
          <button type="button" className="button button-ghost" onClick={downloadExcel}>
            <Download size={18} />
            Unduh Excel
          </button>
          <button type="button" className="button button-primary" onClick={() => printArea('report')}>
            <Printer size={18} />
            Cetak Rekap
          </button>
        </div>
      </div>

      <section className="stats-grid stats-grid-4 report-noprint">
        <StatCard
          variant="outline"
          label="Transaksi"
          value={summary ? summary.transactionCount : '—'}
          hint={monthLabel(month)}
          icon={ReceiptText}
        />
        <StatCard
          variant="outline"
          label="Total Pemasukan"
          value={summary ? formatCurrency(summary.totalAmount) : '—'}
          hint="Pembayaran tunai"
          icon={Wallet}
        />
        <StatCard
          variant="outline"
          label="Siswa Membayar"
          value={summary ? summary.studentCount : '—'}
          hint="Siswa unik"
          icon={Users}
        />
        <StatCard
          variant="outline"
          label="Rata-rata"
          value={summary ? formatCurrency(summary.averageAmount) : '—'}
          hint="Per transaksi"
          icon={TrendingUp}
        />
      </section>

      <section className="panel report-print">
        <div className="print-header only-print">
          <h2>{settings?.name || 'SMP Negeri 2 Harapan'}</h2>
          <p>{settings?.address}</p>
          <strong>Rekap Pembayaran</strong>
          <span>
            {monthLabel(month)}
            {className ? ` · Kelas ${className}` : ''}
            {selectedType ? ` · ${selectedType.name}` : ''}
          </span>
        </div>

        <div className="panel-head">
          <div>
            <h2>Rekap Pembayaran</h2>
            <p>{items.length} transaksi · {monthLabel(month)}</p>
          </div>
          <span className="tag tag-gold">{month ? monthLabel(month) : 'Semua periode'}</span>
        </div>

        {loading && items.length === 0 ? (
          <Loading label="Menyusun rekap..." />
        ) : error ? (
          <EmptyState
            title="Rekap gagal dimuat"
            message={error.message}
            action={
              <button type="button" className="button button-ghost" onClick={() => reload()}>
                Coba lagi
              </button>
            }
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="Tidak ada transaksi"
            message="Tidak ada pembayaran yang cocok dengan filter ini."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table report-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>No. Kuitansi</th>
                  <th>NISN</th>
                  <th>Nama Siswa</th>
                  <th>Kelas</th>
                  <th>Jenis</th>
                  <th>Semester</th>
                  <th className="align-right">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDate(item.paidAt)}</td>
                    <td className="mono">{item.receiptNumber}</td>
                    <td className="mono">{item.nisn}</td>
                    <td>
                      <strong>{item.studentName}</strong>
                    </td>
                    <td>{item.className}</td>
                    <td>{item.billType}</td>
                    <td>{item.semester} {item.academicYear}</td>
                    <td className="align-right money">{formatCurrency(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan="7">
                    <strong>Total {items.length} transaksi</strong>
                  </td>
                  <td className="align-right money">
                    <strong>{formatCurrency(summary?.totalAmount || 0)}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {meta && meta.totalPages > 1 && (
          <div className="table-wrap">
            <Pagination meta={meta} onPage={setPage} />
          </div>
        )}
      </section>
    </div>
  );
}
