import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect } from 'socket.io-client';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import type { createApp } from '../src/app.js';
import { signToken } from '../src/auth/jwt.js';
import { AUTH_COOKIE } from '../src/config.js';
import type { Database } from '../src/db.js';
import type { OrderService } from '../src/orders/orderService.js';
import { attachTracking } from '../src/realtime/trackingSocket.js';
import { dishId, placeFoodOrder, setupApp } from './helpers.js';

let app: ReturnType<typeof createApp>;
let db: Database;
let orders: OrderService;

beforeEach(async () => {
  ({ app, db, orders } = await setupApp());
});

async function loginAs(email: string, password: string) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}

const newRestaurant = {
  name: 'Litti Corner',
  description: 'Bihari litti chokha baked over coal.',
  cuisines: ['Bihari', 'Snacks'],
  image: '/images/food/thali-2.webp',
  area: 'Kankarbagh',
  address: '5 Kankarbagh Main Road, Patna',
  location: { lat: 25.5949, lng: 85.1636 },
  costForTwoRupees: 200,
  deliveryMinutes: 25,
  pureVeg: true,
  opensAt: '10:00',
  closesAt: '22:00',
};

/** A paid Dum Darbar order (owned by vendor@shramii.test), placed by the demo customer. */
async function paidDumDarbarOrder() {
  const customer = await loginAs('customer@shramii.test', 'Customer@123');
  const order = await placeFoodOrder(db, customer);
  const { sessionId } = (await customer.post('/api/payments/checkout').send({ orderId: order.id })).body;
  await customer.post('/api/payments/confirm').send({ orderId: order.id, sessionId }).expect(200);
  return { customer, order };
}

describe('restaurant owner approval', () => {
  it('starts pending, cannot set up a restaurant until an admin approves', async () => {
    const owner = request.agent(app);
    await owner.post('/api/auth/signup').send({ name: 'Lalan', email: 'lalan@x.com', password: 'Password1', role: 'VENDOR' }).expect(201);
    expect((await owner.get('/api/vendor/me').expect(200)).body).toEqual({ status: 'PENDING', restaurant: null });
    const refused = await owner.post('/api/vendor/restaurant').send(newRestaurant).expect(403);
    expect(refused.body.code).toBe('VENDOR_NOT_APPROVED');

    const admin = await loginAs('admin@shramii.test', 'Admin@123');
    const pending = (await admin.get('/api/admin/users?role=VENDOR&status=PENDING').expect(200)).body.items as { id: string; email: string }[];
    const lalan = pending.find((v) => v.email === 'lalan@x.com');
    if (!lalan) throw new Error('not listed');
    await admin.patch(`/api/admin/users/${lalan.id}/status`).send({ status: 'ACTIVE' }).expect(200);

    const created = (await owner.post('/api/vendor/restaurant').send(newRestaurant).expect(201)).body;
    expect(created).toMatchObject({ slug: 'litti-corner', name: 'Litti Corner', costForTwo: 20000, pureVeg: true, menu: [] });
    await request(app).get('/api/catalog/restaurants/litti-corner').expect(200); // public right away
    await owner.post('/api/vendor/restaurant').send(newRestaurant).expect(409); // one restaurant per owner
  });

  it('only admins can approve, and a blocked account cannot log in', async () => {
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    await customer.get('/api/admin/users?role=VENDOR').expect(403);

    const admin = await loginAs('admin@shramii.test', 'Admin@123');
    const vendorId = db.findUserByEmail('vendor@shramii.test')?.id;
    await admin.patch(`/api/admin/users/${vendorId}/status`).send({ status: 'BLOCKED' }).expect(200);
    const res = await request(app).post('/api/auth/login').send({ email: 'vendor@shramii.test', password: 'Vendor@123' }).expect(403);
    expect(res.body.message).toMatch(/blocked/);
  });

  it('keeps restaurants inside Patna', async () => {
    const owner = await loginAs('newvendor@shramii.test', 'Vendor@123');
    db.updateUserStatus(db.findUserByEmail('newvendor@shramii.test')?.id ?? '', 'ACTIVE');
    await owner.post('/api/vendor/restaurant').send({ ...newRestaurant, location: { lat: 28.61, lng: 77.2 } }).expect(400); // Delhi
  });
});

