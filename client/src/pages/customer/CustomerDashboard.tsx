import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader } from '../../components/Brand';
import { linkClass } from '../../components/FormField';
import { OrderListSection } from '../../components/OrderListSection';
import { PayButton } from '../../components/PayButton';
import type { Order } from '../../types';
import { CreateOrderForm } from './CreateOrderForm';

function CustomerActions({ order }: { order: Order }) {
  switch (order.status) {
    case 'CREATED':
      return <PayButton order={order} />;
    case 'PAID':
      return <span className="text-sm text-stone-500">Waiting for an agent</span>;
    case 'ASSIGNED':
      return (
        <Link to={`/customer/orders/${order.id}`} className={linkClass}>
          Track live →
        </Link>
      );
    default:
      return <span className="text-sm font-semibold text-brand-700">Delivered</span>;
  }
}

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const renderActions = useCallback((order: Order) => <CustomerActions order={order} />, []);
  const firstName = user?.name.split(' ')[0];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow={firstName ? `Hi, ${firstName}` : 'Customer'} title="Send it. Track it live.">
        Place an order, pay in test mode, and follow your delivery agent on the map once the order is assigned.
      </PageHeader>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Place an order</h2>
        <CreateOrderForm />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">My orders</h2>
        <OrderListSection filters={{ page }} onPageChange={setPage} renderActions={renderActions} emptyText="You haven't placed any orders yet." />
      </section>
    </div>
  );
}
