import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { formatDateTime } from '../utils/format.js';
import { NAMA_PERAN } from '../utils/roles.js';

const KOSONG = { name: '', username: '', password: '', role: 'admin', studentId: '', kelas: '', isActive: true };
const pesanError = (err, cadangan) => err?.message || cadangan;

export function ManajemenPengguna() {
  const { user: saya } = useAuth();
  const toast = useToast();
  const [daftar, setDaftar] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [siswaTanpaAkun, setSiswaTanpaAkun] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null = tertutup; {id?} = edit; tanpa id = tambah
  const [resetFor, setResetFor] = useState(null);
  const [pwBaru, setPwBaru] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const muat = useCallback(async () => {
    try {
      const [u, k, s] = await Promise.all([
        api.get('/users'),
        api.get('/users/kelas'),
        api.get('/users/siswa-tanpa-akun'),
      ]);
      setDaftar(u.data || []);
      setKelasList(k.data || []);
      setSiswaTanpaAkun(s.data || []);
    } catch (err) {
      toast.error(pesanError(err, 'Gagal memuat data pengguna.'));
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { muat(); }, [muat]);

  const ubahForm = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  async function simpan(e) {
    e.preventDefault();
    const edit = !!form.id;
    setSaving(true);
    try {
      const payload = { name: form.name, role: form.role };
      if (form.role === 'student') payload.studentId = form.studentId;
      else payload.username = form.username;
      if (form.role === 'wali_kelas') payload.kelas = form.kelas;
      if (edit) {
        payload.isActive = !!form.isActive;
        await api.put(`/users/${form.id}`, payload);
      } else {
        payload.password = form.password;
        await api.post('/users', payload);
      }
      setForm(null);
      toast.success(edit ? 'Data pengguna berhasil diperbarui.' : 'Pengguna baru berhasil ditambahkan.');
      await muat();
    } catch (err) {
      toast.error(pesanError(err, 'Gagal menyimpan pengguna.'));
    } finally { setSaving(false); }
  }

  async function resetPassword(e) {
    e.preventDefault();
    setResetSaving(true);
    try {
      await api.put(`/users/${resetFor.id}/password`, { password: pwBaru });
      setResetFor(null);
      setPwBaru('');
      toast.success('Password berhasil direset. Sampaikan password baru kepada pengguna.');
    } catch (err) {
      toast.error(pesanError(err, 'Gagal mereset password.'));
    } finally { setResetSaving(false); }
  }

  async function hapus() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      toast.success(`Pengguna "${deleteTarget.name}" dihapus.`);
      setDeleteTarget(null);
      await muat();
    } catch (err) {
      toast.error(pesanError(err, 'Gagal menghapus pengguna.'));
    } finally { setDeleting(false); }
  }

  const bukaTambah = () => { setForm({ ...KOSONG }); };
  const bukaEdit = (u) => {
    setForm({
      id: u.id,
      name: u.name,
      username: u.username,
      role: u.role,
      studentId: u.studentId ? String(u.studentId) : '',
      kelas: u.kelas || '',
      isActive: !!u.isActive,
    });
  };

  const totalPages = Math.max(1, Math.ceil(daftar.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = daftar.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  if (loading) return <Loading label="Memuat data pengguna..." />;

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Manajemen Pengguna</h2>
            <p>Admin, guru, wali kelas, dan siswa/orang tua. Login memakai username.</p>
          </div>
          <button type="button" className="button button-primary" onClick={bukaTambah}>
            <Plus size={18} /> Tambah Pengguna
          </button>
        </div>

        {daftar.length === 0 ? (
          <EmptyState title="Belum ada pengguna." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>No</th><th>Username</th><th>Nama</th><th>Peran</th><th>Kelas</th><th>Status</th><th>Login Terakhir</th><th style={{ textAlign: 'right' }}>Aksi</th></tr>
                </thead>
                <tbody>
                  {visible.map((u, i) => (
                    <tr key={u.id}>
                      <td>{(currentPage - 1) * pageSize + i + 1}</td>
                      <td className="mono">{u.username}</td>
                      <td><strong>{u.name}</strong></td>
                      <td><span className="badge badge-neutral">{NAMA_PERAN[u.role] || u.role}</span></td>
                      <td>{u.kelas || u.studentClass || '-'}</td>
                      <td>{u.isActive ? 'Aktif' : <span className="badge badge-neutral">Nonaktif</span>}</td>
                      <td>{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : '-'}</td>
                      <td>
                        <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                          <button type="button" className="icon-button" title="Edit" aria-label={`Edit ${u.name}`} onClick={() => bukaEdit(u)}><Pencil size={17} /></button>
                          <button type="button" className="icon-button" title="Reset Password" aria-label={`Reset password ${u.name}`} onClick={() => { setResetFor(u); setPwBaru(''); }}><KeyRound size={17} /></button>
                          {u.id !== saya?.id && (
                            <button type="button" className="icon-button danger" title="Hapus" aria-label={`Hapus ${u.name}`} onClick={() => setDeleteTarget(u)}><Trash2 size={17} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={{ page: currentPage, totalPages, total: daftar.length }} onPage={setPage} />
          </>
        )}
      </section>

      {/* Form tambah / edit */}
      {form && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setForm(null); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={form.id ? 'Edit Pengguna' : 'Tambah Pengguna'}>
            <div className="modal-head">
              <div><h2>{form.id ? 'Edit Pengguna' : 'Tambah Pengguna'}</h2></div>
              <button type="button" className="icon-button" onClick={() => setForm(null)} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <form className="form-stack" onSubmit={simpan}>
                <label className="field">
                  <span>Nama lengkap</span>
                  <input name="name" value={form.name} onChange={ubahForm} required maxLength={120} />
                </label>
                <label className="field">
                  <span>Username</span>
                  {form.role === 'student' ? (
                    <input
                      value={siswaTanpaAkun.find((s) => String(s.id) === String(form.studentId))?.nisn || form.username || ''}
                      placeholder="Otomatis memakai NISN siswa"
                      disabled
                    />
                  ) : (
                    <input
                      name="username"
                      value={form.username}
                      onChange={(e) => setForm((f) => ({ ...f, username: e.target.value.toLowerCase() }))}
                      required={!form.id}
                      minLength={3}
                      maxLength={30}
                      pattern="[a-z0-9._-]{3,30}"
                      autoCapitalize="none"
                      placeholder="contoh: guru.nama"
                    />
                  )}
                  <small>Login memakai username. Huruf kecil, angka, titik, strip, atau garis bawah (3-30 karakter).</small>
                </label>
                <label className="field">
                  <span>Peran</span>
                  <select name="role" value={form.role} onChange={ubahForm} disabled={form.id === saya?.id}>
                    <option value="admin">Admin</option>
                    <option value="guru">Guru</option>
                    <option value="wali_kelas">Wali Kelas</option>
                    <option value="student">Siswa / Orang Tua</option>
                  </select>
                </label>

                {form.role === 'wali_kelas' && (
                  <label className="field">
                    <span>Kelas yang diampu</span>
                    <select name="kelas" value={form.kelas} onChange={ubahForm} required>
                      <option value="">-- pilih kelas --</option>
                      {kelasList.map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                    <small>Notifikasi WhatsApp kelas ini dikirim dari nomor wali kelas pada Pengaturan.</small>
                  </label>
                )}

                {form.role === 'student' && (
                  <label className="field">
                    <span>Akun siswa</span>
                    <select name="studentId" value={form.studentId} onChange={ubahForm} required>
                      <option value="">-- pilih siswa --</option>
                      {form.studentId && !siswaTanpaAkun.some((s) => String(s.id) === String(form.studentId)) && (
                        <option value={form.studentId}>{form.name}</option>
                      )}
                      {siswaTanpaAkun.map((s) => (
                        <option key={s.id} value={s.id}>{s.name} · {s.nisn} · {s.className}</option>
                      ))}
                      {/* saat edit, siswa ini mungkin sudah punya akun; tetap tampilkan pilihan ini */}
                      {form.id && form.studentId && !siswaTanpaAkun.some((s) => String(s.id) === String(form.studentId)) && (
                        <option value={form.studentId}>{form.name}</option>
                      )}
                    </select>
                  </label>
                )}

                {!form.id && (
                  <label className="field">
                    <span>Password awal</span>
                    <input name="password" type="password" value={form.password} onChange={ubahForm} minLength={8} maxLength={100} required autoComplete="new-password" />
                    <small>Minimal 8 karakter. Pengguna dapat menggantinya sendiri setelah login.</small>
                  </label>
                )}

                {form.id && (
                  <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <input name="isActive" type="checkbox" checked={form.isActive} onChange={ubahForm} disabled={form.id === saya?.id} style={{ width: 'auto' }} /> Akun aktif
                  </label>
                )}

                <div className="form-actions">
                  <button type="button" className="button button-ghost" onClick={() => setForm(null)}>Batal</button>
                  <button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Reset password */}
      {resetFor && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) { setResetFor(null); setPwBaru(''); } }}>
          <div className="modal modal-sm" role="dialog" aria-modal="true" aria-label="Reset Password">
            <div className="modal-head">
              <div><h2>Reset Password</h2><p>{resetFor.name} · {resetFor.username}</p></div>
              <button type="button" className="icon-button" onClick={() => { setResetFor(null); setPwBaru(''); }} aria-label="Tutup">×</button>
            </div>
            <div className="modal-body">
              <form className="form-stack" onSubmit={resetPassword}>
                <label className="field">
                  <span>Password baru</span>
                  <input type="password" value={pwBaru} onChange={(e) => setPwBaru(e.target.value)} minLength={8} maxLength={100} required autoComplete="new-password" />
                </label>
                <div className="form-actions">
                  <button type="button" className="button button-ghost" onClick={() => { setResetFor(null); setPwBaru(''); }}>Batal</button>
                  <button type="submit" className="button button-primary" disabled={resetSaving}>{resetSaving ? 'Memproses...' : 'Reset'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={hapus}
        title={deleteTarget ? `Hapus pengguna "${deleteTarget.name}"?` : 'Hapus pengguna?'}
        message={deleteTarget ? `Pengguna "${deleteTarget.name}" (${deleteTarget.username}) akan dihapus.` : ''}
        confirmLabel="Hapus"
        loading={deleting}
      />

      <p className="muted no-print" style={{ fontSize: 12, color: 'var(--muted)', display: 'flex', gap: 6, alignItems: 'center' }}>
        <ShieldCheck size={14} /> Admin terakhir yang aktif tidak dapat dinonaktifkan atau dihapus; akun sendiri tidak dapat dihapus atau diubah perannya.
      </p>
    </div>
  );
}
