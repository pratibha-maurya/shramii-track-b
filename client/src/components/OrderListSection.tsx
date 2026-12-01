import type { ReactNode } from 'react';
import type { OrderFilters } from '../api/endpoints';
import { useOrderList } from '../hooks/useOrders';
import type { Order } from '../types';
import { ErrorMessage, Spinner } from './Feedback';
import { OrderList } from './OrderList';
import { Pagination } from './Pagination';

interface Props {
  filters: OrderFilters;
  onPageChange: (page: number) => void;
  renderActions?: (order: Order) => ReactNode;
  emptyText?: string;
}

/** Loading, error, list and pagination in one place, shared by all three dashboards. */
export function OrderListSection({ filters, onPageChange, renderActions, emptyText }: Props) {
  const { data, isPending, error, refetch, isFetching } = useOrderList(filters);

  if (isPending) return <Spinner label="Loading orders…" />;
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />;

  return (
    <div className="flex flex-col gap-3" aria-busy={isFetching}>
      <OrderList orders={data.items} renderActions={renderActions} emptyText={emptyText} />
      <Pagination page={data.page} limit={data.limit} total={data.total} onChange={onPageChange} />
    </div>
  );
}
