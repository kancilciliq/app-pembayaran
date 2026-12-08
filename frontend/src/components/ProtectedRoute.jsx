import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { FullPageLoading } from './Loading.jsx';
import { roleHome } from '../utils/roles.js';

export function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();

  if (loading) return <FullPageLoading />;
  if (!user) return <Navigate to="/login" replace />;

  const allowed = Array.isArray(role) ? role : role ? [role] : null;
  if (allowed && !allowed.includes(user.role)) {
    return <Navigate to={roleHome(user.role)} replace />;
  }
  return <Outlet />;
}
