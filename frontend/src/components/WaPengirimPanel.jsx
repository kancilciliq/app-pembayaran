import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../contexts/ToastContext.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { EmptyState } from './EmptyState.jsx';
import { Loading } from './Loading.jsx';

const KOSONG = { kode: '', nama: '', kelas: '', token: '', aktif: true };

export function WaPengirimPanel({ kelasList = [] }) {
  const toast = useToast();
  const [daftar, setDaftar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [hapus, setHapus] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const muat = useCallback(async () => {
    try {
      const res = await api.get('/wa/pengirim');
      setDaftar(res.data || []);
    } catch (err) {
      toast.error(err.message || 'Gagal memuat nomor pengirim WhatsApp.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { muat(); }, [muat]);

  const ubah = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  async function simpan(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        nama: form.nama,
        kelas: form.kelas,
        token: form.token || undefined,
        aktif: form.aktif,
      };
      if (form.asal) {
        await api.put(`/wa/pengirim/${form.asal}`, payload);
        toast.success('Nomor pengirim diperbarui.');
      } else {
        await api.post('/wa/pengirim', { ...payload, kode: form.kode });
        toast.success('Nomor pengirim ditambahkan.');
      }
      setForm(null);
      await muat();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan nomor pengirim.');
    } finally {
      setSaving(false);
    }
  }

  async function konfirmasiHapus() {
    if (!hapus) return;
    setDeleting(true);
    try {
      await api.delete(`/wa/pengirim/${hapus.kode}`);
      toast.success(`Nomor ${hapus.kode} dihapus.`);
      setHapus(null);
      await muat();
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus nomor pengirim.');
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <Loading label="Memuat nomor WhatsApp..." />;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>WhatsApp Wali Kelas</h2>
          <p>
            Satu nomor Fonnte per kelas. Saat siswa scan QR, pesan presensi otomatis masuk antrean
            dan dikirim ke WhatsApp orang tua dari nomor wali kelas.
          </p>
        </div>
        <MessageCircle size={20} />
      </div>

      <div className="form-actions" style={{ justifyContent: 'flex-end', marginBottom: 12 }}>
        <button type="button" className="button button-primary" onClick={() => setForm({ ...KOSONG })}>
          <Plus size={16} /> Tambah Nomor
        </button>
      </div>

      {daftar.length === 0 ? (
        <EmptyState title="Belum ada nomor pengirim WhatsApp. Tambahkan nomor Fonnte wali kelas agar notifikasi terkirim." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Kode</th><th>Nama</th><th>Kelas</th><th>Token</th><th>Status</th><th style={{ textAlign: 'right' }}>Aksi</th></tr>
            </thead>
            <tbody>
              {daftar.map((w) => (
                <tr key={w.kode}>
                  <td className="mono">{w.kode}</td>
                  <td>{w.nama}</td>
                  <td>{w.kelas}</td>
                  <td>{w.hasToken ? 'Tersimpan' : 'Kosong'}</td>
                  <td>{w.aktif ? 'Aktif' : <span className="badge badge-neutral">Nonaktif</span>}</td>
                  <td>
                    <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="icon-button"
                        title="Edit"
                        onClick={() => setForm({ ...KOSONG, ...w, asal: w.kode, token: '' })}
                      >
                        <Pencil size={17} />
                      </button>
                      <button type="button" className="icon-button danger" title="Hapus" onClick={() => setHapus(w)}>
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

      {form && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setForm(null); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={form.asal ? 'Edit Nomor WhatsApp' : 'Tambah Nomor WhatsApp'}>
            <div className="modal-head">
              <div><h2>{form.asal ? 'Edit Nomor WhatsApp' : 'Tambah Nomor WhatsApp'}</h2></div>
              <button type="button" className="icon-button" onClick={() => setForm(null)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <form className="form-stack" onSubmit={simpan}>
                {!form.asal && (
                  <label className="field">
                    <span>Kode pengirim</span>
                    <input name="kode" value={form.kode} onChange={ubah} required minLength={2} maxLength={30} pattern="[a-z0-9._-]{2,30}" placeholder="contoh: wali7a" />
                    <small>Huruf kecil, angka, titik, strip, atau garis bawah.</small>
                  </label>
                )}
                <label className="field">
                  <span>Nama pengirim</span>
                  <input name="nama" value={form.nama} onChange={ubah} required maxLength={100} placeholder="contoh: Wali Kelas 7-A" />
                </label>
                <label className="field">
                  <span>Kelas</span>
                  <select name="kelas" value={form.kelas} onChange={ubah} required>
                    <option value="">-- pilih kelas --</option>
                    {kelasList.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>Token Fonnte</span>
                  <input name="token" type="password" value={form.token} onChange={ubah} required={!form.asal} autoComplete="new-password" placeholder={form.asal ? 'Biarkan kosong jika tidak diganti' : ''} />
                  <small>Token perangkat Fonnte untuk nomor wali kelas ini.</small>
                </label>
                <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <input name="aktif" type="checkbox" checked={form.aktif} onChange={ubah} style={{ width: 'auto' }} /> Aktif
                </label>
                <div className="form-actions">
                  <button type="button" className="button button-ghost" onClick={() => setForm(null)}>Batal</button>
                  <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!hapus}
        onClose={() => setHapus(null)}
        onConfirm={konfirmasiHapus}
        title={hapus ? `Hapus nomor "${hapus.kode}"?` : 'Hapus nomor?'}
        message={hapus ? `Nomor untuk kelas ${hapus.kelas} tidak akan mengirim notifikasi lagi.` : ''}
        confirmLabel="Hapus"
        loading={deleting}
      />
    </section>
  );
}
