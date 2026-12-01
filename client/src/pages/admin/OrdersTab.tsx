import { useState, type ReactNode } from 'react';
import { inputClass } from '../../components/FormField';
import { OrderListSection } from '../../components/OrderListSection';
import { SearchInput } from '../../components/SearchInput';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { ORDER_STATUSES, type Order, type OrderStatus } from '../../types';

/** Every order, searchable (restaurant dishes or address) and filterable by status, 10 per page. */
export function OrdersTab({ renderActions }: { renderActions: (order: Order) => ReactNode }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OrderStatus | ''>('');
  // Wait until typing pauses before asking the server, instead of one request per key press.
  const q = useDebouncedValue(search.trim(), 300);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchInput
          label="Search orders"
          placeholder="Search dishes or address"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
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
      <OrderListSection filters={{ page, q: q || undefined, status: status || undefined }} onPageChange={setPage} renderActions={renderActions} emptyText="No orders match." />
    </div>
  );
}
