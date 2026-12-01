import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminDashboard from '../pages/admin/AdminDashboard';
import { mockFetch, sentBody } from '../test/mockFetch';
import { admin, renderWithProviders } from '../test/utils';
import type { AdminStats, Order } from '../types';

const stats: AdminStats = { ordersLast24h: 12, revenueLast24h: 456700, outForDelivery: 3, waitingForAgent: 2, pendingOwners: 1, customers: 40, restaurants: 9, hiddenRestaurants: 1 };
const emptyPage = { items: [], page: 1, limit: 10, total: 0 };
const preparing: Order = {
  id: 'o1', customerId: 'c1', agentId: null, item: '1 × Samosa', address: 'Home: Patna', amount: 9400, status: 'PREPARING',
  pickup: { lat: 0, lng: 0 }, dropoff: { lat: 0, lng: 0 }, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  restaurantId: 'r1', restaurantName: 'Dum Darbar', subtotal: 6900, deliveryFee: 2500, cancelReason: null,
};

/** Index of the first fetch call whose URL starts with `prefix` (for checking what was sent). */
const callTo = (fetchMock: ReturnType<typeof mockFetch>, prefix: string) => fetchMock.mock.calls.findIndex(([url]) => String(url).startsWith(prefix));

describe('AdminDashboard', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the overview numbers', async () => {
    mockFetch({
      'GET /api/admin/stats': { body: stats },
      'GET /api/admin/users': { body: { ...emptyPage, limit: 20 } },
      'GET /api/orders': { body: emptyPage },
      'GET /api/users/agents': { body: [] },
    });
    renderWithProviders(<AdminDashboard />, { user: admin, route: '/admin' });
    expect(await screen.findByText('₹4,567')).toBeInTheDocument();
    expect(screen.getByText('Waiting for an agent').nextElementSibling).toHaveTextContent('2');
  });

  it('blocks a customer from the People tab, and switches to restaurant owners', async () => {
    const fetchMock = mockFetch({
      'GET /api/users/agents': { body: [] },
      'GET /api/admin/users': (url) => ({
        body: url.includes('role=VENDOR')
          ? { ...emptyPage, limit: 20 }
          : { items: [{ id: 'c1', name: 'Karan', email: 'k@x.com', role: 'CUSTOMER', status: 'ACTIVE', orders: 4, createdAt: '2026-11-01T10:00:00Z' }], page: 1, limit: 20, total: 1 },
      }),
      'PATCH /api/admin/users/c1/status': { body: { id: 'c1', status: 'BLOCKED' } },
    });
    renderWithProviders(<AdminDashboard />, { user: admin, route: '/admin?tab=people' });

    expect(await screen.findByText(/4 orders placed/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Block Karan' }));
    await waitFor(() => expect(sentBody(fetchMock, callTo(fetchMock, '/api/admin/users/c1/status'))).toEqual({ status: 'BLOCKED' }));

    await userEvent.click(screen.getByRole('button', { name: 'Restaurant owners' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('role=VENDOR'))).toBe(true));
  });

  it('hides a restaurant from the site', async () => {
    const fetchMock = mockFetch({
      'GET /api/users/agents': { body: [] },
      'GET /api/admin/restaurants': {
        body: { items: [{ id: 'r1', slug: 'dum-darbar', name: 'Dum Darbar', area: 'Fraser Road', ownerName: 'Vikram', listed: true, acceptingOrders: true, dishes: 7, orders: 3 }], page: 1, limit: 20, total: 1 },
      },
      'PATCH /api/admin/restaurants/r1': { status: 204 },
    });
    renderWithProviders(<AdminDashboard />, { user: admin, route: '/admin?tab=restaurants' });

    await userEvent.click(await screen.findByRole('switch', { name: 'Dum Darbar shown on the site' }));
    await waitFor(() => expect(sentBody(fetchMock, callTo(fetchMock, '/api/admin/restaurants/r1'))).toEqual({ listed: false }));
  });

  it('cancels an order only with a reason', async () => {
    const fetchMock = mockFetch({
      'GET /api/users/agents': { body: [] },
      'GET /api/orders': { body: { items: [preparing], page: 1, limit: 10, total: 1 } },
      'PATCH /api/orders/o1/cancel': { body: { ...preparing, status: 'CANCELLED', refunded: true } },
    });
    renderWithProviders(<AdminDashboard />, { user: admin, route: '/admin?tab=orders' });

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Cancel this order?' });
    expect(dialog).toHaveTextContent('The customer is refunded in full.');
    const confirm = within(dialog).getByRole('button', { name: 'Cancel order' });
    expect(confirm).toBeDisabled();

    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'Restaurant power cut');
    await userEvent.click(confirm);
    await waitFor(() => expect(sentBody(fetchMock, callTo(fetchMock, '/api/orders/o1/cancel'))).toEqual({ reason: 'Restaurant power cut' }));
  });
});
