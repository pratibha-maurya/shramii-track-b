import { memo, type ReactNode } from 'react';
import { formatAmount } from '../lib/format';
import type { Order, OrderStatus } from '../types';

const STATUS_STYLE: Record<OrderStatus, { badge: string; dot: string }> = {
  CREATED: { badge: 'bg-stone-100 text-stone-700', dot: 'bg-stone-400' },
  PAID: { badge: 'bg-sky-50 text-sky-800', dot: 'bg-sky-500' },
  ACCEPTED: { badge: 'bg-violet-50 text-violet-800', dot: 'bg-violet-500' },
  PREPARING: { badge: 'bg-orange-50 text-orange-800', dot: 'bg-orange-500' },
  READY: { badge: 'bg-lime-50 text-lime-800', dot: 'bg-lime-600' },
  ASSIGNED: { badge: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  PICKED_UP: { badge: 'bg-teal-50 text-teal-800', dot: 'bg-teal-500' },
  DELIVERED: { badge: 'bg-brand-50 text-brand-800', dot: 'bg-brand-600' },
  CANCELLED: { badge: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const style = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
}

const placedOn = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** "1 Dec, 8:30 pm", or null when the date is missing or invalid (the row still renders). */
function formatPlacedAt(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : placedOn.format(date);
}

interface RowProps {
  order: Order;
  renderActions?: (order: Order) => ReactNode;
}

/**
 * Memoised row. React Query keeps unchanged orders as the same object after a refetch,
 * so when one order changes only that row re-renders (as long as the parent passes a
 * stable renderActions, i.e. wrapped in useCallback).
 */
const OrderRow = memo(function OrderRow({ order, renderActions }: RowProps) {
  const actions = renderActions?.(order);
  const placedAt = formatPlacedAt(order.createdAt);
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" strokeLinejoin="round" />
            <path d="m3 8 9 5 9-5M12 13v8" strokeLinejoin="round" />
          </svg>
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold text-ink">{order.restaurantName ?? order.item}</span>
            <StatusBadge status={order.status} />
          </div>
          {order.restaurantName && <p className="truncate text-sm text-ink">{order.item}</p>}
          <p className="truncate text-sm text-stone-600">
            {order.address} · <span className="font-semibold text-ink">{formatAmount(order.amount)}</span>
          </p>
          {placedAt && <p className="text-xs text-stone-400">Placed {placedAt}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </li>
  );
});

interface Props {
  orders: Order[];
  emptyText?: string;
  renderActions?: (order: Order) => ReactNode;
}

export function OrderList({ orders, emptyText = 'No orders yet.', renderActions }: Props) {
  if (orders.length === 0) {
    return <p className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-8 text-center text-sm text-stone-500">{emptyText}</p>;
  }
  return (
    <ul aria-label="Orders" className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} renderActions={renderActions} />
      ))}
    </ul>
  );
}
