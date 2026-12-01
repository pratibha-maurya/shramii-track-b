import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { AddressService } from './addresses/addressService.js';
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
    if (db.findUserByEmail(seed.email)) continue;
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

/** Gives the demo customer one saved address (if they have none), so a demo can go straight to checkout. */
export function seedDemoAddress(db: Database): void {
  const customer = db.findUserByEmail('customer@shramii.test');
  if (!customer) return;
  const addresses = new AddressService(db);
  if (addresses.list(customer.id).length > 0) return;
  addresses.create(customer.id, {
    label: 'Home',
    line1: 'Flat 4B, Sunrise Apartments, Boring Road',
    landmark: 'Near Patna Women’s College',
    location: { lat: 25.6118, lng: 85.1205 },
  });
}
