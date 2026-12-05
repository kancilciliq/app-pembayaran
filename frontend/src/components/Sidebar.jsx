import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  ReceiptText,
  Settings,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { Logo } from './Logo.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useSettings } from '../contexts/SettingsContext.jsx';
import { initials } from '../utils/format.js';

const adminItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/siswa', label: 'Data Siswa', icon: Users },
  { to: '/admin/tagihan', label: 'Tagihan', icon: ReceiptText },
  { to: '/admin/pembayaran', label: 'Pembayaran', icon: WalletCards },
  { to: '/admin/rekap', label: 'Rekap', icon: BarChart3 },
];

const studentItems = [
  { to: '/portal', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/portal/tanggungan', label: 'Tanggungan Saya', icon: ClipboardList },
];

export function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const { settings } = useSettings();
  const items = user?.role === 'admin' ? adminItems : studentItems;
  const schoolName = settings?.name || 'SMP Negeri 2 Harapan';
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
          <p className="nav-caption">Menu {user?.role === 'admin' ? 'Bendahara' : 'Siswa'}</p>
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <>
              <div className="nav-divider" />
              <NavLink
                to="/admin/pengaturan"
                onClick={onClose}
                className={({ isActive }) => `nav-item ${isActive ? 'is-active' : ''}`}
              >
                <Settings size={19} strokeWidth={1.8} />
                <span>Pengaturan</span>
              </NavLink>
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
            {user?.role === 'admin' ? 'Pembayaran tunai di loket' : `NISN ${user?.nisn || '—'}`}
          </p>
        </div>
      </aside>
    </>
  );
}
