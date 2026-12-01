import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { FullPageSpinner } from '../components/Feedback';
import type { Role } from '../types';
import { useAuth } from './AuthContext';
import { homePath } from './roles';

/**
 * Guards a group of routes.
 * - Not logged in -> /login (remembering where they wanted to go)
 * - Logged in with the wrong role -> their own dashboard
 *
 * This is only for user experience. The real protection is on the server,
 * which returns 403 no matter what the UI shows.
 */
export function ProtectedRoute({ allow }: { allow: Role[] }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!allow.includes(user.role)) return <Navigate to={homePath(user.role)} replace />;
  return <Outlet />;
}
