import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PendingVendors } from '../pages/admin/PendingVendors';
import VendorDashboard from '../pages/vendor/VendorDashboard';
import { mockFetch, sentBody } from '../test/mockFetch';
import { admin, renderWithProviders } from '../test/utils';
import type { Order, RestaurantDetail, User } from '../types';

vi.mock('../lib/socket', () => ({ getSocket: () => ({ on: vi.fn(), off: vi.fn(), emit: vi.fn(), connected: false }) }));

const vendor: User = { id: 'v1', name: 'Vikram', email: 'vendor@shramii.test', role: 'VENDOR' };

const restaurant: RestaurantDetail = {
  id: 'r1', slug: 'dum-darbar', name: 'Dum Darbar', cuisines: ['Biryani'], image: '/x.webp', area: 'Fraser Road', city: 'Patna',
  rating: 4.5, ratingCount: 10, costForTwo: 60000, deliveryMinutes: 35, pureVeg: false, opensAt: '11:00', closesAt: '23:00', isOpen: true,
  description: 'Dum biryani', address: '14 Fraser Road', location: { lat: 25.61, lng: 85.14 }, acceptingOrders: true, listed: true,
  menu: [{ id: 'd1', restaurantId: 'r1', name: 'Chicken Dum Biryani', description: '', category: 'biryani', section: 'Biryani', price: 29900, isVeg: false, image: null, isAvailable: true, isBestseller: false }],
};

const paidOrder: Order = {
  id: 'abcdef123', customerId: 'c1', agentId: null, item: '2 × Chicken Dum Biryani', address: 'Home: Boring Road, Patna', amount: 61800, status: 'PAID',
  pickup: { lat: 0, lng: 0 }, dropoff: { lat: 0, lng: 0 }, createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z',
  restaurantId: 'r1', restaurantName: 'Dum Darbar', subtotal: 59800, deliveryFee: 2000, cancelReason: null,
};

/** New-orders column gets the paid order; every other column and the history list are empty. */
const ordersRoute = (url: string) => ({
  body: url.includes('status=PAID') ? { items: [paidOrder], page: 1, limit: 10, total: 1 } : { items: [], page: 1, limit: 10, total: 0 },
});

describe('VendorDashboard', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('tells a new owner they are waiting for approval', async () => {
    mockFetch({ 'GET /api/vendor/me': { body: { status: 'PENDING', restaurant: null } } });
    renderWithProviders(<VendorDashboard />, { user: vendor });
    expect(await screen.findByRole('heading', { name: 'Waiting for approval' })).toBeInTheDocument();
  });

  it('asks an approved owner without a restaurant to set one up, and validates the form', async () => {
    mockFetch({ 'GET /api/vendor/me': { body: { status: 'ACTIVE', restaurant: null } }, 'GET /api/vendor/photos': { body: [] } });
    renderWithProviders(<VendorDashboard />, { user: vendor });

    await userEvent.click(await screen.findByRole('button', { name: 'Create restaurant' }));
    expect(await screen.findByText('Enter the restaurant name')).toBeInTheDocument();
    expect(screen.getByText('Add at least one cuisine')).toBeInTheDocument();
    expect(screen.getByText('Pick a photo')).toBeInTheDocument();
  });

  it('accepts a new order from the live board', async () => {
    const fetchMock = mockFetch({
      'GET /api/vendor/me': { body: { status: 'ACTIVE', restaurant } },
      'GET /api/orders': ordersRoute,
      'PATCH /api/orders/abcdef123/accept': { body: { ...paidOrder, status: 'ACCEPTED' } },
    });
    renderWithProviders(<VendorDashboard />, { user: vendor });

    const newColumn = await screen.findByRole('region', { name: 'New orders' });
    await userEvent.click(await within(newColumn).findByRole('button', { name: 'Accept' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => url === '/api/orders/abcdef123/accept' && init?.method === 'PATCH')).toBe(true));
  });

  it('needs a reason before rejecting, then sends it', async () => {
    const fetchMock = mockFetch({
      'GET /api/vendor/me': { body: { status: 'ACTIVE', restaurant } },
      'GET /api/orders': ordersRoute,
      'PATCH /api/orders/abcdef123/reject': { body: { ...paidOrder, status: 'CANCELLED', refunded: true } },
    });
    renderWithProviders(<VendorDashboard />, { user: vendor });

    const newColumn = await screen.findByRole('region', { name: 'New orders' });
    await userEvent.click(await within(newColumn).findByRole('button', { name: 'Reject' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Reject this order?' });
    const confirm = within(dialog).getByRole('button', { name: 'Reject and refund' });
    expect(confirm).toBeDisabled();

    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Out of chicken');
    await userEvent.click(confirm);
    await waitFor(() => {
      const call = fetchMock.mock.calls.findIndex(([url]) => url === '/api/orders/abcdef123/reject');
      expect(sentBody(fetchMock, call)).toEqual({ reason: 'Out of chicken' });
    });
  });

  it('hides a dish with one click on the Menu tab', async () => {
    const fetchMock = mockFetch({
      'GET /api/vendor/me': { body: { status: 'ACTIVE', restaurant } },
      'GET /api/orders': ordersRoute,
      'PATCH /api/vendor/menu/d1': { body: { ...restaurant, menu: [{ ...restaurant.menu[0], isAvailable: false }] } },
    });
    renderWithProviders(<VendorDashboard />, { user: vendor });

    await userEvent.click(await screen.findByRole('button', { name: 'Menu' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Chicken Dum Biryani available' }));
    await waitFor(() => {
      const call = fetchMock.mock.calls.findIndex(([url]) => url === '/api/vendor/menu/d1');
      expect(sentBody(fetchMock, call)).toEqual({ isAvailable: false });
    });
    expect(await screen.findByText('Hidden')).toBeInTheDocument();
  });
});

describe('PendingVendors (admin)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('approves a waiting restaurant owner', async () => {
    const fetchMock = mockFetch({
      'GET /api/admin/users': {
        body: { items: [{ id: 'p1', name: 'Priya', email: 'p@x.com', role: 'VENDOR', status: 'PENDING', orders: 0, createdAt: '2026-12-01T10:00:00Z' }], page: 1, limit: 20, total: 1 },
      },
      'PATCH /api/admin/users/p1/status': { body: { id: 'p1', status: 'ACTIVE' } },
    });
    renderWithProviders(<PendingVendors />, { user: admin });

    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      const call = fetchMock.mock.calls.findIndex(([url]) => url === '/api/admin/users/p1/status');
      expect(sentBody(fetchMock, call)).toEqual({ status: 'ACTIVE' });
    });
  });
});
