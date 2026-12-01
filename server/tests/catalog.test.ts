import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { FOOD_CATEGORIES } from '../src/catalog/categories.js';
import { CatalogRepository, type RestaurantQuery } from '../src/catalog/catalogRepository.js';
import { localTime } from '../src/catalog/openingHours.js';
import { seedCatalog, SEED_RESTAURANTS } from '../src/catalog/seedCatalog.js';
import { Database } from '../src/db.js';
import { OrderService } from '../src/orders/orderService.js';
import { MockPaymentProvider } from '../src/payments/paymentProvider.js';
import { LUNCHTIME } from './helpers.js';

let db: Database;
let catalog: CatalogRepository;

beforeEach(() => {
  db = new Database(':memory:');
  seedCatalog(db);
  catalog = new CatalogRepository(db);
});

/** List with sensible defaults; `now` is fixed so "open now" is predictable. */
const list = (q: Partial<RestaurantQuery> = {}) =>
  catalog.listRestaurants({ sort: 'relevance', limit: 50, offset: 0, now: '13:00', ...q });
const slugs = (q: Partial<RestaurantQuery> = {}) => list(q).items.map((r) => r.slug);

describe('restaurant filters (SQL)', () => {
  it('returns every seeded restaurant with no filters', () => {
    expect(list().total).toBe(SEED_RESTAURANTS.length);
  });

  it('veg only returns pure-veg restaurants only', () => {
    expect(list({ vegOnly: true }).items.every((r) => r.pureVeg)).toBe(true);
    expect(slugs({ vegOnly: true })).toContain('annapurna-thali-house');
  });

  it('filters by food category through the menu', () => {
    expect(slugs({ category: 'momos' })).toEqual(['wok-and-roll']);
  });

  it('filters by minimum rating and delivery time', () => {
    expect(list({ minRating: 4.5 }).items.every((r) => r.rating >= 4.5)).toBe(true);
    expect(slugs({ maxDeliveryMinutes: 20 })).toEqual(['dakshin-express']);
  });

  it('search matches a dish on the menu, not just the restaurant name', () => {
    expect(slugs({ q: 'dosa' })).toEqual(['dakshin-express']);
  });

  it('treats % in search text literally', () => {
    expect(list({ q: '%' }).total).toBe(0);
  });

  it('pages the results and still reports the full total', () => {
    const page2 = list({ limit: 4, offset: 4 });
    expect(page2.items).toHaveLength(4);
    expect(page2.total).toBe(SEED_RESTAURANTS.length);
  });

  it('sorts by delivery time, open restaurants first', () => {
    const open = list({ sort: 'delivery_time', openNow: true }).items.map((r) => r.deliveryMinutes);
    expect(open).toEqual([...open].sort((a, b) => a - b));
  });
});

describe('opening hours', () => {
  it('knows a late-night kitchen is closed at lunch and open after midnight', () => {
    expect(slugs({ openNow: true, now: '13:00' })).not.toContain('night-owl-kitchen');
    expect(slugs({ openNow: true, now: '01:30' })).toContain('night-owl-kitchen');
    expect(slugs({ openNow: true, now: '03:00' })).not.toContain('night-owl-kitchen'); // closes at 03:00
  });

  it('puts closed restaurants after open ones', () => {
    const items = list({ now: '13:00' }).items;
    const firstClosed = items.findIndex((r) => !r.isOpen);
    expect(items.slice(firstClosed).every((r) => !r.isOpen)).toBe(true);
  });

  it('converts the server clock to local time in the configured zone', () => {
    expect(localTime(new Date('2026-12-01T20:00:00Z'), 'Asia/Kolkata')).toBe('01:30'); // UTC+5:30
  });
});

describe('catalogue API (public, no login)', () => {
  const app = () => createApp({ db, orders: new OrderService(db), payments: new MockPaymentProvider(), clock: LUNCHTIME });

  it('lists restaurants without a login', async () => {
    const res = await request(app()).get('/api/catalog/restaurants?veg=true&limit=3').expect(200);
    expect(res.body.items.length).toBeLessThanOrEqual(3);
    expect(res.body.items.every((r: { pureVeg: boolean }) => r.pureVeg)).toBe(true);
  });

  it('rejects an unknown category with 400', async () => {
    await request(app()).get('/api/catalog/restaurants?category=sushi').expect(400);
  });

  it('returns a restaurant with its full menu in one response', async () => {
    const res = await request(app()).get('/api/catalog/restaurants/dum-darbar').expect(200);
    expect(res.body.name).toBe('Dum Darbar');
    expect(res.body.menu.length).toBeGreaterThan(3);
    expect(res.body.menu[0]).toMatchObject({ price: 29900, isVeg: false });
  });

  it('404s an unknown restaurant', async () => {
    await request(app()).get('/api/catalog/restaurants/nope').expect(404);
  });

  it('searches dishes, needing at least 2 characters', async () => {
    await request(app()).get('/api/catalog/dishes?q=m').expect(400);
    const res = await request(app()).get('/api/catalog/dishes?q=momos').expect(200);
    expect(res.body.map((d: { restaurantSlug: string }) => d.restaurantSlug)).toEqual(['wok-and-roll', 'wok-and-roll']);
  });

  it('lists only categories that have dishes', async () => {
    const res = await request(app()).get('/api/catalog/categories').expect(200);
    expect(res.body.map((c: { slug: string }) => c.slug)).toContain('biryani');
  });
});

describe('bundled photos', () => {
  it('every photo used by the demo data exists in client/public', () => {
    const publicDir = path.resolve(__dirname, '../../client/public');
    const paths = [
      ...FOOD_CATEGORIES.map((c) => c.image),
      ...SEED_RESTAURANTS.flatMap((r) => [r.image, ...r.menu.flatMap((d) => (d.image ? [d.image] : []))]),
    ];
    const missing = paths.filter((p) => !fs.existsSync(path.join(publicDir, p)));
    expect(missing).toEqual([]);
  });
});
