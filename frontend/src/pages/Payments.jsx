import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Banknote,
  CalendarDays,
  Pencil,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  TrendingUp,
  Users,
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
import { Pagination } from '../components/Pagination.jsx';
import { Receipt } from '../components/Receipt.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { formatCurrency, formatDate, initials, printArea, todayValue } from '../utils/format.js';

const emptyForm = {
  studentId: '',
  periodKey: '',
  billTypeId: '',
  billId: '',
  amount: '',
  paidAt: todayValue(),
  note: '',
};

export function Payments() {
  const toast = useToast();
  const { settings } = useSettings();
  const [month, setMonth] = useState('');
  const [className, setClassName] = useState('');
  const [billTypeId, setBillTypeId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (month) params.set('month', month);
    if (className) params.set('className', className);
    if (billTypeId) params.set('billTypeId', billTypeId);
    if (debouncedSearch) params.set('search', debouncedSearch);
    return params.toString();
  }, [page, month, className, billTypeId, debouncedSearch]);

  const { data, loading, error, reload } = useApi(`/payments?${query}`);
  const summaryApi = useApi(`/payments/summary?${query}`);
  const classesApi = useApi('/students/classes');
  const typesApi = useApi('/bill-types');
  const studentsApi = useApi('/students?limit=1000');

  const payments = data?.items || [];
  const meta = data?.meta;
  const summary = summaryApi.data?.data;
  const classes = classesApi.data?.data || [];
  const types = typesApi.data?.data || [];
  const students = studentsApi.data?.items || [];

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [studentBills, setStudentBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [queue, setQueue] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [receiptIndex, setReceiptIndex] = useState(0);
  const [receiptLoading, setReceiptLoading] = useState(false);

  const [studentQuery, setStudentQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const autocompleteRef = useRef(null);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ amount: '', paidAt: '', note: '' });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [savingVoid, setSavingVoid] = useState(false);

  const filteredStudents = useMemo(() => {
    const term = studentQuery.trim().toLowerCase();
    if (!term) return students.slice(0, 50);
    return students
      .filter(
        (student) =>
          student.name.toLowerCase().includes(term) ||
          student.nisn.includes(term) ||
          student.className.toLowerCase().includes(term),
      )
      .slice(0, 50);
  }, [students, studentQuery]);

  useEffect(() => {
    function handleOutside(event) {
      if (!autocompleteRef.current?.contains(event.target)) setShowSuggestions(false);
    }
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, []);

  const selectedBill = studentBills.find((bill) => String(bill.id) === String(form.billId));
  const availableFor = (bill, list = queue) =>
    Math.max(
      0,
      bill.remaining -
        list
          .filter((entry) => String(entry.billId) === String(bill.id))
          .reduce((sum, entry) => sum + Number(entry.amount), 0),
    );
  const selectedAvailable = selectedBill ? availableFor(selectedBill) : 0;
  const queueTotal = queue.reduce((sum, entry) => sum + Number(entry.amount), 0);
  const periods = Array.from(
    new Map(
      studentBills.map((bill) => [
        `${bill.academicYear}|${bill.semester}`,
        { key: `${bill.academicYear}|${bill.semester}`, label: `${bill.semester} ${bill.academicYear}` },
      ]),
    ).values(),
  );
  const periodBills = studentBills.filter(
    (bill) => `${bill.academicYear}|${bill.semester}` === form.periodKey && bill.remaining > 0,
  );
  const billOptions = Array.from(
    new Map(periodBills.map((bill) => [bill.billTypeId, { id: bill.billTypeId, name: bill.billType }])).values(),
  );

  function resetForm() {
    setForm({ ...emptyForm, paidAt: todayValue() });
    setStudentBills([]);
    setFormError('');
    setStudentQuery('');
    setShowSuggestions(false);
    setQueue([]);
  }

  function openForm() {
    resetForm();
    setFormOpen(true);
  }

  function handleStudentInput(value) {
    setStudentQuery(value);
    setShowSuggestions(true);
    const match = students.find(
      (student) => student.name.toLowerCase() === value.trim().toLowerCase(),
    );
    if (match) {
      if (String(match.id) !== String(form.studentId)) handleStudentChange(match.id, value);
      return;
    }
    if (form.studentId) {
      setForm({ ...emptyForm, paidAt: todayValue() });
      setStudentBills([]);
      setQueue([]);
    }
  }

  async function handleStudentChange(studentId, label) {
    const student = students.find((item) => String(item.id) === String(studentId));
    setStudentQuery(label ?? student?.name ?? '');
    setShowSuggestions(false);
    setForm({ ...emptyForm, studentId, paidAt: todayValue() });
    setStudentBills([]);
    setQueue([]);
    if (!studentId) return;
    setLoadingBills(true);
    try {
      const payload = await api.get('/bills', { studentId, limit: 100 });
      const items = payload.items || [];
      setStudentBills(items);
      const first = items.find((bill) => bill.remaining > 0);
      if (first) {
        setForm({
          studentId,
          periodKey: `${first.academicYear}|${first.semester}`,
          billTypeId: String(first.billTypeId),
          billId: String(first.id),
          amount: first.remaining,
          paidAt: todayValue(),
          note: '',
        });
      }
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setLoadingBills(false);
    }
  }

  function handlePeriodChange(periodKey) {
    const first = studentBills.find(
      (bill) => `${bill.academicYear}|${bill.semester}` === periodKey && bill.remaining > 0,
    );
    setForm({
      ...form,
      periodKey,
      billTypeId: first ? String(first.billTypeId) : '',
      billId: first ? String(first.id) : '',
      amount: first ? first.remaining : '',
    });
  }

  function handleTypeChange(typeId) {
    const bill = studentBills.find(
      (item) =>
        `${item.academicYear}|${item.semester}` === form.periodKey &&
        String(item.billTypeId) === String(typeId),
    );
    setForm({
      ...form,
      billTypeId: typeId,
      billId: bill ? String(bill.id) : '',
      amount: bill ? bill.remaining : '',
    });
  }

  function validateCurrentEntry() {
    if (!selectedBill) return 'Pilih tagihan yang akan dibayar.';
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return 'Jumlah bayar harus lebih dari 0.';
    if (amount > selectedAvailable) {
      return `Jumlah bayar melebihi sisa tagihan (${formatCurrency(selectedAvailable)}).`;
    }
    return '';
  }

  function addQueueEntry() {
    const problem = validateCurrentEntry();
    if (problem) {
      setFormError(problem);
      return;
    }
    const entry = {
      uid: `${Date.now()}-${queue.length}`,
      billId: Number(form.billId),
      billType: selectedBill.billType,
      periodLabel: `${selectedBill.semester} ${selectedBill.academicYear}`,
      amount: Number(form.amount),
      paidAt: form.paidAt,
      note: form.note,
    };
    const nextQueue = [...queue, entry];
    setQueue(nextQueue);
    setFormError('');

    const takenIds = new Set(nextQueue.map((item) => String(item.billId)));
    const free = studentBills.filter(
      (bill) => !takenIds.has(String(bill.id)) && availableFor(bill, nextQueue) > 0,
    );
    const nextBill =
      free.find((bill) => `${bill.academicYear}|${bill.semester}` === form.periodKey) || free[0];

    if (nextBill) {
      setForm({
        ...form,
        periodKey: `${nextBill.academicYear}|${nextBill.semester}`,
        billTypeId: String(nextBill.billTypeId),
        billId: String(nextBill.id),
        amount: availableFor(nextBill, nextQueue),
        note: '',
      });
    } else {
      setForm({ ...form, billTypeId: '', billId: '', amount: '', note: '' });
    }
    toast.success('Pembayaran ditambahkan ke daftar. Pilih jenis tagihan berikutnya.');
  }

  function removeQueue(uid) {
    setQueue((current) => current.filter((entry) => entry.uid !== uid));
    setFormError('');
  }

  async function submitPayment(event) {
    event.preventDefault();
    setFormError('');
    const problem = validateCurrentEntry();
    if (problem) {
      setFormError(problem);
      return;
    }
    const entries = [
      ...queue,
      { billId: Number(form.billId), amount: Number(form.amount), paidAt: form.paidAt, note: form.note },
    ];
    setSaving(true);
    const saved = [];
    try {
      for (const entry of entries) {
        const payload = await api.post('/payments', {
          billId: entry.billId,
          amount: entry.amount,
          paidAt: entry.paidAt,
          note: entry.note,
        });
        saved.push(payload.data);
      }
      toast.success(
        entries.length > 1 ? `${entries.length} pembayaran berhasil dicatat.` : saved[0].message,
      );
      setFormOpen(false);
      setQueue([]);
      setReceipts(saved);
      setReceiptIndex(0);
      reload({ silent: true });
      summaryApi.reload({ silent: true });
    } catch (requestError) {
      if (saved.length > 0) {
        const remaining = entries.slice(saved.length, entries.length - 1);
        setQueue(remaining.map((entry, index) => ({ ...entry, uid: `${Date.now()}-${index}` })));
        setFormError(
          `${saved.length} pembayaran tersimpan, sisanya belum. ${requestError.message}`,
        );
        reload({ silent: true });
        summaryApi.reload({ silent: true });
      } else {
        setFormError(requestError.message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function openReceipt(paymentId) {
    setReceiptLoading(true);
    try {
      const payload = await api.get(`/payments/${paymentId}`);
      setReceipts([payload.data]);
      setReceiptIndex(0);
    } catch (requestError) {
      toast.error(requestError.message);
    } finally {
      setReceiptLoading(false);
    }
  }

  function openEdit(payment) {
    setEditTarget(payment);
    setEditForm({
      amount: payment.amount,
      paidAt: payment.paidAt,
      note: payment.note || '',
    });
    setEditError('');
  }

  async function submitEdit(event) {
    event.preventDefault();
    if (!editTarget) return;
    setEditError('');
    setSavingEdit(true);
    try {
      const payload = await api.patch(`/payments/${editTarget.id}`, {
        amount: Number(editForm.amount),
        paidAt: editForm.paidAt,
        note: editForm.note,
      });
      toast.success(payload.message);
      setEditTarget(null);
      reload({ silent: true });
      summaryApi.reload({ silent: true });
    } catch (requestError) {
      setEditError(requestError.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function submitVoid(event) {
    event.preventDefault();
    if (!voidTarget) return;
    setVoidError('');
    setSavingVoid(true);
    try {
      const payload = await api.post(`/payments/${voidTarget.id}/void`, {
        reason: voidReason.trim(),
      });
      toast.success(payload.message);
      setVoidTarget(null);
      setVoidReason('');
      reload({ silent: true });
      summaryApi.reload({ silent: true });
    } catch (requestError) {
      setVoidError(requestError.message);
    } finally {
      setSavingVoid(false);
    }
  }

  return (
    <div className="page-stack">
      <section className="payment-hero">
        <div>
          <span className="eyebrow light">Loket pembayaran</span>
          <h2>Catat pembayaran tunai di loket</h2>
          <p>Pembayaran diterima langsung oleh bendahara. Kuitansi dapat dicetak setelah transaksi.</p>
        </div>
        <button type="button" className="button button-gold" onClick={openForm}>
          <Plus size={18} />
          Pembayaran Baru
        </button>
      </section>

      <section className="stats-grid stats-grid-4">
        <StatCard
          variant="outline"
          label="Transaksi"
          value={summary ? summary.transactionCount : '—'}
          hint={month ? 'Sesuai filter bulan' : 'Semua transaksi tercatat'}
          icon={ReceiptText}
        />
        <StatCard
          variant="outline"
          label="Total Pemasukan"
          value={summary ? formatCurrency(summary.totalAmount) : '—'}
          hint="Pembayaran tunai diterima"
          icon={Wallet}
        />
        <StatCard
          variant="outline"
          label="Siswa Membayar"
          value={summary ? summary.studentCount : '—'}
          hint="Siswa unik pada filter ini"
          icon={Users}
        />
        <StatCard
          variant="outline"
          label="Rata-rata"
          value={summary ? formatCurrency(summary.averageAmount) : '—'}
          hint="Per transaksi"
          icon={TrendingUp}
        />
      </section>

      <section className="panel">
        <div className="panel-head panel-head-wrap">
          <div>
            <h2>Riwayat Pembayaran</h2>
            <p>{meta ? `${meta.total} transaksi · ${month ? 'filter bulan aktif' : 'semua periode'}` : 'Memuat...'}</p>
          </div>
          <div className="toolbar-filters compact-filters">
            <input
              type="month"
              className="select"
              value={month}
              onChange={(event) => {
                setMonth(event.target.value);
                setPage(1);
              }}
              aria-label="Filter bulan"
            />
            <div className="search-field">
              <Search size={17} />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Cari siswa / kuitansi..."
                aria-label="Cari pembayaran"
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
              value={billTypeId}
              onChange={(event) => {
                setBillTypeId(event.target.value);
                setPage(1);
              }}
              aria-label="Filter jenis"
            >
              <option value="">Semua jenis</option>
              {types.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && payments.length === 0 ? (
          <Loading label="Memuat pembayaran..." />
        ) : error ? (
          <EmptyState
            title="Pembayaran gagal dimuat"
            message={error.message}
            action={
              <button type="button" className="button button-ghost" onClick={() => reload()}>
                Coba lagi
              </button>
            }
          />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={Banknote}
            title="Belum ada pembayaran"
            message="Catat pembayaran tunai pertama lewat tombol Pembayaran Baru."
            action={
              <button type="button" className="button button-primary" onClick={openForm}>
                <Plus size={18} />
                Pembayaran baru
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>No. Kuitansi</th>
                    <th>Siswa</th>
                    <th>Kelas</th>
                    <th>Jenis</th>
                    <th>Semester</th>
                    <th>Tanggal</th>
                    <th className="align-right">Jumlah</th>
                    <th className="align-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="mono">{payment.receiptNumber}</td>
                      <td>
                        <div className="person-cell">
                          {/* <span className="table-avatar">{initials(payment.studentName)}</span> */}
                          <div>
                            <strong>{payment.studentName}</strong>
                            <span>{payment.nisn}</span>
                          </div>
                        </div>
                      </td>
                      <td>{payment.className}</td>
                      <td>{payment.billType}</td>
                      <td>{payment.semester} {payment.academicYear}</td>
                      <td>{formatDate(payment.paidAt)}</td>
                      <td className={`align-right money${payment.isVoid ? ' is-void' : ''}`}>
                        {formatCurrency(payment.amount)}
                        {payment.isVoid && (
                          <div className="void-flag">
                            <Badge value="void" label="Dibatalkan" />
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => openReceipt(payment.id)}
                            title="Lihat / cetak kuitansi"
                            aria-label={`Buka kuitansi ${payment.receiptNumber}`}
                            disabled={receiptLoading}
                          >
                            <Printer size={17} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => openEdit(payment)}
                            title="Edit pembayaran"
                            aria-label={`Edit pembayaran ${payment.receiptNumber}`}
                            disabled={payment.isVoid}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            type="button"
                            className="icon-button danger"
                            onClick={() => {
                              setVoidTarget(payment);
                              setVoidReason('');
                              setVoidError('');
                            }}
                            title="Void pembayaran"
                            aria-label={`Void pembayaran ${payment.receiptNumber}`}
                            disabled={payment.isVoid}
                          >
                            <Ban size={17} />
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
        eyebrow="Pembayaran"
        title="Pembayaran Baru"
        subtitle="Pilih siswa, semester, dan jenis tagihan. Klik Tambah bila membayar lebih dari satu jenis tagihan."
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={() => setFormOpen(false)}>
              Batal
            </button>
            <button type="submit" form="payment-form" className="button button-primary" disabled={saving}>
              {saving
                ? 'Menyimpan...'
                : queue.length > 0
                  ? `Simpan ${queue.length + 1} Pembayaran`
                  : 'Simpan & Buat Kuitansi'}
            </button>
          </>
        }
      >
        <form id="payment-form" className="form-stack" onSubmit={submitPayment}>
          <label className="field">
            <span>Nama siswa</span>
            <div className="autocomplete" ref={autocompleteRef}>
              <input
                value={studentQuery}
                onChange={(event) => handleStudentInput(event.target.value)}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Ketik nama atau NISN siswa..."
                aria-label="Cari nama siswa"
                autoComplete="off"
                required
              />
              {showSuggestions && (
                <ul className="autocomplete-list" role="listbox">
                  {filteredStudents.length === 0 ? (
                    <li className="autocomplete-empty">Siswa tidak ditemukan</li>
                  ) : (
                    filteredStudents.map((student) => (
                      <li key={student.id}>
                        <button
                          type="button"
                          className={
                            String(form.studentId) === String(student.id) ? 'is-active' : ''
                          }
                          onClick={() => handleStudentChange(student.id)}
                        >
                          <strong>{student.name}</strong>
                          <span>
                            {student.className} · {student.nisn}
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          </label>

          {loadingBills && <Loading label="Mengambil tagihan siswa..." />}

          {form.studentId && !loadingBills && studentBills.length === 0 && (
            <EmptyState
              title="Belum ada tagihan"
              message="Siswa ini belum memiliki tagihan. Buat tagihan terlebih dahulu dari menu Tagihan."
            />
          )}

          {studentBills.length > 0 && (
            <>
              <div className="form-grid">
                <label className="field">
                  <span>Semester</span>
                  <select
                    value={form.periodKey}
                    onChange={(event) => handlePeriodChange(event.target.value)}
                    required
                  >
                    {periods.map((period) => (
                      <option key={period.key} value={period.key}>
                        {period.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Jenis tagihan</span>
                  <select
                    value={form.billTypeId}
                    onChange={(event) => handleTypeChange(event.target.value)}
                    required
                  >
                    <option value="">Pilih jenis</option>
                    {billOptions.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {selectedBill ? (
                <div className="bill-summary">
                  <div>
                    <span>Nominal</span>
                    <strong>{formatCurrency(selectedBill.amount)}</strong>
                  </div>
                  <div>
                    <span>Potongan</span>
                    <strong>{formatCurrency(selectedBill.discount)}</strong>
                  </div>
                  <div>
                    <span>Sudah dibayar</span>
                    <strong>{formatCurrency(selectedBill.paidAmount)}</strong>
                  </div>
                  <div className="highlight">
                    <span>Sisa tagihan</span>
                    <strong>{formatCurrency(selectedBill.remaining)}</strong>
                  </div>
                  {selectedAvailable < selectedBill.remaining && (
                    <div className="highlight">
                      <span>Tersisa untuk dibayar</span>
                      <strong>{formatCurrency(selectedAvailable)}</strong>
                    </div>
                  )}
                </div>
              ) : (
                <div className="inline-note">
                  <div>
                    <strong>Tidak ada tagihan aktif</strong>
                    <span>Semua tagihan pada semester dan jenis ini sudah lunas.</span>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="form-grid">
            <label className="field">
              <span>Jumlah bayar</span>
              <MoneyInput
                value={form.amount}
                onChange={(value) => setForm({ ...form, amount: value })}
                placeholder="0"
                disabled={!selectedBill}
              />
            </label>
            <label className="field">
              <span>Tanggal bayar</span>
              <input
                type="date"
                value={form.paidAt}
                max={todayValue()}
                onChange={(event) => setForm({ ...form, paidAt: event.target.value })}
                required
              />
            </label>
          </div>

          <label className="field">
            <span>Catatan (opsional)</span>
            <input
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
              placeholder="Contoh: dibayar oleh orang tua"
            />
          </label>

          {selectedBill && Number(form.amount) > 0 && (
            <p className="form-hint">
              Sisa setelah pembayaran ini:{' '}
              <strong>{formatCurrency(Math.max(0, selectedAvailable - Number(form.amount)))}</strong>
            </p>
          )}

          {queue.length > 0 && (
            <div className="payment-queue">
              <div className="queue-head">
                <strong>Daftar pembayaran ({queue.length})</strong>
                <span>Total {formatCurrency(queueTotal)}</span>
              </div>
              {queue.map((entry) => (
                <div className="queue-row" key={entry.uid}>
                  <div>
                    <strong>{entry.billType}</strong>
                    <span>
                      {entry.periodLabel} · {formatCurrency(entry.amount)}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-button danger"
                    onClick={() => removeQueue(entry.uid)}
                    title="Hapus dari daftar"
                    aria-label={`Hapus pembayaran ${entry.billType}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <p className="queue-note">
                Semua pembayaran pada daftar disimpan sekaligus, masing-masing mendapat kuitansi
                sendiri.
              </p>
            </div>
          )}

          <div className="form-actions left">
            <button
              type="button"
              className="button button-ghost"
              onClick={addQueueEntry}
              disabled={saving || !selectedBill}
            >
              <Plus size={16} />
              Tambah pembayaran
            </button>
            <small className="form-hint">
              Klik Tambah untuk menyimpan pembayaran ini lalu lanjut ke jenis tagihan berikutnya.
            </small>
          </div>

          {formError && <div className="form-error">{formError}</div>}
        </form>
      </Modal>

      <Modal
        open={receipts.length > 0}
        onClose={() => {
          setReceipts([]);
          setReceiptIndex(0);
        }}
        eyebrow="Bukti pembayaran"
        title="Pembayaran Berhasil"
        subtitle={
          receipts.length > 1
            ? `Kuitansi ${receiptIndex + 1} dari ${receipts.length} · periksa lalu cetak satu per satu.`
            : 'Periksa bukti, lalu cetak untuk diberikan kepada siswa.'
        }
        footer={
          <>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                setReceipts([]);
                setReceiptIndex(0);
              }}
            >
              Selesai
            </button>
            {receipts.length > 1 && (
              <button
                type="button"
                className="button button-ghost"
                onClick={() => setReceiptIndex((index) => Math.max(0, index - 1))}
                disabled={receiptIndex === 0}
              >
                Sebelumnya
              </button>
            )}
            {receipts.length > 1 && (
              <button
                type="button"
                className="button button-ghost"
                onClick={() =>
                  setReceiptIndex((index) => Math.min(receipts.length - 1, index + 1))
                }
                disabled={receiptIndex === receipts.length - 1}
              >
                Berikutnya
              </button>
            )}
            <button
              type="button"
              className="button button-primary"
              onClick={() => printArea('receipt')}
            >
              <Printer size={18} />
              Cetak Bukti
            </button>
          </>
        }
      >
        <Receipt payment={receipts[receiptIndex]} settings={settings} />
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        eyebrow="Pembayaran"
        title="Edit Pembayaran"
        subtitle={
          editTarget
            ? `Kuitansi ${editTarget.receiptNumber} · ${editTarget.studentName}`
            : ''
        }
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={() => setEditTarget(null)}>
              Batal
            </button>
            <button
              type="submit"
              form="edit-payment-form"
              className="button button-primary"
              disabled={savingEdit}
            >
              {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </>
        }
      >
        <form id="edit-payment-form" className="form-stack" onSubmit={submitEdit}>
          <div className="form-grid">
            <label className="field">
              <span>Jumlah bayar</span>
              <MoneyInput
                value={editForm.amount}
                onChange={(value) => setEditForm({ ...editForm, amount: value })}
                placeholder="0"
              />
            </label>
            <label className="field">
              <span>Tanggal bayar</span>
              <input
                type="date"
                value={editForm.paidAt}
                max={todayValue()}
                onChange={(event) => setEditForm({ ...editForm, paidAt: event.target.value })}
                required
              />
            </label>
          </div>

          <label className="field">
            <span>Catatan (opsional)</span>
            <input
              value={editForm.note}
              onChange={(event) => setEditForm({ ...editForm, note: event.target.value })}
              placeholder="Contoh: dibayar oleh orang tua"
            />
          </label>

          <p className="form-hint">
            Jumlah baru dibatasi sisa tagihan siswa setelah pembayaran lain dipotong.
          </p>

          {editError && <div className="form-error">{editError}</div>}
        </form>
      </Modal>

      <Modal
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        eyebrow="Pembayaran"
        title="Void Pembayaran"
        subtitle={
          voidTarget
            ? `Kuitansi ${voidTarget.receiptNumber} · ${voidTarget.studentName} · ${formatCurrency(voidTarget.amount)}`
            : ''
        }
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={() => setVoidTarget(null)}>
              Batal
            </button>
            <button
              type="submit"
              form="void-payment-form"
              className="button button-danger"
              disabled={savingVoid}
            >
              {savingVoid ? 'Memproses...' : 'Batalkan Pembayaran'}
            </button>
          </>
        }
      >
        <form id="void-payment-form" className="form-stack" onSubmit={submitVoid}>
          <p className="form-hint">
            Pembayaran yang dibatalkan tidak dihitung dalam pemasukan dan tidak bisa
            dikembalikan. Riwayat kuitansi tetap tersimpan.
          </p>
          <label className="field">
            <span>Alasan pembatalan</span>
            <input
              value={voidReason}
              onChange={(event) => setVoidReason(event.target.value)}
              placeholder="Contoh: salah input nominal"
              minLength={3}
              required
            />
          </label>
          {voidError && <div className="form-error">{voidError}</div>}
        </form>
      </Modal>
    </div>
  );
}
