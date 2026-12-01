import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useShareLocation } from '../hooks/useShareLocation';
import { AgentStepButton } from '../pages/agent/AgentStepButton';
import { mockFetch } from '../test/mockFetch';
import { renderWithProviders } from '../test/utils';
import type { Order, User } from '../types';

// A fake socket that answers every location with { ok: true } and records what was sent.
const emit = vi.fn((_event: string, _payload: unknown, ack?: (a: { ok: boolean }) => void) => ack?.({ ok: true }));
vi.mock('../lib/socket', () => ({ getSocket: () => ({ emit }) }));

// A fake GPS: the test calls `move()` to simulate the phone reporting a position.
let onPosition: PositionCallback = () => {};
let onError: PositionErrorCallback = () => {};
const clearWatch = vi.fn();
const move = (lat: number, lng: number) =>
  act(() => onPosition({ coords: { latitude: lat, longitude: lng, accuracy: 8 } } as GeolocationPosition));

beforeEach(() => {
  emit.mockClear();
  clearWatch.mockClear();
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: {
      watchPosition: (ok: PositionCallback, err: PositionErrorCallback) => {
        onPosition = ok;
        onError = err ?? (() => {});
        return 7;
      },
      clearWatch,
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('useShareLocation', () => {
  it('sends GPS while on, and skips readings that barely moved', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const { result } = renderHook(() => useShareLocation('order-1', true));

    move(25.6, 85.13);
    expect(emit).toHaveBeenCalledWith('agent:location', { orderId: 'order-1', lat: 25.6, lng: 85.13 }, expect.any(Function));
    await waitFor(() => expect(result.current.kind).toBe('sharing'));

    vi.spyOn(Date, 'now').mockReturnValue(1_010_000); // 10 s later…
    move(25.60003, 85.13); // …but only ~3 m away
    expect(emit).toHaveBeenCalledTimes(1);

    move(25.601, 85.13); // ~110 m away: sent
    expect(emit).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });

  it('does not lose a move that comes too soon: it is sent when the 3 s are up', () => {
    vi.useFakeTimers();
    renderHook(() => useShareLocation('order-1', true));
    move(25.6, 85.13);
    expect(emit).toHaveBeenCalledTimes(1);

    act(() => void vi.advanceTimersByTime(1000));
    move(25.602, 85.13); // ~220 m, but only 1 s after the last send
    expect(emit).toHaveBeenCalledTimes(1);

    act(() => void vi.advanceTimersByTime(2000)); // the agent now stands still: no new GPS event
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenLastCalledWith('agent:location', { orderId: 'order-1', lat: 25.602, lng: 85.13 }, expect.any(Function));
    vi.useRealTimers();
  });

  it('reports a refused permission', async () => {
    const { result } = renderHook(() => useShareLocation('order-1', true));
    act(() => onError({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError));
    await waitFor(() => expect(result.current.kind).toBe('denied'));
  });

  it('stops GPS when the tab is hidden and when switched off', () => {
    const { result, rerender } = renderHook(({ on }) => useShareLocation('order-1', on), { initialProps: { on: true } });

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(clearWatch).toHaveBeenCalledWith(7);
    expect(result.current.kind).toBe('paused');
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });

    rerender({ on: false });
    expect(result.current.kind).toBe('off');
  });
});

describe('AgentStepButton', () => {
  const agent: User = { id: 'a1', name: 'Ravi', email: 'agent@shramii.test', role: 'AGENT' };
  const order = { id: 'o1', status: 'ASSIGNED' } as Order;

  it('offers "Picked up" first, and tells the server', async () => {
    const fetchMock = mockFetch({ 'PATCH /api/orders/o1/picked-up': { body: { ...order, status: 'PICKED_UP' } } });
    renderWithProviders(<AgentStepButton order={order} />, { user: agent });
    await userEvent.click(screen.getByRole('button', { name: 'Picked up' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/orders/o1/picked-up', expect.objectContaining({ method: 'PATCH' })));
  });

  it('then offers "Mark delivered"', () => {
    renderWithProviders(<AgentStepButton order={{ ...order, status: 'PICKED_UP' }} />, { user: agent });
    expect(screen.getByRole('button', { name: 'Mark delivered' })).toBeInTheDocument();
  });
});
