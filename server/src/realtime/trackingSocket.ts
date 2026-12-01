import { parseCookie } from 'cookie';
import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { AUTH_COOKIE, config } from '../config.js';
import { verifyToken } from '../auth/jwt.js';
import type { OrderService } from '../orders/orderService.js';
import type { Order, PublicUser } from '../types.js';
import { RouteSimulator } from './routeSimulator.js';

type Ack = (result: { ok: boolean; message?: string }) => void;

const room = (orderId: string) => `order:${orderId}`;
/** All of one restaurant's order updates, for its owner's dashboard. */
const restaurantRoom = (restaurantId: string) => `restaurant:${restaurantId}`;

/**
 * Socket.IO server for live tracking.
 * - The JWT cookie is checked once, when the socket connects.
 * - A client can only join the room of an order it is allowed to see.
 * - The simulator pushes a location to that room every few seconds.
 */
export function attachTracking(httpServer: HttpServer, orders: OrderService): { io: Server; simulator: RouteSimulator } {
  // Short heartbeat so a dead connection is noticed within ~15 s (default is ~45 s).
  const io = new Server(httpServer, {
    cors: { origin: config.clientUrl, credentials: true },
    pingInterval: 10_000,
    pingTimeout: 5_000,
  });
  const simulator = new RouteSimulator(config.trackingIntervalMs, (ping) => {
    io.to(room(ping.orderId)).emit('location', ping);
  });

  io.use((socket, next) => {
    const cookies = parseCookie(socket.handshake.headers.cookie ?? '');
    const user = verifyToken(cookies[AUTH_COOKIE]);
    if (!user) {
      next(new Error('unauthorized'));
      return;
    }
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as PublicUser;

    socket.on('order:subscribe', (orderId: unknown, ack?: Ack) => {
      const order = typeof orderId === 'string' ? orders.findById(orderId) : undefined;
      if (!order || !orders.canView(user, order)) {
        ack?.({ ok: false, message: 'Order not found' });
        return;
      }
      void socket.join(room(order.id));
      ack?.({ ok: true });
      // Send the last known position right away so the map isn't empty for 3 seconds.
      const last = simulator.latest(order.id);
      if (last) socket.emit('location', last);
    });

    socket.on('order:unsubscribe', (orderId: unknown) => {
      if (typeof orderId === 'string') void socket.leave(room(orderId));
    });

    // A restaurant owner's dashboard: the server decides which restaurant (the one they own), never the browser.
    socket.on('restaurant:subscribe', (ack?: Ack) => {
      const restaurantId = user.role === 'VENDOR' ? orders.ownedRestaurantId(user) : undefined;
      if (!restaurantId) {
        ack?.({ ok: false, message: 'No restaurant to follow' });
        return;
      }
      void socket.join(restaurantRoom(restaurantId));
      ack?.({ ok: true });
    });
  });

  // Start/stop the fake agent when an order's status changes, and tell everyone watching:
  // people on that order's page, and the restaurant's owner (e.g. "a new paid order has arrived").
  orders.events.on('status', (order: Order) => {
    if (order.status === 'ASSIGNED') simulator.start(order);
    if (order.status === 'DELIVERED' || order.status === 'CANCELLED') simulator.stop(order.id);
    const event = { orderId: order.id, status: order.status };
    io.to(room(order.id)).emit('order:status', event);
    if (order.restaurantId) io.to(restaurantRoom(order.restaurantId)).emit('order:status', event);
  });

  return { io, simulator };
}
