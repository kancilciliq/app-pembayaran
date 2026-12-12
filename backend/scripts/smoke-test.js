import assert from 'node:assert/strict';
import 'dotenv/config';
import mysql from 'mysql2/promise';
import ExcelJS from 'exceljs';
import { withTrustedAuth } from '../src/config/db-options.js';

const BASE = process.env.API_URL || 'http://localhost:4000/api';
const today = new Date().toISOString().slice(0, 10);
const TEST_NISN = ['0099999999', '0088888888'];

async function cleanupTestStudents() {
  const connection = await mysql.createConnection(withTrustedAuth({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
  }));

  try {
    const placeholders = TEST_NISN.map(() => '?').join(', ');
    const [students] = await connection.query(
      `SELECT id FROM students WHERE nisn IN (${placeholders})`,
      TEST_NISN,
    );
    if (students.length === 0) return;

    const ids = students.map((row) => row.id);
    const studentPlaceholders = ids.map(() => '?').join(', ');
    await connection.query(
      `DELETE p FROM payments p
         JOIN bills b ON b.id = p.bill_id
        WHERE b.student_id IN (${studentPlaceholders})`,
      ids,
    );
    await connection.query(
      `DELETE FROM bills WHERE student_id IN (${studentPlaceholders})`,
      ids,
    );
    await connection.query(
      `DELETE FROM users WHERE student_id IN (${studentPlaceholders})`,
      ids,
    );
    await connection.query(
      `DELETE FROM students WHERE id IN (${studentPlaceholders})`,
      ids,
    );
    console.log(`  ok  membersihkan data uji lama (${ids.length} siswa)`);
  } finally {
    await connection.end();
  }
}

