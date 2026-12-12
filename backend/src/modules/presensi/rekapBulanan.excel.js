import ExcelJS from 'exceljs';
import { sendWorkbook } from '../../utils/excel.js';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const GARIS = { style: 'thin', color: { argb: 'FF9CA3AF' } };
const BORDER = { top: GARIS, left: GARIS, bottom: GARIS, right: GARIS };
const WARNA_STATUS = {
  H: { font: 'FF15803D', fill: 'FFDCFCE7' },
  I: { font: 'FF2563EB', fill: 'FFDBEAFE' },
  S: { font: 'FFF59E0B', fill: 'FFFEF3C7' },
  A: { font: 'FFDC2626', fill: 'FFFEE2E2' },
};

const slug = (teks) => String(teks ?? '').replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '') || 'Semua';
const namaSheet = (teks) => String(teks).replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Rekap';
const labelBulan = (bulan) => {
  const [tahun, nomor] = String(bulan).split('-').map(Number);
  return `${NAMA_BULAN[nomor - 1]} ${tahun}`;
};

function tulisJudul(sheet, jumlahKolom, baris, meta) {
  baris.forEach((teks, index) => {
    const row = index + 1;
    sheet.mergeCells(row, 1, row, jumlahKolom);
    const cell = sheet.getCell(row, 1);
    cell.value = teks;
    cell.font = { bold: index === 0, size: index === 0 ? 14 : 11 };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
}

function isiSheet(sheet, data, meta) {
  const { hari, siswa } = data;
  const jumlahKolom = 4 + hari.length + 5;

  sheet.columns = [
    { width: 5 }, { width: 15 }, { width: 30 }, { width: 10 },
    ...hari.map(() => ({ width: 5 })),
    { width: 6 }, { width: 6 }, { width: 6 }, { width: 6 }, { width: 10 },
  ];

  tulisJudul(sheet, jumlahKolom, [
    'REKAP PRESENSI BULANAN',
    meta.schoolName,
    `Bulan: ${labelBulan(data.bulan)} | Kelas: ${meta.kelas}`,
    `Hari efektif: ${hari.length} hari | H = Hadir, I = Izin, S = Sakit, A = Alpa`,
  ], meta);

  const barisHeader = 5;
  const header = sheet.getRow(barisHeader);
  header.values = [
    'No', 'NISN', 'Nama', 'Kelas',
    ...hari.map((h) => h.hari),
    'H', 'I', 'S', 'A', '% Hadir',
  ];
  header.height = 24;
  header.eachCell((cell, kolom) => {
    cell.font = { bold: true, color: { argb: 'FF1B1B1B' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2F1' } };
    cell.alignment = {
      horizontal: kolom === 2 || kolom === 3 ? 'left' : 'center',
      vertical: 'middle',
      wrapText: true,
    };
    cell.border = BORDER;
  });

  const KOLOM_RINGKASAN = {
    H: 4 + hari.length + 1,
    I: 4 + hari.length + 2,
    S: 4 + hari.length + 3,
    A: 4 + hari.length + 4,
  };
  const WARNA_RINGKASAN = {
    H: 'FF15803D',
    I: 'FF2563EB',
    S: 'FFD97706',
    A: 'FFDC2626',
  };

  siswa.forEach((s, index) => {
    const row = sheet.getRow(barisHeader + 1 + index);
    row.values = [
      index + 1, String(s.nisn), s.name, s.kelas,
      ...s.harian,
      s.h, s.i, s.s, s.a,
      s.persen === null ? '-' : s.persen,
    ];
    row.eachCell((cell, kolom) => {
      const kiri = kolom === 2 || kolom === 3;
      cell.alignment = { horizontal: kiri ? 'left' : 'center', vertical: 'middle' };
      cell.border = BORDER;
      if (kolom > 4 && kolom <= 4 + hari.length && WARNA_STATUS[cell.value]) {
        const warna = WARNA_STATUS[cell.value];
        cell.font = { bold: true, color: { argb: warna.font } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: warna.fill } };
      }
      if (kolom === KOLOM_RINGKASAN.H) {
        cell.font = { bold: true, color: { argb: WARNA_RINGKASAN.H } };
      }
      if (kolom === KOLOM_RINGKASAN.I) {
        cell.font = { bold: true, color: { argb: WARNA_RINGKASAN.I } };
      }
      if (kolom === KOLOM_RINGKASAN.S) {
        cell.font = { bold: true, color: { argb: WARNA_RINGKASAN.S } };
      }
      if (kolom === KOLOM_RINGKASAN.A) {
        cell.font = { bold: true, color: { argb: WARNA_RINGKASAN.A } };
      }
      if (kolom === jumlahKolom && typeof cell.value === 'number') {
        cell.numFmt = '0%';
      }
    });
  });

  sheet.views = [{ state: 'frozen', xSplit: 4, ySplit: barisHeader }];
}

export async function sendRekapBulananExcel(data, meta, res) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ADIMAS';
  workbook.created = new Date();

  const kelompok = new Map();
  data.siswa.forEach((s) => {
    if (!kelompok.has(s.kelas)) kelompok.set(s.kelas, []);
    kelompok.get(s.kelas).push(s);
  });
  if (kelompok.size === 0) kelompok.set(meta.kelas === 'Semua Kelas' ? 'Semua' : meta.kelas, []);

  kelompok.forEach((daftar, kelas) => {
    const sheet = workbook.addWorksheet(namaSheet(kelas));
    isiSheet(sheet, { ...data, siswa: daftar }, { ...meta, kelas });
  });

  const namaKelas = kelompok.size === 1 ? [...kelompok.keys()][0] : 'Semua_Kelas';
  await sendWorkbook(
    workbook,
    res,
    `Rekap_Bulanan_${slug(namaKelas)}_${data.bulan}.xlsx`,
  );
}
