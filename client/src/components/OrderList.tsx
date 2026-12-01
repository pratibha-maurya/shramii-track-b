import { memo, type ReactNode } from 'react';
import type { Order, OrderStatus } from '../types';

const STATUS_STYLE: Record<OrderStatus, string> = {
  CREATED: 'bg-slate-100 text-slate-700',
  PAID: 'bg-blue-100 text-blue-700',
  ASSIGNED: 'bg-amber-100 text-amber-800',
  DELIVERED: 'bg-green-100 text-green-700',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>{status}</span>;
}

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const formatAmount = (paise: number) => rupees.format(paise / 100);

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
  return (
    <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium text-slate-900">{order.item}</span>
          <StatusBadge status={order.status} />
        </div>
        <p className="truncate text-sm text-slate-500">
          {order.address} · {formatAmount(order.amount)}
        </p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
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
    return <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{emptyText}</p>;
  }
  return (
    <ul aria-label="Orders" className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} renderActions={renderActions} />
      ))}
    </ul>
  );
}
