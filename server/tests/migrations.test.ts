import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { Database } from '../src/db.js';
import { MIGRATIONS } from '../src/db/migrations.js';

describe('migrations', () => {
  // Fresh test databases are empty when they migrate, which hides problems that only show with real rows
  // (a table rebuild failed this way once). So: build a version-3 database that already has data, then upgrade it.
  it('upgrades a database that already has users, orders and payments, keeping every row', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'shramii-mig-')), 'old.db');
    const old = new DatabaseSync(file);
    MIGRATIONS.slice(0, 3).forEach((m) => old.exec(m));
    old.exec(`
      INSERT INTO users VALUES ('u1', 'Old Customer', 'old@x.com', 'hash', 'CUSTOMER', '2026-01-01');
      INSERT INTO orders (id, customer_id, item, address, amount, status, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, created_at, updated_at)
        VALUES ('o1', 'u1', 'Tea', 'Patna', 1000, 'PAID', 25.6, 85.1, 25.6, 85.1, '2026-01-01', '2026-01-01');
      INSERT INTO payments VALUES ('p1', 'o1', 'mock', 's1', 1000, 'SUCCEEDED', '2026-01-01');
      PRAGMA user_version = 3;
    `);
    old.close();

    const db = new Database(file);

    expect((db.sql.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(MIGRATIONS.length);
    expect(db.findUserByEmail('old@x.com')).toMatchObject({ role: 'CUSTOMER', status: 'ACTIVE' }); // new column filled in
    expect(db.findOrder('o1')?.customerId).toBe('u1');
    expect(db.findRefundablePayment('o1')?.id).toBe('p1');
    expect(db.sql.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    expect((db.sql.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number }).foreign_keys).toBe(1); // back on
    db.sql.close();
  });
});
