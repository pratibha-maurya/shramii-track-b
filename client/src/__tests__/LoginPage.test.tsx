import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginPage } from '../pages/LoginPage';
import { SignupPage } from '../pages/SignupPage';
import { renderWithProviders } from '../test/utils';

describe('form validation', () => {
  it('shows errors and does not call login when the form is empty', async () => {
    const { auth } = renderWithProviders(<LoginPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('rejects an invalid email', async () => {
    renderWithProviders(<LoginPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Password'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  it('calls login with the typed values when the form is valid', async () => {
    const { auth } = renderWithProviders(<LoginPage />);
    await userEvent.type(screen.getByLabelText('Email'), 'customer@shramii.test');
    await userEvent.type(screen.getByLabelText('Password'), 'Customer@123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(auth.login).toHaveBeenCalledWith({ email: 'customer@shramii.test', password: 'Customer@123' });
  });

  it('signup: catches a weak password and a mismatched confirmation', async () => {
    const { auth } = renderWithProviders(<SignupPage />);
    await userEvent.type(screen.getByLabelText('Full name'), 'Priya');
    await userEvent.type(screen.getByLabelText('Email'), 'priya@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'password');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'different');
    await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByText('Add an uppercase letter')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(auth.signup).not.toHaveBeenCalled();
  });
});
