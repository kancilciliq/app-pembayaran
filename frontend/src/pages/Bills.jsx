import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgePercent,
  FilePlus2,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useApi, useDebounced } from '../hooks/useApi.js';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { Badge } from '../components/Badge.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Loading } from '../components/Loading.jsx';
import { Modal } from '../components/Modal.jsx';
import { MoneyInput } from '../components/MoneyInput.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { Pagination } from '../components/Pagination.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { formatCurrency, formatDate } from '../utils/format.js';

const emptyGenerate = {
  scope: 'all',
  studentId: '',
  className: '',
  billTypeId: '',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  amount: '',
  dueDate: '',
  notes: '',
};

export function Bills() {
  const toast = useToast();
  const { settings } = useSettings();
  const [search, setSearch] = useState('');
  const [className, setClassName] = useState('');
  const [billTypeId, setBillTypeId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (className) params.set('className', className);
    if (billTypeId) params.set('billTypeId', billTypeId);
    if (status) params.set('status', status);
    return params.toString();
  }, [page, debouncedSearch, className, billTypeId, status]);

  const { data, loading, error, reload } = useApi(`/bills?${query}`);
  const summaryApi = useApi('/bills/summary');
  const typesApi = useApi('/bill-types');
  const classesApi = useApi('/students/classes');
  const studentsApi = useApi('/students?limit=1000');

  const bills = data?.items || [];
  const meta = data?.meta;
  const summary = summaryApi.data?.data;
  const types = typesApi.data?.data || [];
  const classes = classesApi.data?.data || [];
  const students = studentsApi.data?.items || [];
  const billableStudents = students;
  const beasiswaStudents = useMemo(
    () => students.filter((student) => student.status === 'beasiswa'),
    [students],
  );

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateForm, setGenerateForm] = useState(emptyGenerate);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');

  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountStudentId, setDiscountStudentId] = useState('');
  const [discountBills, setDiscountBills] = useState([]);
  const [discountValues, setDiscountValues] = useState({});
  const [discountLoading, setDiscountLoading] = useState(false);
  const [savingDiscount, setSavingDiscount] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!discountOpen || !discountStudentId) {
      setDiscountBills([]);
      setDiscountValues({});
      return;
    }
    let active = true;
    setDiscountLoading(true);
    api
      .get('/bills', { studentId: discountStudentId, limit: 100 })
      .then((payload) => {
        if (!active) return;
        const items = payload.items || [];
        setDiscountBills(items);
        setDiscountValues(Object.fromEntries(items.map((bill) => [bill.id, bill.discount])));
      })
      .catch((requestError) => toast.error(requestError.message))
      .finally(() => {
        if (active) setDiscountLoading(false);
      });
    return () => {
      active = false;
    };
  }, [discountOpen, discountStudentId, toast]);

  function openGenerate() {
    setGenerateForm({
      ...emptyGenerate,
      academicYear: settings?.academicYear || '2026/2027',
      semester: settings?.semester || 'Ganjil',
      studentId: '',
      billTypeId: billTypeId || '',
    });
    setGenerateError('');
    setGenerateOpen(true);
  }

  async function printBills() {
    try {
      await api.download(
        '/bills/export',
        {
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(className ? { className } : {}),
          ...(billTypeId ? { billTypeId } : {}),
          ...(status ? { status } : {}),
        },
        `tagihan-siswa-${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
      toast.success('Tagihan diekspor ke Excel.');
    } catch (requestError) {
      toast.error(requestError.message);
    }
  }

  function openDiscount(studentId = '') {
    setDiscountStudentId(String(studentId || ''));
    setDiscountOpen(true);
  }

  async function submitGenerate(event) {
    event.preventDefault();
    setGenerateError('');
    setGenerating(true);
    try {
      const body = {
        scope: generateForm.scope,
        billTypeId: Number(generateForm.billTypeId),
        academicYear: generateForm.academicYear,
        semester: generateForm.semester,
        amount: Number(generateForm.amount),
        dueDate: generateForm.dueDate || null,
        notes: generateForm.notes || '',
      };
      if (generateForm.scope === 'student') body.studentId = Number(generateForm.studentId);
      if (generateForm.scope === 'class') body.className = generateForm.className;
      const payload = await api.post('/bills/generate', body);
      toast.success(payload.message);
      setGenerateOpen(false);
      reload({ silent: true });
      summaryApi.reload({ silent: true });
    } catch (requestError) {
      setGenerateError(requestError.message);
    } finally {
      setGenerating(false);
    }
  }

  const changedDiscounts = discountBills.filter(
    (bill) => Number(discountValues[bill.id] || 0) !== Number(bill.discount),
  );

  async function saveDiscounts() {
    if (changedDiscounts.length === 0) return;
    setSavingDiscount(true);
    try {
      for (const bill of changedDiscounts) {
        await api.patch(`/bills/${bill.id}/discount`, {
          discount: Number(discountValues[bill.id] || 0),
        });
      }
      toast.success(`Potongan ${changedDiscounts.length} tagihan disimpan.`);
      const payload = await api.get('/bills', {
        studentId: discountStudentId,
        limit: 100,
      });
      setDiscountBills(payload.items || []);
      setDiscountValues(
        Object.fromEntries((payload.items || []).map((bill) => [bill.id, bill.discount])),
      );
      reload({ silent: true });
      summaryApi.reload({ silent: true });
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setSavingDiscount(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/bills/${deleteTarget.id}`);
      toast.success('Tagihan dihapus.');
      setDeleteTarget(null);
      reload({ silent: true });
      summaryApi.reload({ silent: true });
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="action-grid">
        <button type="button" className="action-card" onClick={openGenerate}>
          <span className="action-icon">
            <FilePlus2 size={20} />
          </span>
          <span>
            <strong>Tambah Tagihan</strong>
            <small>Buat tagihan siswa</small>
          </span>
        </button>
        <button type="button" className="action-card" onClick={() => openDiscount()}>
          <span className="action-icon">
            <BadgePercent size={20} />
          </span>
          <span>
            <strong>Potongan Biaya Tagihan</strong>
            <small>Atur keringanan untuk siswa beasiswa</small>
          </span>
        </button>
        <button type="button" className="action-card" onClick={printBills}>
          <span className="action-icon">
            <Printer size={20} />
          </span>
          <span>
            <strong>Cetak Tagihan</strong>
            <small>Unduh rekap tunggakan format Excel</small>
          </span>
        </button>
      </section>

      <section className="stats-grid stats-grid-4">
        <StatCard
          variant="outline"
          label="Total Tagihan"
          value={summary ? formatCurrency(summary.totalAmount) : '—'}
          hint={summary ? `${summary.billCount} tagihan · ${summary.periodLabel}` : 'Memuat...'}
          icon={ReceiptText}
        />
        <StatCard
          variant="outline"
          label="Sudah Dibayar"
          value={summary ? formatCurrency(summary.totalPaid) : '—'}
          hint="Akumulasi semua periode"
          icon={Wallet}
        />
        <StatCard
          variant="outline"
          label="Potongan"
          value={summary ? formatCurrency(summary.totalDiscount) : '—'}
          hint="Keringanan siswa beasiswa"
          icon={BadgePercent}
        />
        <StatCard
          variant="outline"
          label="Sisa Tunggakan"
          value={summary ? formatCurrency(summary.totalRemaining) : '—'}
          hint={summary ? `${summary.partialBills} tagihan dibayar sebagian` : 'Memuat...'}
          icon={AlertCircle}
          className="stat-arrears"
        />
      </section>

      <section className="panel" id="bill-table">
        <div className="panel-head panel-head-wrap">
          <div>
            <h2>Kelola Data Tagihan Siswa</h2>
            <p>{meta ? `${meta.total} tagihan · ${meta.total} ditampilkan` : 'Memuat tagihan...'}</p>
          </div>
          <div className="toolbar-filters compact-filters">
            <div className="search-field">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Cari siswa..."
                aria-label="Cari tagihan"
              />
            </div>
            <select
              className="select"
              value={className}
              onChange={(event) => {
                setClassName(event.target.value);
                setPage(1);
              }}
              aria-label="Filter kelas tagihan"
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
              value={billTypeId}
              onChange={(event) => {
                setBillTypeId(event.target.value);
                setPage(1);
              }}
              aria-label="Filter jenis tagihan"
            >
              <option value="">Semua jenis</option>
              {types.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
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
              aria-label="Filter status tagihan"
            >
              <option value="">Semua status</option>
              <option value="belum_bayar">Belum bayar</option>
              <option value="sebagian">Sebagian</option>
              <option value="lunas">Lunas</option>
            </select>
          </div>
        </div>

        {loading && bills.length === 0 ? (
          <Loading label="Memuat tagihan..." />
        ) : error ? (
          <EmptyState
            title="Tagihan gagal dimuat"
            message={error.message}
            action={
              <button type="button" className="button button-ghost" onClick={() => reload()}>
                Coba lagi
              </button>
            }
          />
        ) : bills.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="Belum ada tagihan"
            message="Gunakan Tambah Tagihan Otomatis untuk membuat tagihan periode ini."
            action={
              <button type="button" className="button button-primary" onClick={openGenerate}>
                <Plus size={18} />
                Tambah tagihan
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>Kelas</th>
                    <th>Jenis Tagihan</th>
                    <th>Semester</th>
                    <th className="align-right">Nominal</th>
                    <th className="align-right">Potongan</th>
                    <th className="align-right">Sisa</th>
                    <th>Status</th>
                    <th className="align-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((bill) => (
                    <tr key={bill.id}>
                      <td>
                        <div className="person-cell">
                          <div>
                            <strong>{bill.studentName}</strong>
                            <span>{bill.nisn}</span>
                          </div>
                        </div>
                      </td>
                      <td>{bill.className}</td>
                      <td>{bill.billType}</td>
                      <td>{bill.periodLabel}</td>
                      <td className="align-right money">{formatCurrency(bill.amount)}</td>
                      <td className="align-right money">
                        {bill.discount > 0 ? `− ${formatCurrency(bill.discount)}` : '—'}
                      </td>
                      <td className="align-right money">{formatCurrency(bill.remaining)}</td>
                      <td>
                        <Badge value={bill.status} />
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button danger"
                            onClick={() => setDeleteTarget(bill)}
                            title="Hapus tagihan"
                            aria-label={`Hapus tagihan ${bill.studentName} ${bill.billType}`}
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
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        eyebrow="Penagihan"
        title="Tambah Tagihan Otomatis"
        subtitle="Tagihan yang sudah ada pada periode dan jenis yang sama akan dilewati."
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={() => setGenerateOpen(false)}>
              Batal
            </button>
            <button
              type="submit"
              form="generate-form"
              className="button button-primary"
              disabled={generating}
            >
              {generating ? 'Membuat...' : 'Buat Tagihan'}
            </button>
          </>
        }
      >
        <form id="generate-form" className="form-stack" onSubmit={submitGenerate}>
          <div className="field">
            <span>Target siswa</span>
            <div className="segmented">
              <button
                type="button"
                className={generateForm.scope === 'all' ? 'is-active' : ''}
                onClick={() => setGenerateForm({ ...generateForm, scope: 'all', studentId: '', className: '' })}
              >
                Semua siswa
              </button>
              <button
                type="button"
                className={generateForm.scope === 'class' ? 'is-active' : ''}
                onClick={() => setGenerateForm({ ...generateForm, scope: 'class', studentId: '', className: '' })}
              >
                Per kelas
              </button>
              <button
                type="button"
                className={generateForm.scope === 'student' ? 'is-active' : ''}
                onClick={() => setGenerateForm({ ...generateForm, scope: 'student', className: '' })}
              >
                Per siswa
              </button>
            </div>
          </div>

          <div className="form-grid">
            {generateForm.scope === 'class' && (
              <label className="field">
                <span>Kelas</span>
                <select
                  value={generateForm.className}
                  onChange={(event) => setGenerateForm({ ...generateForm, className: event.target.value })}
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
            )}
            {generateForm.scope === 'student' && (
              <label className="field">
                <span>Nama siswa</span>
                <select
                  value={generateForm.studentId}
                  onChange={(event) => setGenerateForm({ ...generateForm, studentId: event.target.value })}
                  required
                >
                  <option value="">Pilih siswa</option>
                  {billableStudents.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name} — {student.className} ({student.nisn})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field">
              <span>Jenis tagihan</span>
              <select
                value={generateForm.billTypeId}
                onChange={(event) => setGenerateForm({ ...generateForm, billTypeId: event.target.value })}
                required
              >
                <option value="">Pilih jenis</option>
                {types.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Tahun ajaran</span>
              <input
                value={generateForm.academicYear}
                onChange={(event) => setGenerateForm({ ...generateForm, academicYear: event.target.value })}
                placeholder="2026/2027"
                required
              />
            </label>
            <label className="field">
              <span>Semester</span>
              <select
                value={generateForm.semester}
                onChange={(event) => setGenerateForm({ ...generateForm, semester: event.target.value })}
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </label>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Nominal tagihan</span>
              <MoneyInput
                value={generateForm.amount}
                onChange={(value) => setGenerateForm({ ...generateForm, amount: value })}
                placeholder="1.350.000"
              />
            </label>
            <label className="field">
              <span>Jatuh tempo (opsional)</span>
              <input
                type="date"
                value={generateForm.dueDate}
                onChange={(event) => setGenerateForm({ ...generateForm, dueDate: event.target.value })}
              />
            </label>
          </div>

          <label className="field">
            <span>Catatan (opsional)</span>
            <input
              value={generateForm.notes}
              onChange={(event) => setGenerateForm({ ...generateForm, notes: event.target.value })}
              placeholder="Contoh: Tagihan semester ganjil"
            />
          </label>

          {generateError && <div className="form-error">{generateError}</div>}
        </form>
      </Modal>

      <Modal
        open={discountOpen}
        onClose={() => setDiscountOpen(false)}
        eyebrow="Keringanan"
        title="Potongan Biaya Tagihan"
        subtitle="Hanya siswa berstatus beasiswa yang dapat diberi potongan."
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={() => setDiscountOpen(false)}>
              Batal
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={saveDiscounts}
              disabled={savingDiscount || changedDiscounts.length === 0}
            >
              {savingDiscount ? 'Menyimpan...' : `Simpan Potongan${changedDiscounts.length ? ` (${changedDiscounts.length})` : ''}`}
            </button>
          </>
        }
      >
        <div className="form-stack">
          <label className="field">
            <span>Pilih siswa (beasiswa)</span>
            <select
              value={discountStudentId}
              onChange={(event) => setDiscountStudentId(event.target.value)}
            >
              <option value="">Pilih siswa beasiswa</option>
              {beasiswaStudents.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name} — {student.className} ({student.nisn})
                </option>
              ))}
            </select>
            {beasiswaStudents.length === 0 && (
              <small>Belum ada siswa berstatus beasiswa. Ubah status siswa menu Data Siswa.</small>
            )}
          </label>

          {discountLoading ? (
            <Loading label="Memuat tagihan siswa..." />
          ) : discountBills.length === 0 ? (
            <EmptyState
              title={discountStudentId ? 'Siswa ini belum punya tagihan' : 'Pilih siswa beasiswa terlebih dahulu'}
              message={
                discountStudentId
                  ? 'Buat tagihan lebih dulu dari menu Tambah Tagihan.'
                  : 'Daftar tagihan siswa beasiswa akan muncul setelah siswa dipilih.'
              }
            />
          ) : (
            <div className="discount-list">
              {discountBills.map((bill) => (
                <div className="discount-row" key={bill.id}>
                  <div className="discount-info">
                    <strong>
                      {bill.billType} <span>{bill.periodLabel}</span>
                    </strong>
                    <p>
                      Nominal {formatCurrency(bill.amount)} · sudah dibayar{' '}
                      {formatCurrency(bill.paidAmount)}
                    </p>
                    {bill.dueDate && <small>Jatuh tempo {formatDate(bill.dueDate)}</small>}
                  </div>
                  <div className="discount-input">
                    <label htmlFor={`discount-${bill.id}`}>Potongan (Rp)</label>
                    <MoneyInput
                      id={`discount-${bill.id}`}
                      value={discountValues[bill.id] ?? 0}
                      onChange={(value) =>
                        setDiscountValues({ ...discountValues, [bill.id]: value === '' ? 0 : value })
                      }
                    />
                    <small>Sisa {formatCurrency(Math.max(0, bill.amount - Number(discountValues[bill.id] || 0) - bill.paidAmount))}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Hapus tagihan?"
        message={
          deleteTarget
            ? `Tagihan ${deleteTarget.billType} ${deleteTarget.periodLabel} untuk ${deleteTarget.studentName} akan dihapus. Penghapusan ditolak jika tagihan sudah memiliki pembayaran.`
            : ''
        }
      />
    </div>
  );
}
