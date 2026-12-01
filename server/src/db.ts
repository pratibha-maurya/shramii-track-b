import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { MIGRATIONS } from './db/migrations.js';
import type { Order, OrderItem, OrderStatus, Payment, PaymentStatus, Role, User, UserStatus } from './types.js';

/** Row shapes exactly as SQLite returns them (snake_case columns). */
interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  status: UserStatus;
  created_at: string;
}

interface OrderRow {
  id: string;
  customer_id: string;
  agent_id: string | null;
  item: string;
  address: string;
  amount: number;
  status: OrderStatus;
  pickup_lat: number;
  pickup_lng: number;
  dropoff_lat: number;
  dropoff_lng: number;
  created_at: string;
  updated_at: string;
  restaurant_id: string | null;
  restaurant_name: string | null;
  subtotal: number | null;
  delivery_fee: number | null;
  cancel_reason: string | null;
}

interface OrderItemRow {
  menu_item_id: string | null;
  name: string;
  price: number;
  quantity: number;
  is_veg: number;
}

interface PaymentRow {
  id: string;
  order_id: string;
  provider: Payment['provider'];
  session_id: string;
  amount: number;
  status: PaymentStatus;
  created_at: string;
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  passwordHash: r.password_hash,
  role: r.role,
  status: r.status,
  createdAt: r.created_at,
});

const toOrder = (r: OrderRow): Order => ({
  id: r.id,
  customerId: r.customer_id,
  agentId: r.agent_id,
  item: r.item,
  address: r.address,
  amount: r.amount,
  status: r.status,
  pickup: { lat: r.pickup_lat, lng: r.pickup_lng },
  dropoff: { lat: r.dropoff_lat, lng: r.dropoff_lng },
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  restaurantId: r.restaurant_id,
  restaurantName: r.restaurant_name,
  subtotal: r.subtotal,
  deliveryFee: r.delivery_fee,
  cancelReason: r.cancel_reason,
});

const toOrderItem = (r: OrderItemRow): OrderItem => ({
  menuItemId: r.menu_item_id,
  name: r.name,
  price: r.price,
  quantity: r.quantity,
  isVeg: r.is_veg === 1,
});

/** Orders are always read with their restaurant's name, in the same query (no extra query per order). */
const ORDER_SELECT = 'SELECT o.*, r.name AS restaurant_name FROM orders o LEFT JOIN restaurants r ON r.id = o.restaurant_id';

const toPayment = (r: PaymentRow): Payment => ({
  id: r.id,
  orderId: r.order_id,
  provider: r.provider,
  sessionId: r.session_id,
  amount: r.amount,
  status: r.status,
  createdAt: r.created_at,
});

/** Filters for the order list. Customers, agents and restaurant owners get their own filter; admins pass none. */
export interface OrderQuery {
  customerId?: string;
  agentId?: string;
  restaurantId?: string;
  status?: OrderStatus;
  q?: string;
  limit: number;
  offset: number;
}

/** Escapes % and _ so user search text is matched literally inside LIKE. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * SQLite database (Node's built-in `node:sqlite`, no native add-on to install).
 * Pass ":memory:" for a throwaway database (used by the tests).
 */
