import { useEffect, useState } from 'react';
import { CalendarRange, Landmark, Plus, Power, ReceiptText, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useApi } from '../hooks/useApi.js';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';

const emptyType = { name: '', description: '' };

export function Settings() {
  const { settings, setSettings } = useSettings();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const typesApi = useApi('/bill-types?includeInactive=1');
  const types = typesApi.data?.data || [];
  const [typeForm, setTypeForm] = useState(emptyType);
  const [addingType, setAddingType] = useState(false);
  const [deleteType, setDeleteType] = useState(null);
  const [deletingType, setDeletingType] = useState(false);
  const [busyTypeId, setBusyTypeId] = useState(null);

  useEffect(() => {
    if (!settings) return;
    setForm({
      name: settings.name || '',
      address: settings.address || '',
      phone: settings.phone || '',
      treasurerName: settings.treasurerName || '',
      headmasterName: settings.headmasterName || '',
      academicYear: settings.academicYear || '',
      semester: settings.semester || 'Ganjil',
      receiptPrefix: settings.receiptPrefix || 'SB',
    });
  }, [settings]);

  async function saveSettings(event) {
    event.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = await api.put('/settings', form);
      setSettings(payload.data);
      toast.success(payload.message);
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function addType(event) {
    event.preventDefault();
    setAddingType(true);
    try {
      await api.post('/bill-types', { ...typeForm, isActive: true });
      toast.success('Jenis tagihan ditambahkan.');
      setTypeForm(emptyType);
      typesApi.reload({ silent: true });
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setAddingType(false);
    }
  }

  async function toggleType(type) {
    setBusyTypeId(type.id);
    try {
      await api.put(`/bill-types/${type.id}`, {
        name: type.name,
        description: type.description,
        isActive: !type.isActive,
      });
      toast.success(`Jenis tagihan ${type.isActive ? 'dinonaktifkan' : 'diaktifkan'}.`);
      typesApi.reload({ silent: true });
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setBusyTypeId(null);
    }
  }

  async function confirmDeleteType() {
    if (!deleteType) return;
    setDeletingType(true);
    try {
      await api.delete(`/bill-types/${deleteType.id}`);
      toast.success('Jenis tagihan dihapus.');
      setDeleteType(null);
      typesApi.reload({ silent: true });
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeletingType(false);
    }
  }

  if (!form) return <Loading label="Memuat pengaturan sekolah..." />;

  return (
    <div className="page-stack">
      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Profil Sekolah</h2>
              <p>Dipakai pada kop kuitansi dan halaman masuk.</p>
            </div>
            <Landmark size={20} />
          </div>

          <form className="form-stack" onSubmit={saveSettings}>
            <label className="field">
              <span>Nama sekolah</span>
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </label>
            <label className="field">
              <span>Alamat</span>
              <input
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Telepon</span>
                <input
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Prefix kuitansi</span>
                <input
                  value={form.receiptPrefix}
                  onChange={(event) => setForm({ ...form, receiptPrefix: event.target.value.toUpperCase() })}
                  maxLength={5}
                  required
                />
                <small>Contoh: SB menjadi SB.2026.001</small>
              </label>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Nama bendahara</span>
                <input
                  value={form.treasurerName}
                  onChange={(event) => setForm({ ...form, treasurerName: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Nama kepala sekolah</span>
                <input
                  value={form.headmasterName}
                  onChange={(event) => setForm({ ...form, headmasterName: event.target.value })}
                />
              </label>
            </div>

            <div className="form-divider" />

            <div className="panel-head compact-head">
              <div>
                <h3>
                  <CalendarRange size={18} /> Periode Aktif
                </h3>
                <p>Dashboard dan ringkasan tagihan mengikuti periode ini.</p>
              </div>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Tahun ajaran</span>
                <input
                  value={form.academicYear}
                  onChange={(event) => setForm({ ...form, academicYear: event.target.value })}
                  placeholder="2026/2027"
                  required
                />
              </label>
              <label className="field">
                <span>Semester</span>
                <select
                  value={form.semester}
                  onChange={(event) => setForm({ ...form, semester: event.target.value })}
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </label>
            </div>

            {formError && <div className="form-error">{formError}</div>}

            <div className="form-actions left">
              <button type="submit" className="button button-primary" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Jenis Tagihan</h2>
              <p>Daftar jenis yang bisa dipilih saat membuat tagihan.</p>
            </div>
            <ReceiptText size={20} />
          </div>

          <form className="type-form" onSubmit={addType}>
            <div className="form-grid">
              <label className="field">
                <span>Nama jenis</span>
                <input
                  value={typeForm.name}
                  onChange={(event) => setTypeForm({ ...typeForm, name: event.target.value })}
                  placeholder="Contoh: Uang Kegiatan"
                  required
                />
              </label>
              <label className="field">
                <span>Keterangan</span>
                <input
                  value={typeForm.description}
                  onChange={(event) => setTypeForm({ ...typeForm, description: event.target.value })}
                  placeholder="Opsional"
                />
              </label>
            </div>
            <button type="submit" className="button button-ghost button-sm" disabled={addingType}>
              <Plus size={16} />
              {addingType ? 'Menambahkan...' : 'Tambah jenis'}
            </button>
          </form>

          {typesApi.loading && types.length === 0 ? (
            <Loading label="Memuat jenis tagihan..." />
          ) : types.length === 0 ? (
            <EmptyState title="Belum ada jenis tagihan" message="Tambahkan jenis tagihan pertama." />
          ) : (
            <div className="type-list">
              {types.map((type) => (
                <div className={`type-row ${type.isActive ? '' : 'is-inactive'}`} key={type.id}>
                  <div>
                    <strong>{type.name}</strong>
                    <span>{type.description || 'Tanpa keterangan'}</span>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => toggleType(type)}
                      disabled={busyTypeId === type.id}
                      title={type.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      aria-label={type.isActive ? `Nonaktifkan ${type.name}` : `Aktifkan ${type.name}`}
                    >
                      <Power size={17} />
                    </button>
                    <button
                      type="button"
                      className="icon-button danger"
                      onClick={() => setDeleteType(type)}
                      title="Hapus jenis"
                      aria-label={`Hapus ${type.name}`}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="settings-note">
            Jenis yang sudah dipakai tagihan tidak bisa dihapus. Nonaktifkan agar tidak muncul di pilihan
            baru, sementara riwayat lama tetap utuh.
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteType)}
        onClose={() => setDeleteType(null)}
        onConfirm={confirmDeleteType}
        loading={deletingType}
        title="Hapus jenis tagihan?"
        message={
          deleteType
            ? `Jenis "${deleteType.name}" akan dihapus permanen. Penghapusan ditolak jika sudah dipakai tagihan.`
            : ''
        }
      />
    </div>
  );
}
