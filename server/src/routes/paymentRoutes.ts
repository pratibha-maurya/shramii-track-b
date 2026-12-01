import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { currentUser, requireAuth, requireRole } from '../auth/middleware.js';
import type { Database } from '../db.js';
import { HttpError } from '../http/errors.js';
import type { OrderService } from '../orders/orderService.js';
import type { PaymentProvider } from '../payments/paymentProvider.js';
import { checkoutSchema, confirmSchema } from '../schemas.js';

export function paymentRoutes(db: Database, orders: OrderService, provider: PaymentProvider): Router {
  const router = Router();
  router.use(requireAuth, requireRole('CUSTOMER'));

  router.post('/checkout', async (req, res) => {
    const { orderId } = checkoutSchema.parse(req.body);
    const order = orders.getVisible(currentUser(req), orderId);
    if (order.status !== 'CREATED') throw new HttpError(409, 'This order is already paid');

    const { sessionId, redirectUrl } = await provider.startCheckout(order);
    db.insertPayment({
      id: randomUUID(),
      orderId: order.id,
      provider: provider.name,
      sessionId,
      amount: order.amount,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });
    res.json({ mode: provider.name, sessionId, redirectUrl });
  });

  /**
   * The browser only tells us "please check session X". The decision to mark the
   * order PAID is made here, after asking the payment provider directly.
   */
  router.post('/confirm', async (req, res) => {
    const { orderId, sessionId, testCard } = confirmSchema.parse(req.body);
    const order = orders.getVisible(currentUser(req), orderId);
    const payment = db.payments.find((p) => p.sessionId === sessionId && p.orderId === order.id);
    if (!payment) throw new HttpError(400, 'Unknown payment session');

    // Already handled (e.g. user refreshed the success page): don't process it twice.
    if (payment.status === 'SUCCEEDED') {
      res.json({ status: 'SUCCEEDED', order });
      return;
    }

    const result = await provider.verify(order, sessionId, testCard);
    if (!result.paid) {
      db.updatePayment(payment.id, { status: 'FAILED' });
      throw new HttpError(402, result.reason ?? 'Payment failed');
    }
    db.updatePayment(payment.id, { status: 'SUCCEEDED' });
    res.json({ status: 'SUCCEEDED', order: orders.markPaid(order.id) });
  });

  return router;
}