describe('menu management', () => {
  it('adds, edits only the sent fields, and deletes dishes', async () => {
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    let menu = (await vendor.post('/api/vendor/menu').send({ name: 'Kebab Platter', section: 'Starters', category: 'snacks', priceRupees: 349.5, isVeg: false }).expect(201)).body.menu;
    const kebab = menu.find((d: { name: string }) => d.name === 'Kebab Platter');
    expect(kebab).toMatchObject({ price: 34950, isAvailable: true, image: null });

    await vendor.patch(`/api/vendor/menu/${kebab.id}`).send({ isAvailable: false }).expect(200);
    menu = (await vendor.patch(`/api/vendor/menu/${kebab.id}`).send({ priceRupees: 399 }).expect(200)).body.menu;
    expect(menu.find((d: { id: string }) => d.id === kebab.id)).toMatchObject({ price: 39900, isAvailable: false }); // not reset

    menu = (await vendor.delete(`/api/vendor/menu/${kebab.id}`).expect(200)).body.menu;
    expect(menu.some((d: { id: string }) => d.id === kebab.id)).toBe(false);
  });

  it("can't touch another restaurant's dishes, or add non-veg to a pure-veg restaurant", async () => {
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    await vendor.patch(`/api/vendor/menu/${dishId(db, 'Classic Margherita')}`).send({ priceRupees: 1 }).expect(404); // Slice of Patna's
    await vendor.patch('/api/vendor/restaurant').send({ pureVeg: true }).expect(400); // Dum Darbar serves chicken
  });

  it('rejects photos that are not in the library', async () => {
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    await vendor.post('/api/vendor/menu').send({ name: 'Mystery', section: 'Mains', category: 'curries', priceRupees: 100, isVeg: true, image: 'https://evil.example/x.png' }).expect(400);
  });
});

describe("restaurant owner's orders", () => {
  it('sees only their own restaurant\'s orders', async () => {
    await paidDumDarbarOrder();
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    const list = (await vendor.get('/api/orders').expect(200)).body;
    expect(list.total).toBe(1);
    expect(list.items[0].restaurantName).toBe('Dum Darbar');

    const other = await loginAs('newvendor@shramii.test', 'Vendor@123'); // owns no restaurant
    expect((await other.get('/api/orders').expect(200)).body.total).toBe(0);
  });

  it('only the owner can move the kitchen steps', async () => {
    const { customer, order } = await paidDumDarbarOrder();
    await customer.patch(`/api/orders/${order.id}/accept`).expect(403);
    const other = await loginAs('newvendor@shramii.test', 'Vendor@123');
    await other.patch(`/api/orders/${order.id}/accept`).expect(404);
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    await vendor.patch(`/api/orders/${order.id}/ready`).expect(409); // can't skip ACCEPTED and PREPARING
  });

  it('rejecting cancels the order, tells the customer why, and refunds once', async () => {
    const { customer, order } = await paidDumDarbarOrder();
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    const rejected = (await vendor.patch(`/api/orders/${order.id}/reject`).send({ reason: 'Out of chicken today' }).expect(200)).body;
    expect(rejected).toMatchObject({ status: 'CANCELLED', cancelReason: 'Out of chicken today', refunded: true });
    expect((await customer.get(`/api/orders/${order.id}`)).body.cancelReason).toBe('Out of chicken today');
    expect(db.findRefundablePayment(order.id)).toBeUndefined(); // already refunded
    await vendor.patch(`/api/orders/${order.id}/reject`).send({ reason: 'again' }).expect(409);
  });
});

describe('live restaurant updates', () => {
  it("pushes a newly paid order to the owner's dashboard", async () => {
    const http = createServer(app);
    const { io, simulator } = attachTracking(http, orders, () => false);
    await new Promise<void>((resolve) => http.listen(0, resolve));
    const vendorUser = db.findUserByEmail('vendor@shramii.test');
    if (!vendorUser) throw new Error('seed vendor missing');
    const token = signToken({ id: vendorUser.id, name: vendorUser.name, email: vendorUser.email, role: 'VENDOR' });
    const socket = connect(`http://localhost:${(http.address() as AddressInfo).port}`, {
      extraHeaders: { cookie: `${AUTH_COOKIE}=${token}` },
      transports: ['websocket'],
    });
    try {
      const joined = await new Promise<{ ok: boolean }>((resolve) => socket.emit('restaurant:subscribe', resolve));
      expect(joined.ok).toBe(true);
      const event = new Promise<{ status: string }>((resolve) => socket.once('order:status', resolve));
      await paidDumDarbarOrder();
      expect((await event).status).toBe('PAID');
    } finally {
      socket.disconnect();
      simulator.stopAll();
      await new Promise<void>((resolve) => void io.close(() => resolve()));
    }
  });
});
