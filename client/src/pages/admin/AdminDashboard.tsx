import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ordersApi } from '../../api/endpoints';
import { ErrorMessage, errorMessage } from '../../components/Feedback';
import { OrderListSection } from '../../components/OrderListSection';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { Agent, Order, OrderStatus } from '../../types';
import { AssignControl } from './AssignControl';

const STATUSES: OrderStatus[] = ['CREATED', 'PAID', 'ASSIGNED', 'DELIVERED'];

function AdminActions({ order, agents }: { order: Order; agents: Agent[] }) {
  if (order.status === 'PAID') return <AssignControl orderId={order.id} agents={agents} />;
  if (order.status === 'ASSIGNED') {
    return (
      <Link to={`/admin/orders/${order.id}`} className="text-sm font-medium text-indigo-700">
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
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">All orders</h1>
      {/* Without this the "Choose agent" dropdown would just be empty, with no explanation. */}
      {agents.isError && (
        <ErrorMessage
          error={new Error(`Could not load the list of delivery agents (${errorMessage(agents.error)}). You cannot assign orders until this works.`)}
          onRetry={() => void agents.refetch()}
        />
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          aria-label="Search orders"
          placeholder="Search item or address"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as OrderStatus | '');
            setPage(1);
          }}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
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
