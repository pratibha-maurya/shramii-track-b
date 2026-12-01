import type { Address, Agent, Cart, DishResult, FoodCategory, LatLng, Order, OrderDetail, OrderPage, OrderStatus, RestaurantDetail, RestaurantPage, User } from '../types';
import { api, patchJson, postJson } from './http';
import type { LoginInput, SignupInput } from '../schemas/auth';

export const authApi = {
  me: () => api<{ user: User | null }>('/auth/me'),
  login: (input: LoginInput) => postJson<{ user: User }>('/auth/login', input),
  signup: (input: SignupInput) => postJson<{ user: User }>('/auth/signup', input),
  logout: () => postJson<void>('/auth/logout', {}),
};

export interface OrderFilters {
  page: number;
  status?: OrderStatus;
  q?: string;
}

export const ordersApi = {
  list: ({ page, status, q }: OrderFilters) => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    return api<OrderPage>(`/orders?${params.toString()}`);
  },
  get: (id: string) => api<OrderDetail>(`/orders/${id}`),
  /** Checkout: the server builds the order from the cart; we only say which saved address. */
  place: (addressId: string) => postJson<OrderDetail>('/orders', { addressId }),
  assign: (orderId: string, agentId: string) => patchJson<Order>(`/orders/${orderId}/assign`, { agentId }),
  deliver: (orderId: string) => patchJson<Order>(`/orders/${orderId}/deliver`),
  agents: () => api<Agent[]>('/users/agents'),
};

export interface CheckoutResponse {
  mode: 'mock' | 'stripe';
  sessionId: string;
  redirectUrl: string | null;
}

export const paymentsApi = {
  checkout: (orderId: string) => postJson<CheckoutResponse>('/payments/checkout', { orderId }),
  confirm: (orderId: string, sessionId: string, testCard?: string) =>
    postJson<{ status: 'SUCCEEDED'; order: Order }>('/payments/confirm', { orderId, sessionId, testCard }),
};

export type RestaurantSort = 'relevance' | 'rating' | 'delivery_time' | 'cost_low' | 'cost_high';

export interface RestaurantFilters {
  q?: string;
  category?: string;
  veg?: boolean;
  openNow?: boolean;
  minRating?: number;
  maxDeliveryMinutes?: number;
  sort?: RestaurantSort;
}

/** Builds the query string, leaving out filters that are not set. */
function restaurantParams(filters: RestaurantFilters, page: number): string {
  const params = new URLSearchParams({ page: String(page), limit: '12' });
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '' && value !== false) params.set(key, String(value));
  }
  return params.toString();
}

export const catalogApi = {
  categories: () => api<FoodCategory[]>('/catalog/categories'),
  restaurants: (filters: RestaurantFilters, page: number) => api<RestaurantPage>(`/catalog/restaurants?${restaurantParams(filters, page)}`),
  restaurant: (slug: string) => api<RestaurantDetail>(`/catalog/restaurants/${encodeURIComponent(slug)}`),
  dishes: (q: string) => api<DishResult[]>(`/catalog/dishes?q=${encodeURIComponent(q)}`),
};

export const cartApi = {
  /** With an addressId the response also has the bill (delivery fee depends on distance). */
  get: (addressId?: string) => api<Cart>(addressId ? `/cart?addressId=${addressId}` : '/cart'),
  setQuantity: (menuItemId: string, quantity: number, replace = false) =>
    api<Cart>('/cart/items', { method: 'PUT', body: JSON.stringify({ menuItemId, quantity, replace }) }),
  clear: () => api<void>('/cart', { method: 'DELETE' }),
};

export interface NewAddress {
  label: string;
  line1: string;
  landmark?: string;
  location: LatLng;
}

export const addressApi = {
  list: () => api<Address[]>('/addresses'),
  create: (input: NewAddress) => postJson<Address>('/addresses', input),
  remove: (id: string) => api<void>(`/addresses/${id}`, { method: 'DELETE' }),
};
