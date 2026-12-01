import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signToken } from '../src/auth/jwt.js';
import { AUTH_COOKIE } from '../src/config.js';
import { Database } from '../src/db.js';
import { OrderService } from '../src/orders/orderService.js';
import { agentStartNear, pointAlong, RouteSimulator } from '../src/realtime/routeSimulator.js';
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
    const order = { id: 'o1', pickup, dropoff, status: 'PICKED_UP' } as Order; // leg: restaurant → customer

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

  it('sends real GPS instead of the simulation, then falls back after 15 s of silence', () => {
    vi.useFakeTimers();
    const pings: LocationPing[] = [];
    let clock = 1_000_000;
    const simulator = new RouteSimulator(3000, (p) => pings.push(p), () => clock);
    simulator.start({ id: 'o1', pickup, dropoff, status: 'PICKED_UP' } as Order);
    expect(pings.at(-1)?.source).toBe('simulated');

    const halfway = { lat: 19.05, lng: 72.85 };
    expect(simulator.reportGps('o1', halfway)).toBe(true);
    expect(pings.at(-1)).toMatchObject({ source: 'gps', lat: 19.05, lng: 72.85 });
    expect(pings.at(-1)?.progress).toBeCloseTo(0.5, 1);

    const count = pings.length;
    clock += 9000;
    vi.advanceTimersByTime(9000); // 3 ticks while GPS is fresh: the simulation stays quiet
    expect(pings).toHaveLength(count);

    clock += 9000;
    vi.advanceTimersByTime(9000); // 18 s without GPS: the simulation carries on from the last real spot
    const resumed = pings.slice(count);
    expect(resumed.length).toBeGreaterThan(0);
    expect(resumed[0]).toMatchObject({ source: 'simulated', lat: 19.05, lng: 72.85 });
    simulator.stopAll();
  });

  it('drops GPS floods and does not re-send tiny moves', () => {
    vi.useFakeTimers();
    const pings: LocationPing[] = [];
    let clock = 1_000_000;
    const simulator = new RouteSimulator(3000, (p) => pings.push(p), () => clock);
    simulator.start({ id: 'o1', pickup, dropoff, status: 'PICKED_UP' } as Order);

    simulator.reportGps('o1', { lat: 19.05, lng: 72.85 });
    clock += 200;
    expect(simulator.reportGps('o1', { lat: 19.06, lng: 72.86 })).toBe(false); // 0.2 s later: dropped
    const count = pings.length;
    clock += 2000;
    expect(simulator.reportGps('o1', { lat: 19.05003, lng: 72.85 })).toBe(true); // ~3 m away: accepted, not re-sent
    expect(pings).toHaveLength(count);
    expect(simulator.reportGps('nope', { lat: 19, lng: 72 })).toBe(false); // no delivery under way
    simulator.stopAll();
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
    const { io, simulator } = attachTracking(httpServer, orders, (id) => db.findUserById(id)?.status === 'BLOCKED');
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
    expect(ping).toMatchObject({ leg: 'to_restaurant', source: 'simulated', progress: 0 });
    expect({ lat: ping.lat, lng: ping.lng }).toEqual(agentStartNear(order.pickup)); // the agent rides to the restaurant first
  });

  it('tells watchers when the order is delivered', async () => {
    const order = readyOrder();
    const agent = user('agent@shramii.test');
    orders.assign(order.id, agent.id);
    orders.markPickedUp(agent, order.id); // before subscribing, so the only event we wait for is DELIVERED
    const socket = openSocket(user('customer@shramii.test'));
    await waitFor(socket, 'connect');
    await subscribe(socket, order.id);

    const statusEvent = waitFor<{ status: string }>(socket, 'order:status');
    orders.markDelivered(agent, order.id);
    expect((await statusEvent).status).toBe('DELIVERED');
  });

  /** Send one GPS reading as an agent and get the server's answer. */
  const sendGps = (socket: Socket, payload: unknown) =>
    new Promise<{ ok: boolean; message?: string }>((resolve) => socket.emit('agent:location', payload, resolve));

  it("passes the assigned agent's real GPS to the customer", async () => {
    const order = readyOrder();
    const agent = user('agent@shramii.test');
    orders.assign(order.id, agent.id);
    const customer = openSocket(user('customer@shramii.test'));
    const agentSocket = openSocket(agent);
    await Promise.all([waitFor(customer, 'connect'), waitFor(agentSocket, 'connect')]);
    await subscribe(customer, order.id);

    const gpsPing = new Promise<LocationPing>((resolve) => customer.on('location', (p: LocationPing) => p.source === 'gps' && resolve(p)));
    expect(await sendGps(agentSocket, { orderId: order.id, lat: 25.6, lng: 85.13 })).toEqual({ ok: true });
    expect(await gpsPing).toMatchObject({ orderId: order.id, source: 'gps', lat: 25.6, lng: 85.13, leg: 'to_restaurant' });
  });

  it('refuses GPS from anyone but the assigned agent, for the wrong status, or outside the area', async () => {
    const order = readyOrder();
    const other = openSocket(user('agent2@shramii.test'));
    const agentSocket = openSocket(user('agent@shramii.test'));
    await Promise.all([waitFor(other, 'connect'), waitFor(agentSocket, 'connect')]);

    expect(await sendGps(agentSocket, { orderId: order.id, lat: 25.6, lng: 85.13 })).toEqual({ ok: false, message: 'Not your delivery' }); // not assigned yet
    orders.assign(order.id, user('agent@shramii.test').id);
    expect(await sendGps(other, { orderId: order.id, lat: 25.6, lng: 85.13 })).toEqual({ ok: false, message: 'Not your delivery' });
    expect(await sendGps(agentSocket, { orderId: order.id, lat: 28.6, lng: 77.2 })).toEqual({ ok: false, message: 'Location is outside the delivery area' });
    expect(await sendGps(agentSocket, { orderId: order.id, lat: 'x' })).toEqual({ ok: false, message: 'Invalid location' });
  });

  it('refuses the socket of a blocked account, even with a valid token', async () => {
    const customer = user('customer@shramii.test');
    db.updateUserStatus(customer.id, 'BLOCKED');
    const error = await waitFor<Error>(openSocket(customer), 'connect_error');
    expect(error.message).toBe('unauthorized');
  });
});
