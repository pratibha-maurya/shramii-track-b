import { useEffect, useRef, useState } from 'react';
import { distanceMetres } from '../lib/geo';
import { getSocket } from '../lib/socket';
import type { LatLng } from '../types';

/** Send a reading only after moving this far, and never more often than every SEND_EVERY_MS: saves battery and data. */
export const MIN_MOVE_METRES = 10;
export const SEND_EVERY_MS = 3_000;

export type ShareState =
  | { kind: 'off' }
  | { kind: 'starting' }
  | { kind: 'sharing'; lastSentAt: number | null; accuracy: number | null }
  | { kind: 'paused' } // the tab is hidden; resumes when it is visible again
  | { kind: 'denied' } // the user refused location permission
  | { kind: 'unavailable'; message: string };

interface Ack {
  ok: boolean;
  message?: string;
}

/**
 * The agent's phone GPS, sent to the server over the shared socket while `enabled` is true.
 * Stops watching when switched off, when the page closes, and while the tab is hidden.
 */
export function useShareLocation(orderId: string, enabled: boolean): ShareState {
  const supported = 'geolocation' in navigator;
  const [state, setState] = useState<ShareState>({ kind: 'starting' });
  const lastSent = useRef<{ at: number; here: LatLng } | null>(null);

  // Each time sharing is switched on, start again from "starting" (React's "adjust state when a value changes" pattern).
  const [wasEnabled, setWasEnabled] = useState(enabled);
  if (enabled !== wasEnabled) {
    setWasEnabled(enabled);
    if (enabled) setState({ kind: 'starting' });
  }

  useEffect(() => {
    if (!enabled || !supported) return;
    const socket = getSocket();
    const geo = navigator.geolocation; // kept, so clean-up stops the same watcher that was started
    let watchId: number | null = null;
    let trailing: ReturnType<typeof setTimeout> | null = null;

    const send = (here: LatLng, accuracy: number) => {
      const now = Date.now();
      lastSent.current = { at: now, here };
      socket.emit('agent:location', { orderId, ...here }, (ack: Ack) => {
        setState(ack.ok ? { kind: 'sharing', lastSentAt: now, accuracy } : { kind: 'unavailable', message: ack.message ?? 'The server refused the location.' });
      });
    };

    // Throttle with a trailing send: a move that comes too soon after the last send is not dropped but
    // sent when the wait is over. Otherwise an agent who moves and then stands still would show a stale spot,
    // because the phone only reports positions when they change.
    const onPosition = ({ coords }: GeolocationPosition) => {
      const here = { lat: coords.latitude, lng: coords.longitude };
      const previous = lastSent.current;
      if (previous && distanceMetres(previous.here, here) < MIN_MOVE_METRES) {
        setState((s) => (s.kind === 'sharing' ? { ...s, accuracy: coords.accuracy } : s));
        return; // barely moved: nothing worth sending
      }
      const wait = previous ? SEND_EVERY_MS - (Date.now() - previous.at) : 0;
      if (trailing) clearTimeout(trailing);
      trailing = null;
      if (wait <= 0) send(here, coords.accuracy);
      else trailing = setTimeout(() => send(here, coords.accuracy), wait); // newest position wins
    };
    const onError = (err: GeolocationPositionError) => {
      setState(err.code === err.PERMISSION_DENIED ? { kind: 'denied' } : { kind: 'unavailable', message: 'Could not get a GPS fix. Move to an open area.' });
    };

    const startWatching = () => {
      if (watchId !== null) return;
      watchId = geo.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 });
    };
    const stopWatching = () => {
      if (watchId !== null) geo.clearWatch(watchId);
      if (trailing) clearTimeout(trailing);
      watchId = null;
      trailing = null;
    };
    // Hidden tab (phone locked, app in the background): stop GPS to save battery; the server's simulation covers the gap.
    const onVisibility = () => {
      if (document.hidden) {
        stopWatching();
        setState({ kind: 'paused' });
      } else {
        setState({ kind: 'starting' });
        startWatching();
      }
    };

    startWatching();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopWatching();
    };
  }, [enabled, orderId, supported]);

  if (!enabled) return { kind: 'off' };
  if (!supported) return { kind: 'unavailable', message: 'This browser has no GPS access.' };
  return state;
}
