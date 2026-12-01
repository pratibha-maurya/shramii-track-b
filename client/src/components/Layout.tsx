import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { homePath } from '../auth/roles';
import type { Role } from '../types';
import { Logo } from './Brand';
import { buttonClass, secondaryButtonClass } from './FormField';

const HOME_LABEL: Record<Role, string> = {
  CUSTOMER: 'My orders',
  ADMIN: 'All orders',
  AGENT: 'My deliveries',
};

const ROLE_LABEL: Record<Role, string> = {
  CUSTOMER: 'Customer',
  ADMIN: 'Admin',
  AGENT: 'Delivery agent',
};

export function Layout() {
  const { user, logout } = useAuth();
  // Customers and visitors start at the restaurant list; staff start at their dashboard.
  const logoTarget = user && user.role !== 'CUSTOMER' ? homePath(user.role) : '/';
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-[1100] border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <Link to={logoTarget} aria-label="Shramii home">
            <Logo />
          </Link>
          <MainNav />
          {user ? (
            <div className="flex items-center gap-3 text-sm">
              <div className="hidden text-right leading-tight sm:block">
                <p className="font-semibold text-ink">{user.name}</p>
                <p className="text-xs text-stone-500">{ROLE_LABEL[user.role]}</p>
              </div>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-800 sm:hidden"
              >
                {user.name.charAt(0).toUpperCase()}
              </span>
              <button type="button" className={secondaryButtonClass} onClick={() => void logout()}>
                Log out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className={secondaryButtonClass}>
                Log in
              </Link>
              <Link to="/signup" className={buttonClass}>
                Sign up
              </Link>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 text-sm font-semibold ${isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:text-ink'}`;

/** "Restaurants" for everyone, plus the user's own dashboard. On phones it wraps to its own row. */
function MainNav() {
  const { user } = useAuth();
  return (
    <nav aria-label="Main" className="order-last flex w-full gap-1 sm:order-none sm:mr-auto sm:w-auto">
      <NavLink to="/" end className={navLinkClass}>
        Restaurants
      </NavLink>
      {user && (
        <NavLink to={homePath(user.role)} className={navLinkClass}>
          {HOME_LABEL[user.role]}
        </NavLink>
      )}
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-stone-500 sm:flex-row sm:justify-between sm:px-6">
        <p>© Shramii · Live delivery tracking</p>
        <p>Test mode: payments use Stripe test cards, so no real money moves.</p>
      </div>
    </footer>
  );
}
