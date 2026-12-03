import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { FullPageLoading } from './Loading.jsx';

export function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();

  if (loading) return <FullPageLoading />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/portal'} replace />;
  }
  return <Outlet />;
}
