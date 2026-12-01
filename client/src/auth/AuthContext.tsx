import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api/endpoints';
import { setUnauthorizedHandler } from '../api/http';
import type { LoginInput, SignupInput } from '../schemas/auth';
import type { User } from '../types';

export interface AuthState {
  user: User | null;
  /** True until we've asked the server "who am I?" once on page load. */
  loading: boolean;
  login: (input: LoginInput) => Promise<User>;
  signup: (input: SignupInput) => Promise<User>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    setUser(null);
    queryClient.clear(); // don't leave the previous user's orders in the cache
    // Imported lazily so socket.io-client stays out of the login page bundle.
    void import('../lib/socket').then((m) => m.disconnectSocket());
  }, [queryClient]);

  // Restore the session from the httpOnly cookie on first load.
  useEffect(() => {
    authApi
      .me()
      .then(({ user: me }) => setUser(me))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // Any 401 from any API call = token expired or invalid -> log out.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      navigate('/login', { replace: true, state: { reason: 'expired' } });
    });
  }, [clearSession, navigate]);

  const login = useCallback(async (input: LoginInput) => {
    const { user: loggedIn } = await authApi.login(input);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const signup = useCallback(async (input: SignupInput) => {
    const { user: created } = await authApi.signup(input);
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => undefined);
    clearSession();
    navigate('/login', { replace: true });
  }, [clearSession, navigate]);

  const value = useMemo(() => ({ user, loading, login, signup, logout }), [user, loading, login, signup, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
