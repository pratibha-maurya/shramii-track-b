import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { paymentsApi } from '../api/endpoints';
import { orderKeys } from '../hooks/useOrders';
import type { Order } from '../types';
import { errorMessage } from './Feedback';
import { buttonClass, secondaryButtonClass } from './FormField';
import { formatAmount } from '../lib/format';

type PayState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'card'; sessionId: string } // mock mode: show our test-card dialog
  | { kind: 'success' }
  | { kind: 'failed'; message: string };

const SUCCESS_CARD = '4242424242424242';
const DECLINE_CARD = '4000000000000002';

export function PayButton({ order }: { order: Order }) {
  const [state, setState] = useState<PayState>({ kind: 'idle' });
  const queryClient = useQueryClient();

  const startCheckout = async () => {
    setState({ kind: 'loading' });
    try {
      const checkout = await paymentsApi.checkout(order.id);
      if (checkout.redirectUrl) {
        window.location.assign(checkout.redirectUrl); // Stripe test checkout page
        return;
      }
      setState({ kind: 'card', sessionId: checkout.sessionId });
    } catch (err) {
      setState({ kind: 'failed', message: errorMessage(err) });
    }
  };

  const confirm = async (sessionId: string, card: string) => {
    setState({ kind: 'loading' });
    try {
      await paymentsApi.confirm(order.id, sessionId, card);
      setState({ kind: 'success' });
      await queryClient.invalidateQueries({ queryKey: orderKeys.all });
    } catch (err) {
      setState({ kind: 'failed', message: errorMessage(err) });
    }
  };

  switch (state.kind) {
    case 'success':
      return <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-800"><span aria-hidden="true">✓</span><span>Payment successful</span></span>;
    case 'card':
      return <MockCardDialog amount={order.amount} onPay={(card) => void confirm(state.sessionId, card)} onCancel={() => setState({ kind: 'idle' })} />;
    case 'failed':
      return (
        <span role="alert" className="flex flex-wrap items-center gap-2 text-sm font-medium text-red-700">
          {state.message}
          <button type="button" className={secondaryButtonClass} onClick={() => void startCheckout()}>
            Retry
          </button>
        </span>
      );
    default:
      return (
        <button type="button" className={buttonClass} disabled={state.kind === 'loading'} onClick={() => void startCheckout()}>
          {state.kind === 'loading' ? 'Processing…' : `Pay ${formatAmount(order.amount)}`}
        </button>
      );
  }
}

/** Stand-in for the Stripe page when PAYMENT_MODE=mock. Uses Stripe's own test card numbers. */
function MockCardDialog({ amount, onPay, onCancel }: { amount: number; onPay: (card: string) => void; onCancel: () => void }) {
  const [card, setCard] = useState(SUCCESS_CARD);
  return (
    <div role="dialog" aria-label="Test payment" className="flex w-full flex-col gap-2.5 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-sm sm:w-72">
      <p className="flex items-center justify-between font-semibold text-brand-900"><span>Test payment</span><span>{formatAmount(amount)}</span></p>
      <select value={card} onChange={(e) => setCard(e.target.value)} className="rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm" aria-label="Test card">
        <option value={SUCCESS_CARD}>4242 4242 4242 4242 (succeeds)</option>
        <option value={DECLINE_CARD}>4000 0000 0000 0002 (declined)</option>
      </select>
      <div className="flex gap-2">
        <button type="button" className={buttonClass} onClick={() => onPay(card)}>
          Pay now
        </button>
        <button type="button" className={secondaryButtonClass} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