export class Database {
  readonly sql: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
    this.sql = new DatabaseSync(file);
    // node:sqlite switches foreign-key checks ON by default; migrations must run with them OFF (see migrate()).
    this.sql.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;');
    this.migrate();
    this.sql.exec('PRAGMA foreign_keys = ON;');
  }

  /** Runs `fn` in one transaction: all of its writes are saved, or none are. */
  transaction<T>(fn: () => T): T {
    this.sql.exec('BEGIN');
    try {
      const result = fn();
      this.sql.exec('COMMIT');
      return result;
    } catch (err) {
      this.sql.exec('ROLLBACK');
      throw err;
    }
  }

  /**
   * Applies the migrations not yet run. Foreign-key checks are still OFF here (they are switched on
   * after), because rebuilding a table, SQLite's way to change a column rule, needs them off.
   * Afterwards foreign_key_check proves no row points at something that doesn't exist.
   */
  private migrate(): void {
    const { user_version: applied } = this.sql.prepare('PRAGMA user_version').get() as { user_version: number };
    MIGRATIONS.slice(applied).forEach((migration, i) => {
      this.transaction(() => {
        this.sql.exec(migration);
        this.sql.exec(`PRAGMA user_version = ${applied + i + 1}`);
      });
    });
    const broken = this.sql.prepare('PRAGMA foreign_key_check').all();
    if (broken.length > 0) throw new Error(`Migration left ${broken.length} broken foreign keys`);
  }

  // ---- users -------------------------------------------------------------

  insertUser(user: User): User {
    this.sql
      .prepare('INSERT INTO users (id, name, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(user.id, user.name, user.email, user.passwordHash, user.role, user.status, user.createdAt);
    return user;
  }

  findUserByEmail(email: string): User | undefined {
    const row = this.sql.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
    return row && toUser(row);
  }

  findUserById(id: string): User | undefined {
    const row = this.sql.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
    return row && toUser(row);
  }

  /** Users of one role, optionally only those with one status (e.g. vendors waiting for approval). */
  listUsersByRole(role: Role, status?: UserStatus): User[] {
    const rows = (
      status
        ? this.sql.prepare('SELECT * FROM users WHERE role = ? AND status = ? ORDER BY created_at').all(role, status)
        : this.sql.prepare('SELECT * FROM users WHERE role = ? ORDER BY name').all(role)
    ) as unknown as UserRow[];
    return rows.map(toUser);
  }

  updateUserStatus(id: string, status: UserStatus): void {
    this.sql.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
  }

  // ---- orders ------------------------------------------------------------

  insertOrder(order: Order): Order {
    this.sql
      .prepare(
        `INSERT INTO orders (id, customer_id, agent_id, item, address, amount, status, pickup_lat, pickup_lng,
           dropoff_lat, dropoff_lng, created_at, updated_at, restaurant_id, subtotal, delivery_fee)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        order.id, order.customerId, order.agentId, order.item, order.address, order.amount, order.status,
        order.pickup.lat, order.pickup.lng, order.dropoff.lat, order.dropoff.lng, order.createdAt, order.updatedAt,
        order.restaurantId, order.subtotal, order.deliveryFee,
      );
    return order;
  }

  insertOrderItems(orderId: string, items: OrderItem[]): void {
    const insert = this.sql.prepare(
      'INSERT INTO order_items (id, order_id, menu_item_id, name, price, quantity, is_veg) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    for (const item of items) {
      insert.run(randomUUID(), orderId, item.menuItemId, item.name, item.price, item.quantity, item.isVeg ? 1 : 0);
    }
  }

  listOrderItems(orderId: string): OrderItem[] {
    const rows = this.sql
      .prepare('SELECT menu_item_id, name, price, quantity, is_veg FROM order_items WHERE order_id = ? ORDER BY rowid')
      .all(orderId) as unknown as OrderItemRow[];
    return rows.map(toOrderItem);
  }

  findOrder(id: string): Order | undefined {
    const row = this.sql.prepare(`${ORDER_SELECT} WHERE o.id = ?`).get(id) as OrderRow | undefined;
    return row && toOrder(row);
  }

  /** Changes the status (and optionally the agent or the cancel reason) and stamps updated_at. */
  updateOrder(id: string, changes: { status: OrderStatus; agentId?: string; cancelReason?: string }): Order | undefined {
    this.sql
      .prepare(
        'UPDATE orders SET status = ?, agent_id = COALESCE(?, agent_id), cancel_reason = COALESCE(?, cancel_reason), updated_at = ? WHERE id = ?',
      )
      .run(changes.status, changes.agentId ?? null, changes.cancelReason ?? null, new Date().toISOString(), id);
    return this.findOrder(id);
  }

  /** Id of the restaurant this user owns, if any (one restaurant per owner). */
  restaurantIdOwnedBy(userId: string): string | undefined {
    const row = this.sql.prepare('SELECT id FROM restaurants WHERE owner_id = ?').get(userId) as { id: string } | undefined;
    return row?.id;
  }

  /** One page of orders plus the total count, filtered in SQL (never loads every row). */
  listOrders(query: OrderQuery): { items: Order[]; total: number } {
    const where: string[] = [];
    const params: SQLInputValue[] = [];
    if (query.customerId) { where.push('o.customer_id = ?'); params.push(query.customerId); }
    if (query.agentId) { where.push('o.agent_id = ?'); params.push(query.agentId); }
    if (query.restaurantId) { where.push('o.restaurant_id = ?'); params.push(query.restaurantId); }
    if (query.status) { where.push('o.status = ?'); params.push(query.status); }
    if (query.q) {
      where.push("(o.item LIKE ? ESCAPE '\\' OR o.address LIKE ? ESCAPE '\\')");
      params.push(likePattern(query.q), likePattern(query.q));
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { total } = this.sql.prepare(`SELECT COUNT(*) AS total FROM orders o ${whereSql}`).get(...params) as { total: number };
    const rows = this.sql
      .prepare(`${ORDER_SELECT} ${whereSql} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, query.limit, query.offset) as unknown as OrderRow[];
    return { items: rows.map(toOrder), total };
  }

  listOrdersByStatus(status: OrderStatus): Order[] {
    const rows = this.sql.prepare(`${ORDER_SELECT} WHERE o.status = ?`).all(status) as unknown as OrderRow[];
    return rows.map(toOrder);
  }

  // ---- payments ----------------------------------------------------------

  insertPayment(payment: Payment): Payment {
    this.sql
      .prepare('INSERT INTO payments (id, order_id, provider, session_id, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(payment.id, payment.orderId, payment.provider, payment.sessionId, payment.amount, payment.status, payment.createdAt);
    return payment;
  }

  findPayment(sessionId: string, orderId: string): Payment | undefined {
    const row = this.sql.prepare('SELECT * FROM payments WHERE session_id = ? AND order_id = ?').get(sessionId, orderId) as
      | PaymentRow
      | undefined;
    return row && toPayment(row);
  }

  updatePaymentStatus(id: string, status: PaymentStatus): void {
    this.sql.prepare('UPDATE payments SET status = ? WHERE id = ?').run(status, id);
  }

  /** The payment that actually paid for this order and has not been refunded yet. */
  findRefundablePayment(orderId: string): Payment | undefined {
    const row = this.sql
      .prepare("SELECT * FROM payments WHERE order_id = ? AND status = 'SUCCEEDED' AND refunded_at IS NULL")
      .get(orderId) as PaymentRow | undefined;
    return row && toPayment(row);
  }

  markPaymentRefunded(id: string): void {
    this.sql.prepare('UPDATE payments SET refunded_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  }
}
