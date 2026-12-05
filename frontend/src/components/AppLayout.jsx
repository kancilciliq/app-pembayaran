import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar.jsx';
import { Topbar } from './Topbar.jsx';

const PAGE_META = {
  '/admin': { eyebrow: 'Ringkasan', title: 'Dashboard' },
  '/admin/siswa': { eyebrow: 'Data Induk', title: 'Data Siswa' },
  '/admin/tagihan': { eyebrow: 'Penagihan', title: 'Tagihan' },
  '/admin/pembayaran': { eyebrow: 'Loket', title: 'Pembayaran' },
  '/admin/rekap': { eyebrow: 'Laporan', title: 'Rekap Pembayaran' },
  '/admin/pengaturan': { eyebrow: 'Sistem', title: 'Pengaturan' },
  '/portal': { eyebrow: 'Ringkasan', title: 'Dashboard' },
  '/portal/tanggungan': { eyebrow: 'Tagihan', title: 'Tanggungan Saya' },
};

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const meta = PAGE_META[location.pathname] || { eyebrow: 'APP-PEMBAYARAN', title: 'Halaman' };

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-shell">
        <Topbar title={meta.title} eyebrow={meta.eyebrow} onMenu={() => setSidebarOpen(true)} />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
