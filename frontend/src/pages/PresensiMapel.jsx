import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';

const JAM = [1, 2, 3, 4];
const OPSI = [['H', 'Hadir'], ['I', 'Izin'], ['S', 'Sakit'], ['A', 'Alpa']];
const MAX_MUNDUR = 7;
const dua = (n) => String(n).padStart(2, '0');
const tglLokal = (d) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;

export function PresensiMapel() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const basis = user?.role === 'wali_kelas' ? '/wali/mapel' : '/guru/mapel';
  const hariIni = useMemo(() => tglLokal(new Date()), []);
  const batasAwal = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - MAX_MUNDUR);
    return tglLokal(d);
  }, []);

  const [tanggal, setTanggal] = useState(hariIni);
  const [jam, setJam] = useState(1);
  const [info, setInfo] = useState(null);
  const [status, setStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/mapel/sesi/${id}`, { tanggal, jam });
      const data = res.data;
      setInfo(data);
      const awal = {};
      for (const s of data.siswa) {
        awal[s.nisn] = s.status || (tanggal === hariIni && s.hadirPagi ? 'H' : '');
      }
      setStatus(awal);
    } catch (err) {
      setInfo(null);
      toast.error(err.message || 'Gagal memuat data kelas.');
    } finally {
      setLoading(false);
    }
  }, [id, tanggal, jam, hariIni, toast]);

  useEffect(() => { muat(); }, [muat]);

  const pilih = (nisn, nilai) => setStatus((s) => ({ ...s, [nisn]: nilai }));
  const semuaHadir = () =>
    setStatus(Object.fromEntries((info?.siswa || []).map((s) => [s.nisn, 'H'])));

  const hitung = useMemo(() => {
    const h = { H: 0, I: 0, S: 0, A: 0, kosong: 0 };
    for (const s of info?.siswa || []) {
      const v = status[s.nisn];
      if (v) h[v] += 1;
      else h.kosong += 1;
    }
    return h;
  }, [info, status]);

  const simpan = async () => {
    if (hitung.kosong > 0) {
      toast.error(`${hitung.kosong} siswa belum diberi status.`);
      return;
    }
    setSaving(true);
    try {
      const data = info.siswa.map((s) => ({ nisn: s.nisn, status: status[s.nisn] }));
      const res = await api.post(`/mapel/sesi/${id}`, { tanggal, jam: [jam], data });
      toast.success(res.message || `Presensi jam ke-${jam} tersimpan.`);
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan presensi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>
              Presensi {info ? `${info.penugasan.mapel} - Kelas ${info.penugasan.kelas}` : 'Mata Pelajaran'}
            </h2>
            <p>Isi status H / I / S / A untuk setiap siswa pada jam pelajaran yang dipilih.</p>
          </div>
          <Link to={basis} className="button button-ghost">
            <ArrowLeft size={16} /> Kembali
          </Link>
        </div>

        <div className="form-grid" style={{ marginBottom: 16 }}>
          <label className="field">
            <span>Tanggal</span>
            <input type="date" value={tanggal} min={batasAwal} max={hariIni} onChange={(e) => e.target.value && setTanggal(e.target.value)} />
          </label>
          <div className="field">
            <span>Jam Pelajaran</span>
            <div className="segmented">
              {JAM.map((j) => (
                <button key={j} type="button" className={jam === j ? 'is-active' : ''} onClick={() => setJam(j)}>
                  Jam {j}
                </button>
              ))}
            </div>
          </div>
          <div className="field" style={{ alignSelf: 'end' }}>
            <button type="button" className="button button-ghost" onClick={semuaHadir} disabled={!info || Boolean(info?.bentrok)}>
              Semua Hadir
            </button>
          </div>
        </div>

        {info?.bentrok && (
          <div className="panel" style={{ padding: 12, marginBottom: 16 }}>
            Jam ke-{jam} kelas ini pada tanggal tersebut sudah diisi oleh <strong>{info.bentrok.guru}</strong> ({info.bentrok.mapel}). Hubungi admin bila perlu diubah.
          </div>
        )}

        {loading ? (
          <Loading label="Memuat data kelas..." />
        ) : !info ? (
          <EmptyState title="Data tidak tersedia" message="Penugasan tidak ditemukan atau bukan milik Anda." />
        ) : info.siswa.length === 0 ? (
          <EmptyState icon={Users} title="Tidak ada siswa" message="Kelas ini belum memiliki siswa." />
        ) : (
          <>
            <div className="row-actions" style={{ marginBottom: 12 }}>
              <span>H: {hitung.H}</span>
              <span>I: {hitung.I}</span>
              <span>S: {hitung.S}</span>
              <span>A: {hitung.A}</span>
              <span>Belum diisi: {hitung.kosong}</span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>No</th><th>NISN</th><th>Nama</th><th>Scan Pagi</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {info.siswa.map((s, i) => (
                    <tr key={s.nisn}>
                      <td>{i + 1}</td>
                      <td className="mono">{s.nisn}</td>
                      <td>{s.nama}</td>
                      <td>{s.hadirPagi ? 'Sudah' : 'Belum'}</td>
                      <td>
                        <div className="hisa">
                          {OPSI.map(([k, label]) => (
                            <button
                              key={k}
                              type="button"
                              title={label}
                              aria-pressed={status[s.nisn] === k}
                              disabled={Boolean(info.bentrok)}
                              className={`hisa-btn hisa-${k} ${status[s.nisn] === k ? 'is-active' : ''}`}
                              onClick={() => pilih(s.nisn, k)}
                            >
                              {k}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row-actions" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
              <button type="button" className="button button-primary" onClick={simpan} disabled={saving || Boolean(info.bentrok)}>
                <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Presensi'}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
