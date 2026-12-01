import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi, type AdminUserFilters } from '../api/endpoints';
import { orderKeys } from './useOrders';

export const adminKeys = {
  all: ['admin'] as const,
  stats: ['admin', 'stats'] as const,
  users: (filters: AdminUserFilters) => ['admin', 'users', filters] as const,
  restaurants: (q: string, page: number) => ['admin', 'restaurants', q, page] as const,
};

/** Overview numbers; refreshed every 30 s while the page is open. */
export function useAdminStats() {
  return useQuery({ queryKey: adminKeys.stats, queryFn: adminApi.stats, refetchInterval: 30_000 });
}

export function useAdminUsers(filters: AdminUserFilters) {
  return useQuery({ queryKey: adminKeys.users(filters), queryFn: () => adminApi.users(filters), placeholderData: keepPreviousData });
}

export function useAdminRestaurants(q: string, page: number) {
  return useQuery({ queryKey: adminKeys.restaurants(q, page), queryFn: () => adminApi.restaurants(q, page), placeholderData: keepPreviousData });
}

/** Any admin change refreshes all admin lists and numbers (they are small, paged queries). */
function useAdminMutation<TArgs>(mutationFn: (args: TArgs) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // Returning the promise makes the mutation wait for the fresh lists, so switches never flicker back.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['agents'] }), // a blocked agent leaves the assign list
      ]),
  });
}

export const useSetUserStatus = () =>
  useAdminMutation(({ id, status }: { id: string; status: 'ACTIVE' | 'REJECTED' | 'BLOCKED' }) => adminApi.setUserStatus(id, status));

export const useUpdateRestaurantAsAdmin = () =>
  useAdminMutation(({ id, changes }: { id: string; changes: { listed?: boolean; acceptingOrders?: boolean } }) => adminApi.updateRestaurant(id, changes));

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) => adminApi.cancelOrder(orderId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}
