import type { Role } from '../types';

/** Where each role lands after login and when it opens a page it can't use. Customers start at the restaurants. */
const HOME: Record<Role, string> = {
  ADMIN: '/admin',
  AGENT: '/agent',
  CUSTOMER: '/',
  VENDOR: '/vendor',
};

export function homePath(role: Role): string {
  return HOME[role];
}

/** Each role's own order list, shown in the header next to "Restaurants". */
const DASHBOARD: Record<Role, { to: string; label: string }> = {
  CUSTOMER: { to: '/customer', label: 'My orders' },
  ADMIN: { to: '/admin', label: 'All orders' },
  AGENT: { to: '/agent', label: 'My deliveries' },
  VENDOR: { to: '/vendor', label: 'My restaurant' },
};

export function dashboardLink(role: Role): { to: string; label: string } {
  return DASHBOARD[role];
}
