import { formatCurrency, formatDate, formatDateTime, terbilang } from '../utils/format.js';

export function Receipt({ payment, settings }) {
  if (!payment) return null;
  const school = settings || {
    name: 'SMP Negeri 2 Harapan',
    address: 'Jl. Pendidikan No. 12, Kota Harapan',
    phone: '(021) 555-0123',
    treasurerName: 'Bendahara Sekolah',
  };
  const lunas = payment.billStatus === 'lunas';

  return (
    <div className="receipt-print receipt-card">
      <div className="receipt-school">
        {/* <div className="receipt-school-mark">
          <img src="/logo.png" alt="" />
        </div> */}
        <h3>{school.name}</h3>
        <p>
          {school.address}
          {school.phone ? ` · ${school.phone}` : ''}
        </p>
      </div>

      <div className="receipt-rule" />
      <p className="receipt-kicker">BUKTI PEMBAYARAN</p>
      <p className="receipt-number">
        No. {payment.receiptNumber} · {formatDate(payment.paidAt, { long: true })}
      </p>
      <div className="receipt-rule" />

      <dl className="receipt-rows">
        <div>
          <dt>NISN</dt>
          <dd>{payment.nisn}</dd>
        </div>
        <div>
          <dt>Nama siswa</dt>
          <dd>{payment.studentName}</dd>
        </div>
        <div>
          <dt>Kelas</dt>
          <dd>{payment.className}</dd>
        </div>
        <div>
          <dt>Semester</dt>
          <dd>
            {payment.semester} {payment.academicYear}
          </dd>
        </div>
        <div>
          <dt>Jenis tagihan</dt>
          <dd>{payment.billType}</dd>
        </div>
        <div>
          <dt>Metode</dt>
          <dd>Tunai</dd>
        </div>
        {payment.note ? (
          <div>
            <dt>Catatan</dt>
            <dd>{payment.note}</dd>
          </div>
        ) : null}
      </dl>

      <div className="receipt-amount">
        <span>Jumlah dibayar</span>
        <strong>{formatCurrency(payment.amount)}</strong>
      </div>
      <p className="receipt-words">Terbilang: {terbilang(payment.amount)}</p>

      {!lunas && (
        <p className="receipt-remaining">
          Sisa tagihan setelah pembayaran ini: <strong>{formatCurrency(payment.billRemaining)}</strong>
        </p>
      )}

      <div className="receipt-footer">
        <div>
          <span>Petugas loket</span>
          <strong>{payment.cashierName}</strong>
        </div>
        <div className={`receipt-stamp ${lunas ? 'is-paid' : 'is-partial'}`}>
          {lunas ? 'LUNAS' : 'SEBAGIAN'}
        </div>
      </div>
      <p className="receipt-printed">
        Simpan bukti ini sebagai tanda pembayaran yang sah. Dicetak {formatDateTime(new Date())}
      </p>
    </div>
  );
}
