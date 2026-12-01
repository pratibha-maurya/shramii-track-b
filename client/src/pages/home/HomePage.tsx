import { useEffect, useState } from 'react';
import { RestaurantCard } from '../../components/catalog/RestaurantCard';
import { ErrorMessage } from '../../components/Feedback';
import { inputClass, secondaryButtonClass } from '../../components/FormField';
import { useCategories, useRestaurants } from '../../hooks/useCatalog';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { CategoryRail } from './CategoryRail';
import { DishResults } from './DishResults';
import { FilterBar } from './FilterBar';
import { useHomeFilters } from './useHomeFilters';

/** Public homepage: search, food categories, filters and the restaurant list. No login needed to browse. */
export default function HomePage() {
  const { filters, params, update, clear, activeCount } = useHomeFilters();
  const [text, setText] = useState(filters.q ?? '');
  const debounced = useDebouncedValue(text.trim(), 300);

  // Typing → URL, 300 ms after the last key press (one request per pause, not per key).
  useEffect(() => {
    update({ q: debounced || undefined }, true);
  }, [debounced, update]);

  // URL → box, when the URL changes some other way (Back button, "Clear all filters").
  // React's "adjust state when a value changes" pattern: done during render, not in an effect.
  const urlQuery = filters.q ?? '';
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery);
    if (text.trim() !== urlQuery) setText(urlQuery);
  }

  return (
    <div className="flex flex-col gap-10">
      <Hero text={text} onTextChange={setText} />
      {filters.q && filters.q.length >= 2 && <DishResults q={filters.q} />}
      <Categories selected={filters.category} onSelect={(category) => update({ category })} />

      <section aria-labelledby="restaurants-heading" className="flex flex-col gap-4">
        <h2 id="restaurants-heading" className="text-2xl font-bold">
          Restaurants in Patna
        </h2>
        <FilterBar params={params} onChange={update} />
        <RestaurantResults filters={filters} hasFilters={activeCount > 0} onClear={clear} />
      </section>
    </div>
  );
}

/** Headline and search box. */
function Hero({ text, onTextChange }: { text: string; onTextChange: (text: string) => void }) {
  return (
    <section className="flex flex-col gap-5 pt-2">
      <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-semibold text-brand-800 shadow-sm">
        <span aria-hidden="true">📍</span> Delivering across Patna
      </p>
      <h1 className="max-w-3xl text-4xl font-bold leading-[1.05] text-ink sm:text-5xl">
        Hungry? Your favourite kitchens, <span className="text-brand-700">delivered and tracked live.</span>
      </h1>
      <div className="relative max-w-2xl">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          aria-label="Search restaurants and dishes"
          placeholder="Search for a dish or restaurant, e.g. biryani"
          value={text}
          maxLength={50}
          onChange={(e) => onTextChange(e.target.value)}
          className={`${inputClass} py-3.5 pl-12 text-base shadow-sm`}
        />
      </div>
    </section>
  );
}

function Categories({ selected, onSelect }: { selected?: string; onSelect: (slug: string | undefined) => void }) {
  const { data } = useCategories();
  if (!data?.length) return null; // optional extra: the page still works without the rail
  return (
    <section aria-labelledby="categories-heading" className="flex flex-col gap-3">
      <h2 id="categories-heading" className="text-2xl font-bold">
        What are you craving?
      </h2>
      <CategoryRail categories={data} selected={selected} onSelect={onSelect} />
    </section>
  );
}

function RestaurantResults({ filters, hasFilters, onClear }: { filters: Parameters<typeof useRestaurants>[0]; hasFilters: boolean; onClear: () => void }) {
  const { data, isPending, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetching } = useRestaurants(filters);

  if (isPending) return <CardSkeletons />;
  if (error) return <ErrorMessage error={error} onRetry={() => void refetch()} />;

  const restaurants = data.pages.flatMap((p) => p.items);
  const total = data.pages[0]?.total ?? 0;

  if (total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center">
        <p className="font-semibold text-ink">No restaurants match these filters.</p>
        {hasFilters && (
          <button type="button" className={secondaryButtonClass} onClick={onClear}>
            Clear all filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5" aria-busy={isFetching}>
      <p className="text-sm text-stone-500">
        {total} {total === 1 ? 'restaurant' : 'restaurants'}
      </p>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {restaurants.map((r) => (
          <li key={r.id}>
            <RestaurantCard restaurant={r} />
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <button type="button" className={`${secondaryButtonClass} self-center`} disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? 'Loading…' : 'Show more restaurants'}
        </button>
      )}
    </div>
  );
}

/** Grey placeholder cards while the first page loads, so the layout doesn't jump. */
function CardSkeletons() {
  return (
    <ul aria-label="Loading restaurants" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="aspect-[4/3] animate-pulse bg-stone-200" />
          <div className="flex flex-col gap-2 p-4">
            <div className="h-4 w-2/3 animate-pulse rounded bg-stone-200" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-stone-200" />
          </div>
        </li>
      ))}
    </ul>
  );
}
