import fs from 'node:fs';
import path from 'node:path';
import type { Order, Payment, User } from './types.js';

interface DbShape {
  users: User[];
  orders: Order[];
  payments: Payment[];
}

/**
 * A tiny JSON-file store. The whole dataset lives in memory and is written
 * back to disk after every change. Good enough for a mock backend; a real
 * service would use PostgreSQL.
 *
 * Pass ":memory:" as the file to skip disk entirely (used by tests).
 */
export class Database {
  private data: DbShape = { users: [], orders: [], payments: [] };

  constructor(private readonly file: string) {
    this.load();
  }

  get users(): readonly User[] {
    return this.data.users;
  }

  get orders(): readonly Order[] {
    return this.data.orders;
  }

  get payments(): readonly Payment[] {
    return this.data.payments;
  }

  insertUser(user: User): User {
    this.data.users.push(user);
    this.save();
    return user;
  }

  insertOrder(order: Order): Order {
    this.data.orders.push(order);
    this.save();
    return order;
  }

  updateOrder(id: string, changes: Partial<Order>): Order | undefined {
    const order = this.data.orders.find((o) => o.id === id);
    if (!order) return undefined;
    Object.assign(order, changes, { updatedAt: new Date().toISOString() });
    this.save();
    return order;
  }

  insertPayment(payment: Payment): Payment {
    this.data.payments.push(payment);
    this.save();
    return payment;
  }

  updatePayment(id: string, changes: Partial<Payment>): Payment | undefined {
    const payment = this.data.payments.find((p) => p.id === id);
    if (!payment) return undefined;
    Object.assign(payment, changes);
    this.save();
    return payment;
  }

  private load(): void {
    if (this.file === ':memory:' || !fs.existsSync(this.file)) return;
    this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')) as DbShape;
  }

  private save(): void {
    if (this.file === ':memory:') return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    // Write to a temp file then rename, so a crash never leaves half a file.
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }
}
