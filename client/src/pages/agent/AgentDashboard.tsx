import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/Brand';
import { linkClass } from '../../components/FormField';
import { OrderListSection } from '../../components/OrderListSection';
import { isOutForDelivery, type Order } from '../../types';
import { AgentStepButton } from './AgentStepButton';

function AgentActions({ order }: { order: Order }) {
  if (!isOutForDelivery(order.status)) return null;
  return (
    <>
      <Link to={`/agent/orders/${order.id}`} className={linkClass}>
        View route
      </Link>
      <AgentStepButton order={order} />
    </>
  );
}

export default function AgentDashboard() {
  const [page, setPage] = useState(1);
  const renderActions = useCallback((order: Order) => <AgentActions order={order} />, []);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Delivery agent" title="My deliveries">
        Orders assigned to you. Open the route to see the live map, and mark each order delivered when you hand it over.
      </PageHeader>
      <OrderListSection filters={{ page }} onPageChange={setPage} renderActions={renderActions} emptyText="No orders assigned to you yet." />
    </div>
  );
}
