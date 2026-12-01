import { act, screen } from '@testing-library/react';
import { setUnauthorizedHandler } from '../api/http';
import { useOrderTracking } from '../hooks/useOrderTracking';
import { renderWithProviders, customer } from '../test/utils';
import type { LocationPing } from '../types';

/**
 * A fake Socket.IO connection, so the test needs no server.
 * `fire(event, data)` pretends the server sent that event.
 */
type Handler = (...args: unknown[]) => void;
const handlers = new Map<string, Set<Handler>>();
const fakeSocket = {
  connected: false,
  on: (event: string, fn: Handler) => {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event)?.add(fn);
  },
  off: (event: string, fn: Handler) => handlers.get(event)?.delete(fn),
  emit: vi.fn((_event: string, _orderId: string, ack?: (res: { ok: boolean }) => void) => ack?.({ ok: true })),
};
const fire = (event: string, ...args: unknown[]) => act(() => handlers.get(event)?.forEach((fn) => fn(...args)));
const listenerCount = () => [...handlers.values()].reduce((sum, set) => sum + set.size, 0);

// Replace the real socket module with the fake one above.
vi.mock('../lib/socket', () => ({ getSocket: () => fakeSocket, disconnectSocket: () => {} }));

/** Small test page that shows the connection state and the last location it received. */
function TrackingProbe({ onLocation }: { onLocation: (p: LocationPing) => void }) {
  const state = useOrderTracking('o1', onLocation);
  return <p>state: {state}</p>;
}

describe('useOrderTracking', () => {
  beforeEach(() => {
    handlers.clear();
    fakeSocket.emit.mockClear();
  });

  it('subscribes on connect, passes locations on, and removes its listeners when the page closes', () => {
    const onLocation = vi.fn();
    const { unmount } = renderWithProviders(<TrackingProbe onLocation={onLocation} />, { user: customer });

    fire('connect');
    expect(fakeSocket.emit).toHaveBeenCalledWith('order:subscribe', 'o1', expect.any(Function));
    expect(screen.getByText('state: live')).toBeInTheDocument();

    const ping = { orderId: 'o1', lat: 19, lng: 72, progress: 0.5, timestamp: '' };
    fire('location', ping);
    fire('location', { ...ping, orderId: 'other-order' }); // not ours: must be ignored
    expect(onLocation).toHaveBeenCalledOnce();
    expect(onLocation).toHaveBeenCalledWith(ping);

    fire('disconnect');
    expect(screen.getByText('state: reconnecting')).toBeInTheDocument();

    unmount();
    expect(listenerCount()).toBe(0); // no leftover listeners = no memory leak
    expect(fakeSocket.emit).toHaveBeenCalledWith('order:unsubscribe', 'o1');
  });

  // Checks Fix B.
  it('logs the user out when the server refuses the socket because the session expired', () => {
    const logout = vi.fn();
    setUnauthorizedHandler(logout);
    renderWithProviders(<TrackingProbe onLocation={() => {}} />, { user: customer });

    fire('connect_error', new Error('unauthorized'));
    expect(logout).toHaveBeenCalledOnce();
  });

  it('only shows "reconnecting" (no logout) when the server is simply unreachable', () => {
    const logout = vi.fn();
    setUnauthorizedHandler(logout);
    renderWithProviders(<TrackingProbe onLocation={() => {}} />, { user: customer });

    fire('connect_error', new Error('xhr poll error'));
    expect(logout).not.toHaveBeenCalled();
    expect(screen.getByText('state: reconnecting')).toBeInTheDocument();
  });
});
