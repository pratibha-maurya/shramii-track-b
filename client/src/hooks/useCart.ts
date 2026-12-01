import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addressApi, cartApi, ordersApi, type NewAddress } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import type { Cart } from '../types';
import { orderKeys } from './useOrders';

export const cartKeys = {
  all: ['cart'] as const,
  /** The plain cart, and one entry per address (those also carry the bill). */
  cart: (addressId?: string) => ['cart', addressId ?? 'no-address'] as const,
  addresses: ['addresses'] as const,
};

/** The cart exists only for logged-in customers; for everyone else the query never runs. */
export function useCart(addressId?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: cartKeys.cart(addressId),
    queryFn: () => cartApi.get(addressId),
    enabled: user?.role === 'CUSTOMER',
  });
}

/** How many of a dish are in the cart (0 if none). */
export function quantityInCart(cart: Cart | undefined, menuItemId: string): number {
  return cart?.items.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;
}

export function useSetCartQuantity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ menuItemId, quantity, replace }: { menuItemId: string; quantity: number; replace?: boolean }) =>
      cartApi.setQuantity(menuItemId, quantity, replace),
    onSuccess: (cart) => {
      // The server answers with the new cart: show it straight away, then refresh any per-address bills.
      queryClient.setQueryData(cartKeys.cart(), cart);
      void queryClient.invalidateQueries({ queryKey: cartKeys.all, predicate: (q) => q.queryKey[1] !== 'no-address' });
    },
  });
}

export function useAddresses() {
  return useQuery({ queryKey: cartKeys.addresses, queryFn: addressApi.list });
}

export function useCreateAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewAddress) => addressApi.create(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cartKeys.addresses }),
  });
}

export function useDeleteAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => addressApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cartKeys.addresses }),
  });
}

/** Checkout. On success the cart is empty and the new order appears in "My orders". */
export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (addressId: string) => ordersApi.place(addressId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cartKeys.all });
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
  });
}

export function useClearCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cartApi.clear,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cartKeys.all }),
  });
}
