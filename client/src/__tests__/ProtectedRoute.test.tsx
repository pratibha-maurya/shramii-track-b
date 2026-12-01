import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../auth/ProtectedRoute';
import { admin, customer, renderWithProviders } from '../test/utils';

function TestRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<p>Login page</p>} />
      <Route path="/customer" element={<p>Customer home</p>} />
      <Route element={<ProtectedRoute allow={['ADMIN']} />}>
        <Route path="/admin" element={<p>Admin dashboard</p>} />
      </Route>
    </Routes>
  );
}

describe('ProtectedRoute', () => {
  it('sends a logged-out user to the login page', () => {
    renderWithProviders(<TestRoutes />, { user: null, route: '/admin' });
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it("redirects a customer who types the admin URL back to the customer dashboard", () => {
    renderWithProviders(<TestRoutes />, { user: customer, route: '/admin' });
    expect(screen.getByText('Customer home')).toBeInTheDocument();
    expect(screen.queryByText('Admin dashboard')).not.toBeInTheDocument();
  });

  it('lets an admin in', () => {
    renderWithProviders(<TestRoutes />, { user: admin, route: '/admin' });
    expect(screen.getByText('Admin dashboard')).toBeInTheDocument();
  });
});
