import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import type { Database } from './db.js';
import { rejectBlockedAccounts } from './auth/middleware.js';
import { errorHandler, notFoundHandler } from './http/errors.js';
import { serveClient } from './http/staticClient.js';
import type { OrderService } from './orders/orderService.js';
import type { PaymentProvider } from './payments/paymentProvider.js';
import { authRoutes } from './routes/authRoutes.js';
import { orderRoutes } from './routes/orderRoutes.js';
import { paymentRoutes } from './routes/paymentRoutes.js';
import { userRoutes } from './routes/userRoutes.js';
import { catalogRoutes } from './routes/catalogRoutes.js';
import { CatalogRepository } from './catalog/catalogRepository.js';
import { AddressService } from './addresses/addressService.js';
import { CartService } from './cart/cartService.js';
import { systemClock, type Clock } from './clock.js';
import { CheckoutService } from './orders/checkoutService.js';
import { cartRoutes } from './routes/cartRoutes.js';
import { refundOrder } from './payments/refund.js';
import { vendorRoutes } from './routes/vendorRoutes.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { AdminService } from './admin/adminService.js';
import { VendorService } from './vendor/vendorService.js';

export interface AppDeps {
  db: Database;
  orders: OrderService;
  payments: PaymentProvider;
  /** Folder with the built React app. Empty in development, where Vite serves the page. */
  staticDir?: string;
  /** Source of "now" for opening hours. Tests pass a fixed clock. */
  clock?: Clock;
}

/** Builds the Express app without starting it, so tests can call it with supertest. */
export function createApp({ db, orders, payments, staticDir = config.staticDir, clock = systemClock }: AppDeps): Express {
  const app = express();
  const cart = new CartService(db, clock);
  const addresses = new AddressService(db);
  const checkout = new CheckoutService(db, cart, addresses);
  // Render (and most hosts) put a proxy in front of the app; trust its X-Forwarded-* headers.
  if (config.isProduction) app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Map tiles and Google Fonts are the only outside resources the page loads.
          imgSrc: ["'self'", 'data:', 'https://*.tile.openstreetmap.org'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        },
      },
    }),
  );
  app.use(cors({ origin: config.clientUrl, credentials: true }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());
  app.use('/api', rejectBlockedAccounts(db));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/auth', authRoutes(db));
  app.use('/api/orders', orderRoutes(orders, checkout, (orderId) => refundOrder(db, payments, orderId)));
  app.use('/api/users', userRoutes(db));
  app.use('/api/admin', adminRoutes(new AdminService(db)));
  app.use('/api/payments', paymentRoutes(db, orders, payments));
  const catalog = new CatalogRepository(db);
  app.use('/api/catalog', catalogRoutes(catalog, clock));
  app.use('/api/vendor', vendorRoutes(new VendorService(db, catalog, clock)));
  app.use('/api', cartRoutes(cart, checkout, addresses));

  app.use('/api', notFoundHandler);
  if (staticDir) serveClient(app, staticDir);
  app.use(errorHandler);
  return app;
}
