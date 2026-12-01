import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { paymentsApi } from '../../api/endpoints';
import { errorMessage, Spinner } from '../../components/Feedback';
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
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white p-6 text-center">
      {result.kind === 'checking' && <Spinner label="Confirming your payment…" />}
      {result.kind === 'success' && <p className="text-lg font-semibold text-green-700">Payment successful</p>}
      {result.kind === 'failed' && (
        <p role="alert" className="text-lg font-semibold text-red-700">
          {result.message}
        </p>
      )}
      <Link to="/customer" className="text-sm font-medium text-indigo-700">
        Back to my orders
      </Link>
    </div>
  );
}
