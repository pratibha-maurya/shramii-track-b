import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import type { createApp } from '../src/app.js';
import type { Database } from '../src/db.js';
import { dishId, placeFoodOrder, setupApp } from './helpers.js';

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
const adminAgent = () => loginAs('admin@shramii.test', 'Admin@123');
const idOf = (email: string) => db.findUserByEmail(email)?.id ?? '';

/** A Dum Darbar order taken to `step` by the real APIs (customer pays, owner moves the kitchen steps). */
async function orderAt(step: 'PAID' | 'PREPARING') {
  const customer = await loginAs('customer@shramii.test', 'Customer@123');
  const order = await placeFoodOrder(db, customer);
  const { sessionId } = (await customer.post('/api/payments/checkout').send({ orderId: order.id })).body;
  await customer.post('/api/payments/confirm').send({ orderId: order.id, sessionId }).expect(200);
  if (step === 'PREPARING') {
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    await vendor.patch(`/api/orders/${order.id}/accept`).expect(200);
    await vendor.patch(`/api/orders/${order.id}/preparing`).expect(200);
  }
  return { customer, order };
}

describe('admin overview', () => {
  it('counts the last 24 hours, paid revenue only', async () => {
    const { order } = await orderAt('PAID');
    const stats = (await (await adminAgent()).get('/api/admin/stats').expect(200)).body;
    expect(stats).toMatchObject({ ordersLast24h: 1, revenueLast24h: order.amount, pendingOwners: 1, restaurants: 9, hiddenRestaurants: 0 });
  });

  it('is for admins only', async () => {
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    await customer.get('/api/admin/stats').expect(403);
  });
});

describe('people', () => {
  it('lists customers with their order count (one query), searchable and paged', async () => {
    await orderAt('PAID');
    const admin = await adminAgent();
    const page = (await admin.get('/api/admin/users?role=CUSTOMER&q=karan').expect(200)).body;
    expect(page.total).toBe(1);
    expect(page.items[0]).toMatchObject({ email: 'customer@shramii.test', status: 'ACTIVE', orders: 1 });
    expect(page.items[0]).not.toHaveProperty('passwordHash');
  });

  it('puts owners waiting for approval first', async () => {
    const page = (await (await adminAgent()).get('/api/admin/users?role=VENDOR').expect(200)).body;
    expect(page.items[0]).toMatchObject({ email: 'newvendor@shramii.test', status: 'PENDING' });
  });

  it('blocks someone at once: their open session stops working on the next request', async () => {
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    await customer.get('/api/cart').expect(200);

    const admin = await adminAgent();
    await admin.patch(`/api/admin/users/${idOf('customer@shramii.test')}/status`).send({ status: 'BLOCKED' }).expect(200);
    const res = await customer.get('/api/cart').expect(401);
    expect(res.body.message).toBe('This account has been blocked');
    await request(app).post('/api/auth/login').send({ email: 'customer@shramii.test', password: 'Customer@123' }).expect(403);

    await admin.patch(`/api/admin/users/${idOf('customer@shramii.test')}/status`).send({ status: 'ACTIVE' }).expect(200);
    await loginAs('customer@shramii.test', 'Customer@123'); // unblocked
  });

  it("won't change admins, yourself, or set a status that doesn't fit the role", async () => {
    const admin = await adminAgent();
    await admin.patch(`/api/admin/users/${idOf('admin@shramii.test')}/status`).send({ status: 'BLOCKED' }).expect(400);
    await admin.patch(`/api/admin/users/${idOf('customer@shramii.test')}/status`).send({ status: 'REJECTED' }).expect(400);
  });

  it('a blocked agent disappears from the assign list and cannot be given a delivery', async () => {
    const admin = await adminAgent();
    const raviId = idOf('agent@shramii.test');
    await admin.patch(`/api/admin/users/${raviId}/status`).send({ status: 'BLOCKED' }).expect(200);
    const agents = (await admin.get('/api/users/agents').expect(200)).body as { id: string }[];
    expect(agents.map((a) => a.id)).not.toContain(raviId);

    const { order } = await orderAt('PREPARING');
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    await vendor.patch(`/api/orders/${order.id}/ready`).expect(200);
    await admin.patch(`/api/orders/${order.id}/assign`).send({ agentId: raviId }).expect(400);
  });
});

