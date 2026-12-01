import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import type { Database } from './db.js';
import { errorHandler, notFoundHandler } from './http/errors.js';
import type { OrderService } from './orders/orderService.js';
import type { PaymentProvider } from './payments/paymentProvider.js';
import { authRoutes } from './routes/authRoutes.js';
import { orderRoutes } from './routes/orderRoutes.js';
import { paymentRoutes } from './routes/paymentRoutes.js';
import { userRoutes } from './routes/userRoutes.js';

export interface AppDeps {
  db: Database;
  orders: OrderService;
  payments: PaymentProvider;
}

/** Builds the Express app without starting it, so tests can call it with supertest. */
export function createApp({ db, orders, payments }: AppDeps): Express {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.clientUrl, credentials: true }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/auth', authRoutes(db));
  app.use('/api/orders', orderRoutes(orders));
  app.use('/api/users', userRoutes(db));
  app.use('/api/payments', paymentRoutes(db, orders, payments));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
