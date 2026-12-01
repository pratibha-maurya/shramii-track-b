import { useState, type ReactNode } from 'react';
import { ErrorMessage } from '../../components/Feedback';
import { OrderListSection } from '../../components/OrderListSection';
import { useAdminStats } from '../../hooks/useAdmin';
import { formatPrice } from '../../lib/format';
import type { Order } from '../../types';
import { PendingVendors } from './PendingVendors';

/** At a glance: today's numbers, people waiting for approval, and food waiting for an agent. */
export function OverviewTab({ renderActions }: { renderActions: (order: Order) => ReactNode }) {
  const { data: stats, error, refetch } = useAdminStats();
  const [readyPage, setReadyPage] = useState(1);

  return (
    <div className="flex flex-col gap-6">
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Orders, last 24 h" value={stats?.ordersLast24h} />
        <Stat label="Paid revenue, last 24 h" value={stats && formatPrice(stats.revenueLast24h)} />
        <Stat label="Out for delivery" value={stats?.outForDelivery} />
        <Stat label="Waiting for an agent" value={stats?.waitingForAgent} highlight={!!stats?.waitingForAgent} />
        <Stat label="Owners to approve" value={stats?.pendingOwners} highlight={!!stats?.pendingOwners} />
        <Stat label="Customers" value={stats?.customers} />
        <Stat label="Restaurants" value={stats?.restaurants} />
        <Stat label="Hidden restaurants" value={stats?.hiddenRestaurants} />
      </dl>
      <PendingVendors />
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Ready for an agent</h2>
        <OrderListSection filters={{ page: readyPage, status: 'READY' }} onPageChange={setReadyPage} renderActions={renderActions} emptyText="No food is waiting for an agent." />
      </section>
    </div>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: number | string | undefined; highlight?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 rounded-2xl border p-4 shadow-sm ${highlight ? 'border-amber-300 bg-amber-50' : 'border-stone-200 bg-white'}`}>
      <dt className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</dt>
      <dd className="font-display text-2xl font-bold text-ink">{value ?? '…'}</dd>
    </div>
  );
}
