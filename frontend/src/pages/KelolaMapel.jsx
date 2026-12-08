import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useToast } from '../contexts/ToastContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { Pagination } from '../components/Pagination.jsx';

const pesanError = (err, cadangan) => err?.message || cadangan;

export function KelolaMapel() {
  const toast = useToast();
  const [mapel, setMapel] = useState([]);
  const [loading, setLoading] = useState(true);
  const [namaBaru, setNamaBaru] = useState('');
  const [edit, setEdit] = useState(null); // { id, nama, aktif }
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const muat = useCallback(async () => {
    try {
      const res = await api.get('/mapel');
      setMapel(res.data || []);
    } catch (err) {
      toast.error(pesanError(err, 'Daftar mata pelajaran tidak dapat dimuat.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { muat(); }, [muat]);

  async function tambahMapel(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/mapel', { nama: namaBaru });
      toast.success(`Mata pelajaran "${namaBaru.trim()}" ditambahkan.`);
      setNamaBaru('');
      await muat();
    } catch (err) {
      toast.error(pesanError(err, 'Terjadi kesalahan.'));
    } finally { setSaving(false); }
  }

  async function simpanEdit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/mapel/${edit.id}`, { nama: edit.nama, aktif: edit.aktif });
      toast.success('Mata pelajaran berhasil diperbarui.');
      setEdit(null);
      await muat();
    } catch (err) {
      toast.error(pesanError(err, 'Terjadi kesalahan.'));
    } finally { setSaving(false); }
  }

  async function toggleAktif(m) {
    try {
      await api.put(`/mapel/${m.id}`, { aktif: !m.aktif });
      toast.success(`Mata pelajaran ${m.aktif ? 'dinonaktifkan' : 'diaktifkan'}.`);
      await muat();
    } catch (err) {
      toast.error(pesanError(err, 'Terjadi kesalahan.'));
    }
  }

  async function hapusMapel() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/mapel/${deleteTarget.id}`);
      toast.success(`Mata pelajaran "${deleteTarget.nama}" dihapus.`);
      setDeleteTarget(null);
      await muat();
    } catch (err) {
      toast.error(pesanError(err, 'Terjadi kesalahan.'));
    } finally { setDeleting(false); }
  }

  const totalPages = Math.max(1, Math.ceil(mapel.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = mapel.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  if (loading) return <Loading label="Memuat mata pelajaran..." />;

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Daftar Mata Pelajaran</h2>
            <p>Kelola mata pelajaran yang tersedia untuk presensi.</p>
          </div>
          <BookOpen size={20} />
        </div>

        <form className="form-grid" onSubmit={tambahMapel} style={{ marginBottom: 18 }}>
          <label className="field" style={{ gridColumn: '1 / -2' }}>
            <span>Nama mata pelajaran baru</span>
            <input value={namaBaru} onChange={(e) => setNamaBaru(e.target.value)} maxLength={100} required />
          </label>
          <div className="form-actions" style={{ alignSelf: 'end' }}>
            <button type="submit" className="button button-primary" disabled={saving}>
              <Plus size={18} /> Tambah
            </button>
          </div>
        </form>

        {mapel.length === 0 ? (
          <EmptyState title="Belum ada mata pelajaran." message="Tambahkan mata pelajaran pertama." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Mata Pelajaran</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                    <th style={{ textAlign: 'center' }}>Dipakai</th>
                    <th className="align-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((m, i) => (
                    <tr key={m.id}>
                      <td>{(currentPage - 1) * pageSize + i + 1}</td>
                      <td><strong>{m.nama}</strong></td>
                      <td style={{ textAlign: 'center' }}>{m.aktif ? 'Aktif' : <span className="badge badge-neutral">Nonaktif</span>}</td>
                      <td style={{ textAlign: 'center' }}>{m.jumlahPenugasan} penugasan, {m.jumlahPresensi} data</td>
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          <button type="button" className="icon-button" title="Edit" aria-label={`Edit ${m.nama}`} onClick={() => setEdit({ id: m.id, nama: m.nama, aktif: m.aktif })}>
                            <Pencil size={17} />
                          </button>
                          <button type="button" className="icon-button" title={m.aktif ? 'Nonaktifkan' : 'Aktifkan'} aria-label={`Ubah status ${m.nama}`} onClick={() => toggleAktif(m)}>
                            <Power size={17} />
                          </button>
                          <button type="button" className="icon-button danger" title="Hapus" aria-label={`Hapus ${m.nama}`} onClick={() => setDeleteTarget(m)}>
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={{ page: currentPage, totalPages, total: mapel.length }} onPage={setPage} />
          </>
        )}
      </section>

      {edit && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setEdit(null); }}>
          <div className="modal modal-sm" role="dialog" aria-modal="true" aria-label="Edit Mata Pelajaran">
            <div className="modal-head">
              <div><h2>Edit Mata Pelajaran</h2></div>
              <button type="button" className="icon-button" onClick={() => setEdit(null)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <form className="form-stack" onSubmit={simpanEdit}>
                <label className="field">
                  <span>Nama</span>
                  <input value={edit.nama} onChange={(e) => setEdit({ ...edit, nama: e.target.value })} maxLength={100} required />
                </label>
                <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <input type="checkbox" checked={edit.aktif} onChange={(e) => setEdit({ ...edit, aktif: e.target.checked })} style={{ width: 'auto' }} /> Aktif
                </label>
                <div className="form-actions">
                  <button type="button" className="button button-ghost" onClick={() => setEdit(null)}>Batal</button>
                  <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={hapusMapel}
        title={deleteTarget ? `Hapus mata pelajaran "${deleteTarget.nama}"?` : 'Hapus mata pelajaran?'}
        message="Mata pelajaran yang sudah dipakai penugasan atau riwayat presensi tidak dapat dihapus; nonaktifkan saja."
        confirmLabel="Hapus"
        loading={deleting}
      />
    </div>
  );
}
