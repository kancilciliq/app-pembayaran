import { useCallback, useEffect, useMemo, useState } from 'react';
import { Printer, BookOpenCheck, FileSpreadsheet, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { printArea, formatDate } from '../utils/format.js';

const persen = (h, total) => (total ? `${Math.round((h / total) * 100)}%` : '-');
const dua = (n) => String(n).padStart(2, '0');
const tgl = (d) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;

export function RekapMapel() {
  const toast = useToast();
  const { settings } = useSettings();
  const { user } = useAuth();
  const wali = user?.role === 'wali_kelas';

  const awal = useMemo(() => { const d = new Date(); return tgl(new Date(d.getFullYear(), d.getMonth(), 1)); }, []);
  const akhir = useMemo(() => tgl(new Date()), []);

  const [filter, setFilter] = useState({
    mulai: awal,
    akhir,
    kelas: wali ? (user?.kelas || 'Semua') : 'Semua',
    mapel_id: '',
  });
  const [tab, setTab] = useState('siswa'); // 'siswa' | 'sesi' | 'bulanan'
  const [bulan, setBulan] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${dua(d.getMonth() + 1)}`;
  });
  const [ringkas, setRingkas] = useState([]);
  const [sesi, setSesi] = useState([]);
  const [bulanan, setBulanan] = useState(null);
  const [mapelList, setMapelList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hapusSesi, setHapusSesi] = useState(null);
  const [menghapus, setMenghapus] = useState(false);

  useEffect(() => {
    api.get('/mapel/aktif').then((r) => setMapelList(r.data || [])).catch(() => {});
    api.get('/students/classes').then((r) => setKelasList(r.data || [])).catch(() => {});
  }, []);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'bulanan') {
        const params = { bulan };
        if (filter.kelas && filter.kelas !== 'Semua') params.kelas = filter.kelas;
        const res = await api.get('/presensi/rekap-bulanan', params);
        setBulanan(res.data || null);
        return;
      }
      const params = { mulai: filter.mulai, akhir: filter.akhir };
      if (filter.mapel_id) params.mapel_id = filter.mapel_id;
      if (filter.kelas && filter.kelas !== 'Semua') params.kelas = filter.kelas;
      const [a, b] = await Promise.all([
        api.get('/presensi/rekap-mapel', params),
        api.get('/presensi/rekap-mapel/sesi', params),
      ]);
      setRingkas(a.data || []);
      setSesi(b.data || []);
    } catch (err) {
      toast.error(err.message || 'Gagal memuat rekap.');
    } finally { setLoading(false); }
  }, [filter, tab, bulan, toast]);

  useEffect(() => { muat(); }, [muat]);

  const unduhExcel = async () => {
    try {
      const params = { bulan };
      if (filter.kelas && filter.kelas !== 'Semua') params.kelas = filter.kelas;
      await api.download('/presensi/rekap-bulanan.xlsx', params, 'Rekap_Bulanan.xlsx');
    } catch (err) {
      toast.error(err.message || 'Gagal mengunduh Excel.');
    }
  };

  const hapusPertemuan = async () => {
    if (!hapusSesi) return;
    setMenghapus(true);
    try {
      const res = await api.delete('/presensi/rekap-mapel/sesi', {
        tanggal: hapusSesi.tanggal,
        jam: hapusSesi.jam,
        kelas: hapusSesi.kelas,
        mapel_id: hapusSesi.mapel_id,
        guru_id: hapusSesi.guru_id,
      });
      toast.success(res.message || 'Presensi pertemuan dihapus.');
      setHapusSesi(null);
      await muat();
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus pertemuan.');
    } finally {
      setMenghapus(false);
    }
  };

  const ubah = (e) => setFilter((f) => ({ ...f, [e.target.name]: e.target.value }));

  const mapelNama = mapelList.find((m) => String(m.id) === String(filter.mapel_id))?.nama || 'Semua mata pelajaran';
  const schoolName = settings?.name || 'ADIMAS Aplikasi Digital Madrasah';

  return (
    <div className="page-stack">
      <div className="print-header only-print">
        <h2>{schoolName}</h2>
        <strong>{tab === 'bulanan' ? 'REKAP PRESENSI BULANAN' : 'REKAP PRESENSI MATA PELAJARAN'}</strong>
        <span>
          {tab === 'bulanan'
            ? `Bulan ${bulan}`
            : `Periode ${formatDate(filter.mulai)} s.d. ${formatDate(filter.akhir)}`}
        </span>
        <span>Kelas: {filter.kelas === 'Semua' ? 'Semua kelas' : filter.kelas}{tab === 'bulanan' ? '' : ` · ${mapelNama}`}</span>
      </div>

      <section className="panel">
        <div className="panel-head no-print">
          <div>
            <h2>Rekap Mapel</h2>
            <p>H = Hadir · I = Izin · S = Sakit · A = Alpa. Jam pelajaran 1–4 per pertemuan.</p>
          </div>
          <BookOpenCheck size={20} />
        </div>

        <div className="form-grid no-print" style={{ marginBottom: 16 }}>
          {tab === 'bulanan' ? (
            <label className="field"><span>Bulan</span><input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)} /></label>
          ) : (
            <>
              <label className="field"><span>Dari</span><input type="date" name="mulai" value={filter.mulai} max={filter.akhir} onChange={ubah} /></label>
              <label className="field"><span>Sampai</span><input type="date" name="akhir" value={filter.akhir} min={filter.mulai} onChange={ubah} /></label>
            </>
          )}
          <label className="field">
            <span>Kelas</span>
            <select name="kelas" value={filter.kelas} onChange={ubah} disabled={wali}>
              <option value="Semua">Semua Kelas</option>
              {kelasList.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          {tab !== 'bulanan' && (
            <label className="field">
              <span>Mata Pelajaran</span>
              <select name="mapel_id" value={filter.mapel_id} onChange={ubah}>
                <option value="">Semua Mata Pelajaran</option>
                {mapelList.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
              </select>
            </label>
          )}
        </div>

        <div className="segmented no-print" style={{ marginBottom: 16 }}>
          <button type="button" className={tab === 'siswa' ? 'is-active' : ''} onClick={() => setTab('siswa')}>Ringkasan per Siswa</button>
          <button type="button" className={tab === 'sesi' ? 'is-active' : ''} onClick={() => setTab('sesi')}>Rincian per Pertemuan</button>
          <button type="button" className={tab === 'bulanan' ? 'is-active' : ''} onClick={() => setTab('bulanan')}>Rekap Bulanan</button>
          {tab === 'bulanan' ? (
            <button type="button" className="button button-ghost button-sm" onClick={unduhExcel} disabled={!bulanan || bulanan.siswa?.length === 0}>
              <FileSpreadsheet size={16} /> Cetak Excel
            </button>
          ) : (
            <button type="button" className="button button-ghost button-sm" onClick={() => printArea()} disabled={ringkas.length === 0}>
              <Printer size={16} /> Cetak
            </button>
          )}
        </div>

        {loading ? (
          <Loading label="Memuat rekap..." />
        ) : tab === 'siswa' ? (
          ringkas.length === 0 ? <EmptyState title="Belum ada data" /> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>No</th><th>NISN</th><th>Nama</th><th>Kelas</th><th>H</th><th>I</th><th>S</th><th>A</th><th>Total Jam</th><th>% Hadir</th></tr>
                </thead>
                <tbody>
                  {ringkas.map((r, i) => (
                    <tr key={r.nisn}>
                      <td>{i + 1}</td>
                      <td className="mono">{r.nisn}</td>
                      <td>{r.name}</td>
                      <td>{r.kelas}</td>
                      <td>{r.h}</td><td>{r.i}</td><td>{r.s}</td><td>{r.a}</td>
                      <td>{r.total}</td>
                      <td>{persen(r.h, r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'bulanan' ? (
          !bulanan || bulanan.siswa.length === 0 ? <EmptyState title="Belum ada data bulan ini" /> : (
            <>
              {bulanan.sementara && (
                <p className="no-print" style={{ marginBottom: 8 }}>
                  Hari ini belum melewati jam pulang, jadi rekap hari ini masih sementara.
                </p>
              )}
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No</th><th>NISN</th><th>Nama</th><th>Kelas</th>
                      {bulanan.hari.map((h) => <th key={h.tanggal} title={formatDate(h.tanggal)}>{h.hari}</th>)}
                      <th className="col-h">H</th><th className="col-i">I</th><th className="col-s">S</th><th className="col-a">A</th><th className="col-total">Total</th><th>% Hadir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulanan.siswa.map((s, i) => (
                      <tr key={s.nisn}>
                        <td>{i + 1}</td>
                        <td className="mono">{s.nisn}</td>
                        <td>{s.name}</td>
                        <td>{s.kelas}</td>
                        {s.harian.map((st, j) => <td key={`${s.nisn}-${j}`}>{st}</td>)}
                        <td className="col-h">{s.h}</td><td className="col-i">{s.i}</td><td className="col-s">{s.s}</td><td className="col-a">{s.a}</td>
                        <td className="col-total">{s.total}</td>
                        <td>{s.persen === null ? '-' : `${Math.round(s.persen * 100)}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : (
          sesi.length === 0 ? <EmptyState title="Belum ada pertemuan." /> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Tanggal</th><th>Jam</th><th>Kelas</th><th>Mata Pelajaran</th><th>H</th><th>I</th><th>S</th><th>A</th><th className="align-right">Aksi</th></tr>
                </thead>
                <tbody>
                  {sesi.map((s) => (
                    <tr key={`${s.tanggal}-${s.jam}-${s.kelas}-${s.mapel_id}-${s.guru_id}`}>
                      <td>{formatDate(s.tanggal)}</td>
                      <td>{s.jam}</td>
                      <td>{s.kelas}</td>
                      <td>{s.mapel || '-'}</td>
                      <td>{s.h}</td><td>{s.i}</td><td>{s.s}</td><td>{s.a}</td>
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="icon-button danger"
                            title="Hapus pertemuan"
                            aria-label={`Hapus presensi ${s.mapel || 'mapel'} kelas ${s.kelas} tanggal ${formatDate(s.tanggal)} jam ${s.jam}`}
                            onClick={() => setHapusSesi(s)}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </section>

      <ConfirmDialog
        open={Boolean(hapusSesi)}
        onClose={() => { if (!menghapus) setHapusSesi(null); }}
        onConfirm={hapusPertemuan}
        loading={menghapus}
        title="Hapus presensi pertemuan?"
        confirmLabel="Hapus Pertemuan"
        message={hapusSesi
          ? `Presensi ${hapusSesi.mapel || 'mata pelajaran'} kelas ${hapusSesi.kelas} tanggal ${formatDate(hapusSesi.tanggal)} jam ke-${hapusSesi.jam} akan dihapus permanen. Rekap akan dihitung ulang setelah penghapusan.`
          : ''}
      />
    </div>
  );
}
