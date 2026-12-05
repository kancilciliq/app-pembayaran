import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { StatCard } from '../components/StatCard.jsx';
import { Badge } from '../components/Badge.jsx';
import { Loading } from '../components/Loading.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { formatCurrency, formatDate, initials } from '../utils/format.js';

export function DashboardAdmin() {
  const { data, loading, error, reload } = useApi('/dashboard');
  const dashboard = data?.data;

  if (loading && !dashboard) return <Loading label="Menghitung ringkasan pembayaran..." />;

  if (error && !dashboard) {
    return (
      <div className="panel error-state">
        <strong>Ringkasan belum bisa dimuat</strong>
        <p>{error.message}</p>
        <button type="button" className="button button-primary" onClick={() => reload()}>
          Coba lagi
        </button>
      </div>
    );
  }

  if (!dashboard) return null;

  const { stats, monthlyIncome, arrearsByClass, recentPayments } = dashboard;
  const maxIncome = Math.max(...monthlyIncome.map((item) => item.total), 1);
  const maxArrears = Math.max(...arrearsByClass.map((item) => item.total), 1);

  return (
    <div className="page-stack">
      <section className="stats-grid">
        <StatCard
          variant="dark"
          label="Total Pemasukan"
          value={formatCurrency(stats.totalIncome)}
          hint={`${stats.incomeTransactions} transaksi tunai tercatat`}
          icon={ArrowUpRight}
        />
        <StatCard
          variant="light"
          label="Total Tunggakan"
          value={formatCurrency(stats.totalArrears)}
          hint={`${stats.arrearsStudents} siswa masih memiliki sisa tagihan`}
          icon={ArrowDownRight}
          className="stat-arrears"
        />
        <StatCard
          variant="outline"
          label="Siswa Terdaftar"
          value={stats.studentsTotal}
          hint={
            stats.graduatedStudents > 0
              ? `${stats.scholarshipStudents} beasiswa`
              : `${stats.scholarshipStudents} siswa beasiswa`
          }
          icon={Users}
        />
        <StatCard
          variant="outline"
          label="Tagihan Lunas"
          value={`${stats.paidPercentage}%`}
          hint={`${stats.paidBills} dari ${stats.totalBills} tagihan`}
          icon={BadgeCheck}
        />
      </section>

      <section className="dashboard-charts">
        <div className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h2>Pemasukan Bulanan</h2>
              <p>Pembayaran diterima per bulan, semester ini</p>
            </div>
            <span className="tag tag-gold">Tunai</span>
          </div>

          {monthlyIncome.every((item) => item.total === 0) ? (
            <EmptyState
              icon={BarChart3}
              title="Belum ada pemasukan"
              message="Grafik akan terisi setelah pembayaran pertama dicatat."
            />
          ) : (
            <div className="bar-chart" role="img" aria-label="Grafik pemasukan bulanan">
              {monthlyIncome.map((item) => (
                <div className="bar-column" key={item.key}>
                  <span className="bar-value">
                    {item.total > 0 ? formatCurrency(item.total, { compact: true }) : ''}
                  </span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ height: `${Math.max((item.total / maxIncome) * 100, item.total > 0 ? 4 : 0)}%` }}
                      title={`${item.label}: ${formatCurrency(item.total)}`}
                    />
                  </div>
                  <span className="bar-label">{item.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel arrears-panel">
          <div className="panel-head">
            <div>
              <h2>Tunggakan per Kelas</h2>
              <p>Sisa tagihan yang belum dibayar</p>
            </div>
            <TrendingUp size={19} />
          </div>

          {arrearsByClass.length === 0 ? (
            <EmptyState title="Tidak ada tunggakan" message="Semua tagihan periode ini sudah lunas." />
          ) : (
            <div className="progress-list">
              {arrearsByClass.slice(0, 6).map((item) => (
                <div className="progress-row" key={item.className}>
                  <span className="progress-label">{item.className}</span>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.max((item.total / maxArrears) * 100, 3)}%` }}
                    />
                  </div>
                  <strong>{formatCurrency(item.total, { compact: true })}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Pembayaran Terakhir</h2>
            <p>Transaksi terbaru yang tercatat</p>
          </div>
          <Link to="/admin/pembayaran" className="text-link">
            Lihat semua
          </Link>
        </div>

        {recentPayments.length === 0 ? (
          <EmptyState title="Belum ada pembayaran" message="Catat pembayaran tunai dari menu Pembayaran." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Siswa</th>
                  <th>Jenis</th>
                  <th>Tanggal</th>
                  <th className="align-right">Jumlah</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <div className="person-cell">
                        {/* <span className="table-avatar">{initials(payment.studentName)}</span> */}
                        <div>
                          <strong>{payment.studentName}</strong>
                          <span>
                            {payment.className} · {payment.nisn}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>{payment.billType}</td>
                    <td>{formatDate(payment.paidAt)}</td>
                    <td className="align-right money">{formatCurrency(payment.amount)}</td>
                    <td>
                      <Badge value="lunas" label="Diterima" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
