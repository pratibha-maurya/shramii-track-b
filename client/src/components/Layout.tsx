import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { homePath } from '../auth/roles';
import { secondaryButtonClass } from './FormField';

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to={user ? homePath(user.role) : '/'} className="text-lg font-bold text-indigo-700">
            Shramii
          </Link>
          {user && (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-slate-600">
                {user.name} · <span className="font-medium">{user.role}</span>
              </span>
              <button type="button" className={secondaryButtonClass} onClick={() => void logout()}>
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
