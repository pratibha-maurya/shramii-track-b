import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ordersApi } from '../../api/endpoints';
import { PageHeader } from '../../components/Brand';
import { ErrorMessage, errorMessage } from '../../components/Feedback';
import { inputClass, linkClass } from '../../components/FormField';
import { OrderListSection } from '../../components/OrderListSection';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { isOutForDelivery, ORDER_STATUSES, type Agent, type Order, type OrderStatus } from '../../types';
import { AssignControl } from './AssignControl';
import { PendingVendors } from './PendingVendors';

function AdminActions({ order, agents }: { order: Order; agents: Agent[] }) {
  // An agent is assigned once the food is ready, so the live route starts at the restaurant.
  if (order.status === 'READY') return <AssignControl orderId={order.id} agents={agents} />;
  if (order.status === 'PAID' || order.status === 'ACCEPTED' || order.status === 'PREPARING') {
    return <span className="text-sm text-stone-500">At the restaurant</span>;
  }
  if (isOutForDelivery(order.status)) {
    return (
      <Link to={`/admin/orders/${order.id}`} className={linkClass}>
        Track live →
      </Link>
    );
  }
  return null;
}

export default function AdminDashboard() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OrderStatus | ''>('');
  // Wait until typing pauses before asking the server, instead of one request per key press.
  const q = useDebouncedValue(search.trim(), 300);

  // Agents rarely change, so the list is cached for 5 minutes (staleTime).
  const agents = useQuery({ queryKey: ['agents'], queryFn: ordersApi.agents, staleTime: 5 * 60_000 });
  const agentList = agents.data;
  const renderActions = useCallback((order: Order) => <AdminActions order={order} agents={agentList ?? []} />, [agentList]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Admin" title="All orders">
        Search and filter every order. Once a restaurant marks an order ready, assign it to a delivery agent.
      </PageHeader>
      <PendingVendors />
      {/* Without this the "Choose agent" dropdown would just be empty, with no explanation. */}
      {agents.isError && (
        <ErrorMessage
          error={new Error(`Could not load the list of delivery agents (${errorMessage(agents.error)}). You cannot assign orders until this works.`)}
          onRetry={() => void agents.refetch()}
        />
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            aria-label="Search orders"
            placeholder="Search item or address"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className={`${inputClass} pl-10`}
          />
        </div>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as OrderStatus | '');
            setPage(1);
          }}
          className={`${inputClass} sm:w-48`}
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <OrderListSection
        filters={{ page, q: q || undefined, status: status || undefined }}
        onPageChange={setPage}
        renderActions={renderActions}
        emptyText="No orders match."
      />
    </div>
  );
}