describe('restaurants', () => {
  it('lists every restaurant with owner, dishes and orders', async () => {
    const page = (await (await adminAgent()).get('/api/admin/restaurants?q=Dum').expect(200)).body;
    expect(page.items[0]).toMatchObject({ name: 'Dum Darbar', ownerName: 'Vikram Vendor', listed: true, acceptingOrders: true, dishes: 7, orders: 0 });
  });

  it('hiding removes it from the site and from ordering, but its owner still sees it', async () => {
    const admin = await adminAgent();
    const dumDarbar = db.sql.prepare("SELECT id FROM restaurants WHERE slug = 'dum-darbar'").get() as { id: string };
    await admin.patch(`/api/admin/restaurants/${dumDarbar.id}`).send({ listed: false }).expect(204);

    const list = (await request(app).get('/api/catalog/restaurants?limit=24').expect(200)).body;
    expect(list.items.some((r: { slug: string }) => r.slug === 'dum-darbar')).toBe(false);
    await request(app).get('/api/catalog/restaurants/dum-darbar').expect(404);
    expect((await request(app).get('/api/catalog/dishes?q=Mutton').expect(200)).body).toEqual([]);
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    await customer.put('/api/cart/items').send({ menuItemId: dishId(db, 'Mutton Biryani'), quantity: 1 }).expect(404);

    const owner = await loginAs('vendor@shramii.test', 'Vendor@123');
    expect((await owner.get('/api/vendor/me').expect(200)).body.restaurant).toMatchObject({ slug: 'dum-darbar', listed: false, isOpen: false });

    await admin.patch(`/api/admin/restaurants/${dumDarbar.id}`).send({ listed: true }).expect(204);
    await request(app).get('/api/catalog/restaurants/dum-darbar').expect(200);
  });

  it('pausing orders closes it without hiding it', async () => {
    const admin = await adminAgent();
    const dumDarbar = db.sql.prepare("SELECT id FROM restaurants WHERE slug = 'dum-darbar'").get() as { id: string };
    await admin.patch(`/api/admin/restaurants/${dumDarbar.id}`).send({ acceptingOrders: false }).expect(204);
    expect((await request(app).get('/api/catalog/restaurants/dum-darbar').expect(200)).body.isOpen).toBe(false);
    await admin.patch(`/api/admin/restaurants/${dumDarbar.id}`).send({}).expect(400);
  });
});

describe('cancelling', () => {
  it('an admin can cancel an order mid-kitchen and it is refunded', async () => {
    const { customer, order } = await orderAt('PREPARING');
    const res = (await (await adminAgent()).patch(`/api/orders/${order.id}/cancel`).send({ reason: 'Restaurant power cut' }).expect(200)).body;
    expect(res).toMatchObject({ status: 'CANCELLED', cancelReason: 'Restaurant power cut', refunded: true });
    expect((await customer.get(`/api/orders/${order.id}`)).body.status).toBe('CANCELLED');
  });

  it('a restaurant can reject only new orders', async () => {
    const { order } = await orderAt('PREPARING');
    const vendor = await loginAs('vendor@shramii.test', 'Vendor@123');
    const res = await vendor.patch(`/api/orders/${order.id}/reject`).send({ reason: 'Too busy' }).expect(409);
    expect(res.body.message).toMatch(/Only new orders/);
  });

  it('nobody but an admin can use cancel', async () => {
    const { customer, order } = await orderAt('PAID');
    await customer.patch(`/api/orders/${order.id}/cancel`).send({ reason: 'Changed my mind' }).expect(403);
  });
});
