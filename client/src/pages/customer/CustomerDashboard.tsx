import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { OrderListSection } from '../../components/OrderListSection';
import { PayButton } from '../../components/PayButton';
import type { Order } from '../../types';
import { CreateOrderForm } from './CreateOrderForm';

function CustomerActions({ order }: { order: Order }) {
  switch (order.status) {
    case 'CREATED':
      return <PayButton order={order} />;
    case 'PAID':
      return <span className="text-sm text-slate-500">Waiting for an agent</span>;
    case 'ASSIGNED':
      return (
        <Link to={`/customer/orders/${order.id}`} className="text-sm font-medium text-indigo-700">
          Track live →
        </Link>
      );
    default:
      return <span className="text-sm text-green-700">Delivered</span>;
  }
}

export default function CustomerDashboard() {
  const [page, setPage] = useState(1);
  const renderActions = useCallback((order: Order) => <CustomerActions order={order} />, []);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h1 className="text-xl font-semibold">Place an order</h1>
        <CreateOrderForm />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">My orders</h2>
        <OrderListSection filters={{ page }} onPageChange={setPage} renderActions={renderActions} emptyText="You haven't placed any orders yet." />
      </section>
    </div>
  );
}
