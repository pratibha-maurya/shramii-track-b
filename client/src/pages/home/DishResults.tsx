import { Link } from 'react-router-dom';
import { useDishSearch } from '../../hooks/useCatalog';
import { formatPrice } from '../../lib/format';
import { VegMark } from '../../components/catalog/Badges';

/** "Dishes" strip under the search box. Each dish links to its restaurant, scrolled to that dish. */
export function DishResults({ q }: { q: string }) {
  const { data, isPending, isError } = useDishSearch(q);
  if (isPending || isError || data.length === 0) return null; // the restaurant list below shows loading and errors

  return (
    <section aria-label="Matching dishes" className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">Dishes matching “{q}”</h2>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {data.map((dish) => (
          <li key={dish.id} className="w-56 shrink-0 snap-start">
            <Link
              to={`/restaurants/${dish.restaurantSlug}#dish-${dish.id}`}
              className="flex h-full gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm transition hover:shadow-md"
            >
              {dish.image && (
                <img src={dish.image} alt="" width={64} height={64} loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              )}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex items-center gap-1.5">
                  <VegMark isVeg={dish.isVeg} />
                  <span className="truncate text-sm font-semibold text-ink">{dish.name}</span>
                </span>
                <span className="text-sm font-semibold text-ink">{formatPrice(dish.price)}</span>
                <span className="truncate text-xs text-stone-500">{dish.restaurantName}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
