import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { homePath } from '../auth/roles';
import { ErrorMessage } from '../components/Feedback';
import { buttonClass, FormField } from '../components/FormField';
import { loginSchema, type LoginInput } from '../schemas/auth';

interface LocationState {
  from?: string;
  reason?: 'expired';
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const state = (useLocation().state ?? {}) as LocationState;
  const [serverError, setServerError] = useState<unknown>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to={homePath(user.role)} replace />;

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const loggedIn = await login(values);
      navigate(state.from ?? homePath(loggedIn.role), { replace: true });
    } catch (err) {
      setServerError(err);
    }
  };

  return (
    <AuthCard title="Log in to Shramii">
      {state.reason === 'expired' && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Your session ended. Please log in again.</p>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <FormField label="Email" type="email" autoComplete="email" registration={register('email')} error={errors.email} />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={register('password')}
          error={errors.password}
        />
        {serverError !== null && <ErrorMessage error={serverError} />}
        <button type="submit" className={buttonClass} disabled={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="text-sm text-slate-600">
        New here?{' '}
        <Link to="/signup" className="font-medium text-indigo-700">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
        {children}
      </div>
    </div>
  );
}
