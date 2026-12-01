import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { OrderListSection } from '../../components/OrderListSection';
import type { Order } from '../../types';
import { DeliverButton } from './DeliverButton';

function AgentActions({ order }: { order: Order }) {
  if (order.status !== 'ASSIGNED') return null;
  return (
    <>
      <Link to={`/agent/orders/${order.id}`} className="text-sm font-medium text-indigo-700">
        View route
      </Link>
      <DeliverButton orderId={order.id} />
    </>
  );
}

export default function AgentDashboard() {
  const [page, setPage] = useState(1);
  const renderActions = useCallback((order: Order) => <AgentActions order={order} />, []);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">My deliveries</h1>
      <OrderListSection filters={{ page }} onPageChange={setPage} renderActions={renderActions} emptyText="No orders assigned to you yet." />
    </div>
  );
}
