import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { deliveryFee } from '../src/cart/pricing.js';
import type { Database } from '../src/db.js';
import { distanceKm } from '../src/geo.js';
import { OrderService } from '../src/orders/orderService.js';
import { MockPaymentProvider } from '../src/payments/paymentProvider.js';
import { addAddress, dishId, NEAR_DUM_DARBAR, placeFoodOrder, setupApp } from './helpers.js';

let app: ReturnType<typeof createApp>;
let db: Database;

beforeEach(async () => {
  ({ app, db } = await setupApp());
});

async function loginAs(email: string, password: string) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}
const customerAgent = () => loginAs('customer@shramii.test', 'Customer@123');

describe('pricing rules', () => {
  it('charges ₹20 up to 2 km, then ₹5 per started km, at most ₹60', () => {
    expect(deliveryFee(30000, 1.5)).toBe(2000);
    expect(deliveryFee(30000, 4.3)).toBe(2000 + 3 * 500); // 2.3 extra km → 3 started km
    expect(deliveryFee(30000, 11.9)).toBe(6000);
  });

  it('is free when the dishes cost ₹600 or more', () => {
    expect(deliveryFee(60000, 8)).toBe(0);
  });

  it('measures distance on the globe (Patna → Gaya is about 90 km)', () => {
    expect(distanceKm({ lat: 25.5941, lng: 85.1376 }, { lat: 24.7914, lng: 85.0002 })).toBeCloseTo(90, -1);
  });
});

describe('cart', () => {
  it('adds, changes and removes a dish, keeping the subtotal right', async () => {
    const customer = await customerAgent();
    const biryani = dishId(db, 'Chicken Dum Biryani');

    let cart = (await customer.put('/api/cart/items').send({ menuItemId: biryani, quantity: 2 }).expect(200)).body;
    expect(cart.restaurant.name).toBe('Dum Darbar');
    expect(cart.subtotal).toBe(2 * 29900);

    cart = (await customer.put('/api/cart/items').send({ menuItemId: biryani, quantity: 0 }).expect(200)).body;
    expect(cart).toMatchObject({ restaurant: null, items: [], subtotal: 0 });
  });

  it('refuses a second restaurant unless the customer agrees to start a new cart', async () => {
    const customer = await customerAgent();
    await customer.put('/api/cart/items').send({ menuItemId: dishId(db, 'Chicken Dum Biryani'), quantity: 1 }).expect(200);

    const pizza = dishId(db, 'Classic Margherita');
    const conflict = await customer.put('/api/cart/items').send({ menuItemId: pizza, quantity: 1 }).expect(409);
    expect(conflict.body.code).toBe('CART_HAS_OTHER_RESTAURANT');

    const fresh = await customer.put('/api/cart/items').send({ menuItemId: pizza, quantity: 1, replace: true }).expect(200);
    expect(fresh.body.restaurant.name).toBe('Slice of Patna');
    expect(fresh.body.items).toHaveLength(1);
  });

  it('refuses an unavailable dish and silly quantities', async () => {
    const customer = await customerAgent();
    const samosa = dishId(db, 'Samosa (2 pcs)');
    db.sql.prepare('UPDATE menu_items SET is_available = 0 WHERE id = ?').run(samosa);
    await customer.put('/api/cart/items').send({ menuItemId: samosa, quantity: 1 }).expect(409);
    await customer.put('/api/cart/items').send({ menuItemId: dishId(db, 'Chicken Dum Biryani'), quantity: 21 }).expect(400);
  });

  it('is for customers only', async () => {
    await request(app).get('/api/cart').expect(401);
    const admin = await loginAs('admin@shramii.test', 'Admin@123');
    await admin.get('/api/cart').expect(403);
  });
});

