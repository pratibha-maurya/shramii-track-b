import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PayButton } from '../components/PayButton';
import { mockFetch, sentBody } from '../test/mockFetch';
import { customer, renderWithProviders } from '../test/utils';
import type { Order } from '../types';

// One unpaid order of ₹250 (amounts are stored in paise, so 25000).
const order: Order = {
  id: 'o1',
  customerId: 'c1',
  agentId: null,
  item: 'Groceries',
  address: '12 MG Road',
  amount: 25000,
  status: 'CREATED',
  pickup: { lat: 0, lng: 0 },
  dropoff: { lat: 0, lng: 0 },
  createdAt: '',
  updatedAt: '',
  restaurantId: null,
  restaurantName: null,
  subtotal: null,
  deliveryFee: null,
  cancelReason: null,
};

// The fake server's answer when checkout starts (mock mode: no Stripe redirect).
const checkoutOk = { body: { mode: 'mock', sessionId: 'mock_cs_1', redirectUrl: null } };

describe('PayButton (test-mode payment)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the success state after a successful test payment', async () => {
    const fetchMock = mockFetch({
      'POST /api/payments/checkout': checkoutOk,
      'POST /api/payments/confirm': { body: { status: 'SUCCEEDED', order: { ...order, status: 'PAID' } } },
    });
    renderWithProviders(<PayButton order={order} />, { user: customer });

    await userEvent.click(screen.getByRole('button', { name: /^Pay / }));
    // In mock mode the test-card dialog opens instead of going to Stripe.
    expect(await screen.findByRole('dialog', { name: 'Test payment' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Pay now' }));
    expect(await screen.findByText('Payment successful')).toBeInTheDocument();

    // The browser only sends the session id + test card; the server decides if it was paid.
    expect(sentBody(fetchMock, 1)).toEqual({ orderId: 'o1', sessionId: 'mock_cs_1', testCard: '4242424242424242' });
  });

  it('shows the failure state and a Retry button when the card is declined', async () => {
    mockFetch({
      'POST /api/payments/checkout': checkoutOk,
      'POST /api/payments/confirm': { status: 402, body: { message: 'Card declined (test card)' } },
    });
    renderWithProviders(<PayButton order={order} />, { user: customer });

    await userEvent.click(screen.getByRole('button', { name: /^Pay / }));
    await userEvent.selectOptions(await screen.findByLabelText('Test card'), '4000000000000002');
    await userEvent.click(screen.getByRole('button', { name: 'Pay now' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Card declined (test card)');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows a loading state and disables the button while waiting for the server', async () => {
    // Keep the checkout request "in flight" until we let it finish.
    let finish: (value: { body: unknown }) => void = () => {};
    mockFetch({ 'POST /api/payments/checkout': () => new Promise((resolve) => (finish = resolve)) });
    renderWithProviders(<PayButton order={order} />, { user: customer });

    await userEvent.click(screen.getByRole('button', { name: /^Pay / }));
    expect(screen.getByRole('button', { name: 'Processing…' })).toBeDisabled();

    finish(checkoutOk);
    expect(await screen.findByRole('dialog', { name: 'Test payment' })).toBeInTheDocument();
  });
});
