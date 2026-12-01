import { describe, expect, it } from 'vitest';
import { Database } from '../src/db.js';
import { cityCentreFor, DEFAULT_CITY_CENTRE } from '../src/orders/cityLocator.js';
import { OrderService } from '../src/orders/orderService.js';
import type { PublicUser } from '../src/types.js';

const PATNA = { lat: 25.5941, lng: 85.1376 };

describe('cityCentreFor', () => {
  it('finds the city in the address, ignoring case', () => {
    expect(cityCentreFor('12 MG Road, PATNA, Bihar')).toEqual(PATNA);
  });

  it('understands old city names', () => {
    expect(cityCentreFor('Koramangala, Bangalore')).toEqual(cityCentreFor('Koramangala, Bengaluru'));
  });

  it('matches whole words only and falls back to the default hub', () => {
    expect(cityCentreFor('Gayatri Nagar, Unknown Town')).toEqual(DEFAULT_CITY_CENTRE); // "gaya" inside "Gayatri"
  });
});

describe('OrderService.create', () => {
  it('starts the simulated route in the city of the delivery address', () => {
    const db = new Database(':memory:');
    const customer: PublicUser = { id: 'c1', name: 'C', email: 'c@x.test', role: 'CUSTOMER' };
    db.insertUser({ ...customer, passwordHash: 'x', createdAt: new Date().toISOString() }); // orders must belong to a real user
    const service = new OrderService(db);

    const order = service.create(customer, { item: 'Parcel', address: '12 MG Road, Patna', amountRupees: 100 });

    expect(order.pickup).toEqual(PATNA);
    // Drop-off is within about 3 km of the pickup, so it is still in Patna.
    expect(Math.abs(order.dropoff.lat - PATNA.lat)).toBeLessThan(0.031);
    expect(Math.abs(order.dropoff.lng - PATNA.lng)).toBeLessThan(0.031);
  });
});
