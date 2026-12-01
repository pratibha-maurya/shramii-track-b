import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Database } from '../src/db.js';
import { OrderService } from '../src/orders/orderService.js';
import { MockPaymentProvider } from '../src/payments/paymentProvider.js';

let dir: string;
let app: ReturnType<typeof createApp>;

beforeAll(() => {
  // A fake client build: index.html plus one hashed asset.
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shramii-dist-'));
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  fs.writeFileSync(path.join(dir, 'assets', 'index-abc123.js'), 'console.info(1)');
  const db = new Database(':memory:');
  app = createApp({ db, orders: new OrderService(db), payments: new MockPaymentProvider(), staticDir: dir });
});

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('serving the built client in production', () => {
  it('sends the app shell for React Router pages, uncached', async () => {
    const res = await request(app).get('/admin/orders/123').expect(200);
    expect(res.text).toContain('<div id="root">');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('caches hashed assets for a year', async () => {
    const res = await request(app).get('/assets/index-abc123.js').expect(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('still answers unknown API paths with JSON 404, not the app shell', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.message).toBe('Not found');
  });

  it('allows map tiles and Google Fonts in the Content Security Policy', async () => {
    const res = await request(app).get('/customer').expect(200);
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain('https://*.tile.openstreetmap.org');
    expect(csp).toContain('https://fonts.gstatic.com');
  });
});
