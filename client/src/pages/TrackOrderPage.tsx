import { useCallback, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { homePath } from '../auth/roles';
import { ErrorMessage, Spinner } from '../components/Feedback';
import { StatusBadge, formatAmount } from '../components/OrderList';
import { TrackingMap, type TrackingMapHandle } from '../components/TrackingMap';
import { DeliverButton } from './agent/DeliverButton';
import { useOrder } from '../hooks/useOrders';
import { useOrderTracking, type ConnectionState } from '../hooks/useOrderTracking';
import type { LocationPing, Order } from '../types';

const CONNECTION_LABEL: Record<ConnectionState, string> = {
  connecting: 'Connecting…',
  live: 'Live',
  reconnecting: 'Connection lost, reconnecting…',
  denied: 'Not allowed to track this order',
};

export default function TrackOrderPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: order, isPending, error, refetch } = useOrder(id);

  return (
    <div className="flex flex-col gap-4">
      <Link to={user ? homePath(user.role) : '/'} className="text-sm font-medium text-indigo-700">
        ← Back to orders
      </Link>
      {isPending && <Spinner />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {order && <OrderTracking order={order} canDeliver={user?.role === 'AGENT'} />}
    </div>
  );
}

function OrderTracking({ order, canDeliver }: { order: Order; canDeliver: boolean }) {
  const mapRef = useRef<TrackingMapHandle>(null);
  const [lastPing, setLastPing] = useState<LocationPing | null>(null);

  const handleLocation = useCallback((ping: LocationPing) => {
    mapRef.current?.moveAgent(ping); // moves the marker directly
    setLastPing(ping); // only the small text below re-renders
  }, []);
  const connection = useOrderTracking(order.id, handleLocation);

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold">{order.item}</h1>
          <p className="text-sm text-slate-500">
            {order.address} · {formatAmount(order.amount)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      {order.status === 'ASSIGNED' ? (
        <>
          <TrackingMap ref={mapRef} pickup={order.pickup} dropoff={order.dropoff} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className={connection === 'live' ? 'text-green-700' : 'text-amber-700'}>● {CONNECTION_LABEL[connection]}</span>
            {lastPing && (
              <span className="text-slate-600">
                {Math.round(lastPing.progress * 100)}% of the way · updated {new Date(lastPing.timestamp).toLocaleTimeString()}
              </span>
            )}
            {canDeliver && <DeliverButton orderId={order.id} />}
          </div>
        </>
      ) : (
        <p className="rounded-md bg-slate-50 p-4 text-sm text-slate-600">
          {order.status === 'DELIVERED' ? 'This order has been delivered.' : 'Live tracking starts once an agent is assigned.'}
        </p>
      )}
    </section>
  );
}
