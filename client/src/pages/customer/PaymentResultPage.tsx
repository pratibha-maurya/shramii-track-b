import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { paymentsApi } from '../../api/endpoints';
import { errorMessage, Spinner } from '../../components/Feedback';
import { buttonClass } from '../../components/FormField';
import { orderKeys } from '../../hooks/useOrders';

type Result = { kind: 'checking' } | { kind: 'success' } | { kind: 'failed'; message: string };

/** Stripe sends the customer back here. We ask OUR server to verify with Stripe before showing success. */
export default function PaymentResultPage() {
  const [params] = useSearchParams();
  const orderId = params.get('orderId');
  const sessionId = params.get('session_id');
  const cancelled = params.get('cancelled') === '1';
  const [result, setResult] = useState<Result>(() =>
    cancelled || !orderId || !sessionId ? { kind: 'failed', message: 'Payment was cancelled.' } : { kind: 'checking' },
  );
  const queryClient = useQueryClient();
  const started = useRef(false);

  useEffect(() => {
    if (!orderId || !sessionId || cancelled || started.current) return;
    started.current = true; // React StrictMode runs effects twice in dev; confirm only once
    paymentsApi
      .confirm(orderId, sessionId)
      .then(() => {
        setResult({ kind: 'success' });
        return queryClient.invalidateQueries({ queryKey: orderKeys.all });
      })
      .catch((err: unknown) => setResult({ kind: 'failed', message: errorMessage(err) }));
  }, [orderId, sessionId, cancelled, queryClient]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
      {result.kind === 'checking' && <Spinner label="Confirming your payment…" />}
      {result.kind === 'success' && (
        <>
          <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-2xl text-brand-700">
            ✓
          </span>
          <p className="font-display text-2xl font-bold text-ink">Payment successful</p>
          <p className="text-sm text-stone-600">Your order is paid. An admin will assign a delivery agent next.</p>
        </>
      )}
      {result.kind === 'failed' && (
        <>
          <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl text-red-600">
            ✕
          </span>
          <p role="alert" className="font-display text-2xl font-bold text-red-700">
            {result.message}
          </p>
        </>
      )}
      <Link to="/customer" className={buttonClass}>
        Back to my orders
      </Link>
    </div>
  );
}
