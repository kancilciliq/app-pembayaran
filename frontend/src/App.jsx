import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext.jsx';
import { SettingsProvider } from './contexts/SettingsContext.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AppLayout } from './components/AppLayout.jsx';
import { FullPageLoading } from './components/Loading.jsx';
import { Login } from './pages/Login.jsx';
import { DashboardAdmin } from './pages/DashboardAdmin.jsx';
import { Students } from './pages/Students.jsx';
import { Bills } from './pages/Bills.jsx';
import { Payments } from './pages/Payments.jsx';
import { Reports } from './pages/Reports.jsx';
import { Settings } from './pages/Settings.jsx';
import { StudentDashboard } from './pages/StudentDashboard.jsx';
import { StudentBills } from './pages/StudentBills.jsx';
import { NotFound } from './pages/NotFound.jsx';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoading />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin' : '/portal'} replace />;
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
          <Route path="/admin/pengaturan" element={<Settings />} />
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
