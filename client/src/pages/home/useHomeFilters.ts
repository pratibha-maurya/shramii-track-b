import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { RestaurantFilters, RestaurantSort } from '../../api/endpoints';

const SORTS: readonly RestaurantSort[] = ['relevance', 'rating', 'delivery_time', 'cost_low', 'cost_high'];
const isSort = (value: string | null): value is RestaurantSort => SORTS.includes(value as RestaurantSort);

/** URL parameter names: short, so shared links stay readable (/?category=pizza&veg=1). */
export type FilterParam = 'q' | 'category' | 'veg' | 'open' | 'rating' | 'fast' | 'sort';

/**
 * The homepage filters live in the URL, not in component state. That makes a filtered
 * view shareable, survives a refresh, and lets the browser Back button undo a filter.
 */
export function useHomeFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<RestaurantFilters>(() => {
    const rating = Number(params.get('rating'));
    const sort = params.get('sort');
    return {
      q: params.get('q') || undefined,
      category: params.get('category') || undefined,
      veg: params.get('veg') === '1' || undefined,
      openNow: params.get('open') === '1' || undefined,
      minRating: rating > 0 ? rating : undefined,
      maxDeliveryMinutes: params.get('fast') === '1' ? 30 : undefined,
      sort: isSort(sort) ? sort : undefined,
    };
  }, [params]);

  /** Sets or removes URL parameters. `replace` keeps typing in the search box out of the Back history. */
  const update = useCallback(
    (changes: Partial<Record<FilterParam, string | undefined>>, replace = false) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  const clear = useCallback(() => setParams({}), [setParams]);
  const activeCount = Object.values(filters).filter((v) => v !== undefined).length;

  return { filters, params, update, clear, activeCount };
}
