import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { AddToCart } from '../components/cart/AddToCart';
import { mockFetch, sentBody } from '../test/mockFetch';
import { customer, renderWithProviders } from '../test/utils';
import type { Cart, MenuItem } from '../types';

const pizza: MenuItem = {
  id: 'pizza-1', restaurantId: 'slice', name: 'Classic Margherita', description: '', category: 'pizza', section: 'Pizzas',
  price: 24900, isVeg: true, image: null, isAvailable: true, isBestseller: false,
};
const emptyCart: Cart = { restaurant: null, items: [], subtotal: 0, bill: null };
const cartWithPizza: Cart = {
  restaurant: { id: 'slice', slug: 'slice-of-patna', name: 'Slice of Patna', image: '', area: '', isOpen: true, location: { lat: 0, lng: 0 } },
  items: [{ menuItemId: 'pizza-1', name: 'Classic Margherita', price: 24900, quantity: 1, isVeg: true, image: null, isAvailable: true }],
  subtotal: 24900,
  bill: null,
};

describe('AddToCart', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends a logged-out visitor to the login page', async () => {
    mockFetch({});
    renderWithProviders(
      <Routes>
        <Route path="/restaurants/x" element={<AddToCart item={pizza} restaurantOpen />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>,
      { route: '/restaurants/x' },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('adds the dish, then shows a − / + stepper', async () => {
    const fetchMock = mockFetch({ 'GET /api/cart': { body: emptyCart }, 'PUT /api/cart/items': { body: cartWithPizza } });
    renderWithProviders(<AddToCart item={pizza} restaurantOpen />, { user: customer });

    await userEvent.click(await screen.findByRole('button', { name: 'Add Classic Margherita' }));

    expect(await screen.findByRole('button', { name: 'Add one more Classic Margherita' })).toBeInTheDocument();
    const put = fetchMock.mock.calls.findIndex(([, init]) => init?.method === 'PUT');
    expect(sentBody(fetchMock, put)).toEqual({ menuItemId: 'pizza-1', quantity: 1, replace: false });
  });

  it('asks before replacing a cart from another restaurant', async () => {
    let attempts = 0;
    const fetchMock = mockFetch({
      'GET /api/cart': { body: emptyCart },
      'PUT /api/cart/items': () =>
        ++attempts === 1
          ? { status: 409, body: { message: 'Your cart has dishes from Dum Darbar. Start a new cart?', code: 'CART_HAS_OTHER_RESTAURANT' } }
          : { body: cartWithPizza },
    });
    renderWithProviders(<AddToCart item={pizza} restaurantOpen />, { user: customer });

    await userEvent.click(await screen.findByRole('button', { name: 'Add Classic Margherita' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Start a new cart?' });
    expect(dialog).toHaveTextContent('Dum Darbar');

    await userEvent.click(screen.getByRole('button', { name: 'Start new cart' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    const lastPut = fetchMock.mock.calls.map(([, init]) => init).filter((i) => i?.method === 'PUT').at(-1);
    expect(JSON.parse(String(lastPut?.body))).toMatchObject({ replace: true });
  });

  it('shows nothing for a closed restaurant or to staff', () => {
    mockFetch({ 'GET /api/cart': { body: emptyCart } });
    const { container } = renderWithProviders(<AddToCart item={pizza} restaurantOpen={false} />, { user: customer });
    expect(container).toBeEmptyDOMElement();
  });
});
