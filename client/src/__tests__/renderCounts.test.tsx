import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { TrackingMap } from '../components/TrackingMap';
import AdminDashboard from '../pages/admin/AdminDashboard';
import { admin, renderWithProviders } from '../test/utils';

/**
 * These tests back the numbers in OPTIMIZATION.md.
 * They count work (renders / requests) so a future change can't quietly undo an optimization.
 */
describe('optimizations', () => {
  it('renders the map once while 10 location updates arrive', () => {
    const pickup = { lat: 19.07, lng: 72.87 };
    const dropoff = { lat: 19.09, lng: 72.89 };
    const onRender = vi.fn();
    let pushPing: (n: number) => void = () => {};

    function Parent() {
      const [pings, setPings] = useState(0);
      pushPing = setPings;
      return (
        <>
          <p>pings: {pings}</p>
          <TrackingMap pickup={pickup} dropoff={dropoff} onRender={onRender} />
        </>
      );
    }

    render(<Parent />);
    for (let i = 1; i <= 10; i++) act(() => pushPing(i));

    expect(screen.getByText('pings: 10')).toBeInTheDocument();
    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('sends one search request after typing, not one per key press', async () => {
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        new Response(JSON.stringify(url.includes('/users/agents') ? [] : { items: [], page: 1, limit: 10, total: 0 }), { status: 200 }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const orderRequests = () => fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/orders')).map(([url]) => url);

    renderWithProviders(<AdminDashboard />, { user: admin, route: '/admin?tab=orders' });
    await waitFor(() => expect(orderRequests()).toHaveLength(1)); // initial page load

    await userEvent.type(screen.getByLabelText('Search orders'), 'mumbai');
    await waitFor(() => expect(orderRequests().some((u) => u.includes('q=mumbai'))).toBe(true));

    expect(orderRequests()).toHaveLength(2); // initial load + 1 search
    vi.unstubAllGlobals();
  });
});
