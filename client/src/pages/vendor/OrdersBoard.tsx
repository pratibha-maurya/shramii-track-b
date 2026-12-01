import { useState } from 'react';
import type { KitchenStep } from '../../api/endpoints';
import { ErrorMessage, Spinner } from '../../components/Feedback';
import { buttonClass, dangerButtonClass, inputClass, secondaryButtonClass } from '../../components/FormField';
import { Modal } from '../../components/Modal';
import { OrderListSection } from '../../components/OrderListSection';
import { useOrderList } from '../../hooks/useOrders';
import { useKitchenStep, useRejectOrder } from '../../hooks/useVendor';
import { formatAmount } from '../../lib/format';
import type { Order, OrderStatus } from '../../types';

/** One column per kitchen stage, with the button that moves an order to the next one. */
const COLUMNS: { status: OrderStatus; title: string; next?: { step: KitchenStep; label: string } }[] = [
  { status: 'PAID', title: 'New', next: { step: 'accept', label: 'Accept' } },
  { status: 'ACCEPTED', title: 'Accepted', next: { step: 'preparing', label: 'Start cooking' } },
  { status: 'PREPARING', title: 'Cooking', next: { step: 'ready', label: 'Mark ready' } },
  { status: 'READY', title: 'Ready for pickup' },
];

const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

export function OrdersBoard({ newOrders }: { newOrders: number }) {
  const [historyPage, setHistoryPage] = useState(1);
  return (
    <div className="flex flex-col gap-6">
      <p aria-live="polite" className="text-sm font-semibold text-brand-800">
        {newOrders > 0 ? `🔔 ${newOrders} new ${newOrders === 1 ? 'order' : 'orders'} since you opened this page` : '● Live: new orders appear here by themselves'}
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((column) => (
          <Column key={column.status} {...column} />
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">All orders</h2>
        <OrderListSection filters={{ page: historyPage }} onPageChange={setHistoryPage} emptyText="No orders yet." />
      </section>
    </div>
  );
}

function Column({ status, title, next }: (typeof COLUMNS)[number]) {
  const { data, isPending, error, refetch } = useOrderList({ page: 1, status });
  return (
    <section aria-label={`${title} orders`} className="flex flex-col gap-3 rounded-2xl bg-stone-100/70 p-3">
      <h2 className="flex items-center justify-between px-1 font-bold">
        {title}
        <span className="rounded-full bg-white px-2 text-sm text-stone-600">{data?.total ?? 0}</span>
      </h2>
      {isPending && <Spinner />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {data?.items.length === 0 && <p className="px-1 text-sm text-stone-500">Nothing here.</p>}
      <ul className="flex flex-col gap-2">
        {data?.items.map((order) => (
          <KitchenCard key={order.id} order={order} next={next} />
        ))}
      </ul>
    </section>
  );
}

function KitchenCard({ order, next }: { order: Order; next?: { step: KitchenStep; label: string } }) {
  const step = useKitchenStep();
  const [rejecting, setRejecting] = useState(false);
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-white p-3 text-sm shadow-sm">
      <div className="flex justify-between gap-2">
        <span className="font-semibold">#{order.id.slice(0, 6).toUpperCase()}</span>
        <span className="text-stone-500">{time.format(new Date(order.updatedAt))}</span>
      </div>
      <p className="text-ink">{order.item}</p>
      <p className="text-xs text-stone-500">
        {formatAmount(order.amount)} · {order.address}
      </p>
      {step.isError && <ErrorMessage error={step.error} />}
      <div className="flex flex-wrap gap-2">
        {next && (
          <button type="button" className={buttonClass} disabled={step.isPending} onClick={() => step.mutate({ orderId: order.id, step: next.step })}>
            {next.label}
          </button>
        )}
        {order.status === 'PAID' && (
          <button type="button" className={secondaryButtonClass} onClick={() => setRejecting(true)}>
            Reject
          </button>
        )}
        {order.status === 'READY' && <span className="text-xs text-stone-500">Waiting for the admin to assign an agent</span>}
      </div>
      {rejecting && <RejectDialog order={order} onClose={() => setRejecting(false)} />}
    </li>
  );
}

function RejectDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const reject = useRejectOrder();
  const [reason, setReason] = useState('');
  const tooShort = reason.trim().length < 3;
  return (
    <Modal title="Reject this order?" role="alertdialog" onClose={onClose}>
      <form
        className="flex flex-col gap-4 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!tooShort) reject.mutate({ orderId: order.id, reason: reason.trim() }, { onSuccess: onClose });
        }}
      >
        <h2 className="text-xl font-bold">Reject this order?</h2>
        <p className="text-sm text-stone-600">The customer sees your reason and gets a full refund ({formatAmount(order.amount)}).</p>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Reason
          <input className={inputClass} value={reason} maxLength={140} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Out of chicken today" />
        </label>
        {reject.isError && <ErrorMessage error={reject.error} />}
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            Keep order
          </button>
          <button type="submit" className={dangerButtonClass} disabled={tooShort || reject.isPending}>
            Reject and refund
          </button>
        </div>
      </form>
    </Modal>
  );
}