describe('addresses', () => {
  it('saves addresses inside Patna and refuses ones outside', async () => {
    const customer = await customerAgent();
    await addAddress(customer);
    const mumbai = { label: 'Office', line1: '1 Marine Drive', location: { lat: 18.94, lng: 72.82 } };
    const res = await customer.post('/api/addresses').send(mumbai).expect(400);
    expect(res.body.message).toMatch(/only in and around Patna/);
    expect((await customer.get('/api/addresses').expect(200)).body).toHaveLength(1);
  });

  it("can't use or delete another customer's address", async () => {
    const owner = await customerAgent();
    const addressId = await addAddress(owner);
    const other = request.agent(app);
    await other.post('/api/auth/signup').send({ name: 'Other', email: 'other@x.com', password: 'Password1' }).expect(201);
    await other.get(`/api/cart?addressId=${addressId}`).expect(200); // empty cart: no bill, address not read
    await other.put('/api/cart/items').send({ menuItemId: dishId(db, 'Chicken Dum Biryani'), quantity: 1 }).expect(200);
    await other.get(`/api/cart?addressId=${addressId}`).expect(404);
    await other.delete(`/api/addresses/${addressId}`).expect(404);
  });
});

describe('checkout', () => {
  it('builds the order from the cart on the server, with the bill and the dishes', async () => {
    const customer = await customerAgent();
    const order = await placeFoodOrder(db, customer, 'Chicken Dum Biryani', 2);

    expect(order).toMatchObject({ status: 'CREATED', restaurantName: 'Dum Darbar', subtotal: 59800, deliveryFee: 2000, amount: 61800 });
    expect(order.dropoff).toEqual(NEAR_DUM_DARBAR); // the pinned address
    const detail = (await customer.get(`/api/orders/${order.id}`).expect(200)).body;
    expect(detail.items).toEqual([{ menuItemId: dishId(db, 'Chicken Dum Biryani'), name: 'Chicken Dum Biryani', price: 29900, quantity: 2, isVeg: false }]);
    expect((await customer.get('/api/cart').expect(200)).body.items).toEqual([]); // cart emptied
  });

  it('ignores any price the browser tries to send', async () => {
    const customer = await customerAgent();
    await customer.put('/api/cart/items').send({ menuItemId: dishId(db, 'Chicken Dum Biryani'), quantity: 1 }).expect(200);
    const addressId = await addAddress(customer);
    const res = await customer.post('/api/orders').send({ addressId, amount: 100, subtotal: 1 }).expect(201);
    expect(res.body.amount).toBe(29900 + 2000);
  });

  it('refuses an empty cart, a closed restaurant and an address that is too far', async () => {
    const customer = await customerAgent();
    const addressId = await addAddress(customer);
    await customer.post('/api/orders').send({ addressId }).expect(400);

    await customer.put('/api/cart/items').send({ menuItemId: dishId(db, 'Chicken Dum Biryani'), quantity: 1 }).expect(200);
    const farAway = await addAddress(customer, { lat: 25.7, lng: 85.25 }); // inside Patna's area, ~15 km from Dum Darbar
    const tooFar = await customer.post('/api/orders').send({ addressId: farAway }).expect(400);
    expect(tooFar.body.message).toMatch(/We deliver up to 12 km/);

    // Same database, but the clock says 03:30 in India: Dum Darbar (11:00–23:30) is closed.
    const night = createApp({ db, orders: new OrderService(db), payments: new MockPaymentProvider(), clock: () => new Date('2026-12-01T22:00:00Z') });
    const nightCustomer = request.agent(night);
    await nightCustomer.post('/api/auth/login').send({ email: 'customer@shramii.test', password: 'Customer@123' }).expect(200);
    const closed = await nightCustomer.post('/api/orders').send({ addressId }).expect(409);
    expect(closed.body.message).toBe('Dum Darbar is closed right now');
  });

  it('charges the server-side total when paying', async () => {
    const customer = await customerAgent();
    const order = await placeFoodOrder(db, customer, 'Classic Margherita', 3); // 3 × ₹249 = ₹747: free delivery
    expect(order.deliveryFee).toBe(0);
    const { sessionId } = (await customer.post('/api/payments/checkout').send({ orderId: order.id }).expect(200)).body;
    const paid = (await customer.post('/api/payments/confirm').send({ orderId: order.id, sessionId }).expect(200)).body;
    expect(paid.order).toMatchObject({ status: 'PAID', amount: 74700 });
  });
});
