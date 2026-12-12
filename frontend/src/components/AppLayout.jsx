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
  '/admin/scan': { eyebrow: 'Presensi', title: 'Scan Presensi' },
  '/admin/cetak-kartu-qr': { eyebrow: 'Presensi', title: 'Cetak Kartu QR' },
  '/admin/rekap-scan': { eyebrow: 'Presensi', title: 'Rekap Scan' },
  '/admin/rekap-mapel': { eyebrow: 'Presensi', title: 'Rekap Mapel' },
  '/admin/mapel': { eyebrow: 'Akademik', title: 'Kelola Mapel' },
  '/admin/pengguna': { eyebrow: 'Sistem', title: 'Manajemen Pengguna' },
  '/admin/pengaturan': { eyebrow: 'Sistem', title: 'Pengaturan' },
  '/presensi/scan': { eyebrow: 'Presensi', title: 'Scan Presensi' },
  '/presensi/rekap-scan': { eyebrow: 'Presensi', title: 'Rekap Scan' },
  '/presensi/rekap-mapel': { eyebrow: 'Presensi', title: 'Rekap Mapel' },
  '/wali/mapel': { eyebrow: 'Akademik', title: 'Mata Pelajaran' },
  '/wali/data-siswa': { eyebrow: 'Data Induk', title: 'Data Siswa' },
  '/guru/scan': { eyebrow: 'Presensi', title: 'Scan Presensi' },
  '/guru/mapel': { eyebrow: 'Akademik', title: 'Mata Pelajaran' },
  '/portal': { eyebrow: 'Ringkasan', title: 'Dashboard' },
  '/portal/tanggungan': { eyebrow: 'Tagihan', title: 'Tanggungan Saya' },
};

function metaUntuk(pathname) {
  if (PAGE_META[pathname]) return PAGE_META[pathname];
  const induk = Object.keys(PAGE_META)
    .filter((kunci) => pathname.startsWith(`${kunci}/`))
    .sort((a, b) => b.length - a.length)[0];
  return (induk && PAGE_META[induk]) || { eyebrow: 'ADIMAS Aplikasi Digital Madrasah', title: 'Halaman' };
}

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const meta = metaUntuk(location.pathname);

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
