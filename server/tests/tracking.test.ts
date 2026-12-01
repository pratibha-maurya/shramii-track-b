import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '../src/auth/jwt.js';
import { AUTH_COOKIE } from '../src/config.js';
import { Database } from '../src/db.js';
import { OrderService } from '../src/orders/orderService.js';
import { pointAlong, RouteSimulator } from '../src/realtime/routeSimulator.js';
import { attachTracking } from '../src/realtime/trackingSocket.js';
import { seedUsers } from '../src/seed.js';
import { insertOrder } from './helpers.js';
import type { LocationPing, Order, PublicUser } from '../src/types.js';

const pickup = { lat: 19.0, lng: 72.8 };
const dropoff = { lat: 19.1, lng: 72.9 };

// ---------------------------------------------------------------------------
// Part 1: the fake "agent's phone" that produces positions (unit tests).
// ---------------------------------------------------------------------------
describe('RouteSimulator', () => {
  afterEach(() => vi.useRealTimers());

  it('starts exactly at the pickup and ends exactly at the drop-off', () => {
    expect(pointAlong(pickup, dropoff, 0)).toEqual(pickup);
    expect(pointAlong(pickup, dropoff, 1)).toEqual(dropoff);
  });

  it('sends a position at once, then one per tick, and stops when told to', () => {
    vi.useFakeTimers(); // lets the test move the clock forward instantly
    const pings: LocationPing[] = [];
    const simulator = new RouteSimulator(3000, (p) => pings.push(p));
    const order = { id: 'o1', pickup, dropoff } as Order;

    simulator.start(order);
    expect(pings).toHaveLength(1); // first position right away
    expect(pings[0].progress).toBe(0);

    vi.advanceTimersByTime(3000 * 40); // 40 ticks = the whole route
    expect(pings.at(-1)?.progress).toBe(1);
    expect(simulator.latest('o1')).toEqual(pings.at(-1));

    simulator.stop('o1');
    const countAfterStop = pings.length;
    vi.advanceTimersByTime(3000 * 5);
    expect(pings).toHaveLength(countAfterStop); // no more positions after stop
  });
});

// ---------------------------------------------------------------------------
// Part 2: the real Socket.IO server, with real socket connections (integration tests).
// ---------------------------------------------------------------------------
describe('tracking socket', () => {
  let db: Database;
  let orders: OrderService;
  let httpServer: HttpServer;
  let stopTracking: () => Promise<void>;
  let url: string;
  const openSockets: Socket[] = [];

  beforeEach(async () => {
    db = new Database(':memory:');
    await seedUsers(db);
    orders = new OrderService(db);
    httpServer = createServer();
    const { io, simulator } = attachTracking(httpServer, orders);
    stopTracking = async () => {
      simulator.stopAll();
      await io.close();
    };
    // Port 0 = "pick any free port", so tests never clash with a running server.
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    openSockets.forEach((s) => s.close());
    openSockets.length = 0;
    await stopTracking();
  });

  /** Find a demo user by email, as the public shape that goes in a token. */
  function user(email: string): PublicUser {
    const u = db.findUserByEmail(email);
    if (!u) throw new Error(`No seed user ${email}`);
    return { id: u.id, name: u.name, email: u.email, role: u.role };
  }

  /** Open a socket like a browser would; pass a user to send their login cookie. */
  function openSocket(as?: PublicUser): Socket {
    const socket = connect(url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: as ? { cookie: `${AUTH_COOKIE}=${signToken(as)}` } : {},
    });
    openSockets.push(socket);
    return socket;
  }

  const waitFor = <T>(socket: Socket, event: string) => new Promise<T>((resolve) => socket.once(event, resolve));
  const subscribe = (socket: Socket, orderId: string) =>
    new Promise<{ ok: boolean }>((resolve) => socket.emit('order:subscribe', orderId, resolve));

  /** An order of the demo customer whose food is READY, so it can be assigned. Set directly: the steps
   *  before it are tested in api.test.ts, here we only test the live tracking that starts at ASSIGNED. */
  function readyOrder(): Order {
    const order = insertOrder(db, user('customer@shramii.test').id);
    const ready = db.updateOrder(order.id, { status: 'READY' });
    if (!ready) throw new Error('order missing');
    return ready;
  }

  it('refuses a socket with no login cookie', async () => {
    const error = await waitFor<Error>(openSocket(), 'connect_error');
    expect(error.message).toBe('unauthorized');
  });

  it('refuses a socket whose token was tampered with', async () => {
    const socket = connect(url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { cookie: `${AUTH_COOKIE}=${signToken(user('customer@shramii.test'))}x` },
    });
    openSockets.push(socket);
    const error = await waitFor<Error>(socket, 'connect_error');
    expect(error.message).toBe('unauthorized');
  });

  it("does not let a customer listen to another customer's order", async () => {
    const order = readyOrder();
    const stranger = db.insertUser({ id: 'stranger', name: 'Stranger', email: 's@x.com', role: 'CUSTOMER', status: 'ACTIVE', passwordHash: 'x', createdAt: '' });
    const socket = openSocket({ id: stranger.id, name: stranger.name, email: stranger.email, role: 'CUSTOMER' });
    await waitFor(socket, 'connect');

    expect(await subscribe(socket, order.id)).toEqual({ ok: false, message: 'Order not found' });
  });

  it('sends the status change and live positions to the customer once the order is assigned', async () => {
    const order = readyOrder();
    const socket = openSocket(user('customer@shramii.test'));
    await waitFor(socket, 'connect');
    expect(await subscribe(socket, order.id)).toEqual({ ok: true });

    const statusEvent = waitFor<{ orderId: string; status: string }>(socket, 'order:status');
    const firstPing = waitFor<LocationPing>(socket, 'location');
    orders.assign(order.id, user('agent@shramii.test').id);

    expect(await statusEvent).toEqual({ orderId: order.id, status: 'ASSIGNED' });
    const ping = await firstPing;
    expect(ping.orderId).toBe(order.id);
    expect(ping.progress).toBe(0);
    expect({ lat: ping.lat, lng: ping.lng }).toEqual(order.pickup);
  });

  it('tells watchers when the order is delivered', async () => {
    const order = readyOrder();
    const agent = user('agent@shramii.test');
    orders.assign(order.id, agent.id);
    const socket = openSocket(user('customer@shramii.test'));
    await waitFor(socket, 'connect');
    await subscribe(socket, order.id);

    const statusEvent = waitFor<{ status: string }>(socket, 'order:status');
    orders.markDelivered(agent, order.id);
    expect((await statusEvent).status).toBe('DELIVERED');
  });
});
