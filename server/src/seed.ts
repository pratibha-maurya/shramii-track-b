import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { Database } from './db.js';
import type { Role } from './types.js';

/** Demo accounts, one per role. Documented in the README as test logins. */
export const SEED_USERS: { name: string; email: string; password: string; role: Role }[] = [
  { name: 'Asha Admin', email: 'admin@shramii.test', password: 'Admin@123', role: 'ADMIN' },
  { name: 'Ravi Agent', email: 'agent@shramii.test', password: 'Agent@123', role: 'AGENT' },
  { name: 'Meena Agent', email: 'agent2@shramii.test', password: 'Agent@123', role: 'AGENT' },
  { name: 'Karan Customer', email: 'customer@shramii.test', password: 'Customer@123', role: 'CUSTOMER' },
];

/** Adds the demo users if they are missing. Safe to call on every start. */
export async function seedUsers(db: Database): Promise<void> {
  for (const seed of SEED_USERS) {
    if (db.users.some((u) => u.email === seed.email)) continue;
    db.insertUser({
      id: randomUUID(),
      name: seed.name,
      email: seed.email,
      role: seed.role,
      passwordHash: await bcrypt.hash(seed.password, 10),
      createdAt: new Date().toISOString(),
    });
  }
}
