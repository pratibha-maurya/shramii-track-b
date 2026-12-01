import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { catalogApi, type RestaurantFilters } from '../api/endpoints';

export const catalogKeys = {
  categories: ['catalog', 'categories'] as const,
  restaurants: (filters: RestaurantFilters) => ['catalog', 'restaurants', filters] as const,
  restaurant: (slug: string) => ['catalog', 'restaurant', slug] as const,
  dishes: (q: string) => ['catalog', 'dishes', q] as const,
};

/** Categories change only when the code changes, so they are cached for the whole visit. */
export function useCategories() {
  return useQuery({ queryKey: catalogKeys.categories, queryFn: catalogApi.categories, staleTime: Infinity });
}

/**
 * Restaurants, 12 per page, with a "Show more" button: each click fetches the next page
 * and appends it (useInfiniteQuery keeps the pages already loaded).
 */
export function useRestaurants(filters: RestaurantFilters) {
  return useInfiniteQuery({
    queryKey: catalogKeys.restaurants(filters),
    queryFn: ({ pageParam }) => catalogApi.restaurants(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData, // keep the old list on screen while a new filter loads
    staleTime: 60_000,
  });
}

export function useRestaurant(slug: string) {
  return useQuery({ queryKey: catalogKeys.restaurant(slug), queryFn: () => catalogApi.restaurant(slug), staleTime: 60_000 });
}

/** Dish search runs only once there are 2+ characters (the server's minimum). */
export function useDishSearch(q: string) {
  return useQuery({
    queryKey: catalogKeys.dishes(q),
    queryFn: () => catalogApi.dishes(q),
    enabled: q.length >= 2,
    staleTime: 60_000,
  });
}
