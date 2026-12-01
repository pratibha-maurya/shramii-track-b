import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { reportUnauthorized } from '../api/http';
import { getSocket } from '../lib/socket';
import type { LocationPing } from '../types';
import { orderKeys } from './useOrders';

export type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'denied';

/**
 * Subscribes to live locations for one order.
 * `onLocation` is called for every ping; it is kept in a ref so the caller can
 * move a map marker directly without causing a React re-render per ping.
 */
export function useOrderTracking(orderId: string, onLocation: (ping: LocationPing) => void): ConnectionState {
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const onLocationRef = useRef(onLocation);
  const queryClient = useQueryClient();

  useEffect(() => {
    onLocationRef.current = onLocation;
  }, [onLocation]);

  useEffect(() => {
    const socket = getSocket();

    // Runs on first connect AND after every reconnect, because rooms are lost when the socket drops.
    const subscribe = () => {
      socket.emit('order:subscribe', orderId, (res: { ok: boolean }) => setConnection(res.ok ? 'live' : 'denied'));
    };
    const handleLocation = (ping: LocationPing) => {
      if (ping.orderId === orderId) onLocationRef.current(ping);
    };
    const handleStatus = (event: { orderId: string }) => {
      if (event.orderId === orderId) void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    };
    const handleDisconnect = () => setConnection('reconnecting');
    const handleConnectError = (err: Error) => {
      // The server refused the handshake because the login cookie expired: same as a 401, log out.
      if (err.message === 'unauthorized') {
        reportUnauthorized();
        return;
      }
      // Server down or network lost: Socket.IO keeps retrying, we show "reconnecting".
      setConnection('reconnecting');
    };

    socket.on('connect', subscribe);
    socket.on('location', handleLocation);
    socket.on('order:status', handleStatus);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    if (socket.connected) subscribe();

    // Cleanup on unmount: leave the room and remove exactly the listeners we added (no leaks).
    return () => {
      socket.emit('order:unsubscribe', orderId);
      socket.off('connect', subscribe);
      socket.off('location', handleLocation);
      socket.off('order:status', handleStatus);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
    };
  }, [orderId, queryClient]);

  return connection;
}
