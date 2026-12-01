import { render, screen, within } from '@testing-library/react';
import { OrderList } from '../components/OrderList';
import type { Order } from '../types';

const base = { customerId: 'c1', agentId: null, pickup: { lat: 0, lng: 0 }, dropoff: { lat: 0, lng: 0 }, createdAt: '', updatedAt: '', restaurantId: null, restaurantName: null, subtotal: null, deliveryFee: null, cancelReason: null };
const orders: Order[] = [
  { ...base, id: '1', item: 'Groceries', address: '12 MG Road', amount: 25000, status: 'CREATED' },
  { ...base, id: '2', item: 'Medicines', address: '4 Hill Road', amount: 9950, status: 'ASSIGNED' },
];

describe('OrderList', () => {
  it('renders one row per order with its status and amount in rupees', () => {
    render(<OrderList orders={orders} />);
    const rows = within(screen.getByRole('list', { name: 'Orders' })).getAllByRole('listitem');

    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Groceries');
    expect(rows[0]).toHaveTextContent('CREATED');
    expect(rows[0]).toHaveTextContent('₹250.00');
    expect(rows[1]).toHaveTextContent('ASSIGNED');
  });

  it('shows the empty message when there are no orders', () => {
    render(<OrderList orders={[]} emptyText="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('renders per-order actions', () => {
    render(<OrderList orders={orders} renderActions={(o) => <button type="button">Act on {o.item}</button>} />);
    expect(screen.getByRole('button', { name: 'Act on Medicines' })).toBeInTheDocument();
  });
});
