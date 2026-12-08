const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatCurrency(value, { compact = false } = {}) {
  const number = Number(value) || 0;
  if (compact) {
    if (Math.abs(number) >= 1_000_000_000) return `Rp${(number / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
    if (Math.abs(number) >= 1_000_000) return `Rp${(number / 1_000_000).toFixed(1).replace('.', ',')} jt`;
    if (Math.abs(number) >= 1_000) return `Rp${(number / 1_000).toFixed(0)} rb`;
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(number);
}

export function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0);
}

export function parseDateParts(value) {
  if (!value) return null;
  const datePart = String(value).slice(0, 10);
  const [year, month, day] = datePart.split('-').map(Number);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

export function formatDate(value, { long = false } = {}) {
  const parts = parseDateParts(value);
  if (!parts) return '—';
  const month = long ? MONTHS_LONG[parts.month - 1] : MONTHS_SHORT[parts.month - 1];
  return `${String(parts.day).padStart(2, '0')} ${month} ${parts.year}`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return formatDate(value);
  const month = MONTHS_SHORT[date.getMonth()];
  return `${String(date.getDate()).padStart(2, '0')} ${month} ${date.getFullYear()}, ${String(
    date.getHours(),
  ).padStart(2, '0')}.${String(date.getMinutes()).padStart(2, '0')}`;
}

export function monthLabel(value) {
  if (!value) return 'Semua periode';
  const [year, month] = value.split('-').map(Number);
  if (!year || !month) return value;
  return `${MONTHS_LONG[month - 1]} ${year}`;
}

export function currentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function todayValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export function statusLabel(status) {
  return (
    {
      lunas: 'Lunas',
      sebagian: 'Sebagian',
      belum_bayar: 'Belum bayar',
      reguler: 'Reguler',
      beasiswa: 'Beasiswa',
      admin: 'Bendahara Sekolah',
      guru: 'Guru',
      wali_kelas: 'Wali Kelas',
      student: 'Siswa / Orang Tua',
      cash: 'Tunai',
    }[status] || status
  );
}

const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

function terbilangRecursive(number) {
  const n = Math.floor(number);
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${terbilangRecursive(n - 10)} belas`;
  if (n < 100) return `${terbilangRecursive(Math.floor(n / 10))} puluh ${terbilangRecursive(n % 10)}`.trim();
  if (n < 200) return `seratus ${terbilangRecursive(n - 100)}`.trim();
  if (n < 1000) return `${terbilangRecursive(Math.floor(n / 100))} ratus ${terbilangRecursive(n % 100)}`.trim();
  if (n < 2000) return `seribu ${terbilangRecursive(n - 1000)}`.trim();
  if (n < 1_000_000) return `${terbilangRecursive(Math.floor(n / 1000))} ribu ${terbilangRecursive(n % 1000)}`.trim();
  if (n < 1_000_000_000) return `${terbilangRecursive(Math.floor(n / 1_000_000))} juta ${terbilangRecursive(n % 1_000_000)}`.trim();
  return `${terbilangRecursive(Math.floor(n / 1_000_000_000))} miliar ${terbilangRecursive(n % 1_000_000_000)}`.trim();
}

export function terbilang(value) {
  const number = Math.floor(Number(value) || 0);
  if (number === 0) return 'nol rupiah';
  const words = terbilangRecursive(number).replace(/\s+/g, ' ').trim();
  return `${words} rupiah`;
}

export function classNames(...values) {
  return values.filter(Boolean).join(' ');
}

export function printArea(kind = 'report') {
  const className = kind === 'receipt' ? 'printing-receipt' : 'printing-report';
  document.body.classList.add(className);
  const cleanup = () => {
    document.body.classList.remove(className);
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1500);
}
