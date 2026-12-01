import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

/**
 * One shared Socket.IO connection for the whole app (not one per component).
 * Socket.IO reconnects by itself with back-off if the connection drops.
 * The auth cookie is sent with the handshake, and the server checks it.
 */
export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      withCredentials: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
