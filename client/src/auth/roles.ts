import type { Role } from '../types';

const HOME: Record<Role, string> = {
  ADMIN: '/admin',
  AGENT: '/agent',
  CUSTOMER: '/customer',
};

/** Each role's own dashboard. Used after login and when someone opens a page they can't use. */
export function homePath(role: Role): string {
  return HOME[role];
}
