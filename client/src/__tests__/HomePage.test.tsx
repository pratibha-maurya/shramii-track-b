import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomePage from '../pages/home/HomePage';
import { mockFetch } from '../test/mockFetch';
import { renderWithProviders } from '../test/utils';
import type { RestaurantSummary } from '../types';

const restaurant = (overrides: Partial<RestaurantSummary>): RestaurantSummary => ({
  id: 'r1', slug: 'dum-darbar', name: 'Dum Darbar', cuisines: ['Biryani'], image: '/x.webp', area: 'Fraser Road', city: 'Patna',
  rating: 4.5, ratingCount: 100, costForTwo: 60000, deliveryMinutes: 35, pureVeg: false, opensAt: '11:00', closesAt: '23:00', isOpen: true,
  ...overrides,
});

function setup(items: RestaurantSummary[] = [restaurant({}), restaurant({ id: 'r2', slug: 'annapurna', name: 'Annapurna', pureVeg: true, isOpen: false })]) {
  return mockFetch({
    'GET /api/catalog/categories': { body: [{ slug: 'biryani', name: 'Biryani', image: '/b.webp' }] },
    'GET /api/catalog/restaurants': { body: { items, page: 1, limit: 12, total: items.length } },
    'GET /api/catalog/dishes': { body: [] },
  });
}

/** The query strings of every restaurant-list request made so far. */
const listRequests = (fetchMock: ReturnType<typeof mockFetch>) =>
  fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith('/api/catalog/restaurants'));

describe('HomePage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows categories and restaurant cards, marking closed ones', async () => {
    setup();
    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('link', { name: /Dum Darbar/ })).toHaveAttribute('href', '/restaurants/dum-darbar');
    expect(screen.getByRole('button', { name: 'Biryani' })).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: /Annapurna/ })).getByText(/Closed now/)).toBeInTheDocument();
    expect(screen.getByText('2 restaurants')).toBeInTheDocument();
  });

  it('asks the server again with veg=true when "Pure veg" is switched on', async () => {
    const fetchMock = setup();
    renderWithProviders(<HomePage />);
    await screen.findByText('2 restaurants');

    const chip = screen.getByRole('button', { name: 'Pure veg' });
    await userEvent.click(chip);

    expect(chip).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(listRequests(fetchMock).at(-1)).toContain('veg=true'));
  });

  it('searches once typing pauses, not on every key press', async () => {
    const fetchMock = setup();
    renderWithProviders(<HomePage />);
    await screen.findByText('2 restaurants');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search restaurants and dishes' }), 'dosa');

    await waitFor(() => expect(listRequests(fetchMock).at(-1)).toContain('q=dosa'));
    expect(listRequests(fetchMock).filter((url) => url.includes('q=d')).length).toBe(1); // not q=d, q=do, q=dos…
  });

  it('offers to clear filters when nothing matches', async () => {
    setup([]);
    renderWithProviders(<HomePage />, { route: '/?veg=1' });

    expect(await screen.findByText('No restaurants match these filters.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
    expect(screen.getByRole('button', { name: 'Pure veg' })).toHaveAttribute('aria-pressed', 'false');
  });
});
