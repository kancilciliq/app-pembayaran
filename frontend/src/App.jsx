import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext.jsx';
import { SettingsProvider } from './contexts/SettingsContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AppLayout } from './components/AppLayout.jsx';
import { FullPageLoading } from './components/Loading.jsx';
import { roleHome } from './utils/roles.js';
import { Login } from './pages/Login.jsx';
import { DashboardAdmin } from './pages/DashboardAdmin.jsx';
import { Students } from './pages/Students.jsx';
import { Bills } from './pages/Bills.jsx';
import { Payments } from './pages/Payments.jsx';
import { ScanPresensi } from './pages/ScanPresensi.jsx';
import { CetakKartuQr } from './pages/CetakKartuQr.jsx';
import { RekapScan } from './pages/RekapScan.jsx';
import { RekapMapel } from './pages/RekapMapel.jsx';
import { KelolaMapel } from './pages/KelolaMapel.jsx';
import { TugasMengajar } from './pages/TugasMengajar.jsx';
import { DataSiswaWali } from './pages/DataSiswaWali.jsx';
import { MataPelajaran } from './pages/MataPelajaran.jsx';
import { PresensiMapel } from './pages/PresensiMapel.jsx';
import { ManajemenPengguna } from './pages/ManajemenPengguna.jsx';
import { Reports } from './pages/Reports.jsx';
import { Settings } from './pages/Settings.jsx';
import { StudentDashboard } from './pages/StudentDashboard.jsx';
import { StudentBills } from './pages/StudentBills.jsx';
import { NotFound } from './pages/NotFound.jsx';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoading />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={roleHome(user.role)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute role="admin" />}>
        <Route
          element={
            <SettingsProvider>
              <AppLayout />
            </SettingsProvider>
          }
        >
          <Route path="/admin" element={<DashboardAdmin />} />
          <Route path="/admin/siswa" element={<Students />} />
          <Route path="/admin/tagihan" element={<Bills />} />
          <Route path="/admin/pembayaran" element={<Payments />} />
          <Route path="/admin/rekap" element={<Reports />} />
          <Route path="/admin/rekap-scan" element={<RekapScan />} />
          <Route path="/admin/rekap-mapel" element={<RekapMapel />} />
          <Route path="/admin/cetak-kartu-qr" element={<CetakKartuQr />} />
          <Route path="/admin/mapel" element={<KelolaMapel />} />
          <Route path="/admin/tugas-mengajar" element={<TugasMengajar />} />
          <Route path="/admin/pengguna" element={<ManajemenPengguna />} />
          <Route path="/admin/pengaturan" element={<Settings />} />
          <Route path="/admin/pengaturan-jam" element={<Navigate to="/admin/pengaturan" replace />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="wali_kelas" />}>
        <Route
          element={
            <SettingsProvider>
              <AppLayout />
            </SettingsProvider>
          }
        >
          <Route path="/presensi/scan" element={<ScanPresensi />} />
          <Route path="/presensi/rekap-scan" element={<RekapScan />} />
          <Route path="/presensi/rekap-mapel" element={<RekapMapel />} />
          <Route path="/wali/mapel" element={<MataPelajaran />} />
          <Route path="/wali/mapel/:id" element={<PresensiMapel />} />
          <Route path="/wali/data-siswa" element={<DataSiswaWali />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="guru" />}>
        <Route
          element={
            <SettingsProvider>
              <AppLayout />
            </SettingsProvider>
          }
        >
          <Route path="/guru/scan" element={<ScanPresensi />} />
          <Route path="/guru/mapel" element={<MataPelajaran />} />
          <Route path="/guru/mapel/:id" element={<PresensiMapel />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="student" />}>
        <Route
          element={
            <SettingsProvider>
              <AppLayout />
            </SettingsProvider>
          }
        >
          <Route path="/portal" element={<StudentDashboard />} />
          <Route path="/portal/tanggungan" element={<StudentBills />} />
        </Route>
      </Route>

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
