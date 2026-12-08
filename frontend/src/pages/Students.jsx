import { useMemo, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useApi, useDebounced } from '../hooks/useApi.js';
import { useToast } from '../contexts/ToastContext.jsx';
import { Badge } from '../components/Badge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { Modal } from '../components/Modal.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { formatDate } from '../utils/format.js';

const emptyForm = {
  nisn: '',
  name: '',
  className: '',
  phone: '',
  status: 'reguler',
};

export function Students() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [className, setClassName] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (className) params.set('className', className);
    if (status) params.set('status', status);
    return params.toString();
  }, [page, debouncedSearch, className, status]);

  const { data, loading, error, reload } = useApi(`/students?${query}`);
  const classesApi = useApi('/students/classes');
  const students = data?.items || [];
  const meta = data?.meta;
  const classes = classesApi.data?.data || [];

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState('manual');

  const [accountInfo, setAccountInfo] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetting, setResetting] = useState(false);

  const [importFile, setImportFile] = useState(null);
  const [importErrors, setImportErrors] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promoteForm, setPromoteForm] = useState({ fromClass: '', toClass: '' });
  const [promoting, setPromoting] = useState(false);
  const [promoteError, setPromoteError] = useState('');

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setTab('manual');
    setImportFile(null);
    setImportErrors([]);
    setImportResult(null);
    setFormOpen(true);
  }

  function openEdit(student) {
    setEditing(student);
    setForm({
      nisn: student.nisn,
      name: student.name,
      className: student.className,
      phone: student.phone || '',
      status: student.status,
    });
    setFormError('');
    setFormOpen(true);
  }

  async function submitForm(event) {
    event.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editing) {
        const payload = await api.put(`/students/${editing.id}`, form);
        toast.success(payload.message || 'Data siswa diperbarui.');
        setFormOpen(false);
      } else {
        const payload = await api.post('/students', form);
        setFormOpen(false);
        setAccountInfo({
          name: payload.data.student.name,
          nisn: payload.data.account.login,
          initialPassword: payload.data.account.initialPassword,
        });
        toast.success('Siswa dan akun login berhasil dibuat.');
      }
      reload({ silent: true });
      classesApi.reload({ silent: true });
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/students/${deleteTarget.id}`);
      toast.success('Data siswa dihapus.');
      setDeleteTarget(null);
      reload({ silent: true });
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmReset() {
    if (!resetTarget) return;
    setResetting(true);
    try {
      const payload = await api.patch(`/students/${resetTarget.id}/reset-password`);
      setAccountInfo({
        name: resetTarget.name,
        nisn: resetTarget.nisn,
        initialPassword: payload.data.initialPassword,
      });
      setResetTarget(null);
      toast.success('Password siswa direset.');
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setResetting(false);
    }
  }

  async function downloadTemplate() {
    try {
      await api.download('/students/template', null, 'template-siswa.xlsx');
      toast.success('Template Excel diunduh.');
    } catch (requestError) {
      toast.error(requestError.message);
    }
  }

  async function downloadExcel() {
    try {
      await api.download(
        '/students/export',
        { search: debouncedSearch, className, status },
        `data-siswa-${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
      toast.success('Data siswa diekspor ke Excel.');
    } catch (requestError) {
      toast.error(requestError.message);
    }
  }

  function handleExcelFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) {
      setImportFile(null);
      setImportErrors(['Gunakan file Excel .xlsx hasil template ADIMAS Aplikasi Digital Madrasah.']);
      return;
    }
    setImportFile(file);
    setImportErrors([]);
    setImportResult(null);
  }

  async function runImport() {
    if (!importFile) return;
    setImporting(true);
    setImportErrors([]);
    try {
      const payload = await api.upload('/students/import', importFile);
      setImportResult(payload.data);
      setImportFile(null);
      toast.success(payload.message);
      reload({ silent: true });
      classesApi.reload({ silent: true });
    } catch (requestError) {
      setImportErrors(requestError.errors?.length ? requestError.errors : [requestError.message]);
    } finally {
      setImporting(false);
    }
  }

  function copyAccount() {
    if (!accountInfo) return;
    navigator.clipboard
      .writeText(`NISN: ${accountInfo.nisn}\nPassword: ${accountInfo.initialPassword}`)
      .then(() => toast.success('Detail akun disalin.'))
      .catch(() => toast.error('Tidak bisa menyalin otomatis. Silakan salin manual.'));
  }

  function openPromote() {
    setPromoteForm({ fromClass: '', toClass: '' });
    setPromoteError('');
    setPromoteOpen(true);
  }

  async function submitPromote(event) {
    event.preventDefault();
    setPromoteError('');
    setPromoting(true);
    try {
      const payload = await api.post('/students/promote', promoteForm);
      toast.success(payload.message || 'Kelas siswa diperbarui.');
      setPromoteOpen(false);
      reload({ silent: true });
      classesApi.reload({ silent: true });
    } catch (requestError) {
      setPromoteError(requestError.message);
    } finally {
      setPromoting(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="toolbar">
        <div className="toolbar-filters">
          <div className="search-field">
            <Search size={18} />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau NISN..."
              aria-label="Cari siswa"
            />
          </div>
          <select
            className="select"
            value={className}
            onChange={(event) => {
              setClassName(event.target.value);
              setPage(1);
            }}
            aria-label="Filter kelas"
          >
            <option value="">Semua kelas</option>
            {classes.map((item) => (
              <option key={item} value={item}>
                Kelas {item}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter status"
          >
            <option value="">Semua status</option>
            <option value="reguler">Reguler</option>
            <option value="beasiswa">Beasiswa</option>
          </select>
        </div>
        <div className="toolbar-actions">
          <button type="button" className="button button-ghost" onClick={downloadTemplate}>
            <Download size={18} />
            Template Excel
          </button>
          <button type="button" className="button button-ghost" onClick={downloadExcel}>
            <FileSpreadsheet size={18} />
            Ekspor Excel
          </button>
          <button type="button" className="button button-ghost" onClick={openPromote}>
            <ArrowUpRight size={18} />
            Naik Kelas
          </button>
          <button type="button" className="button button-primary" onClick={openCreate}>
            <Plus size={18} />
            Input Siswa
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Daftar Siswa</h2>
            <p>{meta ? `${meta.total} siswa terdaftar` : 'Memuat data siswa...'}</p>
          </div>
          <div className="legend">
            <Badge value="reguler" />
            <Badge value="beasiswa" />
          </div>
        </div>

        {loading && students.length === 0 ? (
          <Loading label="Memuat data siswa..." />
        ) : error ? (
          <EmptyState
            title="Data siswa gagal dimuat"
            message={error.message}
            action={
              <button type="button" className="button button-ghost" onClick={() => reload()}>
                Coba lagi
              </button>
            }
          />
        ) : students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada siswa"
            message="Tambahkan siswa satu per satu atau impor lewat template Excel."
            action={
              <button type="button" className="button button-primary" onClick={openCreate}>
                <Plus size={18} />
                Input siswa
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table student-table">
                <thead>
                  <tr>
                    <th>NISN</th>
                    <th>Nama Siswa</th>
                    <th>Kelas</th>
                    <th>Nomor WA</th>
                    <th>Status</th>
                    <th>QR Code (NISN)</th>
                    <th className="align-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.id}>
                      <td className="mono">{student.nisn}</td>
                      <td>
                        <div className="person-cell">
                          <div>
                            <strong>{student.name}</strong>
                            <span>
                              {student.status === 'beasiswa' ? 'Penerima keringanan' : 'Siswa reguler'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{student.className}</td>
                      <td>{student.phone || '—'}</td>
                      <td>
                        <Badge value={student.status} />
                      </td>
                      <td className="qr-cell">
                        <QRCodeCanvas value={student.nisn} size={56} />
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => openEdit(student)}
                            aria-label={`Edit ${student.name}`}
                            title="Edit siswa"
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            type="button"
                            className="icon-button danger"
                            onClick={() => setDeleteTarget(student)}
                            aria-label={`Hapus ${student.name}`}
                            title="Hapus siswa"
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
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </section>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        eyebrow="Data siswa"
        title={editing ? 'Edit Data Siswa' : 'Input Data Siswa'}
        subtitle={
          editing
            ? 'Perubahan NISN juga memperbarui login akun siswa.'
            : 'Isi manual, atau unduh template Excel untuk input banyak sekaligus.'
        }
      >
        {!editing && (
          <div className="segmented">
            <button
              type="button"
              className={tab === 'manual' ? 'is-active' : ''}
              onClick={() => setTab('manual')}
            >
              Input Manual
            </button>
            <button
              type="button"
              className={tab === 'template' ? 'is-active' : ''}
              onClick={() => setTab('template')}
            >
              Pakai Template
            </button>
          </div>
        )}

        {tab === 'manual' || editing ? (
          <form id="student-form" className="form-stack" onSubmit={submitForm}>
            <div className="form-grid">
              <label className="field">
                <span>NISN</span>
                <input
                  value={form.nisn}
                  onChange={(event) => setForm({ ...form, nisn: event.target.value.replace(/\D/g, '').slice(0, 10) })}
                  placeholder="10 digit NISN"
                  inputMode="numeric"
                  required
                />
              </label>
              <label className="field">
                <span>Kelas</span>
                <input
                  value={form.className}
                  onChange={(event) => setForm({ ...form, className: event.target.value })}
                  placeholder="Contoh: 7A"
                  list="class-options"
                  required
                />
                <datalist id="class-options">
                  {classes.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </label>
            </div>

            <label className="field">
              <span>Nama Siswa</span>
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Nama lengkap"
                required
              />
            </label>

            <label className="field">
              <span>Nomor WA</span>
              <input
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                placeholder="08xx-xxxx-xxxx"
              />
              <small>Dipakai untuk pengingat tunggakan.</small>
            </label>

            <div className="field">
              <span>Status</span>
              <div className="radio-cards">
                <label className={form.status === 'reguler' ? 'is-selected' : ''}>
                  <input
                    type="radio"
                    name="status"
                    value="reguler"
                    checked={form.status === 'reguler'}
                    onChange={() => setForm({ ...form, status: 'reguler' })}
                  />
                  <strong>Reguler</strong>
                  <span>Tagihan penuh</span>
                </label>
                <label className={form.status === 'beasiswa' ? 'is-selected' : ''}>
                  <input
                    type="radio"
                    name="status"
                    value="beasiswa"
                    checked={form.status === 'beasiswa'}
                    onChange={() => setForm({ ...form, status: 'beasiswa' })}
                  />
                  <strong>Beasiswa</strong>
                  <span>Bisa diberi potongan</span>
                </label>
              </div>
            </div>

            {editing && (
              <div className="inline-note">
                <div>
                  <strong>Akun login siswa</strong>
                  <span>
                    Login NISN {editing.nisn} · dibuat {formatDate(editing.createdAt)}
                  </span>
                </div>
                <button type="button" className="button button-ghost button-sm" onClick={() => setResetTarget(editing)}>
                  <KeyRound size={16} />
                  Reset password
                </button>
              </div>
            )}

            {!editing && (
              <p className="form-hint">
                Akun login otomatis dibuat dengan NISN <code>{form.nisn || 'NISN'}</code> dan password
                awal yang sama dengan NISN.
              </p>
            )}
            {formError && <div className="form-error">{formError}</div>}
          </form>
        ) : (
          <div className="import-panel">
            <div className="template-card">
              <div>
                <span className="template-icon">
                  <FileSpreadsheet size={22} />
                </span>
                <div>
                  <strong>Template Excel</strong>
                  <p>Kolom: NISN, Nama Siswa, Kelas, Nomor WA, Status.</p>
                </div>
              </div>
              <button type="button" className="button button-ghost button-sm" onClick={downloadTemplate}>
                <Download size={16} />
                Unduh
              </button>
            </div>

            <label className="file-drop">
              <Upload size={24} />
              <strong>{importFile ? importFile.name : 'Pilih file Excel (.xlsx)'}</strong>
              <span>Isi data mulai baris kedua. Maksimal 500 siswa sekali impor.</span>
              <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleExcelFile} />
            </label>

            {importErrors.length > 0 && (
              <div className="form-error">
                <strong>Periksa file:</strong>
                <ul>
                  {importErrors.slice(0, 8).map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </div>
            )}

            {importResult && (
              <div className="import-result">
                <strong>Impor selesai</strong>
                <p>
                  {importResult.created.length} siswa ditambahkan, {importResult.skipped.length} dilewati.
                </p>
                {importResult.skipped.length > 0 && (
                  <ul>
                    {importResult.skipped.slice(0, 5).map((item) => (
                      <li key={item.nisn}>
                        {item.nisn}: {item.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={() => setFormOpen(false)}>
            Batal
          </button>
          {tab === 'manual' || editing ? (
            <button type="submit" form="student-form" className="button button-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Siswa'}
            </button>
          ) : (
            <button
              type="button"
              className="button button-primary"
              onClick={runImport}
              disabled={importing || !importFile}
            >
              {importing ? 'Mengimpor...' : 'Impor Siswa'}
            </button>
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(accountInfo)}
        onClose={() => setAccountInfo(null)}
        eyebrow="Akun siswa"
        title="Akun Login Dibuat"
        subtitle="Sampaikan detail ini kepada siswa atau orang tua."
        size="sm"
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={copyAccount}>
              Salin detail
            </button>
            <button type="button" className="button button-primary" onClick={() => setAccountInfo(null)}>
              Selesai
            </button>
          </>
        }
      >
        {accountInfo && (
          <div className="account-card">
            <div className="account-row">
              <span>Nama</span>
              <strong>{accountInfo.name}</strong>
            </div>
            <div className="account-row">
              <span>NISN (login)</span>
              <strong>{accountInfo.nisn}</strong>
            </div>
            <div className="account-row highlight">
              <span>Password awal</span>
              <strong>{accountInfo.initialPassword}</strong>
            </div>
            <p>Siswa atau orang tua masuk memakai NISN dan password awal tersebut.</p>
          </div>
        )}
      </Modal>

      <Modal
        open={promoteOpen}
        onClose={() => setPromoteOpen(false)}
        eyebrow="Data siswa"
        title="Naik Kelas Massal"
        subtitle="Pindahkan semua siswa aktif dari kelas asal ke kelas tujuan."
        size="sm"
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={() => setPromoteOpen(false)}>
              Batal
            </button>
            <button
              type="submit"
              form="promote-form"
              className="button button-primary"
              disabled={promoting}
            >
              {promoting ? 'Memproses...' : 'Proses Naik Kelas'}
            </button>
          </>
        }
      >
        <form id="promote-form" className="form-stack" onSubmit={submitPromote}>
          <div className="form-grid">
            <label className="field">
              <span>Kelas asal</span>
              <select
                value={promoteForm.fromClass}
                onChange={(event) => setPromoteForm({ ...promoteForm, fromClass: event.target.value })}
                required
              >
                <option value="">Pilih kelas</option>
                {classes.map((item) => (
                  <option key={item} value={item}>
                    Kelas {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Kelas tujuan</span>
              <input
                value={promoteForm.toClass}
                onChange={(event) => setPromoteForm({ ...promoteForm, toClass: event.target.value })}
                placeholder="Contoh: 8A"
                list="promote-class-options"
                required
              />
              <datalist id="promote-class-options">
                {classes.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
          </div>
          <p className="form-hint">
            Siswa berstatus aktif tidak ikut dipindahkan. Tagihan dan pembayaran lama
            tetap tersimpan dan tidak berubah.
          </p>
          {promoteError && <div className="form-error">{promoteError}</div>}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Hapus data siswa?"
        message={
          deleteTarget
            ? `${deleteTarget.name} (${deleteTarget.nisn}) akan dihapus beserta akun login dan tagihannya. Penghapusan ditolak jika sudah ada pembayaran.`
            : ''
        }
      />

      <ConfirmDialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        onConfirm={confirmReset}
        loading={resetting}
        danger={false}
        title="Reset password siswa?"
        confirmLabel="Reset password"
        message={
          resetTarget
            ? `Password ${resetTarget.name} akan dikembalikan ke password awal. Riwayat pembayaran tidak berubah.`
            : ''
        }
      />
    </div>
  );
}
