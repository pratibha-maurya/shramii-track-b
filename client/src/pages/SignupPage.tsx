import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { homePath } from '../auth/roles';
import { ErrorMessage } from '../components/Feedback';
import { buttonClass, FormField } from '../components/FormField';
import { signupSchema, type SignupForm } from '../schemas/auth';
import { AuthCard } from './LoginPage';

export function SignupPage() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<unknown>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupForm>({ resolver: zodResolver(signupSchema), defaultValues: { role: 'CUSTOMER' } });

  if (user) return <Navigate to={homePath(user.role)} replace />;

  const onSubmit = async ({ name, email, password, role }: SignupForm) => {
    setServerError(null);
    try {
      // confirmPassword is only checked in the browser; it is not sent to the server.
      const created = await signup({ name, email, password, role });
      navigate(homePath(created.role), { replace: true });
    } catch (err) {
      setServerError(err);
    }
  };

  return (
    <AuthCard title="Create your account">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <FormField label="Full name" autoComplete="name" registration={register('name')} error={errors.name} />
        <FormField label="Email" type="email" autoComplete="email" registration={register('email')} error={errors.email} />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          registration={register('password')}
          error={errors.password}
        />
        <FormField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          registration={register('confirmPassword')}
          error={errors.confirmPassword}
        />
        <fieldset className="flex gap-4 text-sm">
          <legend className="mb-1 font-medium text-slate-700">I am a</legend>
          <label className="flex items-center gap-1">
            <input type="radio" value="CUSTOMER" {...register('role')} /> Customer
          </label>
          <label className="flex items-center gap-1">
            <input type="radio" value="AGENT" {...register('role')} /> Delivery agent
          </label>
        </fieldset>
        {serverError !== null && <ErrorMessage error={serverError} />}
        <button type="submit" className={buttonClass} disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>
      <p className="text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-indigo-700">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
