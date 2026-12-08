import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Printer } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { formatDateTime } from '../utils/format.js';
import { printArea } from '../utils/format.js';

function tgl(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function RekapScan() {
  const toast = useToast();
  const { settings } = useSettings();
  const { user } = useAuth();
  const wali = user?.role === 'wali_kelas';
  const today = useMemo(() => tgl(new Date()), []);
  const [filter, setFilter] = useState({
    startDate: today,
    endDate: today,
    kelas: wali ? (user?.kelas || 'Semua') : 'Semua',
  });
  const [rows, setRows] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/students/classes').then((res) => setKelasList(res.data || [])).catch(() => {});
  }, []);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const params = { startDate: filter.startDate, endDate: filter.endDate };
      if (filter.kelas !== 'Semua') params.kelas = filter.kelas;
      const res = await api.get('/presensi/rekap-scan', params);
      setRows(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Gagal memuat rekap.');
    } finally { setLoading(false); }
  }, [filter, toast]);

  useEffect(() => { muat(); }, [muat]);

  function update(patch) { setFilter((prev) => ({ ...prev, ...patch })); }

  const sudahTercatat = rows.filter((item) => item.status !== 'Belum Scan');
  const belumScan = rows.filter((item) => item.status === 'Belum Scan');
  const tepatWaktu = sudahTercatat.filter((item) => item.status === 'Tepat Waktu').length;
  const terlambat = sudahTercatat.filter((item) => item.status === 'Terlambat').length;

  const schoolName = settings?.name || 'ADIMAS Aplikasi Digital Madrasah';

  return (
    <div className="page-stack">
      <div className="print-header only-print">
        <h2>{schoolName}</h2>
        <p>{settings?.address || ''}</p>
        <strong>Rekapitulasi Scan Presensi</strong>
        <span>{filter.startDate} s.d. {filter.endDate}</span>
        <span>Kelas: {filter.kelas}</span>
      </div>

      <section className="panel">
        <div className="panel-head no-print">
          <div>
            <h2>Rekapitulasi Scan Presensi</h2>
            <p>Scan masuk/pulang, tepat waktu/terlambat, dan siswa belum scan.</p>
          </div>
          <ClipboardList size={20} />
        </div>

        <div className="form-grid no-print" style={{ marginBottom: 16 }}>
          <label className="field">
            <span>Dari Tanggal</span>
            <input type="date" value={filter.startDate} max={filter.endDate} onChange={(e) => update({ startDate: e.target.value })} />
          </label>
          <label className="field">
            <span>Sampai Tanggal</span>
            <input type="date" value={filter.endDate} min={filter.startDate} onChange={(e) => update({ endDate: e.target.value })} />
          </label>
          <label className="field">
            <span>Kelas</span>
            <select value={filter.kelas} onChange={(e) => update({ kelas: e.target.value })} disabled={wali}>
              <option value="Semua">Semua Kelas</option>
              {kelasList.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          <div className="form-actions" style={{ alignSelf: 'end' }}>
            <button type="button" className="button button-primary" onClick={() => printArea()} disabled={rows.length === 0}>
              <Printer size={18} /> Cetak
            </button>
          </div>
        </div>

        <div className="stats-grid stats-grid-4 no-print" style={{ marginBottom: 16 }}>
          <div className="stat-card"><div className="stat-head"><span>Total Kehadiran</span></div><strong className="stat-value">{sudahTercatat.length}</strong></div>
          <div className="stat-card"><div className="stat-head"><span>Tepat Waktu</span></div><strong className="stat-value">{tepatWaktu}</strong></div>
          <div className="stat-card"><div className="stat-head"><span>Terlambat</span></div><strong className="stat-value">{terlambat}</strong></div>
          <div className="stat-card"><div className="stat-head"><span>Belum Scan</span></div><strong className="stat-value">{belumScan.length}</strong></div>
        </div>

        {loading ? (
          <Loading label="Memuat rekap..." />
        ) : rows.length === 0 ? (
          <EmptyState title="Belum ada data" message="Tidak ada siswa untuk filter ini." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Waktu Masuk</th>
                  <th>Waktu Pulang</th>
                  <th>NISN</th>
                  <th>Nama Siswa</th>
                  <th>Kelas</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item, index) => (
                  <tr key={`${item.nisn}-${item.id ?? index}`}>
                    <td>{index + 1}</td>
                    <td>{item.waktuMasuk ? formatDateTime(item.waktuMasuk) : '-'}</td>
                    <td>{item.waktuPulang ? formatDateTime(item.waktuPulang) : '-'}</td>
                    <td className="mono">{item.nisn}</td>
                    <td>{item.name}</td>
                    <td>{item.className}</td>
                    <td>
                      <span className={`badge badge-${item.status === 'Tepat Waktu' ? 'reguler' : item.status === 'Terlambat' ? 'beasiswa' : 'neutral'}`}>
                        {item.status}
                      </span>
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
