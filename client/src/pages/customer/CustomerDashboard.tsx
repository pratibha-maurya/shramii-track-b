import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/Brand';
import { buttonClass, linkClass } from '../../components/FormField';
import { OrderListSection } from '../../components/OrderListSection';
import { PayButton } from '../../components/PayButton';
import type { Order } from '../../types';

function CustomerActions({ order }: { order: Order }) {
  const view = `/customer/orders/${order.id}`;
  switch (order.status) {
    case 'CREATED':
      return (
        <>
          <Link to={view} className={linkClass}>
            View order
          </Link>
          <PayButton order={order} />
        </>
      );
    case 'ASSIGNED':
    case 'PICKED_UP':
      return (
        <Link to={view} className={linkClass}>
          Track live →
        </Link>
      );
    default:
      return (
        <Link to={view} className={linkClass}>
          {order.status === 'PAID' ? 'Waiting for an agent · View' : 'View order'}
        </Link>
      );
  }
}

export default function CustomerDashboard() {
  const [page, setPage] = useState(1);
  const renderActions = useCallback((order: Order) => <CustomerActions order={order} />, []);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Customer" title="My orders">
        Pay for new orders here, and follow your delivery on the map once an agent is on the way.
      </PageHeader>
      <OrderListSection filters={{ page }} onPageChange={setPage} renderActions={renderActions} emptyText="You haven't ordered anything yet." />
      <Link to="/" className={`${buttonClass} self-start`}>
        Browse restaurants
      </Link>
    </div>
  );
}
