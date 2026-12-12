import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  ClipboardCheck,
  LayoutDashboard,
  QrCode,
  ReceiptText,
  ScanLine,
  Settings,
  ShieldCheck,
  Users,
  WalletCards,
} from 'lucide-react';
import { Logo } from './Logo.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { initials } from '../utils/format.js';

/* Menu dikelompokkan per kegunaan */
const adminSections = [
  {
    caption: 'Keuangan',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/siswa', label: 'Data Siswa', icon: Users },
      { to: '/admin/tagihan', label: 'Tagihan', icon: ReceiptText },
      { to: '/admin/pembayaran', label: 'Pembayaran', icon: WalletCards },
      { to: '/admin/rekap', label: 'Rekap Pembayaran', icon: BarChart3 },
    ],
  },
  {
    caption: 'Presensi',
    items: [
      { to: '/admin/rekap-scan', label: 'Rekap Scan', icon: ClipboardCheck },
      { to: '/admin/rekap-mapel', label: 'Rekap Mapel', icon: ClipboardList },
      { to: '/admin/cetak-kartu-qr', label: 'Cetak Kartu QR', icon: QrCode },
    ],
  },
  {
    caption: 'Akademik',
    items: [
      { to: '/admin/mapel', label: 'Kelola Mapel', icon: BookOpen },
      { to: '/admin/tugas-mengajar', label: 'Tugas Mengajar', icon: CalendarDays },
    ],
  },
  {
    caption: 'Sistem',
    items: [
      { to: '/admin/pengguna', label: 'Manajemen Pengguna', icon: ShieldCheck },
      { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
];

const waliSections = [
  {
    caption: 'Akademik',
    items: [
      { to: '/wali/data-siswa', label: 'Data Siswa', icon: Users },
      { to: '/wali/mapel', label: 'Mata Pelajaran', icon: BookOpen },
    ],
  },
  {
    caption: 'Presensi',
    items: [
      { to: '/presensi/scan', label: 'Scan Presensi', icon: ScanLine },
      { to: '/presensi/rekap-scan', label: 'Rekap Scan', icon: ClipboardCheck },
      { to: '/presensi/rekap-mapel', label: 'Rekap Mapel', icon: ClipboardList },
    ],
  },
];

const guruSections = [
  {
    caption: 'Presensi',
    items: [
      { to: '/guru/scan', label: 'Scan Presensi', icon: ScanLine },
    ],
  },
  {
    caption: 'Akademik',
    items: [
      { to: '/guru/mapel', label: 'Mata Pelajaran', icon: BookOpen },
    ],
  },
];

const studentItems = [
  { to: '/portal', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/portal/tanggungan', label: 'Tanggungan Saya', icon: ClipboardList },
];

const NAMA_PERAN = { admin: 'Admin', guru: 'Guru', wali_kelas: 'Wali Kelas', student: 'Siswa' };

function NavItem({ item, onClose }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClose}
      className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
    >
      <Icon size={19} strokeWidth={1.8} />
      <span>{item.label}</span>
    </NavLink>
  );
}

export function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const { settings } = useSettings();
  const isAdmin = user?.role === 'admin';
  const isWali = user?.role === 'wali_kelas';
  const isGuru = user?.role === 'guru';
  const schoolName = settings?.name || 'ADIMAS Aplikasi Digital Madrasah';
  const period = settings ? `${settings.semester} ${settings.academicYear}` : 'Memuat periode';

  return (
    <>
      <div className={`sidebar-overlay ${open ? 'is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-head">
          <Logo />
          {/* <button type="button" className="icon-button sidebar-close" onClick={onClose} aria-label="Tutup menu">
            <X size={20} />
          </button> */}
        </div>

        <nav className="sidebar-nav" aria-label="Menu utama">
          {isAdmin ? (
            adminSections.map((section) => (
              <div key={section.caption} className="nav-section">
                <p className="nav-caption">{section.caption}</p>
                {section.items.map((item) => <NavItem key={item.to} item={item} onClose={onClose} />)}
              </div>
            ))
          ) : isWali || isGuru ? (
            (isWali ? waliSections : guruSections).map((section) => (
              <div key={section.caption} className="nav-section">
                <p className="nav-caption">{section.caption}</p>
                {section.items.map((item) => <NavItem key={item.to} item={item} onClose={onClose} />)}
              </div>
            ))
          ) : (
            <>
              <p className="nav-caption">Menu Siswa</p>
              {studentItems.map((item) => <NavItem key={item.to} item={item} onClose={onClose} />)}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="school-card">
            <div className="school-monogram">{initials(schoolName).slice(0, 2)}</div>
            <div>
              <strong>{schoolName}</strong>
              <span>TA {period}</span>
            </div>
          </div>
          <p className="sidebar-note">
            {isAdmin
              ? 'Pembayaran tunai di loket'
              : isWali || isGuru
                ? `${NAMA_PERAN[user?.role] || 'Staff'}${user?.kelas ? ` · ${user.kelas}` : ''}`
                : `NISN ${user?.nisn || '—'}`}
          </p>
        </div>
      </aside>
    </>
  );
}
