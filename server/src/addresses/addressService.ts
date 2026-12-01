import { randomUUID } from 'node:crypto';
import type { Database } from '../db.js';
import { distanceKm, SERVICE_AREA } from '../geo.js';
import { HttpError } from '../http/errors.js';
import type { Address, LatLng } from '../types.js';

const MAX_ADDRESSES = 10;

interface AddressRow {
  id: string;
  label: string;
  line1: string;
  landmark: string | null;
  city: string;
  lat: number;
  lng: number;
}

const toAddress = (r: AddressRow): Address => ({
  id: r.id,
  label: r.label,
  line1: r.line1,
  landmark: r.landmark,
  city: r.city,
  location: { lat: r.lat, lng: r.lng },
});

export interface NewAddress {
  label: string;
  line1: string;
  landmark?: string;
  location: LatLng;
}

/** A customer's saved delivery addresses. Every query is scoped to the owner's user id. */
export class AddressService {
  constructor(private readonly db: Database) {}

  list(userId: string): Address[] {
    const rows = this.db.sql
      .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as unknown as AddressRow[];
    return rows.map(toAddress);
  }

  /** 404 for someone else's address too, so ids can't be probed. */
  get(userId: string, id: string): Address {
    const row = this.db.sql.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(id, userId) as AddressRow | undefined;
    if (!row) throw new HttpError(404, 'Address not found');
    return toAddress(row);
  }

  create(userId: string, input: NewAddress): Address {
    if (distanceKm(input.location, SERVICE_AREA.centre) > SERVICE_AREA.radiusKm) {
      throw new HttpError(400, `We deliver only in and around ${SERVICE_AREA.name} for now. Move the pin inside the city.`);
    }
    const { count } = this.db.sql.prepare('SELECT COUNT(*) AS count FROM addresses WHERE user_id = ?').get(userId) as { count: number };
    if (count >= MAX_ADDRESSES) throw new HttpError(400, `You can save up to ${MAX_ADDRESSES} addresses. Delete one first.`);

    const id = randomUUID();
    this.db.sql
      .prepare('INSERT INTO addresses (id, user_id, label, line1, landmark, city, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, userId, input.label, input.line1, input.landmark ?? null, SERVICE_AREA.name, input.location.lat, input.location.lng, new Date().toISOString());
    return this.get(userId, id);
  }

  delete(userId: string, id: string): void {
    const { changes } = this.db.sql.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(id, userId);
    if (changes === 0) throw new HttpError(404, 'Address not found');
  }
}

/** One line for order lists and the agent, e.g. "12 MG Road, near City Mall, Patna". */
export const formatAddress = (a: Address) => [a.line1, a.landmark, a.city].filter(Boolean).join(', ');
