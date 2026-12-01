import type { Address, UserStatus, Agent, Cart, DishResult, FoodCategory, LatLng, Order, OrderDetail, OrderPage, OrderStatus, AdminRestaurantRow, AdminStats, AdminUserRow, ManagedRole, Page, Photo, RestaurantDetail, RestaurantPage, User, VendorProfile } from '../types';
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
  pickedUp: (orderId: string) => patchJson<Order>(`/orders/${orderId}/picked-up`),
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

/** Body for creating/editing a restaurant (prices in rupees; the server stores paise). */
export interface RestaurantInput {
  name: string;
  description: string;
  cuisines: string[];
  image: string;
  area: string;
  address: string;
  location: LatLng;
  costForTwoRupees: number;
  deliveryMinutes: number;
  pureVeg: boolean;
  opensAt: string;
  closesAt: string;
  acceptingOrders: boolean;
}

export interface DishInput {
  name: string;
  description: string;
  section: string;
  category: string;
  priceRupees: number;
  isVeg: boolean;
  isBestseller: boolean;
  isAvailable: boolean;
  image: string | null;
}

export const vendorApi = {
  me: () => api<VendorProfile>('/vendor/me'),
  photos: () => api<Photo[]>('/vendor/photos'),
  categories: () => api<FoodCategory[]>('/vendor/categories'),
  createRestaurant: (input: RestaurantInput) => postJson<RestaurantDetail>('/vendor/restaurant', input),
  updateRestaurant: (changes: Partial<RestaurantInput>) => patchJson<RestaurantDetail>('/vendor/restaurant', changes),
  addDish: (input: DishInput) => postJson<RestaurantDetail>('/vendor/menu', input),
  updateDish: (id: string, changes: Partial<DishInput>) => patchJson<RestaurantDetail>(`/vendor/menu/${id}`, changes),
  deleteDish: (id: string) => api<RestaurantDetail>(`/vendor/menu/${id}`, { method: 'DELETE' }),
};

/** The restaurant owner's steps for one order. */
export type KitchenStep = 'accept' | 'preparing' | 'ready';

export const kitchenApi = {
  step: (orderId: string, step: KitchenStep) => patchJson<Order>(`/orders/${orderId}/${step}`),
  reject: (orderId: string, reason: string) => patchJson<Order & { refunded: boolean }>(`/orders/${orderId}/reject`, { reason }),
};

export interface AdminUserFilters {
  role: ManagedRole;
  status?: UserStatus;
  q?: string;
  page: number;
}

export const adminApi = {
  stats: () => api<AdminStats>('/admin/stats'),
  users: ({ role, status, q, page }: AdminUserFilters) => {
    const params = new URLSearchParams({ role, page: String(page) });
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    return api<Page<AdminUserRow>>(`/admin/users?${params.toString()}`);
  },
  setUserStatus: (id: string, status: 'ACTIVE' | 'REJECTED' | 'BLOCKED') => patchJson<{ id: string; status: UserStatus }>(`/admin/users/${id}/status`, { status }),
  restaurants: (q: string, page: number) => {
    const params = new URLSearchParams({ page: String(page) });
    if (q) params.set('q', q);
    return api<Page<AdminRestaurantRow>>(`/admin/restaurants?${params.toString()}`);
  },
  updateRestaurant: (id: string, changes: { listed?: boolean; acceptingOrders?: boolean }) => patchJson<void>(`/admin/restaurants/${id}`, changes),
  cancelOrder: (orderId: string, reason: string) => patchJson<Order & { refunded: boolean }>(`/orders/${orderId}/cancel`, { reason }),
};
