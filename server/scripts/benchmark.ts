/**
 * Repeatable measurements for OPTIMIZATION.md:  npm --prefix server run bench
 *
 * Builds a throwaway in-memory database with 50 000 orders from 500 customers, then measures
 *   1. one customer's order page, with and without the idx_orders_customer index;
 *   2. one page of orders with restaurant names: one JOIN query vs one extra query per order (N+1).
 * Nothing touches the real database.
 */
import { randomUUID } from 'node:crypto';
import { seedCatalog } from '../src/catalog/seedCatalog.js';
import { Database } from '../src/db.js';

const ORDERS = 50_000;
const CUSTOMERS = 500;
const RUNS = 300;

/** Median time in milliseconds of `fn` over RUNS runs. */
function median(fn: () => void): number {
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return Number(times[Math.floor(RUNS / 2)].toFixed(3));
}

const db = new Database(':memory:');
seedCatalog(db);
const restaurantIds = (db.sql.prepare('SELECT id FROM restaurants').all() as { id: string }[]).map((r) => r.id);
const customerIds = Array.from({ length: CUSTOMERS }, (_, i) => {
  const id = randomUUID();
  db.sql.prepare("INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'x', 'CUSTOMER', ?)").run(id, `C${i}`, `c${i}@x.test`, new Date().toISOString());
  return id;
});
const insert = db.sql.prepare(
  `INSERT INTO orders (id, customer_id, item, address, amount, status, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, created_at, updated_at, restaurant_id)
   VALUES (?, ?, '1 × Dish', 'Patna', 10000, 'DELIVERED', 25.6, 85.1, 25.6, 85.1, ?, ?, ?)`,
);
db.transaction(() => {
  for (let i = 0; i < ORDERS; i++) {
    const at = new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString();
    insert.run(randomUUID(), customerIds[i % CUSTOMERS], at, at, restaurantIds[i % restaurantIds.length]);
  }
});

const customer = customerIds[42];
const page = { customerId: customer, limit: 10, offset: 0 };
const plan = () =>
  (db.sql.prepare('EXPLAIN QUERY PLAN SELECT * FROM orders o WHERE o.customer_id = ? ORDER BY o.created_at DESC LIMIT 10').all(customer) as { detail: string }[])
    .map((r) => r.detail)
    .join(' / ');

// 1. Index on orders(customer_id, created_at)
const withIndex = { ms: median(() => db.listOrders(page)), plan: plan() };
db.sql.exec('DROP INDEX idx_orders_customer');
const withoutIndex = { ms: median(() => db.listOrders(page)), plan: plan() };
db.sql.exec('CREATE INDEX idx_orders_customer ON orders (customer_id, created_at)');

// 2. Restaurant names for one page: one JOIN query (what the app does, see ORDER_SELECT in db.ts)
//    vs the N+1 way: one query for the orders, then one more query per order for its restaurant name.
const joinSql = db.sql.prepare(
  'SELECT o.*, r.name AS restaurant_name FROM orders o LEFT JOIN restaurants r ON r.id = o.restaurant_id WHERE o.customer_id = ? ORDER BY o.created_at DESC LIMIT 10',
);
const ordersOnly = db.sql.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 10');
const nameOf = db.sql.prepare('SELECT name FROM restaurants WHERE id = ?');
const joined = median(() => joinSql.all(customer));
let nPlusOneQueries = 0;
const nPlusOne = median(() => {
  const rows = ordersOnly.all(customer) as { restaurant_id: string }[];
  for (const row of rows) nameOf.get(row.restaurant_id);
  nPlusOneQueries = 1 + rows.length;
});

console.log(`Database: ${ORDERS} orders, ${CUSTOMERS} customers. Median of ${RUNS} runs.\n`);
console.log('1. One customer\'s order page (10 rows + total count)');
console.log(`   with index:    ${withIndex.ms} ms   plan: ${withIndex.plan}`);
console.log(`   without index: ${withoutIndex.ms} ms   plan: ${withoutIndex.plan}\n`);
console.log('2. One page of orders with restaurant names');
console.log(`   JOIN:  1 query,    ${joined} ms`);
console.log(`   N+1:   ${nPlusOneQueries} queries, ${nPlusOne} ms`);
