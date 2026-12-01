import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthContext, type AuthState } from '../auth/AuthContext';
import type { User } from '../types';

export const customer: User = { id: 'c1', name: 'Karan', email: 'customer@shramii.test', role: 'CUSTOMER' };
export const admin: User = { id: 'a1', name: 'Asha', email: 'admin@shramii.test', role: 'ADMIN' };

/** Renders with a fake logged-in user (or none), a router at `route`, and a fresh query cache. */
export function renderWithProviders(ui: ReactElement, { user = null, route = '/' }: { user?: User | null; route?: string } = {}) {
  const auth: AuthState = {
    user,
    loading: false,
    login: vi.fn(),
    signup: vi.fn(),
    logout: vi.fn(),
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    auth,
    ...render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={auth}>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>,
    ),
  };
}
