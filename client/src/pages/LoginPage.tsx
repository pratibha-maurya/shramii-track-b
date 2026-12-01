import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { homePath } from '../auth/roles';
import { AuthLayout } from '../components/AuthLayout';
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
    <AuthLayout title="Log in to Shramii" subtitle="Welcome back. Log in to see your orders and deliveries.">
      {state.reason === 'expired' && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Your session ended. Please log in again.</p>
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
      <p className="text-center text-sm text-stone-600">
        New here?{' '}
        <Link to="/signup" className="font-semibold text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
