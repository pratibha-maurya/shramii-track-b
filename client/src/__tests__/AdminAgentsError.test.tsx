import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminDashboard from '../pages/admin/AdminDashboard';
import { mockFetch } from '../test/mockFetch';
import { admin, renderWithProviders } from '../test/utils';

// Checks Fix A: the admin page explains when the agent list fails to load.
describe('AdminDashboard when the agent list fails', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows an error with Try again, and the list loads after retrying', async () => {
    let agentCalls = 0;
    mockFetch({
      'GET /api/orders': { body: { items: [], page: 1, limit: 10, total: 0 } },
      'GET /api/users/vendors/pending': { body: [] },
      // First call fails, second call works.
      'GET /api/users/agents': () => (++agentCalls === 1 ? { status: 500, body: { message: 'Something went wrong' } } : { body: [] }),
    });
    renderWithProviders(<AdminDashboard />, { user: admin, route: '/admin' });

    const alert = await screen.findByText(/Could not load the list of delivery agents/);
    expect(alert).toHaveTextContent('Something went wrong');

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await vi.waitFor(() => expect(screen.queryByText(/Could not load the list of delivery agents/)).not.toBeInTheDocument());
    expect(agentCalls).toBe(2);
  });
});
