import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { homePath } from '../auth/roles';
import { AuthLayout } from '../components/AuthLayout';
import { ErrorMessage } from '../components/Feedback';
import { buttonClass, FormField } from '../components/FormField';
import { signupSchema, type SignupForm } from '../schemas/auth';

const roleOptionClass =
  'flex cursor-pointer items-center gap-2 rounded-xl border border-stone-300 px-3 py-2.5 font-medium transition has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-900';

export function SignupPage() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<unknown>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SignupForm>({ resolver: zodResolver(signupSchema), defaultValues: { role: 'CUSTOMER' } });
  const role = useWatch({ control, name: 'role' });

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
    <AuthLayout title="Create your account" subtitle="Sign up as a customer to place orders, or as a delivery agent.">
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
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-1.5 font-semibold text-ink">I am a</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className={roleOptionClass}>
              <input type="radio" value="CUSTOMER" className="accent-brand-700" {...register('role')} /> Customer
            </label>
            <label className={roleOptionClass}>
              <input type="radio" value="AGENT" className="accent-brand-700" {...register('role')} /> Delivery agent
            </label>
            <label className={roleOptionClass}>
              <input type="radio" value="VENDOR" className="accent-brand-700" {...register('role')} /> Restaurant owner
            </label>
          </div>
          {role === 'VENDOR' && <p className="text-xs text-stone-500">An admin checks and approves new restaurant owners before they can list a restaurant.</p>}
        </fieldset>
        {serverError !== null && <ErrorMessage error={serverError} />}
        <button type="submit" className={buttonClass} disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>
      <p className="text-center text-sm text-stone-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
