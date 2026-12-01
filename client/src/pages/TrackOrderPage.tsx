import { useCallback, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { dashboardLink } from '../auth/roles';
import { ErrorMessage, Spinner } from '../components/Feedback';
import { linkClass } from '../components/FormField';
import { StatusBadge } from '../components/OrderList';
import { OrderSummary } from '../components/OrderSummary';
import { PayButton } from '../components/PayButton';
import { formatAmount } from '../lib/format';
import { StatusSteps } from '../components/StatusSteps';
import { TrackingMap, type TrackingMapHandle } from '../components/TrackingMap';
import { AgentStepButton } from './agent/AgentStepButton';
import { ShareLocationPanel } from './agent/ShareLocationPanel';
import { useOrder } from '../hooks/useOrders';
import { useOrderTracking, type ConnectionState } from '../hooks/useOrderTracking';
import { isOutForDelivery, type LocationPing, type OrderDetail, type Role } from '../types';

const CONNECTION_LABEL: Record<ConnectionState, string> = {
  connecting: 'Connecting…',
  live: 'Live',
  reconnecting: 'Connection lost, reconnecting…',
  denied: 'Not allowed to track this order',
};

const STATUS_MESSAGE: Record<OrderDetail['status'], string> = {
  CREATED: 'Waiting for payment. Pay to send the order to the restaurant.',
  PAID: 'Paid. Waiting for the restaurant to accept your order.',
  ACCEPTED: 'The restaurant has accepted your order.',
  PREPARING: 'Your food is being prepared.',
  READY: 'Your food is ready. A delivery agent will be assigned shortly.',
  ASSIGNED: '', // the live map is shown instead
  PICKED_UP: '',
  DELIVERED: 'This order has been delivered. Enjoy your meal!',
  CANCELLED: 'The restaurant could not take this order, so it was cancelled and your payment refunded.',
};

const CONNECTION_STYLE: Record<ConnectionState, string> = {
  connecting: 'bg-stone-100 text-stone-700',
  live: 'bg-brand-50 text-brand-800',
  reconnecting: 'bg-amber-50 text-amber-800',
  denied: 'bg-red-50 text-red-700',
};

export default function TrackOrderPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { data: order, isPending, error, refetch } = useOrder(id);

  return (
    <div className="flex flex-col gap-5">
      {user && (
        <Link to={dashboardLink(user.role).to} className={linkClass}>
          ← Back to {dashboardLink(user.role).label.toLowerCase()}
        </Link>
      )}
      {isPending && <Spinner />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {order && user && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
          <OrderTracking order={order} role={user.role} />
          <OrderSummary order={order} />
        </div>
      )}
    </div>
  );
}

function OrderTracking({ order, role }: { order: OrderDetail; role: Role }) {
  const mapRef = useRef<TrackingMapHandle>(null);
  const [lastPing, setLastPing] = useState<LocationPing | null>(null);

  const handleLocation = useCallback((ping: LocationPing) => {
    mapRef.current?.moveAgent(ping); // moves the marker directly
    setLastPing(ping); // only the small text below re-renders
  }, []);
  const connection = useOrderTracking(order.id, handleLocation);
  const percent = lastPing ? Math.round(lastPing.progress * 100) : 0;

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{order.restaurantName ?? order.item}</h1>
          <p className="text-sm text-stone-600">
            Order total <span className="font-semibold text-ink">{formatAmount(order.amount)}</span>
          </p>
        </div>
        <StatusBadge status={order.status} />
      </header>
      <StatusSteps status={order.status} />

      {isOutForDelivery(order.status) ? (
        <>
          <TrackingMap ref={mapRef} pickup={order.pickup} dropoff={order.dropoff} />
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold ${CONNECTION_STYLE[connection]}`}>
                <span aria-hidden="true" className={`h-2 w-2 rounded-full bg-current ${connection === 'live' ? 'animate-pulse' : ''}`} />
                {CONNECTION_LABEL[connection]}
              </span>
              <MapLegend />
            </div>
            {lastPing && (
              <div className="flex flex-col gap-1.5">
                <div
                  className="h-2 overflow-hidden rounded-full bg-stone-100"
                  role="progressbar"
                  aria-label="Route progress"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full rounded-full bg-brand-600 transition-[width] duration-700" style={{ width: `${percent}%` }} />
                </div>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                  <span className="font-semibold text-ink">{lastPing.leg === 'to_restaurant' ? 'Agent heading to the restaurant' : 'Food on the way to you'}</span>
                  <span>
                    {percent}% · updated {new Date(lastPing.timestamp).toLocaleTimeString()}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${lastPing.source === 'gps' ? 'bg-brand-50 text-brand-800' : 'bg-stone-100 text-stone-600'}`}>
                    {lastPing.source === 'gps' ? 'Live GPS' : 'Simulated route'}
                  </span>
                </p>
              </div>
            )}
            {role === 'AGENT' && (
              <>
                <ShareLocationPanel orderId={order.id} />
                <AgentStepButton order={order} />
              </>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl bg-cream p-5 text-sm text-stone-600">
          <p>{STATUS_MESSAGE[order.status]}</p>
          {order.cancelReason && <p className="font-semibold text-red-700">Reason: {order.cancelReason}</p>}
          {order.status === 'CREATED' && role === 'CUSTOMER' && <PayButton order={order} />}
        </div>
      )}
    </section>
  );
}

function MapLegend() {
  return (
    <ul aria-label="Map legend" className="flex flex-wrap gap-3 text-xs text-stone-600">
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-ink" /> Pickup
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-brand-700 ring-2 ring-brand-200" /> Agent
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-orange-600" /> Drop-off
      </li>
    </ul>
  );
}
