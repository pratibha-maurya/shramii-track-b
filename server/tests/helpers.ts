import { randomUUID } from 'node:crypto';
import type request from 'supertest';
import { createApp } from '../src/app.js';
import { seedCatalog } from '../src/catalog/seedCatalog.js';
import { Database } from '../src/db.js';
import { OrderService } from '../src/orders/orderService.js';
import { MockPaymentProvider } from '../src/payments/paymentProvider.js';
import { seedRestaurantOwner, seedUsers } from '../src/seed.js';
import type { Order } from '../src/types.js';

/** A logged-in supertest agent (keeps the auth cookie between requests, like a browser). */
type TestAgent = ReturnType<typeof request.agent>;

/** 07:30 UTC = 13:00 in India: lunchtime, when every demo restaurant except the late-night one is open. */
export const LUNCHTIME = () => new Date('2026-12-01T07:30:00Z');

/** A fresh in-memory database with the demo users and restaurants, and an app on a fixed clock. */
export async function setupApp() {
  const db = new Database(':memory:');
  await seedUsers(db);
  seedCatalog(db);
  seedRestaurantOwner(db);
  const orders = new OrderService(db);
  const app = createApp({ db, orders, payments: new MockPaymentProvider(), clock: LUNCHTIME });
  return { db, orders, app };
}

/** Id of a dish by name (demo data ids are random UUIDs). */
export function dishId(db: Database, name: string): string {
  const row = db.sql.prepare('SELECT id FROM menu_items WHERE name = ?').get(name) as { id: string } | undefined;
  if (!row) throw new Error(`No dish called ${name}`);
  return row.id;
}

/** A point on Fraser Road, Patna: about 1 km from Dum Darbar. */
export const NEAR_DUM_DARBAR = { lat: 25.6105, lng: 85.1335 };

/** Saves an address for the logged-in customer and returns its id. */
export async function addAddress(customer: TestAgent, location = NEAR_DUM_DARBAR): Promise<string> {
  const res = await customer.post('/api/addresses').send({ label: 'Home', line1: '12 Fraser Road', location }).expect(201);
  return res.body.id as string;
}

/** The real customer flow: put a dish in the cart, save an address, check out. Returns the CREATED order. */
export async function placeFoodOrder(db: Database, customer: TestAgent, dish = 'Chicken Dum Biryani', quantity = 2): Promise<Order> {
  await customer.put('/api/cart/items').send({ menuItemId: dishId(db, dish), quantity }).expect(200);
  const addressId = await addAddress(customer);
  const res = await customer.post('/api/orders').send({ addressId }).expect(201);
  return res.body as Order;
}

/** Inserts an order directly (for socket tests that don't need the HTTP checkout). */
export function insertOrder(db: Database, customerId: string): Order {
  const now = new Date().toISOString();
  return db.insertOrder({
    id: randomUUID(), customerId, agentId: null, item: '1 × Test dish', address: 'Home: Patna', amount: 10000, status: 'CREATED',
    pickup: { lat: 25.61, lng: 85.14 }, dropoff: { lat: 25.6, lng: 85.13 }, createdAt: now, updatedAt: now,
    restaurantId: null, restaurantName: null, subtotal: null, deliveryFee: null, cancelReason: null,
  });
}
