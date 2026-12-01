import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { config } from '../config.js';
import type { Order } from '../types.js';

export interface CheckoutStart {
  sessionId: string;
  /** Stripe mode: the hosted checkout page. Mock mode: null, the UI shows its own test-card dialog. */
  redirectUrl: string | null;
}

export interface VerifyResult {
  paid: boolean;
  reason?: string;
}

export interface PaymentProvider {
  readonly name: 'mock' | 'stripe';
  startCheckout(order: Order): Promise<CheckoutStart>;
  /** Asks the provider (never the browser) whether this session really paid for this order. */
  verify(order: Order, sessionId: string, testCard?: string): Promise<VerifyResult>;
  /** Gives the money back for a paid session (restaurant rejected the order). */
  refund(sessionId: string): Promise<void>;
}

/** Stripe test card numbers, reused so the mock behaves like Stripe test mode. */
const DECLINE_CARD = '4000000000000002';

/**
 * Mock provider: works with no keys and no internet.
 * The session id is created and remembered on the server, so the browser cannot invent one.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock' as const;
  private readonly sessions = new Map<string, string>(); // sessionId -> orderId

  async startCheckout(order: Order): Promise<CheckoutStart> {
    const sessionId = `mock_cs_${randomUUID()}`;
    this.sessions.set(sessionId, order.id);
    return { sessionId, redirectUrl: null };
  }

  async verify(order: Order, sessionId: string, testCard?: string): Promise<VerifyResult> {
    if (this.sessions.get(sessionId) !== order.id) return { paid: false, reason: 'Unknown payment session' };
    if (testCard === DECLINE_CARD) return { paid: false, reason: 'Card declined (test card)' };
    this.sessions.delete(sessionId);
    return { paid: true };
  }

  /** Nothing to call: no money moved. The refund is still recorded in the payments table by the caller. */
  async refund(): Promise<void> {}
}

/** Real Stripe Checkout in TEST mode (sk_test_... key from .env). */
export class StripePaymentProvider implements PaymentProvider {
  readonly name = 'stripe' as const;
  private readonly stripe: Stripe;

  constructor(secretKey: string) {
    if (!secretKey.startsWith('sk_test_')) {
      throw new Error('Only Stripe TEST keys (sk_test_...) are allowed in this project');
    }
    this.stripe = new Stripe(secretKey);
  }

  async startCheckout(order: Order): Promise<CheckoutStart> {
    const resultUrl = `${config.clientUrl}/customer/payment-result?orderId=${order.id}`;
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: { currency: 'inr', unit_amount: order.amount, product_data: { name: order.item } },
        },
      ],
      metadata: { orderId: order.id },
      success_url: `${resultUrl}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${resultUrl}&cancelled=1`,
    });
    return { sessionId: session.id, redirectUrl: session.url };
  }

  async verify(order: Order, sessionId: string): Promise<VerifyResult> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.orderId !== order.id) return { paid: false, reason: 'Session is for a different order' };
    if (session.amount_total !== order.amount) return { paid: false, reason: 'Amount mismatch' };
    if (session.payment_status !== 'paid') return { paid: false, reason: 'Payment not completed' };
    return { paid: true };
  }

  /** Test-mode refund of the Checkout Session's payment. */
  async refund(sessionId: string): Promise<void> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId);
    const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
    if (paymentIntent) await this.stripe.refunds.create({ payment_intent: paymentIntent });
  }
}

export function createPaymentProvider(): PaymentProvider {
  return config.paymentMode === 'stripe'
    ? new StripePaymentProvider(config.stripeSecretKey)
    : new MockPaymentProvider();
}
