import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import RestaurantPage from '../pages/restaurant/RestaurantPage';
import { mockFetch } from '../test/mockFetch';
import { renderWithProviders } from '../test/utils';
import type { MenuItem, RestaurantDetail } from '../types';

const dish = (overrides: Partial<MenuItem>): MenuItem => ({
  id: 'd1', restaurantId: 'r1', name: 'Chicken Dum Biryani', description: 'Slow cooked', category: 'biryani', section: 'Biryani',
  price: 29900, isVeg: false, image: null, isAvailable: true, isBestseller: true,
  ...overrides,
});

const restaurant: RestaurantDetail = {
  id: 'r1', slug: 'dum-darbar', name: 'Dum Darbar', cuisines: ['Biryani', 'Mughlai'], image: '/x.webp', area: 'Fraser Road', city: 'Patna',
  rating: 4.5, ratingCount: 2140, costForTwo: 60000, deliveryMinutes: 35, pureVeg: false, opensAt: '11:00', closesAt: '23:30', isOpen: true,
  description: 'Dum biryani', address: '14 Fraser Road', location: { lat: 0, lng: 0 }, acceptingOrders: true, listed: true,
  menu: [
    dish({}),
    dish({ id: 'd2', name: 'Veg Dum Pulao', isVeg: true, isBestseller: false, price: 22900 }),
    dish({ id: 'd3', name: 'Paneer Tikka', section: 'Starters', isVeg: true, isAvailable: false, price: 24900 }),
  ],
};

function renderPage() {
  mockFetch({ 'GET /api/catalog/restaurants/dum-darbar': { body: restaurant } });
  renderWithProviders(
    <Routes>
      <Route path="/restaurants/:slug" element={<RestaurantPage />} />
    </Routes>,
    { route: '/restaurants/dum-darbar' },
  );
}

describe('RestaurantPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the restaurant details and its menu grouped by section', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'Dum Darbar' })).toBeInTheDocument();
    expect(screen.getByText('11 am – 11:30 pm')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Biryani/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Starters/ })).toBeInTheDocument();
    expect(screen.getByText('₹299')).toBeInTheDocument();
    expect(screen.getByText('Currently unavailable')).toBeInTheDocument();
  });

  it('hides non-veg dishes when "Veg only" is ticked', async () => {
    renderPage();
    await screen.findByText('Chicken Dum Biryani');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Veg only' }));

    expect(screen.queryByText('Chicken Dum Biryani')).not.toBeInTheDocument();
    expect(screen.getByText('Veg Dum Pulao')).toBeInTheDocument();
  });
});
