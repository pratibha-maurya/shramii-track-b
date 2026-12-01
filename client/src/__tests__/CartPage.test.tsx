import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import CartPage from '../pages/cart/CartPage';
import { mockFetch } from '../test/mockFetch';
import { customer, renderWithProviders } from '../test/utils';
import type { Address, Cart } from '../types';

const home: Address = { id: 'addr-1', label: 'Home', line1: '12 Boring Road', landmark: null, city: 'Patna', location: { lat: 25.61, lng: 85.12 } };
const cart: Cart = {
  restaurant: { id: 'r1', slug: 'dum-darbar', name: 'Dum Darbar', image: '/x.webp', area: 'Fraser Road', isOpen: true, location: { lat: 25.61, lng: 85.14 } },
  items: [{ menuItemId: 'd1', name: 'Chicken Dum Biryani', price: 29900, quantity: 2, isVeg: false, image: null, isAvailable: true }],
  subtotal: 59800,
  bill: { subtotal: 59800, deliveryFee: 2500, total: 62300, distanceKm: 2.4, deliverable: true },
};

function renderCart() {
  return renderWithProviders(
    <Routes>
      <Route path="/cart" element={<CartPage />} />
      <Route path="/customer/orders/:id" element={<p>Order page</p>} />
    </Routes>,
    { user: customer, route: '/cart' },
  );
}

describe('CartPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the dishes and the bill worked out by the server, then places the order', async () => {
    mockFetch({
      'GET /api/cart': { body: cart },
      'GET /api/addresses': { body: [home] },
      'POST /api/orders': { status: 201, body: { id: 'order-9' } },
    });
    renderCart();

    expect(await screen.findByText('Chicken Dum Biryani')).toBeInTheDocument();
    expect(await screen.findByText('Delivery fee · 2.4 km')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Home/ })).toBeChecked(); // first address chosen by default

    await userEvent.click(screen.getByRole('button', { name: 'Place order · ₹623' }));
    expect(await screen.findByText('Order page')).toBeInTheDocument();
  });

  it('shows an empty cart message with a way back to the restaurants', async () => {
    mockFetch({ 'GET /api/cart': { body: { restaurant: null, items: [], subtotal: 0, bill: null } } });
    renderCart();
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse restaurants' })).toHaveAttribute('href', '/');
  });

  it('asks for an address first, and validates the address form', async () => {
    mockFetch({ 'GET /api/cart': { body: { ...cart, bill: null } }, 'GET /api/addresses': { body: [] } });
    renderCart();

    expect(await screen.findByText('Add a delivery address to continue.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Place order' })).toBeDisabled();

    await userEvent.click(await screen.findByRole('button', { name: 'Save address' }));
    await waitFor(() => expect(screen.getByText('Enter flat / house and street')).toBeInTheDocument());
  });
});
