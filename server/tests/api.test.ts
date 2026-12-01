import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Database } from '../src/db.js';
import { OrderService } from '../src/orders/orderService.js';
import { MockPaymentProvider } from '../src/payments/paymentProvider.js';
import { seedUsers } from '../src/seed.js';

let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  const db = new Database(':memory:');
  await seedUsers(db);
  app = createApp({ db, orders: new OrderService(db), payments: new MockPaymentProvider() });
});

/** Logs in and returns an agent that keeps the auth cookie, like a browser would. */
async function loginAs(email: string, password: string) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}

describe('auth', () => {
  it('sets an httpOnly cookie on login and never returns the password hash', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'customer@shramii.test', password: 'Customer@123' })
      .expect(200);
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly/);
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a wrong password with 401', async () => {
    await request(app).post('/api/auth/login').send({ email: 'customer@shramii.test', password: 'nope' }).expect(401);
  });

  it('does not let anyone sign up as ADMIN', async () => {
    await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Eve', email: 'eve@x.com', password: 'Password1', role: 'ADMIN' })
      .expect(400);
  });
});

describe('orders', () => {
  it('returns 403 when a customer calls an admin API', async () => {
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    await customer.get('/api/users/agents').expect(403);
  });

  it('moves an order CREATED -> PAID -> ASSIGNED -> DELIVERED', async () => {
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    const admin = await loginAs('admin@shramii.test', 'Admin@123');
    const agent = await loginAs('agent@shramii.test', 'Agent@123');

    const order = (await customer.post('/api/orders').send({ item: 'Groceries', address: '12 MG Road, Mumbai', amountRupees: 250 }).expect(201)).body;
    expect(order.status).toBe('CREATED');

    const { sessionId } = (await customer.post('/api/payments/checkout').send({ orderId: order.id }).expect(200)).body;
    const paid = await customer.post('/api/payments/confirm').send({ orderId: order.id, sessionId }).expect(200);
    expect(paid.body.order.status).toBe('PAID');

    const agents: { id: string; email: string }[] = (await admin.get('/api/users/agents').expect(200)).body;
    const agentUser = agents.find((a) => a.email === 'agent@shramii.test');
    if (!agentUser) throw new Error('seed agent missing');
    const assigned = await admin.patch(`/api/orders/${order.id}/assign`).send({ agentId: agentUser.id }).expect(200);
    expect(assigned.body.status).toBe('ASSIGNED');

    const delivered = await agent.patch(`/api/orders/${order.id}/deliver`).expect(200);
    expect(delivered.body.status).toBe('DELIVERED');
  });

  it('rejects a payment session the server never created', async () => {
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    const order = (await customer.post('/api/orders').send({ item: 'Shoes', address: '4 Linking Rd, Mumbai', amountRupees: 999 })).body;
    await customer.post('/api/payments/confirm').send({ orderId: order.id, sessionId: 'fake_session' }).expect(400);
  });

  it('hides one customer\'s order from another customer', async () => {
    const customer = await loginAs('customer@shramii.test', 'Customer@123');
    const order = (await customer.post('/api/orders').send({ item: 'Books', address: '9 Hill Rd, Mumbai', amountRupees: 300 })).body;

    const other = request.agent(app);
    await other.post('/api/auth/signup').send({ name: 'Other', email: 'other@x.com', password: 'Password1' }).expect(201);
    await other.get(`/api/orders/${order.id}`).expect(404);
    const list = await other.get('/api/orders').expect(200);
    expect(list.body.total).toBe(0);
  });
});

describe('error responses', () => {
  it('answers broken JSON with 400, not 500', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":').expect(400);
    expect(res.body.message).toBe('Invalid JSON in request body');
  });

  it('answers a body over the 10 kB limit with 413', async () => {
    await request(app).post('/api/auth/login').send({ email: 'a'.repeat(11_000), password: 'x' }).expect(413);
  });

  it('answers an unknown API path with JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist').expect(404);
    expect(res.body.message).toBe('Not found');
  });
});

describe('who am I', () => {
  it('answers 200 with user null when logged out, so page loads log no 401', async () => {
    const res = await request(app).get('/api/auth/me').expect(200);
    expect(res.body.user).toBeNull();
  });

  it('returns the logged-in user', async () => {
    const agent = await loginAs('admin@shramii.test', 'Admin@123');
    const res = await agent.get('/api/auth/me').expect(200);
    expect(res.body.user).toMatchObject({ email: 'admin@shramii.test', role: 'ADMIN' });
  });
});
