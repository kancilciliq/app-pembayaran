import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../contexts/ToastContext.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';

const kosong = { guru_id: '', mapel_id: '', kelas: '' };

export function TugasMengajar() {
  const toast = useToast();
  const [mapel, setMapel] = useState([]);
  const [guru, setGuru] = useState([]);
  const [kelas, setKelas] = useState([]);
  const [tugas, setTugas] = useState([]);
  const [form, setForm] = useState(kosong);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const [m, u, k, t] = await Promise.all([
        api.get('/mapel'),
        api.get('/users'),
        api.get('/students/classes'),
        api.get('/mapel/penugasan'),
      ]);
      setMapel((m.data || []).filter((x) => x.aktif));
      setGuru((u.data || []).filter((x) => x.isActive && ['guru', 'wali_kelas'].includes(x.role)));
      setKelas(k.data || []);
      setTugas(t.data || []);
    } catch (err) {
      toast.error(err.message || 'Gagal memuat data tugas mengajar.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { muat(); }, [muat]);

  const simpan = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/mapel/penugasan', form);
      setForm((f) => ({ ...f, kelas: '' }));
      toast.success('Tugas mengajar ditambahkan.');
      await muat();
    } catch (err) {
      toast.error(err.message || 'Gagal menambahkan tugas mengajar.');
    } finally {
      setSaving(false);
    }
  };

  const hapus = async (t) => {
    if (!window.confirm(`Hapus penugasan ${t.guru} - ${t.mapel} kelas ${t.kelas}? Riwayat presensi tetap tersimpan.`)) return;
    try {
      await api.delete(`/mapel/penugasan/${t.id}`);
      toast.success('Tugas mengajar dihapus.');
      await muat();
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus tugas mengajar.');
    }
  };

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Tugas Mengajar</h2>
            <p>Tentukan guru atau wali kelas, mata pelajaran, dan kelas yang diajar.</p>
          </div>
          <CalendarDays size={20} />
        </div>

        <form className="form-grid" onSubmit={simpan} style={{ marginBottom: 20 }}>
          <label className="field">
            <span>Guru / Wali Kelas</span>
            <select value={form.guru_id} onChange={(e) => setForm({ ...form, guru_id: e.target.value })} required>
              <option value="">Pilih pengguna</option>
              {guru.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}{g.role === 'wali_kelas' ? ` (Wali ${g.kelas || '-'})` : ' (Guru)'}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Mata Pelajaran</span>
            <select value={form.mapel_id} onChange={(e) => setForm({ ...form, mapel_id: e.target.value })} required>
              <option value="">Pilih mata pelajaran</option>
              {mapel.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Kelas</span>
            <select value={form.kelas} onChange={(e) => setForm({ ...form, kelas: e.target.value })} required>
              <option value="">Pilih kelas</option>
              {kelas.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          <div className="field" style={{ alignSelf: 'end' }}>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Tugaskan'}
            </button>
          </div>
        </form>

        {loading ? (
          <Loading label="Memuat tugas mengajar..." />
        ) : tugas.length === 0 ? (
          <EmptyState title="Belum ada penugasan" message="Tambahkan guru, mata pelajaran, dan kelas di atas." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>No</th><th>Guru / Wali Kelas</th><th>Peran</th><th>Mata Pelajaran</th><th>Kelas</th><th className="align-right">Aksi</th></tr>
              </thead>
              <tbody>
                {tugas.map((t, i) => (
                  <tr key={t.id}>
                    <td>{i + 1}</td>
                    <td>{t.guru}</td>
                    <td>{t.role === 'wali_kelas' ? 'Wali Kelas' : 'Guru'}</td>
                    <td>{t.mapel}</td>
                    <td>{t.kelas}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="icon-button danger" onClick={() => hapus(t)} title="Hapus penugasan" aria-label={`Hapus ${t.guru} ${t.mapel} ${t.kelas}`}>
                          <Trash2 size={17} />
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
    </div>
  );
}
