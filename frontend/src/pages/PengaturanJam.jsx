import { useEffect, useState } from 'react';
import { Clock, Save } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../contexts/ToastContext.jsx';
import { Loading } from '../components/Loading.jsx';

const kosong = { jam_masuk_mulai: '', jam_masuk_batas: '', jam_pulang_mulai: '' };

export function PengaturanJamPanel() {
  const toast = useToast();
  const [form, setForm] = useState(kosong);
  const [zona, setZona] = useState('WIB');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/presensi/jam')
      .then((res) => {
        if (!active) return;
        const { jam_masuk_mulai, jam_masuk_batas, jam_pulang_mulai, zona_waktu } = res.data;
        setForm({
          jam_masuk_mulai: jam_masuk_mulai || '',
          jam_masuk_batas: jam_masuk_batas || '',
          jam_pulang_mulai: jam_pulang_mulai || '',
        });
        setZona(zona_waktu || 'WIB');
      })
      .catch((err) => { if (active) toast.error(err.message || 'Pengaturan tidak dapat dimuat dari server.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [toast]);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();

    if (form.jam_masuk_mulai >= form.jam_masuk_batas) {
      toast.error('Jam masuk dibuka harus lebih awal dari batas tepat waktu.');
      return;
    }
    if (form.jam_masuk_batas >= form.jam_pulang_mulai) {
      toast.error('Jam pulang harus lebih akhir dari batas tepat waktu.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.put('/presensi/jam', form);
      toast.success(res.message || 'Pengaturan jam berhasil disimpan.');
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  }

  const siap = form.jam_masuk_mulai && form.jam_masuk_batas && form.jam_pulang_mulai;

  if (loading) return <Loading label="Memuat pengaturan jam..." />;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Pengaturan Jam Presensi</h2>
          <p>
            Semua jam memakai zona waktu <strong>{zona}</strong>. Perubahan langsung berlaku untuk scan berikutnya.
          </p>
        </div>
        <Clock size={20} />
      </div>

      <form onSubmit={handleSubmit} className="form-stack">
        <div className="form-grid">
          <label className="field">
            <span>Scan masuk mulai dibuka</span>
            <input name="jam_masuk_mulai" type="time" value={form.jam_masuk_mulai} onChange={handleChange} required />
            <small>Sebelum jam ini, scan ditolak ("Presensi Belum Dibuka").</small>
          </label>

          <label className="field">
            <span>Batas tepat waktu</span>
            <input name="jam_masuk_batas" type="time" value={form.jam_masuk_batas} onChange={handleChange} required />
            <small>Scan masuk setelah jam ini dicatat "Terlambat".</small>
          </label>

          <label className="field">
            <span>Scan pulang mulai dibuka</span>
            <input name="jam_pulang_mulai" type="time" value={form.jam_pulang_mulai} onChange={handleChange} required />
            <small>Mulai jam ini scan dihitung sebagai PULANG dan scan masuk ditutup.</small>
          </label>
        </div>

        {siap && (
          <div className="panel" style={{ padding: 14 }}>
            <strong>Alur scan per hari:</strong>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, color: 'var(--muted)', fontSize: 13, lineHeight: 1.7 }}>
              <li>Sebelum {form.jam_masuk_mulai}: presensi belum dibuka</li>
              <li>{form.jam_masuk_mulai} – {form.jam_masuk_batas}: masuk Tepat Waktu</li>
              <li>{form.jam_masuk_batas} – {form.jam_pulang_mulai}: masuk Terlambat</li>
              <li>Mulai {form.jam_pulang_mulai}: scan pulang (wajib sudah scan masuk)</li>
            </ul>
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="button button-primary" disabled={saving}>
            <Save size={18} />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Jam'}
          </button>
        </div>
      </form>
    </section>
  );
}
