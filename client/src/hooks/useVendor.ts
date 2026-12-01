import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { kitchenApi, vendorAdminApi, vendorApi, type DishInput, type KitchenStep, type RestaurantInput } from '../api/endpoints';
import { getSocket } from '../lib/socket';
import type { OrderStatus, RestaurantDetail, VendorProfile } from '../types';
import { orderKeys } from './useOrders';

export const vendorKeys = {
  me: ['vendor', 'me'] as const,
  photos: ['vendor', 'photos'] as const,
  categories: ['vendor', 'categories'] as const,
  pending: ['admin', 'pending-vendors'] as const,
};

/** Approval status + the owner's restaurant (with its full menu). */
export function useVendorProfile() {
  return useQuery({ queryKey: vendorKeys.me, queryFn: vendorApi.me });
}

export function usePhotoLibrary() {
  return useQuery({ queryKey: vendorKeys.photos, queryFn: vendorApi.photos, staleTime: Infinity });
}

export function useAllCategories() {
  return useQuery({ queryKey: vendorKeys.categories, queryFn: vendorApi.categories, staleTime: Infinity });
}

/**
 * Every restaurant/menu change answers with the updated restaurant, which goes straight into the cache
 * (no refetch). The public catalogue pages are refreshed too, so customers see the change.
 */
function useRestaurantMutation<TArgs>(mutationFn: (args: TArgs) => Promise<RestaurantDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (restaurant) => {
      queryClient.setQueryData<VendorProfile>(vendorKeys.me, (prev) => (prev ? { ...prev, restaurant } : prev));
      void queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });
}

export const useCreateRestaurant = () => useRestaurantMutation((input: RestaurantInput) => vendorApi.createRestaurant(input));
export const useUpdateRestaurant = () => useRestaurantMutation((changes: Partial<RestaurantInput>) => vendorApi.updateRestaurant(changes));
export const useAddDish = () => useRestaurantMutation((input: DishInput) => vendorApi.addDish(input));
export const useUpdateDish = () =>
  useRestaurantMutation(({ id, changes }: { id: string; changes: Partial<DishInput> }) => vendorApi.updateDish(id, changes));
export const useDeleteDish = () => useRestaurantMutation((id: string) => vendorApi.deleteDish(id));

/** Accept / start preparing / mark ready, then refresh every order list. */
export function useKitchenStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, step }: { orderId: string; step: KitchenStep }) => kitchenApi.step(orderId, step),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}

export function useRejectOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason: string }) => kitchenApi.reject(orderId, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}

/**
 * Live order board: joins the restaurant's room on the shared socket and refetches the orders whenever
 * the server reports a change. Returns how many new paid orders arrived while the page was open.
 */
export function useRestaurantLive(enabled: boolean): number {
  const queryClient = useQueryClient();
  const [newOrders, setNewOrders] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const socket = getSocket();
    const subscribe = () => socket.emit('restaurant:subscribe');
    const onStatus = (event: { status: OrderStatus }) => {
      if (event.status === 'PAID') setNewOrders((n) => n + 1);
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    };
    socket.on('connect', subscribe); // also after every reconnect: rooms are lost when the socket drops
    socket.on('order:status', onStatus);
    if (socket.connected) subscribe();
    return () => {
      socket.off('connect', subscribe);
      socket.off('order:status', onStatus);
    };
  }, [enabled, queryClient]);

  return newOrders;
}

// ---- Admin: approving restaurant owners ------------------------------------

export function usePendingVendors() {
  return useQuery({ queryKey: vendorKeys.pending, queryFn: vendorAdminApi.pending });
}

export function useSetVendorStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'REJECTED' }) => vendorAdminApi.setStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vendorKeys.pending }),
  });
}
