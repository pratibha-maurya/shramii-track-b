import type { Database } from '../db.js';
import type { PaymentProvider } from './paymentProvider.js';

/**
 * Refunds the successful payment of an order, once. Safe to call twice: after the first
 * refund there is no refundable payment left, so the second call does nothing.
 */
export async function refundOrder(db: Database, provider: PaymentProvider, orderId: string): Promise<boolean> {
  const payment = db.findRefundablePayment(orderId);
  if (!payment) return false;
  await provider.refund(payment.sessionId);
  db.markPaymentRefunded(payment.id);
  return true;
}
