import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { MIGRATIONS } from './db/migrations.js';
import type { Order, OrderStatus, Payment, PaymentStatus, Role, User } from './types.js';

/** Row shapes exactly as SQLite returns them (snake_case columns). */
interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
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
});

const toPayment = (r: PaymentRow): Payment => ({
  id: r.id,
  orderId: r.order_id,
  provider: r.provider,
  sessionId: r.session_id,
  amount: r.amount,
  status: r.status,
  createdAt: r.created_at,
});

/** Filters for the order list. Exactly one of customerId / agentId is set for those roles; admins pass neither. */
export interface OrderQuery {
  customerId?: string;
  agentId?: string;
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
    this.sql.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    this.migrate();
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

  private migrate(): void {
    const { user_version: applied } = this.sql.prepare('PRAGMA user_version').get() as { user_version: number };
    MIGRATIONS.slice(applied).forEach((migration, i) => {
      this.transaction(() => {
        this.sql.exec(migration);
        this.sql.exec(`PRAGMA user_version = ${applied + i + 1}`);
      });
    });
  }

  // ---- users -------------------------------------------------------------

  insertUser(user: User): User {
    this.sql
      .prepare('INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(user.id, user.name, user.email, user.passwordHash, user.role, user.createdAt);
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

  listUsersByRole(role: Role): User[] {
    const rows = this.sql.prepare('SELECT * FROM users WHERE role = ? ORDER BY name').all(role) as unknown as UserRow[];
    return rows.map(toUser);
  }

  // ---- orders ------------------------------------------------------------

  insertOrder(order: Order): Order {
    this.sql
      .prepare(
        `INSERT INTO orders (id, customer_id, agent_id, item, address, amount, status,
           pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        order.id, order.customerId, order.agentId, order.item, order.address, order.amount, order.status,
        order.pickup.lat, order.pickup.lng, order.dropoff.lat, order.dropoff.lng, order.createdAt, order.updatedAt,
      );
    return order;
  }

  findOrder(id: string): Order | undefined {
    const row = this.sql.prepare('SELECT * FROM orders WHERE id = ?').get(id) as OrderRow | undefined;
    return row && toOrder(row);
  }

  /** Changes the status (and optionally the agent) and stamps updated_at. */
  updateOrder(id: string, changes: { status: OrderStatus; agentId?: string }): Order | undefined {
    this.sql
      .prepare('UPDATE orders SET status = ?, agent_id = COALESCE(?, agent_id), updated_at = ? WHERE id = ?')
      .run(changes.status, changes.agentId ?? null, new Date().toISOString(), id);
    return this.findOrder(id);
  }

  /** One page of orders plus the total count, filtered in SQL (never loads every row). */
  listOrders(query: OrderQuery): { items: Order[]; total: number } {
    const where: string[] = [];
    const params: SQLInputValue[] = [];
    if (query.customerId) { where.push('customer_id = ?'); params.push(query.customerId); }
    if (query.agentId) { where.push('agent_id = ?'); params.push(query.agentId); }
    if (query.status) { where.push('status = ?'); params.push(query.status); }
    if (query.q) {
      where.push("(item LIKE ? ESCAPE '\\' OR address LIKE ? ESCAPE '\\')");
      params.push(likePattern(query.q), likePattern(query.q));
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { total } = this.sql.prepare(`SELECT COUNT(*) AS total FROM orders ${whereSql}`).get(...params) as { total: number };
    const rows = this.sql
      .prepare(`SELECT * FROM orders ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, query.limit, query.offset) as unknown as OrderRow[];
    return { items: rows.map(toOrder), total };
  }

  listOrdersByStatus(status: OrderStatus): Order[] {
    const rows = this.sql.prepare('SELECT * FROM orders WHERE status = ?').all(status) as unknown as OrderRow[];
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
}
