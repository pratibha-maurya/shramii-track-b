import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage, Spinner } from '../../components/Feedback';
import { linkClass } from '../../components/FormField';
import { OptimisticSwitch } from '../../components/OptimisticSwitch';
import { Pagination } from '../../components/Pagination';
import { SearchInput } from '../../components/SearchInput';
import { useAdminRestaurants, useUpdateRestaurantAsAdmin } from '../../hooks/useAdmin';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';

/** Every restaurant, hidden ones too: show/hide on the site and pause/resume orders. */
export function RestaurantsTab() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebouncedValue(search.trim(), 300);
  const { data, isPending, error, refetch } = useAdminRestaurants(q, page);
  const update = useUpdateRestaurantAsAdmin();

  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        label="Search restaurants"
        placeholder="Search name or area"
        value={search}
        onChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />
      {isPending && <Spinner label="Loading restaurants…" />}
      {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
      {update.isError && <ErrorMessage error={update.error} />}
      {data && (
        <ul aria-label="Restaurants" className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          {data.items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {r.name}
                  {!r.listed && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">Hidden</span>}
                  {r.listed && !r.acceptingOrders && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Orders paused</span>}
                </p>
                <p className="text-sm text-stone-500">
                  {r.area} · owner: {r.ownerName ?? 'none'} · {r.dishes} dishes · {r.orders} orders
                </p>
                {r.listed && (
                  <Link to={`/restaurants/${r.slug}`} className={linkClass}>
                    View page →
                  </Link>
                )}
              </div>
              <div className="flex flex-col gap-1.5 text-sm font-semibold">
                <OptimisticSwitch
                  checked={r.listed}
                  label={`${r.name} shown on the site`}
                  onToggle={(listed, done) => update.mutate({ id: r.id, changes: { listed } }, { onSettled: done })}
                >
                  Shown on the site
                </OptimisticSwitch>
                <OptimisticSwitch
                  checked={r.acceptingOrders}
                  label={`${r.name} taking orders`}
                  onToggle={(acceptingOrders, done) => update.mutate({ id: r.id, changes: { acceptingOrders } }, { onSettled: done })}
                >
                  Taking orders
                </OptimisticSwitch>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && <Pagination page={data.page} limit={data.limit} total={data.total} onChange={setPage} />}
    </div>
  );
}