async function downloadFile(path, token) {
  const response = await fetch(`${BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return {
    status: response.status,
    type: response.headers.get('content-type') || '',
    buffer: Buffer.from(await response.arrayBuffer()),
  };
}

async function buildStudentTemplate(rows) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Siswa');
  sheet.addRow(['NISN', 'Nama Siswa', 'Kelas', 'Nomor WA', 'Status']);
  rows.forEach((row) => sheet.addRow(row));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

async function call(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

function ok(result, label) {
  assert.ok(result.status >= 200 && result.status < 300, `${label}: HTTP ${result.status} ${JSON.stringify(result.payload)}`);
  console.log(`  ok  ${label}`);
  return result.payload;
}

async function run() {
  console.log(`Smoke test API: ${BASE}`);
  await cleanupTestStudents();

  ok(await call('/health'), 'health check');

  const login = ok(
    await call('/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'Admin123!' },
    }),
    'login admin',
  );
  const adminToken = login.data.token;

  const dashboard = ok(await call('/dashboard', { token: adminToken }), 'dashboard admin');
  assert.ok(dashboard.data.stats.studentsTotal > 0, 'dashboard harus punya siswa');

  const types = ok(await call('/bill-types', { token: adminToken }), 'daftar jenis tagihan');
  const spp = types.data.find((item) => item.name === 'SPP');
  assert.ok(spp, 'jenis tagihan SPP harus ada');

  const student = ok(
    await call('/students', {
      method: 'POST',
      token: adminToken,
      body: {
        nisn: '0099999999',
        name: 'Siswa Uji Otomatis',
        className: '9Z',
        phone: '081200000000',
        status: 'reguler',
      },
    }),
    'buat siswa + akun',
  );
  const studentId = student.data.student.id;
  assert.strictEqual(student.data.account.username, '0099999999');

  const bill = ok(
    await call('/bills/generate', {
      method: 'POST',
      token: adminToken,
      body: {
        scope: 'student',
        studentId,
        billTypeId: spp.id,
        academicYear: dashboard.data.period.academicYear,
        semester: dashboard.data.period.semester,
        amount: 1350000,
        dueDate: '2026-12-31',
        notes: 'Tagihan uji otomatis',
      },
    }),
    'buat tagihan otomatis',
  );
  assert.equal(bill.data.created, 1);

  const duplicate = ok(
    await call('/bills/generate', {
      method: 'POST',
      token: adminToken,
      body: {
        scope: 'student',
        studentId,
        billTypeId: spp.id,
        academicYear: dashboard.data.period.academicYear,
        semester: dashboard.data.period.semester,
        amount: 1350000,
      },
    }),
    'tagihan duplikat dilewati',
  );
  assert.equal(duplicate.data.skipped, 1);

  const bills = ok(
    await call(`/bills?studentId=${studentId}`, { token: adminToken }),
    'daftar tagihan siswa uji',
  );
  const billId = bills.items[0].id;

  const discount = ok(
    await call(`/bills/${billId}/discount`, {
      method: 'PATCH',
      token: adminToken,
      body: { discount: 100000 },
    }),
    'potongan tagihan',
  );
  assert.equal(discount.data.discount, 100000);

  const payment = ok(
    await call('/payments', {
      method: 'POST',
      token: adminToken,
      body: { billId, amount: 500000, paidAt: today, note: 'Uji otomatis' },
    }),
    'catat pembayaran',
  );
  assert.match(payment.data.receiptNumber, /^[A-Z0-9]+\.\d{4}\.\d{3,}$/);
  assert.equal(payment.data.amount, 500000);

  const receipt = ok(
    await call(`/payments/${payment.data.id}`, { token: adminToken }),
    'bukti pembayaran',
  );
  assert.equal(receipt.data.studentId, studentId);
  assert.equal(receipt.data.remaining, undefined);

  const report = ok(
    await call('/reports/payments', { token: adminToken }),
    'rekap pembayaran',
  );
  assert.ok(report.data.summary.transactionCount >= 19);

  const template = await downloadFile('/students/template', adminToken);
  assert.equal(template.status, 200, 'template Excel harus terunduh');
  assert.match(template.type, /spreadsheetml/, 'template harus berformat xlsx');
  console.log('  ok  template Excel siswa');

  const studentsExcel = await downloadFile('/students/export', adminToken);
  assert.equal(studentsExcel.status, 200, 'ekspor siswa Excel harus terunduh');
  assert.match(studentsExcel.type, /spreadsheetml/, 'ekspor siswa harus berformat xlsx');
  console.log('  ok  ekspor data siswa Excel');

  const billsExcel = await downloadFile('/bills/export', adminToken);
  assert.equal(billsExcel.status, 200, 'cetak tagihan Excel harus terunduh');
  assert.match(billsExcel.type, /spreadsheetml/, 'cetak tagihan harus berformat xlsx');
  console.log('  ok  cetak tagihan Excel');

  const importBuffer = await buildStudentTemplate([
    ['0088888888', 'Siswa Impor Excel', '9Y', '08111111111', 'beasiswa'],
  ]);
  const imported = await fetch(`${BASE}/students/import`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/octet-stream',
    },
    body: importBuffer,
  });
  const importedPayload = await imported.json().catch(() => ({}));
  assert.ok(
    imported.status >= 200 && imported.status < 300,
    `impor Excel harus berhasil: HTTP ${imported.status} ${JSON.stringify(importedPayload)}`,
  );
  assert.ok(
    importedPayload.data.created.length + importedPayload.data.skipped.length === 1,
    'impor Excel harus memproses 1 baris',
  );
  console.log('  ok  impor siswa dari file Excel');

  const deleteBill = await call(`/bills/${billId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deleteBill.status, 409, 'tagihan dengan pembayaran tidak boleh dihapus');
  console.log('  ok  tagihan dengan pembayaran ditolak saat dihapus');

  const studentLogin = ok(
    await call('/auth/login', {
      method: 'POST',
      body: {
        username: '0099999999',
        password: student.data.account.initialPassword,
      },
    }),
    'login siswa dengan NISN',
  );
  const studentToken = studentLogin.data.token;

  const studentDashboard = ok(
    await call('/me/dashboard', { token: studentToken }),
    'dashboard siswa',
  );
  assert.equal(studentDashboard.data.stats.remaining, 750000);

  ok(await call('/me/bills', { token: studentToken }), 'tanggungan siswa');
  const studentPayments = ok(
    await call('/me/payments', { token: studentToken }),
    'riwayat pembayaran siswa',
  );
  assert.equal(studentPayments.data.items.length, 1);

  const forbidden = await call('/students', { token: studentToken });
  assert.equal(forbidden.status, 403, 'siswa tidak boleh membuka data siswa');
  console.log('  ok  akses admin ditolak untuk siswa');

  const wrongStudent = await call(`/students`, {
    method: 'GET',
    token: 'token-palsu',
  });
  assert.equal(wrongStudent.status, 401, 'token palsu harus ditolak');
  console.log('  ok  token tidak valid ditolak');

  const editedPayment = ok(
    await call(`/payments/${payment.data.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { amount: 400000, paidAt: today, note: 'Koreksi nominal uji' },
    }),
    'edit pembayaran',
  );
  assert.equal(editedPayment.data.amount, 400000);

  const voidedPayment = ok(
    await call(`/payments/${payment.data.id}/void`, {
      method: 'POST',
      token: adminToken,
      body: { reason: 'Pembatalan pembayaran uji otomatis' },
    }),
    'void pembayaran',
  );
  assert.equal(voidedPayment.data.isVoid, true, 'pembayaran harus ditandai dibatalkan');

  ok(
    await call('/auth/password', {
      method: 'PATCH',
      token: studentToken,
      body: {
        currentPassword: student.data.account.initialPassword,
        newPassword: 'SiswaBaru123',
      },
    }),
    'ganti password siswa',
  );
  ok(
    await call('/auth/login', {
      method: 'POST',
      body: { username: student.data.account.username, password: 'SiswaBaru123' },
    }),
    'login dengan password baru',
  );

  const promoted = ok(
    await call('/students/promote', {
      method: 'POST',
      token: adminToken,
      body: { fromClass: '9Z', toClass: '9X' },
    }),
    'naik kelas massal',
  );
  assert.ok(promoted.data.updated >= 1, 'minimal 1 siswa harus dipindahkan');

  const promotedStudent = ok(
    await call(`/students/${studentId}`, { token: adminToken }),
    'detail siswa setelah naik kelas',
  );
  assert.equal(promotedStudent.data.className, '9X');

  const promoteSame = await call('/students/promote', {
    method: 'POST',
    token: adminToken,
    body: { fromClass: '9X', toClass: '9X' },
  });
  assert.equal(promoteSame.status, 400, 'kelas asal dan tujuan sama harus ditolak');
  console.log('  ok  naik kelas ke kelas yang sama ditolak');

  ok(
    await call('/students/promote', {
      method: 'POST',
      token: adminToken,
      body: { fromClass: '9X', toClass: '9Z' },
    }),
    'kembalikan kelas siswa uji',
  );

  console.log('\nSMOKE OK - semua alur utama berjalan.');
}

run().catch((error) => {
  console.error('\nSMOKE GAGAL:', error.message);
  process.exit(1);
});
